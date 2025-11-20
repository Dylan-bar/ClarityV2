import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase-client';
import { cacheCard } from '@/lib/card-cache';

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

export async function GET(
  request: Request,
  { params }: { params: { slug: string } }
) {
  try {
    const { slug } = params;

    const { data, error } = await supabase
      .from('cached_cards')
      .select('*')
      .eq('slug', slug)
      .eq('is_active', true)
      .maybeSingle();

    if (error) {
      console.error('Error fetching card by slug:', error);
      return NextResponse.json(
        { error: 'Failed to fetch card details' },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: 'Card not found' },
        { status: 404 }
      );
    }

    // Extract data from raw_data (can be array or object)
    console.log('[API /cards/slug] raw_data type:', Array.isArray(data.raw_data) ? 'array' : typeof data.raw_data);
    const rawDataObj = Array.isArray(data.raw_data) && data.raw_data.length > 0 ? data.raw_data[0] : data.raw_data || {};
    console.log('[API /cards/slug] rawDataObj keys:', Object.keys(rawDataObj).slice(0, 10));
    let spendBonusCategories = rawDataObj.spendBonusCategory || [];
    console.log('[API /cards/slug] spendBonusCategories length:', spendBonusCategories.length);

    // Sort bonus categories by earnMultiplier (highest first)
    if (spendBonusCategories.length > 0) {
      spendBonusCategories = [...spendBonusCategories].sort((a: any, b: any) => {
        const aMultiplier = parseFloat(a.earnMultiplier) || 0;
        const bMultiplier = parseFloat(b.earnMultiplier) || 0;
        return bMultiplier - aMultiplier;
      });
      console.log('[API /cards/slug] Sorted categories:', spendBonusCategories.map((c: any) =>
        `${c.spendBonusCategoryName} (${c.earnMultiplier})`
      ).join(', '));
    }
    const baseSpendAmount = rawDataObj.baseSpendAmount || 1;
    const baseSpendEarnCurrency = rawDataObj.baseSpendEarnCurrency || 'cashback';
    const benefits = rawDataObj.benefit || [];
    const cardUrl = rawDataObj.cardUrl || '';
    const signupAnnualFee = rawDataObj.signupAnnualFee || null;
    const isSignupAnnualFeeWaived = rawDataObj.isSignupAnnualFeeWaived || 0;
    const annualFee = rawDataObj.annualFee || null;

    // Determine the display annual fee
    let displayAnnualFee = data.annual_fee;
    if (signupAnnualFee === 0 && isSignupAnnualFeeWaived === 1 && annualFee) {
      displayAnnualFee = `$0, then $${annualFee}`;
    }

    const card = {
      id: data.id,
      name: data.name,
      slug: data.slug,
      image: data.image_url,
      annualFee: displayAnnualFee,
      sub: data.signup_bonus,
      signupBonus: data.signup_bonus,
      signupBonusDesc: rawDataObj.signupBonusDesc || '',
      cashBack: data.rewards,
      apr: data.apr,
      foreignFee: data.foreign_fee,
      creditScoreRange: data.credit_score_range,
      approvalOdds: data.approval_odds,
      description: data.description,
      keywords: data.keywords || [],
      persona: data.persona || [],
      rank: '#1',
      bgGradient: generateGradientFromString(data.name || data.slug),
      spendBonusCategories: spendBonusCategories,
      baseSpendAmount: baseSpendAmount,
      baseSpendEarnCurrency: baseSpendEarnCurrency,
      benefits: benefits,
      cardUrl: cardUrl,
      signupAnnualFee: signupAnnualFee,
      isSignupAnnualFeeWaived: isSignupAnnualFeeWaived,
      raw_data: data.raw_data,
    };

    console.log('[API /cards/slug] ===== RETURNING CARD =====');
    console.log('[API /cards/slug] cardUrl:', cardUrl);
    console.log('[API /cards/slug] baseSpendEarnCurrency:', baseSpendEarnCurrency);
    console.log('[API /cards/slug] baseSpendAmount:', baseSpendAmount);

    return NextResponse.json({ card });
  } catch (error) {
    console.error('Error in /api/cards/[slug]:', error);
    return NextResponse.json(
      { error: 'Failed to fetch card details' },
      { status: 500 }
    );
  }
}