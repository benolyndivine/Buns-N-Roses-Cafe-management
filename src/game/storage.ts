import {
  Customer,
  DailyRecord,
  FloorId,
  MenuCategory,
  Order,
  OrderItem,
  ParkedCar,
  TrayItem,
} from './types';

const STORAGE_KEY = 'buns_n_roses_cafe_save_v1';

export interface SavedTableState {
  id: string;
  assignedNumber: number | null;
  status: string;
  customerId: string | null;
  orderId: string | null;
  cleanProgress: number;
  dirtyIntensity: number;
  hasWasteBag: boolean;
  servedDishColor?: string;
  servedItems?: OrderItem[];
  servedCategories?: MenuCategory[];
}

export interface SavedStaffState {
  id: string;
  floor: FloorId;
  x: number;
  y: number;
  busyState: string;
  carryingTray: TrayItem | null;
  carryingWaste: boolean;
}

export interface SaveData {
  money: number;
  level?: number;
  xp?: number;
  globalDay: number;
  timeMinutes?: number; // Exact last clock time (660..1380) so player resumes right where they left off!
  currentFloor?: FloorId;
  ownerX?: number;
  ownerY?: number;
  ownerCarryingTrays?: TrayItem[];
  ownerCarryingWaste?: number;
  liveTables?: SavedTableState[];
  liveCustomers?: Customer[];
  liveOrders?: Order[];
  liveReadyTrays?: TrayItem[];
  liveCars?: ParkedCar[];
  liveStaff?: SavedStaffState[];
  todayStats?: DailyRecord;
  reputation: number;
  hiredStaffIds: string[];
  staffUpgrades?: Record<string, number>;
  ownerUpgrades: Record<string, number>;
  claimedDailyTasks?: string[];
  claimedMilestones?: string[];
  dailyTaskDay?: number;
  dailyCounters?: {
    cleaned: number;
    drinks: number;
    pizzas: number;
    digital: number;
  };
  history: DailyRecord[];
  totalOrdersLifetime: number;
  totalRevenueLifetime: number;
  soundEnabled: boolean;
  savedAtIso?: string;
}

export function loadSave(): SaveData | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SaveData;
    if (typeof parsed.money !== 'number' || typeof parsed.globalDay !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeSave(data: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
