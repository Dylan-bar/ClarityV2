import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing Supabase credentials');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function fixCitiCustomCash() {
  console.log('🔧 Fixing Citi Custom Cash rewards display...');

  const { data: card, error: fetchError } = await supabase
    .from('cached_cards')
    .select('*')
    .eq('card_key', 'citi-customcash')
    .maybeSingle();

  if (fetchError) {
    console.error('❌ Error fetching card:', fetchError);
    return;
  }

  if (!card) {
    console.log('⚠️  Citi Custom Cash card not found in database');
    return;
  }

  console.log('📝 Current rewards text:', card.rewards);

  const newRewardsText = '5% cash back on top eligible spend category up to $500 spent per billing cycle, then 1%';

  const { error: updateError } = await supabase
    .from('cached_cards')
    .update({
      rewards: newRewardsText,
      last_updated: new Date().toISOString(),
    })
    .eq('card_key', 'citi-customcash');

  if (updateError) {
    console.error('❌ Error updating card:', updateError);
    return;
  }

  console.log('✅ Successfully updated Citi Custom Cash rewards text to:');
  console.log('   ', newRewardsText);
}

fixCitiCustomCash()
  .then(() => {
    console.log('Done!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Error:', error);
    process.exit(1);
  });
