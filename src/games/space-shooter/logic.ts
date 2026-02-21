import {
  W, H, PLAYER_W, PLAYER_H, MAX_PARTICLES,
  EnemyKind, PowerUpType,
  type GameState, type Bullet,
  type Star, type Nebula,
} from './types';
import { audio } from '../../lib/audio';

export function createInitialState(): GameState {
  return {
    player: {
      x: W / 2 - PLAYER_W / 2, y: H - 60, w: PLAYER_W, h: PLAYER_H,
      vx: 0, invincibleUntil: 0, shieldActive: false,
      rapidFireUntil: 0, spreadShotUntil: 0,
    },
    playerBullets: [],
    enemyBullets: [],
    enemies: [],
    boss: null,
    powerUps: [],
    particles: [],
    stars: initStars(),
    nebulae: initNebulae(),
    floatingTexts: [],
    flashes: [],
    combo: { count: 0, lastKillFrame: -999 },
    wave: { number: 1, cleared: false, announceTimer: 120, spawned: false, bossAnnounced: false },
    effects: { shakeAmount: 0, flashAlpha: 0 },
    stats: { enemiesKilled: 0, maxCombo: 0 },
    frame: 0,
    running: true,
    lastShot: 0,
    keys: new Set(),
    score: 0,
    lives: 3,
    gameOverCountUp: 0,
    playerTrail: [],
  };
}

function initStars(): Star[][] {
  const layers: Star[][] = [[], [], []];
  const configs = [
    { count: 60, minSpd: 0.2, maxSpd: 0.5, minBri: 0.15, maxBri: 0.35, size: 1 },
    { count: 40, minSpd: 0.6, maxSpd: 1.2, minBri: 0.35, maxBri: 0.6, size: 1.5 },
    { count: 20, minSpd: 1.5, maxSpd: 2.5, minBri: 0.6, maxBri: 0.9, size: 2 },
  ];
  configs.forEach((c, i) => {
    for (let j = 0; j < c.count; j++) {
      layers[i].push({
        x: Math.random() * W,
        y: Math.random() * H,
        speed: c.minSpd + Math.random() * (c.maxSpd - c.minSpd),
        brightness: c.minBri + Math.random() * (c.maxBri - c.minBri),
        size: c.size,
      });
    }
  });
  return layers;
}

function initNebulae(): Nebula[] {
  const nebs: Nebula[] = [];
  const colors = ['rgb(6,182,212)', 'rgb(245,158,11)', 'rgb(16,185,129)', 'rgb(6,182,212)'];
  for (let i = 0; i < 4; i++) {
    nebs.push({
      x: Math.random() * W,
      y: Math.random() * H,
      speed: 0.1 + Math.random() * 0.2,
      radius: 60 + Math.random() * 60,
      color: colors[i],
      alpha: 0.025 + Math.random() * 0.015,
    });
  }
  return nebs;
}

function collides(a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function bulletHitsRect(b: Bullet, r: { x: number; y: number; w: number; h: number }) {
  return b.x > r.x && b.x < r.x + r.w && b.y > r.y && b.y < r.y + r.h;
}

function spawnParticles(s: GameState, x: number, y: number, color: string, count: number, opts?: Partial<{ speed: number; life: number; size: number; gravity: boolean }>) {
  const speed = opts?.speed ?? 4;
  const life = opts?.life ?? 30;
  const size = opts?.size ?? 3;
  const gravity = opts?.gravity ?? false;
  for (let i = 0; i < count; i++) {
    if (s.particles.length >= MAX_PARTICLES) s.particles.shift();
    const angle = Math.random() * Math.PI * 2;
    const spd = (0.5 + Math.random()) * speed;
    s.particles.push({
      x, y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      life: life * (0.7 + Math.random() * 0.6),
      maxLife: life,
      size: size * (0.5 + Math.random()),
      color,
      gravity,
    });
  }
}

function spawnSparks(s: GameState, x: number, y: number, count: number) {
  spawnParticles(s, x, y, '#fef3c7', count, { speed: 6, life: 14, size: 1.5 });
}

function spawnFlash(s: GameState, x: number, y: number) {
  s.flashes.push({ x, y, radius: 5, maxRadius: 25, life: 8 });
}

function addFloatingText(s: GameState, text: string, x: number, y: number, color: string, size = 14) {
  s.floatingTexts.push({ text, x, y, vy: -1.5, life: 50, maxLife: 50, color, size });
}

function spawnPowerUp(s: GameState, x: number, y: number) {
  if (Math.random() > 0.15) return;
  const roll = Math.random();
  let type: PowerUpType;
  if (roll < 0.3) type = PowerUpType.RapidFire;
  else if (roll < 0.55) type = PowerUpType.Shield;
  else if (roll < 0.8) type = PowerUpType.SpreadShot;
  else type = PowerUpType.ScoreBonus;
  s.powerUps.push({ x, y, type, rotation: 0 });
}

type FormationType = 'line' | 'v' | 'diamond' | 'columns';

function getFormation(count: number, type: FormationType): { x: number; y: number }[] {
  const positions: { x: number; y: number }[] = [];
  const spacing = 50;
  const startX = W / 2 - ((count - 1) * spacing) / 2;

  switch (type) {
    case 'line':
      for (let i = 0; i < count; i++) {
        positions.push({ x: Math.max(20, Math.min(W - 50, startX + i * spacing)), y: -30 - Math.random() * 20 });
      }
      break;
    case 'v':
      for (let i = 0; i < count; i++) {
        const half = Math.floor(count / 2);
        const offset = Math.abs(i - half);
        positions.push({ x: Math.max(20, Math.min(W - 50, startX + i * spacing)), y: -30 - offset * 30 });
      }
      break;
    case 'diamond': {
      const rows = Math.ceil(Math.sqrt(count));
      let idx = 0;
      for (let r = 0; r < rows && idx < count; r++) {
        const rowCount = r < rows / 2 ? r + 1 : rows - r;
        const rx = W / 2 - ((rowCount - 1) * spacing) / 2;
        for (let c = 0; c < rowCount && idx < count; c++) {
          positions.push({ x: Math.max(20, Math.min(W - 50, rx + c * spacing)), y: -30 - r * 35 });
          idx++;
        }
      }
      break;
    }
    case 'columns': {
      const cols = 4;
      const colSpacing = (W - 80) / (cols - 1);
      for (let i = 0; i < count; i++) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        positions.push({ x: 40 + col * colSpacing, y: -30 - row * 40 });
      }
      break;
    }
  }
  return positions;
}

function spawnWaveEnemies(s: GameState) {
  const wn = s.wave.number;
  if (wn % 5 === 0) return;

  let count: number;
  if (wn <= 4) count = 6 + wn;
  else if (wn <= 10) count = 10 + Math.floor(wn / 2);
  else count = 12 + Math.floor(wn / 3);
  count = Math.min(count, 20);

  const formations: FormationType[] = ['line', 'v', 'diamond', 'columns'];
  const formation = formations[(wn - 1) % formations.length];
  const positions = getFormation(count, formation);

  for (let i = 0; i < positions.length; i++) {
    let kind: EnemyKind;
    const roll = Math.random();
    if (wn <= 4) {
      kind = roll < 0.6 ? EnemyKind.Scout : EnemyKind.Fighter;
    } else if (wn <= 10) {
      if (roll < 0.35) kind = EnemyKind.Scout;
      else if (roll < 0.65) kind = EnemyKind.Fighter;
      else kind = EnemyKind.Bomber;
    } else {
      if (roll < 0.2) kind = EnemyKind.Scout;
      else if (roll < 0.45) kind = EnemyKind.Fighter;
      else if (roll < 0.7) kind = EnemyKind.Bomber;
      else kind = EnemyKind.Elite;
    }

    const sizes: Record<number, { w: number; h: number }> = {
      [EnemyKind.Scout]: { w: 24, h: 18 },
      [EnemyKind.Fighter]: { w: 30, h: 24 },
      [EnemyKind.Bomber]: { w: 36, h: 30 },
      [EnemyKind.Elite]: { w: 28, h: 22 },
    };
    const hpMap: Record<number, number> = {
      [EnemyKind.Scout]: 1,
      [EnemyKind.Fighter]: 2,
      [EnemyKind.Bomber]: 3,
      [EnemyKind.Elite]: 2,
    };
    const sz = sizes[kind];
    const hp = hpMap[kind];

    s.enemies.push({
      x: positions[i].x - sz.w / 2,
      y: positions[i].y,
      w: sz.w,
      h: sz.h,
      kind,
      hp,
      maxHp: hp,
      phase: Math.random() * Math.PI * 2,
      shootTimer: 60 + Math.floor(Math.random() * 60),
      spawnProgress: 0,
      flashTimer: 0,
    });
  }
}

function spawnBoss(s: GameState) {
  const bossNum = Math.floor(s.wave.number / 5);
  const hp = 30 + bossNum * 20;
  s.boss = {
    x: W / 2 - 60, y: -80, w: 120, h: 60,
    hp, maxHp: hp, displayHp: hp,
    phase: 1, shootTimer: 0, spreadTimer: 0,
    dir: 1, deathTimer: 0, entered: false, targetY: 60,
  };
}

function updatePlayer(s: GameState) {
  const p = s.player;
  let ax = 0;
  if (s.keys.has('ArrowLeft') || s.keys.has('a')) ax -= 0.6;
  if (s.keys.has('ArrowRight') || s.keys.has('d')) ax += 0.6;
  p.vx += ax;
  p.vx *= 0.88;
  if (Math.abs(p.vx) < 0.1) p.vx = 0;
  p.x += p.vx;
  p.x = Math.max(0, Math.min(W - PLAYER_W, p.x));

  s.playerTrail.unshift({ x: p.x, y: p.y, alpha: 1 });
  if (s.playerTrail.length > 6) s.playerTrail.pop();
  for (const t of s.playerTrail) t.alpha *= 0.7;

  if (s.frame % 2 === 0) {
    spawnParticles(s, p.x + PLAYER_W / 2 + (Math.random() - 0.5) * 6, p.y + PLAYER_H + 4, '#f59e0b', 1, { speed: 1, life: 12, size: 1.5, gravity: false });
  }

  const fireCooldown = p.rapidFireUntil > s.frame ? 5 : 10;
  if ((s.keys.has(' ') || s.keys.has('ArrowUp') || s.keys.has('w')) && s.frame - s.lastShot > fireCooldown) {
    const bx = p.x + PLAYER_W / 2;
    const by = p.y - 6;
    if (p.spreadShotUntil > s.frame) {
      const spread = 0.26;
      s.playerBullets.push({ x: bx, y: by, vx: Math.sin(-spread) * 8, vy: -Math.cos(-spread) * 8, isEnemy: false });
      s.playerBullets.push({ x: bx, y: by, vx: 0, vy: -8, isEnemy: false });
      s.playerBullets.push({ x: bx, y: by, vx: Math.sin(spread) * 8, vy: -Math.cos(spread) * 8, isEnemy: false });
    } else {
      s.playerBullets.push({ x: bx, y: by, vx: 0, vy: -8, isEnemy: false });
    }
    s.lastShot = s.frame;
    audio.playClick();
  }
}

function updateBullets(s: GameState) {
  for (let i = s.playerBullets.length - 1; i >= 0; i--) {
    const b = s.playerBullets[i];
    b.x += b.vx;
    b.y += b.vy;
    if (b.y < -10 || b.x < -10 || b.x > W + 10) s.playerBullets.splice(i, 1);
  }
  for (let i = s.enemyBullets.length - 1; i >= 0; i--) {
    const b = s.enemyBullets[i];
    b.x += b.vx;
    b.y += b.vy;
    if (b.y > H + 10 || b.x < -10 || b.x > W + 10) s.enemyBullets.splice(i, 1);
  }
}

function updateEnemies(s: GameState): { scoreGained: number } {
  let scoreGained = 0;
  const wn = s.wave.number;

  for (const e of s.enemies) {
    if (e.spawnProgress < 1) e.spawnProgress += 0.067;
    if (e.flashTimer > 0) e.flashTimer--;

    const baseSpeed = {
      [EnemyKind.Scout]: Math.min(2.0 + wn * 0.1, 4),
      [EnemyKind.Fighter]: Math.min(1.5 + wn * 0.08, 3.5),
      [EnemyKind.Bomber]: Math.min(1.0 + wn * 0.05, 2.5),
      [EnemyKind.Elite]: 1.8,
    }[e.kind];

    switch (e.kind) {
      case EnemyKind.Scout:
        e.y += baseSpeed;
        break;
      case EnemyKind.Fighter:
        e.y += baseSpeed;
        e.x += Math.sin(e.phase + s.frame * 0.04) * 1.5;
        e.x = Math.max(0, Math.min(W - e.w, e.x));
        break;
      case EnemyKind.Bomber:
        e.y += baseSpeed;
        e.shootTimer--;
        if (e.shootTimer <= 0 && e.spawnProgress >= 1) {
          s.enemyBullets.push({ x: e.x + e.w / 2, y: e.y + e.h, vx: 0, vy: 3, isEnemy: true });
          e.shootTimer = 90;
        }
        break;
      case EnemyKind.Elite: {
        e.y += baseSpeed;
        const dx = (s.player.x + PLAYER_W / 2) - (e.x + e.w / 2);
        e.x += Math.sign(dx) * Math.min(1.5, Math.abs(dx) * 0.03);
        e.x = Math.max(0, Math.min(W - e.w, e.x));
        break;
      }
    }
  }

  for (let ei = s.enemies.length - 1; ei >= 0; ei--) {
    const enemy = s.enemies[ei];
    if (enemy.y > H + 30) { s.enemies.splice(ei, 1); continue; }

    let killed = false;
    for (let bi = s.playerBullets.length - 1; bi >= 0; bi--) {
      if (bulletHitsRect(s.playerBullets[bi], enemy)) {
        s.playerBullets.splice(bi, 1);
        enemy.hp--;
        enemy.flashTimer = 3;
        const ecx = enemy.x + enemy.w / 2;
        const ecy = enemy.y + enemy.h / 2;
        spawnSparks(s, ecx, ecy, 4);

        if (enemy.hp <= 0) {
          killed = true;
          const pts = { [EnemyKind.Scout]: 10, [EnemyKind.Fighter]: 20, [EnemyKind.Bomber]: 30, [EnemyKind.Elite]: 25 }[enemy.kind];
          const comboMult = updateCombo(s);
          const totalPts = pts * comboMult;
          scoreGained += totalPts;

          const colors = { [EnemyKind.Scout]: '#f59e0b', [EnemyKind.Fighter]: '#ef4444', [EnemyKind.Bomber]: '#f97316', [EnemyKind.Elite]: '#06b6d4' };
          spawnParticles(s, ecx, ecy, colors[enemy.kind], 12, { speed: 4, life: 30 });
          spawnSparks(s, ecx, ecy, 6);
          spawnFlash(s, ecx, ecy);
          spawnPowerUp(s, ecx, ecy);

          if (comboMult > 1) {
            addFloatingText(s, `+${totalPts} x${s.combo.count}`, ecx, ecy - 10, '#fbbf24', 13);
          } else {
            addFloatingText(s, `+${totalPts}`, ecx, ecy - 10, '#e2e8f0', 12);
          }

          s.stats.enemiesKilled++;
          audio.playExplosion();
          s.enemies.splice(ei, 1);
          break;
        }
        break;
      }
    }

    if (!killed && enemy.y > 0 && collides(enemy, s.player) && s.frame >= s.player.invincibleUntil) {
      hitPlayer(s);
      s.enemies.splice(ei, 1);
    }
  }

  return { scoreGained };
}

function updateCombo(s: GameState): number {
  if (s.frame - s.combo.lastKillFrame < 60) {
    s.combo.count++;
  } else {
    s.combo.count = 1;
  }
  s.combo.lastKillFrame = s.frame;
  if (s.combo.count > s.stats.maxCombo) s.stats.maxCombo = s.combo.count;

  if (s.combo.count >= 3) {
    audio.playCombo(s.combo.count);
  }

  return Math.min(s.combo.count, 8);
}

function hitPlayer(s: GameState) {
  if (s.player.shieldActive) {
    s.player.shieldActive = false;
    spawnParticles(s, s.player.x + PLAYER_W / 2, s.player.y + PLAYER_H / 2, '#10b981', 10, { speed: 3, life: 20 });
    addFloatingText(s, 'SHIELD BROKEN!', s.player.x + PLAYER_W / 2, s.player.y - 20, '#10b981');
    s.effects.shakeAmount = 4;
    return;
  }

  s.lives--;
  s.player.invincibleUntil = s.frame + 90;
  spawnParticles(s, s.player.x + PLAYER_W / 2, s.player.y, '#06b6d4', 15, { speed: 4, life: 25 });
  s.effects.shakeAmount = 8;
  s.effects.flashAlpha = 0.3;

  if (s.lives <= 0) {
    s.running = false;
    audio.playGameOver();
  }
}

function updateBoss(s: GameState): { scoreGained: number } {
  const boss = s.boss;
  if (!boss) return { scoreGained: 0 };
  let scoreGained = 0;

  if (!boss.entered) {
    boss.y += 1.5;
    if (boss.y >= boss.targetY) {
      boss.y = boss.targetY;
      boss.entered = true;
    }
    return { scoreGained: 0 };
  }

  if (boss.deathTimer > 0) {
    boss.deathTimer--;
    if (boss.deathTimer % 5 === 0) {
      const rx = boss.x + Math.random() * boss.w;
      const ry = boss.y + Math.random() * boss.h;
      spawnParticles(s, rx, ry, '#ef4444', 15, { speed: 5, life: 25 });
      spawnFlash(s, rx, ry);
      audio.playExplosion();
    }
    if (boss.deathTimer <= 0) {
      const bossNum = Math.floor(s.wave.number / 5);
      const bonus = 200 + bossNum * 100;
      scoreGained += bonus;
      addFloatingText(s, 'BOSS DEFEATED!', boss.x + boss.w / 2, boss.y, '#fbbf24', 20);
      addFloatingText(s, `+${bonus}`, boss.x + boss.w / 2, boss.y + 30, '#e2e8f0', 16);
      s.effects.shakeAmount = 12;
      s.effects.flashAlpha = 0.5;
      s.boss = null;
      s.wave.cleared = true;
    }
    return { scoreGained };
  }

  const moveSpeed = boss.phase === 2 ? 2.5 : 1.5;
  boss.x += boss.dir * moveSpeed;
  if (boss.x <= 10) boss.dir = 1;
  if (boss.x + boss.w >= W - 10) boss.dir = -1;

  const hpRatio = boss.hp / boss.maxHp;
  if (hpRatio <= 0.5 && boss.phase === 1) {
    boss.phase = 2;
    s.effects.shakeAmount = 6;
    addFloatingText(s, 'PHASE 2!', boss.x + boss.w / 2, boss.y - 30, '#ef4444', 18);
  }

  const shootInterval = boss.phase === 2 ? 30 : 60;
  const spreadInterval = boss.phase === 2 ? 60 : 120;

  boss.shootTimer++;
  boss.spreadTimer++;

  if (boss.shootTimer >= spreadInterval) {
    boss.shootTimer = 0;
    const bcx = boss.x + boss.w / 2;
    const bby = boss.y + boss.h;
    for (const angle of [-0.3, 0, 0.3]) {
      s.enemyBullets.push({ x: bcx, y: bby, vx: Math.sin(angle) * 3, vy: Math.cos(angle) * 3, isEnemy: true });
    }
  }

  if (boss.spreadTimer >= shootInterval) {
    boss.spreadTimer = 0;
    const bcx = boss.x + boss.w / 2;
    const bby = boss.y + boss.h;
    const px = s.player.x + PLAYER_W / 2;
    const py = s.player.y + PLAYER_H / 2;
    const dx = px - bcx;
    const dy = py - bby;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist > 0) {
      s.enemyBullets.push({ x: bcx, y: bby, vx: (dx / dist) * 4, vy: (dy / dist) * 4, isEnemy: true });
    }
  }

  boss.displayHp += (boss.hp - boss.displayHp) * 0.1;

  for (let bi = s.playerBullets.length - 1; bi >= 0; bi--) {
    if (bulletHitsRect(s.playerBullets[bi], boss)) {
      s.playerBullets.splice(bi, 1);
      boss.hp--;
      spawnSparks(s, s.playerBullets[bi]?.x ?? boss.x + boss.w / 2, boss.y + boss.h / 2, 6);

      if (boss.hp <= 0) {
        boss.deathTimer = 30;
        s.enemyBullets.length = 0;
        break;
      }
    }
  }

  return { scoreGained };
}

function checkEnemyBullets(s: GameState) {
  if (s.frame < s.player.invincibleUntil) return;
  for (let i = s.enemyBullets.length - 1; i >= 0; i--) {
    const b = s.enemyBullets[i];
    const p = s.player;
    if (b.x > p.x && b.x < p.x + p.w && b.y > p.y && b.y < p.y + p.h) {
      s.enemyBullets.splice(i, 1);
      hitPlayer(s);
      break;
    }
  }
}

function updatePowerUps(s: GameState): { scoreGained: number } {
  let scoreGained = 0;
  for (let i = s.powerUps.length - 1; i >= 0; i--) {
    const pu = s.powerUps[i];
    pu.y += 1;
    pu.rotation += 0.05;
    if (pu.y > H + 20) { s.powerUps.splice(i, 1); continue; }

    const p = s.player;
    if (pu.x > p.x - 8 && pu.x < p.x + p.w + 8 && pu.y > p.y - 8 && pu.y < p.y + p.h + 8) {
      audio.playPowerUp();
      switch (pu.type) {
        case PowerUpType.RapidFire:
          s.player.rapidFireUntil = s.frame + 480;
          addFloatingText(s, 'RAPID FIRE!', pu.x, pu.y - 10, '#06b6d4');
          break;
        case PowerUpType.Shield:
          s.player.shieldActive = true;
          addFloatingText(s, 'SHIELD UP!', pu.x, pu.y - 10, '#10b981');
          break;
        case PowerUpType.SpreadShot:
          s.player.spreadShotUntil = s.frame + 480;
          addFloatingText(s, 'TRIPLE SHOT!', pu.x, pu.y - 10, '#f59e0b');
          break;
        case PowerUpType.ScoreBonus:
          scoreGained += 50;
          addFloatingText(s, '+50 PTS', pu.x, pu.y - 10, '#e2e8f0');
          break;
      }
      spawnParticles(s, pu.x, pu.y, '#fef3c7', 8, { speed: 3, life: 18 });
      s.powerUps.splice(i, 1);
    }
  }
  return { scoreGained };
}

function updateParticles(s: GameState) {
  for (let i = s.particles.length - 1; i >= 0; i--) {
    const p = s.particles[i];
    p.x += p.vx;
    p.y += p.vy;
    if (p.gravity) p.vy += 0.05;
    p.life--;
    if (p.life <= 0) s.particles.splice(i, 1);
  }

  for (let i = s.flashes.length - 1; i >= 0; i--) {
    const f = s.flashes[i];
    f.radius += (f.maxRadius - 5) / 8;
    f.life--;
    if (f.life <= 0) s.flashes.splice(i, 1);
  }

  for (let i = s.floatingTexts.length - 1; i >= 0; i--) {
    const ft = s.floatingTexts[i];
    ft.y += ft.vy;
    ft.life--;
    if (ft.life <= 0) s.floatingTexts.splice(i, 1);
  }
}

function updateStars(s: GameState) {
  for (let layer = 0; layer < 3; layer++) {
    for (const star of s.stars[layer]) {
      star.y += star.speed;
      if (star.y > H) { star.y = 0; star.x = Math.random() * W; }
    }
  }
  for (const neb of s.nebulae) {
    neb.y += neb.speed;
    if (neb.y - neb.radius > H) { neb.y = -neb.radius; neb.x = Math.random() * W; }
  }
}

function updateEffects(s: GameState) {
  s.effects.shakeAmount *= 0.85;
  if (s.effects.shakeAmount < 0.5) s.effects.shakeAmount = 0;
  s.effects.flashAlpha -= 0.05;
  if (s.effects.flashAlpha < 0) s.effects.flashAlpha = 0;
}

function updateWave(s: GameState) {
  if (s.wave.announceTimer > 0) {
    s.wave.announceTimer--;
    if (s.wave.announceTimer === 0 && !s.wave.spawned) {
      s.wave.spawned = true;
      if (s.wave.number % 5 === 0) {
        spawnBoss(s);
      } else {
        spawnWaveEnemies(s);
      }
    }
    return;
  }

  if (!s.wave.spawned) {
    s.wave.spawned = true;
    if (s.wave.number % 5 === 0) {
      spawnBoss(s);
    } else {
      spawnWaveEnemies(s);
    }
    return;
  }

  const allCleared = s.enemies.length === 0 && s.boss === null;
  if (allCleared && s.wave.spawned) {
    s.wave.number++;
    s.wave.cleared = false;
    s.wave.spawned = false;
    s.wave.announceTimer = 120;
    s.wave.bossAnnounced = false;

    if (s.wave.number % 5 === 0 && !s.wave.bossAnnounced) {
      s.wave.bossAnnounced = true;
      audio.playBossWarning();
    }
  }
}

export function tick(s: GameState): { scoreGained: number; gameOver: boolean } {
  s.frame++;
  let totalScore = 0;

  updatePlayer(s);
  updateBullets(s);

  const enemyResult = updateEnemies(s);
  totalScore += enemyResult.scoreGained;

  const bossResult = updateBoss(s);
  totalScore += bossResult.scoreGained;

  checkEnemyBullets(s);

  const puResult = updatePowerUps(s);
  totalScore += puResult.scoreGained;

  updateParticles(s);
  updateStars(s);
  updateEffects(s);
  updateWave(s);

  s.score += totalScore;

  return { scoreGained: totalScore, gameOver: !s.running };
}
