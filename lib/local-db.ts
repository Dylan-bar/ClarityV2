import * as fs from 'fs';
import * as path from 'path';

let cachedCards: any[] | null = null;
let cachedCategories: any[] | null = null;

function parseCSV(content: string): any[] {
  const lines = content.trim().split('\n');
  if (lines.length < 2) return [];

  const headers = lines[0].split(',').map(h => h.trim());
  const rows = lines.slice(1);

  return rows.map((row, rowIndex) => {
    const values: string[] = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < row.length; i++) {
      const char = row[i];
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        values.push(current);
        current = '';
      } else {
        current += char;
      }
    }
    values.push(current);

    const obj: any = {};
    headers.forEach((header, index) => {
      let value = values[index]?.trim() || '';

      // Remove outer quotes if present
      if (value.startsWith('"') && value.endsWith('"')) {
        value = value.slice(1, -1);
      }

      // Unescape double-escaped quotes (CSV escaping)
      value = value.replace(/""/g, '"');

      if (header === 'keywords' || header === 'persona') {
        try {
          obj[header] = JSON.parse(value || '[]');
        } catch (e) {
          console.error(`[LOCAL-DB] Failed to parse ${header} for row ${rowIndex}:`, e);
          obj[header] = [];
        }
      } else if (header === 'raw_data') {
        try {
          if (!value || value === 'null') {
            obj[header] = { isActive: 1 };
          } else {
            const parsed = JSON.parse(value);
            obj[header] = Array.isArray(parsed) && parsed.length > 0 ? parsed[0] : parsed;
          }
        } catch (e) {
          // JSON parsing failed - treat as active card with minimal data
          obj[header] = { isActive: 1 };
        }
      } else {
        obj[header] = value;
      }
    });

    return obj;
  });
}

export function loadCardsFromCSV(): any[] {
  if (cachedCards) {
    return cachedCards;
  }

  try {
    const csvPath = path.join(process.cwd(), 'cached_cards.csv');
    console.log(`[LOCAL-DB] Loading CSV from: ${csvPath}`);
    const content = fs.readFileSync(csvPath, 'utf-8');
    console.log(`[LOCAL-DB] CSV content length: ${content.length} bytes`);
    cachedCards = parseCSV(content);
    console.log(`[LOCAL-DB] Successfully parsed ${cachedCards.length} cards from CSV`);

    // Log first card for debugging
    if (cachedCards.length > 0) {
      const firstCard = cachedCards[0];
      console.log(`[LOCAL-DB] First card sample:`, {
        card_key: firstCard.card_key,
        name: firstCard.name,
        hasRawData: !!firstCard.raw_data,
        isActive: firstCard.raw_data?.isActive
      });
    }

    return cachedCards;
  } catch (error) {
    console.error('[LOCAL-DB] Error loading CSV:', error);
    return [];
  }
}

export function queryCards(filters?: {
  isActive?: boolean;
  issuer?: string;
  cardType?: string;
  searchTerm?: string;
  limit?: number;
}): any[] {
  const allCards = loadCardsFromCSV();
  let filtered = allCards;
  filters = filters || {};

  // Apply isActive filter (default to true)
  const activeFilter = filters?.isActive !== undefined ? filters.isActive : true;

  filtered = filtered.filter(card => {
    const rawData = card.raw_data;
    if (!rawData) return activeFilter;

    const isActive = rawData.isActive === 1 || rawData.isActive === '1';
    return activeFilter ? isActive : !isActive;
  });

  console.log(`[LOCAL-DB] Filtered to ${filtered.length} cards (isActive=${activeFilter})`);

  if (filters.issuer) {
    filtered = filtered.filter(card =>
      card.issuer?.toLowerCase().includes(filters.issuer!.toLowerCase())
    );
  }

  if (filters.cardType) {
    filtered = filtered.filter(card =>
      card.card_type?.toLowerCase() === filters.cardType!.toLowerCase() ||
      card.raw_data?.cardType?.toLowerCase() === filters.cardType!.toLowerCase()
    );
  }

  if (filters.searchTerm) {
    const term = filters.searchTerm.toLowerCase();
    filtered = filtered.filter(card =>
      card.name?.toLowerCase().includes(term) ||
      card.description?.toLowerCase().includes(term) ||
      card.rewards?.toLowerCase().includes(term)
    );
  }

  if (filters.limit) {
    filtered = filtered.slice(0, filters.limit);
  }

  return filtered;
}

export function getCardByKey(cardKey: string): any | null {
  const allCards = loadCardsFromCSV();
  return allCards.find(card => card.card_key === cardKey) || null;
}

export function getAllCategories(): string[] {
  if (cachedCategories) {
    return cachedCategories;
  }

  const allCards = loadCardsFromCSV();
  const categoriesSet = new Set<string>();

  allCards.forEach(card => {
    if (card.raw_data?.spendBonusCategory) {
      try {
        const categories = Array.isArray(card.raw_data.spendBonusCategory)
          ? card.raw_data.spendBonusCategory
          : JSON.parse(card.raw_data.spendBonusCategory);

        categories.forEach((cat: any) => {
          if (cat.spendBonusCategoryName) {
            categoriesSet.add(cat.spendBonusCategoryName);
          }
        });
      } catch (e) {
        // Skip invalid data
      }
    }
  });

  cachedCategories = Array.from(categoriesSet).sort();
  return cachedCategories;
}
