/*
  # Enable Fuzzy Search with Trigram Extensions

  1. Extensions
    - Enable pg_trgm extension for trigram-based fuzzy string matching
    - This allows typo-tolerant search using similarity functions
  
  2. Indexes
    - Create GIN index on spend_bonus_categories.category_name using trigram operator class
    - This speeds up fuzzy searches on category names significantly
  
  3. Benefits
    - Handles typos, misspellings, and partial matches
    - Uses Jaccard similarity algorithm for matching
    - Default similarity threshold is 0.3 (customizable)
    - Fast indexed searches instead of sequential scans
*/

-- Enable the pg_trgm extension for trigram-based fuzzy matching
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Create trigram index on category names for fast fuzzy searches
CREATE INDEX IF NOT EXISTS idx_category_name_trgm 
  ON spend_bonus_categories 
  USING GIN (category_name gin_trgm_ops);

-- Create trigram index on category group for broader matching
CREATE INDEX IF NOT EXISTS idx_category_group_trgm 
  ON spend_bonus_categories 
  USING GIN (category_group gin_trgm_ops);

-- Create trigram index on subcategory group
CREATE INDEX IF NOT EXISTS idx_subcategory_group_trgm 
  ON spend_bonus_categories 
  USING GIN (subcategory_group gin_trgm_ops);
