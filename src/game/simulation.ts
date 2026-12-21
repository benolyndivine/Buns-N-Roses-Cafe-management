import { formatClock, getCalendarInfo } from './calendarData';
import {
  ALL_TABLES,
  CASHIER_INSIDE_POINT,
  COFFEE_PICKUP_POINT,
  DUSTBIN_POINT,
  DUSTBIN_UP_POINT,
  ENTRANCE_POINT,
  findPath,
  getCashierQueueSlot,
  getInsideZone,
  getTableSeatOffsets,
  JUICE_PICKUP_POINT,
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
import { getStaffUpgradeCost, getUpgradeCost, MAX_STAFF_LEVEL, OWNER_UPGRADES, STAFF_ROSTER } from './staffData';
import { clearSave, loadSave, SaveData, writeSave } from './storage';
import { getCurrentUser, loadGameFromCloud, saveGameToCloud } from '../firebase/firebaseService';
import { checkPlayGamesSignIn, isPlayGamesAvailable, loadFromPlayGames, saveToPlayGames } from './playGamesService';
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
  ParkedCar,
  Particle,
  PartyMember,
  PaymentMethod,
  PayrollSnapshot,
  StaffMember,
  TableState,
  TaskSnapshot,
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

const CAR_COLORS = ['#ef4444', '#3b82f6', '#f59e0b', '#10b981', '#8b5cf6', '#f8fafc', '#ec4899', '#1e293b'];
// 6 outer car parking bays along the road north of the center entrance (3 left, 3 right!)
export const PARKING_SLOTS: { x: number; y: number }[] = [
  { x: 250, y: -92 },
  { x: 335, y: -92 },
  { x: 420, y: -92 },
  { x: 610, y: -92 },
  { x: 695, y: -92 },
  { x: 780, y: -92 },
];
const ROAD_DROPOFF = { x: 515, y: -188 };

const STATION_COLORS = {
  kitchen: '#fb923c',
  pizza: '#ef4444',
  bakery: '#fbbf24',
  cafe: '#c084fc',
};

const START_MINUTE = 11 * 60; // 11:00 AM
const END_MINUTE = 23 * 60; // 11:00 PM
const REAL_SEC_TO_GAME_MIN = 2.4; // 12 hrs = ~5 real minutes (hits ₹40k Mon–Fri & ₹80k–₹1L Sat/Sun/Festivals!)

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
  public cars: ParkedCar[] = [];
  public ownerUpgrades: Record<string, number> = {};
  public staffUpgrades: Record<string, number> = {};
  public claimedDailyTasks: Set<string> = new Set();
  public claimedMilestones: Set<string> = new Set();
  public dailyCounters = { cleaned: 0, drinks: 0, pizzas: 0, digital: 0 };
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
  public activeClimbs = new Map<
    string,
    {
      id: string;
      from: FloorId;
      to: FloorId;
      progress: number;
      duration: number;
      kind: 'owner' | 'customer' | 'staff';
      switchedMid?: boolean;
      onDone: () => void;
    }
  >();
  private spawnTimer = 3.6;
  private archanaTimer = 0;
  private autoSaveTimer = 12;
  private localSaveTimer = 4;
  private cloudDebounceTimer: number | null = null;
  private lastAutoSyncedUid: string | null = null;
  private playGamesAutoSynced = false;
  private listeners: Set<() => void> = new Set();
  private snapshotTimer = 0;
  private customerNav = new Map<
    string,
    {
      goalKey: string;
      floor: FloorId;
      path: { x: number; y: number }[];
      lastX: number;
      lastY: number;
      stuckTimer: number;
    }
  >();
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
    this.staffUpgrades = {};
    this.claimedDailyTasks.clear();
    this.claimedMilestones.clear();
    this.dailyCounters = { cleaned: 0, drinks: 0, pizzas: 0, digital: 0 };
    this.history = [];
    this.totalOrdersLifetime = 0;
    this.totalRevenueLifetime = 0;
    this.customers = [];
    this.customerNav.clear();
    this.activeClimbs.clear();
    this.orders = [];
    this.readyTrays = [];
    this.cars = [];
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
    this.applySaveData(save);
    const cal = getCalendarInfo(this.globalDay);
    this.showToast(
      `Resumed M${cal.month} D${cal.dayOfMonth} (${cal.dayOfWeek}) · ${formatClock(this.timeMinutes)}`,
      'emerald'
    );
  }

  public getSavePayload(): SaveData {
    return {
      money: Math.round(this.money),
      level: this.level,
      xp: this.xp,
      globalDay: this.globalDay,
      timeMinutes: Math.round(this.timeMinutes),
      currentFloor: this.currentFloor,
      ownerX: Math.round(this.owner.x),
      ownerY: Math.round(this.owner.y),
      ownerCarryingTrays: this.owner.carryingTrays.map((tr) => ({ ...tr })),
      ownerCarryingWaste: this.owner.carryingWaste,
      liveTables: this.tables.map((t) => ({
        id: t.def.id,
        assignedNumber: t.assignedNumber,
        status: t.status,
        customerId: t.customerId,
        orderId: t.orderId,
        cleanProgress: t.cleanProgress,
        dirtyIntensity: t.dirtyIntensity,
        hasWasteBag: t.hasWasteBag,
        servedDishColor: t.servedDishColor,
        servedItems: t.servedItems ? t.servedItems.map((it) => ({ ...it })) : undefined,
        servedCategories: t.servedCategories ? [...t.servedCategories] : undefined,
      })),
      liveCustomers: this.customers.map((c) => ({
        ...c,
        wishList: c.wishList.map((w) => ({ ...w })),
        partyMembers: c.partyMembers.map((pm) => ({ ...pm })),
      })),
      liveOrders: this.orders.map((o) => ({
        ...o,
        items: o.items.map((it) => ({ ...it })),
      })),
      liveReadyTrays: this.readyTrays.map((tr) => ({
        ...tr,
        categories: [...tr.categories],
      })),
      liveCars: this.cars.map((cr) => ({ ...cr })),
      liveStaff: this.staff
        .filter((s) => s.hired)
        .map((s) => ({
          id: s.def.id,
          floor: s.floor,
          x: Math.round(s.x),
          y: Math.round(s.y),
          busyState: s.busyState,
          carryingTray: s.carryingTray ? { ...s.carryingTray, categories: [...s.carryingTray.categories] } : null,
          carryingWaste: s.carryingWaste,
        })),
      todayStats: { ...this.todayStats, itemCounts: { ...this.todayStats.itemCounts } },
      reputation: this.reputation,
      hiredStaffIds: this.staff.filter((s) => s.hired).map((s) => s.def.id),
      ownerUpgrades: this.ownerUpgrades,
      staffUpgrades: this.staffUpgrades,
      claimedDailyTasks: Array.from(this.claimedDailyTasks),
      claimedMilestones: Array.from(this.claimedMilestones),
      dailyTaskDay: this.globalDay,
      dailyCounters: { ...this.dailyCounters },
      history: this.history,
      totalOrdersLifetime: this.totalOrdersLifetime,
      totalRevenueLifetime: this.totalRevenueLifetime,
      soundEnabled: sound.sfxEnabled,
      savedAtIso: new Date().toISOString(),
    };
  }

  public applySaveData(save: SaveData): void {
    this.money = save.money;
    this.level = save.level ?? 1;
    this.xp = save.xp ?? 0;
    this.pendingLevelUp = null;
    this.globalDay = save.globalDay ?? 1;
    // Restore exact last clock time (clamped safely within open hours so day doesn't instantly end on resume)
    const savedMin = save.timeMinutes;
    this.timeMinutes =
      typeof savedMin === 'number' && savedMin >= START_MINUTE && savedMin < END_MINUTE - 2
        ? savedMin
        : START_MINUTE + 15;
    this.reputation = save.reputation ?? 4.4;
    this.ownerUpgrades = { ...(save.ownerUpgrades ?? {}) };
    this.staffUpgrades = { ...(save.staffUpgrades ?? {}) };
    this.claimedMilestones = new Set(save.claimedMilestones ?? []);
    if (save.dailyTaskDay === this.globalDay) {
      this.claimedDailyTasks = new Set(save.claimedDailyTasks ?? []);
      this.dailyCounters = save.dailyCounters
        ? { ...save.dailyCounters }
        : { cleaned: 0, drinks: 0, pizzas: 0, digital: 0 };
    } else {
      this.claimedDailyTasks.clear();
      this.dailyCounters = { cleaned: 0, drinks: 0, pizzas: 0, digital: 0 };
    }
    this.history = save.history ?? [];
    this.totalOrdersLifetime = save.totalOrdersLifetime ?? 0;
    this.totalRevenueLifetime = save.totalRevenueLifetime ?? 0;
    sound.setSfxEnabled(save.soundEnabled ?? sound.sfxEnabled);

    this.resetWorldObjects();
    this.staff.forEach((s) => {
      s.hired = Boolean(s.def.starter) || (save.hiredStaffIds ?? []).includes(s.def.id);
      const savedSt = save.liveStaff?.find((ls) => ls.id === s.def.id);
      if (savedSt && s.hired) {
        s.floor = s.def.id === 'midhun' ? 'upstairs' : savedSt.floor;
        s.x = savedSt.x;
        s.y = savedSt.y;
        s.busyState = (savedSt.busyState as typeof s.busyState) ?? 'idle';
        s.carryingTray = savedSt.carryingTray
          ? { ...savedSt.carryingTray, categories: [...(savedSt.carryingTray.categories ?? [])] }
          : null;
        s.carryingWaste = Boolean(savedSt.carryingWaste);
      } else {
        s.floor = s.def.id === 'midhun' ? 'upstairs' : s.def.floor;
        s.x = s.def.homeX;
        s.y = s.def.homeY;
      }
    });

    // Restore EXACT live customers, tables, orders, trays & cars so resuming never resets active guests!
    const hasLiveCustomers = Array.isArray(save.liveCustomers) && save.liveCustomers.length > 0;
    this.customerNav.clear();
    this.activeClimbs.clear();
    this.particles = [];
    this.floatingTexts = [];

    if (Array.isArray(save.liveTables)) {
      for (const st of save.liveTables) {
        const tbl = this.tables.find((t) => t.def.id === st.id);
        if (!tbl) continue;
        tbl.assignedNumber = st.assignedNumber ?? null;
        tbl.status = st.status as typeof tbl.status;
        tbl.customerId = st.customerId ?? null;
        tbl.orderId = st.orderId ?? null;
        tbl.cleanProgress = st.cleanProgress ?? 0;
        tbl.dirtyIntensity = st.dirtyIntensity ?? 0;
        tbl.hasWasteBag = Boolean(st.hasWasteBag);
        tbl.servedDishColor = st.servedDishColor;
        tbl.servedItems = st.servedItems ? st.servedItems.map((it) => ({ ...it })) : undefined;
        tbl.servedCategories = st.servedCategories ? [...st.servedCategories] : undefined;
      }
    }

    this.customers = hasLiveCustomers
      ? save.liveCustomers!.map((c) => ({
          ...c,
          wishList: (c.wishList ?? []).map((w) => ({ ...w })),
          partyMembers: (c.partyMembers ?? []).map((pm) => ({ ...pm })),
        }))
      : [];
    this.orders = Array.isArray(save.liveOrders)
      ? save.liveOrders.map((o) => ({
          ...o,
          items: (o.items ?? []).map((it) => ({ ...it })),
        }))
      : [];
    this.readyTrays = Array.isArray(save.liveReadyTrays)
      ? save.liveReadyTrays.map((tr) => ({
          ...tr,
          categories: [...(tr.categories ?? [])],
        }))
      : [];
    this.cars = Array.isArray(save.liveCars)
      ? save.liveCars.map((cr) => ({ ...cr }))
      : [];

    this.todayStats =
      save.todayStats && save.todayStats.dayIndex === this.globalDay
        ? { ...save.todayStats, itemCounts: { ...(save.todayStats.itemCounts ?? {}) } }
        : createEmptyDaily(this.globalDay);
    this.pizzaNotifiedToday = isPizzaHour(this.timeMinutes);

    const restoredFloor: FloorId =
      save.currentFloor === 'upstairs' && this.upstairsUnlocked ? 'upstairs' : 'main';
    this.currentFloor = restoredFloor;
    this.owner.floor = restoredFloor;
    this.owner.x = typeof save.ownerX === 'number' ? clamp(save.ownerX, 76, WORLD_W - 76) : 370;
    this.owner.y = typeof save.ownerY === 'number' ? clamp(save.ownerY, 92, WORLD_H - 42) : 515;
    this.owner.carryingTrays = Array.isArray(save.ownerCarryingTrays)
      ? save.ownerCarryingTrays.map((tr) => ({ ...tr, categories: [...(tr.categories ?? [])] }))
      : [];
    this.owner.carryingWaste = save.ownerCarryingWaste ?? 0;

    this.started = true;
    this.paused = false;
    this.dayEndedSummary = null;
    this.spawnTimer = hasLiveCustomers ? 4.5 : 1.6;
    this.checkSalaryDay();
    if (!hasLiveCustomers) {
      this.spawnCustomer();
    }
    this.emit();
  }

  public clearCloudSyncSession(): void {
    this.lastAutoSyncedUid = null;
  }

  private shouldPreferCloudSave(cloud: SaveData, local: SaveData | null): boolean {
    if (!local) return true;
    const cloudLevel = cloud.level ?? 1;
    const localLevel = local.level ?? 1;
    if (cloudLevel !== localLevel) return cloudLevel > localLevel;
    const cloudDay = cloud.globalDay ?? 1;
    const localDay = local.globalDay ?? 1;
    if (cloudDay !== localDay) return cloudDay > localDay;
    const cloudOrders = cloud.totalOrdersLifetime ?? 0;
    const localOrders = local.totalOrdersLifetime ?? 0;
    if (cloudOrders !== localOrders) return cloudOrders > localOrders;
    const cloudTs = cloud.savedAtIso ? Date.parse(cloud.savedAtIso) : 0;
    const localTs = local.savedAtIso ? Date.parse(local.savedAtIso) : 0;
    return cloudTs > localTs;
  }

  public async syncWithCloudOnLogin(
    uid: string,
    force = false
  ): Promise<{ ok: boolean; action?: 'loaded' | 'uploaded'; message: string }> {
    if (!force && this.lastAutoSyncedUid === uid) {
      return { ok: true, message: 'Cloud already synced.' };
    }
    this.lastAutoSyncedUid = uid;

    const local = this.started ? this.getSavePayload() : loadSave();
    const res = await loadGameFromCloud(uid);

    if (res.ok && res.data && this.shouldPreferCloudSave(res.data, local)) {
      writeSave(res.data);
      this.hasSavedGame = true;
      this.applySaveData(res.data);
      sound.upgrade();
      const msg = `☁ Auto-loaded Lv ${res.data.level ?? 1} · ₹${Math.round(res.data.money).toLocaleString('en-IN')} from Cloud!`;
      this.showToast(msg, 'sky');
      return { ok: true, action: 'loaded', message: msg };
    }

    // No cloud save yet OR local progress is newer — automatically store it in Firestore!
    const payload = this.started ? this.getSavePayload() : local;
    if (!payload) {
      return { ok: true, message: 'Signed in! Auto-save is active.' };
    }
    const up = await saveGameToCloud(uid, payload);
    if (up.ok) {
      const msg = '☁ Progress automatically backed up to Cloud!';
      this.showToast(msg, 'emerald');
      return { ok: true, action: 'uploaded', message: msg };
    }
    return { ok: false, message: up.error ?? 'Cloud sync failed.' };
  }

  public async syncWithPlayGamesOnLogin(
    force = false
  ): Promise<{ ok: boolean; action?: 'loaded' | 'uploaded'; message: string }> {
    if (!isPlayGamesAvailable()) return { ok: false, message: 'Play Games only on Android APK.' };
    if (!force && this.playGamesAutoSynced) return { ok: true, message: 'Play Games already synced.' };
    this.playGamesAutoSynced = true;

    const local = this.started ? this.getSavePayload() : loadSave();
    const res = await loadFromPlayGames();
    if (res.ok && res.data && this.shouldPreferCloudSave(res.data, local)) {
      writeSave(res.data);
      this.hasSavedGame = true;
      this.applySaveData(res.data);
      sound.upgrade();
      const msg = `🎮 Auto-loaded Lv ${res.data.level ?? 1} · ₹${Math.round(res.data.money).toLocaleString('en-IN')} from Play Games!`;
      this.showToast(msg, 'sky');
      return { ok: true, action: 'loaded', message: msg };
    }

    const payload = this.started ? this.getSavePayload() : local;
    if (!payload) return { ok: true, message: 'Play Games auto-save active!' };
    const up = await saveToPlayGames(payload);
    if (up.ok) {
      const msg = '🎮 Progress auto-saved to Play Games!';
      this.showToast(msg, 'emerald');
      return { ok: true, action: 'uploaded', message: msg };
    }
    return { ok: false, message: up.error ?? 'Play Games sync failed.' };
  }

  private pushToCloudTargets(payload: SaveData): void {
    const user = getCurrentUser();
    if (user) {
      saveGameToCloud(user.uid, payload).catch(() => {});
    }
    if (isPlayGamesAvailable()) {
      checkPlayGamesSignIn()
        .then((pg) => {
          if (pg) saveToPlayGames(payload).catch(() => {});
        })
        .catch(() => {});
    }
  }

  public saveGame(immediate = false): void {
    const payload = this.getSavePayload();
    writeSave(payload);
    this.hasSavedGame = true;

    // Immediately sync on critical lifecycle events (close/minimize/logout), or debounce rapid gameplay taps!
    if (this.cloudDebounceTimer !== null) {
      window.clearTimeout(this.cloudDebounceTimer);
      this.cloudDebounceTimer = null;
    }
    if (immediate) {
      this.pushToCloudTargets(payload);
    } else {
      this.cloudDebounceTimer = window.setTimeout(() => {
        this.cloudDebounceTimer = null;
        this.pushToCloudTargets(this.getSavePayload());
      }, 1500);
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

  public getStaffLevel(staffId: string): number {
    return Math.max(1, this.staffUpgrades[staffId] ?? 1);
  }

  public getPopularityMultiplier(): number {
    return (
      (1 + (this.ownerUpgrades['cafe_lights'] ?? 0) * 0.28) *
      (1 + (this.ownerUpgrades['cafe_marketing'] ?? 0) * 0.45) *
      (1 + (this.ownerUpgrades['pop_google_ads'] ?? 0) * 0.28) *
      (1 + (this.ownerUpgrades['pop_billboard'] ?? 0) * 0.22) *
      (1 + (this.ownerUpgrades['pop_vlogger'] ?? 0) * 0.38) *
      (1 + (this.ownerUpgrades['pop_featured'] ?? 0) * 0.3)
    );
  }

  public getTipMultiplier(): number {
    return (
      1 +
      (this.ownerUpgrades['nikitha_pos'] ?? 0) * 0.14 +
      (this.ownerUpgrades['pop_events'] ?? 0) * 0.15 +
      (this.ownerUpgrades['pop_featured'] ?? 0) * 0.08 +
      (this.ownerUpgrades['cafe_espresso'] ?? 0) * 0.05
    );
  }

  public getKitchenSpeedMultiplier(items?: OrderItem[]): number {
    let mult = 1 + (this.ownerUpgrades['cafe_kitchen'] ?? 0) * 0.22;
    const chefBoost = (id: string, base: number) =>
      this.isStaffHired(id) ? base + (this.getStaffLevel(id) - 1) * 0.14 : 0;

    mult += chefBoost('dinesh', 0);
    mult += chefBoost('arun', 0.25);
    mult += chefBoost('pizza_master', 0.4);
    mult += chefBoost('midhun', 0.2);
    mult += chefBoost('gowthum', 0.28);
    mult += chefBoost('raja', 0.32);

    // Apply targeted cooking & bar equipment upgrades matching this order's categories
    if (items && items.length > 0) {
      const hasPizza = items.some((it) => it.category === 'Pizza' || MENU_MAP[it.menuId]?.category === 'Pizza');
      const hasSweet = items.some((it) => it.category === 'Sweet Endings' || MENU_MAP[it.menuId]?.category === 'Sweet Endings');
      const hasCoffee = items.some((it) => {
        const cat = it.category ?? MENU_MAP[it.menuId]?.category;
        return cat === 'Coffee' || cat === 'Teas & more';
      });
      const hasMocktail = items.some((it) => (it.category ?? MENU_MAP[it.menuId]?.category) === 'Mocktail');
      const hasStove = items.some((it) => {
        const cat = it.category ?? MENU_MAP[it.menuId]?.category;
        return cat === 'Pasta' || cat === 'Rice' || cat === 'Big Plates' || cat === 'Soups' || cat === 'To Start' || cat === 'Sandwich' || cat === 'Salads';
      });
      if (hasPizza) mult += (this.ownerUpgrades['cook_pizza_oven'] ?? 0) * 0.28;
      if (hasSweet) mult += (this.ownerUpgrades['cook_bakery_oven'] ?? 0) * 0.28;
      if (hasCoffee) mult += (this.ownerUpgrades['cafe_espresso'] ?? 0) * 0.28;
      if (hasMocktail) mult += (this.ownerUpgrades['cook_blender'] ?? 0) * 0.28;
      if (hasStove) mult += (this.ownerUpgrades['cook_stove'] ?? 0) * 0.25;
    } else {
      mult += (this.ownerUpgrades['cook_stove'] ?? 0) * 0.1;
    }
    return mult;
  }

  public isStaffHired(id: string): boolean {
    return this.staff.some((s) => s.def.id === id && s.hired);
  }

  private startStairClimb(
    id: string,
    kind: 'owner' | 'customer' | 'staff',
    from: FloorId,
    to: FloorId,
    onDone: () => void
  ): void {
    if (this.activeClimbs.has(id) || from === to) return;
    this.activeClimbs.set(id, {
      id,
      from,
      to,
      progress: 0,
      duration: kind === 'owner' ? 1.0 : 1.15,
      kind,
      switchedMid: false,
      onDone,
    });
  }

  private updateStairClimbs(ownerDt: number, simDt: number): void {
    for (const [id, climb] of this.activeClimbs.entries()) {
      const stepDt = climb.kind === 'owner' ? ownerDt : simDt;
      climb.progress = Math.min(1, climb.progress + stepDt / climb.duration);

      // Midpoint swap: switch Owner Nikitha's camera & floor seamlessly as she rounds the stairwell!
      if (!climb.switchedMid && climb.progress >= 0.52) {
        climb.switchedMid = true;
        if (climb.kind === 'owner') {
          this.currentFloor = climb.to;
          this.owner.floor = climb.to;
          this.owner.x = climb.to === 'upstairs' ? STAIRS_UP_POINT.x : STAIRS_MAIN_POINT.x;
          this.owner.y = climb.to === 'upstairs' ? STAIRS_UP_POINT.y : STAIRS_MAIN_POINT.y;
          this.emit();
        }
      }

      if (climb.progress >= 1) {
        this.activeClimbs.delete(id);
        climb.onDone();
      }
    }
  }

  public switchFloor(floor: FloorId): void {
    if (floor === 'upstairs' && !this.upstairsUnlocked) {
      this.showToast('Unlock Upstairs Cafe & AC in Laptop → Upgrades (₹9,000)!', 'amber');
      sound.error();
      return;
    }
    if (this.owner.floor === floor || this.activeClimbs.has('owner')) return;
    const fromFloor = this.owner.floor;
    // Start Nikitha right at the spiral staircase so she climbs visibly UP or DOWN!
    this.owner.x = fromFloor === 'main' ? STAIRS_MAIN_POINT.x : STAIRS_UP_POINT.x;
    this.owner.y = fromFloor === 'main' ? STAIRS_MAIN_POINT.y : STAIRS_UP_POINT.y;
    this.owner.vx = 0;
    this.owner.vy = 0;
    sound.click();
    this.startStairClimb('owner', 'owner', fromFloor, floor, () => {
      this.currentFloor = floor;
      this.owner.floor = floor;
      if (floor === 'upstairs') {
        this.owner.x = STAIRS_UP_POINT.x + 56;
        this.owner.y = STAIRS_UP_POINT.y + 10;
      } else {
        this.owner.x = STAIRS_MAIN_POINT.x - 62;
        this.owner.y = STAIRS_MAIN_POINT.y + 8;
      }
      this.emit();
    });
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

  private grantLevelUpGift(level: number): string | undefined {
    const giftPlan: { id: string; kind: 'upgrade' | 'staff'; label: string }[] = [
      { id: 'nikitha_speed', kind: 'upgrade', label: 'Nikitha Walk Speed +1 Lv' },
      { id: 'cafe_kitchen', kind: 'upgrade', label: 'Dual Stove & Kitchen Line +1 Lv' },
      { id: 'cafe_marketing', kind: 'upgrade', label: 'Instagram Reels & Ads +1 Lv' },
      { id: 'dinesh', kind: 'staff', label: 'Master Chef Dinesh +1 Lv' },
      { id: 'cook_pizza_oven', kind: 'upgrade', label: 'Turbo Brick Pizza Oven +1 Lv' },
      { id: 'pop_google_ads', kind: 'upgrade', label: 'Google Maps Ads +1 Lv' },
      { id: 'cook_stove', kind: 'upgrade', label: 'Pro 4-Burner Chef Range +1 Lv' },
      { id: 'nikitha_pos', kind: 'upgrade', label: 'Smart Billing & Tips +1 Lv' },
    ];
    const startIdx = Math.max(0, level - 2) % giftPlan.length;
    for (let offset = 0; offset < giftPlan.length; offset++) {
      const pick = giftPlan[(startIdx + offset) % giftPlan.length];
      if (pick.kind === 'upgrade') {
        const def = OWNER_UPGRADES.find((u) => u.id === pick.id);
        const cur = this.ownerUpgrades[pick.id] ?? 0;
        if (def && cur < def.maxLevel) {
          this.ownerUpgrades[pick.id] = cur + 1;
          return `${pick.label} (Now Lv ${cur + 1})`;
        }
      } else {
        const cur = this.getStaffLevel(pick.id);
        if (cur < MAX_STAFF_LEVEL) {
          this.staffUpgrades[pick.id] = cur + 1;
          return `${pick.label} (Now Lv ${cur + 1})`;
        }
      }
    }
    return undefined;
  }

  public getTasks(): TaskSnapshot[] {
    const hiredCount = this.staff.filter((s) => s.hired).length;
    const upgradedStaffCount = Object.values(this.staffUpgrades).filter((v) => v >= 2).length;
    const equipLevels =
      (this.ownerUpgrades['cafe_kitchen'] ?? 0) +
      (this.ownerUpgrades['cook_pizza_oven'] ?? 0) +
      (this.ownerUpgrades['cook_stove'] ?? 0) +
      (this.ownerUpgrades['cook_bakery_oven'] ?? 0) +
      (this.ownerUpgrades['cafe_espresso'] ?? 0) +
      (this.ownerUpgrades['cook_blender'] ?? 0) +
      (this.ownerUpgrades['cook_dishwasher'] ?? 0);
    const popLevels =
      (this.ownerUpgrades['cafe_marketing'] ?? 0) +
      (this.ownerUpgrades['pop_google_ads'] ?? 0) +
      (this.ownerUpgrades['pop_billboard'] ?? 0) +
      (this.ownerUpgrades['pop_vlogger'] ?? 0) +
      (this.ownerUpgrades['pop_featured'] ?? 0) +
      (this.ownerUpgrades['pop_events'] ?? 0);

    const make = (
      id: string,
      title: string,
      description: string,
      kind: 'daily' | 'milestone',
      progress: number,
      target: number,
      rewardCash: number,
      rewardXP: number
    ): TaskSnapshot => {
      const claimed = kind === 'daily' ? this.claimedDailyTasks.has(id) : this.claimedMilestones.has(id);
      return {
        id,
        title,
        description,
        kind,
        progress: Math.min(target, progress),
        target,
        rewardCash,
        rewardXP,
        claimed,
        ready: !claimed && progress >= target,
      };
    };

    return [
      // Daily Tasks (reset every day!)
      make('daily_serve_5', 'Serve 5 Orders', 'Bring delicious dishes & drinks to 5 tables today.', 'daily', this.todayStats.ordersServed, 5, 2200, 70),
      make('daily_sales_15k', 'Daily Sales ₹15,000', 'Hit ₹15,000 in revenue today.', 'daily', this.todayStats.revenue, 15000, 3500, 95),
      make('daily_sales_40k', 'Weekday Target ₹40,000', 'Reach the ₹40,000 cafe target today!', 'daily', this.todayStats.revenue, 40000, 8000, 160),
      make('daily_digital_3', '3 UPI / Card Payments', 'Process 3 bills on the PineLabs machine.', 'daily', this.dailyCounters.digital, 3, 2500, 75),
      make('daily_drinks_3', 'Serve 3 Drink Orders', 'Brew & deliver Coffee, Mocktail or Tea orders.', 'daily', this.dailyCounters.drinks, 3, 2400, 70),
      make('daily_pizza_1', 'Evening Pizza Bake', 'Serve a Pizza during 6 PM – 10 PM.', 'daily', this.dailyCounters.pizzas, 1, 2800, 85),
      make('daily_clean_3', 'Sparkling Tables', 'Clean & wipe 3 dirty tables today.', 'daily', this.dailyCounters.cleaned, 3, 2000, 60),
      // Milestone / Upgrade Tasks
      make('mile_hire_1', 'Hire First Staff', 'Hire any worker (Laksmi, Divine, Archana, etc.).', 'milestone', Math.max(0, hiredCount - 1), 1, 3500, 100),
      make('mile_hire_4', 'Grow Team to 4 Staff', 'Build a 4-person dream crew in Staff tab.', 'milestone', hiredCount, 4, 7500, 165),
      make('mile_upgrade_staff', 'Train a Staff Member', 'Upgrade any staff member to Lv 2 or higher.', 'milestone', upgradedStaffCount, 1, 4500, 115),
      make('mile_upgrade_equip', 'Upgrade Kitchen Gear', 'Buy 2 Cooking / Bar equipment upgrades.', 'milestone', equipLevels, 2, 5500, 125),
      make('mile_popularity', 'Launch Ads / Instagram', 'Buy any Popularity, Instagram or Ads upgrade.', 'milestone', popLevels, 1, 6000, 135),
      make('mile_upstairs', 'Open Upstairs Lounge', 'Unlock Smoking Area & Non-Smoking AC Room.', 'milestone', this.upstairsUnlocked ? 1 : 0, 1, 5000, 140),
      make('mile_orders_25', 'Serve 25 Total Orders', 'Reach 25 lifetime orders served at Buns N Roses!', 'milestone', this.totalOrdersLifetime, 25, 12000, 220),
    ];
  }

  public claimTaskReward(taskId: string): { ok: boolean; error?: string } {
    const task = this.getTasks().find((t) => t.id === taskId);
    if (!task) return { ok: false, error: 'Task not found' };
    if (task.claimed) return { ok: false, error: 'Already claimed' };
    if (!task.ready) return { ok: false, error: 'Complete this task first!' };

    if (task.kind === 'daily') this.claimedDailyTasks.add(task.id);
    else this.claimedMilestones.add(task.id);

    this.money += task.rewardCash;
    sound.upgrade();
    this.showToast(`Task Complete! +₹${task.rewardCash.toLocaleString('en-IN')} & +${task.rewardXP} XP`, 'emerald');
    this.spawnParticles(this.owner.x, this.owner.y, '#10b981', 20, this.owner.floor, 'confetti');
    this.awardXP(task.rewardXP);
    this.saveGame();
    this.emit();
    return { ok: true };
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
      const bonus = 3500 + this.level * 2000;
      const ratingBonus = 0.1;
      this.money += bonus;
      this.reputation = clamp(this.reputation + ratingBonus, 1, 5);
      const freeGift = this.grantLevelUpGift(this.level);
      const info = getLevelInfo(this.level);
      this.pendingLevelUp = {
        newLevel: this.level,
        title: info.title,
        cashBonus: bonus,
        perkUnlocked: info.perk,
        ratingBonus,
        freeGift,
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
    this.claimedDailyTasks.clear();
    this.dailyCounters = { cleaned: 0, drinks: 0, pizzas: 0, digital: 0 };
    this.timeMinutes = START_MINUTE;
    this.pizzaNotifiedToday = false;
    this.customers = [];
    this.customerNav.clear();
    this.activeClimbs.clear();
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

    // Upstairs serves DRINKS ONLY (Coffee, Mocktail, Teas & more)
    const isDrinkItem = (it: OrderItem) => {
      const m = MENU_MAP[it.menuId];
      const cat = it.category ?? m?.category;
      return (
        cat === 'Coffee' ||
        cat === 'Mocktail' ||
        cat === 'Teas & more' ||
        it.station === 'cafe' ||
        m?.station === 'cafe'
      );
    };
    if (table.def.floor === 'upstairs') {
      const filteredDrinks = items.filter(isDrinkItem);
      if (filteredDrinks.length === 0) {
        this.showToast('Upstairs serves drinks only (Coffee, Mocktail & Teas)!', 'amber');
        return null;
      }
      items = filteredDrinks;
    }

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
    const cookDuration = clamp(rawPrep * 0.55 + 4, 5, 16) / this.getKitchenSpeedMultiplier(items);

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
    if (method === 'upi') {
      this.todayStats.upiTotal += order.total;
      this.dailyCounters.digital += 1;
    }
    if (method === 'card') {
      this.todayStats.cardTotal += order.total;
      this.dailyCounters.digital += 1;
    }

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

  public upgradeStaff(staffId: string): { ok: boolean; error?: string } {
    const member = this.staff.find((s) => s.def.id === staffId);
    if (!member) return { ok: false, error: 'Staff not found' };
    if (!member.hired) return { ok: false, error: `Hire ${member.def.name} first!` };
    const lvl = this.getStaffLevel(staffId);
    if (lvl >= MAX_STAFF_LEVEL) return { ok: false, error: `${member.def.name} is MAX Lv ${MAX_STAFF_LEVEL}!` };
    const cost = getStaffUpgradeCost(member.def, lvl);
    if (this.money < cost) {
      sound.error();
      return { ok: false, error: `Need ₹${cost.toLocaleString('en-IN')}` };
    }
    this.money -= cost;
    this.todayStats.upgradesPaid += cost;
    this.staffUpgrades[staffId] = lvl + 1;
    sound.upgrade();
    this.showToast(`${member.def.name} leveled up to Lv ${lvl + 1}! ⚡`, 'emerald');
    this.spawnParticles(member.x, member.y, '#fbbf24', 18, member.floor, 'confetti');
    this.saveGame();
    this.awardXP(45);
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
    if (upgradeId === 'pop_google_ads') {
      this.reputation = clamp(this.reputation + 0.12, 1, 5);
    }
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
    const wantCafe = this.owner.floor === 'upstairs';
    while (this.owner.carryingTrays.length < cap) {
      const idx = this.readyTrays.findIndex((t) => (wantCafe ? t.station === 'cafe' : t.station !== 'cafe'));
      if (idx === -1) break;
      const [tray] = this.readyTrays.splice(idx, 1);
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
    if (order.items.some((it) => {
      const cat = it.category ?? MENU_MAP[it.menuId]?.category;
      return cat === 'Coffee' || cat === 'Mocktail' || cat === 'Teas & more';
    })) {
      this.dailyCounters.drinks += 1;
    }
    if (order.items.some((it) => (it.category ?? MENU_MAP[it.menuId]?.category) === 'Pizza')) {
      this.dailyCounters.pizzas += 1;
    }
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

    // Build realistic wish list from Buns N Roses menu (Upstairs serves DRINKS ONLY!)
    const isUpstairsTable = table.def.floor === 'upstairs';
    const baseMenu = MENU_ITEMS.filter((m) => isItemAvailableAt(m, this.timeMinutes));
    const availableMenu = isUpstairsTable
      ? baseMenu.filter(
          (m) => m.station === 'cafe' || m.category === 'Coffee' || m.category === 'Mocktail' || m.category === 'Teas & more'
        )
      : baseMenu;
    const itemCount = Math.random() < 0.45 ? 1 : Math.random() < 0.8 ? 2 : 3;
    const wishList: OrderItem[] = [];
    const used = new Set<string>();

    // Higher chance of Pizza during 6 PM - 10 PM (Main Floor only — drinks only upstairs!)
    for (let i = 0; i < itemCount; i++) {
      let pool = availableMenu;
      if (!isUpstairsTable && i === 0 && pizzaNow && Math.random() < 0.45) {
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
        category: pick.category,
        withAddon,
        addonPrice: pick.addon?.price,
      });
    }
    if (wishList.length === 0) {
      const m = availableMenu[0] ?? MENU_ITEMS[0];
      wishList.push({ menuId: m.id, name: m.name, price: m.price, cost: m.cost, qty: 1, station: m.station, category: m.category });
    }

    const isRushDay = cal.isWeekend || Boolean(cal.festivalName);
    const vloggerVipBonus = (this.ownerUpgrades['pop_vlogger'] ?? 0) * 0.06;
    const isVIP = Math.random() < (cal.festivalName ? 0.28 : cal.isWeekend ? 0.18 : 0.09) + vloggerVipBonus;
    const watchmanLv = this.isStaffHired('watchman') ? this.getStaffLevel('watchman') : 0;
    const maxPat = (watchmanLv > 0 ? 123 + watchmanLv * 12 : 100) + (this.ownerUpgrades['nikitha_pos'] ?? 0) * 10;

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

    // Build appetizing multi-category feast wish list calibrated to real Buns N Roses revenue!
    // Mon–Fri avg ~₹1,300–₹1,650/table (→ ~₹40,000/day)
    // Sat/Sun/Festivals avg ~₹2,200–₹2,900/table (→ ₹80,000–₹1,00,000/day!)
    const desiredCount = isRushDay
      ? Math.min(4, Math.max(3, partySize))
      : Math.min(3, Math.max(2, partySize - (Math.random() < 0.35 ? 1 : 0)));
    const wishListFixed: OrderItem[] = [];
    const usedIds = new Set<string>();
    for (let i = 0; i < desiredCount; i++) {
      let pool = availableMenu;
      if (isUpstairsTable) {
        const drinkCats: MenuCategory[] = ['Mocktail', 'Coffee', 'Teas & more'];
        const pickCat = drinkCats[i % drinkCats.length];
        const catPool = availableMenu.filter((m) => m.category === pickCat);
        if (catPool.length > 0) pool = catPool;
      } else if (i === 0 && pizzaNow && Math.random() < 0.55) {
        pool = availableMenu.filter((m) => m.category === 'Pizza');
      } else if (i === 0 && Math.random() < 0.4) {
        pool = availableMenu.filter((m) => m.category === 'Pasta' || m.category === 'Sandwich' || m.category === 'Big Plates' || m.category === 'Rice');
      } else if (i === desiredCount - 1 && Math.random() < 0.45) {
        pool = availableMenu.filter((m) => m.category === 'Sweet Endings');
      } else if (i === desiredCount - 2 && Math.random() < 0.72) {
        pool = availableMenu.filter((m) => m.category === 'Mocktail' || m.category === 'Coffee' || m.category === 'Teas & more');
      }
      const pick = pool[Math.floor(Math.random() * pool.length)];
      if (!pick || usedIds.has(pick.id)) continue;
      usedIds.add(pick.id);
      const withAddon = Boolean(pick.addon && Math.random() < 0.4);
      const qty = isRushDay
        ? partySize >= 3 && Math.random() < 0.55
          ? 2
          : 1
        : partySize >= 4 && Math.random() < 0.32
        ? 2
        : 1;
      wishListFixed.push({
        menuId: pick.id,
        name: pick.name,
        price: pick.price,
        cost: pick.cost,
        qty,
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

    // Spawn a matching 3D customer car on the outer road (~80% of guests arrive by car!)
    if (Math.random() < 0.8) {
      const taken = new Set(this.cars.map((car) => car.slotIndex));
      const freeSlot = PARKING_SLOTS.findIndex((_, i) => !taken.has(i));
      if (freeSlot !== -1) {
        const fromLeft = Math.random() < 0.5;
        this.cars.push({
          id: uid('car'),
          customerId: cust.id,
          color: CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)],
          slotIndex: freeSlot,
          x: fromLeft ? 40 : WORLD_W - 40,
          y: ROAD_DROPOFF.y,
          targetX: ROAD_DROPOFF.x,
          targetY: ROAD_DROPOFF.y,
          angle: fromLeft ? Math.PI / 2 : -Math.PI / 2,
          state: 'arriving',
          valetAssigned: false,
        });
      }
    }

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

    // Spawn customers SLOW initially (calm opening!) and FAST after Ads, Instagram & Popularity upgrades!
    const cal = getCalendarInfo(this.globalDay);
    const eveningBoost = this.timeMinutes >= 18 * 60 && this.timeMinutes <= 21.5 * 60 ? 1.3 : 1.0;
    const upgradeBoost = this.getPopularityMultiplier();
    const totalRush = cal.rushMultiplier * upgradeBoost * eveningBoost;

    this.spawnTimer -= simDt;
    if (this.spawnTimer <= 0) {
      const cap = this.upstairsUnlocked ? 21 : 14;
      if (this.customers.length < cap) {
        this.spawnCustomer();
      }
      // Calibrated for ~₹40,000 Mon–Fri avg & ₹80,000–₹1,00,000 Sat/Sun/Festivals!
      this.spawnTimer = clamp(11.5 / totalRush, 1.9, 12.0) + Math.random() * 1.8;
    }

    this.updateStairClimbs(dt, simDt);
    this.updateOwner(dt);
    this.updateOrders(simDt);
    this.updateCustomers(simDt);
    this.updateCars(simDt);
    this.updateStaff(simDt);
    this.updateInteractions();

    sound.isNightMood = this.lightingMode === 'night' || (this.lightingMode === 'auto' && this.timeMinutes >= 17.5 * 60);
    this.localSaveTimer -= dt;
    if (this.localSaveTimer <= 0) {
      this.localSaveTimer = 5;
      writeSave(this.getSavePayload());
    }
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
    if (this.activeClimbs.has('owner')) {
      this.owner.vx = 0;
      this.owner.vy = 0;
      return;
    }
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

    // Auto-pickup ready tray if walking right by Service counter (main) OR Coffee/Juice bar (upstairs)!
    if (
      this.owner.carryingTrays.length < this.getOwnerCarryCapacity() &&
      this.readyTrays.length > 0
    ) {
      if (
        this.owner.floor === 'main' &&
        this.readyTrays.some((t) => t.station !== 'cafe') &&
        dist(this.owner.x, this.owner.y, SERVICE_PICKUP_POINT.x, SERVICE_PICKUP_POINT.y) < 76
      ) {
        this.pickupTraysForOwner();
      } else if (
        this.owner.floor === 'upstairs' &&
        this.readyTrays.some((t) => t.station === 'cafe') &&
        (dist(this.owner.x, this.owner.y, COFFEE_PICKUP_POINT.x, COFFEE_PICKUP_POINT.y) < 85 ||
          dist(this.owner.x, this.owner.y, JUICE_PICKUP_POINT.x, JUICE_PICKUP_POINT.y) < 85)
      ) {
        this.pickupTraysForOwner();
      }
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
          this.dailyCounters.cleaned += 1;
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
          const isDrinkOrder =
            order.primaryCategory === 'Coffee' ||
            order.primaryCategory === 'Mocktail' ||
            order.primaryCategory === 'Teas & more' ||
            order.items.every((it) => it.station === 'cafe');
          const mainStation = isDrinkOrder ? 'cafe' : (order.items[0]?.station ?? 'kitchen');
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
          if (isDrinkOrder) {
            const pickup = order.primaryCategory === 'Mocktail' ? JUICE_PICKUP_POINT : COFFEE_PICKUP_POINT;
            this.spawnFloating(pickup.x, pickup.y - 32, `Drink Ready #${order.assignedTableNumber}!`, '#c084fc', 'upstairs', 14);
          } else {
            this.spawnFloating(SERVICE_PICKUP_POINT.x, SERVICE_PICKUP_POINT.y - 32, `Ready #${order.assignedTableNumber}!`, '#fbbf24', 'main', 14);
          }
        }
      }
    }
  }

  private moveCustomerSmart(
    c: Customer,
    tx: number,
    ty: number,
    speed: number,
    dt: number,
    ignoreTableId?: string
  ): boolean {
    const goalKey = `${c.floor}:${Math.round(tx / 8)},${Math.round(ty / 8)}`;
    let nav = this.customerNav.get(c.id);

    const needsReplan =
      !nav ||
      nav.floor !== c.floor ||
      nav.goalKey !== goalKey ||
      nav.stuckTimer > 0.55;

    if (needsReplan) {
      const path = findPath(c.floor, c.x, c.y, tx, ty);
      nav = {
        goalKey,
        floor: c.floor,
        path,
        lastX: c.x,
        lastY: c.y,
        stuckTimer: 0,
      };
      this.customerNav.set(c.id, nav);
    }

    const activeNav = nav!;
    const dGoal = dist(c.x, c.y, tx, ty);

    // If very close to goal, glide straight in to seat/slot cleanly
    if (dGoal <= 16) {
      const arrived = moveToward(c, tx, ty, speed * dt);
      if (arrived) {
        this.customerNav.delete(c.id);
      } else {
        c.walkCycle += dt * 9;
      }
      return arrived;
    }

    // Drop reached waypoints
    while (activeNav.path.length > 1 && dist(c.x, c.y, activeNav.path[0].x, activeNav.path[0].y) < 12) {
      activeNav.path.shift();
    }

    const wp = activeNav.path[0] ?? { x: tx, y: ty };
    const isFinalWp = activeNav.path.length <= 1;
    const hitWp = moveToward(c, wp.x, wp.y, speed * dt);

    // Gentle collision guard (aligned with NAV_PAD so narrow aisles never push back against A* path)
    const res = resolveCollisions(
      c.x,
      c.y,
      9,
      c.floor,
      isFinalWp && dGoal < 42 ? ignoreTableId : undefined
    );
    c.x = res.x;
    c.y = res.y;

    if (hitWp) {
      if (isFinalWp) {
        if (dist(c.x, c.y, tx, ty) <= 14) {
          c.x = tx;
          c.y = ty;
          this.customerNav.delete(c.id);
          return true;
        }
        // Final waypoint got nudged by obstacle — replan next tick
        activeNav.stuckTimer = 0.6;
      } else {
        activeNav.path.shift();
      }
    }

    // Stuck safeguard: detect stalled motion and auto-replan or hop forward along open waypoint
    const movedDist = dist(c.x, c.y, activeNav.lastX, activeNav.lastY);
    activeNav.lastX = c.x;
    activeNav.lastY = c.y;
    if (movedDist < Math.max(0.25, speed * dt * 0.18)) {
      activeNav.stuckTimer += dt;
      if (activeNav.stuckTimer > 1.25) {
        if (activeNav.path.length > 1) {
          const next = activeNav.path.shift()!;
          c.x = next.x;
          c.y = next.y;
        } else {
          const fresh = findPath(c.floor, c.x, c.y, tx, ty);
          const escape = fresh[0];
          if (escape) {
            c.x = escape.x;
            c.y = escape.y;
          }
          activeNav.path = fresh;
        }
        activeNav.stuckTimer = 0;
      }
    } else {
      activeNav.stuckTimer = Math.max(0, activeNav.stuckTimer - dt * 2);
    }

    c.walkCycle += dt * 9;
    return false;
  }

  private updateCustomers(dt: number): void {
    const queue = this.customers.filter((c) => c.state === 'waiting_at_counter' || c.state === 'waiting_to_pay');
    const watchmanActive = this.isStaffHired('watchman');

    for (let i = this.customers.length - 1; i >= 0; i--) {
      const c = this.customers[i];
      if (this.activeClimbs.has(c.id)) continue;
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
          this.customerNav.delete(c.id);
          c.state = 'leaving';
          c.targetX = ENTRANCE_POINT.x;
          c.targetY = ENTRANCE_POINT.y;
          continue;
        }
      }

      // Guard against orphaned customer states if their table reference is ever missing
      if (
        (c.state === 'walking_to_table' || c.state === 'returning_to_table' || c.state === 'eating') &&
        !tbl
      ) {
        this.customerNav.delete(c.id);
        c.state = 'leaving';
        c.targetX = ENTRANCE_POINT.x;
        c.targetY = ENTRANCE_POINT.y;
        continue;
      }

      if (c.state === 'walking_to_table' && tbl) {
        const seat = getTableSeatOffsets(tbl.def)[c.leaderSeatIndex] ?? { x: tbl.def.x, y: tbl.def.y - 26, facing: 0 };
        if (tbl.def.floor === 'upstairs' && c.floor === 'main') {
          if (this.moveCustomerSmart(c, STAIRS_MAIN_POINT.x, STAIRS_MAIN_POINT.y, c.speed, dt)) {
            this.customerNav.delete(c.id);
            this.startStairClimb(c.id, 'customer', 'main', 'upstairs', () => {
              c.floor = 'upstairs';
              c.x = STAIRS_UP_POINT.x + 22;
              c.y = STAIRS_UP_POINT.y + 8;
              c.targetX = seat.x;
              c.targetY = seat.y;
            });
          }
        } else {
          if (this.moveCustomerSmart(c, seat.x, seat.y, c.speed, dt, c.tableId ?? undefined)) {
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
          if (this.moveCustomerSmart(c, STAIRS_UP_POINT.x, STAIRS_UP_POINT.y, c.speed, dt)) {
            this.customerNav.delete(c.id);
            this.startStairClimb(c.id, 'customer', 'upstairs', 'main', () => {
              c.floor = 'main';
              c.x = STAIRS_MAIN_POINT.x - 28;
              c.y = STAIRS_MAIN_POINT.y + 6;
            });
          }
        } else {
          const slot = getCashierQueueSlot(queue.length);
          if (this.moveCustomerSmart(c, slot.x, slot.y, c.speed, dt)) {
            c.state = 'waiting_at_counter';
            queue.push(c);
            sound.orderBell();
          }
        }
      } else if (c.state === 'waiting_at_counter' || c.state === 'waiting_to_pay') {
        const idx = queue.indexOf(c);
        const slot = getCashierQueueSlot(idx);
        this.moveCustomerSmart(c, slot.x, slot.y, c.speed * 0.75, dt);
      } else if (c.state === 'returning_to_table' && tbl) {
        const seat = getTableSeatOffsets(tbl.def)[c.leaderSeatIndex] ?? { x: tbl.def.x, y: tbl.def.y - 26, facing: 0 };
        if (tbl.def.floor === 'upstairs' && c.floor === 'main') {
          if (this.moveCustomerSmart(c, STAIRS_MAIN_POINT.x, STAIRS_MAIN_POINT.y, c.speed, dt)) {
            this.customerNav.delete(c.id);
            this.startStairClimb(c.id, 'customer', 'main', 'upstairs', () => {
              c.floor = 'upstairs';
              c.x = STAIRS_UP_POINT.x + 22;
              c.y = STAIRS_UP_POINT.y + 8;
            });
          }
        } else if (this.moveCustomerSmart(c, seat.x, seat.y, c.speed, dt, c.tableId ?? undefined)) {
          c.state = 'waiting_food';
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
            this.customerNav.delete(c.id);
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
          if (this.moveCustomerSmart(c, STAIRS_UP_POINT.x, STAIRS_UP_POINT.y, c.speed, dt)) {
            this.customerNav.delete(c.id);
            this.startStairClimb(c.id, 'customer', 'upstairs', 'main', () => {
              c.floor = 'main';
              c.x = STAIRS_MAIN_POINT.x - 28;
              c.y = STAIRS_MAIN_POINT.y + 6;
            });
          }
        } else {
          const slot = getCashierQueueSlot(queue.length);
          if (this.moveCustomerSmart(c, slot.x, slot.y, c.speed, dt)) {
            c.state = 'waiting_to_pay';
            queue.push(c);
            sound.orderBell();
          }
        }
      } else if (c.state === 'leaving') {
        if (c.floor === 'upstairs') {
          if (this.moveCustomerSmart(c, STAIRS_UP_POINT.x, STAIRS_UP_POINT.y, c.speed * 1.1, dt)) {
            this.customerNav.delete(c.id);
            this.startStairClimb(c.id, 'customer', 'upstairs', 'main', () => {
              c.floor = 'main';
              c.x = STAIRS_MAIN_POINT.x - 28;
              c.y = STAIRS_MAIN_POINT.y + 6;
            });
          }
        } else if (this.moveCustomerSmart(c, ENTRANCE_POINT.x, ENTRANCE_POINT.y, c.speed * 1.1, dt)) {
          // Signal this guest's parked car to pull out onto the road and depart!
          const car = this.cars.find((cr) => cr.customerId === c.id);
          if (car) {
            car.state = 'leaving';
            car.targetX = Math.random() < 0.5 ? -80 : WORLD_W + 80;
            car.targetY = ROAD_DROPOFF.y;
          }
          this.customerNav.delete(c.id);
          this.customers.splice(i, 1);
        }
      }
    }
  }

  private updateCars(dt: number): void {
    const watchmanHired = this.isStaffHired('watchman');
    for (let i = this.cars.length - 1; i >= 0; i--) {
      const car = this.cars[i];
      if (car.state === 'arriving') {
        if (moveToward(car, ROAD_DROPOFF.x, ROAD_DROPOFF.y, 210 * dt)) {
          car.state = watchmanHired ? 'waiting_valet' : 'parking';
          if (!watchmanHired) {
            const slot = PARKING_SLOTS[car.slotIndex];
            car.targetX = slot.x;
            car.targetY = slot.y;
          }
        }
      } else if (car.state === 'waiting_valet') {
        // Watchman Suresh will pick this car up and valet-park it into the outer Parking Lot!
        car.angle = 0;
      } else if (car.state === 'parking') {
        const slot = PARKING_SLOTS[car.slotIndex];
        const dx = slot.x - car.x;
        const dy = slot.y - car.y;
        if (Math.hypot(dx, dy) > 4) car.angle = Math.atan2(dx, dy);
        const speed = watchmanHired ? 155 : 92;
        if (moveToward(car, slot.x, slot.y, speed * dt)) {
          car.state = 'parked';
          car.angle = 0; // Parked neatly facing the cafe!
          this.spawnFloating(car.x, car.y - 26, watchmanHired ? 'Valet Parked! 🅿️' : 'Parked 🅿️', '#38bdf8', 'main', 11);
        }
      } else if (car.state === 'leaving') {
        if (Math.abs(car.y - ROAD_DROPOFF.y) > 8) {
          car.angle = Math.PI;
          moveToward(car, car.x, ROAD_DROPOFF.y, 130 * dt);
        } else {
          car.angle = car.targetX > car.x ? Math.PI / 2 : -Math.PI / 2;
          if (moveToward(car, car.targetX, ROAD_DROPOFF.y, 220 * dt)) {
            this.cars.splice(i, 1);
          }
        }
      }
    }
  }

  private updateStaff(dt: number): void {
    const hasCooking = this.orders.some((o) => o.status === 'cooking');

    for (const s of this.staff) {
      if (!s.hired) continue;
      if (this.activeClimbs.has(s.def.id)) continue;
      if (s.speechTimer > 0) s.speechTimer -= dt;

      // Cafe Master Midhun — walks smoothly between Upstairs JUICE & MOCKTAIL BAR and COFFEE MACHINE BAR!
      if (s.def.role === 'cafe_master') {
        s.floor = 'upstairs';
        const cookingMocktail = this.orders.some(
          (o) =>
            o.status === 'cooking' &&
            o.items.some((it) => (it.category ?? MENU_MAP[it.menuId]?.category) === 'Mocktail')
        );
        const cookingCoffee = this.orders.some(
          (o) =>
            o.status === 'cooking' &&
            o.items.some((it) => {
              const cat = it.category ?? MENU_MAP[it.menuId]?.category;
              return cat === 'Coffee' || cat === 'Teas & more' || (it.station === 'cafe' && cat !== 'Mocktail');
            })
        );

        let targetX = 892;
        let targetY = 382; // calm center spot between both bars when idle
        if (cookingMocktail && cookingCoffee) {
          // Alternate gracefully between Juice Bar & Coffee Machine Bar every ~3.5s!
          const toJuice = Math.floor(this.elapsed / 3.5) % 2 === 0;
          targetY = toJuice ? 318 : 445;
          s.busyState = 'cooking';
        } else if (cookingMocktail) {
          targetY = 318; // right behind Juice & Mocktail Bar!
          s.busyState = 'cooking';
        } else if (cookingCoffee) {
          targetY = 445; // right behind Coffee Machine Bar!
          s.busyState = 'cooking';
        } else {
          targetY = 382;
          s.busyState = 'idle';
        }

        const midhunSpd = 108 * (1 + (this.getStaffLevel('midhun') - 1) * 0.14);
        const arrived = moveToward(s, targetX, targetY, midhunSpd * dt);
        if (!arrived) {
          s.walkCycle += dt * 9.5;
        }
        continue;
      }

      // Kitchen / Pizza / Sweet Endings Chefs animate cleanly at their exclusive stations!
      if (
        s.def.role === 'master_chef' ||
        s.def.role === 'bakery_chef' ||
        s.def.role === 'pizza_master' ||
        s.def.role === 'assistant_chef'
      ) {
        const matchOrder = this.orders.some((o) => {
          if (o.status !== 'cooking') return false;
          if (s.def.role === 'bakery_chef') {
            return o.items.some((it) => (it.station ?? MENU_MAP[it.menuId]?.station) === 'bakery' || (it.category ?? MENU_MAP[it.menuId]?.category) === 'Sweet Endings');
          }
          if (s.def.role === 'pizza_master') {
            return o.items.some((it) => (it.station ?? MENU_MAP[it.menuId]?.station) === 'pizza' || (it.category ?? MENU_MAP[it.menuId]?.category) === 'Pizza');
          }
          // Master Chef Dinesh & Assistant Chefs cook Kitchen food ONLY (never Coffee, Teas & more, or Mocktails!)
          return o.items.some((it) => {
            const st = it.station ?? MENU_MAP[it.menuId]?.station;
            const cat = it.category ?? MENU_MAP[it.menuId]?.category;
            return st === 'kitchen' || (st !== 'cafe' && st !== 'bakery' && st !== 'pizza' && cat !== 'Coffee' && cat !== 'Teas & more' && cat !== 'Mocktail' && cat !== 'Sweet Endings' && cat !== 'Pizza');
          });
        });
        s.busyState = matchOrder ? 'cooking' : 'idle';
        // Gentle micro-shift so chefs NEVER collide or overlap each other in the spacious Kitchen!
        const sway = Math.sin(this.elapsed * 2.4 + s.def.homeX * 0.1) * (matchOrder ? 4 : 1.5);
        s.x = s.def.homeX + sway;
        s.y = s.def.homeY;
        continue;
      }

      // Watchman Suresh manages the GRAND CENTER ENTRANCE & valet-parks customer vehicles from road to parking lot!
      if (s.def.role === 'watchman') {
        const spd = 152 * (1 + (this.getStaffLevel('watchman') - 1) * 0.14);
        const waitingCar = this.cars.find((c) => c.state === 'waiting_valet' && !c.valetAssigned)
          ?? this.cars.find((c) => c.state === 'waiting_valet');
        const activeParkingCar = this.cars.find((c) => c.state === 'parking' && c.valetAssigned);

        if (activeParkingCar) {
          s.busyState = 'parking';
          // Guide / valet-drive right alongside the car into the parking bay!
          if (!moveToward(s, activeParkingCar.x + 18, activeParkingCar.y, spd * 1.15 * dt)) {
            s.walkCycle += dt * 10;
          }
        } else if (waitingCar) {
          s.busyState = 'parking';
          waitingCar.valetAssigned = true;
          if (moveToward(s, waitingCar.x, waitingCar.y + 18, spd * dt)) {
            const slot = PARKING_SLOTS[waitingCar.slotIndex];
            waitingCar.targetX = slot.x;
            waitingCar.targetY = slot.y;
            waitingCar.state = 'parking';
            this.spawnFloating(s.x, s.y - 26, 'Parking Car 🅿️', '#fbbf24', 'main', 12);
          } else {
            s.walkCycle += dt * 10;
          }
        } else {
          // Manage the entrance warmly greeting arriving customers!
          s.busyState = 'patrolling';
          const greetX = s.def.homeX + Math.sin(this.elapsed * 0.9) * 32;
          const greetY = s.def.homeY;
          if (!moveToward(s, greetX, greetY, 55 * dt)) s.walkCycle += dt * 6;
        }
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
          const archanaInterval = Math.max(0.9, 2.8 - (this.getStaffLevel('archana') - 1) * 0.42);
          if (this.archanaTimer >= archanaInterval) {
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

      // Service Persons — Roshith serves Drinks from UPSTAIRS Coffee/Juice Bar (to Up & Down!); Divine serves Kitchen Food!
      if (s.def.role === 'service') {
        const isDrinkWaiter = s.def.id === 'roshith';
        const spd = 142 * s.def.speedBonus * (1 + (this.getStaffLevel(s.def.id) - 1) * 0.14);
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
              const targetFl = tbl.def.floor;
              this.startStairClimb(s.def.id, 'staff', s.floor, targetFl, () => {
                s.floor = targetFl;
                s.x = targetFl === 'upstairs' ? STAIRS_UP_POINT.x + 24 : STAIRS_MAIN_POINT.x - 28;
                s.y = targetFl === 'upstairs' ? STAIRS_UP_POINT.y + 8 : STAIRS_MAIN_POINT.y + 6;
              });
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
          // Pick best matching tray: Roshith prioritizes Drinks (upstairs); Divine prioritizes Food (main)
          let trayIdx = isDrinkWaiter
            ? this.readyTrays.findIndex((tr) => tr.station === 'cafe')
            : this.readyTrays.findIndex((tr) => tr.station !== 'cafe');
          if (trayIdx === -1) trayIdx = 0; // fallback help each other!
          const targetTray = this.readyTrays[trayIdx];
          const isDrinkTray = targetTray.station === 'cafe';
          const pickupFloor: FloorId = isDrinkTray ? 'upstairs' : 'main';
          const pickupPt = isDrinkTray
            ? targetTray.category === 'Mocktail'
              ? JUICE_PICKUP_POINT
              : COFFEE_PICKUP_POINT
            : SERVICE_PICKUP_POINT;

          if (s.floor !== pickupFloor) {
            const stair = s.floor === 'main' ? STAIRS_MAIN_POINT : STAIRS_UP_POINT;
            if (moveToward(s, stair.x, stair.y, spd * dt)) {
              this.startStairClimb(s.def.id, 'staff', s.floor, pickupFloor, () => {
                s.floor = pickupFloor;
                s.x = pickupFloor === 'upstairs' ? STAIRS_UP_POINT.x + 24 : STAIRS_MAIN_POINT.x - 28;
                s.y = pickupFloor === 'upstairs' ? STAIRS_UP_POINT.y + 8 : STAIRS_MAIN_POINT.y + 6;
              });
            }
            s.walkCycle += dt * 10;
          } else if (moveToward(s, pickupPt.x, pickupPt.y, spd * dt)) {
            const [picked] = this.readyTrays.splice(trayIdx, 1);
            s.carryingTray = picked;
            s.busyState = 'serving';
          } else {
            s.walkCycle += dt * 10;
          }
        } else {
          const homeFloor: FloorId = isDrinkWaiter ? 'upstairs' : 'main';
          if (s.floor !== homeFloor) {
            const stair = s.floor === 'main' ? STAIRS_MAIN_POINT : STAIRS_UP_POINT;
            if (moveToward(s, stair.x, stair.y, spd * 0.85 * dt)) {
              this.startStairClimb(s.def.id, 'staff', s.floor, homeFloor, () => {
                s.floor = homeFloor;
                s.x = homeFloor === 'upstairs' ? STAIRS_UP_POINT.x + 24 : STAIRS_MAIN_POINT.x - 28;
                s.y = homeFloor === 'upstairs' ? STAIRS_UP_POINT.y + 8 : STAIRS_MAIN_POINT.y + 6;
              });
            }
            s.walkCycle += dt * 8;
          } else {
            if (!moveToward(s, s.def.homeX, s.def.homeY, spd * 0.65 * dt)) s.walkCycle += dt * 6;
          }
          s.busyState = 'idle';
        }
        continue;
      }

      // Dish Washer Laksmi — swiftly wipes dirty tables & bins waste on BOTH Main Floor & Upstairs Cafe/AC!
      if (s.def.role === 'dishwasher') {
        const washLv = this.getStaffLevel('laksmi');
        const dishEq = this.ownerUpgrades['cook_dishwasher'] ?? 0;
        const spd = 148 * (1 + (washLv - 1) * 0.12 + dishEq * 0.08);
        const cleanDuration = Math.max(0.32, 1.0 - (washLv - 1) * 0.12 - dishEq * 0.12);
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
          // Prioritize dirty tables on Laksmi's current floor first, then seamlessly climb stairs for the other floor!
          const dirtySameFloor = this.tables.find((t) => t.status === 'dirty' && t.def.floor === s.floor);
          const dirtyOtherFloor = this.tables.find((t) => t.status === 'dirty' && t.def.floor !== s.floor);
          const dirty = dirtySameFloor ?? dirtyOtherFloor;
          if (dirty) {
            if (s.floor !== dirty.def.floor) {
              const stair = s.floor === 'main' ? STAIRS_MAIN_POINT : STAIRS_UP_POINT;
              if (moveToward(s, stair.x, stair.y, spd * dt)) {
                const targetFl = dirty.def.floor;
                this.startStairClimb(s.def.id, 'staff', s.floor, targetFl, () => {
                  s.floor = targetFl;
                  s.x = targetFl === 'upstairs' ? STAIRS_UP_POINT.x + 24 : STAIRS_MAIN_POINT.x - 28;
                  s.y = targetFl === 'upstairs' ? STAIRS_UP_POINT.y + 8 : STAIRS_MAIN_POINT.y + 6;
                });
              }
              s.walkCycle += dt * 9;
            } else if (moveToward(s, dirty.def.x, dirty.def.y + 18, spd * dt)) {
              s.busyState = 'cleaning';
              dirty.cleanProgress += dt / cleanDuration;
              if (dirty.cleanProgress >= 1) {
                dirty.status = 'empty';
                dirty.cleanProgress = 0;
                dirty.dirtyIntensity = 0;
                dirty.hasWasteBag = false;
                dirty.servedDishColor = undefined;
                s.carryingWaste = true;
                this.dailyCounters.cleaned += 1;
                sound.clean();
                this.spawnFloating(
                  dirty.def.x,
                  dirty.def.y - 28,
                  dirty.def.floor === 'upstairs' ? 'Upstairs cleaned! ✓' : 'Cleaned by Laksmi!',
                  '#34d399',
                  dirty.def.floor,
                  12
                );
              }
            } else {
              s.walkCycle += dt * 9;
            }
          } else {
            if (s.floor !== 'main') {
              if (moveToward(s, STAIRS_UP_POINT.x, STAIRS_UP_POINT.y, spd * 0.7 * dt)) {
                this.startStairClimb(s.def.id, 'staff', 'upstairs', 'main', () => {
                  s.floor = 'main';
                  s.x = STAIRS_MAIN_POINT.x - 28;
                  s.y = STAIRS_MAIN_POINT.y + 6;
                });
              }
              s.walkCycle += dt * 7;
            } else {
              moveToward(s, s.def.homeX, s.def.homeY, spd * 0.6 * dt);
            }
            s.busyState = 'idle';
          }
        }
        continue;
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
    const tasksList = this.getTasks();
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
      staff: this.staff.map((s) => ({
        def: s.def,
        hired: s.hired,
        busyState: s.busyState,
        level: this.getStaffLevel(s.def.id),
      })),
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
      tasks: tasksList,
      claimableTaskCount: tasksList.filter((t) => t.ready).length,
    };
  }
}

export const gameSim = new CafeSimulation();
