/*
  # Add issuer index for alphabetical sorting

  1. Changes
    - Add index on `issuer` column for efficient sorting
    - This enables fast alphabetical ordering by issuer name
*/

CREATE INDEX IF NOT EXISTS idx_cached_cards_issuer ON cached_cards(issuer);
