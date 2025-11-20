import { NextResponse } from 'next/server';
import { searchCardsByName } from '@/lib/rapidapi-client';
import { supabase } from '@/lib/supabase-client';
import { logger } from '@/lib/logger';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q') || '';

    if (!query || query.trim().length < 2) {
      return NextResponse.json({ cards: [] });
    }

    logger.info('Card search initiated', { query });

    const { data: cachedCards, error: cacheError } = await supabase
      .from('cached_cards')
      .select('id, card_key, name, slug, issuer, annual_fee, image_url, signup_bonus, rewards, credit_score_range')
      .eq('is_active', true)
      .or(`name.ilike.%${query}%,issuer.ilike.%${query}%`)
      .limit(20);

    if (cacheError) {
      logger.error('Cache search error', cacheError);
    }

    if (cachedCards && cachedCards.length > 0) {
      logger.info(`Found ${cachedCards.length} cards in cache`);

      const results = cachedCards.map(card => ({
        id: card.id,
        cardKey: card.card_key,
        name: card.name,
        slug: card.slug,
        issuer: card.issuer,
        annualFee: card.annual_fee,
        imageUrl: card.image_url,
        signupBonus: card.signup_bonus,
        rewards: card.rewards,
        creditScoreRange: card.credit_score_range,
        fromCache: true
      }));

      return NextResponse.json({
        cards: results,
        source: 'cache'
      });
    }

    logger.info('No cache results, searching API');
    const apiResponse = await searchCardsByName(query);

    if (!apiResponse.success || !apiResponse.data) {
      logger.error('API search failed', { error: apiResponse.error });
      return NextResponse.json({
        cards: [],
        error: apiResponse.error
      });
    }

    const apiCards = Array.isArray(apiResponse.data) ? apiResponse.data : [apiResponse.data];

    logger.info(`Found ${apiCards.length} cards from API`);

    const results = apiCards.slice(0, 20).map((card: any) => ({
      cardKey: card.cardKey || card.card_key,
      name: card.cardName || card.name,
      slug: (card.cardKey || card.card_key || '').toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      issuer: card.cardIssuer || card.issuer || '',
      annualFee: typeof card.annualFee === 'number'
        ? (card.annualFee === 0 ? '$0' : `$${card.annualFee}`)
        : (card.annualFee || '$0'),
      imageUrl: card.cardImageUrl || card.image_url || '',
      signupBonus: card.signupBonus || card.signup_bonus || '',
      rewards: card.rewards || '',
      creditScoreRange: card.creditRange || card.credit_score_range || '600-850',
      fromCache: false
    }));

    return NextResponse.json({
      cards: results,
      source: 'api',
      creditsUsed: 2
    });

  } catch (error) {
    logger.error('Search exception', error);
    return NextResponse.json({
      cards: [],
      error: 'Search failed'
    }, { status: 500 });
  }
}
