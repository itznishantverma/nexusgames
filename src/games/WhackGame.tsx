import { useState, useCallback, useEffect, useRef } from 'react';
import { Target, Skull } from 'lucide-react';
import type { GameComponentProps } from '../lib/types';
import { audio } from '../lib/audio';

const GRID_SIZE = 9;
const GAME_DURATION = 30;
const SPAWN_INTERVAL_MS = 800;
const SHOW_DURATION_MS = 1200;

interface Mole {
  index: number;
  isBad: boolean;
  expiresAt: number;
}

export default function WhackGame({ onScore }: GameComponentProps) {
  const [gameState, setGameState] = useState<'ready' | 'playing' | 'over'>('ready');
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(GAME_DURATION);
  const [moles, setMoles] = useState<Mole[]>([]);
  const [hitCells, setHitCells] = useState<Set<number>>(new Set());
  const scoreRef = useRef(0);
  const gameRef = useRef({ running: false, spawnTimer: 0, tickTimer: 0 });

  const clearTimers = () => {
    clearInterval(gameRef.current.spawnTimer);
    clearInterval(gameRef.current.tickTimer);
  };

  const startGame = useCallback(() => {
    scoreRef.current = 0;
    setScore(0);
    setTimeLeft(GAME_DURATION);
    setMoles([]);
    setHitCells(new Set());
    gameRef.current.running = true;
    setGameState('playing');

    gameRef.current.tickTimer = window.setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          gameRef.current.running = false;
          clearTimers();
          setGameState('over');
          return 0;
        }
        return t - 1;
      });
    }, 1000);

    gameRef.current.spawnTimer = window.setInterval(() => {
      if (!gameRef.current.running) return;
      setMoles((prev) => {
        const now = Date.now();
        const active = prev.filter((m) => m.expiresAt > now);
        const occupied = new Set(active.map((m) => m.index));
        const free: number[] = [];
        for (let i = 0; i < GRID_SIZE; i++) {
          if (!occupied.has(i)) free.push(i);
        }
        if (free.length === 0) return active;
        const idx = free[Math.floor(Math.random() * free.length)];
        const isBad = Math.random() < 0.2;
        return [...active, { index: idx, isBad, expiresAt: now + SHOW_DURATION_MS }];
      });
    }, SPAWN_INTERVAL_MS);
  }, []);

  useEffect(() => {
    if (gameState === 'over') {
      onScore(Math.max(0, scoreRef.current));
    }
  }, [gameState, onScore]);

  useEffect(() => {
    return () => clearTimers();
  }, []);

  useEffect(() => {
    if (gameState !== 'playing') return;
    const id = setInterval(() => {
      setMoles((prev) => prev.filter((m) => m.expiresAt > Date.now()));
    }, 100);
    return () => clearInterval(id);
  }, [gameState]);

  const handleWhack = useCallback((index: number) => {
    if (!gameRef.current.running) return;
    setMoles((prev) => {
      const mole = prev.find((m) => m.index === index);
      if (!mole) return prev;
      if (mole.isBad) {
        scoreRef.current = Math.max(0, scoreRef.current - 15);
        setScore(scoreRef.current);
      } else {
        scoreRef.current += 10;
        setScore(scoreRef.current);
        audio.playScore();
      }
      setHitCells((s) => {
        const next = new Set(s);
        next.add(index);
        setTimeout(() => setHitCells((ss) => { const nn = new Set(ss); nn.delete(index); return nn; }), 200);
        return next;
      });
      return prev.filter((m) => m.index !== index);
    });
  }, []);

  const moleMap = new Map(moles.map((m) => [m.index, m]));

  return (
    <div className="game-container">
      <div className="game-hud">
        <span className="game-hud-score">Score: {score}</span>
        <span className="game-hud-hint">
          {gameState === 'ready' ? 'Tap targets fast!' : gameState === 'playing' ? `Time: ${timeLeft}s` : 'Time\'s up!'}
        </span>
      </div>

      {gameState === 'ready' ? (
        <div className="game-overlay-center">
          <p className="game-final-score">Whack the targets! Avoid red skulls.</p>
          <button onClick={startGame} className="game-start-btn">Start Game</button>
        </div>
      ) : (
        <div className="whack-grid">
          {Array.from({ length: GRID_SIZE }).map((_, i) => {
            const mole = moleMap.get(i);
            const isHit = hitCells.has(i);
            return (
              <button
                key={i}
                className={`whack-hole ${mole ? (mole.isBad ? 'active-bad' : 'active') : ''} ${isHit ? 'hit' : ''}`}
                onClick={() => handleWhack(i)}
                aria-label={mole ? (mole.isBad ? 'Bad target' : 'Target') : 'Empty hole'}
              >
                {mole && (
                  <div className="whack-mole">
                    {mole.isBad ? <Skull size={32} /> : <Target size={32} />}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}

      {gameState === 'over' && (
        <div className="game-overlay-center">
          <p className="game-final-score">Final Score: {score}</p>
          <button onClick={startGame} className="game-start-btn">Play Again</button>
        </div>
      )}
    </div>
  );
}
