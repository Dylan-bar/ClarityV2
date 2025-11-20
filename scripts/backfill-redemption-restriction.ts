import { supabase } from '../lib/supabase-client';
import { parseRewardInfo } from '../lib/reward-type-parser';

async function backfillRedemptionRestrictions() {
  console.log('🚀 Starting backfill of redemption_restriction for existing cards...');

  // Fetch all cached cards
  const { data: cards, error } = await supabase
    .from('cached_cards')
    .select('id, card_key, name, raw_data, redemption_restriction');

  if (error) {
    console.error('❌ Error fetching cached cards:', error);
    return;
  }

  if (!cards || cards.length === 0) {
    console.log('⚠️  No cards found in cache');
    return;
  }

  console.log(`📊 Found ${cards.length} cards to process`);

  let updated = 0;
  let skipped = 0;
  let errors = 0;

  for (const card of cards) {
    // Skip if already has redemption_restriction
    if (card.redemption_restriction) {
      skipped++;
      console.log(`⏭️  Skipping ${card.name} - already has restriction: ${card.redemption_restriction}`);
      continue;
    }

    // Parse raw_data to get baseSpendEarnType and baseSpendEarnCurrency
    const rawDataObj = Array.isArray(card.raw_data) && card.raw_data.length > 0
      ? card.raw_data[0]
      : card.raw_data || {};

    const baseSpendEarnType = rawDataObj.baseSpendEarnType;
    const baseSpendEarnCurrency = rawDataObj.baseSpendEarnCurrency;
    const spendBonusDesc = rawDataObj.spendBonusDesc;

    if (!baseSpendEarnType && !baseSpendEarnCurrency) {
      console.log(`⚠️  Skipping ${card.name} - no earn type/currency in raw_data`);
      skipped++;
      continue;
    }

    // Parse reward info
    const rewardInfo = parseRewardInfo(baseSpendEarnType, baseSpendEarnCurrency, spendBonusDesc);

    // Build redemption restriction string
    let redemptionRestriction = null;
    if (rewardInfo.restriction === 'store_locked' && rewardInfo.storeName) {
      redemptionRestriction = `store_locked:${rewardInfo.storeName}`;
    } else if (rewardInfo.restriction) {
      redemptionRestriction = rewardInfo.restriction;
    }

    if (!redemptionRestriction) {
      console.log(`⚠️  Skipping ${card.name} - could not determine restriction`);
      skipped++;
      continue;
    }

    // Update the card
    const { error: updateError } = await supabase
      .from('cached_cards')
      .update({ redemption_restriction: redemptionRestriction })
      .eq('id', card.id);

    if (updateError) {
      console.error(`❌ Error updating ${card.name}:`, updateError);
      errors++;
    } else {
      updated++;
      console.log(`✅ Updated ${card.name}: ${redemptionRestriction}`);
    }

    // Rate limit to avoid overwhelming the database
    await new Promise(resolve => setTimeout(resolve, 50));
  }

  console.log('\n✅ Backfill complete!');
  console.log(`   - Total cards: ${cards.length}`);
  console.log(`   - Updated: ${updated}`);
  console.log(`   - Skipped: ${skipped}`);
  console.log(`   - Errors: ${errors}`);
}

// Run the backfill
backfillRedemptionRestrictions()
  .then(() => {
    console.log('✅ Script completed successfully');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Script failed:', error);
    process.exit(1);
  });
