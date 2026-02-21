import { useState, useCallback, useRef, useEffect } from 'react';
import type { GameComponentProps } from '../lib/types';
import { audio } from '../lib/audio';

const SIZE = 4;
const TOTAL = SIZE * SIZE;

function isSolvable(tiles: number[]): boolean {
  let inv = 0;
  const flat = tiles.filter((t) => t !== 0);
  for (let i = 0; i < flat.length; i++) {
    for (let j = i + 1; j < flat.length; j++) {
      if (flat[i] > flat[j]) inv++;
    }
  }
  const emptyRow = Math.floor(tiles.indexOf(0) / SIZE);
  if (SIZE % 2 === 1) return inv % 2 === 0;
  return (inv + emptyRow) % 2 === 1;
}

function shuffleTiles(): number[] {
  let tiles: number[];
  do {
    tiles = Array.from({ length: TOTAL }, (_, i) => i);
    for (let i = tiles.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
    }
  } while (!isSolvable(tiles) || isSolved(tiles));
  return tiles;
}

function isSolved(tiles: number[]): boolean {
  for (let i = 0; i < TOTAL - 1; i++) {
    if (tiles[i] !== i + 1) return false;
  }
  return tiles[TOTAL - 1] === 0;
}

export default function SliderPuzzle({ onScore }: GameComponentProps) {
  const [tiles, setTiles] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [gameState, setGameState] = useState<'ready' | 'playing' | 'over'>('ready');
  const [startTime, setStartTime] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval>>();

  const startGame = useCallback(() => {
    setTiles(shuffleTiles());
    setMoves(0);
    setElapsed(0);
    setStartTime(Date.now());
    setGameState('playing');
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

  const handleClick = useCallback((index: number) => {
    if (gameState !== 'playing') return;
    const emptyIdx = tiles.indexOf(0);
    const eRow = Math.floor(emptyIdx / SIZE);
    const eCol = emptyIdx % SIZE;
    const tRow = Math.floor(index / SIZE);
    const tCol = index % SIZE;

    const isAdjacent =
      (Math.abs(eRow - tRow) === 1 && eCol === tCol) ||
      (Math.abs(eCol - tCol) === 1 && eRow === tRow);

    if (!isAdjacent) return;

    audio.playClick();
    const next = [...tiles];
    [next[emptyIdx], next[index]] = [next[index], next[emptyIdx]];
    setTiles(next);
    const newMoves = moves + 1;
    setMoves(newMoves);

    if (isSolved(next)) {
      const finalTime = Math.floor((Date.now() - startTime) / 1000);
      const score = Math.max(100, 2000 - newMoves * 10 - finalTime * 5);
      audio.playScore();
      setGameState('over');
      onScore(score);
    }
  }, [tiles, moves, gameState, startTime, onScore]);

  const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  return (
    <div className="game-container">
      <div className="game-hud">
        <span className="game-hud-score">Moves: {moves}</span>
        <span className="game-hud-hint">
          {gameState === 'ready' ? 'Arrange 1-15 in order' : gameState === 'playing' ? formatTime(elapsed) : 'Solved!'}
        </span>
      </div>

      {gameState === 'ready' ? (
        <div className="game-overlay-center">
          <p className="game-final-score">Slide tiles to arrange 1-15</p>
          <button onClick={startGame} className="game-start-btn">Start Game</button>
        </div>
      ) : (
        <div className="slider-grid">
          {tiles.map((num, i) => (
            <button
              key={i}
              className={`slider-tile ${num === 0 ? 'empty' : ''} ${
                gameState === 'over' ? 'solved' : ''
              }`}
              onClick={() => handleClick(i)}
              disabled={num === 0}
              aria-label={num === 0 ? 'Empty space' : `Tile ${num}`}
            >
              {num !== 0 && num}
            </button>
          ))}
        </div>
      )}

      {gameState === 'over' && (
        <div className="game-overlay-center">
          <p className="game-final-score">Solved in {moves} moves ({formatTime(elapsed)})</p>
          <button onClick={startGame} className="game-start-btn">Play Again</button>
        </div>
      )}
    </div>
  );
}
