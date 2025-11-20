import { logger } from './logger';

export interface SearchIntent {
  categoryId: number | null;
  categoryName: string | null;
  matchType?: 'exact' | 'fuzzy' | 'keyword';
  similarityScore?: number;
  isFilterOnly?: boolean;
  isTargetedBrandSearch?: boolean;
  targetedBrand?: string;
  prioritizeSignupBonus?: boolean;
  allowCobrandedCards?: boolean;
  filters: {
    annualFee?: number | { min?: number; max?: number };
    userCreditScore?: number;
    cardType?: 'cashback' | 'points';
    noForeignFee?: boolean;
    businessCard?: boolean;
    issuer?: string;
  };
}

export interface CategoryMatch {
  category_id: number;
  category_name: string;
  category_group: string;
  subcategory_group: string;
}

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  'Grocery Stores': [
    'grocery', 'groceries', 'supermarket', 'food shopping', 'grocer', 'grocerys', 'grocry', 'grosery', 'groseries', 'supermarkets', 'food store', 'market',
    // Store brands
    'walmart', 'target', 'costco', 'whole foods', 'trader joes', 'safeway', 'kroger', 'publix', 'wegmans', 'aldi', 'lidl', 'sprouts', 'heb', 'giant', 'stop & shop', 'food lion', 'albertsons', 'vons', 'ralphs', 'smiths', 'frys', 'king soopers', 'meijer', 'winco', 'shoprite', 'harris teeter', 'fresh market'
  ],
  'Gas Stations': [
    'gas', 'fuel', 'gas station', 'gasoline', 'petrol', 'gastation', 'gas-station', 'fueling', 'pump',
    // Gas station brands
    'shell', 'exxon', 'chevron', 'bp', 'mobil', 'texaco', 'arco', 'valero', 'marathon', 'sunoco', 'speedway', 'circle k', '7-eleven gas', 'wawa gas', 'sheetz gas', 'loves', 'pilot', 'flying j', 'caseys'
  ],
  'Dining': [
    'dining', 'restaurants', 'eating out', 'food', 'restaurant', 'dinning', 'resturant', 'restarant', 'restaraunt', 'restraunt', 'restrant', 'restuarant', 'eat out', 'eatout', 'meals', 'dinner', 'lunch', 'breakfast', 'brunch',
    // Fast food / Quick service
    'mcdonalds', "mcdonald's", 'burger king', 'wendys', "wendy's", 'taco bell', 'kfc', 'subway', 'chipotle', 'panda express', 'chick-fil-a', 'chick fil a', 'chickfila', 'popeyes', 'sonic', 'arbys', "arby's", 'jack in the box', 'in-n-out', 'in n out', 'five guys', 'shake shack', 'whataburger', 'culvers', "culver's", 'raising canes', "raising cane's", 'zaxbys', "zaxby's", 'del taco', 'qdoba', 'moes', "moe's", 'wingstop', 'buffalo wild wings', 'bdubs', 'jimmy johns', "jimmy john's", 'jersey mikes', "jersey mike's", 'firehouse subs', 'potbelly', 'panera', 'panera bread',
    // Casual dining
    'applebees', "applebee's", 'chilis', "chili's", 'olive garden', 'red lobster', 'outback', 'texas roadhouse', 'longhorn', 'cracker barrel', 'dennys', "denny's", 'ihop', 'cheesecake factory', 'pf changs', "pf chang's", 'red robin', 'tgi fridays', 'fridays', 'yard house', 'bjs brewhouse', "bj's", 'hooters', 'twin peaks', 'buffalo wild wings',
    // Pizza
    'pizza hut', 'dominos', "domino's", 'papa johns', "papa john's", 'little caesars', 'pizza', 'pizzeria', 'pizzas',
    // Coffee
    'starbucks', 'dunkin', 'dunkin donuts', 'coffee', 'cafe', 'dutch bros', 'peets', "peet's", 'caribou coffee', 'tim hortons', 'costa coffee'
  ],
  'Travel': ['travel', 'trip', 'vacation', 'traveling', 'travelling', 'travle', 'trips', 'vacations', 'getaway', 'holiday'],
  'Airfare': ['flights', 'airline', 'airfare', 'air travel', 'flight', 'airlines', 'airfair', 'airplane', 'plane', 'flying'],
  'Hotels': ['hotel', 'lodging', 'accommodation', 'hotels', 'hotles', 'motel', 'stay', 'stays', 'resort'],
  'Entertainment': ['entertainment', 'movies', 'concerts', 'fun', 'entertanment', 'movie', 'theater', 'theatre', 'shows', 'events'],
  'Online Shopping': ['online', 'amazon', 'online shopping', 'internet shopping', 'web shopping', 'ecommerce', 'e-commerce', 'onlineshopping'],
  'All': ['everything', 'all purchases', 'any purchase', 'general', 'every purchase', 'everyday', 'all categories', 'unlimited', 'everything', 'anywhere', 'all'],
};

const BLACKLISTED_CATEGORIES = ['Foreign Transactions', 'All'];

const FILTER_ONLY_KEYWORDS = [
  'fee', 'annual', 'foreign', 'apr', 'interest', 'credit score',
  'no fee', 'free', 'without fee', 'zero fee', '$0',
  'good', 'best', 'top', 'recommended'
];

// Issuer name mappings - handles common variations and abbreviations
const ISSUER_KEYWORDS: Record<string, string[]> = {
  'American Express': ['amex', 'american express', 'americanexpress', 'american-express', 'amer exp', 'am ex'],
  'Chase': ['chase', 'jp morgan chase', 'jpmorgan', 'jp morgan'],
  'Citi': ['citi', 'citibank', 'city bank'],
  'Capital One': ['capital one', 'capitalone', 'capital 1'],
  'Bank of America': ['bank of america', 'bankofamerica', 'boa', 'bofa', 'b of a'],
  'Wells Fargo': ['wells fargo', 'wellsfargo', 'wells'],
  'U.S. Bank': ['us bank', 'usbank', 'u.s. bank', 'u.s.bank', 'usb'],
  'Barclays': ['barclays', 'barclay', 'barclaycard'],
  'Discover': ['discover'],
  'Synchrony Bank': ['synchrony', 'synchrony bank'],
  'PNC': ['pnc', 'pnc bank'],
  'TD Bank': ['td', 'td bank'],
  'Navy Federal': ['navy federal', 'navyfederal', 'navy fed'],
  'USAA': ['usaa'],
  'Citizens Bank': ['citizens', 'citizens bank'],
  'KeyBank': ['keybank', 'key bank', 'key'],
  'Credit One Bank': ['credit one', 'creditone']
};

// Co-branded loyalty program brand keywords for detection
const LOYALTY_BRAND_KEYWORDS: Record<string, string[]> = {
  // Hotels
  'Hilton': ['hilton', 'hilton honors', 'hhonors'],
  'Marriott': ['marriott', 'marriott bonvoy', 'bonvoy'],
  'IHG': ['ihg', 'intercontinental', 'holiday inn', 'ihg one rewards'],
  'Hyatt': ['hyatt', 'world of hyatt'],
  'Wyndham': ['wyndham', 'wyndham rewards'],
  'Choice': ['choice hotels', 'choice privileges'],
  'Best Western': ['best western', 'best western rewards'],

  // Airlines
  'United': ['united', 'united airlines', 'mileageplus', 'mileage plus'],
  'Delta': ['delta', 'delta airlines', 'skymiles', 'sky miles'],
  'American Airlines': ['american airlines', 'american', 'aadvantage', 'aa'],
  'Southwest': ['southwest', 'southwest airlines', 'rapid rewards'],
  'JetBlue': ['jetblue', 'jet blue', 'trueblue', 'true blue'],
  'Alaska': ['alaska', 'alaska airlines', 'mileage plan'],
  'Spirit': ['spirit', 'spirit airlines', 'free spirit'],
  'Frontier': ['frontier', 'frontier airlines', 'frontier miles'],
  'Allegiant': ['allegiant', 'allegiant air', 'allways rewards']
};

// Credit score filtering removed - not used

/**
 * Calculate simple Levenshtein distance for fuzzy matching
 */
function levenshteinDistance(str1: string, str2: string): number {
  const len1 = str1.length;
  const len2 = str2.length;
  const matrix: number[][] = [];

  for (let i = 0; i <= len1; i++) {
    matrix[i] = [i];
  }
  for (let j = 0; j <= len2; j++) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= len1; i++) {
    for (let j = 1; j <= len2; j++) {
      const cost = str1[i - 1] === str2[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost
      );
    }
  }

  return matrix[len1][len2];
}

/**
 * Calculate similarity score (0-1) based on Levenshtein distance
 */
function calculateSimilarity(str1: string, str2: string): number {
  const distance = levenshteinDistance(str1.toLowerCase(), str2.toLowerCase());
  const maxLength = Math.max(str1.length, str2.length);
  return maxLength === 0 ? 1 : 1 - distance / maxLength;
}

export async function parseSearchIntent(
  query: string,
  categories: CategoryMatch[]
): Promise<SearchIntent> {
  const lowerQuery = query.toLowerCase();
  const intent: SearchIntent = {
    categoryId: null,
    categoryName: null,
    matchType: undefined,
    similarityScore: 0,
    isFilterOnly: false,
    isTargetedBrandSearch: false,
    targetedBrand: undefined,
    prioritizeSignupBonus: false,
    allowCobrandedCards: false,
    filters: {},
  };

  const useFallbackMode = !categories || categories.length === 0;
  if (useFallbackMode) {
    logger.debug('Using keyword-only fallback mode (no database categories)');
  }

  // Detect targeted brand searches first (before category matching)
  for (const [brandName, keywords] of Object.entries(LOYALTY_BRAND_KEYWORDS)) {
    for (const keyword of keywords) {
      const brandRegex = new RegExp(`\\b${keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      if (brandRegex.test(lowerQuery)) {
        intent.isTargetedBrandSearch = true;
        intent.targetedBrand = brandName;
        logger.info(`Targeted brand search detected: ${brandName}`);
        break;
      }
    }
    if (intent.isTargetedBrandSearch) break;
  }

  // Check if this is a filter-only query (no spending category)
  const hasFilterKeyword = FILTER_ONLY_KEYWORDS.some(keyword => lowerQuery.includes(keyword));

  // Special case: "earn airline miles" / "earn hotel points" is NOT a spending category query
  // It's asking for cards whose PRIMARY reward is that type
  const isEarnTypeQuery = lowerQuery.match(/\b(earn|get|receive|accumulate).{0,15}(airline|hotel|travel).{0,15}(miles|points)/i);

  const hasSpendingCategory = !isEarnTypeQuery && Object.values(CATEGORY_KEYWORDS)
    .flat()
    .some(keyword => {
      const keywordRegex = new RegExp(`\\b${keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
      return keywordRegex.test(lowerQuery);
    });

  if ((hasFilterKeyword && !hasSpendingCategory) || isEarnTypeQuery) {
    intent.isFilterOnly = true;
    logger.debug('Filter-only query detected', { isEarnTypeQuery: !!isEarnTypeQuery });
  }

  let matchedCategory: CategoryMatch | null = null;
  let highestMatchScore = 0;
  let matchType: 'exact' | 'fuzzy' | 'keyword' = 'keyword';
  let bestSimilarity = 0;

  if (intent.isFilterOnly) {
    logger.debug('Skipping category matching for filter-only query');
  } else if (intent.isTargetedBrandSearch) {
    logger.debug('Skipping category matching for targeted brand search');
  } else if (useFallbackMode) {
    for (const [categoryName, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
      for (const keyword of keywords) {
        const keywordLower = keyword.toLowerCase();
        const keywordRegex = new RegExp(`\\b${keywordLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);

        if (keywordRegex.test(lowerQuery)) {
          intent.categoryName = categoryName;
          intent.matchType = 'keyword';
          intent.similarityScore = 0.9;
          logger.debug(`Fallback match found: ${categoryName}`);
          matchedCategory = { category_name: categoryName } as CategoryMatch;
          break;
        }
      }
      if (intent.categoryName) break;
    }
  } else {
    // Stage 1: Try exact whole-word match first
    for (const category of categories) {
      const categoryNameLower = category.category_name.toLowerCase();

      // Use word boundaries to ensure we match complete words, not substrings
      // This prevents "REI" from matching within "foreign"
      const wordBoundaryRegex = new RegExp(`\\b${categoryNameLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);

      if (wordBoundaryRegex.test(lowerQuery)) {
        const score = categoryNameLower.length;
        if (score > highestMatchScore) {
          highestMatchScore = score;
          matchedCategory = category;
          matchType = 'exact';
          bestSimilarity = 1.0;
        }
      }
    }

    // Stage 2: Try keyword matching with expanded keywords (includes common typos)
    if (!matchedCategory) {
      for (const category of categories) {
        const keywords = CATEGORY_KEYWORDS[category.category_name] || [];
        for (const keyword of keywords) {
          // Use word boundaries for keyword matching to avoid false matches
          const keywordLower = keyword.toLowerCase();
          const keywordRegex = new RegExp(`\\b${keywordLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);

          if (keywordRegex.test(lowerQuery)) {
            const score = keyword.length;
            if (score > highestMatchScore) {
              highestMatchScore = score;
              matchedCategory = category;
              matchType = 'keyword';
              bestSimilarity = 0.9;
            }
          }
        }
      }
    }

    // Stage 3: Try fuzzy matching using Levenshtein distance
    if (!matchedCategory) {
      const FUZZY_THRESHOLD = 0.7; // Minimum similarity score (70%)
      const queryWords = lowerQuery.split(/\s+/);

      for (const category of categories) {
        const categoryNameLower = category.category_name.toLowerCase();
        const categoryWords = categoryNameLower.split(/\s+/);

        // Check similarity against full category name
        for (const queryWord of queryWords) {
          if (queryWord.length >= 3) { // Only fuzzy match words with 3+ chars
            const similarity = calculateSimilarity(queryWord, categoryNameLower);

            if (similarity >= FUZZY_THRESHOLD && similarity > bestSimilarity) {
              bestSimilarity = similarity;
              matchedCategory = category;
              matchType = 'fuzzy';
            }

            // Also check against individual words in category name
            for (const categoryWord of categoryWords) {
              const wordSimilarity = calculateSimilarity(queryWord, categoryWord);
              if (wordSimilarity >= FUZZY_THRESHOLD && wordSimilarity > bestSimilarity) {
                bestSimilarity = wordSimilarity;
                matchedCategory = category;
                matchType = 'fuzzy';
              }
            }
          }
        }

        // Check keywords with fuzzy matching
        const keywords = CATEGORY_KEYWORDS[category.category_name] || [];
        for (const keyword of keywords) {
          for (const queryWord of queryWords) {
            if (queryWord.length >= 3) {
              const similarity = calculateSimilarity(queryWord, keyword.toLowerCase());
              if (similarity >= FUZZY_THRESHOLD && similarity > bestSimilarity) {
                bestSimilarity = similarity;
                matchedCategory = category;
                matchType = 'fuzzy';
              }
            }
          }
        }
      }
    }
  }

  if (matchedCategory && BLACKLISTED_CATEGORIES.includes(matchedCategory.category_name)) {
    logger.debug(`Category ${matchedCategory.category_name} is blacklisted, skipping`);
    matchedCategory = null;
  }

  if (matchedCategory) {
    intent.categoryId = matchedCategory.category_id;
    intent.categoryName = matchedCategory.category_name;
    intent.matchType = matchType;
    intent.similarityScore = bestSimilarity;
    logger.info(`Category matched: ${matchedCategory.category_name} (${matchType})`);
  }

  const freeMatch = lowerQuery.match(/\bfree\b|\$0|no annual fee|zero fee|no fee|free annual fee|\b0 annual fee|without.{0,10}fee|zero.{0,5}annual.{0,5}fee/);
  if (freeMatch) {
    intent.filters.annualFee = 0;
    logger.debug('Setting annualFee filter to 0');
  } else {
    const feeMatch = lowerQuery.match(/under \$?(\d+)|less than \$?(\d+)|below \$?(\d+)/);
    if (feeMatch) {
      const feeAmount = parseInt(feeMatch[1] || feeMatch[2] || feeMatch[3]);
      intent.filters.annualFee = { max: feeAmount };
      logger.debug(`Setting annualFee filter to max: ${feeAmount}`);
    }
  }

  if (lowerQuery.includes('cashback') || lowerQuery.includes('cash back')) {
    intent.filters.cardType = 'cashback';
  } else if (lowerQuery.includes('points') || lowerQuery.includes('miles') || lowerQuery.includes('travel points')) {
    intent.filters.cardType = 'points';
  }

  const noForeignFeeMatch = lowerQuery.match(/no foreign.{0,20}fee|without.{0,20}foreign.{0,20}fee|0.{0,5}foreign.{0,20}fee|zero.{0,5}foreign.{0,20}fee/);
  if (noForeignFeeMatch) {
    intent.filters.noForeignFee = true;
    logger.debug('Setting noForeignFee filter');
  }

  const businessCardMatch = lowerQuery.match(/\bbusiness\b|\bfor business\b|\bsmall business\b|\bbusiness owner\b|\bcompany card\b|\bcorporate card\b|\bbusiness expense\b/);
  if (businessCardMatch) {
    intent.filters.businessCard = true;
    logger.debug('Setting businessCard filter');
  }

  // Detect signup bonus priority queries
  const signupBonusMatch = lowerQuery.match(/\bhighest.{0,20}(sign.?up|bonus|welcome|offer)|best.{0,20}(sign.?up|bonus|welcome|offer)|biggest.{0,20}(sign.?up|bonus|welcome|offer)|largest.{0,20}(sign.?up|bonus|welcome|offer)|(sign.?up|bonus|welcome|offer).{0,20}(highest|best|biggest|largest)/i);
  if (signupBonusMatch) {
    intent.prioritizeSignupBonus = true;
    logger.debug('Prioritizing signup bonus in results');
  }

  // Detect queries that should allow co-branded cards (airline/hotel loyalty)
  const cobrandedMatch = lowerQuery.match(/\b(airline|hotel|flight|united|delta|american airlines|southwest|marriott|hilton|hyatt|ihg).{0,30}(miles|points|rewards)|miles|hotel.{0,20}points/i);
  if (cobrandedMatch) {
    intent.allowCobrandedCards = true;
    logger.debug('Allowing co-branded cards for airline/hotel loyalty query');
  }

  for (const [issuerName, keywords] of Object.entries(ISSUER_KEYWORDS)) {
    for (const keyword of keywords) {
      const issuerRegex = new RegExp(`\\b${keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      if (issuerRegex.test(lowerQuery)) {
        intent.filters.issuer = issuerName;
        logger.debug(`Detected issuer: ${issuerName}`);
        break;
      }
    }
    if (intent.filters.issuer) break;
  }

  return intent;
}
