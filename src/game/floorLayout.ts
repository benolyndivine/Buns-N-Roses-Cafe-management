import { FloorId, TableDef } from './types';

// Slightly taller southern wing so both Kitchen (behind Service counter) and Cashier Booth
// are roomy walk-in interiors Nikitha can actually step inside!
export const WORLD_W = 1040;
export const WORLD_H = 740;

export interface ZoneRect {
  id: string;
  label: string;
  sublabel?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  floor: FloorId;
  color?: string;
}

export const MAIN_TABLES: TableDef[] = [
  // Left cluster (6 tables)
  { id: 'm1', floor: 'main', x: 240, y: 120, w: 66, h: 66, seats: 2, shape: 'round' },
  { id: 'm2', floor: 'main', x: 185, y: 238, w: 72, h: 66, seats: 4, shape: 'square' },
  { id: 'm3', floor: 'main', x: 295, y: 238, w: 72, h: 66, seats: 4, shape: 'square' },
  { id: 'm4', floor: 'main', x: 185, y: 350, w: 72, h: 66, seats: 4, shape: 'square' },
  { id: 'm5', floor: 'main', x: 295, y: 350, w: 72, h: 66, seats: 4, shape: 'square' },
  { id: 'm6', floor: 'main', x: 195, y: 454, w: 58, h: 52, seats: 2, shape: 'square' },

  // Center cluster (3 tables around Plants planter)
  { id: 'm7', floor: 'main', x: 515, y: 228, w: 78, h: 64, seats: 4, shape: 'square' },
  { id: 'm8', floor: 'main', x: 452, y: 416, w: 78, h: 64, seats: 4, shape: 'square' },
  { id: 'm9', floor: 'main', x: 590, y: 416, w: 78, h: 64, seats: 4, shape: 'square' },

  // Right cluster (5 tables)
  { id: 'm10', floor: 'main', x: 722, y: 185, w: 72, h: 62, seats: 4, shape: 'square' },
  { id: 'm11', floor: 'main', x: 722, y: 286, w: 72, h: 62, seats: 4, shape: 'square' },
  { id: 'm12', floor: 'main', x: 722, y: 386, w: 72, h: 62, seats: 4, shape: 'square' },
  { id: 'm13', floor: 'main', x: 742, y: 478, w: 56, h: 50, seats: 2, shape: 'square' },
  { id: 'm14', floor: 'main', x: 868, y: 262, w: 66, h: 66, seats: 2, shape: 'round' },
];

export const UPSTAIRS_TABLES: TableDef[] = [
  { id: 'u_bar', floor: 'upstairs', x: 515, y: 155, w: 120, h: 48, seats: 2, shape: 'bar', defaultLabel: 'Cafe Bar', requiresUpstairs: true },
  { id: 'u1', floor: 'upstairs', x: 340, y: 295, w: 54, h: 72, seats: 2, shape: 'square', defaultLabel: 'Cafe 1', requiresUpstairs: true },
  { id: 'u2', floor: 'upstairs', x: 340, y: 398, w: 54, h: 72, seats: 2, shape: 'square', defaultLabel: 'Cafe 2', requiresUpstairs: true },
  { id: 'u3', floor: 'upstairs', x: 645, y: 265, w: 78, h: 72, seats: 4, shape: 'square', defaultLabel: 'Cafe 3', requiresUpstairs: true },
  { id: 'u4', floor: 'upstairs', x: 645, y: 382, w: 78, h: 72, seats: 4, shape: 'square', defaultLabel: 'Cafe 4', requiresUpstairs: true },
  { id: 'u_ac1', floor: 'upstairs', x: 430, y: 538, w: 80, h: 56, seats: 4, shape: 'square', defaultLabel: 'AC 1', isAC: true, requiresUpstairs: true },
  { id: 'u_ac2', floor: 'upstairs', x: 575, y: 538, w: 80, h: 56, seats: 4, shape: 'square', defaultLabel: 'AC 2', isAC: true, requiresUpstairs: true },
];

export const ALL_TABLES: TableDef[] = [...MAIN_TABLES, ...UPSTAIRS_TABLES];

export const MAIN_ZONES: Record<string, ZoneRect> = {
  plants: { id: 'plants', label: 'Plants', x: 515, y: 328, w: 152, h: 44, floor: 'main' },
  waitingLeft: { id: 'waitingLeft', label: 'Waiting', x: 96, y: 454, w: 76, h: 46, floor: 'main' },
  waitingRight: { id: 'waitingRight', label: 'Waiting', x: 868, y: 156, w: 80, h: 44, floor: 'main' },
  stairs: { id: 'stairs', label: 'Round stairs', sublabel: 'to cafe', x: 874, y: 374, w: 84, h: 80, floor: 'main' },
  sakyaa: { id: 'sakyaa', label: 'Sakyaa', sublabel: 'Textiles', x: 874, y: 484, w: 84, h: 86, floor: 'main' },
  restroom: { id: 'restroom', label: 'Hand wash / Restroom', x: 108, y: 642, w: 144, h: 112, floor: 'main' },
  dustbin: { id: 'dustbin', label: 'BIN', x: 222, y: 540, w: 42, h: 42, floor: 'main' },
  // Roomy Walk-in KITCHEN behind the Service Counter pass (lots of space for all 5 chefs!)
  kitchenRoom: { id: 'kitchenRoom', label: 'Kitchen', x: 422, y: 648, w: 324, h: 140, floor: 'main' },
  serviceCounter: { id: 'serviceCounter', label: 'Service counter', x: 422, y: 576, w: 280, h: 22, floor: 'main' },
  // Walk-in CASHIER BOOTH behind the blue Cash Counter desk!
  cashierBooth: { id: 'cashierBooth', label: 'Cashier Booth', x: 678, y: 638, w: 146, h: 120, floor: 'main' },
  cashier: { id: 'cashier', label: 'Cashier', sublabel: 'Laptop & PineLabs', x: 678, y: 580, w: 110, h: 24, floor: 'main' },
  storeRoom: { id: 'storeRoom', label: 'Store room', x: 856, y: 638, w: 128, h: 120, floor: 'main' },
};

export const UPSTAIRS_ZONES: Record<string, ZoneRect> = {
  stairs: { id: 'stairs_up', label: 'Round stairs', sublabel: 'downstairs', x: 245, y: 198, w: 88, h: 82, floor: 'upstairs' },
  acRoom: { id: 'acRoom', label: 'AC ROOM', sublabel: 'No Smoking', x: 502, y: 536, w: 325, h: 116, floor: 'upstairs' },
  juiceArea: { id: 'juiceArea', label: 'Juice & Mocktail', sublabel: 'bar counter', x: 804, y: 318, w: 122, h: 72, floor: 'upstairs' },
  coffeeArea: { id: 'coffeeArea', label: 'Coffee machine', sublabel: '& brew area', x: 804, y: 445, w: 122, h: 72, floor: 'upstairs' },
  storeRoom: { id: 'store_up', label: 'Cafe store room', x: 804, y: 548, w: 118, h: 78, floor: 'upstairs' },
  dustbin: { id: 'dustbin_up', label: 'BIN', x: 705, y: 548, w: 38, h: 38, floor: 'upstairs' },
};

export const ENTRANCE_POINT = { x: 515, y: 72 };
export const CASHIER_QUEUE_BASE = { x: 678, y: 534 };
export const SERVICE_PICKUP_POINT = { x: 422, y: 538 };
export const COFFEE_PICKUP_POINT = { x: 726, y: 445 };
export const JUICE_PICKUP_POINT = { x: 726, y: 318 };
export const KITCHEN_INSIDE_POINT = { x: 422, y: 636 };
export const CASHIER_INSIDE_POINT = { x: 678, y: 642 };
export const DUSTBIN_POINT = { x: 222, y: 525 };
export const DUSTBIN_UP_POINT = { x: 705, y: 532 };
export const STAIRS_MAIN_POINT = { x: 874, y: 374 };
export const STAIRS_UP_POINT = { x: 245, y: 198 };

// Exact world-2D chair seat offsets around each table so 2, 3, or 4 customers sit VISIBLY IN their chairs!
export function getTableSeatOffsets(def: TableDef): { x: number; y: number; facing: number }[] {
  const padX = def.w / 2 + 22;
  const padY = def.h / 2 + 22;

  if (def.shape === 'round') {
    return [
      { x: def.x - padX, y: def.y, facing: Math.PI / 2 },
      { x: def.x + padX, y: def.y, facing: -Math.PI / 2 },
    ];
  }
  if (def.shape === 'bar') {
    return [
      { x: def.x - 32, y: def.y + padY, facing: Math.PI },
      { x: def.x + 32, y: def.y + padY, facing: Math.PI },
    ];
  }
  if (def.id === 'm7' || def.id === 'm8' || def.id === 'm9') {
    // top/bottom seats
    return [
      { x: def.x - 19, y: def.y - padY, facing: 0 },
      { x: def.x + 19, y: def.y - padY, facing: 0 },
      { x: def.x - 19, y: def.y + padY, facing: Math.PI },
      { x: def.x + 19, y: def.y + padY, facing: Math.PI },
    ];
  }
  if (def.seats === 2) {
    return [
      { x: def.x - padX, y: def.y, facing: Math.PI / 2 },
      { x: def.x + padX, y: def.y, facing: -Math.PI / 2 },
    ];
  }
  // 4-seat square (2 left, 2 right)
  return [
    { x: def.x - padX, y: def.y - 16, facing: Math.PI / 2 },
    { x: def.x + padX, y: def.y - 16, facing: -Math.PI / 2 },
    { x: def.x - padX, y: def.y + 16, facing: Math.PI / 2 },
    { x: def.x + padX, y: def.y + 16, facing: -Math.PI / 2 },
  ];
}

// Check if Nikitha is standing inside Kitchen or Cashier Booth
export function getInsideZone(x: number, y: number, floor: FloorId): 'none' | 'kitchen' | 'cashier' {
  if (floor !== 'main') return 'none';
  if (x >= 292 && x <= 572 && y >= 584 && y <= 708) return 'kitchen';
  if (x >= 605 && x <= 752 && y >= 584 && y <= 708) return 'cashier';
  return 'none';
}

// Solid collision rectangles (tables, planters, rooms, counter fronts — open doorways stay walkable!)
export interface SolidRect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  id?: string;
}

export function getFloorObstacles(floor: FloorId): SolidRect[] {
  const rects: SolidRect[] = [];
  const tables = floor === 'main' ? MAIN_TABLES : UPSTAIRS_TABLES;
  for (const t of tables) {
    rects.push({
      id: t.id,
      x1: t.x - t.w / 2 + 2,
      y1: t.y - t.h / 2 + 2,
      x2: t.x + t.w / 2 - 2,
      y2: t.y + t.h / 2 - 2,
    });
  }
  if (floor === 'main') {
    const addZone = (z: ZoneRect, shrink = 2) =>
      rects.push({
        id: z.id,
        x1: z.x - z.w / 2 + shrink,
        y1: z.y - z.h / 2 + shrink,
        x2: z.x + z.w / 2 - shrink,
        y2: z.y + z.h / 2 - shrink,
      });
    addZone(MAIN_ZONES.plants, 2);
    addZone(MAIN_ZONES.sakyaa, 2);
    addZone(MAIN_ZONES.restroom, 2);
    addZone(MAIN_ZONES.storeRoom, 2);
    // Solid front edge of Service Counter (walk-in open doorway on the RIGHT at x: 552..620!)
    addZone(MAIN_ZONES.serviceCounter, 0);
    // Left wall of roomy Kitchen
    rects.push({ x1: 256, y1: 572, x2: 268, y2: 722 });
    // Solid front edge of Cashier Counter (walk-in open doorways on BOTH sides!)
    addZone(MAIN_ZONES.cashier, 0);
    // Back wall of Kitchen & Cashier
    rects.push({ x1: 256, y1: 714, x2: 760, y2: 736 });
    // Back appliance line inside Kitchen (pushed far back so wide front aisle is totally free!)
    rects.push({ x1: 270, y1: 668, x2: 582, y2: 716 });
  } else {
    const addZone = (z: ZoneRect, shrink = 2) =>
      rects.push({
        id: z.id,
        x1: z.x - z.w / 2 + shrink,
        y1: z.y - z.h / 2 + shrink,
        x2: z.x + z.w / 2 - shrink,
        y2: z.y + z.h / 2 - shrink,
      });
    addZone(UPSTAIRS_ZONES.coffeeArea, 2);
    addZone(UPSTAIRS_ZONES.juiceArea, 2);
    addZone(UPSTAIRS_ZONES.storeRoom, 2);
  }
  return rects;
}

// Circle-vs-AABB resolver: pushes character cleanly out of any table, planter, wall, or counter!
export function resolveCollisions(
  x: number,
  y: number,
  radius: number,
  floor: FloorId,
  ignoreId?: string
): { x: number; y: number } {
  let rx = x;
  let ry = y;
  const obstacles = getFloorObstacles(floor);
  for (let pass = 0; pass < 2; pass++) {
    for (const o of obstacles) {
      if (ignoreId && o.id === ignoreId) continue;
      const cx = Math.max(o.x1, Math.min(rx, o.x2));
      const cy = Math.max(o.y1, Math.min(ry, o.y2));
      const dx = rx - cx;
      const dy = ry - cy;
      const distSq = dx * dx + dy * dy;
      if (distSq < radius * radius) {
        if (distSq > 0.0001) {
          const d = Math.sqrt(distSq);
          const push = radius - d;
          rx += (dx / d) * push;
          ry += (dy / d) * push;
        } else {
          // Inside rect — push out nearest edge
          const left = Math.abs(rx - o.x1);
          const right = Math.abs(o.x2 - rx);
          const top = Math.abs(ry - o.y1);
          const bottom = Math.abs(o.y2 - ry);
          const m = Math.min(left, right, top, bottom);
          if (m === left) rx = o.x1 - radius;
          else if (m === right) rx = o.x2 + radius;
          else if (m === top) ry = o.y1 - radius;
          else ry = o.y2 + radius;
        }
      }
    }
  }
  return { x: rx, y: ry };
}

// Garden Lamp Post positions for cozy night lighting (flanking center entrance symmetrically!)
export const GARDEN_LAMPS: { x: number; y: number }[] = [
  { x: 112, y: 120 },
  { x: 438, y: 86 },
  { x: 592, y: 86 },
  { x: 805, y: 120 },
  { x: 112, y: 310 },
  { x: 425, y: 328 },
  { x: 605, y: 328 },
  { x: 938, y: 290 },
  { x: 122, y: 518 },
  { x: 810, y: 520 },
];

// Decorative lush garden plants around the outdoor perimeter matching real Buns N Roses photos!
export const GARDEN_PLANTS: { x: number; y: number; r: number; kind: 'palm' | 'fern' | 'monstera' | 'bush' }[] = [
  { x: 54, y: 78, r: 30, kind: 'palm' },
  { x: 108, y: 50, r: 24, kind: 'monstera' },
  { x: 50, y: 192, r: 26, kind: 'fern' },
  { x: 48, y: 318, r: 28, kind: 'palm' },
  { x: 48, y: 515, r: 22, kind: 'bush' },
  { x: 356, y: 54, r: 22, kind: 'fern' },
  { x: 688, y: 52, r: 25, kind: 'monstera' },
  { x: 780, y: 66, r: 28, kind: 'palm' },
  { x: 965, y: 82, r: 32, kind: 'palm' },
  { x: 985, y: 206, r: 24, kind: 'fern' },
  { x: 982, y: 348, r: 26, kind: 'monstera' },
  { x: 982, y: 550, r: 30, kind: 'palm' },
  // Center planter lush mix
  { x: 468, y: 328, r: 16, kind: 'fern' },
  { x: 515, y: 328, r: 18, kind: 'monstera' },
  { x: 562, y: 328, r: 16, kind: 'bush' },
  // Between clusters
  { x: 392, y: 140, r: 16, kind: 'bush' },
  { x: 632, y: 132, r: 17, kind: 'fern' },
  { x: 328, y: 492, r: 14, kind: 'bush' },
];

// Clean non-overlapping Cashier queue slots kept inside the open south walkway (clear of table m9 & serviceCounter!)
export function getCashierQueueSlot(index: number): { x: number; y: number } {
  const safeIdx = Math.max(0, index);
  const perRow = 5;
  const col = safeIdx % perRow;
  const row = Math.floor(safeIdx / perRow);
  const spacingX = 36;
  const x = CASHIER_QUEUE_BASE.x - col * spacingX;
  // Row 0: y=536 (clear of serviceCounter top 565), Row 1: y=498 (50px clear of m9 bottom 448), Row 2+: wrap further left
  const y = row === 0 ? 536 : row === 1 ? 498 : 536 - Math.min(row, 2) * 38;
  return { x: Math.max(300, x), y };
}

// Fast cached Grid A* Pathfinder (12px grid = 87×62 cells — cleanly navigates every narrow aisle!)
const NAV_CELL = 12;
const NAV_COLS = Math.ceil(WORLD_W / NAV_CELL);
const NAV_ROWS = Math.ceil(WORLD_H / NAV_CELL);
const NAV_PAD = 8;
const NAV_MIN_X = 72;
const NAV_MAX_X = WORLD_W - 72;
const NAV_MIN_Y = 60;
const NAV_MAX_Y = WORLD_H - 42;

const navGridCache = new Map<FloorId, Uint8Array>();

function getNavGrid(floor: FloorId): Uint8Array {
  const cached = navGridCache.get(floor);
  if (cached) return cached;

  const grid = new Uint8Array(NAV_COLS * NAV_ROWS);
  const obstacles = getFloorObstacles(floor);

  for (let gy = 0; gy < NAV_ROWS; gy++) {
    const wy = gy * NAV_CELL + NAV_CELL / 2;
    for (let gx = 0; gx < NAV_COLS; gx++) {
      const wx = gx * NAV_CELL + NAV_CELL / 2;
      if (wx < NAV_MIN_X || wx > NAV_MAX_X || wy < NAV_MIN_Y || wy > NAV_MAX_Y) {
        grid[gy * NAV_COLS + gx] = 1;
        continue;
      }
      let blocked = false;
      for (const o of obstacles) {
        if (
          wx >= o.x1 - NAV_PAD &&
          wx <= o.x2 + NAV_PAD &&
          wy >= o.y1 - NAV_PAD &&
          wy <= o.y2 + NAV_PAD
        ) {
          blocked = true;
          break;
        }
      }
      grid[gy * NAV_COLS + gx] = blocked ? 1 : 0;
    }
  }

  navGridCache.set(floor, grid);
  return grid;
}

function findNearestOpenCell(grid: Uint8Array, sx: number, sy: number): { gx: number; gy: number } {
  const c0x = Math.max(0, Math.min(NAV_COLS - 1, sx));
  const c0y = Math.max(0, Math.min(NAV_ROWS - 1, sy));
  if (grid[c0y * NAV_COLS + c0x] === 0) return { gx: c0x, gy: c0y };

  for (let r = 1; r <= 6; r++) {
    let best: { gx: number; gy: number } | null = null;
    let bestD = Infinity;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
        const nx = c0x + dx;
        const ny = c0y + dy;
        if (nx < 0 || ny < 0 || nx >= NAV_COLS || ny >= NAV_ROWS) continue;
        if (grid[ny * NAV_COLS + nx] === 0) {
          const d = dx * dx + dy * dy;
          if (d < bestD) {
            bestD = d;
            best = { gx: nx, gy: ny };
          }
        }
      }
    }
    if (best) return best;
  }
  return { gx: c0x, gy: c0y };
}

export function findPath(
  floor: FloorId,
  sx: number,
  sy: number,
  gx: number,
  gy: number
): { x: number; y: number }[] {
  const grid = getNavGrid(floor);
  const startRawX = Math.floor(sx / NAV_CELL);
  const startRawY = Math.floor(sy / NAV_CELL);
  const goalRawX = Math.floor(gx / NAV_CELL);
  const goalRawY = Math.floor(gy / NAV_CELL);

  const start = findNearestOpenCell(grid, startRawX, startRawY);
  const goal = findNearestOpenCell(grid, goalRawX, goalRawY);

  if (start.gx === goal.gx && start.gy === goal.gy) {
    return [{ x: gx, y: gy }];
  }

  const total = NAV_COLS * NAV_ROWS;
  const gScore = new Float32Array(total);
  gScore.fill(1e9);
  const fScore = new Float32Array(total);
  fScore.fill(1e9);
  const cameFrom = new Int32Array(total);
  cameFrom.fill(-1);
  const state = new Uint8Array(total); // 0=unseen, 1=open, 2=closed

  const startIdx = start.gy * NAV_COLS + start.gx;
  const goalIdx = goal.gy * NAV_COLS + goal.gx;
  gScore[startIdx] = 0;
  fScore[startIdx] = Math.hypot(goal.gx - start.gx, goal.gy - start.gy);
  const open: number[] = [startIdx];
  state[startIdx] = 1;

  const dirs = [
    [1, 0, 1],
    [-1, 0, 1],
    [0, 1, 1],
    [0, -1, 1],
    [1, 1, 1.414],
    [1, -1, 1.414],
    [-1, 1, 1.414],
    [-1, -1, 1.414],
  ];

  let found = false;
  let iterations = 0;

  while (open.length > 0 && iterations++ < 3500) {
    let bestPos = 0;
    let current = open[0];
    let bestF = fScore[current];
    for (let i = 1; i < open.length; i++) {
      const idx = open[i];
      if (fScore[idx] < bestF) {
        bestF = fScore[idx];
        current = idx;
        bestPos = i;
      }
    }

    if (current === goalIdx) {
      found = true;
      break;
    }

    open[bestPos] = open[open.length - 1];
    open.pop();
    state[current] = 2;

    const cx = current % NAV_COLS;
    const cy = Math.floor(current / NAV_COLS);

    for (const [dx, dy, cost] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= NAV_COLS || ny >= NAV_ROWS) continue;
      const nIdx = ny * NAV_COLS + nx;
      if (state[nIdx] === 2 || grid[nIdx] === 1) continue;

      // Prevent diagonal corner clipping through tables/walls
      if (dx !== 0 && dy !== 0) {
        if (grid[cy * NAV_COLS + (cx + dx)] === 1 || grid[(cy + dy) * NAV_COLS + cx] === 1) {
          continue;
        }
      }

      const tentative = gScore[current] + cost;
      if (tentative < gScore[nIdx]) {
        cameFrom[nIdx] = current;
        gScore[nIdx] = tentative;
        fScore[nIdx] = tentative + Math.hypot(goal.gx - nx, goal.gy - ny);
        if (state[nIdx] === 0) {
          open.push(nIdx);
          state[nIdx] = 1;
        }
      }
    }
  }

  if (!found) {
    return [{ x: gx, y: gy }];
  }

  const raw: { x: number; y: number }[] = [];
  let cur = goalIdx;
  while (cur !== -1 && cur !== startIdx) {
    const cx = cur % NAV_COLS;
    const cy = Math.floor(cur / NAV_COLS);
    raw.push({ x: cx * NAV_CELL + NAV_CELL / 2, y: cy * NAV_CELL + NAV_CELL / 2 });
    cur = cameFrom[cur];
  }
  raw.reverse();

  // Remove redundant collinear intermediate points for silky smooth walking
  const smooth: { x: number; y: number }[] = [];
  for (let i = 0; i < raw.length; i++) {
    if (i > 0 && i < raw.length - 1) {
      const prev = raw[i - 1];
      const curr = raw[i];
      const next = raw[i + 1];
      const d1x = Math.sign(curr.x - prev.x);
      const d1y = Math.sign(curr.y - prev.y);
      const d2x = Math.sign(next.x - curr.x);
      const d2y = Math.sign(next.y - curr.y);
      if (d1x === d2x && d1y === d2y) continue;
    }
    smooth.push(raw[i]);
  }

  // Always finish cleanly at the exact requested destination (seat, queue spot, stairs, or entrance)
  if (smooth.length > 0) {
    smooth[smooth.length - 1] = { x: gx, y: gy };
  } else {
    smooth.push({ x: gx, y: gy });
  }
  return smooth;
}
