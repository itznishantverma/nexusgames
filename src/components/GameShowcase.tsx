import { useState, useEffect, useMemo, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import type { Game, SortOption } from '../lib/types';
import Header from './Header';
import FeaturedBanner from './FeaturedBanner';
import FilterBar from './FilterBar';
import GameCard from './GameCard';
import GamePlayerModal from './GamePlayerModal';
import { Loader2 } from 'lucide-react';

export default function GameShowcase() {
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeGenre, setActiveGenre] = useState('All');
  const [sortBy, setSortBy] = useState<SortOption>('popularity');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeGame, setActiveGame] = useState<Game | null>(null);

  useEffect(() => {
    async function fetchGames() {
      const { data } = await supabase
        .from('games')
        .select('*')
        .order('popularity', { ascending: false });
      if (data) setGames(data);
      setLoading(false);
    }
    fetchGames();
  }, []);

  const allGenres = useMemo(() => {
    const genreSet = new Set<string>();
    games.forEach((g) => g.genres.forEach((genre) => genreSet.add(genre)));
    return Array.from(genreSet).sort();
  }, [games]);

  const filteredGames = useMemo(() => {
    let result = games;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (g) =>
          g.title.toLowerCase().includes(q) ||
          g.developer.toLowerCase().includes(q) ||
          g.genres.some((genre) => genre.toLowerCase().includes(q))
      );
    }
    if (activeGenre !== 'All') {
      result = result.filter((g) => g.genres.includes(activeGenre));
    }
    const sorted = [...result];
    switch (sortBy) {
      case 'popularity': sorted.sort((a, b) => b.popularity - a.popularity); break;
      case 'rating': sorted.sort((a, b) => Number(b.rating) - Number(a.rating)); break;
      case 'release_date': sorted.sort((a, b) => new Date(b.release_date).getTime() - new Date(a.release_date).getTime()); break;
      case 'title': sorted.sort((a, b) => a.title.localeCompare(b.title)); break;
    }
    return sorted;
  }, [games, activeGenre, sortBy, searchQuery]);

  const handlePlay = useCallback((game: Game) => setActiveGame(game), []);
  const handleCloseModal = useCallback(() => setActiveGame(null), []);

  const featuredGame = games[0];

  if (loading) {
    return (
      <div className="showcase-loading">
        <Loader2 size={40} className="animate-spin" />
        <span>Loading games...</span>
      </div>
    );
  }

  return (
    <div className="showcase-root">
      <Header />
      {featuredGame && <FeaturedBanner game={featuredGame} onPlay={handlePlay} />}

      <main className="showcase-main">
        <div className="showcase-section-header">
          <h2 className="showcase-section-title">Game Library</h2>
          <p className="showcase-section-subtitle">
            {filteredGames.length} game{filteredGames.length !== 1 ? 's' : ''} available
          </p>
        </div>

        <FilterBar
          genres={allGenres}
          activeGenre={activeGenre}
          onGenreChange={setActiveGenre}
          sortBy={sortBy}
          onSortChange={setSortBy}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
        />

        {filteredGames.length === 0 ? (
          <div className="showcase-empty">
            <p>No games found matching your criteria.</p>
          </div>
        ) : (
          <div className="game-grid">
            {filteredGames.map((game) => (
              <GameCard key={game.id} game={game} onPlay={handlePlay} />
            ))}
          </div>
        )}
      </main>

      <footer className="showcase-footer">
        <p>&copy; 2026 Nexus Games. All rights reserved.</p>
      </footer>

      {activeGame && <GamePlayerModal game={activeGame} onClose={handleCloseModal} />}
    </div>
  );
}
