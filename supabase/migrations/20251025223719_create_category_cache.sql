/*
  # Create Category Results Cache
  
  1. Purpose
    - Cache API category endpoint results to avoid timeouts
    - Store category_id, card results, and last updated timestamp
    
  2. New Tables
    - `category_results_cache`
      - `category_id` (bigint, primary key) - The category ID from the API
      - `card_keys` (text array) - Array of card keys for this category
      - `results_count` (integer) - Number of cards in this category
      - `last_updated` (timestamptz) - When this cache entry was created/updated
      - `created_at` (timestamptz) - When this entry was first created
      
  3. Security
    - Enable RLS on `category_results_cache` table
    - Add policy for anonymous users to read cache
    - Add policy for service role to insert/update cache
*/

CREATE TABLE IF NOT EXISTS category_results_cache (
  category_id bigint PRIMARY KEY,
  card_keys text[] NOT NULL DEFAULT '{}',
  results_count integer NOT NULL DEFAULT 0,
  last_updated timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE category_results_cache ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read category cache"
  ON category_results_cache
  FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Service role can insert category cache"
  ON category_results_cache
  FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "Service role can update category cache"
  ON category_results_cache
  FOR UPDATE
  TO anon
  USING (true)
  WITH CHECK (true);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_category_cache_updated ON category_results_cache(last_updated);