import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

const supabase = createClient(supabaseUrl, supabaseKey);

interface ConversionRate {
  program_name: string;
  program_type: string;
  default_cents_per_point: number;
  min_cents_per_point: number;
  max_cents_per_point: number;
}

let conversionRatesCache: Map<string, ConversionRate> | null = null;
let cacheTimestamp: number = 0;
const CACHE_TTL = 1000 * 60 * 60;

export async function getConversionRates(): Promise<Map<string, ConversionRate>> {
  const now = Date.now();

  if (conversionRatesCache && (now - cacheTimestamp) < CACHE_TTL) {
    return conversionRatesCache;
  }

  const { data, error } = await supabase
    .from('reward_conversion_rates')
    .select('program_name, program_type, default_cents_per_point, min_cents_per_point, max_cents_per_point');

  if (error) {
    console.error('Error fetching conversion rates:', error);
    return new Map();
  }

  const ratesMap = new Map<string, ConversionRate>();
  data?.forEach(rate => {
    ratesMap.set(rate.program_name, rate);
  });

  conversionRatesCache = ratesMap;
  cacheTimestamp = now;

  return ratesMap;
}

export async function getConversionRateByProgram(programName: string): Promise<number | null> {
  const rates = await getConversionRates();
  const rate = rates.get(programName);
  return rate?.default_cents_per_point || null;
}

export function calculateNormalizedValue(
  earnRate: number,
  centsPerPoint: number
): number {
  return earnRate * centsPerPoint;
}

export function calculateEffectiveEarning(
  earnMultiplier: number,
  rewardProgram: string | null,
  rewardType: string | null,
  centsPerPoint: number | null
): number {
  if (rewardType === 'cashback' || !centsPerPoint) {
    return earnMultiplier;
  }

  return earnMultiplier * centsPerPoint;
}

export interface CategoryEarning {
  category: string;
  earnRate: number;
  normalizedValue: number;
}

export function calculateCategoryValues(
  categories: Array<{ category: string; earnRate: number }>,
  centsPerPoint: number
): CategoryEarning[] {
  return categories.map(cat => ({
    category: cat.category,
    earnRate: cat.earnRate,
    normalizedValue: calculateNormalizedValue(cat.earnRate, centsPerPoint)
  }));
}

export function compareCardValues(
  card1: { earnRate: number; centsPerPoint: number },
  card2: { earnRate: number; centsPerPoint: number }
): {
  card1Value: number;
  card2Value: number;
  difference: number;
  percentageDifference: number;
  better: 'card1' | 'card2' | 'equal';
} {
  const card1Value = calculateNormalizedValue(card1.earnRate, card1.centsPerPoint);
  const card2Value = calculateNormalizedValue(card2.earnRate, card2.centsPerPoint);
  const difference = card1Value - card2Value;
  const percentageDifference = card2Value !== 0
    ? ((card1Value - card2Value) / card2Value) * 100
    : 0;

  let better: 'card1' | 'card2' | 'equal' = 'equal';
  if (Math.abs(difference) > 0.01) {
    better = difference > 0 ? 'card1' : 'card2';
  }

  return {
    card1Value,
    card2Value,
    difference,
    percentageDifference,
    better
  };
}

export function calculateAnnualValue(
  spendingProfile: Record<string, number>,
  cardEarnings: Record<string, number>,
  centsPerPoint: number
): number {
  let totalValue = 0;

  for (const [category, annualSpend] of Object.entries(spendingProfile)) {
    const earnRate = cardEarnings[category] || cardEarnings['base'] || 1;
    const valuePerDollar = calculateNormalizedValue(earnRate, centsPerPoint);
    totalValue += annualSpend * valuePerDollar;
  }

  return totalValue;
}

export function formatCentsValue(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

export function formatCentsPerDollar(centsPerDollar: number): string {
  return `${centsPerDollar.toFixed(2)}¢/$`;
}

export function getRewardTypeDisplay(rewardType: string | null): string {
  const typeMap: Record<string, string> = {
    'cashback': 'Cashback',
    'transferable_points': 'Transferable Points',
    'airline_miles': 'Airline Miles',
    'hotel_points': 'Hotel Points'
  };

  return rewardType ? typeMap[rewardType] || rewardType : 'Unknown';
}

export function estimateRedemptionValue(
  points: number,
  programName: string | null,
  centsPerPoint: number | null
): { minValue: number; maxValue: number; typicalValue: number } | null {
  if (!programName || !centsPerPoint) {
    return null;
  }

  const typicalValue = points * centsPerPoint;

  return {
    minValue: typicalValue * 0.7,
    maxValue: typicalValue * 1.5,
    typicalValue
  };
}
