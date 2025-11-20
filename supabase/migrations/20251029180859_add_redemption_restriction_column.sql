/*
  # Add Redemption Restriction Column

  1. Changes
    - Add `redemption_restriction` column to `cached_cards` table
      - Stores classification of reward redemption type
      - Values: 'cash' (statement credits, bank deposits), 'flexible_points' (transferable/flexible), 'store_locked' (only redeemable at specific stores)
      - Includes store/brand name for store_locked type (e.g., 'store_locked:Williams Sonoma, Inc. Brands')
      - Default: NULL (unclassified)
  
  2. Index
    - Add index on `redemption_restriction` column for efficient filtering during search queries
  
  3. Purpose
    - Distinguish between true cashback cards and store-locked reward cards
    - Enable proper filtering so "cashback" searches only return cash/statement credit cards
    - Store-locked cards (Williams Sonoma, Pottery Barn, etc.) will be excluded from cashback results
*/

-- Add redemption_restriction column to cached_cards
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'cached_cards' AND column_name = 'redemption_restriction'
  ) THEN
    ALTER TABLE cached_cards ADD COLUMN redemption_restriction text DEFAULT NULL;
  END IF;
END $$;

-- Add index for efficient filtering
CREATE INDEX IF NOT EXISTS idx_cached_cards_redemption_restriction ON cached_cards(redemption_restriction);

-- Add comment to document the column
COMMENT ON COLUMN cached_cards.redemption_restriction IS 'Classification of reward redemption: cash, flexible_points, store_locked, or store_locked:[brand name]';
