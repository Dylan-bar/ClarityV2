import { supabase } from './supabase-client';
import { logger } from './logger';

interface BlockedIssuer {
  pattern: string;
  is_active: boolean;
}

interface PreferredIssuer {
  issuer_name: string;
  priority_score: number;
}

let blockedPatternsCache: string[] | null = null;
let preferredIssuersCache: Map<string, number> | null = null;
let cacheTimestamp: number = 0;
const CACHE_TTL = 5 * 60 * 1000;

async function loadBlockedPatterns(): Promise<string[]> {
  const now = Date.now();
  if (blockedPatternsCache && (now - cacheTimestamp) < CACHE_TTL) {
    return blockedPatternsCache;
  }

  const { data, error } = await supabase
    .from('blocked_issuers')
    .select('pattern')
    .eq('is_active', true);

  if (error) {
    logger.error('Error loading blocked issuers', error);
    return [];
  }

  blockedPatternsCache = (data || []).map((row: BlockedIssuer) => row.pattern.toLowerCase());
  cacheTimestamp = now;

  return blockedPatternsCache;
}

async function loadPreferredIssuers(): Promise<Map<string, number>> {
  const now = Date.now();
  if (preferredIssuersCache && (now - cacheTimestamp) < CACHE_TTL) {
    return preferredIssuersCache;
  }

  const { data, error } = await supabase
    .from('preferred_issuers')
    .select('issuer_name, priority_score')
    .eq('has_affiliate_program', true);

  if (error) {
    console.error('Error loading preferred issuers:', error);
    return new Map();
  }

  preferredIssuersCache = new Map(
    (data || []).map((row: PreferredIssuer) => [row.issuer_name.toLowerCase(), row.priority_score])
  );

  return preferredIssuersCache;
}

export async function isBlockedIssuer(cardName: string, issuer?: string): Promise<boolean> {
  const blockedPatterns = await loadBlockedPatterns();

  const textToCheck = `${cardName} ${issuer || ''}`.toLowerCase();

  for (const pattern of blockedPatterns) {
    if (textToCheck.includes(pattern)) {
      return true;
    }
  }

  return false;
}

export async function isPreferredIssuer(issuer?: string): Promise<boolean> {
  if (!issuer) return false;

  const preferredIssuers = await loadPreferredIssuers();
  const issuerLower = issuer.toLowerCase();

  for (const [preferredName] of preferredIssuers.entries()) {
    if (issuerLower.includes(preferredName) || preferredName.includes(issuerLower)) {
      return true;
    }
  }

  return false;
}

export async function getIssuerPriorityScore(issuer?: string): Promise<number> {
  if (!issuer) return 0;

  const preferredIssuers = await loadPreferredIssuers();
  const issuerLower = issuer.toLowerCase();

  for (const [preferredName, score] of preferredIssuers.entries()) {
    if (issuerLower.includes(preferredName) || preferredName.includes(issuerLower)) {
      return score;
    }
  }

  return 0;
}

export async function filterBlockedCards(cards: any[]): Promise<any[]> {
  const blockedPatterns = await loadBlockedPatterns();
  console.log(`🔒 Checking ${cards.length} cards against ${blockedPatterns.length} blocked patterns`);

  const filtered = cards.filter(card => {
    const cardName = (card.cardName || card.name || '').toLowerCase();
    const issuer = (card.issuer || card.issuerName || '').toLowerCase();
    const textToCheck = `${cardName} ${issuer}`;

    for (const pattern of blockedPatterns) {
      if (textToCheck.includes(pattern)) {
        console.log(`❌ Blocking card: ${card.cardName || card.name} (issuer: ${issuer}) - matched pattern: ${pattern}`);
        return false;
      }
    }

    return true;
  });

  console.log(`🔒 Issuer filter passed: ${filtered.length}/${cards.length} cards`);
  return filtered;
}

export async function filterPreferredIssuersOnly(cards: any[]): Promise<any[]> {
  const preferredIssuers = await loadPreferredIssuers();

  return cards.filter(card => {
    const issuer = (card.cardIssuer || card.issuer || card.issuerName || '').toLowerCase();

    if (!issuer) {
      return false;
    }

    for (const [preferredName] of preferredIssuers.entries()) {
      if (issuer.includes(preferredName) || preferredName.includes(issuer)) {
        return true;
      }
    }

    return false;
  });
}

export async function sortCardsByPriority(cards: any[]): Promise<any[]> {
  const preferredIssuers = await loadPreferredIssuers();

  return cards.map(card => {
    const issuer = (card.issuer || card.issuerName || '').toLowerCase();
    let priorityScore = 0;

    for (const [preferredName, score] of preferredIssuers.entries()) {
      if (issuer.includes(preferredName) || preferredName.includes(issuer)) {
        priorityScore = score;
        break;
      }
    }

    return {
      ...card,
      _priorityScore: priorityScore
    };
  });
}

export function parseAnnualFee(feeValue: any): number {
  if (typeof feeValue === 'number') {
    return feeValue;
  }

  if (!feeValue) {
    return 0;
  }

  const feeStr = feeValue.toString().toLowerCase();

  if (feeStr === '$0' || feeStr === '0' || feeStr === 'none' || feeStr.includes('no fee') || feeStr.includes('no annual fee')) {
    return 0;
  }

  const match = feeStr.match(/\d+/);
  if (match) {
    return parseInt(match[0]);
  }

  return 0;
}

export function matchesAnnualFeeRange(fee: number, range: string): boolean {
  if (range === '$0') {
    return fee === 0;
  } else if (range === '$99 or less') {
    return fee >= 0 && fee <= 99;
  } else if (range === '$100–$299') {
    return fee >= 100 && fee <= 299;
  } else if (range === '$300–$599') {
    return fee >= 300 && fee <= 599;
  } else if (range === '$600+') {
    return fee >= 600;
  }
  return false;
}

export function parseRewardsRate(card: any): number {
  const bonusRate = card.bonusRate || card.bonus_rate || card.earnMultiplier || 0;
  return parseFloat(bonusRate.toString()) || 0;
}

export function parseSignupBonus(card: any): number {
  const bonus = card.signUpBonus || card.sign_up_bonus || card.signupBonus || '';
  const bonusStr = bonus.toString();

  const match = bonusStr.match(/\d+/);
  if (match) {
    return parseInt(match[0]);
  }

  return 0;
}
