import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase-client';

export async function GET() {
  try {
    const { data, error } = await supabase
      .from('spend_bonus_categories')
      .select('category_name')
      .order('category_name');

    if (error) {
      console.error('Error fetching categories:', error);
      return NextResponse.json(
        { error: 'Failed to fetch categories' },
        { status: 500 }
      );
    }

    const uniqueCategories = [...new Set(data?.map(c => c.category_name) || [])];

    return NextResponse.json({ categories: uniqueCategories });
  } catch (error) {
    console.error('Error in /api/categories:', error);
    return NextResponse.json(
      { error: 'Failed to fetch categories' },
      { status: 500 }
    );
  }
}
