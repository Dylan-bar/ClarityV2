/*
  # Add Co-Branded Loyalty Card Flag

  1. New Column
    - `is_cobranded_loyalty_card` (boolean, default false) - Identifies cards tied to specific airline/hotel loyalty programs

  2. Purpose
    - Filters out restrictive co-branded cards (Hilton, Marriott, United, Delta, etc.) from default search results
    - Allows flexible rewards cards (Chase UR, Amex MR, cashback) to rank prominently
    - Co-branded cards only shown when user explicitly searches for that brand

  3. Classification Logic
    - TRUE: Cards with reward_type = 'airline_miles' or 'hotel_points'
    - FALSE: Cards with reward_type = 'cashback' or 'transferable_points'

  4. Examples
    - Co-branded (TRUE): IHG One Rewards Premier, Hilton Honors, United Explorer
    - Flexible (FALSE): Chase Sapphire Reserve, Amex Gold, Citi Double Cash

  5. Index
    - Add index for fast filtering during search queries
*/

-- Add is_cobranded_loyalty_card column with default false
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'cached_cards' AND column_name = 'is_cobranded_loyalty_card'
  ) THEN
    ALTER TABLE cached_cards ADD COLUMN is_cobranded_loyalty_card boolean DEFAULT false;
  END IF;
END $$;

-- Create index for fast filtering
CREATE INDEX IF NOT EXISTS idx_cached_cards_cobranded
  ON cached_cards(is_cobranded_loyalty_card);

-- Automatically classify cards based on reward_type
UPDATE cached_cards
SET is_cobranded_loyalty_card = true
WHERE reward_type IN ('airline_miles', 'hotel_points')
  AND is_cobranded_loyalty_card = false;

-- Ensure cashback and transferable points cards are marked false
UPDATE cached_cards
SET is_cobranded_loyalty_card = false
WHERE reward_type IN ('cashback', 'transferable_points')
  AND is_cobranded_loyalty_card = true;
