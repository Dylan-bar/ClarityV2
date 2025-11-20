/*
  # Add anon SELECT policy for issuer_card_names

  1. Changes
    - Add policy to allow anon role to read issuer card names
    - This is needed for populate scripts that run with anon key
*/

CREATE POLICY "Allow anon to read issuer card names"
  ON issuer_card_names
  FOR SELECT
  TO anon
  USING (true);