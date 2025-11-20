import { getCardsBySpendCategory } from './rapidapi-client';
import { logger } from './logger';

interface SpendCategory {
  id: number;
  name: string;
  keywords: string[];
}

const SPEND_CATEGORIES: SpendCategory[] = [
  { id: 1132334901, name: 'Grocery Stores', keywords: ['grocery', 'groceries', 'supermarket', 'food shopping'] },
  { id: 160378660, name: 'Dining', keywords: ['dining', 'restaurant', 'food', 'eating out'] },
  { id: 176638649, name: 'Travel', keywords: ['travel', 'flights', 'hotels', 'vacation', 'trip'] },
  { id: 1455345350, name: 'Gas Stations', keywords: ['gas', 'fuel', 'gasoline', 'petrol'] },
  { id: 158645550, name: 'Online Shopping', keywords: ['online', 'internet', 'e-commerce', 'shopping'] },
  { id: 248970942, name: 'Streaming Services', keywords: ['streaming', 'netflix', 'hulu', 'disney', 'spotify'] },
  { id: 856563187, name: 'Hilton Hotels & Resorts', keywords: ['hilton'] },
  { id: 661059256, name: 'Marriott', keywords: ['marriott'] },
  { id: 10478769, name: 'Hyatt', keywords: ['hyatt'] },
  { id: 1342938109, name: 'IHG Hotels & Resorts', keywords: ['ihg', 'holiday inn', 'intercontinental'] },
  { id: 733185608, name: 'United Airlines', keywords: ['united'] },
  { id: 1141863839, name: 'American Airlines', keywords: ['american airlines', 'aa'] },
  { id: 1995164488, name: 'Delta Airlines', keywords: ['delta'] },
  { id: 1754257416, name: 'Southwest', keywords: ['southwest'] },
];

interface SearchIntent {
  categories: number[];
  isStudent: boolean;
  isCashback: boolean;
  isTravel: boolean;
  isNoFee: boolean;
}

export function parseSearchIntent(query: string): SearchIntent {
  const lowerQuery = query.toLowerCase();
  const intent: SearchIntent = {
    categories: [],
    isStudent: lowerQuery.includes('student'),
    isCashback: lowerQuery.includes('cashback') || lowerQuery.includes('cash back') || lowerQuery.includes('rewards'),
    isTravel: lowerQuery.includes('travel'),
    isNoFee: lowerQuery.includes('no fee') || lowerQuery.includes('no annual fee') || lowerQuery.includes('free'),
  };

  for (const category of SPEND_CATEGORIES) {
    for (const keyword of category.keywords) {
      if (lowerQuery.includes(keyword)) {
        if (!intent.categories.includes(category.id)) {
          intent.categories.push(category.id);
        }
      }
    }
  }

  return intent;
}

export async function searchCardsByIntent(query: string): Promise<any[]> {
  const intent = parseSearchIntent(query);
  logger.debug('Search intent parsed', intent);

  const allCards: any[] = [];
  const cardKeysSeen = new Set<string>();

  if (intent.categories.length > 0) {
    for (const categoryId of intent.categories) {
      const response = await getCardsBySpendCategory(categoryId);

      if (response.success && Array.isArray(response.data)) {
        for (const card of response.data) {
          if (!cardKeysSeen.has(card.cardKey)) {
            cardKeysSeen.add(card.cardKey);
            allCards.push({
              ...card,
              matchedCategory: categoryId,
              earnMultiplier: card.earnMultiplier || 1,
            });
          }
        }
      }
    }
  }

  allCards.sort((a, b) => (b.earnMultiplier || 0) - (a.earnMultiplier || 0));

  logger.info(`Found ${allCards.length} unique cards`);
  return allCards;
}
