import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase-client';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { sessionId, cardKey, cardSlug, userCreditScore, cardCreditScoreRange, approvalOdds, notes } = body;

    if (!sessionId || !cardKey || !cardSlug) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('user_wishlists')
      .insert({
        user_id: sessionId,
        card_key: cardKey,
        card_slug: cardSlug,
        user_credit_score: userCreditScore,
        card_credit_score_range: cardCreditScoreRange,
        approval_odds: approvalOdds,
        notes: notes || null
      })
      .select()
      .single();

    if (error) {
      if (error.code === '23505') {
        return NextResponse.json({ error: 'Card already saved to wishlist' }, { status: 409 });
      }
      console.error('Error saving to wishlist:', error);
      return NextResponse.json({ error: 'Failed to save card to wishlist' }, { status: 500 });
    }

    return NextResponse.json({ success: true, wishlistItem: data }, { status: 201 });
  } catch (error) {
    console.error('Error in wishlist route:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get('sessionId');

    if (!sessionId) {
      return NextResponse.json({ error: 'Session ID required' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('user_wishlists')
      .select('*')
      .eq('user_id', sessionId)
      .order('saved_at', { ascending: false });

    if (error) {
      console.error('Error fetching wishlist:', error);
      return NextResponse.json({ error: 'Failed to fetch wishlist' }, { status: 500 });
    }

    return NextResponse.json({ wishlist: data || [] });
  } catch (error) {
    console.error('Error in wishlist route:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get('sessionId');
    const cardKey = searchParams.get('cardKey');

    if (!sessionId || !cardKey) {
      return NextResponse.json({ error: 'Missing required parameters' }, { status: 400 });
    }

    const { error } = await supabase
      .from('user_wishlists')
      .delete()
      .eq('user_id', sessionId)
      .eq('card_key', cardKey);

    if (error) {
      console.error('Error removing from wishlist:', error);
      return NextResponse.json({ error: 'Failed to remove from wishlist' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error in wishlist route:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
