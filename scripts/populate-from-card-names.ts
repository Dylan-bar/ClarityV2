import { searchCardsByName, getCardDetails } from '../lib/rapidapi-client';
import { supabase } from '../lib/supabase-client';
import { generateCardDescription } from '../lib/generate-description';

interface IssuerCardName {
  id: string;
  issuer_name: string;
  card_name_pattern: string;
  full_card_name: string;
  card_key: string | null;
}

interface CachedCard {
  card_key: string;
  name: string;
  issuer: string;
}

async function getCachedCards(): Promise<Map<string, CachedCard>> {
  const { data, error } = await supabase
    .from('cached_cards')
    .select('card_key, name, issuer');

  if (error) {
    console.error('Error loading cached cards:', error);
    return new Map();
  }

  const cardMap = new Map<string, CachedCard>();
  (data || []).forEach((card) => {
    cardMap.set(card.card_key, card);
    const nameKey = card.name.toLowerCase().trim();
    cardMap.set(nameKey, card);
  });

  return cardMap;
}

async function getCardNamesToProcess(issuerFilter?: string): Promise<IssuerCardName[]> {
  let query = supabase
    .from('issuer_card_names')
    .select('id, issuer_name, card_name_pattern, full_card_name, card_key')
    .eq('is_active', true);

  if (issuerFilter) {
    query = query.ilike('issuer_name', `%${issuerFilter}%`);
  }

  const { data, error } = await query.order('priority', { ascending: false });

  if (error) {
    console.error('Error loading card names:', error);
    return [];
  }

  return data || [];
}

async function updateCardNameRecord(id: string, cardKey: string | null) {
  await supabase
    .from('issuer_card_names')
    .update({
      card_key: cardKey,
      last_attempted: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', id);
}

async function searchAndCacheCard(
  cardName: IssuerCardName,
  cachedCards: Map<string, CachedCard>
): Promise<{ success: boolean; reason: string; cardKey?: string }> {
  const searchPattern = cardName.card_name_pattern;

  if (cardName.card_key && cachedCards.has(cardName.card_key)) {
    return { success: false, reason: 'already_cached' };
  }

  const nameLower = cardName.full_card_name.toLowerCase().trim();
  if (cachedCards.has(nameLower)) {
    const existing = cachedCards.get(nameLower)!;
    await updateCardNameRecord(cardName.id, existing.card_key);
    return { success: false, reason: 'already_cached', cardKey: existing.card_key };
  }

  console.log(`\n   🔍 Searching: "${searchPattern}"`);
  const searchResult = await searchCardsByName(searchPattern);

  if (!searchResult.success || !Array.isArray(searchResult.data)) {
    console.log(`      ❌ Search failed: ${searchResult.error}`);
    await updateCardNameRecord(cardName.id, null);
    return { success: false, reason: 'search_failed' };
  }

  const cards = searchResult.data;
  console.log(`      📋 Found ${cards.length} result(s)`);

  if (cards.length === 0) {
    await updateCardNameRecord(cardName.id, null);
    return { success: false, reason: 'no_results' };
  }

  let bestMatch = cards[0];
  if (cards.length > 1) {
    const issuerMatch = cards.find((card) => {
      const cardIssuer = (card.cardIssuer || card.issuer || '').toLowerCase();
      return cardIssuer.includes(cardName.issuer_name.toLowerCase());
    });
    if (issuerMatch) {
      bestMatch = issuerMatch;
      console.log(`      🎯 Multiple results, selected issuer match`);
    } else {
      console.log(`      ⚠️  Multiple results, using first (issuer may not match)`);
    }
  }

  const cardKey = bestMatch.CardKey || bestMatch.cardKey || bestMatch.key;
  if (!cardKey) {
    console.log(`      ❌ No card key found in result`);
    await updateCardNameRecord(cardName.id, null);
    return { success: false, reason: 'no_card_key' };
  }

  if (cachedCards.has(cardKey)) {
    console.log(`      ⏭️  Card key ${cardKey} already cached`);
    await updateCardNameRecord(cardName.id, cardKey);
    return { success: false, reason: 'already_cached', cardKey };
  }

  console.log(`      💳 Fetching details for card key: ${cardKey}`);
  const detailsResult = await getCardDetails(cardKey);

  if (!detailsResult.success || !detailsResult.data) {
    console.log(`      ❌ Failed to get card details`);
    await updateCardNameRecord(cardName.id, cardKey);
    return { success: false, reason: 'details_failed' };
  }

  const details = detailsResult.data;
  const finalCardName = details.cardName || details.name || cardName.full_card_name;

  try {
    const slug = finalCardName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    // Generate AI description if not available
    let description = details.description || details.Description || '';
    if (!description || description.trim() === '') {
      console.log(`      📝 Generating AI description...`);
      try {
        description = await generateCardDescription(details);
      } catch (error) {
        console.log(`      ⚠️  Failed to generate description, using empty string`);
        description = '';
      }
    }

    const cacheData = {
      card_key: cardKey,
      issuer: details.issuer || cardName.issuer_name,
      name: finalCardName,
      slug,
      image_url: details.imageUrl || details.image || bestMatch.ImageUrl || bestMatch.imageUrl || '',
      annual_fee: details.annualFee || details.annual_fee || bestMatch.AnnualFee || '$0',
      signup_bonus: details.signupBonus || details.signup_bonus || bestMatch.SignupBonus || 'No bonus',
      rewards: details.rewardsStructure || details.rewards || bestMatch.Rewards || '1% on all purchases',
      apr: details.apr || details.APR || bestMatch.APR || 'Variable',
      foreign_fee: details.foreignTransactionFee || details.foreign_transaction_fee || 'None',
      credit_score_range: details.creditScoreRequired || details.credit_score || '600-850',
      approval_odds: '70%',
      description,
      keywords: details.keywords || [],
      persona: details.bestFor || details.best_for || [],
      raw_data: details,
      last_updated: new Date().toISOString(),
    };

    const { error } = await supabase
      .from('cached_cards')
      .upsert(cacheData, { onConflict: 'card_key' });

    if (error) {
      console.log(`      ❌ Cache error:`, error.message);
      await updateCardNameRecord(cardName.id, cardKey);
      return { success: false, reason: 'cache_error' };
    }

    console.log(`      ✅ Successfully cached: ${finalCardName}`);
    await updateCardNameRecord(cardName.id, cardKey);
    cachedCards.set(cardKey, { card_key: cardKey, name: finalCardName, issuer: cacheData.issuer });
    return { success: true, reason: 'cached', cardKey };
  } catch (error) {
    console.error(`      ❌ Cache exception:`, error);
    await updateCardNameRecord(cardName.id, cardKey);
    return { success: false, reason: 'exception' };
  }
}

async function main() {
  const targetIssuer = process.argv[2];
  const maxCards = parseInt(process.argv[3]) || 500;

  console.log('🚀 Starting card population from card names...');
  console.log('⚙️  Configuration:', { targetIssuer: targetIssuer || 'all', maxCards });

  const cachedCards = await getCachedCards();
  console.log(`📦 Found ${cachedCards.size} entries already cached\n`);

  const cardNames = await getCardNamesToProcess(targetIssuer);
  console.log(`✅ Loaded ${cardNames.length} card names to process\n`);

  let successCount = 0;
  let errorCount = 0;
  let skippedCount = 0;
  let totalAPICallsMade = 0;

  const statsByIssuer = new Map<string, { success: number; errors: number; skipped: number }>();

  for (const cardName of cardNames) {
    if (successCount >= maxCards) {
      console.log(`\n🛑 Reached maximum card limit (${maxCards})`);
      break;
    }

    if (!statsByIssuer.has(cardName.issuer_name)) {
      console.log(`\n🏦 Processing ${cardName.issuer_name}...`);
      statsByIssuer.set(cardName.issuer_name, { success: 0, errors: 0, skipped: 0 });
    }

    const stats = statsByIssuer.get(cardName.issuer_name)!;

    const result = await searchAndCacheCard(cardName, cachedCards);

    totalAPICallsMade += 2;

    if (result.success) {
      stats.success++;
      successCount++;
    } else if (result.reason === 'already_cached') {
      stats.skipped++;
      skippedCount++;
      console.log(`   ⏭️  Skipped: ${cardName.full_card_name} (already cached)`);
    } else {
      stats.errors++;
      errorCount++;
    }

    await new Promise((resolve) => setTimeout(resolve, 300));
  }

  console.log('\n✅ Population complete!');
  console.log(`   - Total API calls: ~${totalAPICallsMade}`);
  console.log(`   - Successfully cached: ${successCount}`);
  console.log(`   - Errors: ${errorCount}`);
  console.log(`   - Skipped (already cached): ${skippedCount}`);

  console.log('\n📊 Statistics by Issuer:');
  Array.from(statsByIssuer.entries()).forEach(([issuer, stats]) => {
    const total = stats.success + stats.errors + stats.skipped;
    console.log(`   ${issuer}: ${stats.success}/${total} succeeded (${stats.errors} errors, ${stats.skipped} skipped)`);
  });
}

main().catch(console.error);
