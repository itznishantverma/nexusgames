import { Play, Star, TrendingUp } from 'lucide-react';
import type { Game } from '../lib/types';

interface FeaturedBannerProps {
  game: Game;
  onPlay: (game: Game) => void;
}

export default function FeaturedBanner({ game, onPlay }: FeaturedBannerProps) {
  return (
    <section className="featured-banner" aria-label="Featured game">
      <div className="featured-bg">
        <img src={game.thumbnail_url} alt="" aria-hidden="true" />
        <div className="featured-gradient" />
      </div>
      <div className="featured-content">
        <div className="featured-badge">
          <TrendingUp size={14} />
          <span>Featured</span>
        </div>
        <h2 className="featured-title">{game.title}</h2>
        <p className="featured-desc">{game.description}</p>
        <div className="featured-meta">
          <div className="featured-rating">
            <Star size={16} fill="currentColor" />
            <span>{Number(game.rating).toFixed(1)}</span>
          </div>
          <span className="featured-developer">by {game.developer}</span>
          <div className="featured-tags">
            {game.genres.map((g) => (
              <span key={g} className="featured-tag">{g}</span>
            ))}
          </div>
        </div>
        <button className="featured-play-btn" onClick={() => onPlay(game)} aria-label={`Play ${game.title}`}>
          <Play size={20} fill="currentColor" />
          <span>Play Now</span>
        </button>
      </div>
    </section>
  );
}
