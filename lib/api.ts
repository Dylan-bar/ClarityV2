// Credit card interface
export interface CreditCard {
  id: number;
  name: string;
  image: string;
  rank: string;
  annualFee: string;
  sub: string;
  cashBack: string;
  earnType?: string;
  isCashBack?: boolean;
  earnCurrency?: string;
  baseSpendAmount?: number;
  baseSpendEarnCurrency?: string;
  cardUrl?: string;
  apr: string;
  introApr?: string;
  foreignFee: string;
  approvalOdds: string;
  bgGradient: string;
  creditScoreRange: string;
  annualFeeCategory: string;
  persona: string[];
  keywords: string[];
  description: string;
  slug?: string;
  redemptionRestriction?: string | null;
  rawData?: {
    signupBonusSpend?: number;
    signupBonusLength?: number;
    signupBonusLengthPeriod?: string;
    signupBonusDesc?: string;
  };
}

// Type aliases for compatibility
export type DetailedCreditCard = CreditCard;
export type SpendBonusCategory = string;
export type PointTransferProgram = string;

// Fetch all credit cards from API
export async function fetchAllCreditCards(): Promise<CreditCard[]> {
  try {
    const response = await fetch('/api/cards');
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const data = await response.json();
    return data.cards || [];
  } catch (error) {
    console.error('Error fetching all credit cards:', error);
    return [];
  }
}

// Export the fetchSpendBonusCategories function
export async function fetchSpendBonusCategories(): Promise<string[]> {
  try {
    // Call Supabase directly from browser (WebContainers workaround)
    if (typeof window !== 'undefined') {
      const { supabase } = await import('@/lib/supabase-client');
      const { data, error } = await supabase
        .from('spend_bonus_categories')
        .select('category_name')
        .order('category_name');

      if (error) {
        console.error('Error fetching categories from Supabase:', error);
        return [];
      }

      const uniqueCategories = [...new Set(data?.map(c => c.category_name) || [])];
      return uniqueCategories;
    }

    // Fallback to API route (won't work in WebContainers but needed for SSR)
    const response = await fetch('/api/categories');
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const data = await response.json();
    return data.categories || [];
  } catch (error) {
    console.error('Error fetching spend bonus categories:', error);
    return [];
  }
}

// Export the fetchPointTransferPrograms function
export async function fetchPointTransferPrograms(): Promise<string[]> {
  try {
    const response = await fetch('/api/transfer-programs');
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const data = await response.json();
    return data.programs || [];
  } catch (error) {
    console.error('Error fetching point transfer programs:', error);
    return [];
  }
}

// Export the fetchCardDetailsBySlug function
export async function fetchCardDetailsBySlug(slug: string): Promise<CreditCard | null> {
  try {
    const response = await fetch(`/api/cards/${slug}`);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const data = await response.json();
    return data.card || null;
  } catch (error) {
    console.error('Error fetching card details by slug:', error);
    return null;
  }
}

// Export the searchCreditCardsWithAPI function
export async function searchCreditCardsWithAPI(
  query: string,
  creditScore?: string,
  annualFee?: string,
  persona?: string,
  bonusCategory?: string,
  transferProgram?: string,
  sessionId?: string,
  userId?: string
): Promise<CreditCard[]> {
  try {
    const params = new URLSearchParams();
    if (query) params.append('q', query);
    if (creditScore) params.append('creditScore', creditScore);
    if (annualFee) params.append('annualFee', annualFee);
    if (persona) params.append('persona', persona);
    if (bonusCategory) params.append('bonusCategory', bonusCategory);
    if (transferProgram) params.append('transferProgram', transferProgram);
    if (sessionId) params.append('sessionId', sessionId);
    if (userId) params.append('userId', userId);

    const url = `/api/search?${params.toString()}`;
    console.log('Fetching search results from:', url);

    const response = await fetch(url);
    console.log('Search API response status:', response.status);

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const data = await response.json();
    console.log('Search API returned data:', data);
    return data.cards || [];
  } catch (error) {
    console.error('Error searching credit cards:', error);
    return [];
  }
}

// Advanced search logic with hybrid ranking system
function searchCardsWithAdvancedLogic(query: string, cards: CreditCard[]): CreditCard[] {
  const lowercaseQuery = query.toLowerCase();
  
  // Step 1: Parse query for semantic intent and extract filters
  const searchContext = parseSearchQuery(lowercaseQuery);
  
  // Step 2: Filter cards based on hard constraints (if specified)
  let eligibleCards = cards;
  
  // Step 3: Score each card using hybrid ranking
  const scoredCards = eligibleCards.map(card => ({
    card,
    score: calculateCardScore(card, searchContext)
  }));
  
  // Step 4: Sort by score and return top results
  const rankedCards = scoredCards
    .filter(item => item.score > 0.1) // Minimum relevance threshold
    .sort((a, b) => b.score - a.score)
    .slice(0, 3) // Return top 3 results
    .map(item => item.card);
  
  return rankedCards;
}

// Parse search query to extract semantic intent and categories
function parseSearchQuery(query: string) {
  const categories = {
    grocery: ['grocery', 'groceries', 'supermarket', 'food shopping'],
    dining: ['dining', 'restaurant', 'food', 'eating out'],
    travel: ['travel', 'flights', 'hotels', 'vacation', 'trip'],
    gas: ['gas', 'fuel', 'gasoline', 'petrol'],
    online: ['online', 'internet', 'e-commerce', 'shopping'],
    cashback: ['cashback', 'cash back', 'cash rewards'],
    student: ['student', 'college', 'university'],
    business: ['business', 'corporate', 'company']
  };
  
  const detectedCategories: string[] = [];
  
  // Detect categories mentioned in query
  Object.entries(categories).forEach(([category, keywords]) => {
    if (keywords.some(keyword => query.includes(keyword))) {
      detectedCategories.push(category);
    }
  });
  
  return {
    originalQuery: query,
    detectedCategories,
    isRewardsQuery: query.includes('reward') || query.includes('cashback') || query.includes('points'),
    isStudentQuery: query.includes('student'),
    isNoFeeQuery: query.includes('no fee') || query.includes('no annual fee')
  };
}

// Calculate relevance score for a card based on search context
function calculateCardScore(card: CreditCard, searchContext: any): number {
  let score = 0;
  
  // R_semantic (60%): Text similarity between query and card content
  const semanticScore = calculateSemanticScore(card, searchContext.originalQuery);
  score += 0.6 * semanticScore;
  
  // R_categoryMatch (25%): Match between detected categories and card benefits
  const categoryScore = calculateCategoryMatch(card, searchContext.detectedCategories);
  score += 0.25 * categoryScore;
  
  // R_rewardStrength (10%): Strength of rewards for detected categories
  const rewardScore = calculateRewardStrength(card, searchContext.detectedCategories);
  score += 0.1 * rewardScore;
  
  // R_popularity (5%): Based on card ranking and approval odds
  const popularityScore = calculatePopularityScore(card);
  score += 0.05 * popularityScore;
  
  // Bonus scoring for specific query types
  if (searchContext.isStudentQuery && card.persona.includes('Student')) {
    score += 0.2;
  }
  
  if (searchContext.isNoFeeQuery && card.annualFee === '$0') {
    score += 0.15;
  }
  
  return Math.min(score, 1.0); // Cap at 1.0
}

// Calculate semantic similarity between query and card content
function calculateSemanticScore(card: CreditCard, query: string): number {
  const cardText = `${card.name} ${card.description} ${card.cashBack} ${card.keywords.join(' ')}`.toLowerCase();
  const queryWords = query.toLowerCase().split(' ');
  
  let matchCount = 0;
  let totalWords = queryWords.length;
  
  queryWords.forEach(word => {
    if (word.length > 2 && cardText.includes(word)) {
      matchCount++;
    }
  });
  
  return totalWords > 0 ? matchCount / totalWords : 0;
}

// Calculate category match score
function calculateCategoryMatch(card: CreditCard, detectedCategories: string[]): number {
  if (detectedCategories.length === 0) return 0;
  
  const cardBenefits = card.cashBack.toLowerCase();
  let matchScore = 0;
  
  detectedCategories.forEach(category => {
    switch (category) {
      case 'grocery':
        if (cardBenefits.includes('grocery') || cardBenefits.includes('supermarket')) {
          matchScore += 1;
        }
        break;
      case 'dining':
        if (cardBenefits.includes('dining') || cardBenefits.includes('restaurant')) {
          matchScore += 1;
        }
        break;
      case 'travel':
        if (cardBenefits.includes('travel') || cardBenefits.includes('flight')) {
          matchScore += 1;
        }
        break;
      case 'gas':
        if (cardBenefits.includes('gas') || cardBenefits.includes('fuel')) {
          matchScore += 1;
        }
        break;
      case 'online':
        if (cardBenefits.includes('online') || cardBenefits.includes('internet')) {
          matchScore += 1;
        }
        break;
    }
  });
  
  return detectedCategories.length > 0 ? matchScore / detectedCategories.length : 0;
}

// Calculate reward strength score
function calculateRewardStrength(card: CreditCard, detectedCategories: string[]): number {
  const cashBackText = card.cashBack.toLowerCase();
  
  // Extract percentage values from cashBack text
  const percentageMatches = cashBackText.match(/(\d+)%/g);
  if (!percentageMatches) return 0.5; // Default score if no percentage found
  
  const maxPercentage = Math.max(...percentageMatches.map(p => parseInt(p.replace('%', ''))));
  
  // Normalize to 0-1 scale (assuming max realistic cashback is 6%)
  return Math.min(maxPercentage / 6, 1.0);
}

// Calculate popularity score based on ranking and approval odds
function calculatePopularityScore(card: CreditCard): number {
  // Extract rank number (e.g., "#1" -> 1)
  const rankMatch = card.rank.match(/\d+/);
  const rankNumber = rankMatch ? parseInt(rankMatch[0]) : 10;
  
  // Extract approval odds percentage
  const approvalMatch = card.approvalOdds.match(/\d+/);
  const approvalPercentage = approvalMatch ? parseInt(approvalMatch[0]) : 50;
  
  // Higher rank (lower number) and higher approval odds = higher score
  const rankScore = Math.max(0, (10 - rankNumber) / 10);
  const approvalScore = approvalPercentage / 100;
  
  return (rankScore + approvalScore) / 2;
}