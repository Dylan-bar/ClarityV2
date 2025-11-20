import { config } from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import { generateCardDescription } from '../lib/generate-description';

config();

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

console.log('Environment check:');
console.log('- URL:', supabaseUrl ? '✓' : '✗');
console.log('- Key:', supabaseKey ? `✓ (${supabaseKey.substring(0, 10)}...)` : '✗');

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing Supabase credentials');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

interface CachedCard {
  id: string;
  card_key: string;
  name: string;
  issuer: string;
  description: string;
  raw_data: any;
}

async function regenerateAllDescriptions() {
  console.log('🔄 Starting description generation...\n');

  try {
    // Fetch ALL cards
    const { data: allCards, error } = await supabase
      .from('cached_cards')
      .select('id, card_key, name, issuer, description, raw_data')
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Error fetching cards:', error);
      process.exit(1);
    }

    if (!allCards || allCards.length === 0) {
      console.log('✅ No cards found in database!');
      return;
    }

    // Filter to only cards that need descriptions (short or placeholder text)
    const cards = allCards.filter((card: CachedCard) => {
      return !card.description ||
             card.description.length < 400 ||
             card.description.includes('We\'ll add a description') ||
             card.description.includes('…');
    });

    console.log(`Found ${allCards.length} total cards in database`);
    console.log(`Found ${cards.length} cards needing descriptions\n`);
    console.log('📊 Generating descriptions...\n');

    let successCount = 0;
    let failCount = 0;
    let skippedCount = 0;
    let totalTokensEstimate = 0;

    const batchSize = 20;
    const delayBetweenBatches = 2000; // 2 seconds between batches

    for (let i = 0; i < cards.length; i++) {
      const card = cards[i] as CachedCard;
      const progress = `[${i + 1}/${cards.length}]`;

      console.log(`${progress} Processing: ${card.name} (${card.issuer})`);

      try {
        if (!card.raw_data || typeof card.raw_data !== 'object') {
          console.log(`  ⚠️  Skipping - no raw_data available`);
          skippedCount++;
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

        // Estimate tokens used (rough approximation)
        const estimatedTokens = Math.ceil((description.length + 300) / 3);
        totalTokensEstimate += estimatedTokens;

        console.log(`  ✅ Description generated (${description.length} chars)`);
        console.log(`     "${description.substring(0, 80)}..."\n`);
        successCount++;

        // Add delay between requests to avoid rate limits
        if (i < cards.length - 1) {
          // Longer delay every batch
          if ((i + 1) % batchSize === 0) {
            console.log(`  ⏸️  Batch complete. Waiting ${delayBetweenBatches/1000}s before next batch...\n`);
            await new Promise(resolve => setTimeout(resolve, delayBetweenBatches));
          } else {
            // Small delay between individual requests
            await new Promise(resolve => setTimeout(resolve, 500));
          }
        }
      } catch (error: any) {
        console.error(`  ❌ Error processing card:`, error?.message || error);
        failCount++;

        // If rate limited, wait longer
        if (error?.message?.includes('rate') || error?.status === 429) {
          console.log(`  ⏸️  Rate limited. Waiting 10 seconds...\n`);
          await new Promise(resolve => setTimeout(resolve, 10000));
        }
      }
    }

    // Calculate estimated cost
    const inputTokens = totalTokensEstimate * 0.6; // 60% input
    const outputTokens = totalTokensEstimate * 0.4; // 40% output
    const estimatedCost = (inputTokens / 1000000 * 0.150) + (outputTokens / 1000000 * 0.600);

    console.log('\n' + '='.repeat(60));
    console.log('📊 Final Summary:');
    console.log('='.repeat(60));
    console.log(`   ✅ Successful: ${successCount}`);
    console.log(`   ❌ Failed: ${failCount}`);
    console.log(`   ⏭️  Skipped: ${skippedCount}`);
    console.log(`   📝 Total processed: ${cards.length}`);
    console.log('');
    console.log('💰 Cost Estimate:');
    console.log(`   Tokens used: ~${totalTokensEstimate.toLocaleString()}`);
    console.log(`   Estimated cost: $${estimatedCost.toFixed(4)}`);
    console.log('='.repeat(60));

  } catch (error) {
    console.error('Fatal error during generation:', error);
    process.exit(1);
  }
}

regenerateAllDescriptions()
  .then(() => {
    console.log('\n✨ Description generation complete!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n💥 Generation failed:', error);
    process.exit(1);
  });
