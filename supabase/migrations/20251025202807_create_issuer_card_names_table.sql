/*
  # Create Issuer Card Names Table

  1. New Tables
    - `issuer_card_names`
      - `id` (uuid, primary key)
      - `issuer_name` (text) - The issuer/bank name
      - `card_name_pattern` (text) - First few words of card name for search
      - `full_card_name` (text) - Complete card name for reference
      - `priority` (integer) - Priority for processing order
      - `is_active` (boolean) - Whether to process this card
      - `last_attempted` (timestamptz) - Last time we tried to fetch this card
      - `card_key` (text, nullable) - Cached card key if found
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Indexes
    - Index on issuer_name for fast filtering
    - Index on is_active for active card queries
    - Index on card_key for lookups

  3. Security
    - Enable RLS on `issuer_card_names` table
    - Add policy for service role to manage card names
*/

CREATE TABLE IF NOT EXISTS issuer_card_names (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  issuer_name text NOT NULL,
  card_name_pattern text NOT NULL,
  full_card_name text NOT NULL,
  priority integer DEFAULT 100,
  is_active boolean DEFAULT true,
  last_attempted timestamptz,
  card_key text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create indexes for fast queries
CREATE INDEX IF NOT EXISTS idx_issuer_card_names_issuer ON issuer_card_names(issuer_name);
CREATE INDEX IF NOT EXISTS idx_issuer_card_names_active ON issuer_card_names(is_active);
CREATE INDEX IF NOT EXISTS idx_issuer_card_names_card_key ON issuer_card_names(card_key);

-- Enable RLS
ALTER TABLE issuer_card_names ENABLE ROW LEVEL SECURITY;

-- Allow service role full access (for scripts)
CREATE POLICY "Service role can manage issuer card names"
  ON issuer_card_names
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Allow authenticated users to read
CREATE POLICY "Authenticated users can read issuer card names"
  ON issuer_card_names
  FOR SELECT
  TO authenticated
  USING (true);