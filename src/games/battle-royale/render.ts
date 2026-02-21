import {
  CANVAS_W,
  CANVAS_H,
  WORLD_SIZE,
  PLAYER_RADIUS,
  TOTAL_PLAYERS,
  LootKind,
  MedType,
  type GameState,
  type Player,
  type Vec2,
} from './types';
import { getWeaponDef, getWeaponColor, getAmmoColor } from './weapons';

const HEAL_TIMES: Record<MedType, number> = {
  [MedType.Bandage]: 120,
  [MedType.FirstAid]: 240,
  [MedType.MedKit]: 360,
};

function worldToScreen(wx: number, wy: number, cam: Vec2): Vec2 {
  return {
    x: wx - cam.x + CANVAS_W / 2,
    y: wy - cam.y + CANVAS_H / 2,
  };
}

function isOnScreen(sx: number, sy: number, margin: number = 40): boolean {
  return sx > -margin && sx < CANVAS_W + margin && sy > -margin && sy < CANVAS_H + margin;
}

export function drawFrame(ctx: CanvasRenderingContext2D, s: GameState) {
  const cam = s.camera;

  ctx.fillStyle = '#2d4a2e';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  drawTerrain(ctx, s, cam);
  drawRoads(ctx, s, cam);
  drawWater(ctx, s, cam);
  drawBuildingFloors(ctx, s, cam);
  drawGroundLoot(ctx, s, cam);
  drawRocks(ctx, s, cam);

  for (const bot of s.bots) {
    if (bot.alive) drawCharacter(ctx, bot, cam, false);
  }
  if (s.player.alive) drawCharacter(ctx, s.player, cam, true);

  drawBuildingWalls(ctx, s, cam);
  drawTreeCanopies(ctx, s, cam);
  drawProjectiles(ctx, s, cam);
  drawParticles(ctx, s, cam);
  drawZoneOverlay(ctx, s, cam);

  if (s.player.alive) {
    drawDamageIndicator(ctx, s);
  }

  drawHUD(ctx, s);
  drawMinimap(ctx, s);
  drawKillFeed(ctx, s);
}

function drawTerrain(ctx: CanvasRenderingContext2D, _s: GameState, cam: Vec2) {
  const gridSize = 80;
  const startX = Math.floor((cam.x - CANVAS_W / 2) / gridSize) * gridSize;
  const startY = Math.floor((cam.y - CANVAS_H / 2) / gridSize) * gridSize;

  ctx.strokeStyle = 'rgba(60,90,50,0.3)';
  ctx.lineWidth = 0.5;

  for (let wx = startX; wx < cam.x + CANVAS_W / 2 + gridSize; wx += gridSize) {
    const sc = worldToScreen(wx, 0, cam);
    ctx.beginPath();
    ctx.moveTo(sc.x, 0);
    ctx.lineTo(sc.x, CANVAS_H);
    ctx.stroke();
  }
  for (let wy = startY; wy < cam.y + CANVAS_H / 2 + gridSize; wy += gridSize) {
    const sc = worldToScreen(0, wy, cam);
    ctx.beginPath();
    ctx.moveTo(0, sc.y);
    ctx.lineTo(CANVAS_W, sc.y);
    ctx.stroke();
  }

  const border = worldToScreen(0, 0, cam);
  const borderEnd = worldToScreen(WORLD_SIZE, WORLD_SIZE, cam);
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 3;
  ctx.strokeRect(border.x, border.y, borderEnd.x - border.x, borderEnd.y - border.y);
}

function drawRoads(ctx: CanvasRenderingContext2D, s: GameState, cam: Vec2) {
  ctx.strokeStyle = '#5a5549';
  ctx.lineCap = 'round';
  for (const road of s.map.roads) {
    const a = worldToScreen(road.x1, road.y1, cam);
    const b = worldToScreen(road.x2, road.y2, cam);
    ctx.lineWidth = road.width;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();

    ctx.strokeStyle = '#4a4539';
    ctx.lineWidth = road.width * 0.15;
    ctx.setLineDash([10, 15]);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#5a5549';
  }
}

function drawWater(ctx: CanvasRenderingContext2D, s: GameState, cam: Vec2) {
  for (const wz of s.map.waterZones) {
    const sc = worldToScreen(wz.x, wz.y, cam);
    ctx.fillStyle = 'rgba(30,80,140,0.5)';
    ctx.fillRect(sc.x, sc.y, wz.w, wz.h);

    const waveOffset = Math.sin(s.frame * 0.03) * 3;
    ctx.strokeStyle = 'rgba(100,180,255,0.3)';
    ctx.lineWidth = 1;
    for (let wy = 0; wy < wz.h; wy += 20) {
      ctx.beginPath();
      ctx.moveTo(sc.x, sc.y + wy + waveOffset);
      ctx.lineTo(sc.x + wz.w, sc.y + wy - waveOffset);
      ctx.stroke();
    }
  }
}

function drawBuildingFloors(ctx: CanvasRenderingContext2D, s: GameState, cam: Vec2) {
  for (const b of s.map.buildings) {
    const sc = worldToScreen(b.x, b.y, cam);
    if (!isOnScreen(sc.x + b.w / 2, sc.y + b.h / 2, b.w)) continue;

    ctx.fillStyle = '#3d3529';
    ctx.fillRect(sc.x, sc.y, b.w, b.h);

    ctx.fillStyle = '#352e22';
    ctx.fillRect(sc.x + 3, sc.y + 3, b.w - 6, b.h - 6);
  }
}

function drawBuildingWalls(ctx: CanvasRenderingContext2D, s: GameState, cam: Vec2) {
  ctx.strokeStyle = '#8a7d6b';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';

  for (const b of s.map.buildings) {
    const bsc = worldToScreen(b.x + b.w / 2, b.y + b.h / 2, cam);
    if (!isOnScreen(bsc.x, bsc.y, b.w + 40)) continue;

    for (const wall of b.walls) {
      const a = worldToScreen(wall.x1, wall.y1, cam);
      const e = worldToScreen(wall.x2, wall.y2, cam);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(e.x, e.y);
      ctx.stroke();
    }

    for (const door of b.doorways) {
      const dsc = worldToScreen(door.x, door.y, cam);
      ctx.fillStyle = '#4a4030';
      ctx.fillRect(dsc.x - 6, dsc.y - 6, 12, 12);
    }
  }
}

function drawGroundLoot(ctx: CanvasRenderingContext2D, s: GameState, cam: Vec2) {
  for (const item of s.loot) {
    const sc = worldToScreen(item.x, item.y, cam);
    if (!isOnScreen(sc.x, sc.y)) continue;

    let color = '#94a3b8';
    let size = 5;

    switch (item.kind) {
      case LootKind.Weapon:
        color = item.weaponDefIndex !== undefined ? getWeaponColor(getWeaponDef(item.weaponDefIndex).tier) : '#94a3b8';
        size = 7;
        break;
      case LootKind.Ammo:
        color = item.ammoType ? getAmmoColor(item.ammoType) : '#94a3b8';
        size = 4;
        break;
      case LootKind.Armor:
        color = '#3b82f6';
        size = 6;
        break;
      case LootKind.Helmet:
        color = '#6366f1';
        size = 5;
        break;
      case LootKind.Backpack:
        color = '#8b5cf6';
        size = 5;
        break;
      case LootKind.Med:
        color = '#10b981';
        size = 5;
        break;
    }

    const pulse = 0.8 + Math.sin(s.frame * 0.08 + item.id) * 0.2;
    ctx.shadowColor = color;
    ctx.shadowBlur = 6 * pulse;
    ctx.fillStyle = color;

    if (item.kind === LootKind.Weapon) {
      ctx.fillRect(sc.x - size, sc.y - size * 0.4, size * 2, size * 0.8);
    } else {
      ctx.beginPath();
      ctx.arc(sc.x, sc.y, size * pulse, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
  }
}

function drawRocks(ctx: CanvasRenderingContext2D, s: GameState, cam: Vec2) {
  for (const rock of s.map.rocks) {
    const sc = worldToScreen(rock.x, rock.y, cam);
    if (!isOnScreen(sc.x, sc.y, rock.radius + 10)) continue;

    ctx.fillStyle = '#5a5548';
    ctx.beginPath();
    ctx.arc(sc.x, sc.y, rock.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#6b6558';
    ctx.beginPath();
    ctx.arc(sc.x - rock.radius * 0.2, sc.y - rock.radius * 0.2, rock.radius * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTreeCanopies(ctx: CanvasRenderingContext2D, s: GameState, cam: Vec2) {
  for (const tree of s.map.trees) {
    const sc = worldToScreen(tree.x, tree.y, cam);
    if (!isOnScreen(sc.x, sc.y, tree.radius * 2 + 10)) continue;

    const playerDist = Math.hypot(s.player.x - tree.x, s.player.y - tree.y);
    const alpha = playerDist < tree.radius * 2 ? 0.35 : 0.85;

    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#1a5c2a';
    ctx.beginPath();
    ctx.arc(sc.x, sc.y, tree.radius * 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#237536';
    ctx.beginPath();
    ctx.arc(sc.x - 3, sc.y - 3, tree.radius * 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function drawCharacter(ctx: CanvasRenderingContext2D, p: Player, cam: Vec2, isPlayer: boolean) {
  const sc = worldToScreen(p.x, p.y, cam);
  if (!isOnScreen(sc.x, sc.y, PLAYER_RADIUS + 20)) return;

  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(sc.x + 2, sc.y + 3, PLAYER_RADIUS, PLAYER_RADIUS * 0.6, 0, 0, Math.PI * 2);
  ctx.fill();

  const bodyColor = isPlayer ? '#06b6d4' : '#e05555';
  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.arc(sc.x, sc.y, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = isPlayer ? '#0891b2' : '#b33a3a';
  ctx.lineWidth = 2;
  ctx.stroke();

  if (p.inventory.armorTier > 0) {
    ctx.strokeStyle = p.inventory.armorTier >= 3 ? '#f59e0b' : p.inventory.armorTier >= 2 ? '#06b6d4' : '#94a3b8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sc.x, sc.y, PLAYER_RADIUS + 3, -Math.PI * 0.6, Math.PI * 0.6);
    ctx.stroke();
  }

  const w = p.inventory.weapons[p.inventory.activeSlot];
  if (w) {
    const def = getWeaponDef(w.defIndex);
    const gunLen = 10 + def.range / 60;
    const gx = sc.x + Math.cos(p.aimAngle) * (PLAYER_RADIUS + 2);
    const gy = sc.y + Math.sin(p.aimAngle) * (PLAYER_RADIUS + 2);
    const gex = gx + Math.cos(p.aimAngle) * gunLen;
    const gey = gy + Math.sin(p.aimAngle) * gunLen;

    ctx.strokeStyle = '#4a4a4a';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gex, gey);
    ctx.stroke();
  } else {
    const dx = sc.x + Math.cos(p.aimAngle) * PLAYER_RADIUS;
    const dy = sc.y + Math.sin(p.aimAngle) * PLAYER_RADIUS;
    ctx.fillStyle = isPlayer ? '#0891b2' : '#b33a3a';
    ctx.beginPath();
    ctx.arc(dx, dy, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  if (p.health < p.maxHealth) {
    const barW = 28;
    const barH = 3;
    const barX = sc.x - barW / 2;
    const barY = sc.y - PLAYER_RADIUS - 10;
    const pct = p.health / p.maxHealth;

    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);

    ctx.fillStyle = pct > 0.5 ? '#10b981' : pct > 0.25 ? '#f59e0b' : '#ef4444';
    ctx.fillRect(barX, barY, barW * pct, barH);
  }

  if (!isPlayer) {
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = '9px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(p.name, sc.x, sc.y - PLAYER_RADIUS - 14);
  }
}

function drawProjectiles(ctx: CanvasRenderingContext2D, s: GameState, cam: Vec2) {
  for (const proj of s.projectiles) {
    const sc = worldToScreen(proj.x, proj.y, cam);
    if (!isOnScreen(sc.x, sc.y)) continue;

    const tailX = sc.x - (proj.vx / Math.hypot(proj.vx, proj.vy)) * 8;
    const tailY = sc.y - (proj.vy / Math.hypot(proj.vx, proj.vy)) * 8;

    ctx.strokeStyle = proj.color;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(sc.x, sc.y);
    ctx.stroke();

    ctx.shadowColor = proj.color;
    ctx.shadowBlur = 4;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(sc.x, sc.y, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
}

function drawParticles(ctx: CanvasRenderingContext2D, s: GameState, cam: Vec2) {
  for (const part of s.particles) {
    const sc = worldToScreen(part.x, part.y, cam);
    if (!isOnScreen(sc.x, sc.y)) continue;

    const alpha = part.life / part.maxLife;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = part.color;
    ctx.beginPath();
    ctx.arc(sc.x, sc.y, part.size * alpha, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawZoneOverlay(ctx: CanvasRenderingContext2D, s: GameState, cam: Vec2) {
  const z = s.zone;
  const center = worldToScreen(z.cx, z.cy, cam);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, CANVAS_W, CANVAS_H);
  ctx.arc(center.x, center.y, z.radius, 0, Math.PI * 2, true);
  ctx.fillStyle = 'rgba(30,100,200,0.18)';
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = 'rgba(60,140,255,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(center.x, center.y, z.radius, 0, Math.PI * 2);
  ctx.stroke();

  if (!z.shrinking && z.phase < 5) {
    const next = worldToScreen(z.nextCx, z.nextCy, cam);
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(next.x, next.y, z.nextRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawDamageIndicator(ctx: CanvasRenderingContext2D, s: GameState) {
  const p = s.player;
  const elapsed = s.frame - p.lastDamageTime;
  if (elapsed > 40 || elapsed < 0) return;

  const alpha = 1 - elapsed / 40;
  const angle = p.lastDamageAngle;
  const cx = CANVAS_W / 2;
  const cy = CANVAS_H / 2;
  const dist = 100;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);

  ctx.fillStyle = `rgba(239,68,68,${alpha * 0.6})`;
  ctx.beginPath();
  ctx.moveTo(dist - 10, -15);
  ctx.lineTo(dist + 10, 0);
  ctx.lineTo(dist - 10, 15);
  ctx.closePath();
  ctx.fill();

  ctx.restore();

  const d = Math.hypot(p.x - s.zone.cx, p.y - s.zone.cy);
  if (d > s.zone.radius) {
    const zoneAlpha = Math.min(0.3, (d - s.zone.radius) / 200);
    ctx.fillStyle = `rgba(30,100,200,${zoneAlpha})`;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  }
}

function drawHUD(ctx: CanvasRenderingContext2D, s: GameState) {
  const p = s.player;

  const hpW = 160;
  const hpH = 10;
  const hpX = CANVAS_W / 2 - hpW / 2;
  const hpY = CANVAS_H - 50;

  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(hpX - 2, hpY - 2, hpW + 4, hpH + 4);

  const hpPct = Math.max(0, p.health / p.maxHealth);
  ctx.fillStyle = hpPct > 0.5 ? '#10b981' : hpPct > 0.25 ? '#f59e0b' : '#ef4444';
  ctx.fillRect(hpX, hpY, hpW * hpPct, hpH);

  if (p.armor > 0) {
    const armorY = hpY - 10;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(hpX - 2, armorY - 2, hpW + 4, 6);
    const armorMax = p.inventory.armorTier * 50;
    const armorPct = armorMax > 0 ? p.armor / armorMax : 0;
    ctx.fillStyle = '#3b82f6';
    ctx.fillRect(hpX, armorY, hpW * armorPct, 4);
  }

  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.ceil(p.health)} HP`, CANVAS_W / 2, hpY + hpH + 14);

  const w = p.inventory.weapons[p.inventory.activeSlot];
  if (w) {
    const def = getWeaponDef(w.defIndex);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(CANVAS_W - 155, CANVAS_H - 55, 150, 50);

    ctx.fillStyle = getWeaponColor(def.tier);
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(def.name, CANVAS_W - 12, CANVAS_H - 35);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '11px monospace';
    const reserve = p.inventory.ammo[def.ammoType];
    ctx.fillText(`${w.currentAmmo} / ${reserve}`, CANVAS_W - 12, CANVAS_H - 18);

    if (w.reloading) {
      const pct = 1 - w.reloadTimer / (def.reloadTime / 16.67);
      ctx.fillStyle = 'rgba(6,182,212,0.4)';
      ctx.fillRect(CANVAS_W - 155, CANVAS_H - 8, 150 * pct, 3);
    }
  }

  if (p.healingMed) {
    const totalTime = HEAL_TIMES[p.healingMed];
    const pct = 1 - p.healTimer / totalTime;
    const barW = 100;
    const barX = CANVAS_W / 2 - barW / 2;
    const barY = CANVAS_H / 2 + 40;

    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(barX - 2, barY - 2, barW + 4, 10);
    ctx.fillStyle = '#10b981';
    ctx.fillRect(barX, barY, barW * pct, 6);

    ctx.fillStyle = '#10b981';
    ctx.font = '10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`Healing...`, CANVAS_W / 2, barY - 6);
  }

  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(5, 5, 90, 50);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 18px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`${s.alive}`, 14, 30);
  ctx.font = '9px monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('ALIVE', 14, 44);

  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(5, 60, 90, 30);
  ctx.fillStyle = '#f59e0b';
  ctx.font = 'bold 14px monospace';
  ctx.fillText(`${p.kills}`, 14, 80);
  ctx.font = '9px monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('KILLS', 48, 80);

  const zoneTimer = Math.max(0, Math.ceil(s.zone.timer / 60));
  if (s.zone.timer > 0 && !s.zone.shrinking) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(CANVAS_W / 2 - 45, 5, 90, 22);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`Zone ${s.zone.phase + 1}: ${zoneTimer}s`, CANVAS_W / 2, 21);
  } else if (s.zone.shrinking) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(CANVAS_W / 2 - 50, 5, 100, 22);
    ctx.fillStyle = '#ef4444';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    const pulse = Math.sin(s.frame * 0.1) * 0.3 + 0.7;
    ctx.globalAlpha = pulse;
    ctx.fillText('ZONE CLOSING', CANVAS_W / 2, 21);
    ctx.globalAlpha = 1;
  }

  ctx.textAlign = 'left';

  const slotY = CANVAS_H - 55;
  for (let i = 0; i < 2; i++) {
    const slotX = 5 + i * 38;
    const isActive = i === p.inventory.activeSlot;

    ctx.fillStyle = isActive ? 'rgba(6,182,212,0.3)' : 'rgba(0,0,0,0.5)';
    ctx.fillRect(slotX, slotY, 34, 34);
    ctx.strokeStyle = isActive ? '#06b6d4' : '#334155';
    ctx.lineWidth = 1;
    ctx.strokeRect(slotX, slotY, 34, 34);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '8px monospace';
    ctx.fillText(`${i + 1}`, slotX + 2, slotY + 10);

    const weapon = p.inventory.weapons[i];
    if (weapon) {
      const wd = getWeaponDef(weapon.defIndex);
      ctx.fillStyle = getWeaponColor(wd.tier);
      ctx.font = '8px monospace';
      ctx.fillText(wd.name.slice(0, 4), slotX + 3, slotY + 24);
    }
  }
}

function drawMinimap(ctx: CanvasRenderingContext2D, s: GameState) {
  const size = 100;
  const mx = CANVAS_W - size - 8;
  const my = 8;
  const scale = size / WORLD_SIZE;

  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(mx - 1, my - 1, size + 2, size + 2);
  ctx.fillStyle = '#1a2e1a';
  ctx.fillRect(mx, my, size, size);

  for (const b of s.map.buildings) {
    ctx.fillStyle = '#4a4030';
    ctx.fillRect(mx + b.x * scale, my + b.y * scale, b.w * scale, b.h * scale);
  }

  const z = s.zone;
  ctx.strokeStyle = 'rgba(60,140,255,0.7)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(mx + z.cx * scale, my + z.cy * scale, z.radius * scale, 0, Math.PI * 2);
  ctx.stroke();

  if (!z.shrinking && z.phase < 5) {
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.setLineDash([2, 2]);
    ctx.beginPath();
    ctx.arc(mx + z.nextCx * scale, my + z.nextCy * scale, z.nextRadius * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  for (const bot of s.bots) {
    if (!bot.alive) continue;
    const bx = mx + bot.x * scale;
    const by = my + bot.y * scale;
    const pDist = Math.hypot(bot.x - s.player.x, bot.y - s.player.y);
    if (pDist < 250) {
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(bx - 1, by - 1, 2, 2);
    }
  }

  ctx.fillStyle = '#06b6d4';
  const px = mx + s.player.x * scale;
  const py = my + s.player.y * scale;
  ctx.beginPath();
  ctx.arc(px, py, 2.5, 0, Math.PI * 2);
  ctx.fill();

  for (const cn of s.map.compoundNames) {
    const cx = mx + cn.x * scale;
    const cy = my + cn.y * scale;
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.font = '6px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(cn.name, cx, cy - 4);
  }
  ctx.textAlign = 'left';
}

function drawKillFeed(ctx: CanvasRenderingContext2D, s: GameState) {
  const minimapSize = 100;
  const x = CANVAS_W - 8;
  let y = minimapSize + 20;

  ctx.textAlign = 'right';
  ctx.font = '9px monospace';

  for (let i = 0; i < Math.min(s.killFeed.length, 5); i++) {
    const entry = s.killFeed[i];
    const age = s.frame - entry.time;
    const alpha = Math.max(0, 1 - age / 600);
    if (alpha <= 0) continue;

    ctx.globalAlpha = alpha;
    const text = `${entry.killer} [${entry.weapon}] ${entry.victim}`;
    const tw = ctx.measureText(text).width;

    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x - tw - 8, y - 10, tw + 12, 14);

    ctx.fillStyle = entry.killer === 'You' ? '#06b6d4' : '#e2e8f0';
    ctx.fillText(text, x - 3, y);
    y += 16;
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

export function drawGameOver(ctx: CanvasRenderingContext2D, s: GameState) {
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  const isWin = s.placement === 1;

  ctx.textAlign = 'center';

  if (isWin) {
    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 20;
    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold 28px monospace';
    ctx.fillText('WINNER', CANVAS_W / 2, CANVAS_H / 2 - 60);
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '14px monospace';
    ctx.fillText('WINNER WINNER!', CANVAS_W / 2, CANVAS_H / 2 - 30);
  } else {
    ctx.fillStyle = '#ef4444';
    ctx.font = 'bold 24px monospace';
    ctx.fillText('ELIMINATED', CANVAS_W / 2, CANVAS_H / 2 - 60);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '14px monospace';
    ctx.fillText(`#${s.placement} / ${TOTAL_PLAYERS}`, CANVAS_W / 2, CANVAS_H / 2 - 30);
  }

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '12px monospace';
  ctx.fillText(`Kills: ${s.player.kills}`, CANVAS_W / 2, CANVAS_H / 2 + 10);
  ctx.fillText(`Damage: ${s.player.damageDealt}`, CANVAS_W / 2, CANVAS_H / 2 + 30);

  const survTime = Math.floor((Date.now() - s.startTime) / 1000);
  const mins = Math.floor(survTime / 60);
  const secs = survTime % 60;
  ctx.fillText(`Survived: ${mins}:${secs.toString().padStart(2, '0')}`, CANVAS_W / 2, CANVAS_H / 2 + 50);

  ctx.textAlign = 'left';
}

export function drawDropping(ctx: CanvasRenderingContext2D, _s: GameState, progress: number) {
  ctx.fillStyle = '#0a0e17';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  const zoom = 0.3 + progress * 0.7;

  ctx.save();
  ctx.translate(CANVAS_W / 2, CANVAS_H / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-CANVAS_W / 2, -CANVAS_H / 2);

  ctx.fillStyle = '#2d4a2e';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  ctx.fillStyle = 'rgba(6,182,212,0.4)';
  ctx.beginPath();
  ctx.arc(CANVAS_W / 2, CANVAS_H / 2, 20, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  ctx.fillStyle = `rgba(255,255,255,${1 - progress})`;
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('DROPPING IN...', CANVAS_W / 2, CANVAS_H / 2);
  ctx.textAlign = 'left';
}
