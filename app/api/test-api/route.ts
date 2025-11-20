import { NextResponse } from 'next/server';
import { searchCardsByName, getCardDetails, getSpendBonusCategoryList, getCardsBySpendCategory } from '@/lib/rapidapi-client';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const testQuery = searchParams.get('q') || 'chase';
    const testDetails = searchParams.get('details');
    const testCategory = searchParams.get('category');

    console.log('=== TEST API START ===');
    console.log('Environment check:');
    console.log('- RAPIDAPI_KEY exists:', !!process.env.RAPIDAPI_KEY);
    console.log('- RAPIDAPI_KEY length:', process.env.RAPIDAPI_KEY?.length);
    console.log('- RAPIDAPI_HOST:', process.env.RAPIDAPI_HOST);

    if (testCategory === 'list') {
      // Test getting category list
      console.log('Testing category list endpoint');
      const categoryResult = await getSpendBonusCategoryList();
      console.log('Category List Response:', JSON.stringify(categoryResult, null, 2));

      return NextResponse.json({
        endpoint: 'getSpendBonusCategoryList',
        success: categoryResult.success,
        error: categoryResult.error,
        dataType: typeof categoryResult.data,
        dataIsArray: Array.isArray(categoryResult.data),
        dataLength: Array.isArray(categoryResult.data) ? categoryResult.data.length : null,
        firstFive: Array.isArray(categoryResult.data) ? categoryResult.data.slice(0, 5) : null,
      });
    }

    if (testCategory) {
      // Test getting cards by category
      console.log('Testing category cards for ID:', testCategory);
      const categoryResult = await getCardsBySpendCategory(parseInt(testCategory));
      console.log('Category Cards Response:', JSON.stringify(categoryResult, null, 2));

      return NextResponse.json({
        endpoint: 'getCardsBySpendCategory',
        categoryId: testCategory,
        success: categoryResult.success,
        error: categoryResult.error,
        dataType: typeof categoryResult.data,
        dataIsArray: Array.isArray(categoryResult.data),
        dataLength: Array.isArray(categoryResult.data) ? categoryResult.data.length : null,
        firstThree: Array.isArray(categoryResult.data) ? categoryResult.data.slice(0, 3) : null,
      });
    }

    if (testDetails) {
      // Test getting card details by key
      console.log('Testing card details for key:', testDetails);
      const detailsResult = await getCardDetails(testDetails);
      console.log('Card Details Response:', JSON.stringify(detailsResult, null, 2));

      return NextResponse.json({
        endpoint: 'getCardDetails',
        cardKey: testDetails,
        success: detailsResult.success,
        error: detailsResult.error,
        dataKeys: detailsResult.data ? Object.keys(detailsResult.data) : null,
        rawData: detailsResult.data,
      });
    }

    // Test search by name
    console.log('Testing search by name with query:', testQuery);
    const result = await searchCardsByName(testQuery);

    console.log('RapidAPI Search Response:', JSON.stringify(result, null, 2));

    return NextResponse.json({
      endpoint: 'searchCardsByName',
      testQuery,
      success: result.success,
      error: result.error,
      dataType: typeof result.data,
      dataIsArray: Array.isArray(result.data),
      dataKeys: result.data ? Object.keys(result.data) : null,
      dataLength: Array.isArray(result.data) ? result.data.length : null,
      firstItem: Array.isArray(result.data) && result.data.length > 0 ? result.data[0] : null,
      rawData: result.data,
    });
  } catch (error) {
    console.error('Test API error:', error);
    return NextResponse.json(
      {
        error: 'Test failed',
        message: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : null
      },
      { status: 500 }
    );
  }
}
