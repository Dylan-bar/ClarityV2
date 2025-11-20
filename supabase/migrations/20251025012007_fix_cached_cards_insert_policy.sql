/*
  # Fix RLS Policy for Cached Cards

  ## Problem
  API routes were unable to insert cards into cached_cards table because
  RLS only allowed SELECT for anon role and ALL for service_role.
  
  ## Solution
  Add INSERT, UPDATE policies for anon role to allow API routes to cache cards.
  
  ## Changes
  - Add policy allowing anon role to INSERT into cached_cards
  - Add policy allowing anon role to UPDATE cached_cards
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'cached_cards' 
    AND policyname = 'Allow anon to insert cached cards'
  ) THEN
    CREATE POLICY "Allow anon to insert cached cards"
      ON cached_cards
      FOR INSERT
      TO anon
      WITH CHECK (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'cached_cards' 
    AND policyname = 'Allow anon to update cached cards'
  ) THEN
    CREATE POLICY "Allow anon to update cached cards"
      ON cached_cards
      FOR UPDATE
      TO anon
      USING (true)
      WITH CHECK (true);
  END IF;
END $$;
