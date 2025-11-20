import { supabase } from '../lib/supabase-client';

const API_ENDPOINT = 'https://credit-card-data.p.rapidapi.com/creditcard-spendbonuscategory-categorylist';
const RAPIDAPI_KEY = process.env.RAPIDAPI_KEY!;
const RAPIDAPI_HOST = process.env.RAPIDAPI_HOST!;

interface SpendBonusCategory {
  spendBonusCategoryName: string;
  spendBonusCategoryId: number;
  isAll: number;
}

interface SpendBonusSubcategoryGroup {
  spendBonusSubcategoryGroup: string;
  spendBonusCategory: SpendBonusCategory[];
}

interface SpendBonusCategoryGroup {
  spendBonusCategoryGroup: string;
  spendBonusSubcategoryGroup: SpendBonusSubcategoryGroup[];
}

async function populateAllCategories() {
  console.log('Fetching all categories from API...');

  const response = await fetch(API_ENDPOINT, {
    method: 'GET',
    headers: {
      'x-rapidapi-key': RAPIDAPI_KEY,
      'x-rapidapi-host': RAPIDAPI_HOST,
    },
  });

  if (!response.ok) {
    throw new Error(`API request failed: ${response.status}`);
  }

  const data: SpendBonusCategoryGroup[] = await response.json();
  console.log(`Fetched ${data.length} category groups`);

  const allCategories: Array<{
    category_id: number;
    category_name: string;
    category_group: string;
    subcategory_group: string;
    is_all: boolean;
  }> = [];

  for (const group of data) {
    const categoryGroup = group.spendBonusCategoryGroup;

    for (const subgroup of group.spendBonusSubcategoryGroup) {
      const subcategoryGroup = subgroup.spendBonusSubcategoryGroup;

      for (const category of subgroup.spendBonusCategory) {
        allCategories.push({
          category_id: category.spendBonusCategoryId,
          category_name: category.spendBonusCategoryName,
          category_group: categoryGroup,
          subcategory_group: subcategoryGroup,
          is_all: category.isAll === 1,
        });
      }
    }
  }

  console.log(`Total categories to insert: ${allCategories.length}`);

  const { error } = await supabase
    .from('spend_bonus_categories')
    .upsert(allCategories, {
      onConflict: 'category_id',
      ignoreDuplicates: false
    });

  if (error) {
    console.error('Failed to insert categories:', error);
    throw error;
  }

  console.log(`✅ Successfully populated ${allCategories.length} categories`);

  const categoryGroups = [...new Set(allCategories.map(c => c.category_group))];
  console.log(`\nCategory groups: ${categoryGroups.join(', ')}`);

  const allCategoriesOnly = allCategories.filter(c => c.is_all);
  console.log(`\n"All" categories (${allCategoriesOnly.length}):`);
  allCategoriesOnly.forEach(c => {
    console.log(`  - ${c.category_name} (ID: ${c.category_id}, Group: ${c.category_group})`);
  });
}

populateAllCategories()
  .then(() => {
    console.log('\n✅ Done!');
    process.exit(0);
  })
  .catch(error => {
    console.error('❌ Error:', error);
    process.exit(1);
  });
