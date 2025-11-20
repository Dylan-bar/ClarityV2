import { createClient } from '@supabase/supabase-js';
import OpenAI from 'openai';
import * as dotenv from 'dotenv';

dotenv.config({ path: '.env' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const openaiApiKey = process.env.OPENAI_API_KEY!;

const supabase = createClient(supabaseUrl, supabaseKey);
const openai = new OpenAI({ apiKey: openaiApiKey });

interface CardInfo {
  id: string;
  slug: string;
  issuer: string;
  raw_data: any;
}

interface RewardDetection {
  reward_program: string | null;
  reward_type: 'cashback' | 'transferable_points' | 'airline_miles' | 'hotel_points';
  confidence_score: number;
  reasoning?: string;
}

interface ConversionRate {
  program_name: string;
  default_cents_per_point: number;
}

const BATCH_SIZE = 10;
const DELAY_BETWEEN_BATCHES = 2000;

async function getConversionRates(): Promise<ConversionRate[]> {
  const { data, error } = await supabase
    .from('reward_conversion_rates')
    .select('program_name, default_cents_per_point')
    .order('program_name');

  if (error) {
    console.error('Error fetching conversion rates:', error);
    return [];
  }

  return data || [];
}

async function detectRewardPrograms(cards: CardInfo[], conversionRates: ConversionRate[]): Promise<Map<string, RewardDetection>> {
  const programList = conversionRates
    .filter(r => r.program_name !== 'Cashback')
    .map(r => r.program_name)
    .join('\n- ');

  const cardsInfo = cards.map(card => ({
    id: card.id,
    slug: card.slug,
    issuer: card.issuer,
    baseSpendEarnCategory: card.raw_data?.baseSpendEarnCategory || 'unknown'
  }));

  const prompt = `You are a credit card rewards expert. Analyze these credit cards and determine which rewards program each card belongs to.

Available rewards programs:
- ${programList}

For cashback cards (where baseSpendEarnCategory is "cash" or the card clearly only earns cashback), set reward_program to null and reward_type to "cashback".

For each card, return:
- reward_program: exact program name from the list above, or null for cashback cards
- reward_type: one of "cashback", "transferable_points", "airline_miles", "hotel_points"
- confidence_score: 0.0 to 1.0 indicating your confidence
- reasoning: brief explanation of your decision

Cards to analyze:
${JSON.stringify(cardsInfo, null, 2)}

Rules:
1. Co-branded airline cards (United, Delta, American, etc.) should be assigned to their airline's loyalty program
2. Co-branded hotel cards (Marriott, Hilton, Hyatt, IHG, etc.) should be assigned to their hotel's loyalty program
3. Chase-issued cards typically earn Chase Ultimate Rewards (unless co-branded)
4. Amex-issued cards typically earn American Express Membership Rewards (unless co-branded)
5. Citi-issued cards may earn Citi ThankYou Points (unless co-branded)
6. Capital One cards typically earn Capital One Miles
7. If baseSpendEarnCategory is "cash", it's a cashback card (reward_program = null, reward_type = "cashback")
8. Business cards follow the same rules as consumer cards for reward programs

Return your response as a JSON object with a "cards" array like this:
{
  "cards": [
    {
      "id": "card-id-here",
      "reward_program": "Chase Ultimate Rewards",
      "reward_type": "transferable_points",
      "confidence_score": 0.95,
      "reasoning": "Brief explanation"
    }
  ]
}

IMPORTANT: Use null (not the string "null") for cashback cards' reward_program field.`;

  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'You are a credit card rewards expert. You must return a JSON object with a "cards" array containing the analysis results.'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      temperature: 0.3,
      response_format: { type: 'json_object' }
    });

    const content = response.choices[0].message.content;
    if (!content) {
      throw new Error('No response from OpenAI');
    }

    let parsed;
    try {
      parsed = JSON.parse(content);
    } catch (e) {
      console.error('Failed to parse OpenAI response:', content);
      throw e;
    }

    const detections = parsed.cards || [];

    if (!Array.isArray(detections)) {
      console.error('Invalid response structure:', parsed);
      throw new Error('Expected "cards" array in response');
    }

    const resultMap = new Map<string, RewardDetection>();
    for (const detection of detections) {
      resultMap.set(detection.id, {
        reward_program: detection.reward_program,
        reward_type: detection.reward_type,
        confidence_score: detection.confidence_score,
        reasoning: detection.reasoning
      });
    }

    return resultMap;
  } catch (error) {
    console.error('Error calling OpenAI API:', error);
    throw error;
  }
}

async function updateCardWithRewardProgram(
  cardId: string,
  detection: RewardDetection,
  conversionRates: ConversionRate[]
) {
  let centsPerPoint = null;

  if (detection.reward_program) {
    const rate = conversionRates.find(r => r.program_name === detection.reward_program);
    centsPerPoint = rate?.default_cents_per_point || null;
  } else if (detection.reward_type === 'cashback') {
    centsPerPoint = 1.0;
  }

  const { error } = await supabase
    .from('cached_cards')
    .update({
      reward_program: detection.reward_program,
      reward_type: detection.reward_type,
      cents_per_point: centsPerPoint,
      ai_confidence_score: detection.confidence_score
    })
    .eq('id', cardId);

  if (error) {
    console.error(`Error updating card ${cardId}:`, error);
    return false;
  }

  return true;
}

async function processAllCards() {
  console.log('🚀 Starting AI-powered reward program detection...\n');

  const conversionRates = await getConversionRates();
  console.log(`✓ Loaded ${conversionRates.length} conversion rates\n`);

  const { data: cards, error: fetchError } = await supabase
    .from('cached_cards')
    .select('id, slug, issuer, raw_data')
    .is('reward_program', null)
    .order('issuer, slug');

  if (fetchError) {
    console.error('Error fetching cards:', fetchError);
    return;
  }

  if (!cards || cards.length === 0) {
    console.log('No cards to process (all cards already have reward programs assigned)');
    return;
  }

  console.log(`📊 Found ${cards.length} cards to process\n`);

  let processedCount = 0;
  let successCount = 0;
  let errorCount = 0;
  const lowConfidenceCards: Array<{ slug: string; score: number; reasoning: string }> = [];

  for (let i = 0; i < cards.length; i += BATCH_SIZE) {
    const batch = cards.slice(i, i + BATCH_SIZE);
    const batchNum = Math.floor(i / BATCH_SIZE) + 1;
    const totalBatches = Math.ceil(cards.length / BATCH_SIZE);

    console.log(`\n📦 Processing batch ${batchNum}/${totalBatches} (${batch.length} cards)...`);

    try {
      const detections = await detectRewardPrograms(batch, conversionRates);

      for (const card of batch) {
        const detection = detections.get(card.id);

        if (detection) {
          const success = await updateCardWithRewardProgram(card.id, detection, conversionRates);

          if (success) {
            successCount++;
            const programName = detection.reward_program || 'Cashback';
            console.log(`  ✓ ${card.slug}: ${programName} (${detection.reward_type}) - confidence: ${detection.confidence_score}`);

            if (detection.confidence_score < 0.7) {
              lowConfidenceCards.push({
                slug: card.slug,
                score: detection.confidence_score,
                reasoning: detection.reasoning || 'No reasoning provided'
              });
            }
          } else {
            errorCount++;
            console.log(`  ✗ ${card.slug}: Failed to update`);
          }
        } else {
          errorCount++;
          console.log(`  ✗ ${card.slug}: No detection result`);
        }

        processedCount++;
      }

      if (i + BATCH_SIZE < cards.length) {
        console.log(`\n⏳ Waiting ${DELAY_BETWEEN_BATCHES}ms before next batch...`);
        await new Promise(resolve => setTimeout(resolve, DELAY_BETWEEN_BATCHES));
      }
    } catch (error) {
      console.error(`\n❌ Error processing batch ${batchNum}:`, error);
      errorCount += batch.length;
      processedCount += batch.length;
    }
  }

  console.log('\n' + '='.repeat(60));
  console.log('📈 SUMMARY');
  console.log('='.repeat(60));
  console.log(`Total cards processed: ${processedCount}`);
  console.log(`✓ Successfully updated: ${successCount}`);
  console.log(`✗ Errors: ${errorCount}`);

  if (lowConfidenceCards.length > 0) {
    console.log(`\n⚠️  Low confidence detections (< 0.7): ${lowConfidenceCards.length}`);
    console.log('\nCards that may need manual review:');
    lowConfidenceCards.forEach(card => {
      console.log(`  - ${card.slug} (score: ${card.score})`);
      console.log(`    Reasoning: ${card.reasoning}`);
    });
  }

  const { data: summaryData, error: summaryError } = await supabase
    .from('cached_cards')
    .select('reward_type, reward_program')
    .not('reward_program', 'is', null)
    .order('reward_type, reward_program');

  if (!summaryError && summaryData) {
    console.log('\n📊 Distribution by Reward Type:');
    const typeCounts = summaryData.reduce((acc, card) => {
      acc[card.reward_type] = (acc[card.reward_type] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    Object.entries(typeCounts).forEach(([type, count]) => {
      console.log(`  ${type}: ${count} cards`);
    });

    console.log('\n📊 Distribution by Program:');
    const programCounts = summaryData.reduce((acc, card) => {
      const program = card.reward_program || 'Unknown';
      acc[program] = (acc[program] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    Object.entries(programCounts)
      .sort((a, b) => b[1] - a[1])
      .forEach(([program, count]) => {
        console.log(`  ${program}: ${count} cards`);
      });
  }

  console.log('\n✅ Detection complete!');
}

processAllCards().catch(console.error);
