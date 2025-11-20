/**
 * Script to classify credit cards as 'business' or 'personal' using GPT
 *
 * This script:
 * 1. Fetches all cards from cached_cards
 * 2. Uses GPT to determine if each card is a business or personal card based on name
 * 3. Updates the card_type column in the database
 *
 * Run with: node run-classify-card-types.js
 */

import OpenAI from 'openai';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(supabaseUrl, supabaseServiceKey);

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY!,
});

async function classifyCardType(cardName: string): Promise<'business' | 'personal'> {
  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'You are a credit card classifier. Respond with ONLY "business" or "personal" based on the card name. Business cards typically have "Business" in the name or are specifically marketed to businesses. Personal cards are for individual consumers.',
        },
        {
          role: 'user',
          content: `Card name: "${cardName}"\n\nIs this a business or personal card?`,
        },
      ],
      temperature: 0,
      max_tokens: 10,
    });

    const result = response.choices[0]?.message?.content?.toLowerCase().trim();
    if (result === 'business' || result === 'personal') {
      return result;
    }

    // Fallback: check if name contains "business"
    return cardName.toLowerCase().includes('business') ? 'business' : 'personal';
  } catch (error) {
    console.error(`Error classifying "${cardName}":`, error);
    // Fallback: check if name contains "business"
    return cardName.toLowerCase().includes('business') ? 'business' : 'personal';
  }
}

async function classifyAllCards() {
  console.log('🔍 Fetching all cards...');

  const { data: cards, error } = await supabase
    .from('cached_cards')
    .select('card_key, name, card_type')
    .order('name');

  if (error) {
    console.error('❌ Error fetching cards:', error);
    return;
  }

  if (!cards || cards.length === 0) {
    console.log('⚠️ No cards found');
    return;
  }

  console.log(`✅ Found ${cards.length} cards`);

  // Filter to only cards that need classification (null or empty card_type)
  const cardsToClassify = cards.filter(card => !card.card_type || card.card_type === 'personal');
  console.log(`📝 ${cardsToClassify.length} cards need classification`);

  let businessCount = 0;
  let personalCount = 0;
  let errorCount = 0;

  for (let i = 0; i < cardsToClassify.length; i++) {
    const card = cardsToClassify[i];
    console.log(`\n[${i + 1}/${cardsToClassify.length}] Classifying: ${card.name}`);

    const cardType = await classifyCardType(card.name);
    console.log(`  ➜ ${cardType.toUpperCase()}`);

    // Update database
    const { error: updateError } = await supabase
      .from('cached_cards')
      .update({ card_type: cardType })
      .eq('card_key', card.card_key);

    if (updateError) {
      console.error(`  ❌ Error updating card:`, updateError);
      errorCount++;
    } else {
      if (cardType === 'business') {
        businessCount++;
      } else {
        personalCount++;
      }
    }

    // Rate limit: 50 requests per minute for gpt-4o-mini
    if ((i + 1) % 50 === 0) {
      console.log('\n⏸️ Rate limit pause (60s)...');
      await new Promise(resolve => setTimeout(resolve, 60000));
    } else {
      // Small delay between requests
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }

  console.log('\n✅ Classification complete!');
  console.log(`  Business cards: ${businessCount}`);
  console.log(`  Personal cards: ${personalCount}`);
  console.log(`  Errors: ${errorCount}`);
}

// Run the script
classifyAllCards().catch(console.error);
