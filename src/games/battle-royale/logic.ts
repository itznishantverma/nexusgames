import {
  WORLD_SIZE,
  PLAYER_RADIUS,
  PICKUP_RADIUS,
  MAX_PARTICLES,
  MAX_BOTS,
  TOTAL_PLAYERS,
  AmmoType,
  MedType,
  LootKind,
  type GameState,
  type Player,
  type LootItem,
} from './types';
import { WEAPON_DEFS, getWeaponDef, damageAfterArmor } from './weapons';
import { generateMap, getAllLootSpawns } from './map';
import {
  createBot,
  createProjectile,
  createWeaponInstance,
  spawnLootAtPoint,
  createParticle,
  createInitialState,
} from './entities';
import { updateBotAI } from './ai';

const MOVE_SPEED = 2.8;
const FRICTION = 0.85;
const HEAL_TIMES: Record<MedType, number> = {
  [MedType.Bandage]: 120,
  [MedType.FirstAid]: 240,
  [MedType.MedKit]: 360,
};
const HEAL_AMOUNTS: Record<MedType, number> = {
  [MedType.Bandage]: 15,
  [MedType.FirstAid]: 50,
  [MedType.MedKit]: 100,
};

const ZONE_PHASES = [
  { radiusMul: 0.55, wait: 30 * 60, shrinkSpeed: 0.8, damage: 1 },
  { radiusMul: 0.5, wait: 25 * 60, shrinkSpeed: 1.2, damage: 2 },
  { radiusMul: 0.45, wait: 20 * 60, shrinkSpeed: 1.6, damage: 4 },
  { radiusMul: 0.4, wait: 15 * 60, shrinkSpeed: 2.2, damage: 8 },
  { radiusMul: 0.3, wait: 10 * 60, shrinkSpeed: 3.0, damage: 15 },
  { radiusMul: 0.0, wait: 5 * 60, shrinkSpeed: 4.0, damage: 25 },
];

export function initGame(difficulty: number): GameState {
  const map = generateMap();
  const state = createInitialState(map, difficulty);

  const spawns = getAllLootSpawns(map);
  for (const sp of spawns) {
    const items = spawnLootAtPoint(sp, state);
    state.loot.push(...items);
  }

  const botCount = Math.min(MAX_BOTS, TOTAL_PLAYERS - 1);
  for (let i = 0; i < botCount; i++) {
    const angle = (i / botCount) * Math.PI * 2;
    const r = 400 + Math.random() * 800;
    const bx = WORLD_SIZE / 2 + Math.cos(angle) * r;
    const by = WORLD_SIZE / 2 + Math.sin(angle) * r;
    const skill = difficulty === 0 ? 1 : difficulty === 1 ? (Math.random() < 0.4 ? 1 : 2) : (Math.random() < 0.3 ? 2 : 3);
    const bot = createBot(
      Math.max(100, Math.min(WORLD_SIZE - 100, bx)),
      Math.max(100, Math.min(WORLD_SIZE - 100, by)),
      skill,
      i,
    );

    if (Math.random() < 0.3) {
      const weapIdx = Math.floor(Math.random() * 3);
      bot.inventory.weapons[0] = createWeaponInstance(weapIdx);
      const def = WEAPON_DEFS[weapIdx];
      bot.inventory.ammo[def.ammoType] = def.magSize * 3;
    }

    state.bots.push(bot);
  }

  state.alive = 1 + state.bots.length;
  state.nextId = 1000;

  return state;
}

function clampToWorld(v: number): number {
  return Math.max(PLAYER_RADIUS, Math.min(WORLD_SIZE - PLAYER_RADIUS, v));
}

function distSq(ax: number, ay: number, bx: number, by: number): number {
  return (ax - bx) ** 2 + (ay - by) ** 2;
}

function circleCircle(ax: number, ay: number, ar: number, bx: number, by: number, br: number): boolean {
  return distSq(ax, ay, bx, by) < (ar + br) ** 2;
}

function lineCircle(x1: number, y1: number, x2: number, y2: number, cx: number, cy: number, r: number): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const fx = x1 - cx;
  const fy = y1 - cy;
  const a = dx * dx + dy * dy;
  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - r * r;
  let disc = b * b - 4 * a * c;
  if (disc < 0) return false;
  disc = Math.sqrt(disc);
  const t1 = (-b - disc) / (2 * a);
  const t2 = (-b + disc) / (2 * a);
  return (t1 >= 0 && t1 <= 1) || (t2 >= 0 && t2 <= 1) || (t1 < 0 && t2 > 1);
}

function resolveCircleCollision(p: { x: number; y: number; vx: number; vy: number; radius: number }, ox: number, oy: number, or: number) {
  const dx = p.x - ox;
  const dy = p.y - oy;
  const d = Math.hypot(dx, dy);
  const overlap = p.radius + or - d;
  if (overlap > 0 && d > 0) {
    p.x += (dx / d) * overlap;
    p.y += (dy / d) * overlap;
  }
}

function getActiveWeapon(p: Player): { inst: NonNullable<typeof p.inventory.weapons[0]>; def: ReturnType<typeof getWeaponDef> } | null {
  const w = p.inventory.weapons[p.inventory.activeSlot];
  if (!w) return null;
  return { inst: w, def: getWeaponDef(w.defIndex) };
}

function tryPickupLoot(p: Player, item: LootItem, s: GameState): boolean {
  switch (item.kind) {
    case LootKind.Weapon: {
      if (item.weaponDefIndex === undefined) return false;
      const emptySlot = p.inventory.weapons.indexOf(null);
      if (emptySlot >= 0) {
        p.inventory.weapons[emptySlot] = createWeaponInstance(item.weaponDefIndex);
        p.inventory.activeSlot = emptySlot;
        return true;
      }
      const droppedWeapon = p.inventory.weapons[p.inventory.activeSlot];
      if (droppedWeapon) {
        const droppedDef = getWeaponDef(droppedWeapon.defIndex);
        const newDef = getWeaponDef(item.weaponDefIndex);
        if (newDef.tier > droppedDef.tier) {
          s.loot.push({
            id: ++s.nextId,
            x: p.x + (Math.random() - 0.5) * 20,
            y: p.y + (Math.random() - 0.5) * 20,
            kind: LootKind.Weapon,
            weaponDefIndex: droppedWeapon.defIndex,
            quantity: 1,
          });
          p.inventory.weapons[p.inventory.activeSlot] = createWeaponInstance(item.weaponDefIndex);
          return true;
        }
      }
      return false;
    }
    case LootKind.Ammo: {
      if (!item.ammoType) return false;
      const at = item.ammoType;
      const maxAmmo = 90 + p.inventory.backpackTier * 60;
      if (p.inventory.ammo[at] >= maxAmmo) return false;
      p.inventory.ammo[at] = Math.min(maxAmmo, p.inventory.ammo[at] + item.quantity);
      return true;
    }
    case LootKind.Armor: {
      if ((item.tier ?? 0) <= p.inventory.armorTier) return false;
      p.inventory.armorTier = item.tier ?? 0;
      p.armor = (item.tier ?? 0) * 50;
      return true;
    }
    case LootKind.Helmet: {
      if ((item.tier ?? 0) <= p.inventory.helmetTier) return false;
      p.inventory.helmetTier = item.tier ?? 0;
      return true;
    }
    case LootKind.Backpack: {
      if ((item.tier ?? 0) <= p.inventory.backpackTier) return false;
      p.inventory.backpackTier = item.tier ?? 0;
      return true;
    }
    case LootKind.Med: {
      if (!item.medType) return false;
      const mt = item.medType;
      const maxMeds = 3 + p.inventory.backpackTier * 2;
      const current = p.inventory.meds[mt] ?? 0;
      if (current >= maxMeds) return false;
      p.inventory.meds[mt] = Math.min(maxMeds, current + item.quantity);
      return true;
    }
    case LootKind.Scope: {
      if ((item.tier ?? 1) <= p.inventory.scopeTier) return false;
      p.inventory.scopeTier = item.tier ?? 1;
      return true;
    }
  }
  return false;
}

function shootWeapon(p: Player, s: GameState) {
  const active = getActiveWeapon(p);
  if (!active) return;
  const { inst, def } = active;
  if (inst.reloading || inst.fireCooldown > 0 || inst.currentAmmo <= 0) return;

  inst.currentAmmo--;
  inst.fireCooldown = def.fireRate / 16.67;

  const pellets = def.pellets ?? 1;
  for (let i = 0; i < pellets; i++) {
    const proj = createProjectile(
      p.x + Math.cos(p.aimAngle) * PLAYER_RADIUS,
      p.y + Math.sin(p.aimAngle) * PLAYER_RADIUS,
      p.aimAngle,
      inst.defIndex,
      p.id,
      def.spread,
    );
    s.projectiles.push(proj);
  }

  for (let i = 0; i < 3; i++) {
    s.particles.push(createParticle(
      p.x + Math.cos(p.aimAngle) * (PLAYER_RADIUS + 4),
      p.y + Math.sin(p.aimAngle) * (PLAYER_RADIUS + 4),
      '#f59e0b',
      3,
      8,
      2,
    ));
  }
}

function startReload(p: Player) {
  const active = getActiveWeapon(p);
  if (!active) return;
  const { inst, def } = active;
  if (inst.reloading || inst.currentAmmo >= def.magSize) return;
  if (p.inventory.ammo[def.ammoType] <= 0) return;
  inst.reloading = true;
  inst.reloadTimer = def.reloadTime / 16.67;
}

function updateReload(p: Player) {
  const active = getActiveWeapon(p);
  if (!active) return;
  const { inst, def } = active;
  if (!inst.reloading) return;
  inst.reloadTimer--;
  if (inst.reloadTimer <= 0) {
    inst.reloading = false;
    const needed = def.magSize - inst.currentAmmo;
    const available = p.inventory.ammo[def.ammoType];
    const load = Math.min(needed, available);
    inst.currentAmmo += load;
    p.inventory.ammo[def.ammoType] -= load;
  }
}

function startHeal(p: Player) {
  if (p.healingMed) return;
  if (p.health >= p.maxHealth) return;
  const priority: MedType[] = [MedType.MedKit, MedType.FirstAid, MedType.Bandage];
  for (const mt of priority) {
    const count = p.inventory.meds[mt] ?? 0;
    if (count > 0) {
      p.healingMed = mt;
      p.healTimer = HEAL_TIMES[mt];
      p.healTarget = Math.min(p.maxHealth, p.health + HEAL_AMOUNTS[mt]);
      return;
    }
  }
}

function updateHeal(p: Player) {
  if (!p.healingMed) return;
  p.healTimer--;
  if (p.healTimer <= 0) {
    p.health = Math.min(p.maxHealth, p.healTarget);
    const count = p.inventory.meds[p.healingMed] ?? 0;
    if (count > 0) {
      p.inventory.meds[p.healingMed] = count - 1;
    }
    p.healingMed = null;
  }
}

function cancelHeal(p: Player) {
  p.healingMed = null;
  p.healTimer = 0;
}

function killPlayer(victim: Player, killer: Player | null, weaponName: string, s: GameState) {
  victim.alive = false;
  victim.health = 0;
  s.alive--;
  s.placement = s.alive;

  if (killer && killer.id !== victim.id) {
    killer.kills++;
  }

  s.killFeed.unshift({
    killer: killer ? killer.name : 'Zone',
    victim: victim.name,
    weapon: weaponName,
    time: s.frame,
  });
  if (s.killFeed.length > 6) s.killFeed.pop();

  for (let i = 0; i < 12; i++) {
    s.particles.push(createParticle(victim.x, victim.y, '#ef4444', 4, 25, 3));
  }

  const inv = victim.inventory;
  for (const w of inv.weapons) {
    if (w) {
      s.loot.push({
        id: ++s.nextId,
        x: victim.x + (Math.random() - 0.5) * 30,
        y: victim.y + (Math.random() - 0.5) * 30,
        kind: LootKind.Weapon,
        weaponDefIndex: w.defIndex,
        quantity: 1,
      });
    }
  }
  for (const [at, amount] of Object.entries(inv.ammo)) {
    if (amount > 0) {
      s.loot.push({
        id: ++s.nextId,
        x: victim.x + (Math.random() - 0.5) * 30,
        y: victim.y + (Math.random() - 0.5) * 30,
        kind: LootKind.Ammo,
        ammoType: at as AmmoType,
        quantity: amount,
      });
    }
  }
}

function updateZone(s: GameState) {
  const z = s.zone;
  if (z.timer > 0) {
    z.timer--;
    if (z.timer <= 0) {
      z.shrinking = true;
    }
    return;
  }

  if (z.shrinking) {
    const dx = z.nextCx - z.cx;
    const dy = z.nextCy - z.cy;
    const dr = z.nextRadius - z.radius;
    const d = Math.hypot(dx, dy);
    const step = z.shrinkSpeed;

    if (Math.abs(dr) < step && d < step) {
      z.cx = z.nextCx;
      z.cy = z.nextCy;
      z.radius = z.nextRadius;
      z.shrinking = false;
      z.phase++;

      if (z.phase < ZONE_PHASES.length) {
        const next = ZONE_PHASES[z.phase];
        z.timer = next.wait;
        z.shrinkSpeed = next.shrinkSpeed;
        z.damage = next.damage;
        z.nextRadius = Math.max(30, z.radius * next.radiusMul);
        z.nextCx = z.cx + (Math.random() - 0.5) * z.nextRadius * 0.5;
        z.nextCy = z.cy + (Math.random() - 0.5) * z.nextRadius * 0.5;
        z.nextCx = Math.max(z.nextRadius, Math.min(WORLD_SIZE - z.nextRadius, z.nextCx));
        z.nextCy = Math.max(z.nextRadius, Math.min(WORLD_SIZE - z.nextRadius, z.nextCy));
      }
    } else {
      if (d > 0.1) {
        z.cx += (dx / d) * Math.min(step * 0.3, d);
        z.cy += (dy / d) * Math.min(step * 0.3, d);
      }
      z.radius = Math.max(z.nextRadius, z.radius - step);
    }
  }
}

function applyZoneDamage(p: Player, s: GameState) {
  if (!p.alive) return;
  const d = Math.hypot(p.x - s.zone.cx, p.y - s.zone.cy);
  if (d > s.zone.radius) {
    if (s.frame % 60 === 0) {
      p.health -= s.zone.damage;
      p.lastDamageAngle = Math.atan2(s.zone.cy - p.y, s.zone.cx - p.x);
      p.lastDamageTime = s.frame;
      if (p.health <= 0) {
        killPlayer(p, null, 'Zone', s);
      }
    }
  }
}

function updateProjectiles(s: GameState) {
  const allPlayers: Player[] = [s.player, ...s.bots];

  for (let i = s.projectiles.length - 1; i >= 0; i--) {
    const proj = s.projectiles[i];
    proj.x += proj.vx;
    proj.y += proj.vy;
    const traveled = Math.hypot(proj.vx, proj.vy);
    proj.distLeft -= traveled;

    if (proj.distLeft <= 0 || proj.x < 0 || proj.x > WORLD_SIZE || proj.y < 0 || proj.y > WORLD_SIZE) {
      s.projectiles.splice(i, 1);
      continue;
    }

    let hitWall = false;
    for (const b of s.map.buildings) {
      for (const wall of b.walls) {
        if (lineCircle(wall.x1, wall.y1, wall.x2, wall.y2, proj.x, proj.y, 2)) {
          hitWall = true;
          break;
        }
      }
      if (hitWall) break;
    }

    if (hitWall) {
      s.projectiles.splice(i, 1);
      for (let k = 0; k < 3; k++) {
        s.particles.push(createParticle(proj.x, proj.y, '#94a3b8', 2, 10, 1.5));
      }
      continue;
    }

    for (const rock of s.map.rocks) {
      if (circleCircle(proj.x, proj.y, 2, rock.x, rock.y, rock.radius)) {
        hitWall = true;
        break;
      }
    }

    if (hitWall) {
      s.projectiles.splice(i, 1);
      for (let k = 0; k < 3; k++) {
        s.particles.push(createParticle(proj.x, proj.y, '#94a3b8', 2, 10, 1.5));
      }
      continue;
    }

    let hit = false;
    for (const target of allPlayers) {
      if (!target.alive || target.id === proj.ownerId) continue;
      if (circleCircle(proj.x, proj.y, 3, target.x, target.y, target.radius)) {
        const isHeadshot = Math.random() < 0.15;
        const baseDmg = isHeadshot ? proj.damage * 1.8 : proj.damage;
        const finalDmg = damageAfterArmor(baseDmg, target.inventory.armorTier, target.inventory.helmetTier, isHeadshot);

        if (target.armor > 0) {
          target.armor = Math.max(0, target.armor - finalDmg * 0.3);
        }
        target.health -= finalDmg;
        target.lastDamageAngle = Math.atan2(proj.vy, proj.vx) + Math.PI;
        target.lastDamageTime = s.frame;
        cancelHeal(target);

        const attacker = allPlayers.find(p => p.id === proj.ownerId);
        if (attacker) {
          attacker.damageDealt += finalDmg;
        }

        for (let k = 0; k < 5; k++) {
          s.particles.push(createParticle(target.x, target.y, isHeadshot ? '#f59e0b' : '#ef4444', 3, 15, 2));
        }

        if (target.health <= 0) {
          const killer = allPlayers.find(p => p.id === proj.ownerId) ?? null;
          const weaponName = (() => {
            if (killer) {
              const w = killer.inventory.weapons[killer.inventory.activeSlot];
              if (w) return getWeaponDef(w.defIndex).name;
            }
            return 'Unknown';
          })();
          killPlayer(target, killer, weaponName, s);
        }

        hit = true;
        break;
      }
    }

    if (hit) {
      s.projectiles.splice(i, 1);
    }
  }
}

function updateParticles(s: GameState) {
  for (let i = s.particles.length - 1; i >= 0; i--) {
    const p = s.particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vx *= 0.95;
    p.vy *= 0.95;
    p.life--;
    if (p.life <= 0) {
      s.particles.splice(i, 1);
    }
  }
  if (s.particles.length > MAX_PARTICLES) {
    s.particles.splice(0, s.particles.length - MAX_PARTICLES);
  }
}

function moveEntity(e: Player, s: GameState) {
  e.x += e.vx;
  e.y += e.vy;
  e.x = clampToWorld(e.x);
  e.y = clampToWorld(e.y);
  e.vx *= FRICTION;
  e.vy *= FRICTION;

  for (const rock of s.map.rocks) {
    resolveCircleCollision(e, rock.x, rock.y, rock.radius);
  }

  for (const tree of s.map.trees) {
    resolveCircleCollision(e, tree.x, tree.y, tree.radius * 0.5);
  }

  for (const b of s.map.buildings) {
    for (const wall of b.walls) {
      const wx = wall.x2 - wall.x1;
      const wy = wall.y2 - wall.y1;
      const len = Math.hypot(wx, wy);
      if (len === 0) continue;

      const t = Math.max(0, Math.min(1,
        ((e.x - wall.x1) * wx + (e.y - wall.y1) * wy) / (len * len)
      ));
      const closestX = wall.x1 + t * wx;
      const closestY = wall.y1 + t * wy;
      const dx = e.x - closestX;
      const dy = e.y - closestY;
      const dist = Math.hypot(dx, dy);

      if (dist < e.radius + 2 && dist > 0) {
        const push = e.radius + 2 - dist;
        e.x += (dx / dist) * push;
        e.y += (dy / dist) * push;
      }
    }
  }
}

function autoPickupLoot(p: Player, s: GameState) {
  for (let i = s.loot.length - 1; i >= 0; i--) {
    const item = s.loot[i];
    const d = Math.hypot(p.x - item.x, p.y - item.y);
    if (d > PICKUP_RADIUS + p.radius) continue;

    if (item.kind === LootKind.Ammo || item.kind === LootKind.Med) {
      if (tryPickupLoot(p, item, s)) {
        s.loot.splice(i, 1);
      }
    }
  }
}

function interactPickup(p: Player, s: GameState): boolean {
  let bestDist = PICKUP_RADIUS + p.radius + 10;
  let bestIdx = -1;
  for (let i = 0; i < s.loot.length; i++) {
    const item = s.loot[i];
    const d = Math.hypot(p.x - item.x, p.y - item.y);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  if (bestIdx >= 0) {
    if (tryPickupLoot(p, s.loot[bestIdx], s)) {
      s.loot.splice(bestIdx, 1);
      return true;
    }
  }
  return false;
}

export interface TickResult {
  gameOver: boolean;
  playerDied: boolean;
  win: boolean;
}

export function tick(s: GameState): TickResult {
  s.frame++;

  const input = s.input;
  const p = s.player;

  if (p.alive) {
    let mx = 0, my = 0;
    if (input.keys.has('w') || input.keys.has('W') || input.keys.has('ArrowUp')) my -= 1;
    if (input.keys.has('s') || input.keys.has('S') || input.keys.has('ArrowDown')) my += 1;
    if (input.keys.has('a') || input.keys.has('A') || input.keys.has('ArrowLeft')) mx -= 1;
    if (input.keys.has('d') || input.keys.has('D') || input.keys.has('ArrowRight')) mx += 1;

    if (input.touchMove) {
      mx = input.touchMove.x;
      my = input.touchMove.y;
    }

    const len = Math.hypot(mx, my);
    if (len > 0) {
      const speed = p.healingMed ? MOVE_SPEED * 0.4 : MOVE_SPEED;
      p.vx += (mx / len) * speed;
      p.vy += (my / len) * speed;
      if (p.healingMed && len > 0.5) {
        cancelHeal(p);
      }
    }

    if (input.touchAim) {
      p.aimAngle = Math.atan2(input.touchAim.y, input.touchAim.x);
    }

    const shouldFire = input.mouseDown || input.touchFire;
    if (shouldFire && !p.healingMed) {
      shootWeapon(p, s);
    }

    if (input.keys.has('r') || input.keys.has('R')) {
      startReload(p);
    }
    if (input.keys.has('e') || input.keys.has('E')) {
      interactPickup(p, s);
      input.keys.delete('e');
      input.keys.delete('E');
    }
    if (input.keys.has('1')) {
      p.inventory.activeSlot = 0;
      input.keys.delete('1');
    }
    if (input.keys.has('2')) {
      p.inventory.activeSlot = 1;
      input.keys.delete('2');
    }
    if (input.keys.has('f') || input.keys.has('F')) {
      startHeal(p);
      input.keys.delete('f');
      input.keys.delete('F');
    }

    const w = p.inventory.weapons[p.inventory.activeSlot];
    if (w && w.fireCooldown > 0) w.fireCooldown--;

    updateReload(p);
    updateHeal(p);
    moveEntity(p, s);
    autoPickupLoot(p, s);
    applyZoneDamage(p, s);
  }

  for (const bot of s.bots) {
    if (!bot.alive) continue;

    const result = updateBotAI(bot, s, 1);

    if (result?.shoot) {
      shootWeapon(bot, s);
      bot.aiShootTimer = 3 + (3 - bot.aiSkill) * 5;
    }
    if (result?.reload) {
      startReload(bot);
    }
    if (result?.heal) {
      startHeal(bot);
    }

    const w = bot.inventory.weapons[bot.inventory.activeSlot];
    if (w && w.fireCooldown > 0) w.fireCooldown--;
    if (w && w.currentAmmo === 0 && !w.reloading) {
      startReload(bot);
    }

    updateReload(bot);
    updateHeal(bot);
    moveEntity(bot, s);
    autoPickupLoot(bot, s);
    applyZoneDamage(bot, s);
  }

  updateProjectiles(s);
  updateZone(s);
  updateParticles(s);

  const camSmooth = 0.1;
  s.camera.x += (p.x - s.camera.x) * camSmooth;
  s.camera.y += (p.y - s.camera.y) * camSmooth;

  if (!p.alive) {
    return { gameOver: true, playerDied: true, win: false };
  }

  const botsAlive = s.bots.filter(b => b.alive).length;
  if (botsAlive === 0) {
    s.placement = 1;
    return { gameOver: true, playerDied: false, win: true };
  }

  return { gameOver: false, playerDied: false, win: false };
}

export function calculateScore(s: GameState): number {
  const placementScore = (TOTAL_PLAYERS - s.placement) * 50;
  const killScore = s.player.kills * 100;
  const damageScore = Math.floor(s.player.damageDealt / 10);
  const survivalTime = Math.floor((Date.now() - s.startTime) / 1000);
  const timeScore = survivalTime * 2;
  return placementScore + killScore + damageScore + timeScore;
}
