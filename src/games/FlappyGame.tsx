import { useEffect, useRef, useState, useCallback } from 'react';
import type { GameComponentProps } from '../lib/types';
import { audio } from '../lib/audio';

const W = 400;
const H = 500;
const GRAVITY = 0.4;
const FLAP = -6.5;
const PIPE_W = 52;
const GAP = 140;
const PIPE_SPEED = 2.5;
const BIRD_SIZE = 18;

interface Pipe { x: number; gapY: number; scored: boolean; }
interface Cloud { x: number; y: number; w: number; speed: number; }

export default function FlappyGame({ onScore }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameState, setGameState] = useState<'ready' | 'playing' | 'over'>('ready');
  const [score, setScore] = useState(0);
  const stateRef = useRef({
    birdY: H / 2,
    velocity: 0,
    pipes: [] as Pipe[],
    clouds: [] as Cloud[],
    score: 0,
    frame: 0,
    running: false,
  });

  const initClouds = (): Cloud[] =>
    Array.from({ length: 6 }, () => ({
      x: Math.random() * W * 2,
      y: 30 + Math.random() * 200,
      w: 40 + Math.random() * 60,
      speed: 0.3 + Math.random() * 0.5,
    }));

  const flap = useCallback(() => {
    if (!stateRef.current.running) return;
    stateRef.current.velocity = FLAP;
    audio.playClick();
  }, []);

  const gameLoop = useCallback(() => {
    const s = stateRef.current;
    if (!s.running) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    s.frame++;
    s.velocity += GRAVITY;
    s.birdY += s.velocity;

    if (s.frame % 90 === 0) {
      const gapY = 80 + Math.random() * (H - GAP - 120);
      s.pipes.push({ x: W, gapY, scored: false });
    }

    const speedMul = 1 + s.score * 0.02;
    s.pipes.forEach((p) => { p.x -= PIPE_SPEED * speedMul; });
    s.pipes = s.pipes.filter((p) => p.x > -PIPE_W);

    s.clouds.forEach((c) => {
      c.x -= c.speed;
      if (c.x + c.w < 0) { c.x = W + 20; c.y = 30 + Math.random() * 200; }
    });

    const bx = 80;
    const by = s.birdY;
    let dead = by < 0 || by + BIRD_SIZE > H;

    for (const pipe of s.pipes) {
      if (
        bx + BIRD_SIZE > pipe.x && bx < pipe.x + PIPE_W &&
        (by < pipe.gapY || by + BIRD_SIZE > pipe.gapY + GAP)
      ) {
        dead = true;
      }
      if (!pipe.scored && pipe.x + PIPE_W < bx) {
        pipe.scored = true;
        s.score++;
        setScore(s.score);
        audio.playScore();
      }
    }

    if (dead) {
      s.running = false;
      audio.playGameOver();
      setGameState('over');
      onScore(s.score);
      return;
    }

    ctx.fillStyle = '#0c1220';
    ctx.fillRect(0, 0, W, H);

    s.clouds.forEach((c) => {
      ctx.fillStyle = 'rgba(255,255,255,0.03)';
      ctx.beginPath();
      ctx.ellipse(c.x + c.w / 2, c.y, c.w / 2, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    s.pipes.forEach((pipe) => {
      const grad = ctx.createLinearGradient(pipe.x, 0, pipe.x + PIPE_W, 0);
      grad.addColorStop(0, '#0e7490');
      grad.addColorStop(0.5, '#06b6d4');
      grad.addColorStop(1, '#0e7490');
      ctx.fillStyle = grad;
      ctx.fillRect(pipe.x, 0, PIPE_W, pipe.gapY);
      ctx.fillRect(pipe.x, pipe.gapY + GAP, PIPE_W, H - pipe.gapY - GAP);
      ctx.fillStyle = '#0891b2';
      ctx.fillRect(pipe.x - 4, pipe.gapY - 16, PIPE_W + 8, 16);
      ctx.fillRect(pipe.x - 4, pipe.gapY + GAP, PIPE_W + 8, 16);
    });

    ctx.fillStyle = '#f59e0b';
    ctx.shadowColor = 'rgba(245,158,11,0.5)';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(bx + BIRD_SIZE / 2, by + BIRD_SIZE / 2, BIRD_SIZE / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0a0e17';
    ctx.beginPath();
    ctx.arc(bx + BIRD_SIZE / 2 + 5, by + BIRD_SIZE / 2 - 3, 3, 0, Math.PI * 2);
    ctx.fill();

    requestAnimationFrame(gameLoop);
  }, [onScore]);

  const startGame = useCallback(() => {
    stateRef.current = {
      birdY: H / 2,
      velocity: 0,
      pipes: [],
      clouds: initClouds(),
      score: 0,
      frame: 0,
      running: true,
    };
    setScore(0);
    setGameState('playing');
    requestAnimationFrame(gameLoop);
  }, [gameLoop]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'ArrowUp') {
        e.preventDefault();
        flap();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('keydown', handleKey);
      stateRef.current.running = false;
    };
  }, [flap]);

  return (
    <div className="game-container">
      <div className="game-hud">
        <span className="game-hud-score">Score: {score}</span>
        <span className="game-hud-hint">
          {gameState === 'ready' ? 'Space / Tap to flap' : gameState === 'playing' ? 'Keep flapping!' : 'Game Over!'}
        </span>
      </div>
      <canvas
        ref={canvasRef}
        width={W}
        height={H}
        className="game-canvas"
        onClick={flap}
        onTouchStart={(e) => { e.preventDefault(); flap(); }}
      />
      {gameState !== 'playing' && (
        <div className="game-overlay-center">
          {gameState === 'over' && <p className="game-final-score">Pipes cleared: {score}</p>}
          <button onClick={startGame} className="game-start-btn">
            {gameState === 'over' ? 'Play Again' : 'Start Game'}
          </button>
        </div>
      )}
    </div>
  );
}
