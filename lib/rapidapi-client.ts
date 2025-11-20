import { supabase } from './supabase-client';
import { logger } from './logger';

const RAPIDAPI_KEY = process.env.RAPIDAPI_KEY!;
const RAPIDAPI_HOST = process.env.RAPIDAPI_HOST!;

if (!RAPIDAPI_KEY || !RAPIDAPI_HOST) {
  logger.error('Missing RapidAPI credentials');
}

interface RapidAPIResponse {
  success: boolean;
  data: any;
  error?: string;
}

async function logAPIRequest(
  endpoint: string,
  cardKey: string,
  success: boolean,
  errorMessage: string = ''
) {
  try {
    await supabase.from('api_request_log').insert({
      endpoint,
      card_key: cardKey,
      success,
      error_message: errorMessage,
    });
  } catch (error) {
    logger.error('Failed to log API request', error);
  }
}

export async function searchCardsByName(query: string): Promise<RapidAPIResponse> {
  const endpoint = `/creditcard-detail-namesearch/${encodeURIComponent(query)}`;

  try {
    logger.debug('RapidAPI search request', { query });

    const response = await fetch(`https://${RAPIDAPI_HOST}${endpoint}`, {
      method: 'GET',
      headers: {
        'x-rapidapi-key': RAPIDAPI_KEY,
        'x-rapidapi-host': RAPIDAPI_HOST,
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      logger.error('RapidAPI search failed', { status: response.status, error: errorText });
      await logAPIRequest(endpoint, query, false, `HTTP ${response.status}: ${errorText}`);
      return {
        success: false,
        data: null,
        error: `API request failed with status ${response.status}: ${errorText}`,
      };
    }

    const data = await response.json();
    await logAPIRequest(endpoint, query, true);

    return {
      success: true,
      data,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('RapidAPI search exception', error);
    await logAPIRequest(endpoint, query, false, errorMessage);
    return {
      success: false,
      data: null,
      error: errorMessage,
    };
  }
}

export async function getSpendBonusCategoryList(): Promise<RapidAPIResponse> {
  const endpoint = '/creditcard-spendbonuscategory-categorylist';

  try {
    const response = await fetch(`https://${RAPIDAPI_HOST}${endpoint}`, {
      method: 'GET',
      headers: {
        'x-rapidapi-key': RAPIDAPI_KEY,
        'x-rapidapi-host': RAPIDAPI_HOST,
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      return {
        success: false,
        data: null,
        error: `API request failed with status ${response.status}`,
      };
    }

    const data = await response.json();
    return {
      success: true,
      data,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('RapidAPI category list error:', error);
    return {
      success: false,
      data: null,
      error: errorMessage,
    };
  }
}

export async function getCardsBySpendCategory(categoryId: number, retries = 2): Promise<RapidAPIResponse> {
  const endpoint = `/creditcard-spendbonuscategory-categorycard/${categoryId}`;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      if (attempt > 0) {
        logger.debug(`Retry attempt ${attempt}/${retries} for category ${categoryId}`);
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 30000);

      const response = await fetch(`https://${RAPIDAPI_HOST}${endpoint}`, {
        method: 'GET',
        headers: {
          'x-rapidapi-key': RAPIDAPI_KEY,
          'x-rapidapi-host': RAPIDAPI_HOST,
        },
        signal: controller.signal
      });

      clearTimeout(timeout);

      if (!response.ok) {
        const errorText = await response.text();
        logger.error('RapidAPI category error', { status: response.status, error: errorText });

        if ((response.status === 504 || response.status === 503) && attempt < retries) {
          logger.debug(`Got ${response.status}, retrying in ${(attempt + 1) * 2}s`);
          await new Promise(resolve => setTimeout(resolve, (attempt + 1) * 2000));
          continue;
        }

        return {
          success: false,
          data: null,
          error: `API request failed with status ${response.status}: ${errorText}`,
        };
      }

      const data = await response.json();
      return {
        success: true,
        data,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('RapidAPI category exception', error);

      if (attempt < retries && (errorMessage.includes('timeout') || errorMessage.includes('aborted') || errorMessage.includes('network'))) {
        logger.debug(`Network error, retrying in ${(attempt + 1) * 2}s`);
        await new Promise(resolve => setTimeout(resolve, (attempt + 1) * 2000));
        continue;
      }

      return {
        success: false,
        data: null,
        error: errorMessage,
      };
    }
  }

  return {
    success: false,
    data: null,
    error: 'Max retries exceeded',
  };
}

export const searchCardsByCategory = getCardsBySpendCategory;

export async function getCardDetails(cardKey: string): Promise<RapidAPIResponse> {
  const endpoint = `/creditcard-detail-bycard/${cardKey}`;

  try {
    const response = await fetch(`https://${RAPIDAPI_HOST}${endpoint}`, {
      method: 'GET',
      headers: {
        'x-rapidapi-key': RAPIDAPI_KEY,
        'x-rapidapi-host': RAPIDAPI_HOST,
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      await logAPIRequest(endpoint, cardKey, false, `HTTP ${response.status}: ${errorText}`);
      return {
        success: false,
        data: null,
        error: `API request failed with status ${response.status}`,
      };
    }

    let data = await response.json();

    if (Array.isArray(data) && data.length > 0) {
      data = data[0];
    }

    await logAPIRequest(endpoint, cardKey, true);

    return {
      success: true,
      data,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    await logAPIRequest(endpoint, cardKey, false, errorMessage);
    logger.error('RapidAPI card details error:', error);
    return {
      success: false,
      data: null,
      error: errorMessage,
    };
  }
}

export async function getCardImage(cardKey: string): Promise<RapidAPIResponse> {
  const endpoint = `/creditcard-card-image/${cardKey}`;

  try {
    const response = await fetch(`https://${RAPIDAPI_HOST}${endpoint}`, {
      method: 'GET',
      headers: {
        'x-rapidapi-key': RAPIDAPI_KEY,
        'x-rapidapi-host': RAPIDAPI_HOST,
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      logger.error(`Image API error for ${cardKey}`, { error: errorText });
      await logAPIRequest(endpoint, cardKey, false, `HTTP ${response.status}: ${errorText}`);
      return {
        success: false,
        data: null,
        error: `API request failed with status ${response.status}`,
      };
    }

    let data = await response.json();

    if (Array.isArray(data) && data.length > 0) {
      data = data[0];
    }

    await logAPIRequest(endpoint, cardKey, true);

    return {
      success: true,
      data,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error(`Image API exception for ${cardKey}`, error);
    await logAPIRequest(endpoint, cardKey, false, errorMessage);
    return {
      success: false,
      data: null,
      error: errorMessage,
    };
  }
}
