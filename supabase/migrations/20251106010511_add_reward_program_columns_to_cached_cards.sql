/*
  # Add Reward Program Columns to Cached Cards

  1. New Columns
    - `reward_program` (text, nullable) - Name of the rewards program (e.g., "Chase Ultimate Rewards", "IHG One Rewards", null for cashback cards)
    - `reward_type` (text, nullable) - Type of reward: cashback, transferable_points, airline_miles, hotel_points
    - `cents_per_point` (decimal, nullable) - Cached conversion rate for performance
    - `ai_confidence_score` (decimal, nullable) - Confidence score from AI detection (0-1)

  2. Indexes
    - Index on reward_program for fast lookups and filtering
    - Index on reward_type for category-based queries

  3. Notes
    - reward_program is nullable because cashback cards don't have a points program
    - cents_per_point is cached for performance to avoid repeated lookups
    - ai_confidence_score helps identify cards that may need manual review
*/

-- Add reward_program column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'cached_cards' AND column_name = 'reward_program'
  ) THEN
    ALTER TABLE cached_cards ADD COLUMN reward_program text;
  END IF;
END $$;

-- Add reward_type column with check constraint
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'cached_cards' AND column_name = 'reward_type'
  ) THEN
    ALTER TABLE cached_cards ADD COLUMN reward_type text;
    ALTER TABLE cached_cards ADD CONSTRAINT reward_type_check 
      CHECK (reward_type IN ('cashback', 'transferable_points', 'airline_miles', 'hotel_points'));
  END IF;
END $$;

-- Add cents_per_point column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'cached_cards' AND column_name = 'cents_per_point'
  ) THEN
    ALTER TABLE cached_cards ADD COLUMN cents_per_point decimal(10, 4);
  END IF;
END $$;

-- Add ai_confidence_score column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'cached_cards' AND column_name = 'ai_confidence_score'
  ) THEN
    ALTER TABLE cached_cards ADD COLUMN ai_confidence_score decimal(3, 2);
  END IF;
END $$;

-- Create index on reward_program
CREATE INDEX IF NOT EXISTS idx_cached_cards_reward_program 
  ON cached_cards(reward_program);

-- Create index on reward_type
CREATE INDEX IF NOT EXISTS idx_cached_cards_reward_type 
  ON cached_cards(reward_type);