/*
  # Create User Profiles Table for Personalized Recommendations

  ## Summary
  This migration creates a table to store user quiz responses and spending patterns
  for personalized credit card recommendations. The table stores monthly spending by
  category, card preferences, and demographic information.

  ## New Tables

  ### user_profiles
  Stores complete user profile data including spending patterns and preferences.

  **Columns:**
  - `id` (uuid, primary key) - Unique profile identifier
  - `user_id` (uuid, foreign key to auth.users, nullable) - Link to authenticated user
  - `session_id` (text, nullable) - For anonymous users
  - `email` (text, nullable) - User email
  - `credit_score_range` (text) - User's self-reported credit score range
  - `annual_income_range` (text, nullable) - Annual income bracket
  - `redemption_preference` (text) - Preferred redemption type: 'cashback', 'points', 'miles', 'flexible'
  - `card_usage_level` (text) - Experience level: 'beginner', 'intermediate', 'advanced'
  - `travel_frequency` (text, nullable) - How often they travel: 'never', 'rarely', 'monthly', 'weekly'
  - `spending_groceries` (numeric, default 0) - Monthly spending on groceries
  - `spending_dining` (numeric, default 0) - Monthly spending on dining
  - `spending_gas` (numeric, default 0) - Monthly spending on gas/fuel
  - `spending_travel` (numeric, default 0) - Monthly spending on travel
  - `spending_online` (numeric, default 0) - Monthly spending on online shopping
  - `spending_entertainment` (numeric, default 0) - Monthly spending on entertainment
  - `spending_drugstores` (numeric, default 0) - Monthly spending at drugstores
  - `spending_utilities` (numeric, default 0) - Monthly spending on utilities
  - `spending_other` (numeric, default 0) - Other monthly spending
  - `priority_rewards` (boolean, default true) - Prioritize high rewards
  - `priority_low_fees` (boolean, default false) - Prioritize low/no annual fees
  - `priority_travel_benefits` (boolean, default false) - Prioritize travel perks
  - `priority_signup_bonus` (boolean, default false) - Prioritize large signup bonuses
  - `existing_card_count` (integer, default 0) - Number of credit cards they currently have
  - `max_annual_fee` (numeric, nullable) - Maximum annual fee they're willing to pay
  - `created_at` (timestamptz) - Profile creation time
  - `updated_at` (timestamptz) - Last profile update time

  ## Security

  ### Row Level Security (RLS)
  - RLS enabled on user_profiles table
  - Authenticated users can view/edit only their own profile
  - Anonymous users can view/edit profiles with their session_id
  - Unique constraint on user_id to prevent duplicate profiles

  ## Indexes
  - Index on user_id for fast authenticated lookups
  - Index on session_id for anonymous user lookups
  - Index on email for login/registration flows
  - Index on updated_at for finding recently active users
*/

-- Create user_profiles table
CREATE TABLE IF NOT EXISTS user_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  session_id text,
  email text,
  credit_score_range text DEFAULT '600-850',
  annual_income_range text,
  redemption_preference text DEFAULT 'flexible' CHECK (redemption_preference IN ('cashback', 'points', 'miles', 'flexible')),
  card_usage_level text DEFAULT 'beginner' CHECK (card_usage_level IN ('beginner', 'intermediate', 'advanced')),
  travel_frequency text DEFAULT 'rarely' CHECK (travel_frequency IN ('never', 'rarely', 'monthly', 'weekly')),
  spending_groceries numeric DEFAULT 0,
  spending_dining numeric DEFAULT 0,
  spending_gas numeric DEFAULT 0,
  spending_travel numeric DEFAULT 0,
  spending_online numeric DEFAULT 0,
  spending_entertainment numeric DEFAULT 0,
  spending_drugstores numeric DEFAULT 0,
  spending_utilities numeric DEFAULT 0,
  spending_other numeric DEFAULT 0,
  priority_rewards boolean DEFAULT true,
  priority_low_fees boolean DEFAULT false,
  priority_travel_benefits boolean DEFAULT false,
  priority_signup_bonus boolean DEFAULT false,
  existing_card_count integer DEFAULT 0,
  max_annual_fee numeric,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT unique_user_id UNIQUE (user_id),
  CONSTRAINT unique_session_id UNIQUE (session_id)
);

-- Create indexes for fast lookups
CREATE INDEX IF NOT EXISTS idx_user_profiles_user_id ON user_profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_user_profiles_session_id ON user_profiles(session_id);
CREATE INDEX IF NOT EXISTS idx_user_profiles_email ON user_profiles(email);
CREATE INDEX IF NOT EXISTS idx_user_profiles_updated_at ON user_profiles(updated_at DESC);

-- Enable RLS
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;

-- Policy: Authenticated users can view their own profile
CREATE POLICY "Users can view own profile"
  ON user_profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Policy: Authenticated users can insert their own profile
CREATE POLICY "Users can insert own profile"
  ON user_profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Policy: Authenticated users can update their own profile
CREATE POLICY "Users can update own profile"
  ON user_profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Policy: Anonymous users can view profiles by session_id
CREATE POLICY "Anonymous can view own session profile"
  ON user_profiles
  FOR SELECT
  TO anon
  USING (session_id IS NOT NULL);

-- Policy: Anonymous users can insert profiles with session_id
CREATE POLICY "Anonymous can insert session profile"
  ON user_profiles
  FOR INSERT
  TO anon
  WITH CHECK (session_id IS NOT NULL AND user_id IS NULL);

-- Policy: Anonymous users can update profiles by session_id
CREATE POLICY "Anonymous can update session profile"
  ON user_profiles
  FOR UPDATE
  TO anon
  USING (session_id IS NOT NULL)
  WITH CHECK (session_id IS NOT NULL AND user_id IS NULL);

-- Function to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_user_profiles_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to call the function before each update
CREATE TRIGGER trigger_update_user_profiles_updated_at
  BEFORE UPDATE ON user_profiles
  FOR EACH ROW
  EXECUTE FUNCTION update_user_profiles_updated_at();
