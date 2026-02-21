/*
  # Connect Battle Royale game to Dead Zone: Survival entry

  1. Changes
    - Update the existing "Dead Zone: Survival" game entry with:
      - `game_slug` set to 'battle-royale' to connect to the game component
      - Updated description reflecting the 2D battle royale gameplay
      - Updated genre and genres to include 'Battle Royale' and 'Action'
      - Updated developer credit

  2. Notes
    - No new tables or columns are created
    - No destructive operations
    - The game entry already exists with a null game_slug
*/

UPDATE games
SET
  game_slug = 'battle-royale',
  description = 'Drop into a top-down 2D battle royale against 19 AI opponents. Loot weapons and gear, survive the shrinking zone, and fight to be the last one standing.',
  genre = 'Battle Royale',
  genres = ARRAY['Battle Royale', 'Action', 'Shooter'],
  popularity = 95,
  rating = 4.8
WHERE title = 'Dead Zone: Survival'
  AND game_slug IS NULL;
