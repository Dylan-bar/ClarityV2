/*
  # Create Analytics Tables for User Behavior Tracking

  ## Summary
  This migration creates tables to track user interactions with credit cards,
  specifically focusing on wishlist saves and card views to understand user
  behavior patterns based on their self-reported credit scores.

  ## New Tables

  ### 1. user_wishlist_saves
  Tracks when users save cards to their wishlist with credit score context.

  **Columns:**
  - `id` (uuid, primary key) - Unique identifier
  - `session_id` (text) - Anonymous session identifier
  - `card_key` (text) - Reference to the card via card_key
  - `card_slug` (text) - URL-friendly card identifier
  - `user_reported_credit_score` (text) - User's selected credit score range
  - `card_required_credit_score` (text) - Card's required credit score
  - `calculated_approval_odds` (text) - The approval odds shown to user
  - `created_at` (timestamptz) - When the save occurred

  ### 2. card_view_analytics
  Tracks card impressions and clicks with credit score context.

  **Columns:**
  - `id` (uuid, primary key) - Unique identifier
  - `session_id` (text) - Anonymous session identifier
  - `card_key` (text) - Reference to the card via card_key
  - `card_slug` (text) - URL-friendly card identifier
  - `user_reported_credit_score` (text) - User's selected credit score range
  - `calculated_approval_odds` (text) - The approval odds shown to user
  - `action_type` (text) - Type of action: 'view' or 'click'
  - `created_at` (timestamptz) - When the action occurred

  ## Security

  ### Row Level Security (RLS)
  - Both tables have RLS enabled
  - Anonymous users can INSERT their own analytics data
  - Only authenticated service role can SELECT (for analytics queries)
  - No UPDATE or DELETE allowed to maintain data integrity

  ## Indexes
  - Indexes on session_id for session-based queries
  - Indexes on card_key for card-specific analytics
  - Indexes on created_at for time-based queries
  - Indexes on user_reported_credit_score for segmentation analysis

  ## Important Notes
  - Session IDs should be generated client-side (UUID v4)
  - Data is anonymized - no PII collected
  - Timestamps stored in UTC
  - Default retention: indefinite (can add cleanup policy later)
*/

-- Create user_wishlist_saves table
CREATE TABLE IF NOT EXISTS user_wishlist_saves (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id text NOT NULL,
  card_key text NOT NULL,
  card_slug text NOT NULL,
  user_reported_credit_score text DEFAULT '',
  card_required_credit_score text DEFAULT '',
  calculated_approval_odds text DEFAULT '',
  created_at timestamptz DEFAULT now()
);

-- Create card_view_analytics table
CREATE TABLE IF NOT EXISTS card_view_analytics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id text NOT NULL,
  card_key text NOT NULL,
  card_slug text NOT NULL,
  user_reported_credit_score text DEFAULT '',
  calculated_approval_odds text DEFAULT '',
  action_type text NOT NULL CHECK (action_type IN ('view', 'click')),
  created_at timestamptz DEFAULT now()
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_wishlist_session_id ON user_wishlist_saves(session_id);
CREATE INDEX IF NOT EXISTS idx_wishlist_card_key ON user_wishlist_saves(card_key);
CREATE INDEX IF NOT EXISTS idx_wishlist_created_at ON user_wishlist_saves(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_wishlist_credit_score ON user_wishlist_saves(user_reported_credit_score);

CREATE INDEX IF NOT EXISTS idx_view_analytics_session_id ON card_view_analytics(session_id);
CREATE INDEX IF NOT EXISTS idx_view_analytics_card_key ON card_view_analytics(card_key);
CREATE INDEX IF NOT EXISTS idx_view_analytics_created_at ON card_view_analytics(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_view_analytics_credit_score ON card_view_analytics(user_reported_credit_score);
CREATE INDEX IF NOT EXISTS idx_view_analytics_action_type ON card_view_analytics(action_type);

-- Enable RLS
ALTER TABLE user_wishlist_saves ENABLE ROW LEVEL SECURITY;
ALTER TABLE card_view_analytics ENABLE ROW LEVEL SECURITY;

-- RLS Policies for user_wishlist_saves

-- Allow anonymous users to insert wishlist saves
CREATE POLICY "Allow anonymous insert to wishlist saves"
  ON user_wishlist_saves
  FOR INSERT
  TO anon
  WITH CHECK (true);

-- Allow service role to read all wishlist data for analytics
CREATE POLICY "Service role can read all wishlist saves"
  ON user_wishlist_saves
  FOR SELECT
  TO service_role
  USING (true);

-- RLS Policies for card_view_analytics

-- Allow anonymous users to insert view analytics
CREATE POLICY "Allow anonymous insert to view analytics"
  ON card_view_analytics
  FOR INSERT
  TO anon
  WITH CHECK (true);

-- Allow service role to read all view analytics
CREATE POLICY "Service role can read all view analytics"
  ON card_view_analytics
  FOR SELECT
  TO service_role
  USING (true);
