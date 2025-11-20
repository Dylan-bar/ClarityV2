import { supabase } from './supabase-client';

export interface UserProfile {
  id: string;
  user_id?: string;
  session_id?: string;
  email?: string;
  credit_score_range: string;
  annual_income_range?: string;
  redemption_preference: 'cashback' | 'points' | 'miles' | 'flexible';
  card_usage_level: 'beginner' | 'intermediate' | 'advanced';
  travel_frequency: 'never' | 'rarely' | 'monthly' | 'weekly';
  spending_groceries: number;
  spending_dining: number;
  spending_gas: number;
  spending_travel: number;
  spending_online: number;
  spending_entertainment: number;
  spending_drugstores: number;
  spending_utilities: number;
  spending_other: number;
  priority_rewards: boolean;
  priority_low_fees: boolean;
  priority_travel_benefits: boolean;
  priority_signup_bonus: boolean;
  existing_card_count: number;
  max_annual_fee?: number;
  created_at: string;
  updated_at: string;
}

export interface CardForScoring {
  cardKey: string;
  cardName: string;
  annualFee: string;
  baseSpendAmount: number;
  baseSpendEarnCurrency?: string;
  spendBonusCategory?: Array<{
    spendBonusCategoryId: number;
    spendBonusCategoryName: string;
    earnMultiplier: number;
  }>;
  creditRange?: string;
  signupBonusAmount?: string;
  raw_data?: any;
}

export interface PersonalizedScore {
  cardKey: string;
  totalScore: number;
  categoryMatchScore: number;
  valueScore: number;
  approvalLikelihoodScore: number;
  feeValueScore: number;
  redemptionMatchScore: number;
  estimatedAnnualValue: number;
  netAnnualValue: number;
  matchedCategories: string[];
}

const CATEGORY_MAPPING: { [key: string]: string[] } = {
  'Grocery': ['groceries', 'grocery', 'supermarket'],
  'Dining': ['dining', 'restaurant', 'food'],
  'Gas': ['gas', 'fuel', 'gasoline'],
  'Travel': ['travel', 'flight', 'hotel', 'airfare'],
  'Online': ['online', 'internet', 'e-commerce'],
  'Entertainment': ['entertainment', 'streaming', 'movie'],
  'Drugstore': ['drugstore', 'pharmacy', 'cvs', 'walgreens'],
  'Utilities': ['utilities', 'utility', 'electric', 'gas bill']
};

export async function getUserProfile(userId?: string, sessionId?: string): Promise<UserProfile | null> {
  try {
    if (!userId && !sessionId) {
      return null;
    }

    let query = supabase.from('user_profiles').select('*');

    if (userId) {
      query = query.eq('user_id', userId);
    } else if (sessionId) {
      query = query.eq('session_id', sessionId);
    }

    const { data, error } = await query.maybeSingle();

    if (error) {
      console.error('Error fetching user profile:', error);
      return null;
    }

    return data;
  } catch (error) {
    console.error('Exception fetching user profile:', error);
    return null;
  }
}

function parseAnnualFee(feeStr: string): number {
  if (!feeStr || feeStr === '$0' || feeStr.toLowerCase() === 'none') return 0;

  const match = feeStr.match(/\$?(\d+)/);
  return match ? parseInt(match[1]) : 0;
}

function parseCreditScoreRange(rangeStr: string): { min: number; max: number } {
  const match = rangeStr.match(/(\d+)-(\d+)/);
  if (match) {
    return { min: parseInt(match[1]), max: parseInt(match[2]) };
  }
  return { min: 600, max: 850 };
}

function getCategorySpending(profile: UserProfile, categoryName: string): number {
  const normalizedCategory = categoryName.toLowerCase();

  for (const [key, aliases] of Object.entries(CATEGORY_MAPPING)) {
    if (aliases.some(alias => normalizedCategory.includes(alias))) {
      const field = `spending_${key.toLowerCase()}` as keyof UserProfile;
      const spending = profile[field];
      return typeof spending === 'number' ? spending : 0;
    }
  }

  return 0;
}

function calculateCategoryMatchScore(card: CardForScoring, profile: UserProfile): { score: number; matchedCategories: string[] } {
  if (!card.spendBonusCategory || card.spendBonusCategory.length === 0) {
    return { score: 0, matchedCategories: [] };
  }

  const userSpendingByCategory: { [key: string]: number } = {
    groceries: profile.spending_groceries,
    dining: profile.spending_dining,
    gas: profile.spending_gas,
    travel: profile.spending_travel,
    online: profile.spending_online,
    entertainment: profile.spending_entertainment,
    drugstores: profile.spending_drugstores,
    utilities: profile.spending_utilities,
    other: profile.spending_other
  };

  const topSpendingCategories = Object.entries(userSpendingByCategory)
    .filter(([_, amount]) => amount > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);

  if (topSpendingCategories.length === 0) {
    return { score: 0.5, matchedCategories: [] };
  }

  let matchScore = 0;
  const matchedCategories: string[] = [];

  for (const category of card.spendBonusCategory) {
    const categoryName = category.spendBonusCategoryName.toLowerCase();

    for (const [userCategory, userSpending] of topSpendingCategories) {
      const aliases = CATEGORY_MAPPING[userCategory.charAt(0).toUpperCase() + userCategory.slice(1)] || [];

      if (aliases.some(alias => categoryName.includes(alias))) {
        matchScore += (userSpending / topSpendingCategories[0][1]) * (category.earnMultiplier / 5);
        matchedCategories.push(category.spendBonusCategoryName);
        break;
      }
    }
  }

  return {
    score: Math.min(matchScore, 1.0),
    matchedCategories
  };
}

function calculateValueScore(card: CardForScoring, profile: UserProfile): { score: number; estimatedValue: number } {
  const isCashback = card.baseSpendEarnCurrency?.toLowerCase() === 'cashback';
  const multiplier = isCashback ? 0.01 : 0.01;

  let totalValue = 0;

  if (card.spendBonusCategory && card.spendBonusCategory.length > 0) {
    for (const category of card.spendBonusCategory) {
      const monthlySpending = getCategorySpending(profile, category.spendBonusCategoryName);
      const annualSpending = monthlySpending * 12;
      const earnRate = category.earnMultiplier || 1;
      totalValue += annualSpending * earnRate * multiplier;
    }
  } else {
    const totalMonthlySpending =
      profile.spending_groceries +
      profile.spending_dining +
      profile.spending_gas +
      profile.spending_travel +
      profile.spending_online +
      profile.spending_entertainment +
      profile.spending_drugstores +
      profile.spending_utilities +
      profile.spending_other;

    const annualSpending = totalMonthlySpending * 12;
    totalValue = annualSpending * (card.baseSpendAmount || 1) * multiplier;
  }

  const normalizedScore = Math.min(totalValue / 1000, 1.0);

  return { score: normalizedScore, estimatedValue: totalValue };
}

function calculateFeeValueScore(estimatedValue: number, annualFee: string, profile: UserProfile): number {
  const fee = parseAnnualFee(annualFee);

  if (profile.priority_low_fees && fee > 100) {
    return 0.2;
  }

  if (profile.max_annual_fee && fee > profile.max_annual_fee) {
    return 0;
  }

  const netValue = estimatedValue - fee;

  if (netValue < 0) return 0;
  if (netValue < 100) return 0.3;
  if (netValue < 300) return 0.6;
  return 1.0;
}

function calculateApprovalLikelihoodScore(card: CardForScoring, profile: UserProfile): number {
  const userScoreRange = parseCreditScoreRange(profile.credit_score_range);
  const cardScoreRange = parseCreditScoreRange(card.creditRange || '600-850');

  const userMidpoint = (userScoreRange.min + userScoreRange.max) / 2;
  const cardMinRequired = cardScoreRange.min;

  if (userMidpoint >= cardMinRequired + 100) return 1.0;
  if (userMidpoint >= cardMinRequired + 50) return 0.8;
  if (userMidpoint >= cardMinRequired) return 0.6;
  if (userMidpoint >= cardMinRequired - 30) return 0.3;
  return 0.1;
}

function calculateRedemptionMatchScore(card: CardForScoring, profile: UserProfile): number {
  if (profile.redemption_preference === 'flexible') {
    return 0.8;
  }

  const baseEarnCategory = card.raw_data?.[0]?.baseSpendEarnCategory?.toLowerCase() || '';

  if (profile.redemption_preference === 'cashback') {
    return baseEarnCategory === 'cash' ? 1.0 : 0.3;
  }

  if (profile.redemption_preference === 'points' || profile.redemption_preference === 'miles') {
    return baseEarnCategory.includes('point') || baseEarnCategory.includes('mile') || baseEarnCategory === 'airline' ? 1.0 : 0.3;
  }

  return 0.5;
}

export function calculatePersonalizedScore(card: CardForScoring, profile: UserProfile): PersonalizedScore {
  const categoryMatch = calculateCategoryMatchScore(card, profile);
  const value = calculateValueScore(card, profile);
  const approvalLikelihood = calculateApprovalLikelihoodScore(card, profile);
  const feeValue = calculateFeeValueScore(value.estimatedValue, card.annualFee, profile);
  const redemptionMatch = calculateRedemptionMatchScore(card, profile);

  const annualFee = parseAnnualFee(card.annualFee);
  const netValue = value.estimatedValue - annualFee;

  const weights = {
    categoryMatch: 0.30,
    value: 0.25,
    approvalLikelihood: 0.20,
    feeValue: 0.15,
    redemptionMatch: 0.10
  };

  const totalScore =
    (categoryMatch.score * weights.categoryMatch) +
    (value.score * weights.value) +
    (approvalLikelihood * weights.approvalLikelihood) +
    (feeValue * weights.feeValue) +
    (redemptionMatch * weights.redemptionMatch);

  return {
    cardKey: card.cardKey,
    totalScore: Math.min(totalScore * 100, 100),
    categoryMatchScore: categoryMatch.score * 100,
    valueScore: value.score * 100,
    approvalLikelihoodScore: approvalLikelihood * 100,
    feeValueScore: feeValue * 100,
    redemptionMatchScore: redemptionMatch * 100,
    estimatedAnnualValue: Math.round(value.estimatedValue),
    netAnnualValue: Math.round(netValue),
    matchedCategories: categoryMatch.matchedCategories
  };
}

export function scoreAndRankCards(cards: CardForScoring[], profile: UserProfile): PersonalizedScore[] {
  const scores = cards.map(card => calculatePersonalizedScore(card, profile));

  return scores.sort((a, b) => {
    if (Math.abs(a.totalScore - b.totalScore) < 5) {
      return b.netAnnualValue - a.netAnnualValue;
    }
    return b.totalScore - a.totalScore;
  });
}
