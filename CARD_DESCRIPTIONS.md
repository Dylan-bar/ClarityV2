# Credit Card Description Generation

This feature automatically generates natural language "About This Card" descriptions using OpenAI's GPT model.

## Overview

The system transforms structured credit card data (fees, rewards, benefits) into user-friendly paragraphs that explain what makes each card unique and who it's best for.

## Example Output

For the Chase Sapphire Reserve®, the system generates something like:

> "The Chase Sapphire Reserve® Credit Card is a premium travel rewards card designed for frequent travelers seeking exceptional benefits and rewards. With a $795 annual fee, cardholders earn 8x points through Chase Travel, 4x on flights and hotels, and 3x on dining worldwide. This card is ideal for those who want comprehensive travel perks including airport lounge access, travel credits, and luxury benefits."

## Setup

### 1. Get Your OpenAI API Key

1. Go to [OpenAI Platform](https://platform.openai.com/api-keys)
2. Sign up or log in to your account
3. Create a new API key
4. Copy the key (it starts with `sk-`)

### 2. Add to Environment Variables

Update your `.env` file:

```bash
OPENAI_API_KEY=sk-your-actual-api-key-here
```

### 3. Get Supabase Service Role Key

For the backfill script, you'll need your Supabase service role key:

1. Go to your [Supabase Dashboard](https://app.supabase.com)
2. Select your project
3. Go to Settings > API
4. Copy the `service_role` key (keep this secret!)
5. Add to `.env`:

```bash
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key-here
```

## How It Works

### Automatic Generation for New Cards

When new cards are added to the database, descriptions are automatically generated if:
- The RapidAPI doesn't provide a description field
- The description field is empty

This happens in:
- `lib/card-cache.ts` - When caching cards
- `scripts/populate-from-card-names.ts` - When populating from card names

### Backfilling Existing Cards

To generate descriptions for cards already in your database:

```bash
node run-backfill-descriptions.js
```

This script:
1. Finds all cards with empty descriptions
2. Generates descriptions using OpenAI
3. Updates the database
4. Includes a 1-second delay between requests to avoid rate limits

Progress is displayed as:
```
[1/25] Processing: Chase Sapphire Reserve®
  ✅ Description generated and saved
     "The Chase Sapphire Reserve® is a premium travel rewards card..."
```

### Testing Description Generation

Test the system with a sample card:

```bash
node run-test-description.js
```

This validates:
- OpenAI API key is working
- Description generation logic is correct
- Output format is appropriate

## Technical Details

### Data Sources

The system uses structured data from your RapidAPI:
- `cardName` - Card name
- `annualFee` - Annual fee amount
- `spendBonusCategory` - Rewards structure
- `signupBonusDesc` - Welcome bonus details
- `creditRange` - Required credit score
- `benefit` - Card benefits and perks

### AI Model

- **Model**: GPT-4o-mini (fast and cost-effective)
- **Temperature**: 0.7 (balanced creativity)
- **Max Tokens**: 200 (3-4 sentences)

### Fallback Behavior

If OpenAI API fails:
1. A basic template-based description is generated
2. The error is logged
3. The process continues without interruption

### Cost Considerations

OpenAI pricing (as of 2024):
- GPT-4o-mini: $0.15 per 1M input tokens, $0.60 per 1M output tokens
- Average cost per description: ~$0.0003-0.0005
- 100 cards: ~$0.03-0.05

Very affordable for this use case!

## Database Schema

The `description` field in `cached_cards`:
- Type: `text`
- Can be empty (fallback to default message)
- Indexed for search performance
- Updated with `last_updated` timestamp

## Display in UI

The description appears on the card details page in the "About This Card" section:

```tsx
<div className="bg-blue-50 rounded-lg p-6 border border-blue-200 mb-6">
  <h3 className="font-semibold text-gray-900 mb-3 text-lg">About This Card</h3>
  <p className="text-gray-700 text-sm leading-relaxed">
    {cardDetails?.description || 'Default message...'}
  </p>
</div>
```

## Troubleshooting

### "OpenAI API key not found"
- Check your `.env` file has `OPENAI_API_KEY=sk-...`
- Restart your development server after adding the key

### "Error generating description"
- Verify your OpenAI API key is valid
- Check you have available credits in your OpenAI account
- Review the console logs for specific error messages

### "No cards need description backfill"
- All cards already have descriptions
- Run with a database that has empty descriptions
- Check the `description` field in `cached_cards` table

### Rate Limits
If you hit rate limits:
- Increase the delay in `backfill-descriptions.ts`
- Process cards in smaller batches
- Upgrade your OpenAI account tier

## Future Enhancements

Potential improvements:
- Support for multiple languages
- Customizable description styles (formal, casual, technical)
- A/B testing different description formats
- Using card-specific data from benefits array for more detail
- Caching generated descriptions to reduce API calls
