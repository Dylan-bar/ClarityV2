import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';

dotenv.config({ path: '.env' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

const supabase = createClient(supabaseUrl, supabaseKey);

async function testCobrandedFilter() {
  console.log('🧪 Testing Co-Branded Card Filter\n');
  console.log('='.repeat(70));

  // Test 1: Get all co-branded cards
  console.log('\n📊 TEST 1: All co-branded loyalty cards in database');
  console.log('='.repeat(70));

  const { data: cobrandedCards, error: cobrandedError } = await supabase
    .from('cached_cards')
    .select('slug, name, reward_program, reward_type, is_cobranded_loyalty_card')
    .eq('is_active', true)
    .eq('is_cobranded_loyalty_card', true)
    .order('reward_type, slug');

  if (cobrandedError) {
    console.error('❌ Error:', cobrandedError);
  } else if (cobrandedCards) {
    console.log(`Found ${cobrandedCards.length} co-branded loyalty cards:\n`);

    const byType = cobrandedCards.reduce((acc, card) => {
      const type = card.reward_type || 'unknown';
      if (!acc[type]) acc[type] = [];
      acc[type].push(card);
      return acc;
    }, {} as Record<string, any[]>);

    for (const [type, cards] of Object.entries(byType)) {
      console.log(`\n${type.toUpperCase()}:`);
      cards.forEach(card => {
        console.log(`  - ${card.slug || card.name}`);
        console.log(`    Program: ${card.reward_program}`);
      });
    }
  }

  // Test 2: Get all flexible cards
  console.log('\n\n📊 TEST 2: Sample flexible rewards cards');
  console.log('='.repeat(70));

  const { data: flexibleCards, error: flexibleError } = await supabase
    .from('cached_cards')
    .select('slug, name, reward_program, reward_type, is_cobranded_loyalty_card')
    .eq('is_active', true)
    .eq('is_cobranded_loyalty_card', false)
    .not('reward_type', 'is', null)
    .order('reward_type, slug')
    .limit(20);

  if (flexibleError) {
    console.error('❌ Error:', flexibleError);
  } else if (flexibleCards) {
    console.log(`Sample of ${flexibleCards.length} flexible cards:\n`);

    const byType = flexibleCards.reduce((acc, card) => {
      const type = card.reward_type || 'unknown';
      if (!acc[type]) acc[type] = [];
      acc[type].push(card);
      return acc;
    }, {} as Record<string, any[]>);

    for (const [type, cards] of Object.entries(byType)) {
      console.log(`\n${type.toUpperCase()}:`);
      cards.slice(0, 5).forEach(card => {
        console.log(`  - ${card.slug || card.name}`);
        console.log(`    Program: ${card.reward_program || 'N/A'}`);
      });
    }
  }

  // Test 3: Verify specific brands
  console.log('\n\n📊 TEST 3: Specific brand checks');
  console.log('='.repeat(70));

  const brandsToCheck = [
    { program: 'Hilton Honors', expectedCobranded: true },
    { program: 'IHG One Rewards', expectedCobranded: true },
    { program: 'Chase Ultimate Rewards', expectedCobranded: false },
    { program: 'American Express Membership Rewards', expectedCobranded: false },
    { program: 'Delta SkyMiles', expectedCobranded: true },
    { program: 'United MileagePlus', expectedCobranded: true }
  ];

  for (const brand of brandsToCheck) {
    const { data: cards, error } = await supabase
      .from('cached_cards')
      .select('slug, name, reward_program, reward_type, is_cobranded_loyalty_card')
      .eq('is_active', true)
      .eq('reward_program', brand.program)
      .limit(3);

    if (!error && cards && cards.length > 0) {
      const allCorrect = cards.every(c => c.is_cobranded_loyalty_card === brand.expectedCobranded);
      const status = allCorrect ? '✅' : '❌';
      console.log(`\n${status} ${brand.program} (expected: ${brand.expectedCobranded ? 'co-branded' : 'flexible'})`);
      cards.forEach(card => {
        const cardStatus = card.is_cobranded_loyalty_card === brand.expectedCobranded ? '✓' : '✗';
        console.log(`  ${cardStatus} ${card.slug}: is_cobranded = ${card.is_cobranded_loyalty_card}`);
      });
    }
  }

  console.log('\n\n✅ Test complete!');
}

testCobrandedFilter().catch(console.error);
