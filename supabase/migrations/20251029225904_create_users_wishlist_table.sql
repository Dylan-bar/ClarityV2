/*
  # Create Users Wishlist Table

  1. New Tables
    - `user_wishlists`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to auth.users)
      - `card_key` (text) - Unique identifier for the credit card
      - `card_slug` (text) - URL slug for the card
      - `saved_at` (timestamptz) - When the card was saved
      - `user_credit_score` (text) - User's credit score at time of save
      - `card_credit_score_range` (text) - Card's required credit score range
      - `approval_odds` (text) - Calculated approval odds
      - `notes` (text, nullable) - Optional user notes

  2. Security
    - Enable RLS on `user_wishlists` table
    - Add policy for users to view their own saved cards
    - Add policy for users to insert their own saved cards
    - Add policy for users to delete their own saved cards
    - Add policy for users to update their own saved cards

  3. Indexes
    - Add index on user_id for faster queries
    - Add index on card_key for faster lookups
    - Add unique constraint on (user_id, card_key) to prevent duplicates
*/

-- Create user_wishlists table
CREATE TABLE IF NOT EXISTS user_wishlists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  card_key text NOT NULL,
  card_slug text NOT NULL,
  saved_at timestamptz DEFAULT now(),
  user_credit_score text,
  card_credit_score_range text,
  approval_odds text,
  notes text,
  CONSTRAINT unique_user_card UNIQUE (user_id, card_key)
);

-- Add indexes
CREATE INDEX IF NOT EXISTS idx_user_wishlists_user_id ON user_wishlists(user_id);
CREATE INDEX IF NOT EXISTS idx_user_wishlists_card_key ON user_wishlists(card_key);

-- Enable RLS
ALTER TABLE user_wishlists ENABLE ROW LEVEL SECURITY;

-- Policy: Users can view their own saved cards
CREATE POLICY "Users can view own wishlists"
  ON user_wishlists
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Policy: Users can insert their own saved cards
CREATE POLICY "Users can insert own wishlists"
  ON user_wishlists
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Policy: Users can delete their own saved cards
CREATE POLICY "Users can delete own wishlists"
  ON user_wishlists
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Policy: Users can update their own saved cards
CREATE POLICY "Users can update own wishlists"
  ON user_wishlists
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
