import { useEffect, useRef, useState, useCallback } from 'react';
import type { GameComponentProps } from '../lib/types';
import { W, H } from './space-shooter/types';
import { createInitialState, tick } from './space-shooter/logic';
import {
  drawBackground, drawPlayer, drawBullets, drawEnemy, drawBoss,
  drawPowerUp, drawParticles, drawFloatingTexts, drawHUD,
  drawWaveAnnouncement, drawVignette, drawGameOver,
} from './space-shooter/render';

export default function SpaceShooter({ onScore }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameState, setGameState] = useState<'ready' | 'playing' | 'over'>('ready');
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const stateRef = useRef(createInitialState());
  const isTouch = useRef(false);

  const gameLoop = useCallback(() => {
    const s = stateRef.current;
    if (!s.running) {
      if (gameState === 'playing') {
        s.gameOverCountUp = Math.min(s.gameOverCountUp + 1, 60);
        const canvas = canvasRef.current;
        if (canvas) {
          const ctx = canvas.getContext('2d');
          if (ctx) {
            drawBackground(ctx, s);
            drawGameOver(ctx, s);
            drawVignette(ctx);
          }
        }
        if (s.gameOverCountUp < 60) {
          requestAnimationFrame(gameLoop);
          return;
        }
        setGameState('over');
        onScore(s.score);
      }
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const result = tick(s);
    if (result.scoreGained > 0) setScore(s.score);
    if (result.gameOver) {
      setLives(s.lives);
      requestAnimationFrame(gameLoop);
      return;
    }
    setLives(s.lives);

    ctx.save();
    if (s.effects.shakeAmount > 0) {
      const ox = (Math.random() - 0.5) * s.effects.shakeAmount * 2;
      const oy = (Math.random() - 0.5) * s.effects.shakeAmount * 2;
      ctx.translate(ox, oy);
    }

    drawBackground(ctx, s);

    for (const e of s.enemies) drawEnemy(ctx, e, s.frame);
    if (s.boss) drawBoss(ctx, s.boss, s.frame);

    drawBullets(ctx, s.playerBullets, false);
    drawBullets(ctx, s.enemyBullets, true);

    for (const pu of s.powerUps) drawPowerUp(ctx, pu, s.frame);

    drawPlayer(ctx, s);
    drawParticles(ctx, s);
    drawFloatingTexts(ctx, s.floatingTexts);

    ctx.restore();

    drawHUD(ctx, s);
    drawWaveAnnouncement(ctx, s);

    if (s.effects.flashAlpha > 0) {
      ctx.fillStyle = `rgba(255,255,255,${s.effects.flashAlpha})`;
      ctx.fillRect(0, 0, W, H);
    }

    drawVignette(ctx);

    if (isTouch.current && s.running) {
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      ctx.fillRect(0, 40, W / 3, H - 40);
      ctx.fillRect(W * 2 / 3, 40, W / 3, H - 40);
    }

    requestAnimationFrame(gameLoop);
  }, [gameState, onScore]);

  const startGame = useCallback(() => {
    const s = createInitialState();
    stateRef.current = s;
    setScore(0);
    setLives(3);
    setGameState('playing');
    requestAnimationFrame(gameLoop);
  }, [gameLoop]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', ' ', 'a', 'd', 'w'].includes(e.key)) {
        e.preventDefault();
        stateRef.current.keys.add(e.key);
      }
    };
    const up = (e: KeyboardEvent) => { stateRef.current.keys.delete(e.key); };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      stateRef.current.running = false;
    };
  }, []);

  useEffect(() => {
    isTouch.current = 'ontouchstart' in window;
  }, []);

  const handleTouchStart = (e: React.TouchEvent) => {
    e.preventDefault();
    isTouch.current = true;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const tx = e.touches[0].clientX - rect.left;
    const scaleX = W / rect.width;
    const nx = tx * scaleX;
    const s = stateRef.current;
    s.keys.delete('ArrowLeft');
    s.keys.delete('ArrowRight');
    if (nx < W / 3) s.keys.add('ArrowLeft');
    else if (nx > W * 2 / 3) s.keys.add('ArrowRight');
    s.keys.add(' ');
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    e.preventDefault();
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const tx = e.touches[0].clientX - rect.left;
    const scaleX = W / rect.width;
    const nx = tx * scaleX;
    const s = stateRef.current;
    s.keys.delete('ArrowLeft');
    s.keys.delete('ArrowRight');
    if (nx < W / 3) s.keys.add('ArrowLeft');
    else if (nx > W * 2 / 3) s.keys.add('ArrowRight');
  };

  const handleTouchEnd = () => {
    const s = stateRef.current;
    s.keys.delete('ArrowLeft');
    s.keys.delete('ArrowRight');
    s.keys.delete(' ');
  };

  return (
    <div className="game-container">
      <div className="game-hud">
        <span className="game-hud-score">Score: {score}</span>
        <span className="game-hud-hint">
          {gameState === 'playing' ? `Lives: ${'♥'.repeat(lives)}` : gameState === 'over' ? 'Game Over!' : isTouch.current ? 'Tap sides to move' : 'Arrows / WASD + Space'}
        </span>
      </div>
      <canvas
        ref={canvasRef}
        width={W}
        height={H}
        className="game-canvas"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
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
