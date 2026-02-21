/*
  # Add game slugs and scores table

  1. Modified Tables
    - `games`
      - Added `game_slug` (text, nullable, unique) - maps games to playable components

  2. New Tables
    - `game_scores`
      - `id` (uuid, primary key)
      - `game_id` (uuid, FK to games)
      - `player_name` (text, not null)
      - `score` (integer, not null, default 0)
      - `created_at` (timestamptz, default now())

  3. Security
    - Enable RLS on `game_scores`
    - SELECT policy: anyone can read leaderboard
    - INSERT policy: anyone can submit scores

  4. Data Updates
    - Set game_slug for 6 games that will have playable versions
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'games' AND column_name = 'game_slug'
  ) THEN
    ALTER TABLE games ADD COLUMN game_slug text UNIQUE;
  END IF;
END $$;

UPDATE games SET game_slug = 'snake' WHERE title = 'Cyber Nexus' AND game_slug IS NULL;
UPDATE games SET game_slug = 'memory-match' WHERE title = 'Shadow Legends: Reborn' AND game_slug IS NULL;
UPDATE games SET game_slug = 'space-shooter' WHERE title = 'Starfield Odyssey' AND game_slug IS NULL;
UPDATE games SET game_slug = 'flappy' WHERE title = 'Skybound' AND game_slug IS NULL;
UPDATE games SET game_slug = 'whack-a-mole' WHERE title = 'ArcadeBlitz' AND game_slug IS NULL;
UPDATE games SET game_slug = 'slider-puzzle' WHERE title = 'Realm of Ancients' AND game_slug IS NULL;

CREATE TABLE IF NOT EXISTS game_scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id uuid NOT NULL REFERENCES games(id),
  player_name text NOT NULL DEFAULT '',
  score integer NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE game_scores ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read game scores"
  ON game_scores
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Anyone can submit game scores"
  ON game_scores
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    player_name <> '' AND
    score >= 0 AND
    EXISTS (SELECT 1 FROM games WHERE games.id = game_id)
  );
