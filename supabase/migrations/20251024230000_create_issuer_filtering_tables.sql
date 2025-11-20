/*
  # Create Issuer Filtering Tables

  1. New Tables
    - `blocked_issuers`
      - `id` (uuid, primary key)
      - `pattern` (text, unique) - Pattern to match against issuer names (e.g., "Credit Union", "FCU")
      - `reason` (text) - Why this issuer is blocked
      - `is_active` (boolean) - Whether this block is currently active
      - `created_at` (timestamptz)

    - `preferred_issuers`
      - `id` (uuid, primary key)
      - `issuer_name` (text, unique) - Full issuer name (e.g., "Chase", "American Express")
      - `has_affiliate_program` (boolean) - Whether they have an affiliate program
      - `priority_score` (integer) - Higher score = higher priority in results (1-100)
      - `notes` (text) - Additional notes about the issuer
      - `created_at` (timestamptz)

  2. Security
    - Enable RLS on both tables
    - Add policies for public read access
    - Add policies for service role full access

  3. Initial Data
    - Populate blocked_issuers with common credit union patterns
    - Populate preferred_issuers with major bank issuers
*/

CREATE TABLE IF NOT EXISTS blocked_issuers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pattern text UNIQUE NOT NULL,
  reason text DEFAULT 'Non-monetizable issuer',
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS preferred_issuers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  issuer_name text UNIQUE NOT NULL,
  has_affiliate_program boolean DEFAULT true,
  priority_score integer DEFAULT 50,
  notes text DEFAULT '',
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_blocked_issuers_is_active ON blocked_issuers(is_active);
CREATE INDEX IF NOT EXISTS idx_preferred_issuers_priority ON preferred_issuers(priority_score DESC);

ALTER TABLE blocked_issuers ENABLE ROW LEVEL SECURITY;
ALTER TABLE preferred_issuers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read access to blocked issuers"
  ON blocked_issuers FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Public read access to preferred issuers"
  ON preferred_issuers FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Service role full access to blocked issuers"
  ON blocked_issuers FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Service role full access to preferred issuers"
  ON preferred_issuers FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

INSERT INTO blocked_issuers (pattern, reason, is_active) VALUES
  ('Credit Union', 'Credit unions typically do not have affiliate programs', true),
  ('Federal Credit Union', 'Credit unions typically do not have affiliate programs', true),
  ('FCU', 'Federal Credit Union abbreviation', true),
  ('CU', 'Credit Union abbreviation (when at end of name)', true),
  ('Community Bank', 'Small regional banks with limited affiliate opportunities', true),
  ('Regional Bank', 'Small regional banks with limited affiliate opportunities', true)
ON CONFLICT (pattern) DO NOTHING;

INSERT INTO preferred_issuers (issuer_name, has_affiliate_program, priority_score, notes) VALUES
  ('Chase', true, 100, 'Major issuer with extensive affiliate program'),
  ('American Express', true, 95, 'Premium cards with high commissions'),
  ('Capital One', true, 90, 'Strong affiliate program'),
  ('Citi', true, 90, 'Major issuer with good affiliate terms'),
  ('Discover', true, 85, 'Good cashback cards with affiliate program'),
  ('Bank of America', true, 80, 'Large issuer with affiliate options'),
  ('Wells Fargo', true, 75, 'Major bank with various card products'),
  ('U.S. Bank', true, 70, 'Solid affiliate program'),
  ('Barclays', true, 70, 'Good travel and co-branded cards'),
  ('Synchrony', true, 65, 'Store cards with affiliate programs')
ON CONFLICT (issuer_name) DO NOTHING;
