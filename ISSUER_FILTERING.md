# Issuer Filtering Implementation

## Overview

The search system now supports filtering credit cards by issuer (bank) when users include issuer names in their queries.

## How It Works

### 1. Intent Parser Detection

The `intent-parser.ts` now detects issuer names from queries using keyword matching. It supports common variations and abbreviations:

**Supported Issuers:**
- **American Express**: "amex", "american express", "amer exp"
- **Chase**: "chase", "jp morgan chase", "jpmorgan"
- **Citi**: "citi", "citibank"
- **Capital One**: "capital one", "capitalone"
- **Bank of America**: "bank of america", "boa", "bofa"
- **Wells Fargo**: "wells fargo", "wells"
- **U.S. Bank**: "us bank", "usbank", "u.s. bank"
- **Barclays**: "barclays", "barclay", "barclaycard"
- **Discover**: "discover"
- And more...

### 2. Search API Filtering

The `/api/search` route applies the issuer filter after:
1. Fetching cards from the API for the category
2. Getting cached data
3. Applying other filters (fee, foreign fee, card type)

The filter compares the `issuer` field in the cached card data with the detected issuer from the query.

## Example Queries

### Query: "Grocery card from amex"
**What happens:**
1. ✅ Detects category: "Grocery Stores"
2. ✅ Detects issuer: "American Express" (from "amex")
3. 🔍 Fetches all grocery cards from API
4. 🚫 Filters to only show cards where `issuer = "American Express"`
5. 📊 Returns: Blue Cash Everyday®, Blue Cash Preferred®, American Express® Gold

### Query: "Best Chase card"
**What happens:**
1. ✅ Detects filter-only query (no category)
2. ✅ Detects issuer: "Chase"
3. 🔍 Fetches all cards from cache
4. 🚫 Filters to only show cards where `issuer = "Chase"`
5. 📊 Returns: Chase Sapphire Preferred®, Chase Freedom Unlimited®, etc.

### Query: "Dining card from capital one"
**What happens:**
1. ✅ Detects category: "Dining"
2. ✅ Detects issuer: "Capital One"
3. 🔍 Fetches all dining cards from API
4. 🚫 Filters to only show cards where `issuer = "Capital One"`
5. 📊 Returns: SavorOne Rewards, Savor Rewards

## Technical Details

### Intent Parser Addition
```typescript
export interface SearchIntent {
  filters: {
    issuer?: string; // e.g., "American Express", "Chase"
  };
}
```

### Issuer Detection Logic
```typescript
// Issuer detection in intent-parser.ts
for (const [issuerName, keywords] of Object.entries(ISSUER_KEYWORDS)) {
  for (const keyword of keywords) {
    const issuerRegex = new RegExp(`\\b${keyword}\\b`, 'i');
    if (issuerRegex.test(lowerQuery)) {
      intent.filters.issuer = issuerName;
      break;
    }
  }
}
```

### Filtering in Search API
```typescript
// Filter by issuer in search route
if (intent.filters.issuer) {
  const cardIssuer = cached.issuer || '';
  if (cardIssuer !== intent.filters.issuer) {
    console.log(`🚫 Filtering out ${cardIssuer} card (expected ${intent.filters.issuer})`);
    return false;
  }
}
```

## Benefits

✅ **Natural language queries**: Users can say "amex grocery card" or "Chase travel card"
✅ **Handles abbreviations**: "BoA", "amex", "Cap One" all work
✅ **Works with categories**: "dining from Chase", "gas from Citi"
✅ **Works with filters**: "free amex card", "Chase card with no foreign fee"

## Testing

To test issuer filtering:

1. **Amex Grocery Cards**:
   - Query: "grocery card from amex"
   - Expected: Only American Express grocery cards

2. **Chase Travel Cards**:
   - Query: "best chase travel card"
   - Expected: Only Chase cards good for travel

3. **Capital One Dining**:
   - Query: "dining card from capital one"
   - Expected: SavorOne, Savor Rewards

4. **Abbreviations**:
   - Query: "BoA cashback card"
   - Expected: Bank of America cashback cards

## Log Output

When issuer filtering is detected, you'll see:
```
✅ Detected issuer: American Express (matched keyword: "amex")
🚫 Filtering out Chase card (expected American Express): Chase Freedom Unlimited®
🚫 Filtering out Citi card (expected American Express): Citi Custom Cash℠
```

## Maintenance

To add a new issuer:
1. Add it to `ISSUER_KEYWORDS` in `intent-parser.ts`
2. Include common variations/abbreviations
3. Ensure the issuer name matches the `issuer` field in your card database

Example:
```typescript
'New Bank': ['new bank', 'newbank', 'nb']
```

---

**Result**: Users can now search for cards from specific issuers using natural language! 🎯
