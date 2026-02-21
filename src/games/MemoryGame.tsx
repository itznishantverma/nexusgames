import { useState, useCallback, useEffect, useRef } from 'react';
import { Sword, Shield, Flame, Crown, Skull, Heart, Star, Zap } from 'lucide-react';
import type { GameComponentProps } from '../lib/types';
import { audio } from '../lib/audio';

const ICONS = [Sword, Shield, Flame, Crown, Skull, Heart, Star, Zap];

interface Card {
  id: number;
  iconIndex: number;
  flipped: boolean;
  matched: boolean;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function buildDeck(): Card[] {
  const pairs = ICONS.map((_, i) => [i, i]).flat();
  return shuffle(pairs).map((iconIndex, id) => ({
    id,
    iconIndex,
    flipped: false,
    matched: false,
  }));
}

export default function MemoryGame({ onScore }: GameComponentProps) {
  const [cards, setCards] = useState<Card[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [startTime, setStartTime] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [gameState, setGameState] = useState<'ready' | 'playing' | 'over'>('ready');
  const timerRef = useRef<ReturnType<typeof setInterval>>();
  const lockRef = useRef(false);

  const startGame = useCallback(() => {
    setCards(buildDeck());
    setSelected([]);
    setMoves(0);
    setElapsed(0);
    setStartTime(Date.now());
    setGameState('playing');
    lockRef.current = false;
  }, []);

  useEffect(() => {
    if (gameState !== 'playing') {
      clearInterval(timerRef.current);
      return;
    }
    timerRef.current = setInterval(() => {
      setElapsed(Math.floor((Date.now() - startTime) / 1000));
    }, 500);
    return () => clearInterval(timerRef.current);
  }, [gameState, startTime]);

  const handleFlip = useCallback((id: number) => {
    if (lockRef.current) return;
    const card = cards.find((c) => c.id === id);
    if (!card || card.flipped || card.matched) return;

    audio.playClick();
    const next = cards.map((c) => (c.id === id ? { ...c, flipped: true } : c));
    setCards(next);
    const newSelected = [...selected, id];
    setSelected(newSelected);

    if (newSelected.length === 2) {
      lockRef.current = true;
      setMoves((m) => m + 1);
      const [a, b] = newSelected.map((sid) => next.find((c) => c.id === sid)!);
      if (a.iconIndex === b.iconIndex) {
        audio.playScore();
        const matched = next.map((c) =>
          c.id === a.id || c.id === b.id ? { ...c, matched: true } : c
        );
        setCards(matched);
        setSelected([]);
        lockRef.current = false;
        if (matched.every((c) => c.matched)) {
          const finalMoves = moves + 1;
          const finalTime = Math.floor((Date.now() - startTime) / 1000);
          const score = Math.max(100, 1000 - finalMoves * 20 - finalTime * 5);
          setGameState('over');
          onScore(score);
        }
      } else {
        setTimeout(() => {
          setCards((prev) =>
            prev.map((c) =>
              c.id === a.id || c.id === b.id ? { ...c, flipped: false } : c
            )
          );
          setSelected([]);
          lockRef.current = false;
        }, 700);
      }
    }
  }, [cards, selected, moves, startTime, onScore]);

  const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  return (
    <div className="game-container">
      <div className="game-hud">
        <span className="game-hud-score">Moves: {moves}</span>
        <span className="game-hud-hint">
          {gameState === 'ready' ? 'Match all pairs!' : gameState === 'playing' ? formatTime(elapsed) : 'Complete!'}
        </span>
      </div>

      {gameState === 'ready' ? (
        <div className="game-overlay-center">
          <p className="game-final-score">Match all card pairs</p>
          <button onClick={startGame} className="game-start-btn">Start Game</button>
        </div>
      ) : (
        <div className="memory-grid">
          {cards.map((card) => {
            const Icon = ICONS[card.iconIndex];
            return (
              <button
                key={card.id}
                className={`memory-card ${card.flipped || card.matched ? 'flipped' : ''} ${card.matched ? 'matched' : ''}`}
                onClick={() => handleFlip(card.id)}
                aria-label={card.flipped || card.matched ? `Card ${card.iconIndex}` : 'Hidden card'}
              >
                <div className="memory-card-inner">
                  <div className="memory-card-back">?</div>
                  <div className="memory-card-front">
                    <Icon size={28} />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {gameState === 'over' && (
        <div className="game-overlay-center">
          <p className="game-final-score">Completed in {moves} moves ({formatTime(elapsed)})</p>
          <button onClick={startGame} className="game-start-btn">Play Again</button>
        </div>
      )}
    </div>
  );
}
