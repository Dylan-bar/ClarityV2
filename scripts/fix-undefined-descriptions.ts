import { createClient } from '@supabase/supabase-js';
import { generateCardDescription } from '../lib/generate-description';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.error('Missing Supabase credentials');
  console.error('URL:', supabaseUrl);
  console.error('Has anon key:', !!supabaseAnonKey);
  process.exit(1);
}

const supabaseKey = (supabaseServiceKey && supabaseServiceKey !== 'your-service-role-key-here')
  ? supabaseServiceKey
  : supabaseAnonKey;

console.log('Using Supabase key type:', supabaseKey === supabaseServiceKey ? 'service_role' : 'anon');

const supabase = createClient(supabaseUrl, supabaseKey);

interface CachedCard {
  id: number;
  card_key: string;
  name: string;
  description: string;
  raw_data: any;
}

async function fixUndefinedDescriptions() {
  console.log('🔄 Starting fix for undefined descriptions...\n');

  try {
    const { data: cards, error } = await supabase
      .from('cached_cards')
      .select('id, card_key, name, description, raw_data')
      .like('description', '%undefined%')
      .order('name');

    if (error) {
      console.error('Error fetching cards:', error);
      return;
    }

    if (!cards || cards.length === 0) {
      console.log('✅ No cards with undefined in descriptions!');
      return;
    }

    console.log(`Found ${cards.length} cards with "undefined" in descriptions\n`);
    console.log('📊 Regenerating descriptions...\n');

    let successCount = 0;
    let failCount = 0;

    for (let i = 0; i < cards.length; i++) {
      const card = cards[i];
      console.log(`\n[${i + 1}/${cards.length}] ${card.name}`);
      console.log(`  Card Key: ${card.card_key}`);

      try {
        if (!card.raw_data) {
          console.log(`  ⚠️  No raw_data available, skipping`);
          failCount++;
          continue;
        }

        const rawDataArray = Array.isArray(card.raw_data) ? card.raw_data : [card.raw_data];
        const rawDataObj = rawDataArray[0];

        if (!rawDataObj.cardName && !card.name) {
          console.log(`  ⚠️  No card name available in raw_data or cached name`);
          failCount++;
          continue;
        }

        console.log(`  🤖 Generating new description...`);
        const description = await generateCardDescription(card.raw_data);

        if (!description || description.trim() === '') {
          console.log(`  ⚠️  Failed to generate description`);
          failCount++;
          continue;
        }

        const { error: updateError } = await supabase
          .from('cached_cards')
          .update({
            description,
            last_updated: new Date().toISOString()
          })
          .eq('id', card.id);

        if (updateError) {
          console.error(`  ❌ Error updating card:`, updateError);
          failCount++;
          continue;
        }

        console.log(`  ✅ Description updated (${description.length} chars)`);
        console.log(`     "${description.substring(0, 80)}..."`);
        successCount++;

        if (i < cards.length - 1) {
          console.log(`  ⏱️  Rate limiting... (waiting 1s)`);
          await new Promise(resolve => setTimeout(resolve, 1000));
        }

      } catch (error) {
        console.error(`  ❌ Exception:`, error);
        failCount++;
      }
    }

    console.log('\n' + '='.repeat(50));
    console.log('📊 SUMMARY');
    console.log('='.repeat(50));
    console.log(`Total cards processed: ${cards.length}`);
    console.log(`✅ Successfully updated: ${successCount}`);
    console.log(`❌ Failed: ${failCount}`);
    console.log('='.repeat(50));

  } catch (error) {
    console.error('Fatal error:', error);
    process.exit(1);
  }
}

fixUndefinedDescriptions().catch(console.error);
