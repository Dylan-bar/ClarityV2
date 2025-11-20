/*
  # Add card_type column to cached_cards

  1. Changes
    - Add `card_type` column to `cached_cards` table
      - Type: text
      - Values: 'personal' or 'business'
      - Default: 'personal'
    - Add index for efficient filtering by card_type

  2. Notes
    - This column will be populated using a script that uses GPT to classify cards
    - Business cards typically have "Business" in the name
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'cached_cards' AND column_name = 'card_type'
  ) THEN
    ALTER TABLE cached_cards ADD COLUMN card_type text DEFAULT 'personal';
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_cached_cards_card_type ON cached_cards(card_type);

COMMENT ON COLUMN cached_cards.card_type IS 'Card type: personal or business';