/*
  # Fix RLS for issuer_card_names table

  1. Changes
    - Add policy to allow anon role to insert card names
    - This is needed for import scripts that run with anon key
*/

CREATE POLICY "Allow anon to insert issuer card names"
  ON issuer_card_names
  FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "Allow anon to update issuer card names"
  ON issuer_card_names
  FOR UPDATE
  TO anon
  USING (true)
  WITH CHECK (true);