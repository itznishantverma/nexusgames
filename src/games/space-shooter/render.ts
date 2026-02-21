import {
  W, H, PLAYER_W, PLAYER_H,
  EnemyKind, PowerUpType,
  type GameState, type Enemy, type Boss, type Bullet, type PowerUp, type FloatingText,
} from './types';

export function drawBackground(ctx: CanvasRenderingContext2D, s: GameState) {
  ctx.fillStyle = '#0a0e17';
  ctx.fillRect(0, 0, W, H);

  for (const neb of s.nebulae) {
    const grad = ctx.createRadialGradient(neb.x, neb.y, 0, neb.x, neb.y, neb.radius);
    grad.addColorStop(0, neb.color.replace(')', `,${neb.alpha})`).replace('rgb', 'rgba'));
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.fillRect(neb.x - neb.radius, neb.y - neb.radius, neb.radius * 2, neb.radius * 2);
  }

  for (let layer = 0; layer < 3; layer++) {
    for (const star of s.stars[layer]) {
      ctx.fillStyle = `rgba(255,255,255,${star.brightness})`;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawPlayer(ctx: CanvasRenderingContext2D, s: GameState) {
  const p = s.player;

  if (s.frame < p.invincibleUntil && s.frame % 6 < 3) return;

  for (let i = s.playerTrail.length - 1; i >= 0; i--) {
    const t = s.playerTrail[i];
    ctx.globalAlpha = t.alpha * 0.3;
    ctx.fillStyle = '#06b6d4';
    ctx.beginPath();
    ctx.moveTo(t.x + PLAYER_W / 2, p.y);
    ctx.lineTo(t.x + 4, p.y + PLAYER_H);
    ctx.lineTo(t.x + PLAYER_W - 4, p.y + PLAYER_H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.shadowColor = 'rgba(6,182,212,0.5)';
  ctx.shadowBlur = 10;

  ctx.fillStyle = '#06b6d4';
  ctx.beginPath();
  ctx.moveTo(p.x + PLAYER_W / 2, p.y);
  ctx.lineTo(p.x + 3, p.y + PLAYER_H);
  ctx.lineTo(p.x + PLAYER_W / 2 - 4, p.y + PLAYER_H - 3);
  ctx.lineTo(p.x + PLAYER_W / 2, p.y + PLAYER_H - 6);
  ctx.lineTo(p.x + PLAYER_W / 2 + 4, p.y + PLAYER_H - 3);
  ctx.lineTo(p.x + PLAYER_W - 3, p.y + PLAYER_H);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#0ea5e9';
  ctx.beginPath();
  ctx.moveTo(p.x - 4, p.y + PLAYER_H - 2);
  ctx.lineTo(p.x + 6, p.y + 8);
  ctx.lineTo(p.x + 6, p.y + PLAYER_H);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(p.x + PLAYER_W + 4, p.y + PLAYER_H - 2);
  ctx.lineTo(p.x + PLAYER_W - 6, p.y + 8);
  ctx.lineTo(p.x + PLAYER_W - 6, p.y + PLAYER_H);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#67e8f9';
  ctx.beginPath();
  ctx.arc(p.x + PLAYER_W / 2, p.y + 8, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  const flameH = 8 + Math.random() * 8;
  const cx = p.x + PLAYER_W / 2;
  const by = p.y + PLAYER_H;
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.moveTo(cx - 5, by);
  ctx.lineTo(cx, by + flameH);
  ctx.lineTo(cx + 5, by);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.moveTo(cx - 3, by);
  ctx.lineTo(cx, by + flameH * 0.6);
  ctx.lineTo(cx + 3, by);
  ctx.closePath();
  ctx.fill();

  if (p.shieldActive) {
    ctx.save();
    ctx.strokeStyle = 'rgba(16,185,129,0.5)';
    ctx.lineWidth = 2;
    const angle = (s.frame * 2) * Math.PI / 180;
    const scx = p.x + PLAYER_W / 2;
    const scy = p.y + PLAYER_H / 2;
    const r = 20;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = angle + (i * Math.PI * 2) / 6;
      const px = scx + Math.cos(a) * r;
      const py = scy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }
}

export function drawBullets(ctx: CanvasRenderingContext2D, bullets: Bullet[], isEnemy: boolean) {
  for (const b of bullets) {
    if (isEnemy) {
      ctx.save();
      ctx.shadowColor = 'rgba(245,158,11,0.8)';
      ctx.shadowBlur = 6;
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      ctx.save();
      ctx.shadowColor = 'rgba(6,182,212,0.8)';
      ctx.shadowBlur = 6;
      ctx.fillStyle = '#06b6d4';
      ctx.fillRect(b.x - 2, b.y - 5, 4, 10);
      ctx.strokeStyle = 'rgba(6,182,212,0.3)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x - b.vx * 2, b.y - b.vy * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}

const ENEMY_COLORS: Record<number, { fill: string; glow: string }> = {
  [EnemyKind.Scout]: { fill: '#f59e0b', glow: 'rgba(245,158,11,0.5)' },
  [EnemyKind.Fighter]: { fill: '#ef4444', glow: 'rgba(239,68,68,0.5)' },
  [EnemyKind.Bomber]: { fill: '#f97316', glow: 'rgba(249,115,22,0.5)' },
  [EnemyKind.Elite]: { fill: '#06b6d4', glow: 'rgba(6,182,212,0.5)' },
};

export function drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy, frame: number) {
  const scale = Math.min(e.spawnProgress, 1);
  const alpha = scale;
  if (alpha <= 0) return;

  ctx.save();
  ctx.globalAlpha = alpha;

  if (e.flashTimer > 0) {
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(255,255,255,0.8)';
  } else {
    const c = ENEMY_COLORS[e.kind];
    ctx.fillStyle = c.fill;
    ctx.shadowColor = c.glow;
  }
  ctx.shadowBlur = 6;

  const cx = e.x + e.w / 2;
  const cy = e.y + e.h / 2;

  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.translate(-cx, -cy);

  switch (e.kind) {
    case EnemyKind.Scout: {
      ctx.beginPath();
      ctx.moveTo(cx, e.y + e.h);
      ctx.lineTo(e.x + 4, e.y + 4);
      ctx.lineTo(cx, e.y);
      ctx.lineTo(e.x + e.w - 4, e.y + 4);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case EnemyKind.Fighter: {
      ctx.beginPath();
      ctx.moveTo(cx, e.y + e.h);
      ctx.lineTo(e.x - 2, e.y + e.h * 0.4);
      ctx.lineTo(e.x + 4, e.y);
      ctx.lineTo(e.x + e.w - 4, e.y);
      ctx.lineTo(e.x + e.w + 2, e.y + e.h * 0.4);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case EnemyKind.Bomber: {
      ctx.beginPath();
      ctx.moveTo(cx, e.y + e.h);
      ctx.lineTo(e.x, e.y + e.h * 0.5);
      ctx.lineTo(e.x + 6, e.y);
      ctx.lineTo(e.x + e.w - 6, e.y);
      ctx.lineTo(e.x + e.w, e.y + e.h * 0.5);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case EnemyKind.Elite: {
      ctx.strokeStyle = e.flashTimer > 0 ? '#ffffff' : '#06b6d4';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, e.y + e.h);
      ctx.lineTo(e.x + 2, e.y + e.h * 0.3);
      ctx.lineTo(cx, e.y);
      ctx.lineTo(e.x + e.w - 2, e.y + e.h * 0.3);
      ctx.closePath();
      ctx.stroke();

      const pulseAlpha = 0.15 + Math.sin(frame * 0.1) * 0.1;
      ctx.fillStyle = `rgba(6,182,212,${pulseAlpha})`;
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

export function drawBoss(ctx: CanvasRenderingContext2D, boss: Boss, frame: number) {
  if (boss.deathTimer > 0) return;

  const cx = boss.x + boss.w / 2;
  const pulse = 8 + Math.sin(frame * 0.08) * 8;
  const inPhase2 = boss.phase === 2;

  ctx.save();
  ctx.shadowColor = inPhase2 ? 'rgba(239,68,68,0.8)' : 'rgba(239,68,68,0.5)';
  ctx.shadowBlur = pulse;
  ctx.fillStyle = inPhase2 ? '#dc2626' : '#ef4444';

  ctx.beginPath();
  ctx.moveTo(cx, boss.y);
  ctx.lineTo(boss.x - 10, boss.y + boss.h * 0.4);
  ctx.lineTo(boss.x, boss.y + boss.h);
  ctx.lineTo(boss.x + boss.w * 0.3, boss.y + boss.h * 0.7);
  ctx.lineTo(cx, boss.y + boss.h);
  ctx.lineTo(boss.x + boss.w * 0.7, boss.y + boss.h * 0.7);
  ctx.lineTo(boss.x + boss.w, boss.y + boss.h);
  ctx.lineTo(boss.x + boss.w + 10, boss.y + boss.h * 0.4);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = inPhase2 ? '#fca5a5' : '#f87171';
  ctx.beginPath();
  ctx.arc(cx, boss.y + boss.h * 0.35, 8, 0, Math.PI * 2);
  ctx.fill();

  if (inPhase2) {
    ctx.strokeStyle = 'rgba(252,165,165,0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, boss.y + boss.h * 0.35, 12 + Math.sin(frame * 0.15) * 3, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();

  const barW = 100;
  const barH = 6;
  const barX = cx - barW / 2;
  const barY = boss.y - 14;
  const ratio = boss.displayHp / boss.maxHp;

  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.fillRect(barX, barY, barW, barH);

  let barColor = '#10b981';
  if (ratio < 0.3) barColor = '#ef4444';
  else if (ratio < 0.6) barColor = '#f59e0b';

  ctx.fillStyle = barColor;
  ctx.fillRect(barX, barY, barW * Math.max(ratio, 0), barH);

  if (ratio < 0.3 && frame % 20 < 10) {
    ctx.fillStyle = 'rgba(239,68,68,0.3)';
    ctx.fillRect(barX, barY, barW * Math.max(ratio, 0), barH);
  }
}

export function drawPowerUp(ctx: CanvasRenderingContext2D, pu: PowerUp, frame: number) {
  const size = 8;
  const cx = pu.x;
  const cy = pu.y;

  const colors: Record<number, string> = {
    [PowerUpType.RapidFire]: '#06b6d4',
    [PowerUpType.Shield]: '#10b981',
    [PowerUpType.SpreadShot]: '#f59e0b',
    [PowerUpType.ScoreBonus]: '#e2e8f0',
  };
  const letters: Record<number, string> = {
    [PowerUpType.RapidFire]: 'R',
    [PowerUpType.Shield]: 'S',
    [PowerUpType.SpreadShot]: 'T',
    [PowerUpType.ScoreBonus]: '+',
  };

  const color = colors[pu.type];
  const letter = letters[pu.type];

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(pu.rotation);
  ctx.shadowColor = color;
  ctx.shadowBlur = 8 + Math.sin(frame * 0.1) * 4;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size, 0);
  ctx.lineTo(0, size);
  ctx.lineTo(-size, 0);
  ctx.closePath();
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.fillStyle = '#0a0e17';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.rotate(-pu.rotation);
  ctx.fillText(letter, 0, 1);
  ctx.restore();
}

export function drawParticles(ctx: CanvasRenderingContext2D, s: GameState) {
  for (const p of s.particles) {
    const alpha = p.life / p.maxLife;
    const sz = p.size * (p.life / p.maxLife);
    if (sz <= 0) continue;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, sz, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  for (const f of s.flashes) {
    const alpha = f.life / 8;
    ctx.globalAlpha = alpha * 0.6;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawFloatingTexts(ctx: CanvasRenderingContext2D, texts: FloatingText[]) {
  for (const ft of texts) {
    const alpha = ft.life / ft.maxLife;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = ft.color;
    ctx.font = `bold ${ft.size}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.globalAlpha = 1;
}

export function drawHUD(ctx: CanvasRenderingContext2D, s: GameState) {
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fillRect(0, 0, W, 36);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`SCORE: ${s.score}`, 12, 24);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`WAVE ${s.wave.number}`, W / 2, 24);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#ef4444';
  ctx.font = '14px sans-serif';
  let hearts = '';
  for (let i = 0; i < s.lives; i++) hearts += '\u2665 ';
  ctx.fillText(hearts.trim(), W - 12, 24);

  if (s.combo.count >= 3 && s.frame - s.combo.lastKillFrame < 60) {
    const pulse = 1 + Math.sin(s.frame * 0.2) * 0.1;
    ctx.save();
    ctx.fillStyle = '#fbbf24';
    ctx.font = `bold ${Math.round(13 * pulse)}px sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText(`x${s.combo.count}`, 12, 52);
    ctx.restore();
  }

  const barY = 42;
  const indicators: { color: string; until: number }[] = [];
  if (s.player.rapidFireUntil > s.frame) indicators.push({ color: '#06b6d4', until: s.player.rapidFireUntil });
  if (s.player.spreadShotUntil > s.frame) indicators.push({ color: '#f59e0b', until: s.player.spreadShotUntil });

  for (let i = 0; i < indicators.length; i++) {
    const ind = indicators[i];
    const ix = W - 20 - i * 20;
    const remaining = (ind.until - s.frame) / 480;
    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ix, barY, 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = ind.color;
    ctx.beginPath();
    ctx.arc(ix, barY, 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * remaining);
    ctx.stroke();
    ctx.fillStyle = ind.color;
    ctx.beginPath();
    ctx.arc(ix, barY, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawWaveAnnouncement(ctx: CanvasRenderingContext2D, s: GameState) {
  const timer = s.wave.announceTimer;
  if (timer <= 0) return;

  let alpha: number;
  if (timer > 90) alpha = (120 - timer) / 30;
  else if (timer > 30) alpha = 1;
  else alpha = timer / 30;
  alpha = Math.max(0, Math.min(1, alpha));

  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 36px sans-serif';
  ctx.textAlign = 'center';

  const isBoss = s.wave.number % 5 === 0;
  const text = isBoss ? 'BOSS INCOMING!' : `WAVE ${s.wave.number}`;
  ctx.fillText(text, W / 2, H / 2 - 20);

  if (isBoss) {
    ctx.fillStyle = '#ef4444';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('PREPARE YOURSELF', W / 2, H / 2 + 16);
  }

  ctx.globalAlpha = 1;
}

export function drawVignette(ctx: CanvasRenderingContext2D) {
  const grad = ctx.createRadialGradient(W / 2, H / 2, W * 0.3, W / 2, H / 2, W * 0.85);
  grad.addColorStop(0, 'transparent');
  grad.addColorStop(1, 'rgba(0,0,0,0.4)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
}

export function drawGameOver(ctx: CanvasRenderingContext2D, s: GameState) {
  ctx.fillStyle = 'rgba(10,14,23,0.7)';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 32px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GAME OVER', W / 2, 200);

  const progress = Math.min(s.gameOverCountUp / 60, 1);
  const lines = [
    `Score: ${Math.round(s.score * progress)}`,
    `Waves Survived: ${Math.round(s.wave.number * progress)}`,
    `Enemies Destroyed: ${Math.round(s.stats.enemiesKilled * progress)}`,
    `Best Combo: x${Math.round(s.stats.maxCombo * progress)}`,
  ];

  ctx.font = '14px sans-serif';
  ctx.fillStyle = '#94a3b8';
  lines.forEach((line, i) => {
    ctx.fillText(line, W / 2, 250 + i * 26);
  });
}
