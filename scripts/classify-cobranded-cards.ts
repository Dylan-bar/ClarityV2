import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';

dotenv.config({ path: '.env' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

const supabase = createClient(supabaseUrl, supabaseKey);

async function classifyCobrandedCards() {
  console.log('🔍 Starting co-branded loyalty card classification...\n');

  // Fetch all cards
  const { data: allCards, error: fetchError } = await supabase
    .from('cached_cards')
    .select('id, slug, reward_type, reward_program, is_cobranded_loyalty_card')
    .eq('is_active', true)
    .order('reward_type, slug');

  if (fetchError) {
    console.error('❌ Error fetching cards:', fetchError);
    return;
  }

  if (!allCards || allCards.length === 0) {
    console.log('⚠️ No cards found in database');
    return;
  }

  console.log(`📊 Found ${allCards.length} active cards\n`);

  let cobrandedCount = 0;
  let flexibleCount = 0;
  let unknownCount = 0;
  let updatedCount = 0;

  // Classify cards based on reward_type
  for (const card of allCards) {
    let shouldBeCobranded: boolean;

    if (card.reward_type === 'airline_miles' || card.reward_type === 'hotel_points') {
      shouldBeCobranded = true;
      cobrandedCount++;
    } else if (card.reward_type === 'cashback' || card.reward_type === 'transferable_points') {
      shouldBeCobranded = false;
      flexibleCount++;
    } else {
      shouldBeCobranded = false;
      unknownCount++;
      console.log(`⚠️ Unknown reward type for ${card.slug}: ${card.reward_type}`);
    }

    // Update if classification changed
    if (card.is_cobranded_loyalty_card !== shouldBeCobranded) {
      const { error: updateError } = await supabase
        .from('cached_cards')
        .update({ is_cobranded_loyalty_card: shouldBeCobranded })
        .eq('id', card.id);

      if (updateError) {
        console.error(`❌ Error updating ${card.slug}:`, updateError);
      } else {
        updatedCount++;
        const type = shouldBeCobranded ? 'CO-BRANDED' : 'FLEXIBLE';
        console.log(`✓ ${card.slug}: ${type} (${card.reward_program || 'No program'})`);
      }
    }
  }

  console.log('\n' + '='.repeat(70));
  console.log('📈 CLASSIFICATION SUMMARY');
  console.log('='.repeat(70));
  console.log(`Total cards processed: ${allCards.length}`);
  console.log(`✓ Co-branded loyalty cards (airline/hotel): ${cobrandedCount}`);
  console.log(`✓ Flexible rewards cards (cashback/transferable): ${flexibleCount}`);
  console.log(`⚠️ Unknown/missing reward type: ${unknownCount}`);
  console.log(`🔄 Cards updated: ${updatedCount}`);

  // Display breakdown by reward type
  const { data: breakdown, error: breakdownError } = await supabase
    .from('cached_cards')
    .select('reward_type, is_cobranded_loyalty_card')
    .eq('is_active', true);

  if (!breakdownError && breakdown) {
    console.log('\n📊 Breakdown by Reward Type:');
    const typeCounts = breakdown.reduce((acc, card) => {
      const key = `${card.reward_type || 'unknown'} (${card.is_cobranded_loyalty_card ? 'co-branded' : 'flexible'})`;
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    Object.entries(typeCounts)
      .sort((a, b) => b[1] - a[1])
      .forEach(([type, count]) => {
        console.log(`  ${type}: ${count} cards`);
      });
  }

  // Show examples of each type
  const { data: cobrandedExamples, error: cobrandedError } = await supabase
    .from('cached_cards')
    .select('slug, reward_program, reward_type')
    .eq('is_active', true)
    .eq('is_cobranded_loyalty_card', true)
    .limit(10);

  if (!cobrandedError && cobrandedExamples && cobrandedExamples.length > 0) {
    console.log('\n🏨 Co-Branded Card Examples (will be filtered by default):');
    cobrandedExamples.forEach(card => {
      console.log(`  - ${card.slug} (${card.reward_program})`);
    });
  }

  const { data: flexibleExamples, error: flexibleError } = await supabase
    .from('cached_cards')
    .select('slug, reward_program, reward_type')
    .eq('is_active', true)
    .eq('is_cobranded_loyalty_card', false)
    .limit(10);

  if (!flexibleError && flexibleExamples && flexibleExamples.length > 0) {
    console.log('\n💳 Flexible Card Examples (shown in default searches):');
    flexibleExamples.forEach(card => {
      console.log(`  - ${card.slug} (${card.reward_program || 'Cashback'})`);
    });
  }

  console.log('\n✅ Classification complete!');
}

classifyCobrandedCards().catch(console.error);
