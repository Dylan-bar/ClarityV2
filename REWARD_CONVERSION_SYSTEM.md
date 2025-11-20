# Universal Rewards Conversion System

## Overview

This system creates a unified framework for comparing credit cards with different reward currencies (cashback, points, miles) on an equal basis. By normalizing all rewards to "cents per dollar spent", users can accurately compare a 26x IHG hotel card against a 2% cashback card or a 5x Amex Membership Rewards card.

## Components Created

### 1. Database Schema

**reward_conversion_rates table**
- Stores conversion values for all major rewards programs
- Uses midpoint of value ranges for fair comparisons
- 22 programs including: Amex MR, Chase UR, Citi TYP, all major airline programs, hotel programs

**cached_cards table updates**
- Added `reward_program` (nullable for cashback cards)
- Added `reward_type` (cashback, transferable_points, airline_miles, hotel_points)
- Added `cents_per_point` (cached conversion rate)
- Added `ai_confidence_score` (AI detection confidence)

### 2. Conversion Values (Using Midpoint Strategy)

**Transferable Points:**
- Chase Ultimate Rewards: 1.35 cpp
- Amex Membership Rewards: 1.2 cpp
- Capital One Miles: 1.25 cpp
- Citi ThankYou Points: 1.25 cpp
- Bilt Rewards: 1.4 cpp

**Hotel Programs:**
- World of Hyatt: 1.6 cpp (highest value)
- Marriott Bonvoy: 0.85 cpp
- Hilton Honors: 0.6 cpp
- IHG One Rewards: 0.445 cpp
- Choice Privileges: 0.4 cpp
- Best Western Rewards: 0.4065 cpp
- Wyndham Rewards: 0.6 cpp

**Airline Programs:**
- Alaska Mileage Plan: 1.5 cpp
- American AAdvantage: 1.3 cpp
- United MileagePlus: 1.15 cpp
- JetBlue TrueBlue: 1.125 cpp
- Frontier Miles: 1.0 cpp
- Spirit Free Spirit: 1.0 cpp
- Allegiant Allways Rewards: 1.0 cpp
- Delta SkyMiles: 0.855 cpp
- Southwest Rapid Rewards: 0.775 cpp

**Cashback:**
- Fixed at 1.0 cpp (1% cashback = 1 cent per dollar)

### 3. AI-Powered Detection System

**Script:** `scripts/detect-reward-programs-ai.ts`

Uses OpenAI GPT-4o-mini to analyze cards and assign reward programs:
- Processes cards in batches of 10 with 2-second delays
- Analyzes issuer, card name, and earning structure
- Assigns appropriate reward program and type
- Provides confidence scores for quality control
- Automatically updates database with results

**Detection Rules:**
1. Co-branded airline cards → airline loyalty program
2. Co-branded hotel cards → hotel loyalty program
3. Chase non-cobranded → Chase Ultimate Rewards
4. Amex non-cobranded → Membership Rewards
5. Citi non-cobranded → ThankYou Points
6. Capital One → Capital One Miles
7. Cashback cards → null program, cashback type

### 4. Utility Functions

**File:** `lib/reward-conversion.ts`

Key functions:
- `getConversionRates()` - Fetches and caches all conversion rates
- `getConversionRateByProgram()` - Gets specific program's rate
- `calculateNormalizedValue()` - Converts earn rate to cents per dollar
- `calculateEffectiveEarning()` - Calculates true earning value
- `calculateCategoryValues()` - Processes bonus categories
- `compareCardValues()` - Compares two cards' true values
- `calculateAnnualValue()` - Estimates annual rewards based on spending
- `formatCentsValue()` - Display formatting helpers
- `estimateRedemptionValue()` - Shows min/max/typical redemption values

## Usage Examples

### Example Comparisons (normalized to cents per dollar)

**IHG One Rewards Premier (26x at IHG):**
- Raw: 26 points per dollar
- Normalized: 26 × 0.445 = **11.57 cents per dollar**

**Chase Sapphire Reserve (5x on travel):**
- Raw: 5 points per dollar
- Normalized: 5 × 1.35 = **6.75 cents per dollar**

**Citi Double Cash (2% cashback):**
- Raw: 2% cashback
- Normalized: 2 × 1.0 = **2 cents per dollar**

**Amex Gold (4x at restaurants):**
- Raw: 4 points per dollar
- Normalized: 4 × 1.2 = **4.8 cents per dollar**

### Running the System

**Populate conversion rates:**
```bash
node run-populate-conversion-rates.js
```

**Detect reward programs for all cards:**
```bash
node run-detect-reward-programs-ai.js
```

**Use in code:**
```typescript
import {
  calculateNormalizedValue,
  compareCardValues,
  getConversionRateByProgram
} from '@/lib/reward-conversion';

// Compare two cards
const comparison = compareCardValues(
  { earnRate: 26, centsPerPoint: 0.445 }, // IHG card
  { earnRate: 2, centsPerPoint: 1.0 }     // 2% cashback
);

console.log(comparison.better); // 'card1'
console.log(comparison.card1Value); // 11.57
console.log(comparison.card2Value); // 2.0
```

## Why Midpoint Strategy?

We use the midpoint of value ranges (instead of min or max) because:

1. **Realism**: Represents achievable value for moderately skilled users
2. **Fairness**: Avoids unfairly advantaging cashback (if using min) or points cards (if using max)
3. **Balance**: Acknowledges that savvy users extract above-baseline value without assuming maximum redemptions
4. **Competitive**: Allows premium rewards programs like Hyatt (1.6 cpp) and Chase UR (1.35 cpp) to compete properly with cashback

## Next Steps for Integration

1. Update search/ranking logic to use normalized values
2. Display both raw earning rate and normalized value in UI
3. Add tooltips explaining conversion calculations
4. Implement annual value calculator using user spending profiles
5. Create comparison tool showing side-by-side normalized values
6. Add filters for reward types (cashback vs points vs miles)
7. Update personalized scoring to weight by true normalized value

## Files Created

- `supabase/migrations/[timestamp]_create_reward_conversion_rates_table.sql`
- `supabase/migrations/[timestamp]_add_reward_program_columns_to_cached_cards.sql`
- `scripts/populate-conversion-rates.ts`
- `scripts/detect-reward-programs-ai.ts`
- `lib/reward-conversion.ts`
- `run-populate-conversion-rates.js`
- `run-detect-reward-programs-ai.js`

## Database Queries

**Get all cards with their normalized base earning:**
```sql
SELECT
  slug,
  reward_program,
  reward_type,
  cents_per_point,
  ai_confidence_score
FROM cached_cards
WHERE reward_program IS NOT NULL
ORDER BY cents_per_point DESC;
```

**View conversion rates:**
```sql
SELECT
  program_name,
  program_type,
  default_cents_per_point,
  min_cents_per_point,
  max_cents_per_point
FROM reward_conversion_rates
ORDER BY default_cents_per_point DESC;
```

**Find highest-value cards by type:**
```sql
SELECT
  reward_type,
  COUNT(*) as card_count,
  AVG(cents_per_point) as avg_value,
  MAX(cents_per_point) as max_value
FROM cached_cards
WHERE cents_per_point IS NOT NULL
GROUP BY reward_type
ORDER BY avg_value DESC;
```
