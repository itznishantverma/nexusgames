/*
  # Create games table

  1. New Tables
    - `games`
      - `id` (uuid, primary key)
      - `title` (text, not null) - The game's display name
      - `description` (text, not null) - Short game description
      - `thumbnail_url` (text, not null) - URL to game screenshot/thumbnail
      - `genre` (text, not null) - Primary genre tag
      - `genres` (text[], default '{}') - Additional genre tags
      - `rating` (numeric(2,1), default 0) - Average rating 0-5
      - `popularity` (integer, default 0) - Popularity score for sorting
      - `release_date` (date, not null) - Game release date
      - `developer` (text, not null) - Developer/studio name
      - `created_at` (timestamptz, default now())

  2. Security
    - Enable RLS on `games` table
    - Add SELECT policy for anonymous users (public game catalog)
*/

CREATE TABLE IF NOT EXISTS games (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL,
  thumbnail_url text NOT NULL,
  genre text NOT NULL,
  genres text[] DEFAULT '{}',
  rating numeric(2,1) DEFAULT 0,
  popularity integer DEFAULT 0,
  release_date date NOT NULL,
  developer text NOT NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE games ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view games"
  ON games
  FOR SELECT
  TO anon, authenticated
  USING (true);
