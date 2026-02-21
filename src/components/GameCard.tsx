import { Star, Play, Gamepad2 } from 'lucide-react';
import type { Game } from '../lib/types';
import { gameRegistry } from '../games';

interface GameCardProps {
  game: Game;
  onPlay: (game: Game) => void;
}

export default function GameCard({ game, onPlay }: GameCardProps) {
  const isPlayable = game.game_slug !== null && game.game_slug in gameRegistry;

  return (
    <article className="game-card group" tabIndex={0} aria-label={game.title}>
      <div className="game-card-image">
        <img src={game.thumbnail_url} alt={`${game.title} screenshot`} loading="lazy" />
        {isPlayable && (
          <span className="playable-badge card-badge">
            <Gamepad2 size={12} /> Playable
          </span>
        )}
        <div className="game-card-overlay">
          <button className="game-play-btn" onClick={() => onPlay(game)} aria-label={`Play ${game.title}`}>
            <Play size={24} fill="currentColor" />
            <span>{isPlayable ? 'Play Now' : 'Learn More'}</span>
          </button>
        </div>
      </div>
      <div className="game-card-body">
        <div className="game-card-tags">
          {game.genres.slice(0, 3).map((g) => (
            <span key={g} className="game-tag">{g}</span>
          ))}
        </div>
        <h3 className="game-card-title">{game.title}</h3>
        <p className="game-card-desc">{game.description}</p>
        <div className="game-card-footer">
          <div className="game-rating">
            <Star size={14} fill="currentColor" className="game-star" />
            <span>{Number(game.rating).toFixed(1)}</span>
          </div>
          <span className="game-developer">{game.developer}</span>
        </div>
      </div>
    </article>
  );
}
