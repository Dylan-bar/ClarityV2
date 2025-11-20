/*
  # Add Update Policy for Anon Users on Cached Cards
  
  1. Changes
    - Add policy to allow anon users to update cached_cards table
    - This is needed for scripts that generate card descriptions
    
  2. Security
    - Allows anon role to update all cached cards
    - Required for description generation scripts
*/

DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'cached_cards' 
    AND policyname = 'Anon can update cached cards'
  ) THEN
    CREATE POLICY "Anon can update cached cards"
      ON cached_cards FOR UPDATE
      TO anon
      USING (true)
      WITH CHECK (true);
  END IF;
END $$;
