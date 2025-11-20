/**
 * Test script for fuzzy search functionality
 * Tests typo tolerance and fuzzy matching capabilities
 */

import { parseSearchIntent, CategoryMatch } from '../lib/intent-parser';

// Mock categories from database
const mockCategories: CategoryMatch[] = [
  { category_id: 1, category_name: 'Grocery Stores', category_group: 'Everyday Spending', subcategory_group: 'Food & Groceries' },
  { category_id: 2, category_name: 'Gas Stations', category_group: 'Everyday Spending', subcategory_group: 'Transportation' },
  { category_id: 3, category_name: 'Dining', category_group: 'Everyday Spending', subcategory_group: 'Food & Dining' },
  { category_id: 4, category_name: 'Travel', category_group: 'Travel & Leisure', subcategory_group: 'General Travel' },
  { category_id: 5, category_name: 'Hotels', category_group: 'Travel & Leisure', subcategory_group: 'Lodging' },
  { category_id: 6, category_name: 'Airfare', category_group: 'Travel & Leisure', subcategory_group: 'Transportation' },
  { category_id: 7, category_name: 'Entertainment', category_group: 'Lifestyle', subcategory_group: 'Entertainment' },
  { category_id: 8, category_name: 'Online Shopping', category_group: 'Shopping', subcategory_group: 'E-commerce' },
];

const testCases = [
  // Exact matches
  { query: 'Best card for grocery stores', expectedCategory: 'Grocery Stores', description: 'Exact match: grocery stores' },
  { query: 'Gas station rewards card', expectedCategory: 'Gas Stations', description: 'Exact match: gas stations' },

  // Common typos
  { query: 'grocry store cashback', expectedCategory: 'Grocery Stores', description: 'Typo: grocry → grocery' },
  { query: 'groseries shopping card', expectedCategory: 'Grocery Stores', description: 'Typo: groseries → groceries' },
  { query: 'dinning rewards card', expectedCategory: 'Dining', description: 'Typo: dinning → dining' },
  { query: 'restarant cashback', expectedCategory: 'Dining', description: 'Typo: restarant → restaurant' },
  { query: 'restaraunt rewards', expectedCategory: 'Dining', description: 'Typo: restaraunt → restaurant' },
  { query: 'cards that get good rewards on restaraunt purchases', expectedCategory: 'Dining', description: 'Real user query with restaraunt typo' },
  { query: 'travle rewards card', expectedCategory: 'Travel', description: 'Typo: travle → travel' },
  { query: 'gastation card', expectedCategory: 'Gas Stations', description: 'Typo: gastation → gas station' },
  { query: 'hotles and resorts', expectedCategory: 'Hotels', description: 'Typo: hotles → hotels' },
  { query: 'airfair and flights', expectedCategory: 'Airfare', description: 'Typo: airfair → airfare' },
  { query: 'entertanment card', expectedCategory: 'Entertainment', description: 'Typo: entertanment → entertainment' },

  // Variations and synonyms
  { query: 'supermarket rewards', expectedCategory: 'Grocery Stores', description: 'Synonym: supermarket → grocery' },
  { query: 'fuel cashback card', expectedCategory: 'Gas Stations', description: 'Synonym: fuel → gas' },
  { query: 'eating out rewards', expectedCategory: 'Dining', description: 'Synonym: eating out → dining' },
  { query: 'vacation travel card', expectedCategory: 'Travel', description: 'Synonym: vacation → travel' },
  { query: 'flight rewards card', expectedCategory: 'Airfare', description: 'Synonym: flight → airfare' },
  { query: 'movie and concert card', expectedCategory: 'Entertainment', description: 'Synonym: movies → entertainment' },

  // Multiple typos
  { query: 'grosery shoping card', expectedCategory: 'Grocery Stores', description: 'Multiple typos: grosery shoping' },
  { query: 'resturant dinning rewards', expectedCategory: 'Dining', description: 'Multiple typos: resturant dinning' },

  // Edge cases
  { query: 'gro', expectedCategory: null, description: 'Too short: gro (< 3 chars)' },
  { query: 'xyz123', expectedCategory: null, description: 'No match: xyz123' },
  { query: 'grocer', expectedCategory: 'Grocery Stores', description: 'Partial word: grocer' },
];

async function runTests() {
  console.log('🧪 Running Fuzzy Search Tests\n');
  console.log('='.repeat(80));

  let passed = 0;
  let failed = 0;

  for (const testCase of testCases) {
    const result = await parseSearchIntent(testCase.query, mockCategories);
    const success = result.categoryName === testCase.expectedCategory;

    if (success) {
      passed++;
      console.log(`\n✅ PASS: ${testCase.description}`);
    } else {
      failed++;
      console.log(`\n❌ FAIL: ${testCase.description}`);
    }

    console.log(`   Query: "${testCase.query}"`);
    console.log(`   Expected: ${testCase.expectedCategory}`);
    console.log(`   Got: ${result.categoryName}`);

    if (result.categoryName) {
      console.log(`   Match Type: ${result.matchType}`);
      console.log(`   Similarity: ${result.similarityScore?.toFixed(2)}`);
    }
  }

  console.log('\n' + '='.repeat(80));
  console.log(`\n📊 Test Results: ${passed} passed, ${failed} failed out of ${testCases.length} tests`);
  console.log(`   Success Rate: ${((passed / testCases.length) * 100).toFixed(1)}%\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch(console.error);
