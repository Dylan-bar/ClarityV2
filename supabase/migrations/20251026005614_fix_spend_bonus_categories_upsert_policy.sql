/*
  # Fix spend_bonus_categories upsert policy

  1. Changes
    - Add UPDATE policy to allow upsert operations
    - Maintain existing INSERT policy
  
  2. Security
    - Allows anonymous and authenticated users to update categories
    - Needed for populating/updating category data from API
*/

CREATE POLICY "Allow update for category population"
  ON spend_bonus_categories
  FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);
