import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase-client';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function POST(request: Request) {
  try {
    const body = await request.json();

    console.log('📝 Profile save request received');
    console.log('Session ID:', body.session_id);

    const profileData = {
      session_id: body.session_id || null,
      user_id: body.user_id || null,
      email: body.email || null,
      credit_score_range: body.credit_score_range || '600-850',
      annual_income_range: body.annual_income_range || null,
      redemption_preference: body.redemption_preference || 'flexible',
      card_usage_level: body.card_usage_level || 'beginner',
      travel_frequency: body.travel_frequency || 'rarely',
      spending_groceries: parseFloat(body.spending_groceries) || 0,
      spending_dining: parseFloat(body.spending_dining) || 0,
      spending_gas: parseFloat(body.spending_gas) || 0,
      spending_travel: parseFloat(body.spending_travel) || 0,
      spending_online: parseFloat(body.spending_online) || 0,
      spending_entertainment: parseFloat(body.spending_entertainment) || 0,
      spending_drugstores: parseFloat(body.spending_drugstores) || 0,
      spending_utilities: parseFloat(body.spending_utilities) || 0,
      spending_other: parseFloat(body.spending_other) || 0,
      priority_rewards: body.priority_rewards === true,
      priority_low_fees: body.priority_low_fees === true,
      priority_travel_benefits: body.priority_travel_benefits === true,
      priority_signup_bonus: body.priority_signup_bonus === true,
      existing_card_count: parseInt(body.existing_card_count) || 0,
      max_annual_fee: body.max_annual_fee ? parseFloat(body.max_annual_fee) : null
    };

    console.log('💾 Saving profile with data:', {
      session_id: profileData.session_id,
      redemption_preference: profileData.redemption_preference,
      total_monthly_spending:
        profileData.spending_groceries +
        profileData.spending_dining +
        profileData.spending_gas +
        profileData.spending_travel +
        profileData.spending_online +
        profileData.spending_entertainment +
        profileData.spending_drugstores +
        profileData.spending_utilities +
        profileData.spending_other,
      top_categories: [
        { category: 'groceries', amount: profileData.spending_groceries },
        { category: 'dining', amount: profileData.spending_dining },
        { category: 'gas', amount: profileData.spending_gas },
        { category: 'travel', amount: profileData.spending_travel }
      ].sort((a, b) => b.amount - a.amount).slice(0, 3)
    });

    const { data, error } = await supabase
      .from('user_profiles')
      .insert([profileData])
      .select()
      .single();

    if (error) {
      console.error('❌ Error saving profile:', error);
      return NextResponse.json(
        { error: 'Failed to save profile', details: error.message },
        { status: 500 }
      );
    }

    console.log('✅ Profile saved successfully:', data.id);

    return NextResponse.json({
      success: true,
      profile_id: data.id,
      session_id: data.session_id,
      message: 'Profile saved successfully'
    });
  } catch (error) {
    console.error('❌ Exception saving profile:', error);
    return NextResponse.json(
      { error: 'Failed to save profile', details: String(error) },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();

    console.log('📝 Profile update request received');

    if (!body.profile_id && !body.session_id && !body.user_id) {
      return NextResponse.json(
        { error: 'Must provide profile_id, session_id, or user_id to update' },
        { status: 400 }
      );
    }

    const updateData = {
      email: body.email || null,
      credit_score_range: body.credit_score_range,
      annual_income_range: body.annual_income_range || null,
      redemption_preference: body.redemption_preference,
      card_usage_level: body.card_usage_level,
      travel_frequency: body.travel_frequency,
      spending_groceries: parseFloat(body.spending_groceries) || 0,
      spending_dining: parseFloat(body.spending_dining) || 0,
      spending_gas: parseFloat(body.spending_gas) || 0,
      spending_travel: parseFloat(body.spending_travel) || 0,
      spending_online: parseFloat(body.spending_online) || 0,
      spending_entertainment: parseFloat(body.spending_entertainment) || 0,
      spending_drugstores: parseFloat(body.spending_drugstores) || 0,
      spending_utilities: parseFloat(body.spending_utilities) || 0,
      spending_other: parseFloat(body.spending_other) || 0,
      priority_rewards: body.priority_rewards === true,
      priority_low_fees: body.priority_low_fees === true,
      priority_travel_benefits: body.priority_travel_benefits === true,
      priority_signup_bonus: body.priority_signup_bonus === true,
      existing_card_count: parseInt(body.existing_card_count) || 0,
      max_annual_fee: body.max_annual_fee ? parseFloat(body.max_annual_fee) : null
    };

    let query = supabase.from('user_profiles').update(updateData);

    if (body.profile_id) {
      query = query.eq('id', body.profile_id);
    } else if (body.user_id) {
      query = query.eq('user_id', body.user_id);
    } else if (body.session_id) {
      query = query.eq('session_id', body.session_id);
    }

    const { data, error } = await query.select().single();

    if (error) {
      console.error('❌ Error updating profile:', error);
      return NextResponse.json(
        { error: 'Failed to update profile', details: error.message },
        { status: 500 }
      );
    }

    console.log('✅ Profile updated successfully:', data.id);

    return NextResponse.json({
      success: true,
      profile_id: data.id,
      message: 'Profile updated successfully'
    });
  } catch (error) {
    console.error('❌ Exception updating profile:', error);
    return NextResponse.json(
      { error: 'Failed to update profile', details: String(error) },
      { status: 500 }
    );
  }
}
