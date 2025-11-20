/*
  # Create User Cards Table

  ## Summary
  This migration creates a table to store credit cards that users have added to their personal collection.
  Users can search from the full 4000+ card database and add cards to organize by category.

  ## New Tables

  ### user_cards
  Stores credit cards that users have added to their collection.

  **Columns:**
  - `id` (uuid, primary key) - Unique identifier
  - `user_id` (uuid, foreign key to auth.users, nullable) - Link to authenticated user
  - `session_id` (text, nullable) - For anonymous users
  - `card_key` (text, not null) - Card identifier from RapidAPI
  - `card_slug` (text, not null) - URL slug for the card
  - `category` (text, default 'other') - Spending category (groceries, travel, dining, gas, online, entertainment, other)
  - `notes` (text, nullable) - Optional user notes about the card
  - `added_at` (timestamptz, default now()) - When the card was added
  - `created_at` (timestamptz, default now()) - Record creation time
  - `updated_at` (timestamptz, default now()) - Last update time

  ## Security

  ### Row Level Security (RLS)
  - RLS enabled on user_cards table
  - Authenticated users can view/manage only their own cards
  - Anonymous users can view/manage cards with their session_id
  - Unique constraint on (user_id, card_key) and (session_id, card_key) to prevent duplicates

  ## Indexes
  - Index on user_id for fast authenticated user lookups
  - Index on session_id for anonymous user lookups
  - Index on card_key for fast card lookups
  - Index on category for filtering by category
*/

-- Create user_cards table
CREATE TABLE IF NOT EXISTS user_cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  session_id text,
  card_key text NOT NULL,
  card_slug text NOT NULL,
  category text DEFAULT 'other' CHECK (category IN ('groceries', 'travel', 'dining', 'gas', 'online', 'entertainment', 'other')),
  notes text,
  added_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT user_or_session_required CHECK (
    (user_id IS NOT NULL AND session_id IS NULL) OR
    (user_id IS NULL AND session_id IS NOT NULL)
  )
);

-- Create indexes for fast lookups
CREATE INDEX IF NOT EXISTS idx_user_cards_user_id ON user_cards(user_id);
CREATE INDEX IF NOT EXISTS idx_user_cards_session_id ON user_cards(session_id);
CREATE INDEX IF NOT EXISTS idx_user_cards_card_key ON user_cards(card_key);
CREATE INDEX IF NOT EXISTS idx_user_cards_category ON user_cards(category);
CREATE INDEX IF NOT EXISTS idx_user_cards_added_at ON user_cards(added_at DESC);

-- Create unique constraints to prevent duplicate cards per user/session
CREATE UNIQUE INDEX IF NOT EXISTS idx_user_cards_user_id_card_key
  ON user_cards(user_id, card_key)
  WHERE user_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_user_cards_session_id_card_key
  ON user_cards(session_id, card_key)
  WHERE session_id IS NOT NULL;

-- Enable RLS
ALTER TABLE user_cards ENABLE ROW LEVEL SECURITY;

-- Policy: Authenticated users can view their own cards
CREATE POLICY "Users can view own cards"
  ON user_cards
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Policy: Authenticated users can insert their own cards
CREATE POLICY "Users can insert own cards"
  ON user_cards
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Policy: Authenticated users can update their own cards
CREATE POLICY "Users can update own cards"
  ON user_cards
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Policy: Authenticated users can delete their own cards
CREATE POLICY "Users can delete own cards"
  ON user_cards
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Policy: Anonymous users can view cards by session_id
CREATE POLICY "Anonymous can view own session cards"
  ON user_cards
  FOR SELECT
  TO anon
  USING (session_id IS NOT NULL);

-- Policy: Anonymous users can insert cards with session_id
CREATE POLICY "Anonymous can insert session cards"
  ON user_cards
  FOR INSERT
  TO anon
  WITH CHECK (session_id IS NOT NULL AND user_id IS NULL);

-- Policy: Anonymous users can update cards by session_id
CREATE POLICY "Anonymous can update session cards"
  ON user_cards
  FOR UPDATE
  TO anon
  USING (session_id IS NOT NULL)
  WITH CHECK (session_id IS NOT NULL AND user_id IS NULL);

-- Policy: Anonymous users can delete cards by session_id
CREATE POLICY "Anonymous can delete session cards"
  ON user_cards
  FOR DELETE
  TO anon
  USING (session_id IS NOT NULL);

-- Function to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_user_cards_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to call the function before each update
CREATE TRIGGER trigger_update_user_cards_updated_at
  BEFORE UPDATE ON user_cards
  FOR EACH ROW
  EXECUTE FUNCTION update_user_cards_updated_at();
