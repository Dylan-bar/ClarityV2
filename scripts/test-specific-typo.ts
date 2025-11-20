/**
 * Test specific typo case: "restaraunt"
 */

import { parseSearchIntent, CategoryMatch } from '../lib/intent-parser';

const mockCategories: CategoryMatch[] = [
  { category_id: 1, category_name: 'Grocery Stores', category_group: 'Everyday Spending', subcategory_group: 'Food & Groceries' },
  { category_id: 2, category_name: 'Gas Stations', category_group: 'Everyday Spending', subcategory_group: 'Transportation' },
  { category_id: 3, category_name: 'Dining', category_group: 'Everyday Spending', subcategory_group: 'Food & Dining' },
  { category_id: 4, category_name: 'Travel', category_group: 'Travel & Leisure', subcategory_group: 'General Travel' },
];

async function test() {
  const query = 'cards that get good rewards on restaraunt purchases';
  console.log('Testing query:', query);
  console.log('='.repeat(80));

  const result = await parseSearchIntent(query, mockCategories);

  console.log('\nResult:');
  console.log('  Category ID:', result.categoryId);
  console.log('  Category Name:', result.categoryName);
  console.log('  Match Type:', result.matchType);
  console.log('  Similarity:', result.similarityScore);

  console.log('\n' + '='.repeat(80));

  // Test variations
  const variations = [
    'restaraunt',
    'restarant',
    'resturant',
    'restraunt',
    'restrant',
    'restaurant'
  ];

  console.log('\nTesting variations:');
  for (const word of variations) {
    const testQuery = `best ${word} card`;
    const testResult = await parseSearchIntent(testQuery, mockCategories);
    const matched = testResult.categoryName ? '✅' : '❌';
    console.log(`  ${matched} "${word}" → ${testResult.categoryName || 'No match'}`);
  }
}

test().catch(console.error);
