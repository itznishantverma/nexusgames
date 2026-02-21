export const W = 480;
export const H = 640;
export const PLAYER_W = 30;
export const PLAYER_H = 22;
export const MAX_PARTICLES = 1200;

export const enum EnemyKind {
  Scout = 0,
  Fighter = 1,
  Bomber = 2,
  Elite = 3,
}

export const enum PowerUpType {
  RapidFire = 0,
  Shield = 1,
  SpreadShot = 2,
  ScoreBonus = 3,
}

export interface Entity {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Player extends Entity {
  vx: number;
  invincibleUntil: number;
  shieldActive: boolean;
  rapidFireUntil: number;
  spreadShotUntil: number;
}

export interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  isEnemy: boolean;
}

export interface Enemy extends Entity {
  kind: EnemyKind;
  hp: number;
  maxHp: number;
  phase: number;
  shootTimer: number;
  spawnProgress: number;
  flashTimer: number;
}

export interface Boss extends Entity {
  hp: number;
  maxHp: number;
  phase: number;
  shootTimer: number;
  spreadTimer: number;
  dir: number;
  displayHp: number;
  deathTimer: number;
  entered: boolean;
  targetY: number;
}

export interface PowerUp {
  x: number;
  y: number;
  type: PowerUpType;
  rotation: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  gravity: boolean;
}

export interface Star {
  x: number;
  y: number;
  speed: number;
  brightness: number;
  size: number;
}

export interface Nebula {
  x: number;
  y: number;
  speed: number;
  radius: number;
  color: string;
  alpha: number;
}

export interface FloatingText {
  text: string;
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface Flash {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
}

export interface GameState {
  player: Player;
  playerBullets: Bullet[];
  enemyBullets: Bullet[];
  enemies: Enemy[];
  boss: Boss | null;
  powerUps: PowerUp[];
  particles: Particle[];
  stars: Star[][];
  nebulae: Nebula[];
  floatingTexts: FloatingText[];
  flashes: Flash[];
  combo: { count: number; lastKillFrame: number };
  wave: { number: number; cleared: boolean; announceTimer: number; spawned: boolean; bossAnnounced: boolean };
  effects: { shakeAmount: number; flashAlpha: number };
  stats: { enemiesKilled: number; maxCombo: number };
  frame: number;
  running: boolean;
  lastShot: number;
  keys: Set<string>;
  score: number;
  lives: number;
  gameOverCountUp: number;
  playerTrail: { x: number; y: number; alpha: number }[];
}
