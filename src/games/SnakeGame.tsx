import { useEffect, useRef, useState, useCallback } from 'react';
import type { GameComponentProps } from '../lib/types';
import { audio } from '../lib/audio';

const CELL = 20;
const COLS = 20;
const ROWS = 20;
const W = COLS * CELL;
const H = ROWS * CELL;
const TICK_INITIAL = 120;
const TICK_MIN = 50;

type Dir = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';
type Pos = { x: number; y: number };

function randomFood(snake: Pos[]): Pos {
  let pos: Pos;
  do {
    pos = { x: Math.floor(Math.random() * COLS), y: Math.floor(Math.random() * ROWS) };
  } while (snake.some((s) => s.x === pos.x && s.y === pos.y));
  return pos;
}

export default function SnakeGame({ onScore }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameState, setGameState] = useState<'ready' | 'playing' | 'over'>('ready');
  const [score, setScore] = useState(0);
  const stateRef = useRef({
    snake: [{ x: 10, y: 10 }] as Pos[],
    dir: 'RIGHT' as Dir,
    nextDir: 'RIGHT' as Dir,
    food: { x: 15, y: 10 } as Pos,
    score: 0,
    running: false,
  });
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { snake, food } = stateRef.current;

    ctx.fillStyle = '#0a0e17';
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(6,182,212,0.06)';
    ctx.lineWidth = 0.5;
    for (let x = 0; x <= W; x += CELL) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y <= H; y += CELL) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    ctx.shadowColor = 'rgba(245,158,11,0.6)';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(food.x * CELL + CELL / 2, food.y * CELL + CELL / 2, CELL / 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    snake.forEach((seg, i) => {
      const alpha = 1 - (i / snake.length) * 0.5;
      ctx.shadowColor = `rgba(6,182,212,${alpha * 0.5})`;
      ctx.shadowBlur = i === 0 ? 10 : 4;
      ctx.fillStyle = i === 0 ? '#06b6d4' : `rgba(6,182,212,${alpha})`;
      const pad = i === 0 ? 1 : 2;
      ctx.fillRect(seg.x * CELL + pad, seg.y * CELL + pad, CELL - pad * 2, CELL - pad * 2);
    });
    ctx.shadowBlur = 0;
  }, []);

  const tick = useCallback(() => {
    const s = stateRef.current;
    if (!s.running) return;

    s.dir = s.nextDir;
    const head = { ...s.snake[0] };
    switch (s.dir) {
      case 'UP': head.y--; break;
      case 'DOWN': head.y++; break;
      case 'LEFT': head.x--; break;
      case 'RIGHT': head.x++; break;
    }

    if (head.x < 0 || head.x >= COLS || head.y < 0 || head.y >= ROWS ||
        s.snake.some((seg) => seg.x === head.x && seg.y === head.y)) {
      s.running = false;
      audio.playGameOver();
      setGameState('over');
      onScore(s.score);
      return;
    }

    s.snake.unshift(head);
    if (head.x === s.food.x && head.y === s.food.y) {
      s.score += 10;
      setScore(s.score);
      s.food = randomFood(s.snake);
      audio.playScore();
    } else {
      s.snake.pop();
    }

    draw();
    const speed = Math.max(TICK_MIN, TICK_INITIAL - s.score * 0.8);
    setTimeout(tick, speed);
  }, [draw, onScore]);

  const startGame = useCallback(() => {
    const initial = [{ x: 10, y: 10 }];
    stateRef.current = {
      snake: initial,
      dir: 'RIGHT',
      nextDir: 'RIGHT',
      food: randomFood(initial),
      score: 0,
      running: true,
    };
    setScore(0);
    setGameState('playing');
    draw();
    setTimeout(tick, TICK_INITIAL);
  }, [draw, tick]);

  const handleKey = useCallback((e: KeyboardEvent) => {
    const s = stateRef.current;
    const map: Record<string, Dir> = {
      ArrowUp: 'UP', ArrowDown: 'DOWN', ArrowLeft: 'LEFT', ArrowRight: 'RIGHT',
      w: 'UP', s: 'DOWN', a: 'LEFT', d: 'RIGHT',
      W: 'UP', S: 'DOWN', A: 'LEFT', D: 'RIGHT',
    };
    const dir = map[e.key];
    if (!dir) return;
    e.preventDefault();
    const opp: Record<Dir, Dir> = { UP: 'DOWN', DOWN: 'UP', LEFT: 'RIGHT', RIGHT: 'LEFT' };
    if (dir !== opp[s.dir]) s.nextDir = dir;
  }, []);

  useEffect(() => {
    window.addEventListener('keydown', handleKey);
    draw();
    return () => {
      window.removeEventListener('keydown', handleKey);
      stateRef.current.running = false;
    };
  }, [handleKey, draw]);

  const handleTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touchStart.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStart.current) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStart.current.x;
    const dy = t.clientY - touchStart.current.y;
    touchStart.current = null;
    if (Math.abs(dx) < 20 && Math.abs(dy) < 20) return;
    const s = stateRef.current;
    const opp: Record<Dir, Dir> = { UP: 'DOWN', DOWN: 'UP', LEFT: 'RIGHT', RIGHT: 'LEFT' };
    let dir: Dir;
    if (Math.abs(dx) > Math.abs(dy)) {
      dir = dx > 0 ? 'RIGHT' : 'LEFT';
    } else {
      dir = dy > 0 ? 'DOWN' : 'UP';
    }
    if (dir !== opp[s.dir]) s.nextDir = dir;
  };

  return (
    <div className="game-container">
      <div className="game-hud">
        <span className="game-hud-score">Score: {score}</span>
        <span className="game-hud-hint">
          {gameState === 'ready' ? 'Press Start' : gameState === 'playing' ? 'Arrow keys / WASD' : 'Game Over!'}
        </span>
      </div>
      <canvas
        ref={canvasRef}
        width={W}
        height={H}
        className="game-canvas"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      />
      {gameState !== 'playing' && (
        <div className="game-overlay-center">
          {gameState === 'over' && <p className="game-final-score">Final Score: {score}</p>}
          <button onClick={startGame} className="game-start-btn">
            {gameState === 'over' ? 'Play Again' : 'Start Game'}
          </button>
        </div>
      )}
    </div>
  );
}
