import {
  WORLD_SIZE,
  AIState,
  LootKind,
  type Bot,
  type Player,
  type GameState,
  type LootItem,
} from './types';
import { getWeaponDef } from './weapons';

function distSq(ax: number, ay: number, bx: number, by: number): number {
  return (ax - bx) ** 2 + (ay - by) ** 2;
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

function angleTo(ax: number, ay: number, bx: number, by: number): number {
  return Math.atan2(by - ay, bx - ax);
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function moveToward(bot: Bot, tx: number, ty: number, speed: number) {
  const a = angleTo(bot.x, bot.y, tx, ty);
  bot.vx = Math.cos(a) * speed;
  bot.vy = Math.sin(a) * speed;
}

function isInsideZone(x: number, y: number, s: GameState): boolean {
  return dist(x, y, s.zone.cx, s.zone.cy) < s.zone.radius;
}

function findNearestLoot(bot: Bot, s: GameState): LootItem | null {
  let best: LootItem | null = null;
  let bestD = Infinity;

  for (const l of s.loot) {
    const d = distSq(bot.x, bot.y, l.x, l.y);
    if (d > 500 * 500) continue;

    let value = 1;
    if (l.kind === LootKind.Weapon) {
      const hasWeapon = bot.inventory.weapons[0] !== null && bot.inventory.weapons[1] !== null;
      if (hasWeapon && l.weaponDefIndex !== undefined) {
        const newDef = getWeaponDef(l.weaponDefIndex);
        let worstTier = Infinity;
        for (const w of bot.inventory.weapons) {
          if (w) {
            const t = getWeaponDef(w.defIndex).tier;
            if (t < worstTier) worstTier = t;
          }
        }
        if (worstTier !== Infinity && newDef.tier <= worstTier) {
          value = 0.1;
        } else {
          value = 5;
        }
      } else {
        value = 5;
      }
    } else if (l.kind === LootKind.Ammo) {
      const hasMatchingWeapon = bot.inventory.weapons.some(w => {
        if (!w) return false;
        return getWeaponDef(w.defIndex).ammoType === l.ammoType;
      });
      value = hasMatchingWeapon ? 3 : 0.5;
    } else if (l.kind === LootKind.Armor || l.kind === LootKind.Helmet) {
      const current = l.kind === LootKind.Armor ? bot.inventory.armorTier : bot.inventory.helmetTier;
      value = (l.tier ?? 0) > current ? 4 : 0.1;
    } else if (l.kind === LootKind.Med) {
      value = bot.health < 80 ? 4 : 2;
    }

    const scored = d / (value * value);
    if (scored < bestD) {
      bestD = scored;
      best = l;
    }
  }

  return best;
}

function findNearestEnemy(bot: Bot, s: GameState): Player | Bot | null {
  let best: Player | Bot | null = null;
  let bestD = Infinity;

  const sightRange = 300 + bot.aiSkill * 80;
  const sightSq = sightRange * sightRange;

  if (s.player.alive) {
    const d = distSq(bot.x, bot.y, s.player.x, s.player.y);
    if (d < sightSq && d < bestD) {
      bestD = d;
      best = s.player;
    }
  }

  for (const other of s.bots) {
    if (other.id === bot.id || !other.alive) continue;
    const d = distSq(bot.x, bot.y, other.x, other.y);
    if (d < sightSq && d < bestD) {
      bestD = d;
      best = other;
    }
  }

  return best;
}

export function updateBotAI(bot: Bot, s: GameState, dt: number) {
  if (!bot.alive) return;

  bot.aiReactionTimer -= dt;
  bot.aiStateTimer -= dt;

  const speed = 2.2;
  const inZone = isInsideZone(bot.x, bot.y, s);
  const zoneUrgent = !inZone || (s.zone.shrinking && dist(bot.x, bot.y, s.zone.cx, s.zone.cy) > s.zone.radius * 0.7);

  if (zoneUrgent && bot.aiState !== AIState.Fighting) {
    bot.aiState = AIState.Rotating;
    bot.aiTarget = { x: s.zone.nextCx, y: s.zone.nextCy };
  }

  if (bot.health < 40 && bot.aiState !== AIState.Rotating) {
    const hasMeds = Object.values(bot.inventory.meds).some(c => c && c > 0);
    if (hasMeds) {
      bot.aiState = AIState.Healing;
    }
  }

  const enemy = bot.aiReactionTimer <= 0 ? findNearestEnemy(bot, s) : null;
  if (bot.aiReactionTimer <= 0) {
    bot.aiReactionTimer = 10 + (3 - bot.aiSkill) * 8;
  }

  if (enemy && bot.aiState !== AIState.Healing) {
    const d = dist(bot.x, bot.y, enemy.x, enemy.y);
    const hasWeapon = bot.inventory.weapons[bot.inventory.activeSlot] !== null;

    if (hasWeapon && d < 350) {
      bot.aiState = AIState.Fighting;
      bot.aiEnemy = enemy.id;
    }
  }

  switch (bot.aiState) {
    case AIState.Looting: {
      const loot = findNearestLoot(bot, s);
      if (loot) {
        moveToward(bot, loot.x, loot.y, speed);
        bot.aimAngle = angleTo(bot.x, bot.y, loot.x, loot.y);
      } else {
        if (bot.aiStateTimer <= 0) {
          bot.aiTarget = {
            x: clamp(bot.x + (Math.random() - 0.5) * 400, 100, WORLD_SIZE - 100),
            y: clamp(bot.y + (Math.random() - 0.5) * 400, 100, WORLD_SIZE - 100),
          };
          bot.aiStateTimer = 120;
        }
        if (bot.aiTarget) {
          moveToward(bot, bot.aiTarget.x, bot.aiTarget.y, speed * 0.7);
          if (dist(bot.x, bot.y, bot.aiTarget.x, bot.aiTarget.y) < 30) {
            bot.aiTarget = null;
          }
        }
      }
      break;
    }

    case AIState.Fighting: {
      const target = bot.aiEnemy !== null
        ? (s.player.id === bot.aiEnemy && s.player.alive
          ? s.player
          : s.bots.find(b => b.id === bot.aiEnemy && b.alive))
        : null;

      if (!target) {
        bot.aiState = AIState.Looting;
        bot.aiEnemy = null;
        break;
      }

      const d = dist(bot.x, bot.y, target.x, target.y);
      const idealRange = 120 + bot.aiSkill * 30;

      if (d < idealRange * 0.6) {
        const away = angleTo(target.x, target.y, bot.x, bot.y);
        bot.vx = Math.cos(away) * speed;
        bot.vy = Math.sin(away) * speed;
      } else if (d > idealRange * 1.5) {
        moveToward(bot, target.x, target.y, speed);
      } else {
        const strafe = angleTo(bot.x, bot.y, target.x, target.y) + Math.PI / 2 * (Math.sin(s.frame * 0.05) > 0 ? 1 : -1);
        bot.vx = Math.cos(strafe) * speed * 0.6;
        bot.vy = Math.sin(strafe) * speed * 0.6;
      }

      const aimNoise = (3 - bot.aiSkill) * 0.12;
      bot.aimAngle = angleTo(bot.x, bot.y, target.x, target.y) + (Math.random() - 0.5) * aimNoise;

      bot.aiShootTimer -= dt;
      if (bot.aiShootTimer <= 0) {
        const w = bot.inventory.weapons[bot.inventory.activeSlot];
        if (w && w.currentAmmo > 0 && !w.reloading && w.fireCooldown <= 0) {
          return { shoot: true };
        } else if (w && w.currentAmmo === 0 && !w.reloading) {
          return { reload: true };
        }
        bot.aiShootTimer = 3 + (3 - bot.aiSkill) * 5;
      }
      break;
    }

    case AIState.Rotating: {
      const target = bot.aiTarget ?? { x: s.zone.nextCx, y: s.zone.nextCy };
      moveToward(bot, target.x, target.y, speed * 1.1);
      bot.aimAngle = angleTo(bot.x, bot.y, target.x, target.y);

      if (isInsideZone(bot.x, bot.y, s) && dist(bot.x, bot.y, s.zone.cx, s.zone.cy) < s.zone.radius * 0.5) {
        bot.aiState = AIState.Looting;
        bot.aiStateTimer = 60;
      }
      break;
    }

    case AIState.Healing: {
      bot.vx *= 0.3;
      bot.vy *= 0.3;
      return { heal: true };
    }
  }

  return null;
}
