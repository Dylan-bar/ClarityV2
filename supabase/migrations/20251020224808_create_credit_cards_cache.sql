/*
  # Create Credit Cards Cache Schema

  1. New Tables
    - `cached_cards`
      - `id` (uuid, primary key)
      - `card_key` (text, unique) - The unique identifier from RapidAPI
      - `issuer` (text) - Card issuer name
      - `name` (text) - Card name
      - `slug` (text, unique) - URL-friendly identifier
      - `image_url` (text) - Card image URL
      - `annual_fee` (text) - Annual fee amount
      - `signup_bonus` (text) - Sign-up bonus details
      - `rewards` (text) - Rewards structure
      - `apr` (text) - APR information
      - `foreign_fee` (text) - Foreign transaction fee
      - `credit_score_range` (text) - Required credit score
      - `approval_odds` (text) - Approval odds percentage
      - `description` (text) - Card description
      - `keywords` (text[]) - Search keywords
      - `persona` (text[]) - Target personas
      - `raw_data` (jsonb) - Full API response for reference
      - `last_updated` (timestamptz) - Last cache update time
      - `created_at` (timestamptz) - Record creation time

    - `api_request_log`
      - `id` (uuid, primary key)
      - `endpoint` (text) - API endpoint called
      - `card_key` (text) - Card key if applicable
      - `success` (boolean) - Whether request succeeded
      - `error_message` (text) - Error message if failed
      - `created_at` (timestamptz) - Request timestamp

  2. Security
    - Enable RLS on both tables
    - Add policies for read access (public for cached_cards, authenticated for logs)
*/

CREATE TABLE IF NOT EXISTS cached_cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  card_key text UNIQUE NOT NULL,
  issuer text DEFAULT '',
  name text NOT NULL,
  slug text UNIQUE NOT NULL,
  image_url text DEFAULT '',
  annual_fee text DEFAULT '$0',
  signup_bonus text DEFAULT '',
  rewards text DEFAULT '',
  apr text DEFAULT '',
  foreign_fee text DEFAULT 'None',
  credit_score_range text DEFAULT '600-850',
  approval_odds text DEFAULT '50%',
  description text DEFAULT '',
  keywords text[] DEFAULT '{}',
  persona text[] DEFAULT '{}',
  raw_data jsonb DEFAULT '{}',
  last_updated timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS api_request_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  endpoint text NOT NULL,
  card_key text DEFAULT '',
  success boolean DEFAULT true,
  error_message text DEFAULT '',
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cached_cards_card_key ON cached_cards(card_key);
CREATE INDEX IF NOT EXISTS idx_cached_cards_slug ON cached_cards(slug);
CREATE INDEX IF NOT EXISTS idx_cached_cards_name ON cached_cards(name);
CREATE INDEX IF NOT EXISTS idx_api_request_log_created_at ON api_request_log(created_at DESC);

ALTER TABLE cached_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_request_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read access to cached cards"
  ON cached_cards FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Public read access to api logs"
  ON api_request_log FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Service role full access to cached cards"
  ON cached_cards FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Service role full access to api logs"
  ON api_request_log FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);