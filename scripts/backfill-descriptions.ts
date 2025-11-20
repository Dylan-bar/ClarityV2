import { config } from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import { generateCardDescription } from '../lib/generate-description';

config();

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('Missing Supabase credentials');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

interface CachedCard {
  id: string;
  card_key: string;
  name: string;
  description: string;
  raw_data: any;
}

async function backfillDescriptions() {
  console.log('🔄 Starting description backfill process...\n');

  try {
    // Fetch all cards with empty descriptions
    const { data: cards, error } = await supabase
      .from('cached_cards')
      .select('id, card_key, name, description, raw_data')
      .or('description.is.null,description.eq.')
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Error fetching cards:', error);
      process.exit(1);
    }

    if (!cards || cards.length === 0) {
      console.log('✅ No cards need description backfill!');
      return;
    }

    console.log(`Found ${cards.length} cards without descriptions\n`);

    let successCount = 0;
    let failCount = 0;

    for (let i = 0; i < cards.length; i++) {
      const card = cards[i] as CachedCard;
      console.log(`[${i + 1}/${cards.length}] Processing: ${card.name}`);

      try {
        if (!card.raw_data || typeof card.raw_data !== 'object') {
          console.log(`  ⚠️  Skipping - no raw_data available`);
          failCount++;
          continue;
        }

        // Generate description using OpenAI
        const description = await generateCardDescription(card.raw_data);

        if (!description || description.trim() === '') {
          console.log(`  ⚠️  Failed to generate description`);
          failCount++;
          continue;
        }

        // Update the card in the database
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

        console.log(`  ✅ Description generated and saved`);
        console.log(`     "${description.substring(0, 80)}..."\n`);
        successCount++;

        // Add a small delay to avoid rate limits
        if (i < cards.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      } catch (error) {
        console.error(`  ❌ Error processing card:`, error);
        failCount++;
      }
    }

    console.log('\n📊 Backfill Summary:');
    console.log(`   ✅ Successful: ${successCount}`);
    console.log(`   ❌ Failed: ${failCount}`);
    console.log(`   📝 Total processed: ${cards.length}`);

  } catch (error) {
    console.error('Fatal error during backfill:', error);
    process.exit(1);
  }
}

backfillDescriptions()
  .then(() => {
    console.log('\n✨ Backfill complete!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n💥 Backfill failed:', error);
    process.exit(1);
  });
