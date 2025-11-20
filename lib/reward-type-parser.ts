export type RewardType = 'cashback' | 'points' | null;
export type RedemptionRestriction = 'cash' | 'flexible_points' | 'store_locked' | null;

export interface ParsedRewardInfo {
  type: RewardType;
  restriction: RedemptionRestriction;
  storeName?: string;
}

export function parseRewardType(spendBonusDesc?: string, baseSpendEarnCurrency?: string): RewardType {
  if (!spendBonusDesc && !baseSpendEarnCurrency) {
    return null;
  }

  const descLower = (spendBonusDesc || '').toLowerCase();
  const currencyLower = (baseSpendEarnCurrency || '').toLowerCase();

  // Check baseSpendEarnCurrency FIRST (most reliable indicator)
  if (currencyLower) {
    if (currencyLower === 'cashback' || currencyLower === 'cash' || currencyLower.includes('cash')) {
      return 'cashback';
    }
    if (currencyLower === 'points' || currencyLower === 'miles' || currencyLower.includes('point') || currencyLower.includes('mile')) {
      return 'points';
    }
  }

  // Check description for strong cashback indicators
  if (descLower.includes('%') || descLower.includes('cash back') || descLower.includes('cashback') || descLower.includes('cash rewards')) {
    return 'cashback';
  }

  // Check description for strong points/miles indicators
  if (descLower.includes('x ') || descLower.includes('points') || descLower.includes('miles') || descLower.includes('rewards points')) {
    return 'points';
  }

  return null;
}

export function parseRewardInfo(
  baseSpendEarnType?: string,
  baseSpendEarnCurrency?: string,
  spendBonusDesc?: string
): ParsedRewardInfo {
  const type = parseRewardType(spendBonusDesc, baseSpendEarnCurrency);

  if (!baseSpendEarnType && !baseSpendEarnCurrency) {
    return { type, restriction: null };
  }

  const earnTypeLower = (baseSpendEarnType || '').toLowerCase().trim();
  const currencyLower = (baseSpendEarnCurrency || '').toLowerCase().trim();

  // Detect store-locked rewards by checking baseSpendEarnType for store/brand names
  // Store-locked examples: "Williams Sonoma, Inc. Brands", "U.S. Bank FlexPoints", etc.
  const storeLocked = isStoreLocked(earnTypeLower, currencyLower);
  if (storeLocked) {
    return {
      type: type || 'points',
      restriction: 'store_locked',
      storeName: baseSpendEarnType
    };
  }

  // True cashback - currency is explicitly "cashback" or "cash"
  if (currencyLower === 'cashback' || currencyLower === 'cash') {
    return { type: 'cashback', restriction: 'cash' };
  }

  // Flexible points/miles - can be transferred or used flexibly
  if (type === 'points') {
    return { type: 'points', restriction: 'flexible_points' };
  }

  // If type is cashback but currency isn't explicitly cash, it's still cash-like
  if (type === 'cashback') {
    return { type: 'cashback', restriction: 'cash' };
  }

  return { type, restriction: null };
}

function isStoreLocked(earnTypeLower: string, currencyLower: string): boolean {
  if (!earnTypeLower) return false;

  // Standard non-store-locked types
  const standardTypes = ['cash', 'points', 'miles', 'rewards'];
  if (standardTypes.includes(earnTypeLower)) {
    return false;
  }

  // Store/brand name patterns that indicate store-locked rewards
  const storeBrandPatterns = [
    'williams sonoma',
    'pottery barn',
    'west elm',
    'mark and graham',
    'rejuvenation',
    'flexpoints',      // U.S. Bank FlexPoints
    'brands',          // "Inc. Brands", "Family Brands", etc.
    'store',           // Various store cards
    'retail',          // Specific retailer rewards
  ];

  // Check if earnType contains any store/brand patterns
  for (const pattern of storeBrandPatterns) {
    if (earnTypeLower.includes(pattern)) {
      return true;
    }
  }

  // If earnType is not a standard type and contains "rewards" but isn't just "rewards"
  // it's likely a branded reward program (e.g., "Target Rewards", "Amazon Rewards")
  if (earnTypeLower.includes('rewards') && earnTypeLower !== 'rewards') {
    return true;
  }

  // If the currency is "rewards" but earnType specifies a brand/company, it's store-locked
  if (currencyLower === 'rewards' && earnTypeLower.length > 10) {
    // Long earnType strings usually contain brand/company names
    return true;
  }

  return false;
}
