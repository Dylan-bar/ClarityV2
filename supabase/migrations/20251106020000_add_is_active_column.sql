/*
  # Add is_active Column to Cached Cards

  1. Changes
    - Add `is_active` boolean column to `cached_cards` table
      - Defaults to true (assume cards are active unless proven otherwise)
      - Used to filter out discontinued cards from search results
    - Add `inactive_reason` text column to store why a card was marked inactive
    - Add `last_verified` timestamptz to track when card availability was last checked

  2. Notes
    - This helps prevent showing discontinued cards to users
    - Cards with is_active = false will be excluded from search results
    - The verification script will populate this field using OpenAI
*/

-- Add is_active column (default to true)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'cached_cards' AND column_name = 'is_active'
  ) THEN
    ALTER TABLE cached_cards ADD COLUMN is_active boolean DEFAULT true;
  END IF;
END $$;

-- Add inactive_reason column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'cached_cards' AND column_name = 'inactive_reason'
  ) THEN
    ALTER TABLE cached_cards ADD COLUMN inactive_reason text DEFAULT '';
  END IF;
END $$;

-- Add last_verified column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'cached_cards' AND column_name = 'last_verified'
  ) THEN
    ALTER TABLE cached_cards ADD COLUMN last_verified timestamptz DEFAULT NULL;
  END IF;
END $$;

-- Create index for quick filtering by is_active
CREATE INDEX IF NOT EXISTS idx_cached_cards_is_active ON cached_cards(is_active);

-- Extract isActive from raw_data and populate is_active column
UPDATE cached_cards
SET is_active = CASE
  WHEN raw_data IS NOT NULL
    AND jsonb_typeof(raw_data) = 'array'
    AND jsonb_array_length(raw_data) > 0
    AND (raw_data->0->>'isActive')::int = 0
  THEN false
  ELSE true
END
WHERE is_active IS NULL OR is_active = true;
