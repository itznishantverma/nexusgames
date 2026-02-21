import {
  WORLD_SIZE,
  type MapData,
  type Building,
  type TreeObj,
  type RockObj,
  type Vec2,
  type WallSeg,
} from './types';

function rand(min: number, max: number): number {
  return Math.random() * (max - min) + min;
}

function randInt(min: number, max: number): number {
  return Math.floor(rand(min, max + 1));
}

function dist(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

const COMPOUND_NAMES = [
  'Dusty Depot',
  'Iron Works',
  'Haven Ridge',
  'Echo Point',
  'Rust Valley',
  'Signal Tower',
];

function makeBuilding(cx: number, cy: number, w: number, h: number): Building {
  const x = cx - w / 2;
  const y = cy - h / 2;

  const walls: WallSeg[] = [];
  const doorways: Vec2[] = [];
  const lootSpawns: Vec2[] = [];

  const doorSide = randInt(0, 3);
  const doorOffset = rand(0.3, 0.7);

  const sides: [number, number, number, number][] = [
    [x, y, x + w, y],
    [x + w, y, x + w, y + h],
    [x, y + h, x + w, y + h],
    [x, y, x, y + h],
  ];

  for (let i = 0; i < 4; i++) {
    const [x1, y1, x2, y2] = sides[i];
    if (i === doorSide) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const doorW = 30;
      const len = Math.hypot(dx, dy);
      const t = doorOffset;
      const doorCx = x1 + dx * t;
      const doorCy = y1 + dy * t;
      const half = doorW / (2 * len);

      walls.push({ x1, y1, x2: x1 + dx * (t - half), y2: y1 + dy * (t - half) });
      walls.push({ x1: x1 + dx * (t + half), y1: y1 + dy * (t + half), x2, y2 });
      doorways.push({ x: doorCx, y: doorCy });
    } else {
      walls.push({ x1, y1, x2, y2 });
    }
  }

  const numLoot = randInt(1, 3);
  for (let i = 0; i < numLoot; i++) {
    lootSpawns.push({
      x: cx + rand(-w * 0.3, w * 0.3),
      y: cy + rand(-h * 0.3, h * 0.3),
    });
  }

  return { x, y, w, h, walls, lootSpawns, doorways };
}

function makeCompound(cx: number, cy: number): { buildings: Building[]; lootSpawns: Vec2[] } {
  const buildings: Building[] = [];
  const allLoot: Vec2[] = [];
  const count = randInt(3, 5);
  const spread = 180;

  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + rand(-0.3, 0.3);
    const r = rand(60, spread);
    const bx = cx + Math.cos(angle) * r;
    const by = cy + Math.sin(angle) * r;
    const bw = rand(60, 100);
    const bh = rand(50, 90);
    const b = makeBuilding(bx, by, bw, bh);
    buildings.push(b);
    allLoot.push(...b.lootSpawns);
  }

  return { buildings, lootSpawns: allLoot };
}

function placeTrees(
  count: number,
  avoid: Vec2[],
  minAvoid: number,
): TreeObj[] {
  const trees: TreeObj[] = [];
  let attempts = 0;
  while (trees.length < count && attempts < count * 4) {
    attempts++;
    const t: TreeObj = {
      x: rand(100, WORLD_SIZE - 100),
      y: rand(100, WORLD_SIZE - 100),
      radius: rand(14, 24),
    };
    const tooClose = avoid.some(a => dist(a, t) < minAvoid) ||
      trees.some(o => dist(o, t) < 30);
    if (!tooClose) trees.push(t);
  }
  return trees;
}

function placeRocks(
  count: number,
  avoid: Vec2[],
  minAvoid: number,
): RockObj[] {
  const rocks: RockObj[] = [];
  let attempts = 0;
  while (rocks.length < count && attempts < count * 4) {
    attempts++;
    const r: RockObj = {
      x: rand(100, WORLD_SIZE - 100),
      y: rand(100, WORLD_SIZE - 100),
      radius: rand(10, 22),
    };
    const tooClose = avoid.some(a => dist(a, r) < minAvoid) ||
      rocks.some(o => dist(o, r) < 30);
    if (!tooClose) rocks.push(r);
  }
  return rocks;
}

export function generateMap(): MapData {
  const buildings: Building[] = [];
  const compoundCenters: Vec2[] = [];
  const compoundNames: { name: string; x: number; y: number }[] = [];

  const margin = 400;
  const gridCols = 3;
  const gridRows = 2;
  const cellW = (WORLD_SIZE - margin * 2) / gridCols;
  const cellH = (WORLD_SIZE - margin * 2) / gridRows;

  for (let row = 0; row < gridRows; row++) {
    for (let col = 0; col < gridCols; col++) {
      const idx = row * gridCols + col;
      if (idx >= COMPOUND_NAMES.length) break;
      const cx = margin + col * cellW + cellW / 2 + rand(-cellW * 0.2, cellW * 0.2);
      const cy = margin + row * cellH + cellH / 2 + rand(-cellH * 0.2, cellH * 0.2);
      const compound = makeCompound(cx, cy);
      buildings.push(...compound.buildings);
      compoundCenters.push({ x: cx, y: cy });
      compoundNames.push({ name: COMPOUND_NAMES[idx], x: cx, y: cy });
    }
  }

  const scatteredCount = randInt(8, 14);
  for (let i = 0; i < scatteredCount; i++) {
    const sx = rand(200, WORLD_SIZE - 200);
    const sy = rand(200, WORLD_SIZE - 200);
    const tooClose = compoundCenters.some(c => dist(c, { x: sx, y: sy }) < 250);
    if (!tooClose) {
      const bw = rand(50, 80);
      const bh = rand(40, 70);
      buildings.push(makeBuilding(sx, sy, bw, bh));
    }
  }

  const buildingCenters: Vec2[] = buildings.map(b => ({
    x: b.x + b.w / 2,
    y: b.y + b.h / 2,
  }));

  const trees = placeTrees(180, buildingCenters, 60);
  const rocks = placeRocks(90, buildingCenters, 50);

  const waterZones: MapData['waterZones'] = [];
  if (Math.random() > 0.3) {
    waterZones.push({
      x: 0, y: 0,
      w: rand(200, 350), h: WORLD_SIZE,
    });
  }
  if (Math.random() > 0.3) {
    waterZones.push({
      x: 0, y: WORLD_SIZE - rand(200, 350),
      w: WORLD_SIZE, h: rand(200, 350),
    });
  }

  const roads: MapData['roads'] = [];
  for (let i = 0; i < compoundCenters.length; i++) {
    for (let j = i + 1; j < compoundCenters.length; j++) {
      if (dist(compoundCenters[i], compoundCenters[j]) < 1200) {
        roads.push({
          x1: compoundCenters[i].x,
          y1: compoundCenters[i].y,
          x2: compoundCenters[j].x,
          y2: compoundCenters[j].y,
          width: rand(20, 30),
        });
      }
    }
  }

  return { buildings, trees, rocks, waterZones, roads, compoundNames };
}

export function getAllLootSpawns(map: MapData): Vec2[] {
  const spawns: Vec2[] = [];
  for (const b of map.buildings) {
    spawns.push(...b.lootSpawns);
  }
  return spawns;
}
