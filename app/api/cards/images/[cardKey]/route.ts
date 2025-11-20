import { NextResponse } from 'next/server';

const RAPIDAPI_KEY = process.env.RAPIDAPI_KEY;
const RAPIDAPI_HOST = process.env.RAPIDAPI_HOST || 'creditcards.p.rapidapi.com';

export async function GET(
  request: Request,
  { params }: { params: { cardKey: string } }
) {
  try {
    const { cardKey } = params;

    if (!RAPIDAPI_KEY) {
      return new NextResponse(null, { status: 500 });
    }

    const imageUrl = `https://${RAPIDAPI_HOST}/creditcard-card-image/${cardKey}`;

    const response = await fetch(imageUrl, {
      headers: {
        'x-rapidapi-key': RAPIDAPI_KEY,
        'x-rapidapi-host': RAPIDAPI_HOST,
      },
    });

    if (!response.ok) {
      return new NextResponse(null, { status: 404 });
    }

    const data = await response.json();
    const imageUrlFromApi = Array.isArray(data) && data.length > 0
      ? data[0]?.cardImageUrl
      : data?.cardImageUrl;

    if (!imageUrlFromApi) {
      return new NextResponse(null, { status: 404 });
    }

    const imageResponse = await fetch(imageUrlFromApi);

    if (!imageResponse.ok) {
      return new NextResponse(null, { status: 404 });
    }

    const imageBuffer = await imageResponse.arrayBuffer();
    const contentType = imageResponse.headers.get('content-type') || 'image/png';

    return new NextResponse(imageBuffer, {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=86400, immutable',
      },
    });

  } catch (error) {
    console.error('Error fetching card image:', error);
    return new NextResponse(null, { status: 500 });
  }
}
