import { createClient } from '@supabase/supabase-js';
import * as fs from 'fs';
import * as path from 'path';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const rapidApiKey = process.env.RAPIDAPI_KEY!;
const rapidApiHost = process.env.RAPIDAPI_HOST!;

const supabase = createClient(supabaseUrl, supabaseAnonKey);

interface CardFeeData {
  cardKey: string;
  cardName: string;
  annualFee: number;
  cardIssuer: string;
  earnMultiplier: number;
  category: string;
}

const TARGET_CATEGORIES = [
  { name: 'All', id: 34569 },
  { name: 'Travel', id: 176638649 },
  { name: 'Dining', id: 160378660 },
  { name: 'Gas Stations', id: 1455345350 },
  { name: 'Grocery Stores', id: 1132334901 }
];

async function fetchCardsByCategory(categoryId: number, categoryName: string): Promise<any[]> {
  console.log(`\n📂 Fetching cards for category: ${categoryName} (ID: ${categoryId})`);

  try {
    const response = await fetch(
      `https://${rapidApiHost}/creditcard-spendbonuscategory-categorycard/${categoryId}`,
      {
        method: 'GET',
        headers: {
          'x-rapidapi-key': rapidApiKey,
          'x-rapidapi-host': rapidApiHost,
        },
      }
    );

    if (!response.ok) {
      console.error(`❌ Failed to fetch category ${categoryName}: ${response.status}`);
      return [];
    }

    const data = await response.json();
    const cards = Array.isArray(data) ? data : [];
    console.log(`✅ Found ${cards.length} cards in ${categoryName}`);

    return cards.map(card => ({ ...card, category: categoryName }));
  } catch (error) {
    console.error(`❌ Error fetching category ${categoryName}:`, error);
    return [];
  }
}

async function fetchCardDetails(cardKey: string): Promise<any> {
  try {
    const response = await fetch(
      `https://${rapidApiHost}/creditcard-detail-bycard/${cardKey}`,
      {
        method: 'GET',
        headers: {
          'x-rapidapi-key': rapidApiKey,
          'x-rapidapi-host': rapidApiHost,
        },
      }
    );

    if (!response.ok) {
      console.error(`   ❌ Failed to fetch details for ${cardKey}: ${response.status}`);
      return null;
    }

    const data = await response.json();

    if (Array.isArray(data) && data.length > 0) {
      return data[0];
    }

    return data;
  } catch (error) {
    console.error(`   ❌ Error fetching details for ${cardKey}:`, error);
    return null;
  }
}

async function collectSampleData() {
  console.log('🚀 Starting sample card fee collection...\n');
  console.log(`Target: 50 unique cards from ${TARGET_CATEGORIES.length} categories\n`);

  const uniqueCards = new Map<string, any>();
  const cardFeeData: CardFeeData[] = [];

  for (const category of TARGET_CATEGORIES) {
    const cards = await fetchCardsByCategory(category.id, category.name);

    for (const card of cards) {
      if (!uniqueCards.has(card.cardKey)) {
        uniqueCards.set(card.cardKey, {
          cardKey: card.cardKey,
          cardName: card.cardName,
          cardIssuer: card.cardIssuer,
          earnMultiplier: card.earnMultiplier,
          category: card.category
        });
      }

      if (uniqueCards.size >= 50) {
        break;
      }
    }

    if (uniqueCards.size >= 50) {
      break;
    }

    await new Promise(resolve => setTimeout(resolve, 500));
  }

  console.log(`\n📊 Collected ${uniqueCards.size} unique cards from categories`);
  console.log(`\n💳 Fetching annual fee details for each card...\n`);

  let processed = 0;
  let successCount = 0;
  for (const [cardKey, cardInfo] of uniqueCards.entries()) {
    processed++;
    console.log(`[${processed}/${uniqueCards.size}] Fetching: ${cardInfo.cardName} (${cardKey})`);

    const details = await fetchCardDetails(cardKey);

    if (details && details.annualFee !== undefined) {
      cardFeeData.push({
        cardKey: cardInfo.cardKey,
        cardName: cardInfo.cardName,
        annualFee: details.annualFee,
        cardIssuer: cardInfo.cardIssuer,
        earnMultiplier: cardInfo.earnMultiplier,
        category: cardInfo.category
      });
      successCount++;
      console.log(`   ✅ Annual Fee: $${details.annualFee} (${successCount} successful)`);
    } else {
      console.log(`   ⚠️  Could not get annual fee (detail response: ${JSON.stringify(details)?.substring(0, 100)})`);
    }

    await new Promise(resolve => setTimeout(resolve, 500));
  }

  console.log(`\n📊 Successfully fetched ${successCount}/${uniqueCards.size} card details`);

  const dataDir = path.join(process.cwd(), 'data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  const outputPath = path.join(dataDir, 'sample-card-fees.json');
  fs.writeFileSync(outputPath, JSON.stringify(cardFeeData, null, 2));
  console.log(`\n💾 Saved ${cardFeeData.length} cards to ${outputPath}`);

  console.log('\n📈 Generating analysis...\n');
  generateAnalysis(cardFeeData);

  return cardFeeData;
}

function generateAnalysis(cards: CardFeeData[]) {
  if (cards.length === 0) {
    console.log('\n⚠️  No card data collected - skipping analysis');
    return;
  }

  const analysis = {
    totalCards: cards.length,
    feeDistribution: {
      noFee: cards.filter(c => c.annualFee === 0).length,
      low: cards.filter(c => c.annualFee > 0 && c.annualFee < 100).length,
      medium: cards.filter(c => c.annualFee >= 100 && c.annualFee < 200).length,
      high: cards.filter(c => c.annualFee >= 200).length,
    },
    issuerCounts: {} as Record<string, number>,
    categoryCounts: {} as Record<string, number>,
    avgAnnualFee: cards.reduce((sum, c) => sum + c.annualFee, 0) / cards.length,
  };

  cards.forEach(card => {
    analysis.issuerCounts[card.cardIssuer] = (analysis.issuerCounts[card.cardIssuer] || 0) + 1;
    analysis.categoryCounts[card.category] = (analysis.categoryCounts[card.category] || 0) + 1;
  });

  console.log('═══════════════════════════════════════════════');
  console.log('📊 SAMPLE DATA ANALYSIS');
  console.log('═══════════════════════════════════════════════\n');

  console.log(`Total Cards Sampled: ${analysis.totalCards}\n`);

  console.log('Annual Fee Distribution:');
  console.log(`  • No Fee ($0):        ${analysis.feeDistribution.noFee} cards (${(analysis.feeDistribution.noFee / analysis.totalCards * 100).toFixed(1)}%)`);
  console.log(`  • Low ($1-$99):       ${analysis.feeDistribution.low} cards (${(analysis.feeDistribution.low / analysis.totalCards * 100).toFixed(1)}%)`);
  console.log(`  • Medium ($100-$199): ${analysis.feeDistribution.medium} cards (${(analysis.feeDistribution.medium / analysis.totalCards * 100).toFixed(1)}%)`);
  console.log(`  • High ($200+):       ${analysis.feeDistribution.high} cards (${(analysis.feeDistribution.high / analysis.totalCards * 100).toFixed(1)}%)`);
  console.log(`  • Average:            $${analysis.avgAnnualFee.toFixed(2)}\n`);

  console.log('Top Issuers:');
  const topIssuers = Object.entries(analysis.issuerCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);
  topIssuers.forEach(([issuer, count]) => {
    console.log(`  • ${issuer}: ${count} cards`);
  });

  console.log('\nCategory Distribution:');
  Object.entries(analysis.categoryCounts).forEach(([category, count]) => {
    console.log(`  • ${category}: ${count} cards`);
  });

  const analysisText = `SAMPLE CARD FEE ANALYSIS
Generated: ${new Date().toISOString()}

═══════════════════════════════════════════════════════════════

SUMMARY
-------
Total Cards: ${analysis.totalCards}
Average Annual Fee: $${analysis.avgAnnualFee.toFixed(2)}

ANNUAL FEE DISTRIBUTION
-----------------------
No Fee ($0):        ${analysis.feeDistribution.noFee} cards (${(analysis.feeDistribution.noFee / analysis.totalCards * 100).toFixed(1)}%)
Low ($1-$99):       ${analysis.feeDistribution.low} cards (${(analysis.feeDistribution.low / analysis.totalCards * 100).toFixed(1)}%)
Medium ($100-$199): ${analysis.feeDistribution.medium} cards (${(analysis.feeDistribution.medium / analysis.totalCards * 100).toFixed(1)}%)
High ($200+):       ${analysis.feeDistribution.high} cards (${(analysis.feeDistribution.high / analysis.totalCards * 100).toFixed(1)}%)

TOP ISSUERS
-----------
${topIssuers.map(([issuer, count]) => `${issuer}: ${count} cards`).join('\n')}

CATEGORY DISTRIBUTION
---------------------
${Object.entries(analysis.categoryCounts).map(([cat, count]) => `${cat}: ${count} cards`).join('\n')}

INSIGHTS
--------
• ${analysis.feeDistribution.noFee > analysis.totalCards / 2 ? 'Majority of cards have no annual fee' : 'Most cards charge an annual fee'}
• Most common issuer: ${topIssuers[0][0]} (${topIssuers[0][1]} cards)
• ${analysis.feeDistribution.high > 0 ? `${analysis.feeDistribution.high} premium cards with $200+ fees` : 'No premium cards in sample'}

API CALL COST
-------------
Category Fetches: ${TARGET_CATEGORIES.length} calls
Detail Fetches:   ${cards.length} calls
Total API Calls:  ${TARGET_CATEGORIES.length + cards.length} calls

CACHE STRATEGY RECOMMENDATION
------------------------------
If these 50 cards represent ~80% of user searches:
• Per-search cost WITHOUT cache: 8-10 API calls
• Per-search cost WITH cache: 1 API call (category only)
• Savings per search: 7-9 API calls (70-90% reduction)
• Annual capacity increase: 6-10x

For 600,000 annual API limit:
• Without cache: ~60,000-75,000 searches/year
• With 50-card cache: ~400,000-600,000 searches/year
`;

  const dataDir = path.join(process.cwd(), 'data');
  const analysisPath = path.join(dataDir, 'sample-analysis.txt');
  fs.writeFileSync(analysisPath, analysisText);
  console.log(`\n💾 Full analysis saved to ${analysisPath}`);

  console.log('\n═══════════════════════════════════════════════\n');
}

collectSampleData()
  .then(() => {
    console.log('✅ Sample collection complete!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Fatal error:', error);
    process.exit(1);
  });
