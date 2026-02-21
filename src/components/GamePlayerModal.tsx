import { useState, useCallback } from 'react';
import { X, Gamepad2 } from 'lucide-react';
import type { Game } from '../lib/types';
import { supabase } from '../lib/supabase';
import { gameRegistry } from '../games';
import Leaderboard from './Leaderboard';

interface GamePlayerModalProps {
  game: Game;
  onClose: () => void;
}

export default function GamePlayerModal({ game, onClose }: GamePlayerModalProps) {
  const [finalScore, setFinalScore] = useState<number | null>(null);
  const [playerName, setPlayerName] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const GameComponent = game.game_slug ? gameRegistry[game.game_slug] : null;

  const handleScore = useCallback((score: number) => {
    setFinalScore(score);
    setSubmitted(false);
    setPlayerName('');
  }, []);

  const handleSubmit = async () => {
    if (!playerName.trim() || finalScore === null || submitting) return;
    setSubmitting(true);
    await supabase.from('game_scores').insert({
      game_id: game.id,
      player_name: playerName.trim(),
      score: finalScore,
    });
    setSubmitted(true);
    setSubmitting(false);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-container" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-group">
            <Gamepad2 size={20} className="modal-title-icon" />
            <h2 className="modal-title">{game.title}</h2>
            {game.game_slug && <span className="playable-badge">Playable</span>}
          </div>
          <button onClick={onClose} className="modal-close" aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          <div className="modal-game-area">
            {GameComponent ? (
              <GameComponent gameId={game.id} onScore={handleScore} />
            ) : (
              <div className="modal-coming-soon">
                <img src={game.thumbnail_url} alt={game.title} className="coming-soon-img" />
                <div className="coming-soon-overlay">
                  <Gamepad2 size={48} />
                  <h3>Coming Soon</h3>
                  <p>This game is currently in development.</p>
                </div>
              </div>
            )}
          </div>

          <div className="modal-sidebar">
            {finalScore !== null && !submitted && (
              <div className="score-submit">
                <p className="score-submit-label">Your Score: <strong>{finalScore}</strong></p>
                <input
                  type="text"
                  placeholder="Enter your name"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  className="score-input"
                  maxLength={20}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleSubmit(); }}
                />
                <button
                  onClick={handleSubmit}
                  className="score-submit-btn"
                  disabled={!playerName.trim() || submitting}
                >
                  {submitting ? 'Saving...' : 'Submit Score'}
                </button>
              </div>
            )}
            {submitted && (
              <div className="score-submitted">Score saved!</div>
            )}
            <Leaderboard gameId={game.id} currentScore={submitted ? finalScore ?? undefined : undefined} />
          </div>
        </div>
      </div>
    </div>
  );
}
