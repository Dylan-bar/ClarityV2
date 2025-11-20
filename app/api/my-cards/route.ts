import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase-client';
import { getCardDetails, getCardImage } from '@/lib/rapidapi-client';
import { logger } from '@/lib/logger';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const sessionId = searchParams.get('sessionId');

    if (!userId && !sessionId) {
      return NextResponse.json({ error: 'User ID or Session ID required' }, { status: 400 });
    }

    logger.info('Fetching user cards', { userId, sessionId });

    let query = supabase
      .from('user_cards')
      .select('*')
      .order('added_at', { ascending: false });

    if (userId) {
      query = query.eq('user_id', userId);
    } else if (sessionId) {
      query = query.eq('session_id', sessionId);
    }

    const { data: userCards, error } = await query;

    if (error) {
      logger.error('Error fetching user cards', error);
      return NextResponse.json({ error: 'Failed to fetch cards' }, { status: 500 });
    }

    if (!userCards || userCards.length === 0) {
      return NextResponse.json({ cards: [] });
    }

    logger.info(`Found ${userCards.length} user cards`);

    const cardKeys = userCards.map(uc => uc.card_key);
    const { data: cachedCards, error: cacheError } = await supabase
      .from('cached_cards')
      .select('*')
      .in('card_key', cardKeys);

    if (cacheError) {
      logger.error('Error fetching cached card data', cacheError);
    }

    const cacheMap = new Map((cachedCards || []).map(c => [c.card_key, c]));

    const enrichedCards = userCards.map(userCard => {
      const cached = cacheMap.get(userCard.card_key);

      if (!cached) {
        return {
          ...userCard,
          name: 'Unknown Card',
          issuer: '',
          annual_fee: '$0',
          image_url: '/placeholder.svg',
          signup_bonus: '',
          rewards: '',
          credit_score_range: '600-850'
        };
      }

      const rawDataObj = Array.isArray(cached.raw_data) && cached.raw_data.length > 0
        ? cached.raw_data[0]
        : cached.raw_data || {};

      return {
        ...userCard,
        name: cached.name,
        issuer: cached.issuer,
        annual_fee: cached.annual_fee,
        image_url: cached.image_url || '/placeholder.svg',
        signup_bonus: cached.signup_bonus,
        rewards: cached.rewards,
        credit_score_range: cached.credit_score_range,
        description: cached.description,
        apr: cached.apr,
        foreign_fee: cached.foreign_fee,
        baseSpendAmount: rawDataObj.baseSpendAmount || 1,
        baseSpendEarnCurrency: rawDataObj.baseSpendEarnCurrency || 'cashback'
      };
    });

    return NextResponse.json({ cards: enrichedCards });

  } catch (error) {
    logger.error('Exception fetching user cards', error);
    return NextResponse.json({ error: 'Failed to fetch cards' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { userId, sessionId, cardKey, cardSlug, category } = body;

    if (!userId && !sessionId) {
      return NextResponse.json({ error: 'User ID or Session ID required' }, { status: 400 });
    }

    if (!cardKey || !cardSlug) {
      return NextResponse.json({ error: 'Card key and slug required' }, { status: 400 });
    }

    logger.info('Adding card to user collection', { userId, sessionId, cardKey });

    let cachedCard = await supabase
      .from('cached_cards')
      .select('*')
      .eq('card_key', cardKey)
      .maybeSingle();

    if (!cachedCard.data) {
      logger.info('Card not in cache, fetching from API');

      const detailResponse = await getCardDetails(cardKey);
      if (!detailResponse.success || !detailResponse.data) {
        return NextResponse.json({ error: 'Card not found' }, { status: 404 });
      }

      const cardData = detailResponse.data;

      await new Promise(resolve => setTimeout(resolve, 200));

      const imageResponse = await getCardImage(cardKey);
      if (imageResponse.success && imageResponse.data?.cardImageUrl) {
        cardData.cardImageUrl = imageResponse.data.cardImageUrl;
      }

      const earnCurrency = cardData.baseSpendEarnCurrency || 'cashback';
      const isCashBack = earnCurrency.toLowerCase() === 'cashback';
      const rewardSymbol = isCashBack ? '%' : 'x';
      const baseSpendAmount = cardData.baseSpendAmount || 1;

      let signupBonus = 'No bonus';
      if (cardData.isSignupBonus && cardData.signupBonusAmount) {
        const amount = parseInt(cardData.signupBonusAmount);
        const bonusType = cardData.signupBonusType || 'Cash';
        const bonusItem = cardData.signUpBonusItem || cardData.signupBonusItem || '';

        let formattedAmount = amount.toString();
        if (amount >= 1000) {
          formattedAmount = (amount / 1000) + 'k';
        }

        const isCash = bonusType.toLowerCase().includes('cash') || bonusItem.toLowerCase() === 'cash';
        const dollarSign = isCash ? '$' : '';
        let itemText = '';
        if (bonusItem && bonusItem.toLowerCase() !== 'cash') {
          itemText = ' ' + bonusItem.charAt(0).toUpperCase() + bonusItem.slice(1).toLowerCase();
        }

        signupBonus = `${dollarSign}${formattedAmount} ${bonusType}${itemText}`;
      }

      const { error: insertError } = await supabase
        .from('cached_cards')
        .insert({
          card_key: cardKey,
          name: cardData.cardName || 'Unknown Card',
          slug: cardSlug,
          issuer: cardData.cardIssuer || '',
          image_url: cardData.cardImageUrl || '/placeholder.svg',
          annual_fee: typeof cardData.annualFee === 'number'
            ? (cardData.annualFee === 0 ? '$0' : `$${cardData.annualFee}`)
            : (cardData.annualFee || '$0'),
          signup_bonus: signupBonus,
          rewards: `${baseSpendAmount}${rewardSymbol} back`,
          apr: cardData.apr || 'Variable',
          foreign_fee: cardData.fxFee
            ? (cardData.isFxFee ? `${cardData.fxFee}%` : 'None')
            : 'None',
          credit_score_range: cardData.creditRange || '600-850',
          description: cardData.cardDescription || '',
          raw_data: cardData,
          is_active: true
        });

      if (insertError) {
        logger.error('Error caching card', insertError);
      } else {
        logger.info('Card cached successfully');
      }
    }

    const insertData: any = {
      card_key: cardKey,
      card_slug: cardSlug,
      category: category || 'other'
    };

    if (userId) {
      insertData.user_id = userId;
    } else {
      insertData.session_id = sessionId;
    }

    const { data: userCard, error: insertError } = await supabase
      .from('user_cards')
      .insert(insertData)
      .select()
      .single();

    if (insertError) {
      if (insertError.code === '23505') {
        return NextResponse.json({ error: 'Card already in your collection' }, { status: 409 });
      }
      logger.error('Error adding card to user collection', insertError);
      return NextResponse.json({ error: 'Failed to add card' }, { status: 500 });
    }

    logger.info('Card added to user collection successfully');

    return NextResponse.json({
      success: true,
      card: userCard
    });

  } catch (error) {
    logger.error('Exception adding card', error);
    return NextResponse.json({ error: 'Failed to add card' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const cardId = searchParams.get('cardId');
    const userId = searchParams.get('userId');
    const sessionId = searchParams.get('sessionId');

    if (!cardId) {
      return NextResponse.json({ error: 'Card ID required' }, { status: 400 });
    }

    if (!userId && !sessionId) {
      return NextResponse.json({ error: 'User ID or Session ID required' }, { status: 400 });
    }

    logger.info('Removing card from user collection', { cardId, userId, sessionId });

    let query = supabase
      .from('user_cards')
      .delete()
      .eq('id', cardId);

    if (userId) {
      query = query.eq('user_id', userId);
    } else if (sessionId) {
      query = query.eq('session_id', sessionId);
    }

    const { error } = await query;

    if (error) {
      logger.error('Error removing card', error);
      return NextResponse.json({ error: 'Failed to remove card' }, { status: 500 });
    }

    logger.info('Card removed successfully');

    return NextResponse.json({ success: true });

  } catch (error) {
    logger.error('Exception removing card', error);
    return NextResponse.json({ error: 'Failed to remove card' }, { status: 500 });
  }
}
