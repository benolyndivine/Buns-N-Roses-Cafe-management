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
  restroom: { id: 'restroom', label: 'Hand wash / Restroom', x: 132, y: 632, w: 170, h: 112, floor: 'main' },
  dustbin: { id: 'dustbin', label: 'BIN', x: 256, y: 540, w: 42, h: 42, floor: 'main' },
  // Walk-in KITCHEN behind the Service Counter pass!
  kitchenRoom: { id: 'kitchenRoom', label: 'Kitchen', x: 432, y: 638, w: 280, h: 120, floor: 'main' },
  serviceCounter: { id: 'serviceCounter', label: 'Service counter', x: 432, y: 580, w: 238, h: 24, floor: 'main' },
  // Walk-in CASHIER BOOTH behind the blue Cash Counter desk!
  cashierBooth: { id: 'cashierBooth', label: 'Cashier Booth', x: 678, y: 638, w: 146, h: 120, floor: 'main' },
  cashier: { id: 'cashier', label: 'Cashier', sublabel: 'Laptop & PineLabs', x: 678, y: 580, w: 110, h: 24, floor: 'main' },
  storeRoom: { id: 'storeRoom', label: 'Store room', x: 856, y: 638, w: 128, h: 120, floor: 'main' },
};

export const UPSTAIRS_ZONES: Record<string, ZoneRect> = {
  stairs: { id: 'stairs_up', label: 'Round stairs', sublabel: 'downstairs', x: 245, y: 198, w: 88, h: 82, floor: 'upstairs' },
  acRoom: { id: 'acRoom', label: 'AC ROOM', x: 502, y: 536, w: 325, h: 116, floor: 'upstairs' },
  coffeeArea: { id: 'coffeeArea', label: 'Coffee machine', sublabel: '& brew area', x: 792, y: 445, w: 122, h: 72, floor: 'upstairs' },
  storeRoom: { id: 'store_up', label: 'Cafe store room', x: 792, y: 548, w: 118, h: 78, floor: 'upstairs' },
  dustbin: { id: 'dustbin_up', label: 'BIN', x: 716, y: 445, w: 38, h: 38, floor: 'upstairs' },
};

export const ENTRANCE_POINT = { x: 515, y: 72 };
export const CASHIER_QUEUE_BASE = { x: 678, y: 534 };
export const SERVICE_PICKUP_POINT = { x: 432, y: 542 };
export const KITCHEN_INSIDE_POINT = { x: 432, y: 642 };
export const CASHIER_INSIDE_POINT = { x: 678, y: 642 };
export const DUSTBIN_POINT = { x: 256, y: 525 };
export const DUSTBIN_UP_POINT = { x: 716, y: 428 };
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
    // Left wall of Kitchen
    rects.push({ x1: 288, y1: 576, x2: 300, y2: 706 });
    // Solid front edge of Cashier Counter (walk-in open doorways on BOTH sides!)
    addZone(MAIN_ZONES.cashier, 0);
    // Back wall of Kitchen & Cashier
    rects.push({ x1: 288, y1: 696, x2: 760, y2: 722 });
    // Pizza oven & stove blocks inside back half of Kitchen (leaves wide front walk aisle!)
    rects.push({ x1: 308, y1: 644, x2: 382, y2: 698 });
    rects.push({ x1: 404, y1: 646, x2: 478, y2: 698 });
    rects.push({ x1: 492, y1: 646, x2: 552, y2: 698 });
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
