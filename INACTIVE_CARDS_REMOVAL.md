# Inactive Card Detection and Removal

This document explains how to identify and remove inactive/discontinued credit cards from the database.

## Overview

Credit cards can become discontinued or unavailable over time. The system now includes an `is_active` flag in the `cached_cards` table to track card availability. Inactive cards are automatically filtered out from all search results and API responses.

## Setup

### 1. Apply Database Migration

First, apply the migration that adds the `is_active`, `inactive_reason`, and `last_verified` columns:

```bash
# If using Supabase CLI
npx supabase migration up

# Or apply manually through Supabase dashboard
# Run the SQL from: supabase/migrations/20251106020000_add_is_active_column.sql
```

The migration will:
- Add `is_active` boolean column (defaults to `true`)
- Add `inactive_reason` text column to store why a card was marked inactive
- Add `last_verified` timestamp column
- Extract existing `isActive` flags from the `raw_data` field
- Create an index for fast filtering by `is_active`

### 2. Verify OpenAI API Key

Ensure your `.env` file has a valid OpenAI API key:

```env
OPENAI_API_KEY=sk-...
```

## Running the Verification Script

The verification script uses OpenAI to check if each card is still available for applications.

### One-Time Full Verification

To verify all cards in the database (this will use OpenAI credits):

```bash
node run-verify-cards.js
```

### What the Script Does

1. **Checks API Data First**: For cards already marked inactive in the RapidAPI data (`isActive: 0`), it immediately marks them as inactive without using AI.

2. **AI Verification**: For other cards, it uses GPT-4o-mini to:
   - Search for the card's current availability
   - Check if the card has been discontinued
   - Detect if the card was renamed or replaced
   - Assign a confidence level (high/medium/low)

3. **Updates Database**:
   - Sets `is_active = false` for discontinued cards
   - Stores the reason in `inactive_reason`
   - Updates `last_verified` timestamp for all checked cards

4. **Rate Limiting**: Waits 1 second between API calls to avoid rate limits

### Expected Output

```
🔍 Starting card availability verification...

📊 Found 500 cards to verify

[1/500] Checking: Chase Sapphire Preferred (Chase)
  ✅ Active (confidence: high)
[2/500] Checking: USAA Limitless Cashback Rewards (USAA)
  ⚠️  Already marked inactive in API data
  ✅ Marked as inactive
[3/500] Checking: Citi Double Cash Card (Citi)
  ✅ Active (confidence: high)
...

============================================================
📊 Verification Summary:
============================================================
Total cards checked: 500
✅ Active cards: 485
❌ Inactive cards: 15
⚠️  Errors: 0
📝 Verified: 500
============================================================

❌ Inactive Cards:
  1. USAA Limitless Cashback Rewards (USAA)
     Reason: Marked as inactive by API (isActive: 0)
  2. Old Card Name (Some Bank)
     Reason: Discontinued: Card was discontinued in 2023
```

## How Filtering Works

After running the verification script, inactive cards are automatically excluded from:

1. **Search Results** (`/api/search`): Only active cards are returned
2. **Card Listings** (`/api/cards`): Only active cards are shown
3. **Card Details** (`/api/cards/[slug]`): Inactive cards return 404
4. **Cache Queries**: All database queries filter by `is_active = true`

## Manual Card Management

### Mark a Card as Inactive Manually

```sql
UPDATE cached_cards
SET
  is_active = false,
  inactive_reason = 'Manually marked as discontinued',
  last_verified = now()
WHERE card_key = 'card-key-here';
```

### Reactivate a Card

```sql
UPDATE cached_cards
SET
  is_active = true,
  inactive_reason = '',
  last_verified = now()
WHERE card_key = 'card-key-here';
```

### View All Inactive Cards

```sql
SELECT name, issuer, inactive_reason, last_verified
FROM cached_cards
WHERE is_active = false
ORDER BY name;
```

## Cost Considerations

### OpenAI API Usage

- **Model**: GPT-4o-mini
- **Cost per card**: ~$0.0001 (1/100th of a cent)
- **500 cards**: ~$0.05
- **Tokens per request**: ~200-300 tokens

### Recommendations

1. **Run once**: The verification is designed to run once to identify inactive cards
2. **Periodic checks**: Re-run quarterly or when you notice API issues
3. **Targeted verification**: After running once, only verify specific cards that seem problematic

## Troubleshooting

### Error: "is_active column does not exist"

Run the migration first:
```bash
npx supabase migration up
```

### Cards not being filtered

Check that the migration was applied successfully:
```sql
SELECT column_name
FROM information_schema.columns
WHERE table_name = 'cached_cards' AND column_name = 'is_active';
```

### Too many cards marked inactive

The AI defaults to marking cards as active if uncertain. If too many are marked inactive, review the `inactive_reason` field to understand why. You can manually reactivate false positives using the SQL above.

## Next Steps

After running the verification:

1. Review the list of inactive cards
2. Manually verify any cards you're unsure about
3. Update your card population scripts to check `isActive` from the API
4. Consider setting up a quarterly reminder to re-verify cards
