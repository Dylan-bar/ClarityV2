import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase-client';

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

export async function GET() {
  try {
    const { data, error } = await supabase
      .from('cached_cards')
      .select('*')
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) {
      console.error('Error fetching all cards:', error);
      return NextResponse.json(
        { error: 'Failed to fetch credit cards' },
        { status: 500 }
      );
    }

    const cards = (data || []).map(card => {
      const rawDataObj = Array.isArray(card.raw_data) && card.raw_data.length > 0 ? card.raw_data[0] : card.raw_data || {};
      const earnType = rawDataObj.baseSpendEarnType || 'Cash';
      const earnCurrency = rawDataObj.baseSpendEarnCurrency || 'cashback';
      const baseSpendAmount = rawDataObj.baseSpendAmount || 1;
      const isCashBack = card.card_key === 'citi-customcash' ? true : (earnCurrency.toLowerCase() === 'cashback');

      let rewardsText = card.rewards;
      if (earnCurrency.toLowerCase() !== 'cashback') {
        rewardsText = rewardsText.replace(/%/g, 'x');
      }

      return {
        id: card.id,
        name: card.name,
        slug: card.slug,
        image: card.image_url,
        annualFee: card.annual_fee,
        sub: card.signup_bonus,
        cashBack: rewardsText,
        earnType: card.card_key === 'citi-customcash' ? 'Cash' : earnType,
        isCashBack: isCashBack,
        earnCurrency: earnCurrency,
        baseSpendAmount: baseSpendAmount,
        apr: card.apr,
        foreignFee: card.foreign_fee,
        creditScoreRange: card.credit_score_range,
        approvalOdds: card.approval_odds,
        description: card.description,
        keywords: card.keywords || [],
        persona: card.persona || [],
        rank: '#1',
        bgGradient: generateGradientFromString(card.name || card.slug),
        redemptionRestriction: card.redemption_restriction || null,
        rawData: {
          signupBonusSpend: rawDataObj.signupBonusSpend || 0,
          signupBonusLength: rawDataObj.signupBonusLength || 0,
          signupBonusLengthPeriod: rawDataObj.signupBonusLengthPeriod || 'Days',
          signupBonusDesc: rawDataObj.signupBonusDesc || ''
        }
      };
    });

    return NextResponse.json({ cards });
  } catch (error) {
    console.error('Error in /api/cards:', error);
    return NextResponse.json(
      { error: 'Failed to fetch credit cards' },
      { status: 500 }
    );
  }
}