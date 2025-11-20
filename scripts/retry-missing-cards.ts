import { searchCardsByName, getCardDetails } from '../lib/rapidapi-client';
import { supabase } from '../lib/supabase-client';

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

function generateNameVariations(fullName: string, issuerName: string): string[] {
  const variations: string[] = [];

  // Original name
  variations.push(fullName);

  // Remove special characters and try again
  const withoutSpecial = fullName.replace(/[®™©℠]/g, '');
  if (withoutSpecial !== fullName) {
    variations.push(withoutSpecial.trim());
  }

  // Remove extra spaces
  const normalized = fullName.replace(/\s+/g, ' ').trim();
  if (normalized !== fullName) {
    variations.push(normalized);
  }

  // Try without "Card" at the end
  if (fullName.toLowerCase().endsWith(' card')) {
    variations.push(fullName.slice(0, -5).trim());
  }

  // Try without "Credit Card"
  if (fullName.toLowerCase().endsWith(' credit card')) {
    variations.push(fullName.slice(0, -12).trim());
  }

  // For Amex cards, try with and without "American Express"
  if (issuerName.toLowerCase().includes('american express')) {
    if (!fullName.toLowerCase().includes('american express')) {
      variations.push(`American Express ${fullName}`);
    }
  }

  // Try condensing spaces (JetBlue Card -> JetBlueCard)
  const noSpaces = fullName.replace(/\s+/g, '');
  if (noSpaces !== fullName && noSpaces.length > 3) {
    variations.push(noSpaces);
  }

  // Try with just first 2-3 words
  const words = fullName.split(/\s+/);
  if (words.length > 3) {
    variations.push(words.slice(0, 3).join(' '));
  }
  if (words.length > 2) {
    variations.push(words.slice(0, 2).join(' '));
  }

  // Try adding issuer prefix if not present
  if (!fullName.toLowerCase().includes(issuerName.toLowerCase().split(' ')[0])) {
    variations.push(`${issuerName} ${fullName}`);
  }

  // For Chase cards, try without "Chase"
  if (fullName.toLowerCase().startsWith('chase ')) {
    variations.push(fullName.substring(6).trim());
  }

  // For cards with slashes, try alternatives
  if (fullName.includes(' / ')) {
    variations.push(fullName.replace(' / ', ' '));
    variations.push(fullName.replace(' / ', '/'));
  }

  // Remove duplicates and filter empty
  return [...new Set(variations)].filter(v => v.length > 0);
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

async function getMissingCards(): Promise<IssuerCardName[]> {
  const { data: sourceCards, error: sourceError } = await supabase
    .from('issuer_card_names')
    .select('id, issuer_name, card_name_pattern, full_card_name, card_key')
    .eq('is_active', true);

  if (sourceError || !sourceCards) {
    console.error('Error loading source cards:', sourceError);
    return [];
  }

  const cachedCards = await getCachedCards();

  const missing: IssuerCardName[] = [];

  for (const card of sourceCards) {
    const nameLower = card.full_card_name.toLowerCase().trim();
    const isCached = card.card_key && cachedCards.has(card.card_key);
    const isCachedByName = cachedCards.has(nameLower);

    if (!isCached && !isCachedByName) {
      missing.push(card);
    }
  }

  return missing;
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

async function tryFindAndCacheCard(
  cardName: IssuerCardName,
  cachedCards: Map<string, CachedCard>
): Promise<{ success: boolean; reason: string; cardKey?: string }> {

  const variations = generateNameVariations(cardName.full_card_name, cardName.issuer_name);

  console.log(`\n🔍 Trying ${variations.length} variations for: "${cardName.full_card_name}"`);
  console.log(`   Issuer: ${cardName.issuer_name}`);

  for (let i = 0; i < variations.length; i++) {
    const searchPattern = variations[i];
    console.log(`   ${i + 1}. Searching: "${searchPattern}"`);

    const searchResult = await searchCardsByName(searchPattern);

    if (!searchResult.success || !Array.isArray(searchResult.data)) {
      console.log(`      ❌ Search failed`);
      await new Promise((resolve) => setTimeout(resolve, 300));
      continue;
    }

    const cards = searchResult.data;
    if (cards.length === 0) {
      console.log(`      ❌ No results`);
      await new Promise((resolve) => setTimeout(resolve, 300));
      continue;
    }

    console.log(`      ✅ Found ${cards.length} result(s)`);

    // Try to find issuer match
    let bestMatch = cards[0];
    const issuerMatch = cards.find((card) => {
      const cardIssuer = (card.cardIssuer || card.issuer || '').toLowerCase();
      return cardIssuer.includes(cardName.issuer_name.toLowerCase());
    });

    if (issuerMatch) {
      bestMatch = issuerMatch;
      console.log(`      🎯 Found issuer match!`);
    } else {
      console.log(`      ⚠️  No issuer match, using first result`);
    }

    const cardKey = bestMatch.CardKey || bestMatch.cardKey || bestMatch.key;
    if (!cardKey) {
      console.log(`      ❌ No card key in result`);
      await new Promise((resolve) => setTimeout(resolve, 300));
      continue;
    }

    if (cachedCards.has(cardKey)) {
      console.log(`      ⏭️  Already cached (card_key: ${cardKey})`);
      await updateCardNameRecord(cardName.id, cardKey);
      return { success: false, reason: 'already_cached', cardKey };
    }

    // Try to get details
    console.log(`      💳 Fetching details for: ${cardKey}`);
    const detailsResult = await getCardDetails(cardKey);

    if (!detailsResult.success || !detailsResult.data) {
      console.log(`      ❌ Failed to get details`);
      await new Promise((resolve) => setTimeout(resolve, 300));
      continue;
    }

    const details = detailsResult.data;
    const finalCardName = details.cardName || details.name || cardName.full_card_name;

    try {
      const slug = finalCardName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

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
        description: details.description || details.Description || '',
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

      console.log(`      ✅ SUCCESS! Cached: ${finalCardName}`);
      await updateCardNameRecord(cardName.id, cardKey);
      cachedCards.set(cardKey, { card_key: cardKey, name: finalCardName, issuer: cacheData.issuer });
      return { success: true, reason: 'cached', cardKey };
    } catch (error) {
      console.error(`      ❌ Exception:`, error);
      await updateCardNameRecord(cardName.id, cardKey);
      return { success: false, reason: 'exception' };
    }
  }

  console.log(`   ❌ Failed all ${variations.length} variations`);
  await updateCardNameRecord(cardName.id, null);
  return { success: false, reason: 'all_variations_failed' };
}

async function main() {
  console.log('🚀 Starting retry for missing cards with name variations...\n');

  const cachedCards = await getCachedCards();
  console.log(`📦 Found ${cachedCards.size} entries already cached\n`);

  const missingCards = await getMissingCards();
  console.log(`🔎 Found ${missingCards.length} missing cards to retry\n`);

  if (missingCards.length === 0) {
    console.log('✅ No missing cards to process!');
    return;
  }

  let successCount = 0;
  let errorCount = 0;
  let skippedCount = 0;

  const statsByIssuer = new Map<string, { success: number; errors: number; skipped: number }>();

  for (const cardName of missingCards) {
    if (!statsByIssuer.has(cardName.issuer_name)) {
      console.log(`\n${'='.repeat(80)}`);
      console.log(`🏦 Processing ${cardName.issuer_name}`);
      console.log('='.repeat(80));
      statsByIssuer.set(cardName.issuer_name, { success: 0, errors: 0, skipped: 0 });
    }

    const stats = statsByIssuer.get(cardName.issuer_name)!;

    const result = await tryFindAndCacheCard(cardName, cachedCards);

    if (result.success) {
      stats.success++;
      successCount++;
    } else if (result.reason === 'already_cached') {
      stats.skipped++;
      skippedCount++;
    } else {
      stats.errors++;
      errorCount++;
    }

    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  console.log('\n' + '='.repeat(80));
  console.log('✅ RETRY COMPLETE!');
  console.log('='.repeat(80));
  console.log(`   - Successfully cached: ${successCount}`);
  console.log(`   - Still missing: ${errorCount}`);
  console.log(`   - Already cached: ${skippedCount}`);

  console.log('\n📊 Statistics by Issuer:');
  Array.from(statsByIssuer.entries()).forEach(([issuer, stats]) => {
    const total = stats.success + stats.errors + stats.skipped;
    console.log(`   ${issuer}: ${stats.success}/${total} succeeded (${stats.errors} still missing, ${stats.skipped} already cached)`);
  });
}

main().catch(console.error);
