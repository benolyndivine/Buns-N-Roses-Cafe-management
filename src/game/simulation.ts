import { getCalendarInfo } from './calendarData';
import {
  ALL_TABLES,
  CASHIER_INSIDE_POINT,
  CASHIER_QUEUE_BASE,
  DUSTBIN_POINT,
  DUSTBIN_UP_POINT,
  ENTRANCE_POINT,
  getInsideZone,
  getTableSeatOffsets,
  MAIN_ZONES,
  resolveCollisions,
  SERVICE_PICKUP_POINT,
  STAIRS_MAIN_POINT,
  STAIRS_UP_POINT,
  UPSTAIRS_ZONES,
  WORLD_H,
  WORLD_W,
} from './floorLayout';
import { CATEGORY_COLOR } from './foodModels3d';
import { isItemAvailableAt, isPizzaHour, MENU_ITEMS, MENU_MAP } from './menuData';
import { sound } from './sound';
import { getUpgradeCost, OWNER_UPGRADES, STAFF_ROSTER } from './staffData';
import { clearSave, loadSave, SaveData, writeSave } from './storage';
import { getCurrentUser, saveGameToCloud } from '../firebase/firebaseService';
import { checkPlayGamesSignIn, isPlayGamesAvailable, saveToPlayGames } from './playGamesService';
import {
  Customer,
  DailyRecord,
  FloatingText,
  FloorId,
  GameSnapshot,
  HairStyle,
  InteractionPrompt,
  LevelUpSnapshot,
  MenuCategory,
  MissionGuide,
  Order,
  OrderItem,
  OwnerState,
  Particle,
  PartyMember,
  PaymentMethod,
  PayrollSnapshot,
  StaffMember,
  TableState,
  TrayItem,
} from './types';

const CUSTOMER_NAMES = [
  'Aarav', 'Priya', 'Karthik', 'Meera', 'Rohan', 'Ananya', 'Vikram', 'Divya',
  'Siddharth', 'Kavya', 'Arjun', 'Sneha', 'Nikhil', 'Pooja', 'Rahul', 'Neha',
  'Varun', 'Shruti', 'Deepak', 'Aishwarya', 'Kiran', 'Maya', 'Sanjay', 'Keerthi',
  'Harish', 'Swathi', 'Manoj', 'Bhavna', 'Adithya', 'Riya', 'Surya', 'Nandini',
];

const SHIRT_COLORS = [
  '#f43f5e', '#38bdf8', '#fbbf24', '#a78bfa', '#34d399', '#fb923c',
  '#ec4899', '#60a5fa', '#e879f9', '#2dd4bf', '#f87171', '#facc15',
];

const HAIR_COLORS = ['#18181b', '#27272a', '#451a03', '#3f2e21', '#1c1917', '#5c2d16'];
const HAIR_STYLES: HairStyle[] = ['bun', 'ponytail', 'bob', 'short', 'sidepart'];
const SKIN_COLORS = ['#f5cba7', '#e0ac69', '#d4a373', '#c68642', '#f1c27d'];

const LEVEL_TITLES: { title: string; perk: string }[] = [
  { title: 'Tiny Garden Starter', perk: 'Welcome to Buns N Roses!' },
  { title: 'Cozy Corner Cafe', perk: '+10% Customer Tips unlocked!' },
  { title: 'Garden Dining Hit', perk: '+12% Faster Arrivals unlocked!' },
  { title: 'Artisan Pizza Spot', perk: 'Evening Rush Bonus unlocked!' },
  { title: 'Local Favorite Bistro', perk: '+15% VIP Guest Chance!' },
  { title: 'Boutique Cafe Lounge', perk: 'Higher Reputation Growth!' },
  { title: 'Weekend Hotspot', perk: '+20% Tip Aura unlocked!' },
  { title: 'City Garden Icon', perk: 'Peak Crowd Capacity Boost!' },
  { title: 'Buns N Roses Legend', perk: 'Master Restaurateur Status!' },
  { title: 'Hospitality Empire', perk: 'Maximum Fame & Prestige!' },
];

function getXpForLevel(level: number): number {
  return Math.round(120 + (level - 1) * 95);
}

function getLevelInfo(level: number): { title: string; perk: string } {
  return LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)];
}

const STATION_COLORS = {
  kitchen: '#fb923c',
  pizza: '#ef4444',
  bakery: '#fbbf24',
  cafe: '#c084fc',
};

const START_MINUTE = 11 * 60; // 11:00 AM
const END_MINUTE = 23 * 60; // 11:00 PM
const REAL_SEC_TO_GAME_MIN = 3.0; // 12 hrs = ~4 real minutes at 1x

function createEmptyDaily(globalDay: number): DailyRecord {
  const cal = getCalendarInfo(globalDay);
  return {
    dayIndex: globalDay,
    month: cal.month,
    dayOfMonth: cal.dayOfMonth,
    dayOfWeek: cal.dayOfWeek,
    festivalName: cal.festivalName,
    isWeekend: cal.isWeekend,
    revenue: 0,
    gstCollected: 0,
    cogs: 0,
    tips: 0,
    salariesPaid: 0,
    upgradesPaid: 0,
    ordersServed: 0,
    customersLost: 0,
    cashTotal: 0,
    upiTotal: 0,
    cardTotal: 0,
    itemCounts: {},
  };
}

let uidCounter = 1;
const uid = (prefix: string) => `${prefix}_${uidCounter++}_${Math.random().toString(36).slice(2, 6)}`;

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function moveToward(obj: { x: number; y: number }, tx: number, ty: number, step: number): boolean {
  const d = dist(obj.x, obj.y, tx, ty);
  if (d <= step) {
    obj.x = tx;
    obj.y = ty;
    return true;
  }
  obj.x += ((tx - obj.x) / d) * step;
  obj.y += ((ty - obj.y) / d) * step;
  return false;
}

export class CafeSimulation {
  public started = false;
  public paused = false;
  public speedMultiplier: 1 | 2 = 1;
  public lightingMode: 'auto' | 'day' | 'night' = 'auto';
  public money = 10000; // ₹10,000 starting capital — build your empire!
  public level = 1;
  public xp = 0;
  public pendingLevelUp: LevelUpSnapshot | null = null;
  public globalDay = 1;
  public timeMinutes = 11 * 60 + 20; // start at 11:20 AM
  public reputation = 4.4;
  public streak = 0;
  public currentFloor: FloorId = 'main';

  public owner: OwnerState = {
    name: 'Nikitha',
    floor: 'main',
    x: 370,
    y: 515,
    vx: 0,
    vy: 0,
    facing: 0,
    walkCycle: 0,
    carryingTrays: [],
    carryingWaste: 0,
    actionProgress: 0,
    actionLabel: '',
    insideZone: 'none',
  };

  public tables: TableState[] = [];
  public customers: Customer[] = [];
  public orders: Order[] = [];
  public readyTrays: TrayItem[] = [];
  public staff: StaffMember[] = [];
  public ownerUpgrades: Record<string, number> = {};
  public particles: Particle[] = [];
  public floatingTexts: FloatingText[] = [];

  public todayStats: DailyRecord = createEmptyDaily(1);
  public history: DailyRecord[] = [];
  public totalOrdersLifetime = 0;
  public totalRevenueLifetime = 0;

  public joyX = 0;
  public joyY = 0;
  public keys: Record<string, boolean> = {};
  public elapsed = 0;

  public interaction: InteractionPrompt = { kind: 'none', label: '' };
  public toast: { id: number; text: string; tone: 'rose' | 'emerald' | 'amber' | 'sky' } | null = null;
  private toastTimer = 0;
  private toastId = 1;

  public pendingPayroll: PayrollSnapshot | null = null;
  public dayEndedSummary: DailyRecord | null = null;
  public pizzaNotifiedToday = false;
  private spawnTimer = 3.6;
  private archanaTimer = 0;
  private autoSaveTimer = 12;
  private listeners: Set<() => void> = new Set();
  private snapshotTimer = 0;
  public hasSavedGame = false;

  constructor() {
    this.hasSavedGame = loadSave() !== null;
    this.resetWorldObjects();
    // Seed a couple of charming preview customers in the background even on title screen
    this.spawnCustomer();
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  public emit(): void {
    this.listeners.forEach((fn) => fn());
  }

  public showToast(text: string, tone: 'rose' | 'emerald' | 'amber' | 'sky' = 'rose'): void {
    this.toast = { id: this.toastId++, text, tone };
    this.toastTimer = 3.4;
    this.emit();
  }

  private resetWorldObjects(): void {
    this.tables = ALL_TABLES.map((def) => ({
      def,
      assignedNumber: null, // unassigned initially on Main Floor (+ No.)!
      status: 'empty',
      customerId: null,
      cleanProgress: 0,
      dirtyIntensity: 0,
      hasWasteBag: false,
      orderId: null,
    }));

    this.staff = STAFF_ROSTER.map((def) => ({
      def,
      hired: Boolean(def.starter),
      floor: def.floor,
      x: def.homeX,
      y: def.homeY,
      targetX: def.homeX,
      targetY: def.homeY,
      walkCycle: 0,
      busyState: 'idle',
      activeOrderId: null,
      activeTableId: null,
      carryingTray: null,
      carryingWaste: false,
      speechTimer: 0,
      speechText: '',
    }));
  }

  public startNewGame(): void {
    sound.unlock();
    clearSave();
    this.money = 10000; // ₹10,000 start!
    this.level = 1;
    this.xp = 0;
    this.pendingLevelUp = null;
    this.globalDay = 1;
    this.timeMinutes = 11 * 60 + 15;
    this.reputation = 4.4;
    this.streak = 0;
    this.ownerUpgrades = {};
    this.history = [];
    this.totalOrdersLifetime = 0;
    this.totalRevenueLifetime = 0;
    this.customers = [];
    this.orders = [];
    this.readyTrays = [];
    this.particles = [];
    this.floatingTexts = [];
    this.pendingPayroll = null;
    this.dayEndedSummary = null;
    this.pizzaNotifiedToday = false;
    this.todayStats = createEmptyDaily(1);
    this.resetWorldObjects();
    this.owner.x = 370;
    this.owner.y = 515;
    this.owner.floor = 'main';
    this.owner.carryingTrays = [];
    this.owner.carryingWaste = 0;
    this.currentFloor = 'main';
    this.started = true;
    this.paused = false;
    this.spawnTimer = 3.2;
    this.archanaTimer = 0;
    this.spawnCustomer();
    this.showToast('Start with ₹10,000 & Chef Dinesh! Level up & hire your team!', 'rose');
    this.emit();
  }

  public continueGame(): void {
    sound.unlock();
    const save = loadSave();
    if (!save) {
      this.startNewGame();
      return;
    }
    this.money = save.money;
    this.level = save.level ?? 1;
    this.xp = save.xp ?? 0;
    this.pendingLevelUp = null;
    this.globalDay = save.globalDay;
    this.reputation = save.reputation;
    this.ownerUpgrades = { ...save.ownerUpgrades };
    this.history = save.history ?? [];
    this.totalOrdersLifetime = save.totalOrdersLifetime ?? 0;
    this.totalRevenueLifetime = save.totalRevenueLifetime ?? 0;
    sound.setSfxEnabled(save.soundEnabled ?? sound.sfxEnabled);

    this.resetWorldObjects();
    this.staff.forEach((s) => {
      s.hired = Boolean(s.def.starter) || save.hiredStaffIds.includes(s.def.id);
    });

    this.customers = [];
    this.orders = [];
    this.readyTrays = [];
    this.particles = [];
    this.floatingTexts = [];
    this.todayStats = createEmptyDaily(this.globalDay);
    this.timeMinutes = 11 * 60 + 15;
    this.pizzaNotifiedToday = false;
    this.owner.floor = 'main';
    this.owner.x = 370;
    this.owner.y = 515;
    this.owner.carryingTrays = [];
    this.owner.carryingWaste = 0;
    this.currentFloor = 'main';
    this.started = true;
    this.paused = false;
    this.dayEndedSummary = null;
    this.spawnTimer = 1.4;
    this.checkSalaryDay();
    this.spawnCustomer();
    this.showToast(`Welcome back Nikitha! Day ${getCalendarInfo(this.globalDay).dayOfMonth} (${getCalendarInfo(this.globalDay).dayOfWeek})`, 'emerald');
    this.emit();
  }

  public getSavePayload(): SaveData {
    return {
      money: Math.round(this.money),
      level: this.level,
      xp: this.xp,
      globalDay: this.globalDay,
      reputation: this.reputation,
      hiredStaffIds: this.staff.filter((s) => s.hired).map((s) => s.def.id),
      ownerUpgrades: this.ownerUpgrades,
      history: this.history,
      totalOrdersLifetime: this.totalOrdersLifetime,
      totalRevenueLifetime: this.totalRevenueLifetime,
      soundEnabled: sound.sfxEnabled,
    };
  }

  public applySaveData(save: SaveData): void {
    this.money = save.money;
    this.level = save.level ?? 1;
    this.xp = save.xp ?? 0;
    this.pendingLevelUp = null;
    this.globalDay = save.globalDay ?? 1;
    this.reputation = save.reputation ?? 4.4;
    this.ownerUpgrades = { ...(save.ownerUpgrades ?? {}) };
    this.history = save.history ?? [];
    this.totalOrdersLifetime = save.totalOrdersLifetime ?? 0;
    this.totalRevenueLifetime = save.totalRevenueLifetime ?? 0;
    this.staff.forEach((s) => {
      s.hired = Boolean(s.def.starter) || (save.hiredStaffIds ?? []).includes(s.def.id);
      s.floor = s.def.id === 'midhun' ? 'upstairs' : s.def.floor;
      s.x = s.def.homeX;
      s.y = s.def.homeY;
    });
    this.todayStats = createEmptyDaily(this.globalDay);
    this.started = true;
    this.paused = false;
    this.saveGame();
    this.emit();
  }

  public saveGame(): void {
    const payload = this.getSavePayload();
    writeSave(payload);
    this.hasSavedGame = true;
    // Automatically back up to Firebase Firestore whenever a Google user is signed in!
    const user = getCurrentUser();
    if (user) {
      saveGameToCloud(user.uid, payload).catch(() => {});
    }
    // Automatically back up to Google Play Games Saved Games on Android if signed in!
    if (isPlayGamesAvailable()) {
      checkPlayGamesSignIn()
        .then((pg) => {
          if (pg) saveToPlayGames(payload).catch(() => {});
        })
        .catch(() => {});
    }
  }

  public get upstairsUnlocked(): boolean {
    return (this.ownerUpgrades['cafe_upstairs'] ?? 0) >= 1;
  }

  public getOwnerCarryCapacity(): number {
    return 1 + (this.ownerUpgrades['nikitha_tray'] ?? 0);
  }

  public getOwnerSpeed(): number {
    return 185 + (this.ownerUpgrades['nikitha_speed'] ?? 0) * 28;
  }

  public getCleanDuration(): number {
    return Math.max(0.45, 1.45 - (this.ownerUpgrades['nikitha_clean'] ?? 0) * 0.24);
  }

  public getTipMultiplier(): number {
    return 1 + (this.ownerUpgrades['nikitha_pos'] ?? 0) * 0.14;
  }

  public getKitchenSpeedMultiplier(): number {
    let mult = 1 + (this.ownerUpgrades['cafe_kitchen'] ?? 0) * 0.22;
    if (this.isStaffHired('arun')) mult += 0.25;
    if (this.isStaffHired('pizza_master')) mult += 0.4;
    if (this.isStaffHired('midhun')) mult += 0.2;
    if (this.isStaffHired('gowthum')) mult += 0.28;
    if (this.isStaffHired('raja')) mult += 0.32;
    return mult;
  }

  public isStaffHired(id: string): boolean {
    return this.staff.some((s) => s.def.id === id && s.hired);
  }

  public switchFloor(floor: FloorId): void {
    if (floor === 'upstairs' && !this.upstairsUnlocked) {
      this.showToast('Unlock Upstairs Cafe & AC in Laptop → Upgrades (₹9,000)!', 'amber');
      sound.error();
      return;
    }
    this.currentFloor = floor;
    this.owner.floor = floor;
    if (floor === 'upstairs') {
      this.owner.x = STAIRS_UP_POINT.x + 56;
      this.owner.y = STAIRS_UP_POINT.y + 10;
    } else {
      this.owner.x = STAIRS_MAIN_POINT.x - 62;
      this.owner.y = STAIRS_MAIN_POINT.y + 8;
    }
    sound.click();
    this.emit();
  }

  public setJoystick(dx: number, dy: number): void {
    this.joyX = dx;
    this.joyY = dy;
  }

  public togglePause(): void {
    this.paused = !this.paused;
    sound.click();
    this.emit();
  }

  public toggleSpeed(): void {
    this.speedMultiplier = this.speedMultiplier === 1 ? 2 : 1;
    sound.click();
    this.emit();
  }

  public cycleLightingMode(): void {
    this.lightingMode =
      this.lightingMode === 'auto' ? 'night' : this.lightingMode === 'night' ? 'day' : 'auto';
    const msg =
      this.lightingMode === 'night'
        ? '🌙 Night View & Lamp Lights ON!'
        : this.lightingMode === 'day'
        ? '☀️ Daylight View ON'
        : '✨ Auto Day → Night Cycle';
    this.showToast(msg, this.lightingMode === 'night' ? 'amber' : 'sky');
    sound.click();
    this.emit();
  }

  public toggleSound(): void {
    sound.setSfxEnabled(!sound.sfxEnabled);
    if (sound.sfxEnabled) sound.click();
    this.emit();
  }

  public dismissLevelUp(): void {
    this.pendingLevelUp = null;
    this.paused = false;
    sound.click();
    this.emit();
  }

  public awardXP(amount: number, fxX?: number, fxY?: number): void {
    this.xp += amount;
    if (fxX !== undefined && fxY !== undefined) {
      this.spawnFloating(fxX, fxY - 46, `+${amount} XP`, '#fde047', this.currentFloor, 12);
    }
    const needed = getXpForLevel(this.level);
    if (this.xp >= needed) {
      this.xp -= needed;
      this.level += 1;
      const bonus = 2000 + this.level * 1250;
      this.money += bonus;
      const info = getLevelInfo(this.level);
      this.pendingLevelUp = {
        newLevel: this.level,
        title: info.title,
        cashBonus: bonus,
        perkUnlocked: info.perk,
      };
      this.paused = true;
      sound.levelUp();
      this.spawnParticles(this.owner.x, this.owner.y, '#fbbf24', 28, this.owner.floor, 'confetti');
      this.saveGame();
      this.emit();
    }
  }

  public dismissPayroll(): void {
    this.pendingPayroll = null;
    this.paused = false;
    sound.click();
    this.emit();
  }

  public startNextDay(): void {
    this.dayEndedSummary = null;
    this.globalDay += 1;
    this.todayStats = createEmptyDaily(this.globalDay);
    this.timeMinutes = START_MINUTE;
    this.pizzaNotifiedToday = false;
    this.customers = [];
    this.orders = [];
    this.readyTrays = [];
    this.owner.carryingTrays = [];
    this.owner.carryingWaste = 0;
    this.owner.floor = 'main';
    this.currentFloor = 'main';
    this.owner.x = 370;
    this.owner.y = 515;
    this.tables.forEach((t) => {
      t.status = 'empty';
      t.customerId = null;
      t.orderId = null;
      t.cleanProgress = 0;
      t.dirtyIntensity = 0;
      t.hasWasteBag = false;
      t.servedDishColor = undefined;
    });
    this.staff.forEach((s) => {
      s.busyState = 'idle';
      s.activeOrderId = null;
      s.activeTableId = null;
      s.carryingTray = null;
      s.carryingWaste = false;
      s.floor = s.def.floor;
      s.x = s.def.homeX;
      s.y = s.def.homeY;
    });
    this.paused = false;
    this.spawnTimer = 1.4;
    this.saveGame();

    const cal = getCalendarInfo(this.globalDay);
    if (cal.isSalaryDay) {
      this.checkSalaryDay();
    } else if (cal.festivalName) {
      this.showToast(`🎉 ${cal.festivalName}! Huge Festival Rush Today!`, 'amber');
    } else if (cal.isWeekend) {
      this.showToast(`🔥 ${cal.dayOfWeek} Weekend Rush! Expect busy tables!`, 'rose');
    } else {
      this.showToast(`${cal.monthName} Day ${cal.dayOfMonth} — ${cal.dayOfWeek} Open!`, 'emerald');
    }
    this.emit();
  }

  public endDayEarly(): void {
    this.finishCurrentDay();
  }

  private checkSalaryDay(): void {
    const cal = getCalendarInfo(this.globalDay);
    if (!cal.isSalaryDay) return;
    if (this.todayStats.salariesPaid > 0) return;

    const hired = this.staff.filter((s) => s.hired);
    if (hired.length === 0) return;

    const items = hired.map((s) => ({
      name: s.def.name,
      roleTitle: s.def.roleTitle,
      amount: s.def.monthlySalary,
    }));
    const totalAmount = items.reduce((sum, i) => sum + i.amount, 0);
    const balanceBefore = this.money;
    this.money = Math.max(-50000, this.money - totalAmount);
    this.todayStats.salariesPaid += totalAmount;
    this.pendingPayroll = {
      month: cal.month,
      dayOfMonth: cal.dayOfMonth,
      items,
      totalAmount,
      balanceBefore,
      balanceAfter: this.money,
    };
    this.paused = true;
    sound.salaryDay();
    this.saveGame();
    this.emit();
  }

  private finishCurrentDay(): void {
    // Archive day
    this.history = [...this.history.filter((h) => h.dayIndex !== this.todayStats.dayIndex), { ...this.todayStats }];
    this.dayEndedSummary = { ...this.todayStats };
    this.paused = true;
    sound.upgrade();
    this.saveGame();
    this.emit();
  }

  // Called by Laptop POS when assigning table number!
  public assignTableNumber(tableId: string, num: number): { ok: boolean; error?: string } {
    const cleanNum = Math.floor(num);
    if (isNaN(cleanNum) || cleanNum < 1 || cleanNum > 99) {
      return { ok: false, error: 'Enter table # between 1 and 99' };
    }
    const existing = this.tables.find((t) => t.assignedNumber === cleanNum && t.def.id !== tableId);
    if (existing) {
      return { ok: false, error: `Table #${cleanNum} is already assigned!` };
    }
    const target = this.tables.find((t) => t.def.id === tableId);
    if (!target) return { ok: false, error: 'Table not found' };
    target.assignedNumber = cleanNum;
    sound.click();
    this.spawnFloating(target.def.x, target.def.y - 38, `Table #${cleanNum}`, '#38bdf8', target.def.floor, 15);
    this.awardXP(8);
    this.emit();
    return { ok: true };
  }

  // Creates & prints KOT for a customer's order
  public submitOrderKOT(
    customerId: string,
    tableId: string,
    items: OrderItem[],
    assignedTableNumber: number,
    printBillNow: boolean
  ): Order | null {
    const customer = this.customers.find((c) => c.id === customerId);
    const table = this.tables.find((t) => t.def.id === tableId);
    if (!customer || !table || items.length === 0) return null;

    if (table.assignedNumber !== assignedTableNumber) {
      table.assignedNumber = assignedTableNumber;
    }

    const subtotal = items.reduce((s, it) => s + (it.price + (it.withAddon ? it.addonPrice ?? 0 : 0)) * it.qty, 0);
    const gst = Math.round(subtotal * 0.05);
    const total = subtotal + gst;
    const costTotal = items.reduce((s, it) => s + it.cost * it.qty, 0);

    // Base cook duration scales by item count & stations
    const rawPrep = items.reduce((s, it) => {
      const m = MENU_MAP[it.menuId];
      return s + (m ? m.prepSeconds : 5) * Math.min(it.qty, 2);
    }, 0);
    const cookDuration = clamp(rawPrep * 0.55 + 4, 5, 16) / this.getKitchenSpeedMultiplier();

    items.forEach((it) => {
      if (!it.category && MENU_MAP[it.menuId]) it.category = MENU_MAP[it.menuId].category;
    });
    const primaryCategory: MenuCategory = items[0]?.category ?? MENU_MAP[items[0]?.menuId]?.category ?? 'To Start';

    const order: Order = {
      id: uid('ord'),
      tableId,
      assignedTableNumber,
      customerId,
      customerName: customer.name,
      floor: table.def.floor,
      items,
      primaryCategory,
      subtotal,
      gst,
      total,
      costTotal,
      paymentTiming: customer.paymentTiming,
      paymentMethod: null,
      paid: false,
      kotPrinted: true,
      billPrinted: printBillNow,
      status: 'cooking',
      cookProgress: 0,
      cookDuration,
      assignedChefId: 'dinesh',
      createdAtMinute: this.timeMinutes,
      dayNumber: this.globalDay,
      tip: 0,
    };

    this.orders.push(order);
    customer.orderId = order.id;
    customer.patience = Math.min(customer.maxPatience, customer.patience + 30);
    table.orderId = order.id;
    table.status = 'waiting_food';

    // Track ingredient COGS immediately when KOT goes to kitchen
    this.todayStats.cogs += costTotal;
    items.forEach((it) => {
      this.todayStats.itemCounts[it.menuId] = (this.todayStats.itemCounts[it.menuId] ?? 0) + it.qty;
    });

    sound.kotPrint();
    this.spawnFloating(446, 560, `KOT → #${assignedTableNumber}`, '#fb7185', 'main', 14);
    this.spawnParticles(446, 575, '#fb7185', 8, 'main', 'spark');
    this.awardXP(15);

      // If post-pay, send customer straight back to their exact CHAIR seat!
    if (customer.paymentTiming === 'postpay') {
      const seat = getTableSeatOffsets(table.def)[customer.leaderSeatIndex] ?? { x: table.def.x, y: table.def.y - 26, facing: 0 };
      customer.state = 'returning_to_table';
      customer.targetX = seat.x;
      customer.targetY = seat.y;
      customer.bubbleText = 'Waiting food';
    }

    this.emit();
    return order;
  }

  public markBillPrinted(orderId: string): void {
    const order = this.orders.find((o) => o.id === orderId);
    if (order) {
      order.billPrinted = true;
      sound.kotPrint();
      this.emit();
    }
  }

  // Finalize payment (Cash / UPI / Card)
  public completePayment(orderId: string, method: PaymentMethod, exactChangeBonus = false): void {
    const order = this.orders.find((o) => o.id === orderId);
    if (!order || order.paid) return;

    order.paid = true;
    order.paymentMethod = method;

    const customer = this.customers.find((c) => c.id === order.customerId);
    const levelTipBoost = 1 + (this.level - 1) * 0.05;
    const tipBase = customer ? Math.round(order.subtotal * (customer.patience / 100) * 0.08 * this.getTipMultiplier() * levelTipBoost) : 0;
    const bonus = exactChangeBonus ? 25 : 0;
    const totalTip = tipBase + bonus + (customer?.isVIP ? 120 : 0);
    order.tip = totalTip;

    this.money += order.total + totalTip;
    this.todayStats.revenue += order.subtotal;
    this.todayStats.gstCollected += order.gst;
    this.todayStats.tips += totalTip;
    this.totalRevenueLifetime += order.total + totalTip;

    if (method === 'cash') this.todayStats.cashTotal += order.total;
    if (method === 'upi') this.todayStats.upiTotal += order.total;
    if (method === 'card') this.todayStats.cardTotal += order.total;

    this.streak += 1;
    this.reputation = clamp(this.reputation + 0.04, 1, 5);

    if (method === 'upi') sound.upiSuccess();
    else sound.cashRegister();

    this.spawnFloating(
      MAIN_ZONES.cashier.x,
      MAIN_ZONES.cashier.y - 45,
      `+₹${order.total}${totalTip > 0 ? ` (+₹${totalTip} tip)` : ''}`,
      '#34d399',
      'main',
      16
    );
    this.spawnParticles(MAIN_ZONES.cashier.x, MAIN_ZONES.cashier.y - 25, '#34d399', 14, 'main', 'spark');

    if (customer) {
      customer.paid = true;
      customer.patience = customer.maxPatience;
      const table = this.tables.find((t) => t.def.id === customer.tableId);
      if (order.paymentTiming === 'prepay' && customer.state === 'waiting_at_counter' && table) {
        const seat = getTableSeatOffsets(table.def)[customer.leaderSeatIndex] ?? { x: table.def.x, y: table.def.y - 26, facing: 0 };
        customer.state = 'returning_to_table';
        customer.targetX = seat.x;
        customer.targetY = seat.y;
        customer.bubbleText = 'Waiting food';
      } else if (order.paymentTiming === 'postpay' && customer.state === 'waiting_to_pay') {
        // Done! Leaves happily!
        order.status = 'completed';
        this.todayStats.ordersServed += 1;
        this.totalOrdersLifetime += 1;
        customer.state = 'leaving';
        customer.mood = 'happy';
        customer.targetX = ENTRANCE_POINT.x;
        customer.targetY = ENTRANCE_POINT.y;
        this.spawnParticles(customer.x, customer.y - 20, '#fb7185', 6, customer.floor, 'heart');
        if (table) {
          table.status = 'dirty';
          table.customerId = null;
          table.orderId = null;
          table.dirtyIntensity = 1;
          table.hasWasteBag = true;
        }
      }
    }

    this.saveGame();
    this.awardXP(exactChangeBonus ? 32 : customer?.isVIP ? 45 : 22);
    this.emit();
  }

  public hireStaff(staffId: string): { ok: boolean; error?: string } {
    const member = this.staff.find((s) => s.def.id === staffId);
    if (!member) return { ok: false, error: 'Not found' };
    if (member.hired) return { ok: false, error: 'Already hired' };
    if (this.money < member.def.hireCost) {
      sound.error();
      return { ok: false, error: `Need ₹${member.def.hireCost.toLocaleString('en-IN')}` };
    }
    this.money -= member.def.hireCost;
    this.todayStats.upgradesPaid += member.def.hireCost;
    member.hired = true;
    // Midhun ALWAYS works upstairs at the Coffee machine & mocktail bar!
    member.floor = member.def.id === 'midhun' ? 'upstairs' : member.def.floor;
    member.x = member.def.homeX;
    member.y = member.def.homeY;
    sound.upgrade();
    this.showToast(`Hired ${member.def.name} (${member.def.roleTitle})! Salary paid on the 3rd.`, 'emerald');
    this.spawnParticles(member.x, member.y, member.def.color, 18, member.floor, 'confetti');
    this.saveGame();
    this.awardXP(65);
    this.emit();
    return { ok: true };
  }

  public buyUpgrade(upgradeId: string): { ok: boolean; error?: string } {
    const def = OWNER_UPGRADES.find((u) => u.id === upgradeId);
    if (!def) return { ok: false, error: 'Not found' };
    const lvl = this.ownerUpgrades[upgradeId] ?? 0;
    if (lvl >= def.maxLevel) return { ok: false, error: 'Maxed out' };
    const cost = getUpgradeCost(def, lvl);
    if (this.money < cost) {
      sound.error();
      return { ok: false, error: `Need ₹${cost.toLocaleString('en-IN')}` };
    }
    this.money -= cost;
    this.todayStats.upgradesPaid += cost;
    this.ownerUpgrades[upgradeId] = lvl + 1;
    sound.upgrade();
    this.showToast(`${def.name} upgraded to Lv ${lvl + 1}!`, 'emerald');
    this.spawnParticles(this.owner.x, this.owner.y, '#fbbf24', 18, this.owner.floor, 'confetti');
    this.saveGame();
    this.awardXP(55);
    this.emit();
    return { ok: true };
  }

  // Triggered when user taps the contextual Action button (or presses E / Space)
  public triggerInteract(): 'open_laptop' | 'none' {
    const p = this.interaction;
    if (p.kind === 'cashier') {
      sound.click();
      return 'open_laptop';
    }
    if (p.kind === 'stairs') {
      this.switchFloor(this.currentFloor === 'main' ? 'upstairs' : 'main');
      return 'none';
    }
    if (p.kind === 'service_counter') {
      this.pickupTraysForOwner();
      return 'none';
    }
    if (p.kind === 'table_serve' && p.targetId) {
      this.serveTableByOwner(p.targetId);
      return 'none';
    }
    if (p.kind === 'dustbin') {
      if (this.owner.carryingWaste > 0) {
        this.owner.carryingWaste = 0;
        sound.trash();
        this.spawnFloating(this.owner.x, this.owner.y - 26, 'Trash binned! ✓', '#34d399', this.owner.floor, 14);
        this.awardXP(12);
        this.emit();
      }
      return 'none';
    }
    return 'none';
  }

  private pickupTraysForOwner(): void {
    const cap = this.getOwnerCarryCapacity();
    if (this.owner.carryingTrays.length >= cap) {
      this.showToast('Hands full! Upgrade Nikitha Tray Capacity in Laptop.', 'amber');
      return;
    }
    while (this.owner.carryingTrays.length < cap && this.readyTrays.length > 0) {
      const tray = this.readyTrays.shift()!;
      this.owner.carryingTrays.push(tray);
      sound.serve();
      this.spawnFloating(this.owner.x, this.owner.y - 30, `Picked #${tray.tableNumber}`, '#fbbf24', this.owner.floor, 13);
    }
    this.emit();
  }

  private serveTableByOwner(tableId: string): void {
    const idx = this.owner.carryingTrays.findIndex((t) => t.tableId === tableId);
    if (idx === -1) return;
    const [tray] = this.owner.carryingTrays.splice(idx, 1);
    this.completeFoodServe(tray.orderId, tableId, tray.color);
  }

  private completeFoodServe(orderId: string, tableId: string, color: string): void {
    const order = this.orders.find((o) => o.id === orderId);
    const table = this.tables.find((t) => t.def.id === tableId);
    const customer = order ? this.customers.find((c) => c.id === order.customerId) : undefined;
    if (!order || !table) return;

    order.status = 'served';
    table.status = 'eating';
    table.servedDishColor = color;
    table.servedItems = order.items.map((it) => ({ ...it }));
    table.servedCategories = order.items.map((it) => it.category ?? MENU_MAP[it.menuId]?.category ?? order.primaryCategory);
    if (customer) {
      customer.state = 'eating';
      customer.stateTimer = 9 + Math.random() * 4;
      customer.patience = Math.min(customer.maxPatience, customer.patience + 35);
      customer.bubbleText = 'Yum!';
    }
    sound.serve();
    this.spawnFloating(table.def.x, table.def.y - 34, `Served #${order.assignedTableNumber}!`, '#34d399', table.def.floor, 14);
    this.spawnParticles(table.def.x, table.def.y, '#fbbf24', 10, table.def.floor, 'spark');
    this.awardXP(25, table.def.x, table.def.y);
    this.emit();
  }

  private spawnCustomer(): void {
    const availableTables = this.tables.filter(
      (t) =>
        t.status === 'empty' &&
        (!t.def.requiresUpstairs || this.upstairsUnlocked)
    );
    if (availableTables.length === 0) return;

    // Weighted preference: upstairs AC tables popular when unlocked
    const table = availableTables[Math.floor(Math.random() * availableTables.length)];
    const cal = getCalendarInfo(this.globalDay);
    const pizzaNow = isPizzaHour(this.timeMinutes);

    // Build realistic wish list from Buns N Roses menu
    const availableMenu = MENU_ITEMS.filter((m) => isItemAvailableAt(m, this.timeMinutes));
    const itemCount = Math.random() < 0.45 ? 1 : Math.random() < 0.8 ? 2 : 3;
    const wishList: OrderItem[] = [];
    const used = new Set<string>();

    // Higher chance of Pizza during 6 PM - 10 PM!
    for (let i = 0; i < itemCount; i++) {
      let pool = availableMenu;
      if (i === 0 && pizzaNow && Math.random() < 0.45) {
        pool = availableMenu.filter((m) => m.category === 'Pizza');
      } else if (i === itemCount - 1 && itemCount >= 2 && Math.random() < 0.6) {
        pool = availableMenu.filter((m) => m.category === 'Coffee' || m.category === 'Mocktail' || m.category === 'Teas & more');
      }
      const pick = pool[Math.floor(Math.random() * pool.length)];
      if (!pick || used.has(pick.id)) continue;
      used.add(pick.id);
      const withAddon = Boolean(pick.addon && Math.random() < 0.3);
      wishList.push({
        menuId: pick.id,
        name: pick.name,
        price: pick.price,
        cost: pick.cost,
        qty: Math.random() < 0.2 ? 2 : 1,
        station: pick.station,
        withAddon,
        addonPrice: pick.addon?.price,
      });
    }
    if (wishList.length === 0) {
      const m = MENU_ITEMS[0];
      wishList.push({ menuId: m.id, name: m.name, price: m.price, cost: m.cost, qty: 1, station: m.station });
    }

    const isVIP = Math.random() < (cal.festivalName ? 0.2 : 0.09);
    const maxPat = (this.isStaffHired('watchman') ? 135 : 100) + (this.ownerUpgrades['nikitha_pos'] ?? 0) * 10;

    // Spawn realistic party of 2, 3, or 4 members depending on table seats!
    const partySize =
      table.def.seats >= 4
        ? (() => {
            const r = Math.random();
            return r < 0.25 ? 2 : r < 0.58 ? 3 : 4;
          })()
        : 2;

    const leaderSeatIndex = 0;
    const seatOffsets = getTableSeatOffsets(table.def);
    const leaderSeat = seatOffsets[leaderSeatIndex] ?? { x: table.def.x, y: table.def.y - 26, facing: 0 };

    const mainShirt = SHIRT_COLORS[Math.floor(Math.random() * SHIRT_COLORS.length)];
    const mainHair = HAIR_COLORS[Math.floor(Math.random() * HAIR_COLORS.length)];
    const mainSkin = SKIN_COLORS[Math.floor(Math.random() * SKIN_COLORS.length)];

    const mainHairStyle = HAIR_STYLES[Math.floor(Math.random() * HAIR_STYLES.length)];

    const partyMembers: PartyMember[] = [];
    for (let p = 0; p < partySize; p++) {
      partyMembers.push({
        id: uid('pm'),
        shirtColor: p === 0 ? mainShirt : SHIRT_COLORS[Math.floor(Math.random() * SHIRT_COLORS.length)],
        hairColor: p === 0 ? mainHair : HAIR_COLORS[Math.floor(Math.random() * HAIR_COLORS.length)],
        skinColor: p === 0 ? mainSkin : SKIN_COLORS[Math.floor(Math.random() * SKIN_COLORS.length)],
        hairStyle: p === 0 ? mainHairStyle : HAIR_STYLES[Math.floor(Math.random() * HAIR_STYLES.length)],
        seatIndex: p,
        isLeader: p === leaderSeatIndex,
        isVIP: p === 0 && isVIP,
      });
    }

    // Build appetizing multi-category wish list (1 item per member up to 3 dishes!)
    const desiredCount = Math.min(partySize, Math.random() < 0.5 ? 2 : 3);
    const wishListFixed: OrderItem[] = [];
    const usedIds = new Set<string>();
    for (let i = 0; i < desiredCount; i++) {
      let pool = availableMenu;
      if (i === 0 && pizzaNow && Math.random() < 0.5) {
        pool = availableMenu.filter((m) => m.category === 'Pizza');
      } else if (i === 0 && Math.random() < 0.3) {
        pool = availableMenu.filter((m) => m.category === 'Pasta' || m.category === 'Sandwich' || m.category === 'Big Plates');
      } else if (i === desiredCount - 1 && Math.random() < 0.65) {
        pool = availableMenu.filter((m) => m.category === 'Mocktail' || m.category === 'Coffee' || m.category === 'Teas & more');
      }
      const pick = pool[Math.floor(Math.random() * pool.length)];
      if (!pick || usedIds.has(pick.id)) continue;
      usedIds.add(pick.id);
      const withAddon = Boolean(pick.addon && Math.random() < 0.3);
      wishListFixed.push({
        menuId: pick.id,
        name: pick.name,
        price: pick.price,
        cost: pick.cost,
        qty: 1,
        station: pick.station,
        category: pick.category,
        withAddon,
        addonPrice: pick.addon?.price,
      });
    }
    const finalWish = wishListFixed.length > 0 ? wishListFixed : wishList;

    const cust: Customer = {
      id: uid('cust'),
      name: CUSTOMER_NAMES[Math.floor(Math.random() * CUSTOMER_NAMES.length)],
      floor: 'main',
      x: ENTRANCE_POINT.x,
      y: ENTRANCE_POINT.y,
      targetX: table.def.floor === 'upstairs' ? STAIRS_MAIN_POINT.x : leaderSeat.x,
      targetY: table.def.floor === 'upstairs' ? STAIRS_MAIN_POINT.y : leaderSeat.y,
      speed: 82 + Math.random() * 18,
      state: 'walking_to_table',
      tableId: table.def.id,
      partySize,
      partyMembers,
      leaderSeatIndex,
      patience: maxPat,
      maxPatience: maxPat,
      stateTimer: 0,
      shirtColor: mainShirt,
      hairColor: mainHair,
      skinColor: mainSkin,
      hairStyle: mainHairStyle,
      wishList: finalWish,
      paymentTiming: Math.random() < 0.58 ? 'prepay' : 'postpay',
      preferredPayment: (() => {
        const r = Math.random();
        return r < 0.42 ? 'upi' : r < 0.72 ? 'cash' : 'card';
      })(),
      orderId: null,
      paid: false,
      mood: 'happy',
      walkCycle: 0,
      isVIP,
    };

    table.status = 'seated_reading';
    table.customerId = cust.id;
    this.customers.push(cust);
    if (this.started) sound.customerArrive();
  }

  public update(rawDt: number): void {
    const dt = Math.min(rawDt, 0.05);
    this.elapsed += dt;

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.toast = null;
        this.emit();
      }
    }

    this.updateParticles(dt);

    if (!this.started || this.paused) {
      // Gentle ambient motion for preview customer on title screen
      if (!this.started) {
        this.customers.forEach((c) => this.updateCustomerVisualWalk(c, dt));
      }
      return;
    }

    const simDt = dt * this.speedMultiplier;

    // Advance cafe clock
    this.timeMinutes += simDt * REAL_SEC_TO_GAME_MIN;
    if (!this.pizzaNotifiedToday && isPizzaHour(this.timeMinutes)) {
      this.pizzaNotifiedToday = true;
      this.showToast('🍕 6:00 PM! Garden lights ON & Pizza menu is now OPEN until 10 PM!', 'amber');
      sound.orderBell();
    }
    if (this.timeMinutes >= END_MINUTE) {
      this.timeMinutes = END_MINUTE;
      this.finishCurrentDay();
      return;
    }

    // Spawn customers SLOW initially (calm opening!) and FAST after upgrades!
    const cal = getCalendarInfo(this.globalDay);
    const lightBoost = 1 + (this.ownerUpgrades['cafe_lights'] ?? 0) * 0.28;
    const marketingBoost = 1 + (this.ownerUpgrades['cafe_marketing'] ?? 0) * 0.45;
    const eveningBoost = this.timeMinutes >= 18 * 60 && this.timeMinutes <= 21.5 * 60 ? 1.3 : 1.0;
    const upgradeBoost = lightBoost * marketingBoost;
    const totalRush = cal.rushMultiplier * upgradeBoost * eveningBoost;

    this.spawnTimer -= simDt;
    if (this.spawnTimer <= 0) {
      const cap = this.upstairsUnlocked ? 18 : 12;
      if (this.customers.length < cap) {
        this.spawnCustomer();
      }
      // At Lv 0 (no upgrades): slow calm ~14-18s between customers.
      // With Lights + Marketing upgrades: speeds up dramatically down to ~2.2-3.5s!
      this.spawnTimer = clamp(15.5 / totalRush, 2.2, 16.5) + Math.random() * 2.5;
    }

    this.updateOwner(dt);
    this.updateOrders(simDt);
    this.updateCustomers(simDt);
    this.updateStaff(simDt);
    this.updateInteractions();

    sound.isNightMood = this.lightingMode === 'night' || (this.lightingMode === 'auto' && this.timeMinutes >= 17.5 * 60);
    this.autoSaveTimer -= dt;
    if (this.autoSaveTimer <= 0) {
      this.autoSaveTimer = 15;
      this.saveGame();
    }

    this.snapshotTimer += dt;
    if (this.snapshotTimer >= 0.18) {
      this.snapshotTimer = 0;
      this.emit();
    }
  }

  private updateCustomerVisualWalk(c: Customer, dt: number): void {
    const moved = !moveToward(c, c.targetX, c.targetY, c.speed * dt);
    if (moved) c.walkCycle += dt * 9;
  }

  private updateOwner(dt: number): void {
    let dx = this.joyX;
    let dy = this.joyY;
    if (this.keys['ArrowLeft'] || this.keys['KeyA']) dx -= 1;
    if (this.keys['ArrowRight'] || this.keys['KeyD']) dx += 1;
    if (this.keys['ArrowUp'] || this.keys['KeyW']) dy -= 1;
    if (this.keys['ArrowDown'] || this.keys['KeyS']) dy += 1;

    const len = Math.hypot(dx, dy);
    if (len > 0.05) {
      const mag = Math.min(1, len);
      dx = (dx / len) * mag;
      dy = (dy / len) * mag;
      const spd = this.getOwnerSpeed();
      this.owner.vx = dx * spd;
      this.owner.vy = dy * spd;
      const nx = clamp(this.owner.x + this.owner.vx * dt, 76, WORLD_W - 76);
      const ny = clamp(this.owner.y + this.owner.vy * dt, 92, WORLD_H - 42);
      const resolved = resolveCollisions(nx, ny, 16, this.owner.floor);
      this.owner.x = clamp(resolved.x, 76, WORLD_W - 76);
      this.owner.y = clamp(resolved.y, 92, WORLD_H - 42);
      this.owner.facing = Math.atan2(dy, dx);
      this.owner.walkCycle += dt * 11 * mag;
    } else {
      this.owner.vx = 0;
      this.owner.vy = 0;
    }
    this.owner.insideZone = getInsideZone(this.owner.x, this.owner.y, this.owner.floor);

    // Auto-pickup ready tray if walking right by Service counter!
    if (
      this.owner.floor === 'main' &&
      this.readyTrays.length > 0 &&
      this.owner.carryingTrays.length < this.getOwnerCarryCapacity() &&
      dist(this.owner.x, this.owner.y, SERVICE_PICKUP_POINT.x, SERVICE_PICKUP_POINT.y) < 76
    ) {
      this.pickupTraysForOwner();
    }

    // Auto-serve if carrying tray for a nearby table!
    if (this.owner.carryingTrays.length > 0) {
      for (const tray of [...this.owner.carryingTrays]) {
        const tbl = this.tables.find((t) => t.def.id === tray.tableId);
        if (tbl && tbl.def.floor === this.owner.floor && dist(this.owner.x, this.owner.y, tbl.def.x, tbl.def.y) < 72) {
          this.serveTableByOwner(tbl.def.id);
          break;
        }
      }
    }

    // Auto-drop waste bag if walking past Dustbin!
    const binPt = this.owner.floor === 'main' ? DUSTBIN_POINT : DUSTBIN_UP_POINT;
    if (this.owner.carryingWaste > 0 && dist(this.owner.x, this.owner.y, binPt.x, binPt.y) < 58) {
      this.owner.carryingWaste = 0;
      sound.trash();
      this.spawnFloating(binPt.x, binPt.y - 26, 'Trash binned! ✓', '#34d399', this.owner.floor, 14);
      this.spawnParticles(binPt.x, binPt.y, '#34d399', 8, this.owner.floor, 'circle');
      this.emit();
    }

    // Auto-wipe dirty table when Nikitha stands near it!
    let cleaning = false;
    for (const tbl of this.tables) {
      if (tbl.def.floor === this.owner.floor && tbl.status === 'dirty' && dist(this.owner.x, this.owner.y, tbl.def.x, tbl.def.y) < 68) {
        cleaning = true;
        tbl.cleanProgress += dt / this.getCleanDuration();
        this.owner.actionProgress = tbl.cleanProgress;
        this.owner.actionLabel = 'Wiping...';
        if (tbl.cleanProgress >= 1) {
          tbl.status = 'empty';
          tbl.cleanProgress = 0;
          tbl.dirtyIntensity = 0;
          if (tbl.hasWasteBag) {
            tbl.hasWasteBag = false;
            this.owner.carryingWaste += 1;
          }
          tbl.servedDishColor = undefined;
          sound.clean();
          this.spawnFloating(tbl.def.x, tbl.def.y - 32, 'Sparkling! Bin waste →', '#34d399', tbl.def.floor, 13);
          this.spawnParticles(tbl.def.x, tbl.def.y, '#38bdf8', 10, tbl.def.floor, 'spark');
          this.awardXP(18);
          this.emit();
        }
        break;
      }
    }
    if (!cleaning) {
      this.owner.actionProgress = 0;
      this.owner.actionLabel = '';
    }
  }

  private updateOrders(dt: number): void {
    for (const order of this.orders) {
      if (order.status === 'cooking') {
        order.cookProgress += dt / order.cookDuration;
        if (order.cookProgress >= 1) {
          order.cookProgress = 1;
          order.status = 'ready';
          const mainStation = order.items[0]?.station ?? 'kitchen';
          const cats = order.items.map((it) => it.category ?? MENU_MAP[it.menuId]?.category ?? order.primaryCategory);
          this.readyTrays.push({
            id: uid('tray'),
            orderId: order.id,
            tableId: order.tableId,
            tableNumber: order.assignedTableNumber ?? 0,
            floor: order.floor,
            color: CATEGORY_COLOR[order.primaryCategory] ?? STATION_COLORS[mainStation],
            label: `#${order.assignedTableNumber ?? '?'}`,
            slotIndex: this.readyTrays.length,
            station: mainStation,
            category: order.primaryCategory,
            categories: cats,
          });
          sound.orderBell();
          this.spawnFloating(SERVICE_PICKUP_POINT.x, SERVICE_PICKUP_POINT.y - 32, `Ready #${order.assignedTableNumber}!`, '#fbbf24', 'main', 14);
        }
      }
    }
  }

  private updateCustomers(dt: number): void {
    const queue = this.customers.filter((c) => c.state === 'waiting_at_counter' || c.state === 'waiting_to_pay');
    const watchmanActive = this.isStaffHired('watchman');

    for (let i = this.customers.length - 1; i >= 0; i--) {
      const c = this.customers[i];
      const tbl = this.tables.find((t) => t.def.id === c.tableId);

      // Gentle patience drain while waiting
      if (c.state === 'waiting_at_counter' || c.state === 'waiting_to_pay' || c.state === 'waiting_food') {
        const drainRate = (c.state === 'waiting_food' ? 1.5 : 2.1) * (watchmanActive ? 0.55 : 1.0);
        c.patience = Math.max(0, c.patience - drainRate * dt);
        c.mood = c.patience > 55 ? 'happy' : c.patience > 25 ? 'neutral' : 'upset';

        if (c.patience <= 0) {
          // Walkout!
          this.todayStats.customersLost += 1;
          this.reputation = clamp(this.reputation - 0.12, 1, 5);
          this.streak = 0;
          if (tbl) {
            tbl.status = 'empty';
            tbl.customerId = null;
            tbl.orderId = null;
          }
          this.spawnFloating(c.x, c.y - 26, 'Left upset!', '#f87171', c.floor, 14);
          c.state = 'leaving';
          c.targetX = ENTRANCE_POINT.x;
          c.targetY = ENTRANCE_POINT.y;
          continue;
        }
      }

      if (c.state === 'walking_to_table' && tbl) {
        const seat = getTableSeatOffsets(tbl.def)[c.leaderSeatIndex] ?? { x: tbl.def.x, y: tbl.def.y - 26, facing: 0 };
        if (tbl.def.floor === 'upstairs' && c.floor === 'main') {
          if (moveToward(c, STAIRS_MAIN_POINT.x, STAIRS_MAIN_POINT.y, c.speed * dt)) {
            c.floor = 'upstairs';
            c.x = STAIRS_UP_POINT.x;
            c.y = STAIRS_UP_POINT.y;
            c.targetX = seat.x;
            c.targetY = seat.y;
          }
          c.walkCycle += dt * 9;
        } else {
          const moved = moveToward(c, seat.x, seat.y, c.speed * dt);
          if (!moved) {
            const res = resolveCollisions(c.x, c.y, 13, c.floor, c.tableId ?? undefined);
            c.x = res.x;
            c.y = res.y;
            c.walkCycle += dt * 9;
          } else {
            c.state = 'reading_menu';
            c.stateTimer = 3.2 + Math.random() * 2.2;
            c.bubbleText = 'Menu';
          }
        }
      } else if (c.state === 'reading_menu') {
        c.stateTimer -= dt;
        if (c.stateTimer <= 0) {
          c.state = 'walking_to_counter';
          c.bubbleText = 'Order';
          if (tbl) tbl.status = 'customer_at_counter';
        }
      } else if (c.state === 'walking_to_counter') {
        if (c.floor === 'upstairs') {
          if (moveToward(c, STAIRS_UP_POINT.x, STAIRS_UP_POINT.y, c.speed * dt)) {
            c.floor = 'main';
            c.x = STAIRS_MAIN_POINT.x;
            c.y = STAIRS_MAIN_POINT.y;
          }
          c.walkCycle += dt * 9;
        } else {
          const slot = queue.length;
          const qx = CASHIER_QUEUE_BASE.x - Math.min(slot, 4) * 28;
          const qy = CASHIER_QUEUE_BASE.y - Math.floor(slot / 5) * 28;
          if (moveToward(c, qx, qy, c.speed * dt)) {
            c.state = 'waiting_at_counter';
            sound.orderBell();
          } else {
            const res = resolveCollisions(c.x, c.y, 13, c.floor);
            c.x = res.x;
            c.y = res.y;
            c.walkCycle += dt * 9;
          }
        }
      } else if (c.state === 'waiting_at_counter' || c.state === 'waiting_to_pay') {
        const idx = queue.indexOf(c);
        const col = idx % 3;
        const row = Math.floor(idx / 3);
        const qx = CASHIER_QUEUE_BASE.x - col * 42;
        const qy = CASHIER_QUEUE_BASE.y - row * 40;
        moveToward(c, qx, qy, c.speed * 0.7 * dt);
      } else if (c.state === 'returning_to_table' && tbl) {
        const seat = getTableSeatOffsets(tbl.def)[c.leaderSeatIndex] ?? { x: tbl.def.x, y: tbl.def.y - 26, facing: 0 };
        if (tbl.def.floor === 'upstairs' && c.floor === 'main') {
          if (moveToward(c, STAIRS_MAIN_POINT.x, STAIRS_MAIN_POINT.y, c.speed * dt)) {
            c.floor = 'upstairs';
            c.x = STAIRS_UP_POINT.x;
            c.y = STAIRS_UP_POINT.y;
          }
          c.walkCycle += dt * 9;
        } else if (moveToward(c, seat.x, seat.y, c.speed * dt)) {
          c.state = 'waiting_food';
        } else {
          const res = resolveCollisions(c.x, c.y, 13, c.floor, c.tableId ?? undefined);
          c.x = res.x;
          c.y = res.y;
          c.walkCycle += dt * 9;
        }
      } else if (c.state === 'eating' && tbl) {
        c.stateTimer -= dt;
        if (c.stateTimer <= 0) {
          const order = this.orders.find((o) => o.id === c.orderId);
          if (order && !order.paid && order.paymentTiming === 'postpay') {
            c.state = 'walking_to_pay';
            c.bubbleText = 'Pay Bill';
            tbl.status = 'paying_after';
          } else {
            if (order) {
              order.status = 'completed';
              this.todayStats.ordersServed += 1;
              this.totalOrdersLifetime += 1;
            }
            c.state = 'leaving';
            c.mood = 'happy';
            c.targetX = ENTRANCE_POINT.x;
            c.targetY = ENTRANCE_POINT.y;
            this.spawnParticles(c.x, c.y - 20, '#fb7185', 6, c.floor, 'heart');
            tbl.status = 'dirty';
            tbl.customerId = null;
            tbl.orderId = null;
            tbl.dirtyIntensity = 1;
            tbl.hasWasteBag = true;
          }
        }
      } else if (c.state === 'walking_to_pay') {
        if (c.floor === 'upstairs') {
          if (moveToward(c, STAIRS_UP_POINT.x, STAIRS_UP_POINT.y, c.speed * dt)) {
            c.floor = 'main';
            c.x = STAIRS_MAIN_POINT.x;
            c.y = STAIRS_MAIN_POINT.y;
          }
          c.walkCycle += dt * 9;
        } else {
          const qx = CASHIER_QUEUE_BASE.x - Math.min(queue.length, 3) * 28;
          const qy = CASHIER_QUEUE_BASE.y - 26;
          if (moveToward(c, qx, qy, c.speed * dt)) {
            c.state = 'waiting_to_pay';
            sound.orderBell();
          } else {
            const res = resolveCollisions(c.x, c.y, 13, c.floor);
            c.x = res.x;
            c.y = res.y;
            c.walkCycle += dt * 9;
          }
        }
      } else if (c.state === 'leaving') {
        if (c.floor === 'upstairs') {
          if (moveToward(c, STAIRS_UP_POINT.x, STAIRS_UP_POINT.y, c.speed * 1.1 * dt)) {
            c.floor = 'main';
            c.x = STAIRS_MAIN_POINT.x;
            c.y = STAIRS_MAIN_POINT.y;
          }
          c.walkCycle += dt * 10;
        } else if (moveToward(c, ENTRANCE_POINT.x, ENTRANCE_POINT.y, c.speed * 1.1 * dt)) {
          this.customers.splice(i, 1);
        } else {
          const res = resolveCollisions(c.x, c.y, 13, c.floor);
          c.x = res.x;
          c.y = res.y;
          c.walkCycle += dt * 10;
        }
      }
    }
  }

  private updateStaff(dt: number): void {
    const hasCooking = this.orders.some((o) => o.status === 'cooking');

    for (const s of this.staff) {
      if (!s.hired) continue;
      if (s.speechTimer > 0) s.speechTimer -= dt;

      // Kitchen / Pizza / Sweet Endings / Upstairs Cafe Chefs animate at their exclusive stations!
      if (
        s.def.role === 'master_chef' ||
        s.def.role === 'bakery_chef' ||
        s.def.role === 'pizza_master' ||
        s.def.role === 'cafe_master' ||
        s.def.role === 'assistant_chef'
      ) {
        const matchOrder = this.orders.some((o) => {
          if (o.status !== 'cooking') return false;
          if (s.def.role === 'bakery_chef') {
            return o.items.some((it) => it.station === 'bakery' || it.category === 'Sweet Endings');
          }
          if (s.def.role === 'cafe_master') {
            return o.items.some(
              (it) =>
                it.station === 'cafe' ||
                it.category === 'Mocktail' ||
                it.category === 'Coffee' ||
                it.category === 'Teas & more'
            );
          }
          if (s.def.role === 'pizza_master') {
            return o.items.some((it) => it.station === 'pizza' || it.category === 'Pizza');
          }
          return true;
        });
        s.busyState = matchOrder ? 'cooking' : 'idle';
        const bob = Math.sin(this.elapsed * 3.2 + s.def.homeX) * (matchOrder ? 12 : 3);
        s.x = s.def.homeX + bob;
        s.y = s.def.homeY;
        continue;
      }

      // Watchman patrols entrance & waiting bench soothing guests
      if (s.def.role === 'watchman') {
        s.busyState = 'patrolling';
        const targetY = 395 + Math.sin(this.elapsed * 0.7) * 90;
        if (!moveToward(s, s.def.homeX, targetY, 45 * dt)) s.walkCycle += dt * 6;
        continue;
      }

      // Cashier Archana — auto-assigns table numbers, takes orders & settles payments!
      if (s.def.role === 'cashier') {
        s.x = s.def.homeX + Math.sin(this.elapsed * 2.2) * 3;
        s.y = s.def.homeY;
        const waitingOrder = this.customers.find((c) => c.state === 'waiting_at_counter');
        const waitingPay = this.customers.find((c) => c.state === 'waiting_to_pay');
        if (waitingOrder || waitingPay) {
          s.busyState = 'billing';
          this.archanaTimer += dt;
          if (this.archanaTimer >= 2.8) {
            this.archanaTimer = 0;
            if (waitingOrder) {
              const tbl = this.tables.find((t) => t.def.id === waitingOrder.tableId);
              if (tbl) {
                let tableNum = tbl.assignedNumber;
                if (tableNum === null) {
                  const used = new Set(this.tables.map((t) => t.assignedNumber).filter((n): n is number => n !== null));
                  for (let k = 1; k <= 30; k++) {
                    if (!used.has(k)) {
                      tableNum = k;
                      break;
                    }
                  }
                  tbl.assignedNumber = tableNum ?? 1;
                  this.spawnFloating(tbl.def.x, tbl.def.y - 36, `Archana → #${tbl.assignedNumber}`, '#38bdf8', tbl.def.floor, 13);
                }
                const order = this.submitOrderKOT(
                  waitingOrder.id,
                  tbl.def.id,
                  waitingOrder.wishList.map((w) => ({ ...w })),
                  tbl.assignedNumber ?? 1,
                  true
                );
                if (order && waitingOrder.paymentTiming === 'prepay') {
                  this.completePayment(order.id, waitingOrder.preferredPayment, false);
                }
              }
            } else if (waitingPay && waitingPay.orderId) {
              this.completePayment(waitingPay.orderId, waitingPay.preferredPayment, false);
            }
          }
        } else {
          s.busyState = 'idle';
          this.archanaTimer = 0;
        }
        continue;
      }

      // Service Persons (Divine & Roshith) — pick up ready trays & serve tables!
      if (s.def.role === 'service') {
        const spd = 138 * s.def.speedBonus;
        if (s.carryingTray) {
          const tbl = this.tables.find((t) => t.def.id === s.carryingTray!.tableId);
          if (!tbl) {
            s.carryingTray = null;
            s.busyState = 'idle';
            continue;
          }
          if (s.floor !== tbl.def.floor) {
            const stair = s.floor === 'main' ? STAIRS_MAIN_POINT : STAIRS_UP_POINT;
            if (moveToward(s, stair.x, stair.y, spd * dt)) {
              s.floor = tbl.def.floor;
              s.x = tbl.def.floor === 'upstairs' ? STAIRS_UP_POINT.x : STAIRS_MAIN_POINT.x;
              s.y = tbl.def.floor === 'upstairs' ? STAIRS_UP_POINT.y : STAIRS_MAIN_POINT.y;
            }
            s.walkCycle += dt * 10;
          } else if (moveToward(s, tbl.def.x, tbl.def.y + 18, spd * dt)) {
            this.completeFoodServe(s.carryingTray.orderId, tbl.def.id, s.carryingTray.color);
            s.carryingTray = null;
            s.busyState = 'idle';
          } else {
            s.walkCycle += dt * 10;
          }
        } else if (this.readyTrays.length > 0) {
          if (s.floor !== 'main') {
            if (moveToward(s, STAIRS_UP_POINT.x, STAIRS_UP_POINT.y, spd * dt)) {
              s.floor = 'main';
              s.x = STAIRS_MAIN_POINT.x;
              s.y = STAIRS_MAIN_POINT.y;
            }
            s.walkCycle += dt * 10;
          } else if (moveToward(s, SERVICE_PICKUP_POINT.x, SERVICE_PICKUP_POINT.y, spd * dt)) {
            const tray = this.readyTrays.shift()!;
            s.carryingTray = tray;
            s.busyState = 'serving';
          } else {
            s.walkCycle += dt * 10;
          }
        } else {
          if (s.floor !== 'main') {
            if (moveToward(s, STAIRS_UP_POINT.x, STAIRS_UP_POINT.y, spd * 0.8 * dt)) {
              s.floor = 'main';
              s.x = STAIRS_MAIN_POINT.x;
              s.y = STAIRS_MAIN_POINT.y;
            }
          } else {
            if (!moveToward(s, s.def.homeX, s.def.homeY, spd * 0.6 * dt)) s.walkCycle += dt * 6;
          }
          s.busyState = 'idle';
        }
        continue;
      }

      // Dish Washer Laksmi — wipes dirty tables & throws waste bag in Dustbin!
      if (s.def.role === 'dishwasher') {
        const spd = 128;
        if (s.carryingWaste) {
          const bin = s.floor === 'main' ? DUSTBIN_POINT : DUSTBIN_UP_POINT;
          if (moveToward(s, bin.x, bin.y, spd * dt)) {
            s.carryingWaste = false;
            s.busyState = 'idle';
            sound.trash();
            this.spawnParticles(bin.x, bin.y, '#34d399', 6, s.floor, 'circle');
          } else {
            s.walkCycle += dt * 9;
          }
        } else {
          const dirty = this.tables.find((t) => t.status === 'dirty' && (!t.def.requiresUpstairs || this.upstairsUnlocked));
          if (dirty) {
            if (s.floor !== dirty.def.floor) {
              const stair = s.floor === 'main' ? STAIRS_MAIN_POINT : STAIRS_UP_POINT;
              if (moveToward(s, stair.x, stair.y, spd * dt)) {
                s.floor = dirty.def.floor;
                s.x = dirty.def.floor === 'upstairs' ? STAIRS_UP_POINT.x : STAIRS_MAIN_POINT.x;
                s.y = dirty.def.floor === 'upstairs' ? STAIRS_UP_POINT.y : STAIRS_MAIN_POINT.y;
              }
              s.walkCycle += dt * 9;
            } else if (moveToward(s, dirty.def.x, dirty.def.y + 18, spd * dt)) {
              s.busyState = 'cleaning';
              dirty.cleanProgress += dt / 1.1;
              if (dirty.cleanProgress >= 1) {
                dirty.status = 'empty';
                dirty.cleanProgress = 0;
                dirty.dirtyIntensity = 0;
                dirty.hasWasteBag = false;
                dirty.servedDishColor = undefined;
                s.carryingWaste = true;
                sound.clean();
                this.spawnFloating(dirty.def.x, dirty.def.y - 28, 'Cleaned by Laksmi!', '#34d399', dirty.def.floor, 12);
              }
            } else {
              s.walkCycle += dt * 9;
            }
          } else {
            if (s.floor !== 'main') {
              if (moveToward(s, STAIRS_UP_POINT.x, STAIRS_UP_POINT.y, spd * 0.7 * dt)) {
                s.floor = 'main';
                s.x = STAIRS_MAIN_POINT.x;
                s.y = STAIRS_MAIN_POINT.y;
              }
            } else {
              moveToward(s, s.def.homeX, s.def.homeY, spd * 0.6 * dt);
            }
            s.busyState = 'idle';
          }
        }
      }
    }
  }

  private updateInteractions(): void {
    const ox = this.owner.x;
    const oy = this.owner.y;
    const fl = this.owner.floor;

    if (fl === 'main') {
      // Allow opening Laptop POS from either the front counter OR right inside the Cashier Booth!
      if (
        dist(ox, oy, MAIN_ZONES.cashier.x, MAIN_ZONES.cashier.y - 28) < 88 ||
        dist(ox, oy, CASHIER_INSIDE_POINT.x, CASHIER_INSIDE_POINT.y) < 76
      ) {
        this.interaction = { kind: 'cashier', label: 'Open Laptop POS' };
        return;
      }
      if (this.readyTrays.length > 0 && dist(ox, oy, SERVICE_PICKUP_POINT.x, SERVICE_PICKUP_POINT.y) < 92) {
        this.interaction = { kind: 'service_counter', label: 'Pick Up Food' };
        return;
      }
      if (this.owner.carryingWaste > 0 && dist(ox, oy, DUSTBIN_POINT.x, DUSTBIN_POINT.y) < 82) {
        this.interaction = { kind: 'dustbin', label: 'Drop Waste' };
        return;
      }
      if (dist(ox, oy, STAIRS_MAIN_POINT.x, STAIRS_MAIN_POINT.y) < 70) {
        this.interaction = {
          kind: 'stairs',
          label: this.upstairsUnlocked ? 'Go Upstairs' : 'Upstairs Locked',
        };
        return;
      }
    } else {
      if (this.owner.carryingWaste > 0 && dist(ox, oy, DUSTBIN_UP_POINT.x, DUSTBIN_UP_POINT.y) < 78) {
        this.interaction = { kind: 'dustbin', label: 'Drop Waste' };
        return;
      }
      if (dist(ox, oy, STAIRS_UP_POINT.x, STAIRS_UP_POINT.y) < 72) {
        this.interaction = { kind: 'stairs', label: 'Go Downstairs' };
        return;
      }
    }

    for (const t of this.owner.carryingTrays) {
      const tbl = this.tables.find((x) => x.def.id === t.tableId);
      if (tbl && tbl.def.floor === fl && dist(ox, oy, tbl.def.x, tbl.def.y) < 90) {
        this.interaction = { kind: 'table_serve', label: `Serve #${t.tableNumber}`, targetId: tbl.def.id };
        return;
      }
    }

    this.interaction = { kind: 'none', label: '' };
  }

  private spawnParticles(
    x: number,
    y: number,
    color: string,
    count: number,
    floor: FloorId,
    kind: Particle['kind'] = 'circle'
  ): void {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.6;
      const spd = 25 + Math.random() * 65;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.35,
        color,
        size: kind === 'heart' ? 7 : 4 + Math.random() * 3,
        floor,
        kind,
      });
    }
  }

  private spawnFloating(x: number, y: number, text: string, color: string, floor: FloorId, size = 14): void {
    this.floatingTexts.push({
      x,
      y,
      vy: -34,
      life: 0,
      maxLife: 1.35,
      text,
      color,
      floor,
      size,
    });
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 45 * dt;
      if (p.life >= p.maxLife) this.particles.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const f = this.floatingTexts[i];
      f.life += dt;
      f.y += f.vy * dt;
      if (f.life >= f.maxLife) this.floatingTexts.splice(i, 1);
    }
  }

  public getMissionGuide(): MissionGuide {
    const waitingOrder = this.customers.filter((c) => c.state === 'waiting_at_counter');
    const waitingPay = this.customers.filter((c) => c.state === 'waiting_to_pay');
    const dirtyTbl = this.tables.find((t) => t.status === 'dirty');
    const cookingOrd = this.orders.find((o) => o.status === 'cooking');

    if (this.owner.carryingWaste > 0) {
      return {
        title: 'Throw waste in BIN',
        icon: 'trash',
        done: 0,
        total: this.owner.carryingWaste,
        targetX: DUSTBIN_POINT.x,
        targetY: DUSTBIN_POINT.y,
        targetFloor: this.owner.floor,
      };
    }
    if (this.owner.carryingTrays.length > 0) {
      const tr = this.owner.carryingTrays[0];
      const tbl = this.tables.find((t) => t.def.id === tr.tableId);
      return {
        title: `Serve Table #${tr.tableNumber} (${tr.category})`,
        icon: 'serve',
        done: 0,
        total: this.owner.carryingTrays.length,
        targetX: tbl?.def.x,
        targetY: tbl?.def.y,
        targetFloor: tbl?.def.floor ?? 'main',
      };
    }
    if (waitingOrder.length > 0) {
      return {
        title: 'Take order at Cashier',
        icon: 'order',
        done: 0,
        total: waitingOrder.length,
        targetX: CASHIER_INSIDE_POINT.x,
        targetY: CASHIER_INSIDE_POINT.y,
        targetFloor: 'main',
      };
    }
    if (waitingPay.length > 0) {
      return {
        title: 'Collect bill at Cashier',
        icon: 'bill',
        done: 0,
        total: waitingPay.length,
        targetX: CASHIER_INSIDE_POINT.x,
        targetY: CASHIER_INSIDE_POINT.y,
        targetFloor: 'main',
      };
    }
    if (this.readyTrays.length > 0) {
      return {
        title: `Pick up ${this.readyTrays[0].category} #${this.readyTrays[0].tableNumber}`,
        icon: 'serve',
        done: 0,
        total: this.readyTrays.length,
        targetX: SERVICE_PICKUP_POINT.x,
        targetY: SERVICE_PICKUP_POINT.y,
        targetFloor: 'main',
      };
    }
    if (dirtyTbl) {
      return {
        title: 'Clean dirty table',
        icon: 'clean',
        done: 0,
        total: this.tables.filter((t) => t.status === 'dirty').length,
        targetX: dirtyTbl.def.x,
        targetY: dirtyTbl.def.y,
        targetFloor: dirtyTbl.def.floor,
      };
    }
    if (cookingOrd) {
      return {
        title: `Cooking ${cookingOrd.primaryCategory} #${cookingOrd.assignedTableNumber}`,
        icon: 'cook',
        done: Math.round(cookingOrd.cookProgress * 100),
        total: 100,
        targetX: MAIN_ZONES.kitchenRoom.x,
        targetY: MAIN_ZONES.kitchenRoom.y,
        targetFloor: 'main',
      };
    }
    return {
      title: 'Welcome guests to Buns N Roses',
      icon: 'idle',
      done: this.todayStats.ordersServed,
      total: Math.max(5, this.todayStats.ordersServed + 1),
    };
  }

  public getSnapshot(): GameSnapshot {
    const waitingCounterCustomers = this.customers.filter((c) => c.state === 'waiting_at_counter');
    const pendingPayCustomers = this.customers.filter((c) => c.state === 'waiting_to_pay');
    const cal = getCalendarInfo(this.globalDay);
    return {
      started: this.started,
      paused: this.paused,
      speedMultiplier: this.speedMultiplier,
      money: Math.round(this.money),
      level: this.level,
      xp: this.xp,
      xpToNext: getXpForLevel(this.level),
      levelTitle: getLevelInfo(this.level).title,
      pendingLevelUp: this.pendingLevelUp,
      currentFloor: this.currentFloor,
      timeMinutes: this.timeMinutes,
      calendar: cal,
      upstairsUnlocked: this.upstairsUnlocked,
      reputation: this.reputation,
      streak: this.streak,
      todayStats: { ...this.todayStats, itemCounts: { ...this.todayStats.itemCounts } },
      history: this.history,
      ownerUpgrades: { ...this.ownerUpgrades },
      staff: this.staff.map((s) => ({ def: s.def, hired: s.hired, busyState: s.busyState })),
      activeOrderCount: this.orders.filter((o) => o.status !== 'completed').length,
      waitingCounterCustomers,
      pendingPayCustomers,
      dirtyTableCount: this.tables.filter((t) => t.status === 'dirty').length,
      readyTrayCount: this.readyTrays.length,
      tables: this.tables.map((t) => ({ ...t })),
      orders: this.orders.slice(-40).map((o) => ({ ...o })),
      interaction: this.interaction,
      mission: this.getMissionGuide(),
      ownerInsideZone: this.owner.insideZone,
      lightingMode: this.lightingMode,
      pizzaActive: isPizzaHour(this.timeMinutes),
      isNightMode: this.lightingMode === 'night' || (this.lightingMode === 'auto' && this.timeMinutes >= 17.5 * 60),
      toast: this.toast,
      ownerCarryCount: this.owner.carryingTrays.length,
      ownerCarryCapacity: this.getOwnerCarryCapacity(),
      ownerWasteCount: this.owner.carryingWaste,
      soundEnabled: sound.enabled,
      pendingPayroll: this.pendingPayroll,
      dayEndedSummary: this.dayEndedSummary,
      totalOrdersLifetime: this.totalOrdersLifetime,
      totalRevenueLifetime: this.totalRevenueLifetime,
    };
  }
}

export const gameSim = new CafeSimulation();
