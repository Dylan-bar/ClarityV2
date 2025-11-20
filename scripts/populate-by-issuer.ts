import { searchCardsByName, getCardDetails } from '../lib/rapidapi-client';
import { supabase } from '../lib/supabase-client';

interface PreferredIssuer {
  issuer_name: string;
  priority_score: number;
}

async function getPreferredIssuers(): Promise<PreferredIssuer[]> {
  const { data, error } = await supabase
    .from('preferred_issuers')
    .select('issuer_name, priority_score')
    .eq('has_affiliate_program', true)
    .order('priority_score', { ascending: false });

  if (error) {
    console.error('Error loading preferred issuers:', error);
    return [];
  }

  return data || [];
}

async function getCachedCardKeys(): Promise<Set<string>> {
  const { data, error } = await supabase
    .from('cached_cards')
    .select('card_key');

  if (error) {
    console.error('Error loading cached card keys:', error);
    return new Set();
  }

  return new Set((data || []).map(row => row.card_key));
}

function isSynchronyStoreCard(cardName: string): boolean {
  const storeCardPatterns = [
    'store card',
    'store credit',
    'walmart',
    'amazon',
    'target',
    'lowes',
    'home depot',
    'gap',
    'old navy',
    'banana republic',
    'belk',
    'care credit',
    'rooms to go',
    'ashley furniture',
    'sam\'s club',
    'jcpenney',
    'paypal',
  ];

  const nameLower = cardName.toLowerCase();
  return storeCardPatterns.some(pattern => nameLower.includes(pattern));
}

async function main() {
  const maxSynchronyCards = 50;
  const maxTotalCards = 500;
  const targetIssuer = process.argv[2];

  console.log('🚀 Starting efficient card population...');
  console.log('⚙️  Configuration:', { maxSynchronyCards, maxTotalCards });
  console.log('💡 Method: Search by issuer (1 credit) → Get details for each card');

  let preferredIssuers = await getPreferredIssuers();

  if (targetIssuer) {
    preferredIssuers = preferredIssuers.filter(i =>
      i.issuer_name.toLowerCase().includes(targetIssuer.toLowerCase())
    );
    console.log(`🎯 Filtering to issuers matching: "${targetIssuer}"`);
  }

  console.log(`✅ Loaded ${preferredIssuers.length} preferred issuers`);

  const cachedCardKeys = await getCachedCardKeys();
  console.log(`📦 Found ${cachedCardKeys.size} cards already cached`);

  let totalAPICallsMade = 0;
  let searchCallsMade = 0;
  let detailCallsMade = 0;
  let successCount = 0;
  let errorCount = 0;
  let synchronyCount = 0;
  let skippedCount = 0;
  const resultsByIssuer = new Map<string, { success: number; errors: number; skipped: number }>();

  for (const { issuer_name, priority_score } of preferredIssuers) {
    if (successCount >= maxTotalCards) {
      console.log(`\n🛑 Reached maximum card limit (${maxTotalCards} cards cached)`);
      break;
    }

    const isSynchrony = issuer_name.toLowerCase().includes('synchrony');

    console.log(`\n🏦 Searching for ${issuer_name} cards (priority: ${priority_score})...`);

    searchCallsMade++;
    totalAPICallsMade++;
    const searchResult = await searchCardsByName(issuer_name);

    if (!searchResult.success || !Array.isArray(searchResult.data)) {
      console.log(`   ❌ Search failed: ${searchResult.error}`);
      resultsByIssuer.set(issuer_name, { success: 0, errors: 1, skipped: 0 });
      await new Promise(resolve => setTimeout(resolve, 500));
      continue;
    }

    const cards = searchResult.data;
    console.log(`   📋 Found ${cards.length} cards (1 search call used)`);

    let issuerSuccess = 0;
    let issuerErrors = 0;
    let issuerSkipped = 0;

    for (const card of cards) {
      if (successCount >= maxTotalCards) {
        console.log(`   🛑 Total card limit reached (${maxTotalCards} cards)`);
        break;
      }

      if (isSynchrony && synchronyCount >= maxSynchronyCards) {
        console.log(`   ⏸️  Synchrony limit reached (${maxSynchronyCards} cards)`);
        break;
      }

      const cardKey = card.CardKey || card.cardKey || card.key;
      const cardName = card.CardName || card.cardName || card.name || '';

      if (!cardKey) {
        issuerSkipped++;
        skippedCount++;
        continue;
      }

      if (cachedCardKeys.has(cardKey)) {
        issuerSkipped++;
        skippedCount++;
        continue;
      }

      if (isSynchrony && isSynchronyStoreCard(cardName)) {
        console.log(`   ⏭️  Skipping store card: ${cardName}`);
        issuerSkipped++;
        skippedCount++;
        await new Promise(resolve => setTimeout(resolve, 100));
        continue;
      }

      console.log(`   💳 Processing: ${cardName || cardKey} (${successCount + 1}/${maxTotalCards})`);

      detailCallsMade++;
      totalAPICallsMade++;
      const detailsResult = await getCardDetails(cardKey);

      if (!detailsResult.success || !detailsResult.data) {
        issuerErrors++;
        errorCount++;
        console.log(`      ❌ Failed to get card details`);
        await new Promise(resolve => setTimeout(resolve, 200));
        continue;
      }

      const details = detailsResult.data;
      const finalCardName = details.cardName || details.name || cardName || 'Unknown Card';

      try {
        const slug = finalCardName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '');

        const cacheData = {
          card_key: cardKey,
          issuer: details.issuer || issuer_name,
          name: finalCardName,
          slug,
          image_url: details.imageUrl || details.image || card.ImageUrl || card.imageUrl || '',
          annual_fee: details.annualFee || details.annual_fee || card.AnnualFee || '$0',
          signup_bonus: details.signupBonus || details.signup_bonus || card.SignupBonus || 'No bonus',
          rewards: details.rewardsStructure || details.rewards || card.Rewards || '1% on all purchases',
          apr: details.apr || details.APR || card.APR || 'Variable',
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
          issuerErrors++;
          errorCount++;
          console.log(`      ❌ Cache error:`, error.message);
        } else {
          issuerSuccess++;
          successCount++;
          if (isSynchrony) synchronyCount++;
          cachedCardKeys.add(cardKey);
          console.log(`      ✓ Cached successfully`);
        }
      } catch (cacheError) {
        issuerErrors++;
        errorCount++;
        console.error(`      ❌ Cache exception:`, cacheError);
      }

      await new Promise(resolve => setTimeout(resolve, 200));
    }

    resultsByIssuer.set(issuer_name, {
      success: issuerSuccess,
      errors: issuerErrors,
      skipped: issuerSkipped
    });

    console.log(`   ✅ ${issuer_name} complete: ${issuerSuccess} success, ${issuerErrors} errors, ${issuerSkipped} skipped`);

    await new Promise(resolve => setTimeout(resolve, 500));
  }

  console.log('\n✅ Population complete!');
  console.log(`   - Total API calls: ${totalAPICallsMade}`);
  console.log(`   - Search calls: ${searchCallsMade}`);
  console.log(`   - Detail calls: ${detailCallsMade}`);
  console.log(`   - Successfully cached: ${successCount}`);
  console.log(`   - Errors: ${errorCount}`);
  console.log(`   - Skipped: ${skippedCount}`);
  console.log(`   - Synchrony cards cached: ${synchronyCount}`);
  console.log(`\n📊 Estimated credits used: ~${totalAPICallsMade} credits`);

  const finalStats = Array.from(resultsByIssuer.entries()).map(([issuer, stats]) => ({
    issuer,
    success: stats.success,
    errors: stats.errors,
    skipped: stats.skipped,
    total: stats.success + stats.errors + stats.skipped
  }));

  console.log('\n📊 Final Statistics by Issuer:');
  finalStats.forEach(stat => {
    console.log(`   ${stat.issuer}: ${stat.success}/${stat.total} succeeded (${stat.errors} errors, ${stat.skipped} skipped)`);
  });
}

main().catch(console.error);
