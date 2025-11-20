import { createClient } from '@supabase/supabase-js';
import OpenAI from 'openai';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseAnonKey);

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || '',
});

interface VerificationResult {
  isActive: boolean;
  confidence: 'high' | 'medium' | 'low';
  reason: string;
  details: string;
}

/**
 * Uses OpenAI to verify if a credit card is still available for applications
 */
async function verifyCardWithAI(cardName: string, issuer: string, cardUrl?: string): Promise<VerificationResult> {
  try {
    const prompt = `You are a credit card availability checker. Your job is to determine if a credit card is currently available for new applications.

Card Information:
- Card Name: ${cardName}
- Issuer: ${issuer}
${cardUrl ? `- Application URL: ${cardUrl}` : ''}

Based on your knowledge (training data up to April 2024), determine if this card is:
1. ACTIVE - Currently available for new applications
2. DISCONTINUED - No longer offered or accepting applications
3. RENAMED - The card was renamed or rebranded to another product

Common signs of discontinued cards:
- Cards explicitly marked as "no longer available"
- Cards that were discontinued before 2024
- Cards replaced by newer versions with different names
- Limited-time promotional cards that have ended

Respond in JSON format:
{
  "status": "ACTIVE" | "DISCONTINUED" | "RENAMED" | "UNKNOWN",
  "confidence": "high" | "medium" | "low",
  "reason": "Brief explanation of your determination",
  "newName": "If renamed, what is the new card name (optional)"
}

Be conservative: if you're not sure, mark as "UNKNOWN" with low confidence.`;

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'You are a credit card expert that helps identify discontinued or renamed cards. Respond only with valid JSON.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0.3,
      max_tokens: 300,
      response_format: { type: 'json_object' }
    });

    const responseText = completion.choices[0]?.message?.content?.trim() || '{}';
    const result = JSON.parse(responseText);

    const isActive = result.status === 'ACTIVE' || result.status === 'UNKNOWN';
    const reason = result.status === 'DISCONTINUED'
      ? `Discontinued: ${result.reason}`
      : result.status === 'RENAMED'
      ? `Renamed to: ${result.newName || 'unknown'} - ${result.reason}`
      : result.status === 'UNKNOWN'
      ? `Unable to verify: ${result.reason}`
      : `Active: ${result.reason}`;

    return {
      isActive,
      confidence: result.confidence || 'low',
      reason,
      details: responseText
    };
  } catch (error) {
    console.error('Error verifying card with AI:', error);
    return {
      isActive: true, // Default to active on error
      confidence: 'low',
      reason: 'Verification failed - defaulting to active',
      details: error instanceof Error ? error.message : 'Unknown error'
    };
  }
}

/**
 * Main verification script
 */
async function verifyAllCards() {
  console.log('🔍 Starting card availability verification...\n');

  // First, check if the migration has been applied
  const { data: columnCheck } = await supabase
    .from('cached_cards')
    .select('is_active')
    .limit(1);

  if (!columnCheck) {
    console.error('❌ Error: is_active column does not exist. Please run migration first.');
    console.error('Run: npx supabase migration up');
    process.exit(1);
  }

  // Fetch all cards from cache
  const { data: cards, error } = await supabase
    .from('cached_cards')
    .select('id, card_key, name, issuer, raw_data, is_active')
    .order('name');

  if (error || !cards) {
    console.error('❌ Error fetching cards:', error);
    process.exit(1);
  }

  console.log(`📊 Found ${cards.length} cards to verify\n`);

  let activeCount = 0;
  let inactiveCount = 0;
  let verifiedCount = 0;
  let skippedCount = 0;
  let errorCount = 0;

  // Check if any cards are already marked inactive from raw_data
  const alreadyInactive = cards.filter(card => {
    const rawArray = Array.isArray(card.raw_data) ? card.raw_data : [card.raw_data];
    return rawArray[0]?.isActive === 0;
  });

  console.log(`ℹ️  ${alreadyInactive.length} cards already marked inactive in raw_data\n`);

  for (let i = 0; i < cards.length; i++) {
    const card = cards[i];
    const cardNum = i + 1;

    console.log(`[${cardNum}/${cards.length}] Checking: ${card.name} (${card.issuer})`);

    // Check raw_data for isActive flag first
    const rawArray = Array.isArray(card.raw_data) ? card.raw_data : [card.raw_data];
    const isActiveInAPI = rawArray[0]?.isActive;
    const cardUrl = rawArray[0]?.cardUrl || '';

    if (isActiveInAPI === 0) {
      console.log(`  ⚠️  Already marked inactive in API data`);

      // Update the database
      const { error: updateError } = await supabase
        .from('cached_cards')
        .update({
          is_active: false,
          inactive_reason: 'Marked as inactive by API (isActive: 0)',
          last_verified: new Date().toISOString()
        })
        .eq('id', card.id);

      if (updateError) {
        console.error(`  ❌ Error updating card: ${updateError.message}`);
        errorCount++;
      } else {
        console.log(`  ✅ Marked as inactive`);
        inactiveCount++;
      }

      verifiedCount++;
      continue;
    }

    // Use AI to verify cards that aren't already marked inactive
    try {
      const verification = await verifyCardWithAI(card.name, card.issuer, cardUrl);

      if (!verification.isActive) {
        console.log(`  ❌ INACTIVE - ${verification.reason} (confidence: ${verification.confidence})`);

        // Update the database
        const { error: updateError } = await supabase
          .from('cached_cards')
          .update({
            is_active: false,
            inactive_reason: verification.reason,
            last_verified: new Date().toISOString()
          })
          .eq('id', card.id);

        if (updateError) {
          console.error(`  ❌ Error updating card: ${updateError.message}`);
          errorCount++;
        } else {
          inactiveCount++;
        }
      } else {
        console.log(`  ✅ Active (confidence: ${verification.confidence})`);

        // Update last_verified timestamp
        const { error: updateError } = await supabase
          .from('cached_cards')
          .update({
            is_active: true,
            last_verified: new Date().toISOString()
          })
          .eq('id', card.id);

        if (updateError) {
          console.error(`  ⚠️  Error updating timestamp: ${updateError.message}`);
        }

        activeCount++;
      }

      verifiedCount++;

      // Rate limiting - wait 1 second between API calls
      if (cardNum < cards.length) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    } catch (error) {
      console.error(`  ❌ Error verifying card:`, error);
      errorCount++;
    }
  }

  console.log('\n' + '='.repeat(60));
  console.log('📊 Verification Summary:');
  console.log('='.repeat(60));
  console.log(`Total cards checked: ${cards.length}`);
  console.log(`✅ Active cards: ${activeCount}`);
  console.log(`❌ Inactive cards: ${inactiveCount}`);
  console.log(`⚠️  Errors: ${errorCount}`);
  console.log(`📝 Verified: ${verifiedCount}`);
  console.log('='.repeat(60));

  // Show inactive cards list
  if (inactiveCount > 0) {
    console.log('\n❌ Inactive Cards:');
    const { data: inactiveCards } = await supabase
      .from('cached_cards')
      .select('name, issuer, inactive_reason')
      .eq('is_active', false)
      .order('name');

    if (inactiveCards) {
      inactiveCards.forEach((card, i) => {
        console.log(`  ${i + 1}. ${card.name} (${card.issuer})`);
        console.log(`     Reason: ${card.inactive_reason}`);
      });
    }
  }
}

// Run the verification
verifyAllCards()
  .then(() => {
    console.log('\n✅ Verification complete!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Fatal error:', error);
    process.exit(1);
  });
