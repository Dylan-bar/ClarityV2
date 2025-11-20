/**
 * Test script to verify business card filtering
 *
 * Run with: node run-test-business-card-filter.js
 */

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function testBusinessCardFilter() {
  console.log('🔍 Testing business card filtering...\n');

  // Fetch all cards with card_type
  const { data: allCards, error } = await supabase
    .from('cached_cards')
    .select('card_key, name, card_type')
    .order('name');

  if (error) {
    console.error('❌ Error:', error);
    return;
  }

  if (!allCards || allCards.length === 0) {
    console.log('⚠️ No cards found');
    return;
  }

  const businessCards = allCards.filter(c => c.card_type === 'business');
  const personalCards = allCards.filter(c => c.card_type === 'personal');

  console.log(`📊 Statistics:`);
  console.log(`   Total cards: ${allCards.length}`);
  console.log(`   Business cards: ${businessCards.length}`);
  console.log(`   Personal cards: ${personalCards.length}`);

  console.log(`\n💼 Sample Business Cards (first 10):`);
  businessCards.slice(0, 10).forEach((card, i) => {
    console.log(`   ${i + 1}. ${card.name}`);
  });

  console.log(`\n👤 Sample Personal Cards (first 10):`);
  personalCards.slice(0, 10).forEach((card, i) => {
    console.log(`   ${i + 1}. ${card.name}`);
  });
}

testBusinessCardFilter().catch(console.error);
