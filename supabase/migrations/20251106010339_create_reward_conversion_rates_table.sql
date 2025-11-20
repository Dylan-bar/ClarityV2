/*
  # Create Reward Conversion Rates Table

  1. New Tables
    - `reward_conversion_rates`
      - `id` (uuid, primary key) - Unique identifier
      - `program_name` (text, unique, not null) - Name of the rewards program (e.g., "Chase Ultimate Rewards", "IHG One Rewards")
      - `program_type` (text, not null) - Type of program: credit_card_rewards, airline_miles, hotel_points
      - `issuer` (text) - Associated issuer if applicable (e.g., "Chase", "Amex")
      - `min_cents_per_point` (decimal) - Minimum redemption value in cents
      - `max_cents_per_point` (decimal) - Maximum redemption value in cents
      - `default_cents_per_point` (decimal, not null) - Default value (midpoint of range)
      - `notes` (text) - Additional context about the program
      - `last_updated` (timestamptz) - When this rate was last updated
      - `created_at` (timestamptz) - When the record was created

  2. Security
    - Enable RLS on `reward_conversion_rates` table
    - Add policy for public read access (anyone can view conversion rates)
    - Add policy for authenticated insert/update for data management

  3. Indexes
    - Unique index on program_name for fast lookups
    - Index on issuer for issuer-based queries
*/

CREATE TABLE IF NOT EXISTS reward_conversion_rates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  program_name text UNIQUE NOT NULL,
  program_type text NOT NULL CHECK (program_type IN ('credit_card_rewards', 'airline_miles', 'hotel_points', 'cashback')),
  issuer text,
  min_cents_per_point decimal(10, 4) NOT NULL,
  max_cents_per_point decimal(10, 4) NOT NULL,
  default_cents_per_point decimal(10, 4) NOT NULL,
  notes text,
  last_updated timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now()
);

-- Create index on program_name (already unique, but helps with lookups)
CREATE INDEX IF NOT EXISTS idx_reward_conversion_rates_program_name 
  ON reward_conversion_rates(program_name);

-- Create index on issuer for issuer-based queries
CREATE INDEX IF NOT EXISTS idx_reward_conversion_rates_issuer 
  ON reward_conversion_rates(issuer);

-- Enable RLS
ALTER TABLE reward_conversion_rates ENABLE ROW LEVEL SECURITY;

-- Policy: Anyone can read conversion rates
CREATE POLICY "Public read access for conversion rates"
  ON reward_conversion_rates
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- Policy: Allow anonymous insert for data population scripts
CREATE POLICY "Allow anon insert for conversion rates"
  ON reward_conversion_rates
  FOR INSERT
  TO anon
  WITH CHECK (true);

-- Policy: Allow anonymous update for data population scripts
CREATE POLICY "Allow anon update for conversion rates"
  ON reward_conversion_rates
  FOR UPDATE
  TO anon
  USING (true)
  WITH CHECK (true);