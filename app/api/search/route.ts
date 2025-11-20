import { NextResponse } from 'next/server';
import type { CreditCard } from '@/lib/api';
import { parseSearchIntent } from '@/lib/intent-parser';
import { supabase } from '@/lib/supabase-client';
import { parseAnnualFee, matchesAnnualFeeRange } from '@/lib/issuer-filter';
import { getCardsBySpendCategory, getCardDetails, getCardImage } from '@/lib/rapidapi-client';
import { getConversionRates } from '@/lib/reward-conversion';
import { getUserProfile, scoreAndRankCards, type CardForScoring, calculatePersonalizedScore } from '@/lib/personalized-scoring';
import { calculateApprovalOdds, getUserCreditScore } from '@/lib/approval-odds';
import { logger } from '@/lib/logger';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function generateGradientFromString(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }

  const gradients = [
    'from-slate-200 to-slate-300',
    'from-zinc-200 to-gray-300',
    'from-stone-200 to-neutral-300',
    'from-gray-200 to-slate-300',
    'from-neutral-200 to-zinc-300',
    'from-slate-100 to-gray-200',
    'from-gray-100 to-zinc-200',
    'from-zinc-100 to-slate-200',
    'from-stone-100 to-gray-200',
    'from-neutral-100 to-stone-200',
  ];

  const index = Math.abs(hash) % gradients.length;
  return gradients[index];
}

function transformAPICard(card: any, index: number, categoryId?: number, cachedData?: any, userCreditScore?: string): CreditCard {
  logger.debug(`Transforming card: ${card.cardName}`, { index: index + 1, categoryId });

  const cardKey = card.cardKey || card.card_key || '';
  const slug = cachedData?.slug || cardKey.toLowerCase().replace(/[^a-z0-9]+/g, '-') || `card-${index}`;

  // Use cached data if available (more reliable)
  let annualFee = cachedData?.annual_fee ||
    (typeof card.annualFee === 'number'
      ? (card.annualFee === 0 ? '$0' : `$${card.annualFee}`)
      : (card.annualFee || '$0'));

  // Check for intro annual fee structure
  if (card.signupAnnualFee === 0 && card.isSignupAnnualFeeWaived === 1 && card.annualFee) {
    annualFee = `$0, then $${card.annualFee}`;
  }


  const fxFee = cachedData?.foreign_fee ||
    (card.fxFee
      ? (card.isFxFee ? `${card.fxFee}%` : 'None')
      : (card.foreignTransactionFee || 'None'));

  const earnCurrency = card.baseSpendEarnCurrency || 'cashback';
  const isCashBack = earnCurrency.toLowerCase() === 'cashback';
  const rewardSymbol = isCashBack ? '%' : 'x';

  let cashBack = `${card.baseSpendAmount || 1}${rewardSymbol} back`;
  if (card.spendBonusCategory && Array.isArray(card.spendBonusCategory) && categoryId) {

    const matchedCategory = card.spendBonusCategory.find(
      (cat: any) => cat.spendBonusCategoryId === categoryId
    );

    if (matchedCategory && matchedCategory.earnMultiplier) {
      cashBack = `${matchedCategory.earnMultiplier}${rewardSymbol} ${matchedCategory.spendBonusCategoryName || 'in category'}`;
      logger.debug('Category matched', { category: matchedCategory.spendBonusCategoryName, multiplier: matchedCategory.earnMultiplier });
    } else {
      logger.debug('No category match, using first bonus category');
      if (card.spendBonusCategory.length > 0) {
        const firstBonus = card.spendBonusCategory[0];
        cashBack = `${firstBonus.earnMultiplier || 1}${rewardSymbol} ${firstBonus.spendBonusCategoryName || 'in category'}`;
      }
    }
  }

  let signupBonus = 'No bonus';
  if (card.isSignupBonus && card.signupBonusAmount) {
    const amount = parseInt(card.signupBonusAmount);
    const bonusType = card.signupBonusType || 'Cash';
    const bonusItem = card.signUpBonusItem || card.signupBonusItem || '';

    // Format the amount - use K for thousands if >= 1000
    let formattedAmount = amount.toString();
    if (amount >= 1000) {
      formattedAmount = (amount / 1000) + 'k';
    }

    // Determine if we need a dollar sign (only for Cash)
    const isCash = bonusType.toLowerCase().includes('cash') || bonusItem.toLowerCase() === 'cash';
    const dollarSign = isCash ? '$' : '';

    // Format bonus item (points, miles, etc)
    let itemText = '';
    if (bonusItem && bonusItem.toLowerCase() !== 'cash') {
      // Capitalize first letter of item
      itemText = ' ' + bonusItem.charAt(0).toUpperCase() + bonusItem.slice(1).toLowerCase();
    }

    signupBonus = `${dollarSign}${formattedAmount} ${bonusType}${itemText}`;
  } else if (card.signUpBonus) {
    signupBonus = card.signUpBonus;
  }

  const earnType = card.baseSpendEarnType || 'Cash';

  // Sort spendBonusCategories by relevancy:
  // NOTE: "Everything Else" (base rate) is NOT in this array - it's shown separately in the UI
  // 1. Matched search category (if categoryId provided and found) - FIRST
  // 2. Rest sorted by highest earnMultiplier
  let sortedCategories = card.spendBonusCategory || [];
  if (sortedCategories.length > 0) {
    const categories = [...sortedCategories];
    const sorted: any[] = [];

    // Find and add the matched search category FIRST
    if (categoryId) {
      const matchedIdx = categories.findIndex((cat: any) =>
        cat.spendBonusCategoryId === categoryId
      );
      if (matchedIdx !== -1) {
        const matchedCat = categories[matchedIdx];
        sorted.push(matchedCat);
        categories.splice(matchedIdx, 1);
      }
    }

    // Sort remaining categories by earnMultiplier (highest first)
    categories.sort((a: any, b: any) => {
      const aMultiplier = parseFloat(a.earnMultiplier) || 0;
      const bMultiplier = parseFloat(b.earnMultiplier) || 0;
      return bMultiplier - aMultiplier;
    });

    // Add remaining sorted categories
    sorted.push(...categories);

    sortedCategories = sorted;
  }

  return {
    id: index + 1,
    name: card.cardName || card.name || 'Unknown Card',
    slug,
    image: card.cardImageUrl || '/placeholder.svg',
    annualFee,
    sub: signupBonus,
    cashBack,
    earnType,
    isCashBack,
    earnCurrency,
    baseSpendAmount: card.baseSpendAmount || 1,
    apr: card.apr || 'Variable',
    foreignFee: fxFee,
    creditScoreRange: card.creditRange || card.creditScoreRequired || '600-850',
    approvalOdds: userCreditScore
      ? calculateApprovalOdds(getUserCreditScore(userCreditScore), card.creditRange || card.creditScoreRequired || '600-850', card.cardName)
      : '70%',
    description: cachedData?.description || card.cardDescription || card.description || '',
    keywords: [],
    persona: [],
    rank: `#${index + 1}`,
    bgGradient: 'from-slate-200 to-slate-300',
    spendBonusCategories: sortedCategories,
    rawData: {
      signupBonusSpend: card.signupBonusSpend || 0,
      signupBonusLength: card.signupBonusLength || 0,
      signupBonusLengthPeriod: card.signupBonusLengthPeriod || 'Days',
      signupBonusDesc: card.signupBonusDesc || ''
    }
  };
}

export async function GET(request: Request) {
  const startTime = Date.now();

  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q') || '';
    const annualFeesParam = searchParams.get('annualFee') || '';
    const annualFeeRanges = annualFeesParam ? annualFeesParam.split(',').filter(Boolean) : [];
    const personaParam = searchParams.get('persona') || '';
    const userId = searchParams.get('userId') || '';
    const sessionId = searchParams.get('sessionId') || '';
    const quizMode = searchParams.get('quizMode') === 'true';

    logger.searchFlow('START', '========================================', { query, annualFeeRanges, quizMode });
    logger.searchFlow('START', '🔍 SEARCH INITIATED', { query, annualFeeRanges, quizMode });
    logger.searchFlow('START', '========================================', { query, annualFeeRanges, quizMode });

    if (!query || query.trim().length < 3) {
      logger.info('Query too short, returning empty results');
      return NextResponse.json({ cards: [] });
    }

    // Fetch categories from database
    const { data: categoryData } = await supabase
      .from('spend_bonus_categories')
      .select('*')
      .order('category_name');

    const categories = categoryData || [];

    const userProfile = sessionId
      ? await getUserProfile(userId || undefined, sessionId || undefined)
      : null;

    if (userProfile) {
      logger.info('User profile loaded', {
        quizMode,
        creditScore: userProfile.credit_score_range,
        redemption: userProfile.redemption_preference,
        maxFee: userProfile.max_annual_fee
      });
    } else if (sessionId) {
      logger.warn('Session ID provided but no user profile found');
    }

    const intent = await parseSearchIntent(query, categories || []);
    logger.searchFlow('INTENT', 'Search intent parsed', {
      categoryName: intent.categoryName,
      categoryId: intent.categoryId,
      filters: Object.keys(intent.filters),
      prioritizeSignupBonus: intent.prioritizeSignupBonus
    });

    // Check for "cards like X" queries
    const cardsLikePattern = /cards?\s+like\s+(?:the\s+)?(.+)/i;
    const cardsLikeMatch = query.match(cardsLikePattern);
    if (cardsLikeMatch) {
      const cardNameQuery = cardsLikeMatch[1].trim();
      logger.info('Cards like query detected', { cardName: cardNameQuery });

      // Search for the reference card
      const { data: referenceCards } = await supabase
        .from('cached_cards')
        .select('card_key, reward_type, reward_program, card_type, annual_fee')
        .eq('is_active', true)
        .ilike('name', `%${cardNameQuery}%`)
        .limit(1);

      if (referenceCards && referenceCards.length > 0) {
        const refCard = referenceCards[0];
        logger.info('Found reference card', { cardKey: refCard.card_key, rewardType: refCard.reward_type });

        // Find similar cards (same reward type/program, similar annual fee)
        const refFee = parseAnnualFee(refCard.annual_fee);
        const { data: similarCards } = await supabase
          .from('cached_cards')
          .select('card_key, annual_fee, issuer, foreign_fee, description, rewards, raw_data, card_type, reward_program, reward_type, name, image_url, signup_bonus, apr, credit_score_range, slug, is_cobranded_loyalty_card, requires_membership, membership_institution, is_store_restricted, store_brand_names')
          .eq('is_active', true)
          .eq('reward_type', refCard.reward_type)
          .neq('card_key', refCard.card_key)
          .limit(20);

        if (similarCards && similarCards.length > 0) {
          logger.info(`Found ${similarCards.length} similar cards`);

          const userCreditScoreForOdds = userProfile?.credit_score_range || undefined;
          const transformedCards = similarCards.map((card, idx) => {
            return transformAPICard({
              cardKey: card.card_key,
              cardName: card.name,
              annualFee: card.annual_fee,
              issuer: card.issuer,
              isFxFee: card.foreign_fee === 'None' ? 0 : 1,
              creditRange: card.credit_score_range,
            }, idx, undefined, card, userCreditScoreForOdds);
          });

          logger.searchFlow('END', '✅ SEARCH COMPLETED (CARDS LIKE)', { cards: transformedCards.length });
          return NextResponse.json({ cards: transformedCards });
        }
      }
    }

    // Check for comparison queries (e.g., "amex platinum vs chase sapphire")
    const comparisonPattern = /\b(vs|versus|compared to|or)\b/i;
    if (comparisonPattern.test(query)) {
      logger.info('Comparison query detected, searching for multiple cards');

      // Split by comparison keywords and search for each part
      const parts = query.split(/\b(?:vs|versus|compared to|or)\b/i).map(p => p.trim());
      const allComparisonCards: any[] = [];

      for (const part of parts) {
        const cardMatch = part.match(/\b(amex|american express|chase|citi|capital one|discover|bank of america|wells fargo|us bank|barclays)\s+([\w\s]+)/i);
        if (cardMatch) {
          const issuerPart = cardMatch[1];
          const cardNamePart = cardMatch[2];

          const issuerMap: Record<string, string> = {
            'amex': 'American Express',
            'chase': 'Chase',
            'citi': 'Citi',
            'capital one': 'Capital One',
            'discover': 'Discover',
            'bank of america': 'Bank of America',
            'wells fargo': 'Wells Fargo',
            'us bank': 'U.S. Bank',
            'barclays': 'Barclays'
          };

          const fullIssuerName = issuerMap[issuerPart.toLowerCase()] || issuerPart;

          const { data: cards } = await supabase
            .from('cached_cards')
            .select('card_key, annual_fee, issuer, foreign_fee, description, rewards, raw_data, card_type, reward_program, reward_type, name, image_url, signup_bonus, apr, credit_score_range, slug, is_cobranded_loyalty_card, requires_membership, membership_institution, is_store_restricted, store_brand_names')
            .eq('is_active', true)
            .ilike('issuer', `%${fullIssuerName}%`)
            .ilike('name', `%${cardNamePart}%`);

          if (cards && cards.length > 0) {
            allComparisonCards.push(...cards);
          }
        }
      }

      if (allComparisonCards.length > 0) {
        logger.info(`Found ${allComparisonCards.length} cards for comparison`);

        const userCreditScoreForOdds = userProfile?.credit_score_range || undefined;
        const transformedCards = allComparisonCards.map((card, idx) => {
          return transformAPICard({
            cardKey: card.card_key,
            cardName: card.name,
            annualFee: card.annual_fee,
            issuer: card.issuer,
            isFxFee: card.foreign_fee === 'None' ? 0 : 1,
            creditRange: card.credit_score_range,
          }, idx, undefined, card, userCreditScoreForOdds);
        });

        logger.searchFlow('END', '✅ SEARCH COMPLETED (COMPARISON)', { cards: transformedCards.length });
        return NextResponse.json({ cards: transformedCards });
      }
    }

    // Check for specific card name searches (e.g., "amex platinum", "chase sapphire reserve")
    // These should bypass category matching and search directly in cache
    const specificCardPattern = /^(amex|american express|chase|citi|capital one|discover|bank of america|wells fargo|us bank|barclays)\s+([\w\s]+)$/i;
    const specificMatch = query.trim().match(specificCardPattern);
    if (specificMatch) {
      const issuerPart = specificMatch[1];
      const cardNamePart = specificMatch[2];

      logger.info('Specific card name search detected', { issuer: issuerPart, cardName: cardNamePart });

      // Map common issuer abbreviations to full names
      const issuerMap: Record<string, string> = {
        'amex': 'American Express',
        'chase': 'Chase',
        'citi': 'Citi',
        'capital one': 'Capital One',
        'discover': 'Discover',
        'bank of america': 'Bank of America',
        'wells fargo': 'Wells Fargo',
        'us bank': 'U.S. Bank',
        'barclays': 'Barclays'
      };

      const fullIssuerName = issuerMap[issuerPart.toLowerCase()] || issuerPart;

      const { data: specificCards, error: specificError } = await supabase
        .from('cached_cards')
        .select('card_key, annual_fee, issuer, foreign_fee, description, rewards, raw_data, card_type, reward_program, reward_type, name, image_url, signup_bonus, apr, credit_score_range, slug, is_cobranded_loyalty_card, requires_membership, membership_institution, is_store_restricted, store_brand_names')
        .eq('is_active', true)
        .ilike('issuer', `%${fullIssuerName}%`)
        .ilike('name', `%${cardNamePart}%`);

      if (!specificError && specificCards && specificCards.length > 0) {
        logger.info(`Found ${specificCards.length} cards matching specific name: ${query}`);

        // Transform and return directly
        const userCreditScoreForOdds = userProfile?.credit_score_range || undefined;
        const transformedCards = specificCards.map((card, idx) => {
          const rawDataObj = Array.isArray(card.raw_data) && card.raw_data.length > 0
            ? card.raw_data[0]
            : card.raw_data || {};

          return transformAPICard({
            cardKey: card.card_key,
            cardName: card.name,
            annualFee: card.annual_fee,
            issuer: card.issuer,
            isFxFee: card.foreign_fee === 'None' ? 0 : 1,
            creditRange: card.credit_score_range,
          }, idx, undefined, card, userCreditScoreForOdds);
        });

        logger.searchFlow('END', '========================================', { cards: transformedCards.length });
        logger.searchFlow('END', '✅ SEARCH COMPLETED (SPECIFIC CARD NAME)', { cards: transformedCards.length });
        logger.searchFlow('END', '========================================', { cards: transformedCards.length });

        return NextResponse.json({ cards: transformedCards });
      }
    }

    let redemptionType: 'cashback' | 'points' | null = null;
    if (personaParam) {
      if (personaParam.toLowerCase() === 'cashback') redemptionType = 'cashback';
      else if (personaParam.toLowerCase() === 'points' || personaParam.toLowerCase() === 'miles') redemptionType = 'points';
    } else if (intent.filters.cardType) {
      if (intent.filters.cardType === 'cashback') redemptionType = 'cashback';
      else if (intent.filters.cardType === 'points' || intent.filters.cardType === 'miles') redemptionType = 'points';
    }

    if (intent.matchType === 'fuzzy' && intent.similarityScore) {
      logger.info(`Fuzzy match: "${query}" -> "${intent.categoryName}" (${(intent.similarityScore * 100).toFixed(0)}% similarity)`);
    }

    let apiData: any[] = [];

    // For targeted brand searches, fetch ALL cards instead of limiting by category
    if (intent.isTargetedBrandSearch) {
      logger.searchFlow('FETCH', 'Fetching all cards for targeted brand search', { brand: intent.targetedBrand });

      const { data: allCards, error } = await supabase
        .from('cached_cards')
        .select('card_key, annual_fee, issuer, foreign_fee, description, rewards, raw_data, card_type, reward_program, reward_type, name, image_url, signup_bonus, apr, credit_score_range, slug, is_cobranded_loyalty_card, requires_membership, membership_institution, is_store_restricted, store_brand_names')
        .eq('is_active', true)
        .ilike('name', `%${intent.targetedBrand}%`);

      if (error || !allCards) {
        logger.error('Failed to fetch cards for targeted brand', error);
        return NextResponse.json({ cards: [] });
      }

      // Convert cache format to API format
      apiData = allCards.map(card => {
        const rawDataObj = Array.isArray(card.raw_data) && card.raw_data.length > 0
          ? card.raw_data[0]
          : card.raw_data || {};

        const baseSpendAmount = rawDataObj.baseSpendAmount || 1;

        return {
          cardKey: card.card_key,
          cardName: card.name,
          annualFee: card.annual_fee,
          issuer: card.issuer,
          isFxFee: card.foreign_fee === 'None' ? 0 : 1,
          creditRange: card.credit_score_range,
          earnMultiplier: baseSpendAmount,
          baseSpendAmount: baseSpendAmount,
          cardType: card.card_type
        };
      });

      logger.info(`Fetched ${apiData.length} cards matching brand: ${intent.targetedBrand}`);
    } else if (intent.categoryId) {
      logger.searchFlow('FETCH', 'Fetching cards by category', { categoryId: intent.categoryId });

      const apiResponse = await getCardsBySpendCategory(intent.categoryId);

      if (!apiResponse.success || !apiResponse.data || !Array.isArray(apiResponse.data)) {
        logger.error('API category endpoint failed');
        return NextResponse.json({ cards: [] });
      }

      apiData = apiResponse.data;
      logger.info(`Fetched ${apiData.length} cards from API`);

      if (apiData.length === 0 && intent.categoryName === 'All') {
        logger.info('All category returned 0 cards, falling back to cache');
        const { data: allCards, error } = await supabase
          .from('cached_cards')
          .select('card_key, annual_fee, issuer, foreign_fee, description, rewards, raw_data, card_type, reward_program, reward_type, name, image_url, signup_bonus, apr, credit_score_range, slug, is_cobranded_loyalty_card, requires_membership, membership_institution, is_store_restricted, store_brand_names')
          .eq('is_active', true);

        if (error || !allCards) {
          logger.error('Failed to fetch cards from cache', error);
          return NextResponse.json({ cards: [] });
        }

        // Convert cache format to API format
        apiData = allCards.map(card => {
          // Extract earn rates from raw_data
          const rawDataObj = Array.isArray(card.raw_data) && card.raw_data.length > 0
            ? card.raw_data[0]
            : card.raw_data || {};

          const baseSpendAmount = rawDataObj.baseSpendAmount || 1;

          return {
            cardKey: card.card_key,
            cardName: card.name,
            cardIssuer: card.issuer,
            annualFee: parseFloat(card.annual_fee?.replace(/[^0-9.-]/g, '') || '0'),
            fxFee: card.foreign_fee === 'None' ? 0 : parseFloat(card.foreign_fee?.replace(/[^0-9.-]/g, '') || '0'),
            isFxFee: card.foreign_fee === 'None' ? 0 : 1,
            creditRange: card.credit_score_range,
            earnMultiplier: baseSpendAmount,
            baseSpendAmount: baseSpendAmount,
            cardType: card.card_type
          };
        });

        logger.info(`Got ${apiData.length} cards from cache (All category fallback)`);
      }
    } else {
      logger.searchFlow('FETCH', 'Fetching all cards from cache');
      const { data: allCards, error } = await supabase
        .from('cached_cards')
        .select('card_key, annual_fee, issuer, foreign_fee, description, rewards, raw_data, card_type, reward_program, reward_type, name, image_url, signup_bonus, apr, credit_score_range, slug, is_cobranded_loyalty_card, requires_membership, membership_institution, is_store_restricted, store_brand_names')
        .eq('is_active', true);

      if (error || !allCards) {
        logger.error('Failed to fetch cards from cache', error);
        return NextResponse.json({ cards: [] });
      }

      // Convert cache format to API format
      apiData = allCards.map(card => {
        // Extract earn rates from raw_data
        const rawDataObj = Array.isArray(card.raw_data) && card.raw_data.length > 0
          ? card.raw_data[0]
          : card.raw_data || {};

        const baseSpendAmount = rawDataObj.baseSpendAmount || 1;

        return {
          cardKey: card.card_key,
          cardName: card.name,
          cardIssuer: card.issuer,
          annualFee: parseFloat(card.annual_fee?.replace(/[^0-9.-]/g, '') || '0'),
          fxFee: card.foreign_fee === 'None' ? 0 : parseFloat(card.foreign_fee?.replace(/[^0-9.-]/g, '') || '0'),
          isFxFee: card.foreign_fee === 'None' ? 0 : 1,
          creditRange: card.credit_score_range,
          earnMultiplier: baseSpendAmount,
          baseSpendAmount: baseSpendAmount,
          cardType: card.card_type
        };
      });

      logger.info(`Got ${apiData.length} cards from cache`);
    }

    // Deduplicate apiData by cardKey (API can return same card multiple times)
    const seenKeys = new Set<string>();
    const beforeDedup = apiData.length;
    apiData = apiData.filter((card: any) => {
      if (seenKeys.has(card.cardKey)) {
        return false;
      }
      seenKeys.add(card.cardKey);
      return true;
    });
    if (beforeDedup !== apiData.length) {
      logger.info(`Deduplicated ${beforeDedup - apiData.length} duplicate cards`);
    }

    logger.searchFlow('CACHE', 'Loading cached card data');
    const cardKeys = apiData.map((c: any) => c.cardKey).filter(Boolean);

    // Batch queries to avoid URL length limits (max 200 keys per batch)
    const batchSize = 200;
    const allCachedCards: any[] = [];

    for (let i = 0; i < cardKeys.length; i += batchSize) {
      const batch = cardKeys.slice(i, i + batchSize);
      const { data, error } = await supabase
        .from('cached_cards')
        .select('card_key, annual_fee, issuer, foreign_fee, description, rewards, raw_data, card_type, reward_program, reward_type, slug, is_cobranded_loyalty_card, requires_membership, membership_institution, is_store_restricted, store_brand_names')
        .in('card_key', batch)
        .eq('is_active', true);

      if (error) {
        logger.error(`Cache error for batch ${i / batchSize + 1}`, error);
        continue;
      }

      if (data) {
        allCachedCards.push(...data);
      }
    }

    logger.debug(`Cache query returned ${allCachedCards.length} cards`);

    if (annualFeeRanges.some(range => range === '$600+' || range === '$300–$599')) {
      logger.debug('Supplementing with premium travel cards from cache');

      const { data: premiumCards, error: premiumError} = await supabase
        .from('cached_cards')
        .select('card_key, name, annual_fee, issuer, foreign_fee, description, rewards, raw_data, card_type, reward_program, reward_type, is_cobranded_loyalty_card, requires_membership, membership_institution, is_store_restricted, store_brand_names')
        .eq('is_active', true);

      if (premiumError) {
        logger.error('Error fetching premium cards', premiumError);
      } else if (premiumCards && premiumCards.length > 0) {
        // Filter to only cards matching the fee range
        const filtered = premiumCards.filter(card => {
          const fee = parseAnnualFee(card.annual_fee);
          return annualFeeRanges.some(range => matchesAnnualFeeRange(fee, range));
        });

        // Add premium cards to cache if not already present
        for (const premCard of filtered) {
          if (!allCachedCards.find(c => c.card_key === premCard.card_key)) {
            allCachedCards.push(premCard);

            // Also add a placeholder to apiData so it gets processed
            apiData.push({
              cardKey: premCard.card_key,
              cardName: premCard.name,
              earnMultiplier: 1, // Will be fetched from detail API
              baseSpendAmount: 1
            });
          }
        }
      }
    }

    const cacheMap = new Map(allCachedCards.map(c => [c.card_key, c]));
    logger.searchFlow('FILTER', 'Applying filters', { totalCards: apiData.length, cachedCards: cacheMap.size });

    // Track filter rejections for debugging
    const rejectionReasons: Record<string, number> = {};
    const trackRejection = (reason: string) => {
      rejectionReasons[reason] = (rejectionReasons[reason] || 0) + 1;
    };

    let filteredCards = apiData.filter((card: any) => {
      // Must be in cache
      const cached = cacheMap.get(card.cardKey);
      if (!cached) {
        trackRejection('not_in_cache');
        return false;
      }

      // Filter by business vs personal cards
      // Default: exclude business cards unless explicitly requested
      const cardType = cached.card_type || 'personal';
      if (intent.filters.businessCard === true) {
        if (cardType !== 'business') {
          trackRejection('not_business_card');
          return false;
        }
      } else {
        // Exclude business cards by default
        if (cardType === 'business') {
          trackRejection('business_card_excluded');
          return false;
        }
      }

      // Apply annual fee filter from dropdown OR from query intent OR from quiz profile
      // EXCEPT when user is searching for highest signup bonus (should show all fees)
      const hasDropdownFilter = annualFeeRanges.length > 0;
      const hasIntentFilter = intent.filters.annualFee !== undefined;
      const hasQuizFeePreference = quizMode && userProfile && userProfile.max_annual_fee !== undefined && userProfile.max_annual_fee !== null;
      const skipFeeFilterForSignupBonus = intent.prioritizeSignupBonus;

      if (!skipFeeFilterForSignupBonus && (hasDropdownFilter || hasIntentFilter || hasQuizFeePreference)) {
        const feeStr = cached.annual_fee || '$0';
        const fee = parseAnnualFee(feeStr);

        if (hasQuizFeePreference && userProfile) {
          const maxFee = userProfile.max_annual_fee!;
          if (maxFee === 0) {
            if (fee !== 0) {
              return false;
            }
          }
          else if (fee > maxFee) {
            return false;
          }
        }
        else if (hasIntentFilter) {
          const annualFeeFilter = intent.filters.annualFee;

          // Handle exact 0
          if (annualFeeFilter === 0) {
            if (fee !== 0) {
              trackRejection('annual_fee_not_zero');
              return false;
            }
          }
          // Handle range object { max: X } or { min: X, max: Y }
          else if (typeof annualFeeFilter === 'object') {
            if (annualFeeFilter.max !== undefined && fee > annualFeeFilter.max) {
              trackRejection(`annual_fee_above_max_${annualFeeFilter.max}`);
              return false;
            }
            if (annualFeeFilter.min !== undefined && fee < annualFeeFilter.min) {
              trackRejection(`annual_fee_below_min_${annualFeeFilter.min}`);
              return false;
            }
          }
        }
        // Otherwise, use dropdown ranges if specified
        else if (hasDropdownFilter) {
          const matchesAnyRange = annualFeeRanges.some(range => matchesAnnualFeeRange(fee, range));
          if (!matchesAnyRange) {
            trackRejection('annual_fee_not_in_dropdown_range');
            return false;
          }
        }
      }

      // Apply foreign fee filter if specified
      if (intent.filters.noForeignFee) {
        const foreignFee = (cached.foreign_fee || 'None').toString().toLowerCase().trim();
        if (foreignFee !== 'none' && foreignFee !== '') {
          const numericMatch = foreignFee.match(/(\d+\.?\d*)/);
          if (numericMatch) {
            const value = parseFloat(numericMatch[1]);
            if (value !== 0) {
              return false;
            }
          } else {
            return false;
          }
        }
      }

      // Filter by reward type using baseSpendEarnCategory from raw_data
      // Skip this filter for targeted brand searches and airline/hotel loyalty queries
      // Check quiz preference OR dropdown selection
      const quizRedemptionPref = quizMode && userProfile ? userProfile.redemption_preference : null;
      const effectiveRedemptionType = quizRedemptionPref && quizRedemptionPref !== 'flexible' ? quizRedemptionPref : redemptionType;

      if (effectiveRedemptionType && cached.raw_data && !intent.isTargetedBrandSearch && !intent.allowCobrandedCards) {
        const rawArray = Array.isArray(cached.raw_data) ? cached.raw_data : [cached.raw_data];
        const baseEarnCategory = (rawArray[0]?.baseSpendEarnCategory || '').toLowerCase();

        if (effectiveRedemptionType === 'cashback') {
          // Cashback cards have baseSpendEarnCategory of "cash"
          const isCashbackCard = baseEarnCategory === 'cash';

          if (!isCashbackCard) {
            trackRejection('not_cashback_card');
            return false;
          }
        } else if (effectiveRedemptionType === 'points' || effectiveRedemptionType === 'miles') {
          const isPointsCard = baseEarnCategory.includes('point') ||
                              baseEarnCategory.includes('mile') ||
                              baseEarnCategory === 'airline';

          if (!isPointsCard) {
            trackRejection('not_points_card');
            return false;
          }
        }
      }

      if (intent.filters.issuer) {
        const cardIssuer = cached.issuer || '';
        if (cardIssuer !== intent.filters.issuer) {
          return false;
        }
      }

      return true;
    });

    logger.info(`After filters: ${filteredCards.length} cards remaining`);
    if (Object.keys(rejectionReasons).length > 0) {
      logger.info(`Filter rejections: ${JSON.stringify(rejectionReasons)}`);
    }

    if (!intent.isTargetedBrandSearch && !intent.allowCobrandedCards) {
      const beforeCobrandedFilter = filteredCards.length;
      filteredCards = filteredCards.filter((card: any) => {
        const cached = cacheMap.get(card.cardKey);
        if (cached?.is_cobranded_loyalty_card === true) {
          return false;
        }
        return true;
      });
      logger.info(`Filtered out ${beforeCobrandedFilter - filteredCards.length} co-branded cards`);
    } else {
      const reason = intent.isTargetedBrandSearch
        ? `targeted brand search: ${intent.targetedBrand}`
        : 'airline/hotel loyalty query';
      logger.info(`Allowing co-branded cards for ${reason}`);
    }

    if (filteredCards.length === 0) {
      logger.info('No cards matched search criteria');
      return NextResponse.json({ cards: [] });
    }

    if (!intent.isTargetedBrandSearch) {
      const beforeStoreFilter = filteredCards.length;
      filteredCards = filteredCards.filter((card: any) => {
        const cached = cacheMap.get(card.cardKey);
        if (cached?.is_store_restricted === true) {
          return false;
        }
        return true;
      });
      logger.debug(`Filtered out ${beforeStoreFilter - filteredCards.length} store-restricted cards`);
    }

    if (filteredCards.length === 0) {
      logger.info('No cards after store filter');
      return NextResponse.json({ cards: [] });
    }

    const searchQuery = query?.toLowerCase() || '';
    const membershipInstitutions = ['fidelity', 'usaa', 'navy federal', 'nfcu', 'penfed', 'pentagon federal', 'alliant', 'schwab'];
    const isInstitutionSearch = membershipInstitutions.some(inst => searchQuery.includes(inst));

    if (!isInstitutionSearch && !intent.isTargetedBrandSearch) {
      const beforeMembershipFilter = filteredCards.length;
      filteredCards = filteredCards.filter((card: any) => {
        const cached = cacheMap.get(card.cardKey);
        if (cached?.requires_membership === true) {
          return false;
        }
        return true;
      });
      logger.debug(`Filtered out ${beforeMembershipFilter - filteredCards.length} membership-required cards`);
    }

    if (filteredCards.length === 0) {
      logger.info('No cards after membership filter');
      return NextResponse.json({ cards: [] });
    }

    logger.searchFlow('SORT', 'Sorting cards by value');
    const conversionRates = await getConversionRates();

    // Calculate normalized value for each card
    const cardsWithNormalizedValue = filteredCards.map((card: any) => {
      const cached = cacheMap.get(card.cardKey);
      const earnMultiplier = card.earnMultiplier || card.baseSpendAmount || 1;

      // Determine if it's a cashback card using reward_type from cache
      const isCashback = cached?.reward_type === 'cashback';

      let normalizedValue = earnMultiplier;

      if (!isCashback && cached?.reward_program) {
        const conversionRate = conversionRates.get(cached.reward_program);
        if (conversionRate) {
          normalizedValue = earnMultiplier * conversionRate.default_cents_per_point;
        }
      }

      // Extract signup bonus value for sorting
      const signupBonusAmount = cached?.signup_bonus || '';
      let signupBonusValue = 0;
      if (signupBonusAmount) {
        // Try to extract cash value first (e.g., "$500", "$750 statement credit")
        const cashMatch = signupBonusAmount.match(/\$(\d+(?:,\d{3})*)/);
        if (cashMatch) {
          signupBonusValue = parseInt(cashMatch[1].replace(/,/g, ''), 10);
        } else {
          // Try to extract points/miles with "k" notation (e.g., "85k Miles", "60k points")
          const kMatch = signupBonusAmount.match(/(\d+(?:\.\d+)?)k\s*(?:points?|miles?|avios|rewards?)/i);
          if (kMatch) {
            const pointsAmount = parseFloat(kMatch[1]) * 1000;
            // Convert to cash value at 1cpp baseline
            signupBonusValue = pointsAmount / 100;
          } else {
            // Try to extract regular points/miles (e.g., "60,000 points", "75,000 miles")
            const pointsMatch = signupBonusAmount.match(/(\d+(?:,\d{3})*)\s*(?:points?|miles?|avios|rewards?)/i);
            if (pointsMatch) {
              const pointsAmount = parseInt(pointsMatch[1].replace(/,/g, ''), 10);
              signupBonusValue = pointsAmount / 100;
            }
          }
        }

        // Enhanced conversion for known transfer programs (more valuable than 1cpp)
        if (signupBonusValue > 0 && cached?.reward_program) {
          const conversionRate = conversionRates.get(cached.reward_program);
          if (conversionRate && conversionRate.default_cents_per_point > 1) {
            // Re-extract the points amount and apply better conversion
            const kMatch = signupBonusAmount.match(/(\d+(?:\.\d+)?)k\s*(?:points?|miles?|avios|rewards?)/i);
            const pointsMatch = signupBonusAmount.match(/(\d+(?:,\d{3})*)\s*(?:points?|miles?|avios|rewards?)/i);

            let pointsAmount = 0;
            if (kMatch) {
              pointsAmount = parseFloat(kMatch[1]) * 1000;
            } else if (pointsMatch) {
              pointsAmount = parseInt(pointsMatch[1].replace(/,/g, ''), 10);
            }

            if (pointsAmount > 0) {
              signupBonusValue = pointsAmount * conversionRate.default_cents_per_point / 100;
            }
          }
        }
      }

      // Extract annual fee and foreign fee for tiebreakers
      const annualFee = cached?.annual_fee || 0;
      const foreignFee = cached?.foreign_fee || 0;

      return {
        ...card,
        normalizedValue,
        signupBonusValue,
        annualFee,
        foreignFee
      };
    });

    if (quizMode && userProfile) {
      logger.debug('Using personalized scoring based on quiz profile');

      cardsWithNormalizedValue.sort((a: any, b: any) => {
        let scoreA = a.normalizedValue;
        let scoreB = b.normalizedValue;

        if (userProfile.priority_low_fees) {
          const feeA = parseAnnualFee(a.annualFee);
          const feeB = parseAnnualFee(b.annualFee);
          scoreA -= feeA * 0.05;
          scoreB -= feeB * 0.05;
        }

        if (userProfile.priority_signup_bonus) {
          scoreA += (a.signupBonusValue / 100) * 0.3;
          scoreB += (b.signupBonusValue / 100) * 0.3;
        }
        if (Math.abs(scoreB - scoreA) > 0.1) {
          return scoreB - scoreA;
        }

        // Tiebreaker 1: signup bonus (higher is better)
        if (b.signupBonusValue !== a.signupBonusValue) {
          return b.signupBonusValue - a.signupBonusValue;
        }

        // Tiebreaker 2: annual fee (lower is better)
        if (a.annualFee !== b.annualFee) {
          return parseAnnualFee(a.annualFee) - parseAnnualFee(b.annualFee);
        }

        return 0;
      });
    } else {
      // Standard sorting without quiz profile
      cardsWithNormalizedValue.sort((a: any, b: any) => {
        // If query prioritizes signup bonus, sort by that first
        if (intent.prioritizeSignupBonus) {
          if (b.signupBonusValue !== a.signupBonusValue) {
            return b.signupBonusValue - a.signupBonusValue;
          }
          // Then by normalized value
          if (b.normalizedValue !== a.normalizedValue) {
            return b.normalizedValue - a.normalizedValue;
          }
        } else {
          // Primary: normalized value
          if (b.normalizedValue !== a.normalizedValue) {
            return b.normalizedValue - a.normalizedValue;
          }

          // Tiebreaker 1: signup bonus (higher is better)
          if (b.signupBonusValue !== a.signupBonusValue) {
            return b.signupBonusValue - a.signupBonusValue;
          }
        }

        // Tiebreaker 2: annual fee (lower is better)
        if (a.annualFee !== b.annualFee) {
          return parseAnnualFee(a.annualFee) - parseAnnualFee(b.annualFee);
        }

        // Tiebreaker 3: foreign fee (lower is better)
        return a.foreignFee - b.foreignFee;
      });
    }

    if (intent.prioritizeSignupBonus) {
      console.log('✅ Top 10 by signup bonus value:', cardsWithNormalizedValue.slice(0, 10).map((c: any) =>
        `${c.cardName || c.cardKey} ($${c.signupBonusValue.toFixed(0)} SUB value)`
      ));
    } else {
      console.log('✅ Top 10 by normalized value:', cardsWithNormalizedValue.slice(0, 10).map((c: any) =>
        `${c.cardName || c.cardKey} (${c.normalizedValue.toFixed(2)}% effective)`
      ));
    }

    const top20 = cardsWithNormalizedValue.slice(0, 20);
    logger.searchFlow('DETAILS', `Fetching details for top ${top20.length} cards`);

    if (top20.length === 0) {
      logger.info('No cards remaining after sorting');
      return NextResponse.json({ cards: [] });
    }

    const detailedCards: any[] = [];
    for (let i = 0; i < top20.length; i++) {
      const card = top20[i];
      logger.debug(`Fetching card ${i + 1}/${top20.length}: ${card.cardName}`);

      try {
        const detailResponse = await getCardDetails(card.cardKey);

        if (detailResponse.success && detailResponse.data) {
          const cardData = detailResponse.data;

          if (cardData.cardKey !== card.cardKey) {
            logger.warn(`API returned wrong card: expected ${card.cardKey}, got ${cardData.cardKey}`);
          }

          // Redemption type filtering already done at cache level (lines 345-370)
          // No need to filter again here since we already filtered before selecting top 20

          await new Promise(resolve => setTimeout(resolve, 200));

          const imageResponse = await getCardImage(card.cardKey);

          if (imageResponse.success && imageResponse.data?.cardImageUrl) {
            cardData.cardImageUrl = imageResponse.data.cardImageUrl;
          }

          detailedCards.push(cardData);

          if (detailedCards.length >= 3) {
            logger.debug('Found 3 matching cards, stopping early');
            break;
          }
        } else {
          logger.debug(`Detail fetch failed for ${card.cardName}`);
        }
      } catch (error) {
        logger.error(`Exception fetching ${card.cardName}`, error);
      }

      if (i < top20.length - 1 && detailedCards.length < 3) {
        await new Promise(resolve => setTimeout(resolve, 300));
      }
    }
    logger.info(`Retrieved details for ${detailedCards.length} cards`);

    const topCards = detailedCards.map((card, idx) => {
      const cachedData = cacheMap.get(card.cardKey);
      const creditScoreForOdds = userProfile?.credit_score_range || undefined;
      return transformAPICard(card, idx, intent.categoryId || undefined, cachedData, creditScoreForOdds);
    });

    const duration = Date.now() - startTime;
    logger.searchFlow('END', '========================================', { cards: topCards.length });
    logger.searchFlow('END', `✅ SEARCH COMPLETED in ${duration}ms`, { cards: topCards.length });
    logger.searchFlow('END', '========================================', { cards: topCards.length });

    return NextResponse.json(
      { cards: topCards },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
          'Pragma': 'no-cache',
          'Expires': '0',
          'X-Search-Duration-Ms': duration.toString()
        }
      }
    );
  } catch (error) {
    const duration = Date.now() - startTime;
    logger.error(`Search failed after ${duration}ms`, error);
    return NextResponse.json({ cards: [] });
  }
}
