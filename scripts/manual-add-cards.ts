import { getCardDetails } from '../lib/rapidapi-client';
import { supabase } from '../lib/supabase-client';

const manualCardKeys = [
  { issuer: 'Chase', cardKey: 'chase-unitedmileageplusaccess', fullName: 'United MileagePlus Access' },
  { issuer: 'Chase', cardKey: 'chase-unitedmileageplusawards', fullName: 'United MileagePlus Awards' },
];

async function main() {
  console.log('🚀 Adding cards manually by card_key...\n');

  let successCount = 0;
  let errorCount = 0;
  let skippedCount = 0;

  for (const { issuer, cardKey, fullName } of manualCardKeys) {
    console.log(`\n📝 Processing: ${fullName} (${issuer})`);
    console.log(`   Card Key: ${cardKey}`);

    // Check if already cached
    const { data: existing } = await supabase
      .from('cached_cards')
      .select('card_key')
      .eq('card_key', cardKey)
      .maybeSingle();

    if (existing) {
      console.log(`   ⏭️  Already cached`);
      skippedCount++;
      continue;
    }

    // Get card details
    console.log(`   💳 Fetching details...`);
    const detailsResult = await getCardDetails(cardKey);

    if (!detailsResult.success || !detailsResult.data) {
      console.log(`   ❌ Failed to get details`);
      errorCount++;
      continue;
    }

    const details = detailsResult.data;
    const finalCardName = details.cardName || details.name || fullName;

    try {
      const slug = finalCardName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

      const cacheData = {
        card_key: cardKey,
        issuer: details.issuer || issuer,
        name: finalCardName,
        slug,
        image_url: details.imageUrl || details.image || '',
        annual_fee: details.annualFee || details.annual_fee || '$0',
        signup_bonus: details.signupBonus || details.signup_bonus || 'No bonus',
        rewards: details.rewardsStructure || details.rewards || '1% on all purchases',
        apr: details.apr || details.APR || 'Variable',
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
        console.log(`   ❌ Cache error:`, error.message);
        errorCount++;
        continue;
      }

      console.log(`   ✅ Successfully cached: ${finalCardName}`);

      // Update issuer_card_names
      await supabase
        .from('issuer_card_names')
        .update({ card_key: cardKey, updated_at: new Date().toISOString() })
        .eq('full_card_name', fullName)
        .eq('issuer_name', issuer);

      successCount++;
    } catch (error) {
      console.error(`   ❌ Exception:`, error);
      errorCount++;
    }

    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  console.log('\n✅ Manual add complete!');
  console.log(`   - Successfully cached: ${successCount}`);
  console.log(`   - Errors: ${errorCount}`);
  console.log(`   - Skipped (already cached): ${skippedCount}`);
}

main().catch(console.error);
