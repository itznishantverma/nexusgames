export interface Game {
  id: string;
  title: string;
  description: string;
  thumbnail_url: string;
  genre: string;
  genres: string[];
  rating: number;
  popularity: number;
  release_date: string;
  developer: string;
  game_slug: string | null;
  created_at: string;
}

export interface GameScore {
  id: string;
  game_id: string;
  player_name: string;
  score: number;
  created_at: string;
}

export type SortOption = 'popularity' | 'rating' | 'release_date' | 'title';

export interface GameComponentProps {
  gameId: string;
  onScore: (score: number) => void;
}
