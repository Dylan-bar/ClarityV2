/*
  # Create Spend Bonus Categories Table

  1. New Tables
    - `spend_bonus_categories`
      - `id` (uuid, primary key) - Unique identifier for each category entry
      - `category_group` (text) - Top-level category group (e.g., "Travel", "Shopping", "Dining")
      - `subcategory_group` (text) - Subcategory grouping (e.g., "Airfare", "Grocery", "Fast Food")
      - `category_name` (text) - Specific category name (e.g., "Grocery Stores", "Delta Airlines")
      - `category_id` (bigint, unique) - RapidAPI category ID used for lookups
      - `is_all` (boolean) - Whether this represents "All" items in the category
      - `created_at` (timestamptz) - Timestamp of creation

  2. Indexes
    - Index on `category_id` for fast lookups
    - Index on `category_name` for search functionality
    - Index on `category_group` for filtering

  3. Security
    - Enable RLS on `spend_bonus_categories` table
    - Allow public read access (no auth required for category lookups)
*/

CREATE TABLE IF NOT EXISTS spend_bonus_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_group text NOT NULL,
  subcategory_group text NOT NULL,
  category_name text NOT NULL,
  category_id bigint UNIQUE NOT NULL,
  is_all boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- Create indexes for fast lookups
CREATE INDEX IF NOT EXISTS idx_spend_bonus_categories_category_id ON spend_bonus_categories(category_id);
CREATE INDEX IF NOT EXISTS idx_spend_bonus_categories_category_name ON spend_bonus_categories(category_name);
CREATE INDEX IF NOT EXISTS idx_spend_bonus_categories_category_group ON spend_bonus_categories(category_group);

-- Enable Row Level Security
ALTER TABLE spend_bonus_categories ENABLE ROW LEVEL SECURITY;

-- Allow public read access to categories (no authentication required)
CREATE POLICY "Public can view all categories"
  ON spend_bonus_categories
  FOR SELECT
  TO anon, authenticated
  USING (true);
