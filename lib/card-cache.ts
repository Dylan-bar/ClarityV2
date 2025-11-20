import { supabase } from './supabase-client';
import { getCardDetails, getCardImage } from './rapidapi-client';
import { generateCardDescription } from './generate-description';
import type { CreditCard } from './api';

function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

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

function transformAPIDataToCard(apiData: any, cardKey: string): Partial<CreditCard> {
  const slug = generateSlug(apiData.cardName || apiData.name || cardKey);

  let rewardsText = apiData.rewardsStructure || apiData.rewards || '1% on all purchases';

  if (cardKey === 'citi-customcash') {
    rewardsText = '5% cash back on top eligible spend category up to $500 spent per billing cycle, then 1%';
  }

  return {
    name: apiData.cardName || apiData.name || 'Unknown Card',
    slug,
    image: apiData.cardImageUrl || apiData.image || '',
    annualFee: apiData.annualFee || '$0',
    sub: apiData.signupBonus || apiData.welcomeOffer || 'No bonus',
    cashBack: rewardsText,
    apr: apiData.apr || apiData.regularAPR || 'Variable',
    foreignFee: apiData.foreignTransactionFee || 'None',
    creditScoreRange: apiData.creditScoreRequired || '600-850',
    approvalOdds: '70%',
    description: apiData.description || apiData.cardDescription || '',
    keywords: apiData.keywords || [],
    persona: apiData.bestFor || [],
    rank: '#1',
    bgGradient: generateGradientFromString(apiData.cardName || apiData.name || cardKey),
  };
}

export async function getCachedCard(cardKey: string): Promise<CreditCard | null> {
  try {
    const { data, error } = await supabase
      .from('cached_cards')
      .select('*')
      .eq('card_key', cardKey)
      .maybeSingle();

    if (error) {
      console.error('Error fetching cached card:', error);
      return null;
    }

    if (!data) {
      return null;
    }

    const cacheAgeHours = (Date.now() - new Date(data.last_updated).getTime()) / (1000 * 60 * 60);
    if (cacheAgeHours > 720) {
      console.log(`Cache for ${cardKey} is stale (${cacheAgeHours.toFixed(1)} hours old)`);
    }

    return {
      id: data.id,
      name: data.name,
      slug: data.slug,
      image: data.image_url,
      annualFee: data.annual_fee,
      sub: data.signup_bonus,
      cashBack: data.rewards,
      apr: data.apr,
      foreignFee: data.foreign_fee,
      creditScoreRange: data.credit_score_range,
      approvalOdds: data.approval_odds,
      description: data.description,
      keywords: data.keywords || [],
      persona: data.persona || [],
      rank: '#1',
      bgGradient: 'from-slate-100 to-slate-200',
    };
  } catch (error) {
    console.error('Error in getCachedCard:', error);
    return null;
  }
}

export async function cacheCard(cardKey: string, forceRefresh: boolean = false): Promise<CreditCard | null> {
  try {
    if (!forceRefresh) {
      const cached = await getCachedCard(cardKey);
      if (cached) {
        return cached;
      }
    }

    console.log(`Fetching card details from API for: ${cardKey}`);
    const detailsResponse = await getCardDetails(cardKey);

    if (!detailsResponse.success || !detailsResponse.data) {
      console.error('Failed to fetch card details:', detailsResponse.error);
      return null;
    }

    const imageResponse = await getCardImage(cardKey);
    const imageUrl = imageResponse.success ? imageResponse.data?.imageUrl || '' : '';

    const transformedCard = transformAPIDataToCard(detailsResponse.data, cardKey);

    // Generate AI description from structured card data
    let generatedDescription = transformedCard.description || '';

    if (!generatedDescription || generatedDescription.trim() === '') {
      console.log(`📝 Generating AI description for: ${transformedCard.name}`);
      try {
        generatedDescription = await generateCardDescription(detailsResponse.data);
      } catch (error) {
        console.error('Failed to generate description, using empty string:', error);
        generatedDescription = '';
      }
    }

    const cacheData = {
      card_key: cardKey,
      issuer: detailsResponse.data.issuer || '',
      name: transformedCard.name!,
      slug: transformedCard.slug!,
      image_url: imageUrl || transformedCard.image!,
      annual_fee: transformedCard.annualFee!,
      signup_bonus: transformedCard.sub!,
      rewards: transformedCard.cashBack!,
      apr: transformedCard.apr!,
      foreign_fee: transformedCard.foreignFee!,
      credit_score_range: transformedCard.creditScoreRange!,
      approval_odds: transformedCard.approvalOdds!,
      description: generatedDescription,
      keywords: transformedCard.keywords!,
      persona: transformedCard.persona!,
      raw_data: detailsResponse.data,
      last_updated: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from('cached_cards')
      .upsert(cacheData, { onConflict: 'card_key' })
      .select()
      .single();

    if (error) {
      console.error('Error caching card:', error);
      return null;
    }

    return {
      id: data.id,
      name: data.name,
      slug: data.slug,
      image: data.image_url,
      annualFee: data.annual_fee,
      sub: data.signup_bonus,
      cashBack: data.rewards,
      apr: data.apr,
      foreignFee: data.foreign_fee,
      creditScoreRange: data.credit_score_range,
      approvalOdds: data.approval_odds,
      description: data.description,
      keywords: data.keywords || [],
      persona: data.persona || [],
      rank: '#1',
      bgGradient: 'from-slate-100 to-slate-200',
    };
  } catch (error) {
    console.error('Error in cacheCard:', error);
    return null;
  }
}

export async function searchCachedCards(query: string): Promise<CreditCard[]> {
  try {
    const { data, error } = await supabase
      .from('cached_cards')
      .select('*')
      .or(`name.ilike.%${query}%,description.ilike.%${query}%,rewards.ilike.%${query}%`)
      .limit(10);

    if (error) {
      console.error('Error searching cached cards:', error);
      return [];
    }

    return (data || []).map(card => ({
      id: card.id,
      name: card.name,
      slug: card.slug,
      image: card.image_url,
      annualFee: card.annual_fee,
      sub: card.signup_bonus,
      cashBack: card.rewards,
      apr: card.apr,
      foreignFee: card.foreign_fee,
      creditScoreRange: card.credit_score_range,
      approvalOdds: card.approval_odds,
      description: card.description,
      keywords: card.keywords || [],
      persona: card.persona || [],
      rank: '#1',
      bgGradient: 'from-slate-100 to-slate-200',
    }));
  } catch (error) {
    console.error('Error in searchCachedCards:', error);
    return [];
  }
}
