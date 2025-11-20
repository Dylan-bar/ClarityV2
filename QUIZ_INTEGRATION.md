# Quiz Integration and User Profile System

## Overview

The quiz has been fully integrated with the personalized recommendation system. Users can now complete a 7-step quiz to save their spending patterns and preferences, which will then be used to show personalized credit card recommendations.

## What Was Built

### 1. Quiz Page (`app/quiz/page.tsx`)

A comprehensive 7-step quiz that collects:

**Step 1: Monthly Spending - Part 1**
- Groceries
- Dining & Restaurants
- Gas & Fuel

**Step 2: Monthly Spending - Part 2**
- Travel (Flights, Hotels)
- Online Shopping
- Entertainment (Movies, Streaming)

**Step 3: Monthly Spending - Part 3**
- Drugstores & Pharmacies
- Utilities (Electric, Internet, Phone)
- Other Spending

**Step 4: Preferences**
- Redemption preference (Cashback, Points, Miles, Flexible)
- Travel frequency (Never, Rarely, Monthly, Weekly)

**Step 5: Experience Level**
- Beginner (First or second card)
- Intermediate (Few cards, understand basics)
- Advanced (Multiple cards for maximum rewards)

**Step 6: Priorities** (Select all that apply)
- High Rewards
- Low or No Fees
- Travel Benefits
- Large Signup Bonuses

**Step 7: Final Details**
- Credit score range
- Number of existing credit cards
- Maximum annual fee willing to pay (optional)
- Email (optional)

**Features:**
- Beautiful progress bar showing completion percentage
- Smooth animations between steps
- Back/Next navigation
- Success screen after completion
- Saves data to Supabase database

### 2. Profile Save API (`app/api/profile/save/route.ts`)

**POST Endpoint** - Creates new user profile:
- Accepts all quiz data fields
- Generates unique session ID if not authenticated
- Validates and sanitizes all inputs
- Stores profile in `user_profiles` table
- Returns success status and profile ID

**PUT Endpoint** - Updates existing profile:
- Can update by profile_id, session_id, or user_id
- Allows users to retake quiz and update preferences
- Maintains updated_at timestamp automatically

**Logging:**
- Logs when profiles are saved
- Shows top spending categories
- Displays total monthly spending
- Tracks redemption preferences

### 3. Integration with Search

**Modified Files:**
- `lib/api.ts` - Added sessionId and userId parameters to searchCreditCardsWithAPI
- `app/page.tsx` - Loads session ID from localStorage and passes to search API
- `app/api/search/route.ts` - Already configured to use session ID (from previous implementation)

**How It Works:**
1. User completes quiz
2. Quiz saves profile and generates session ID
3. Session ID stored in localStorage
4. When user returns to search page, session ID is loaded
5. Search API receives session ID with query
6. API loads user profile from database
7. Personalized scoring algorithm ranks cards based on profile
8. User sees cards tailored to their spending patterns

## User Flow

### First-Time User Flow

```
1. User visits site
   ↓
2. User clicks "Quiz" in Dev Nav
   ↓
3. User completes 7-step quiz
   ↓
4. Profile saved with session ID
   ↓
5. Success screen appears
   ↓
6. User clicks "Get Personalized Recommendations"
   ↓
7. Redirected to search page
   ↓
8. Session ID loaded from localStorage
   ↓
9. User searches for cards
   ↓
10. Results are personalized based on their profile
```

### Returning User Flow

```
1. User visits site (session ID in localStorage)
   ↓
2. Session ID automatically loaded
   ↓
3. User searches for cards
   ↓
4. Results are personalized based on saved profile
```

## Database Schema

The quiz saves data to the `user_profiles` table created in the migration:

```sql
user_profiles (
  id uuid PRIMARY KEY,
  session_id text UNIQUE,
  user_id uuid (nullable),
  email text (nullable),

  -- Spending data
  spending_groceries numeric,
  spending_dining numeric,
  spending_gas numeric,
  spending_travel numeric,
  spending_online numeric,
  spending_entertainment numeric,
  spending_drugstores numeric,
  spending_utilities numeric,
  spending_other numeric,

  -- Preferences
  redemption_preference text,
  card_usage_level text,
  travel_frequency text,
  credit_score_range text,

  -- Priorities
  priority_rewards boolean,
  priority_low_fees boolean,
  priority_travel_benefits boolean,
  priority_signup_bonus boolean,

  -- Other
  existing_card_count integer,
  max_annual_fee numeric,
  created_at timestamptz,
  updated_at timestamptz
)
```

## Example: How Personalization Works

### User Profile
```json
{
  "spending_groceries": 800,
  "spending_dining": 300,
  "spending_gas": 200,
  "spending_travel": 0,
  "spending_online": 250,
  "redemption_preference": "cashback",
  "credit_score_range": "700-750",
  "priority_low_fees": true
}
```

### Search Query
```
"best credit card for groceries"
```

### Without Personalization (Old Way)
- Shows cards sorted by earn multiplier
- All users see same results
- Card A: 5% groceries, $95 fee
- Card B: 3% groceries, $0 fee

### With Personalization (New Way)
**Card A: 5% groceries, $95 fee**
- Category Match: 100% (perfect match)
- Value Score: $480/year (800 * 12 * 0.05)
- Net Value: $385 after fee
- Fee-to-Value: High (user prioritizes low fees)
- **Personalized Score: 73/100**

**Card B: 3% groceries, $0 fee**
- Category Match: 100% (perfect match)
- Value Score: $288/year (800 * 12 * 0.03)
- Net Value: $288
- Fee-to-Value: Excellent (no fee)
- **Personalized Score: 82/100**

**Result:** Card B ranks higher because user prioritizes low fees and it still provides good value based on their actual spending.

## Testing the Integration

### Test Scenario 1: High Grocery Spender

1. Go to `/quiz`
2. Enter spending:
   - Groceries: $800
   - Dining: $200
   - Gas: $150
   - All others: $0
3. Select preferences:
   - Redemption: Cashback
   - Travel: Rarely
   - Experience: Beginner
   - Priorities: High Rewards
4. Complete quiz
5. Return to search page
6. Search: "credit card for groceries"
7. **Expected:** High-grocery-rewards cards appear at top

### Test Scenario 2: Budget-Conscious User

1. Go to `/quiz`
2. Enter moderate spending across categories
3. Select preferences:
   - Redemption: Flexible
   - Travel: Never
   - Experience: Beginner
   - Priorities: Low or No Fees
   - Max Annual Fee: $0
4. Complete quiz
5. Search: "best rewards card"
6. **Expected:** Only no-annual-fee cards appear

### Test Scenario 3: Frequent Traveler

1. Go to `/quiz`
2. Enter spending:
   - Travel: $600
   - Dining: $300
   - All others: moderate
3. Select preferences:
   - Redemption: Points
   - Travel: Weekly
   - Experience: Advanced
   - Priorities: Travel Benefits, High Rewards
4. Complete quiz
5. Search: "travel rewards card"
6. **Expected:** Premium travel cards with high multipliers

## Console Logs to Watch For

### When Quiz is Submitted
```
📝 Profile save request received
Session ID: session-1730000000000-abc123
💾 Saving profile with data: {
  session_id: 'session-1730000000000-abc123',
  redemption_preference: 'cashback',
  total_monthly_spending: 2100,
  top_categories: [
    { category: 'groceries', amount: 800 },
    { category: 'dining', amount: 300 },
    { category: 'gas', amount: 200 }
  ]
}
✅ Profile saved successfully: uuid-here
```

### When Search is Performed
```
📋 Loaded session ID for personalized results: session-1730000000000-abc123
🎯 Using personalized recommendations with session ID: session-1730000000000-abc123

=== SEARCH START ===
🔍 STEP 0: Load user profile for personalization...
✅ User profile loaded: {
  redemption_preference: 'cashback',
  card_usage_level: 'beginner',
  top_spending: {
    groceries: 800,
    dining: 300,
    gas: 200,
    travel: 0
  }
}

🎯 STEP 4: Apply personalized scoring or default sorting...
✅ Using personalized scoring based on user profile
✅ Top 10 by personalized score:
  1. amex-blue-cash-preferred - Score: 87.3, Est. Value: $600, Net: $505
  2. chase-freedom-unlimited - Score: 72.1, Est. Value: $360, Net: $360
  3. citi-custom-cash - Score: 68.9, Est. Value: $480, Net: $480

⏱️ Total search duration: 3240ms (3.24s)
```

## Future Enhancements

1. **Profile Management Page**
   - View current profile
   - Edit spending amounts
   - Update preferences
   - See how profile affects recommendations

2. **Authentication Integration**
   - Link session profiles to authenticated users
   - Sync profiles across devices
   - Profile history and changes over time

3. **Smart Defaults**
   - Pre-fill quiz based on user's search history
   - Learn from past searches to improve profile
   - Suggest profile updates based on behavior

4. **Profile Quality Score**
   - Show users how complete their profile is
   - Suggest missing data that would improve recommendations
   - Reward complete profiles with better results

5. **Multiple Profiles**
   - Save different spending scenarios
   - Compare recommendations across profiles
   - Switch between personal and business profiles

## Accessing the Quiz

The quiz is accessible via:
- Dev Nav button at bottom of screen: **"Quiz"**
- Direct URL: `/quiz`

The Dev Nav is visible on all pages in the bottom fixed bar.

## Summary

The quiz integration is complete and fully functional. Users can now:

1. ✅ Complete a comprehensive 7-step quiz
2. ✅ Save their spending patterns and preferences
3. ✅ Receive personalized credit card recommendations
4. ✅ See cards ranked by actual value based on their spending
5. ✅ Have their preferences respected (fees, redemption type, etc.)

All changes compile successfully and the system is ready for use.
