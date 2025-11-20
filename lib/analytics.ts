import { supabase } from './supabase-client';

function getOrCreateSessionId(): string {
  if (typeof window === 'undefined') return '';

  let sessionId = localStorage.getItem('analytics_session_id');
  if (!sessionId) {
    sessionId = crypto.randomUUID();
    localStorage.setItem('analytics_session_id', sessionId);
  }
  return sessionId;
}

export async function trackWishlistSave(
  cardKey: string,
  cardSlug: string,
  userCreditScore: string,
  cardRequiredCreditScore: string,
  approvalOdds: string
): Promise<void> {
  try {
    const sessionId = getOrCreateSessionId();

    const { error } = await supabase
      .from('user_wishlist_saves')
      .insert({
        session_id: sessionId,
        card_key: cardKey,
        card_slug: cardSlug,
        user_reported_credit_score: userCreditScore,
        card_required_credit_score: cardRequiredCreditScore,
        calculated_approval_odds: approvalOdds
      });

    if (error) {
      console.error('Failed to track wishlist save:', error);
    }
  } catch (error) {
    console.error('Error tracking wishlist save:', error);
  }
}

export async function trackCardView(
  cardKey: string,
  cardSlug: string,
  userCreditScore: string,
  approvalOdds: string,
  actionType: 'view' | 'click' = 'view'
): Promise<void> {
  try {
    const sessionId = getOrCreateSessionId();

    const { error } = await supabase
      .from('card_view_analytics')
      .insert({
        session_id: sessionId,
        card_key: cardKey,
        card_slug: cardSlug,
        user_reported_credit_score: userCreditScore,
        calculated_approval_odds: approvalOdds,
        action_type: actionType
      });

    if (error) {
      console.error('Failed to track card view:', error);
    }
  } catch (error) {
    console.error('Error tracking card view:', error);
  }
}
