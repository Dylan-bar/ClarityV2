export interface CreditScoreRange {
  min: number;
  max: number;
}

const CREDIT_SCORE_RANGES: Record<string, CreditScoreRange> = {
  'poor': { min: 300, max: 579 },
  'fair': { min: 580, max: 669 },
  'good': { min: 670, max: 739 },
  'very good': { min: 740, max: 799 },
  'excellent': { min: 800, max: 850 },
  'exceptional': { min: 800, max: 850 }
};

export function parseCreditScoreRange(rangeString: string): CreditScoreRange | null {
  if (!rangeString) return null;

  // First try numeric ranges like "580-669"
  const rangeMatch = rangeString.match(/(\d+)\s*[-–—]\s*(\d+)/);
  if (rangeMatch) {
    return {
      min: parseInt(rangeMatch[1]),
      max: parseInt(rangeMatch[2])
    };
  }

  const belowMatch = rangeString.match(/below\s+(\d+)/i);
  if (belowMatch) {
    return {
      min: 300,
      max: parseInt(belowMatch[1])
    };
  }

  const aboveMatch = rangeString.match(/above\s+(\d+)/i);
  if (aboveMatch) {
    return {
      min: parseInt(aboveMatch[1]),
      max: 850
    };
  }

  // Handle text ranges like "Good to Excellent" or "Fair"
  const normalized = rangeString.toLowerCase();

  // Handle "X to Y" format
  const toMatch = normalized.match(/(poor|fair|good|very good|excellent|exceptional)\s+to\s+(poor|fair|good|very good|excellent|exceptional)/i);
  if (toMatch) {
    const startRange = CREDIT_SCORE_RANGES[toMatch[1].toLowerCase()];
    const endRange = CREDIT_SCORE_RANGES[toMatch[2].toLowerCase()];
    if (startRange && endRange) {
      return {
        min: startRange.min,
        max: endRange.max
      };
    }
  }

  // Handle single text values like "Good", "Excellent"
  for (const [key, range] of Object.entries(CREDIT_SCORE_RANGES)) {
    if (normalized.includes(key)) {
      return range;
    }
  }

  return null;
}

export function getUserCreditScore(selectedCreditScore: string): number | null {
  if (!selectedCreditScore || selectedCreditScore === "I don't know") {
    return null;
  }

  const rangeMatch = selectedCreditScore.match(/(\d+)\s*[-–—]\s*(\d+)/);
  if (rangeMatch) {
    const min = parseInt(rangeMatch[1]);
    const max = parseInt(rangeMatch[2]);
    return Math.floor((min + max) / 2);
  }

  const belowMatch = selectedCreditScore.match(/below\s+(\d+)/i);
  if (belowMatch) {
    const threshold = parseInt(belowMatch[1]);
    return threshold - 40;
  }

  return null;
}

function simpleHash(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash);
}

function seededRandom(seed: number): number {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

export function calculateApprovalOdds(
  userCreditScore: number | null,
  cardCreditScoreRange: string,
  cardName?: string
): string {
  if (!userCreditScore) {
    return '70%';
  }

  const cardRange = parseCreditScoreRange(cardCreditScoreRange);
  if (!cardRange) {
    return '70%';
  }

  const userScore = userCreditScore;
  const cardMin = cardRange.min;
  const cardMax = cardRange.max;

  let baseOdds: number;

  if (userScore >= cardMax + 50) {
    baseOdds = 95;
  } else if (userScore >= cardMax) {
    const excess = userScore - cardMax;
    baseOdds = 85 + (excess / 50) * 10;
  } else if (userScore >= cardMin) {
    const range = cardMax - cardMin;
    const position = userScore - cardMin;
    const progress = position / range;
    baseOdds = 60 + (progress * 25);
  } else if (userScore >= cardMin - 30) {
    const deficit = cardMin - userScore;
    baseOdds = 60 - ((deficit / 30) * 25);
  } else if (userScore >= cardMin - 60) {
    const deficit = cardMin - userScore;
    baseOdds = 35 - ((deficit - 30) / 30) * 15;
  } else {
    baseOdds = 15;
  }

  const cardSeed = cardName ? simpleHash(cardName) : 0;
  const variation = (seededRandom(cardSeed) * 4) - 2;

  const finalOdds = Math.round(Math.min(99, Math.max(15, baseOdds + variation)));

  return `${finalOdds}%`;
}
