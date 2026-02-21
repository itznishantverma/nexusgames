import {
  WORLD_SIZE,
  PLAYER_RADIUS,
  AmmoType,
  MedType,
  LootKind,
  AIState,
  type Player,
  type Bot,
  type Projectile,
  type LootItem,
  type Inventory,
  type WeaponInstance,
  type Particle,
  type ZoneState,
  type Vec2,
  type GameState,
  type InputState,
  type MapData,
} from './types';
import { WEAPON_DEFS, getWeaponDef } from './weapons';

let idCounter = 0;

export function resetIdCounter() {
  idCounter = 0;
}

export function nextId(): number {
  return ++idCounter;
}

function emptyInventory(): Inventory {
  return {
    weapons: [null, null],
    activeSlot: 0,
    ammo: {
      [AmmoType.Nine]: 0,
      [AmmoType.Twelve]: 0,
      [AmmoType.FiveFive]: 0,
      [AmmoType.SevenSix]: 0,
    },
    meds: {},
    armorTier: 0,
    helmetTier: 0,
    backpackTier: 0,
    scopeTier: 1,
  };
}

export function createPlayer(x: number, y: number, name: string): Player {
  return {
    id: nextId(),
    x,
    y,
    vx: 0,
    vy: 0,
    radius: PLAYER_RADIUS,
    alive: true,
    health: 100,
    maxHealth: 100,
    armor: 0,
    aimAngle: 0,
    inventory: emptyInventory(),
    healTimer: 0,
    healTarget: 0,
    healingMed: null,
    kills: 0,
    damageDealt: 0,
    name,
    lastDamageAngle: 0,
    lastDamageTime: 0,
    spawnTime: Date.now(),
  };
}

const BOT_NAMES = [
  'Ghost', 'Reaper', 'Viper', 'Hawk', 'Phantom',
  'Blaze', 'Storm', 'Frost', 'Shadow', 'Raven',
  'Wolf', 'Cobra', 'Titan', 'Spartan', 'Wraith',
  'Apex', 'Rogue', 'Fang', 'Onyx', 'Nox',
];

export function createBot(x: number, y: number, skill: number, index: number): Bot {
  return {
    ...createPlayer(x, y, BOT_NAMES[index % BOT_NAMES.length]),
    aiState: AIState.Looting,
    aiTarget: null,
    aiEnemy: null,
    aiSkill: skill,
    aiReactionTimer: 0,
    aiStateTimer: 0,
    aiShootTimer: 0,
    aiLastSeen: new Map(),
  };
}

export function createProjectile(
  x: number,
  y: number,
  angle: number,
  defIndex: number,
  ownerId: number,
  spread: number,
): Projectile {
  const def = getWeaponDef(defIndex);
  const a = angle + (Math.random() - 0.5) * spread * 2;
  return {
    id: nextId(),
    x,
    y,
    vx: Math.cos(a) * def.bulletSpeed,
    vy: Math.sin(a) * def.bulletSpeed,
    damage: def.damage,
    ownerId,
    distLeft: def.range,
    color: def.tier >= 3 ? '#f59e0b' : def.tier >= 2 ? '#06b6d4' : '#e2e8f0',
  };
}

export function createWeaponInstance(defIndex: number): WeaponInstance {
  const def = getWeaponDef(defIndex);
  return {
    defIndex,
    currentAmmo: def.magSize,
    reloading: false,
    reloadTimer: 0,
    fireCooldown: 0,
  };
}

export function spawnLootAtPoint(
  pos: Vec2,
  state: { nextId: number },
): LootItem[] {
  const items: LootItem[] = [];
  const roll = Math.random();

  if (roll < 0.35) {
    const weaponIdx = Math.floor(Math.random() * WEAPON_DEFS.length);
    items.push({
      id: ++state.nextId,
      x: pos.x + (Math.random() - 0.5) * 10,
      y: pos.y + (Math.random() - 0.5) * 10,
      kind: LootKind.Weapon,
      weaponDefIndex: weaponIdx,
      quantity: 1,
    });
    const def = WEAPON_DEFS[weaponIdx];
    items.push({
      id: ++state.nextId,
      x: pos.x + (Math.random() - 0.5) * 20,
      y: pos.y + (Math.random() - 0.5) * 20,
      kind: LootKind.Ammo,
      ammoType: def.ammoType,
      quantity: Math.ceil(def.magSize * 1.5),
    });
  } else if (roll < 0.55) {
    const ammoTypes = [AmmoType.Nine, AmmoType.Twelve, AmmoType.FiveFive, AmmoType.SevenSix];
    const at = ammoTypes[Math.floor(Math.random() * ammoTypes.length)];
    items.push({
      id: ++state.nextId,
      x: pos.x,
      y: pos.y,
      kind: LootKind.Ammo,
      ammoType: at,
      quantity: Math.floor(Math.random() * 30) + 15,
    });
  } else if (roll < 0.7) {
    const medTypes = [MedType.Bandage, MedType.Bandage, MedType.FirstAid, MedType.MedKit];
    const mt = medTypes[Math.floor(Math.random() * medTypes.length)];
    items.push({
      id: ++state.nextId,
      x: pos.x,
      y: pos.y,
      kind: LootKind.Med,
      medType: mt,
      quantity: mt === MedType.Bandage ? Math.floor(Math.random() * 3) + 2 : 1,
    });
  } else if (roll < 0.82) {
    const tier = Math.random() < 0.6 ? 1 : Math.random() < 0.7 ? 2 : 3;
    items.push({
      id: ++state.nextId,
      x: pos.x,
      y: pos.y,
      kind: LootKind.Armor,
      tier,
      quantity: 1,
    });
  } else if (roll < 0.92) {
    const tier = Math.random() < 0.6 ? 1 : Math.random() < 0.7 ? 2 : 3;
    items.push({
      id: ++state.nextId,
      x: pos.x,
      y: pos.y,
      kind: LootKind.Helmet,
      tier,
      quantity: 1,
    });
  } else {
    const tier = Math.random() < 0.5 ? 1 : Math.random() < 0.7 ? 2 : 3;
    items.push({
      id: ++state.nextId,
      x: pos.x,
      y: pos.y,
      kind: LootKind.Backpack,
      tier,
      quantity: 1,
    });
  }

  return items;
}

export function createParticle(
  x: number,
  y: number,
  color: string,
  speed: number,
  life: number,
  size?: number,
): Particle {
  const angle = Math.random() * Math.PI * 2;
  const spd = Math.random() * speed;
  return {
    x,
    y,
    vx: Math.cos(angle) * spd,
    vy: Math.sin(angle) * spd,
    life,
    maxLife: life,
    color,
    size: size ?? Math.random() * 3 + 1,
  };
}

export function createInitialZone(): ZoneState {
  const cx = WORLD_SIZE / 2;
  const cy = WORLD_SIZE / 2;
  const radius = WORLD_SIZE * 0.48;
  return {
    cx,
    cy,
    radius,
    nextCx: cx + (Math.random() - 0.5) * 400,
    nextCy: cy + (Math.random() - 0.5) * 400,
    nextRadius: radius * 0.55,
    phase: 0,
    timer: 30 * 60,
    shrinking: false,
    shrinkSpeed: 0.8,
    damage: 1,
  };
}

export function createInitialState(map: MapData, difficulty: number): GameState {
  resetIdCounter();

  const px = WORLD_SIZE / 2 + (Math.random() - 0.5) * 600;
  const py = WORLD_SIZE / 2 + (Math.random() - 0.5) * 600;
  const player = createPlayer(px, py, 'You');

  const input: InputState = {
    keys: new Set(),
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    touchMove: null,
    touchAim: null,
    touchFire: false,
  };

  const state: GameState = {
    phase: 'ready',
    frame: 0,
    player,
    bots: [],
    projectiles: [],
    loot: [],
    particles: [],
    killFeed: [],
    zone: createInitialZone(),
    map,
    camera: { x: px, y: py },
    alive: 1,
    nextId: idCounter,
    input,
    startTime: Date.now(),
    placement: 1,
    difficulty,
  };

  return state;
}
