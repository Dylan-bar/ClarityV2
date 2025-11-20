/*
  # Add insert policy for spend_bonus_categories

  1. Security
    - Add policy to allow public insert access for initial data population
    - This will be used by admin scripts to populate category data
*/

CREATE POLICY "Allow insert for initial population"
  ON spend_bonus_categories
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);
