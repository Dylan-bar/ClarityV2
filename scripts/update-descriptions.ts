import fs from 'fs';
import path from 'path';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing Supabase credentials');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

interface CardData {
  _id: string;
  cardName: string;
  bankName: string;
  reviewFromTheWeb: string;
}

async function updateDescriptions() {
  const dataPath = path.resolve(process.cwd(), 'temp-cards-data.json');
  const cardsData: CardData[] = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));

  console.log(`Processing ${cardsData.length} cards...`);

  let matched = 0;
  let notFound = 0;

  for (const card of cardsData) {
    const { data: existingCard, error } = await supabase
      .from('cached_cards')
      .select('card_key, name, issuer')
      .ilike('name', `%${card.cardName}%`)
      .maybeSingle();

    if (error) {
      console.error(`Error searching for card: ${card.cardName}`, error);
      continue;
    }

    if (!existingCard) {
      console.log(`Card not found: ${card.cardName} (${card.bankName})`);
      notFound++;
      continue;
    }

    const { error: updateError } = await supabase
      .from('cached_cards')
      .update({ description: card.reviewFromTheWeb })
      .eq('card_key', existingCard.card_key);

    if (updateError) {
      console.error(`Error updating card: ${existingCard.name}`, updateError);
    } else {
      console.log(`✓ Updated: ${existingCard.name}`);
      matched++;
    }
  }

  console.log('\n=== Summary ===');
  console.log(`Matched and updated: ${matched}`);
  console.log(`Not found: ${notFound}`);

  const { count: totalCards } = await supabase
    .from('cached_cards')
    .select('*', { count: 'exact', head: true });

  const { count: cardsWithDescription } = await supabase
    .from('cached_cards')
    .select('*', { count: 'exact', head: true })
    .not('description', 'is', null)
    .neq('description', '');

  console.log(`\nTotal cards in database: ${totalCards}`);
  console.log(`Cards with descriptions: ${cardsWithDescription}`);
  console.log(`Cards without descriptions: ${(totalCards || 0) - (cardsWithDescription || 0)}`);
}

updateDescriptions().catch(console.error);
