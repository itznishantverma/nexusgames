export const CANVAS_W = 600;
export const CANVAS_H = 600;
export const WORLD_SIZE = 3000;
export const TILE = 40;
export const PLAYER_RADIUS = 12;
export const PICKUP_RADIUS = 18;
export const PROJECTILE_RADIUS = 3;

export const MAX_PARTICLES = 400;
export const MAX_BOTS = 19;
export const TOTAL_PLAYERS = 20;

export enum WeaponType {
  Pistol = 'Pistol',
  Shotgun = 'Shotgun',
  SMG = 'SMG',
  AR = 'AR',
  DMR = 'DMR',
  Sniper = 'Sniper',
}

export enum AmmoType {
  Nine = '9mm',
  Twelve = '12g',
  FiveFive = '5.56',
  SevenSix = '7.62',
}

export enum MedType {
  Bandage = 'Bandage',
  FirstAid = 'FirstAid',
  MedKit = 'MedKit',
}

export enum LootKind {
  Weapon = 'weapon',
  Ammo = 'ammo',
  Armor = 'armor',
  Helmet = 'helmet',
  Backpack = 'backpack',
  Med = 'med',
  Scope = 'scope',
}

export enum AIState {
  Looting = 'looting',
  Fighting = 'fighting',
  Rotating = 'rotating',
  Healing = 'healing',
}

export type GamePhase = 'ready' | 'dropping' | 'playing' | 'spectating' | 'over';

export interface Vec2 {
  x: number;
  y: number;
}

export interface WeaponDef {
  name: string;
  type: WeaponType;
  ammoType: AmmoType;
  damage: number;
  headshotMult: number;
  fireRate: number;
  bulletSpeed: number;
  spread: number;
  magSize: number;
  reloadTime: number;
  range: number;
  tier: number;
  pellets?: number;
}

export interface WeaponInstance {
  defIndex: number;
  currentAmmo: number;
  reloading: boolean;
  reloadTimer: number;
  fireCooldown: number;
}

export interface Inventory {
  weapons: (WeaponInstance | null)[];
  activeSlot: number;
  ammo: Record<AmmoType, number>;
  meds: Partial<Record<MedType, number>>;
  armorTier: number;
  helmetTier: number;
  backpackTier: number;
  scopeTier: number;
}

export interface Entity {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alive: boolean;
}

export interface Player extends Entity {
  health: number;
  maxHealth: number;
  armor: number;
  aimAngle: number;
  inventory: Inventory;
  healTimer: number;
  healTarget: number;
  healingMed: MedType | null;
  kills: number;
  damageDealt: number;
  name: string;
  lastDamageAngle: number;
  lastDamageTime: number;
  spawnTime: number;
}

export interface Bot extends Player {
  aiState: AIState;
  aiTarget: Vec2 | null;
  aiEnemy: number | null;
  aiSkill: number;
  aiReactionTimer: number;
  aiStateTimer: number;
  aiShootTimer: number;
  aiLastSeen: Map<number, Vec2>;
}

export interface Projectile {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  ownerId: number;
  distLeft: number;
  color: string;
}

export interface LootItem {
  id: number;
  x: number;
  y: number;
  kind: LootKind;
  weaponDefIndex?: number;
  ammoType?: AmmoType;
  medType?: MedType;
  tier?: number;
  quantity: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface KillFeedEntry {
  killer: string;
  victim: string;
  weapon: string;
  time: number;
}

export interface ZoneState {
  cx: number;
  cy: number;
  radius: number;
  nextCx: number;
  nextCy: number;
  nextRadius: number;
  phase: number;
  timer: number;
  shrinking: boolean;
  shrinkSpeed: number;
  damage: number;
}

export interface WallSeg {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface Building {
  x: number;
  y: number;
  w: number;
  h: number;
  walls: WallSeg[];
  lootSpawns: Vec2[];
  doorways: Vec2[];
}

export interface TreeObj {
  x: number;
  y: number;
  radius: number;
}

export interface RockObj {
  x: number;
  y: number;
  radius: number;
}

export interface MapData {
  buildings: Building[];
  trees: TreeObj[];
  rocks: RockObj[];
  waterZones: { x: number; y: number; w: number; h: number }[];
  roads: { x1: number; y1: number; x2: number; y2: number; width: number }[];
  compoundNames: { name: string; x: number; y: number }[];
}

export interface InputState {
  keys: Set<string>;
  mouseX: number;
  mouseY: number;
  mouseDown: boolean;
  touchMove: Vec2 | null;
  touchAim: Vec2 | null;
  touchFire: boolean;
}

export interface GameState {
  phase: GamePhase;
  frame: number;
  player: Player;
  bots: Bot[];
  projectiles: Projectile[];
  loot: LootItem[];
  particles: Particle[];
  killFeed: KillFeedEntry[];
  zone: ZoneState;
  map: MapData;
  camera: Vec2;
  alive: number;
  nextId: number;
  input: InputState;
  startTime: number;
  placement: number;
  difficulty: number;
}

export interface SpatialGrid {
  cellSize: number;
  cells: Map<string, number[]>;
}
