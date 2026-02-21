import { useEffect, useRef, useState, useCallback } from 'react';
import type { GameComponentProps } from '../lib/types';
import { audio } from '../lib/audio';
import { CANVAS_W, CANVAS_H, type GameState } from './battle-royale/types';
import { initGame, tick, calculateScore } from './battle-royale/logic';
import { drawFrame, drawGameOver, drawDropping } from './battle-royale/render';

export default function BattleRoyale({ onScore }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<GameState | null>(null);
  const rafRef = useRef<number>(0);
  const [gamePhase, setGamePhase] = useState<'ready' | 'dropping' | 'playing' | 'over'>('ready');
  const [score, setScore] = useState(0);
  const [difficulty, setDifficulty] = useState(1);
  const [kills, setKills] = useState(0);
  const [alive, setAlive] = useState(20);
  const dropStartRef = useRef(0);
  const touchMoveRef = useRef<{ id: number; startX: number; startY: number } | null>(null);
  const touchAimRef = useRef<{ id: number; startX: number; startY: number } | null>(null);

  const startGame = useCallback(() => {
    const s = initGame(difficulty);
    s.phase = 'dropping';
    stateRef.current = s;
    dropStartRef.current = Date.now();
    setGamePhase('dropping');
    setKills(0);
    setAlive(s.alive);
    audio.playClick();
  }, [difficulty]);

  const gameLoop = useCallback(() => {
    const s = stateRef.current;
    if (!s) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (s.phase === 'dropping') {
      const elapsed = Date.now() - dropStartRef.current;
      const progress = Math.min(1, elapsed / 2000);
      drawDropping(ctx, s, progress);

      if (progress >= 1) {
        s.phase = 'playing';
        s.startTime = Date.now();
        setGamePhase('playing');
      }
      rafRef.current = requestAnimationFrame(gameLoop);
      return;
    }

    if (s.phase === 'playing') {
      const result = tick(s);
      setKills(s.player.kills);
      setAlive(s.alive);

      drawFrame(ctx, s);

      if (result.gameOver) {
        s.phase = 'over';
        setGamePhase('over');
        const finalScore = calculateScore(s);
        setScore(finalScore);
        drawGameOver(ctx, s);

        if (result.win) {
          audio.playScore();
        } else {
          audio.playGameOver();
        }

        onScore(finalScore);
        return;
      }
    }

    if (s.phase === 'over') {
      drawFrame(ctx, s);
      drawGameOver(ctx, s);
      return;
    }

    rafRef.current = requestAnimationFrame(gameLoop);
  }, [onScore]);

  useEffect(() => {
    if (gamePhase === 'dropping' || gamePhase === 'playing') {
      rafRef.current = requestAnimationFrame(gameLoop);
    }
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [gamePhase, gameLoop]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const s = stateRef.current;
      if (!s) return;
      const key = e.key;
      if (['w', 'a', 's', 'd', 'W', 'A', 'S', 'D', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'e', 'E', 'r', 'R', 'f', 'F', '1', '2'].includes(key)) {
        e.preventDefault();
        s.input.keys.add(key);
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      const s = stateRef.current;
      if (!s) return;
      s.input.keys.delete(e.key);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (!s || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    s.input.mouseX = mx;
    s.input.mouseY = my;
    s.player.aimAngle = Math.atan2(my - CANVAS_H / 2, mx - CANVAS_W / 2);
  }, []);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    const s = stateRef.current;
    if (!s) return;
    if (e.button === 0) s.input.mouseDown = true;
  }, []);

  const handleMouseUp = useCallback((e: React.MouseEvent) => {
    const s = stateRef.current;
    if (!s) return;
    if (e.button === 0) s.input.mouseDown = false;
  }, []);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    e.preventDefault();
    const s = stateRef.current;
    if (!s || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();

    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      const tx = t.clientX - rect.left;

      if (tx < CANVAS_W / 2 && !touchMoveRef.current) {
        touchMoveRef.current = { id: t.identifier, startX: t.clientX, startY: t.clientY };
      } else if (tx >= CANVAS_W / 2 && !touchAimRef.current) {
        touchAimRef.current = { id: t.identifier, startX: t.clientX, startY: t.clientY };
        s.input.touchFire = true;
      }
    }
  }, []);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    e.preventDefault();
    const s = stateRef.current;
    if (!s) return;

    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];

      if (touchMoveRef.current && t.identifier === touchMoveRef.current.id) {
        const dx = t.clientX - touchMoveRef.current.startX;
        const dy = t.clientY - touchMoveRef.current.startY;
        const len = Math.hypot(dx, dy);
        const maxDist = 40;
        if (len > 5) {
          const clamped = Math.min(len, maxDist) / maxDist;
          s.input.touchMove = { x: (dx / len) * clamped, y: (dy / len) * clamped };
        } else {
          s.input.touchMove = null;
        }
      }

      if (touchAimRef.current && t.identifier === touchAimRef.current.id) {
        const dx = t.clientX - touchAimRef.current.startX;
        const dy = t.clientY - touchAimRef.current.startY;
        if (Math.hypot(dx, dy) > 5) {
          s.input.touchAim = { x: dx, y: dy };
          s.player.aimAngle = Math.atan2(dy, dx);
        }
      }
    }
  }, []);

  const handleTouchEnd = useCallback((e: React.TouchEvent) => {
    e.preventDefault();
    const s = stateRef.current;
    if (!s) return;

    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (touchMoveRef.current && t.identifier === touchMoveRef.current.id) {
        touchMoveRef.current = null;
        s.input.touchMove = null;
      }
      if (touchAimRef.current && t.identifier === touchAimRef.current.id) {
        touchAimRef.current = null;
        s.input.touchFire = false;
        s.input.touchAim = null;
      }
    }
  }, []);

  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
  }, []);

  return (
    <div className="game-container">
      {gamePhase === 'playing' && (
        <div className="game-hud">
          <span className="game-hud-score">Kills: {kills}</span>
          <span className="game-hud-hint">{alive} Alive</span>
        </div>
      )}

      <canvas
        ref={canvasRef}
        width={CANVAS_W}
        height={CANVAS_H}
        className="game-canvas br-canvas"
        onMouseMove={handleMouseMove}
        onMouseDown={handleMouseDown}
        onMouseUp={handleMouseUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onContextMenu={handleContextMenu}
      />

      {gamePhase === 'ready' && (
        <div className="game-overlay-center">
          <h2 className="br-title">DEAD ZONE</h2>
          <p className="br-subtitle">2D Battle Royale</p>

          <div className="br-controls-info">
            <div className="br-control-row">
              <span className="br-key">WASD</span> Move
            </div>
            <div className="br-control-row">
              <span className="br-key">Mouse</span> Aim & Shoot
            </div>
            <div className="br-control-row">
              <span className="br-key">E</span> Pick Up
              <span className="br-key">R</span> Reload
            </div>
            <div className="br-control-row">
              <span className="br-key">F</span> Heal
              <span className="br-key">1/2</span> Swap Weapon
            </div>
          </div>

          <div className="br-difficulty">
            {(['Easy', 'Normal', 'Hard'] as const).map((label, i) => (
              <button
                key={label}
                className={`br-diff-btn ${difficulty === i ? 'br-diff-active' : ''}`}
                onClick={() => setDifficulty(i)}
              >
                {label}
              </button>
            ))}
          </div>

          <button onClick={startGame} className="game-start-btn">
            DROP IN
          </button>
        </div>
      )}

      {gamePhase === 'over' && (
        <div className="game-overlay-center">
          <p className="br-score-label">Score: {score}</p>
          <button onClick={startGame} className="game-start-btn">
            PLAY AGAIN
          </button>
        </div>
      )}
    </div>
  );
}
