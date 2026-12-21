import { DailyRecord } from './types';

const STORAGE_KEY = 'buns_n_roses_cafe_save_v1';

export interface SaveData {
  money: number;
  level?: number;
  xp?: number;
  globalDay: number;
  reputation: number;
  hiredStaffIds: string[];
  ownerUpgrades: Record<string, number>;
  history: DailyRecord[];
  totalOrdersLifetime: number;
  totalRevenueLifetime: number;
  soundEnabled: boolean;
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
