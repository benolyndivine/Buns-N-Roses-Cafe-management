export type FloorId = 'main' | 'upstairs';

export type MenuCategory =
  | 'Soups'
  | 'Salads'
  | 'To Start'
  | 'Pasta'
  | 'Sandwich'
  | 'Rice'
  | 'Big Plates'
  | 'Pizza'
  | 'Sweet Endings'
  | 'Mocktail'
  | 'Teas & more'
  | 'Coffee';

export type DietTag = 'veg' | 'nonveg' | 'pork' | 'beef';
export type StationType = 'kitchen' | 'pizza' | 'bakery' | 'cafe';

export interface MenuItem {
  id: string;
  name: string;
  category: MenuCategory;
  price: number; // INR, exclusive of GST
  cost: number; // ingredient cost INR
  diet: DietTag;
  description: string;
  prepSeconds: number;
  station: StationType;
  availableHours?: [number, number]; // e.g., [18, 22] for 6PM-10PM pizzas
  addon?: { label: string; price: number };
}

export interface OrderItem {
  menuId: string;
  name: string;
  price: number;
  cost: number;
  qty: number;
  station: StationType;
  category?: MenuCategory;
  withAddon?: boolean;
  addonPrice?: number;
}

export type TableShape = 'square' | 'round' | 'bar';

export interface SeatOffset {
  dx: number;
  dz: number;
  facingAngle: number; // radians facing toward center of table (in world 2D space: atan2(dx, dy))
}

export interface TableDef {
  id: string;
  floor: FloorId;
  x: number;
  y: number;
  w: number;
  h: number;
  seats: number;
  shape: TableShape;
  defaultLabel?: string; // e.g. "Cafe 1", "AC 1" upstairs; undefined on main floor initially
  isAC?: boolean;
  requiresUpstairs?: boolean;
}

export type TableStatus =
  | 'empty'
  | 'seated_reading'
  | 'customer_at_counter'
  | 'waiting_food'
  | 'eating'
  | 'paying_after'
  | 'dirty';

export interface TableState {
  def: TableDef;
  assignedNumber: number | null; // null until player assigns in Laptop POS!
  status: TableStatus;
  customerId: string | null;
  cleanProgress: number; // 0..1
  dirtyIntensity: number; // 0..1
  hasWasteBag: boolean;
  orderId: string | null;
  servedDishColor?: string;
  servedCategories?: MenuCategory[];
  servedItems?: OrderItem[];
}

export type CustomerState =
  | 'entering'
  | 'walking_to_table'
  | 'reading_menu'
  | 'walking_to_counter'
  | 'waiting_at_counter'
  | 'returning_to_table'
  | 'waiting_food'
  | 'eating'
  | 'walking_to_pay'
  | 'waiting_to_pay'
  | 'leaving';

export type PaymentTiming = 'prepay' | 'postpay';
export type PaymentMethod = 'cash' | 'upi' | 'card';

export type HairStyle = 'bun' | 'ponytail' | 'short' | 'sidepart' | 'bob';

export interface PartyMember {
  id: string;
  shirtColor: string;
  hairColor: string;
  skinColor: string;
  hairStyle?: HairStyle;
  seatIndex: number; // which chair offset around the table they sit in
  isLeader: boolean; // the one who gets up to order & pay at Cashier!
  isVIP?: boolean;
}

export interface Customer {
  id: string;
  name: string;
  floor: FloorId;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  speed: number;
  state: CustomerState;
  tableId: string | null;
  partySize: number; // 2, 3, or 4 members!
  partyMembers: PartyMember[];
  leaderSeatIndex: number;
  patience: number; // 0..100
  maxPatience: number;
  stateTimer: number;
  shirtColor: string;
  hairColor: string;
  skinColor: string;
  hairStyle?: HairStyle;
  wishList: OrderItem[];
  paymentTiming: PaymentTiming;
  preferredPayment: PaymentMethod;
  orderId: string | null;
  paid: boolean;
  mood: 'happy' | 'neutral' | 'upset';
  walkCycle: number;
  bubbleText?: string;
  isVIP?: boolean;
  tableLampGlow?: number;
}

export interface Order {
  id: string;
  tableId: string;
  assignedTableNumber: number | null;
  customerId: string;
  customerName: string;
  floor: FloorId;
  items: OrderItem[];
  primaryCategory: MenuCategory;
  subtotal: number;
  gst: number; // 5% GST
  total: number;
  costTotal: number;
  paymentTiming: PaymentTiming;
  paymentMethod: PaymentMethod | null;
  paid: boolean;
  kotPrinted: boolean;
  billPrinted: boolean;
  status: 'draft' | 'kot_sent' | 'cooking' | 'ready' | 'served' | 'completed';
  cookProgress: number; // 0..1
  cookDuration: number;
  assignedChefId: string | null;
  createdAtMinute: number;
  dayNumber: number;
  tip: number;
}

export interface TrayItem {
  id: string;
  orderId: string;
  tableId: string;
  tableNumber: number;
  floor: FloorId;
  color: string;
  label: string;
  slotIndex: number;
  station: StationType;
  category: MenuCategory;
  categories: MenuCategory[];
}

export type StaffRole =
  | 'master_chef'
  | 'bakery_chef'
  | 'pizza_master'
  | 'cafe_master'
  | 'assistant_chef'
  | 'service'
  | 'cashier'
  | 'dishwasher'
  | 'watchman';

export interface StaffDef {
  id: string;
  name: string;
  roleTitle: string;
  role: StaffRole;
  monthlySalary: number;
  hireCost: number;
  starter?: boolean;
  floor: FloorId;
  color: string;
  hairColor: string;
  hairStyle?: HairStyle;
  apronColor?: string;
  specialty: string;
  homeX: number;
  homeY: number;
  speedBonus: number;
}

export interface StaffMember {
  def: StaffDef;
  hired: boolean;
  floor: FloorId;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  walkCycle: number;
  busyState: 'idle' | 'cooking' | 'carrying_tray' | 'serving' | 'billing' | 'cleaning' | 'carrying_waste' | 'patrolling' | 'parking';
  activeOrderId: string | null;
  activeTableId: string | null;
  carryingTray: TrayItem | null;
  carryingWaste: boolean;
  speechTimer: number;
  speechText: string;
}

export interface OwnerUpgradeDef {
  id: string;
  name: string;
  category: 'owner' | 'cooking' | 'popularity' | 'cafe';
  description: string;
  maxLevel: number;
  baseCost: number;
  costMultiplier: number;
  icon: string;
}

export interface OwnerState {
  name: string;
  floor: FloorId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number;
  walkCycle: number;
  carryingTrays: TrayItem[];
  carryingWaste: number;
  actionProgress: number;
  actionLabel: string;
  insideZone: 'none' | 'kitchen' | 'cashier';
}

export interface DailyRecord {
  dayIndex: number; // global day 1, 2, 3...
  month: number; // 1-based
  dayOfMonth: number; // 1..30
  dayOfWeek: string;
  festivalName: string | null;
  isWeekend: boolean;
  revenue: number;
  gstCollected: number;
  cogs: number; // ingredients
  tips: number;
  salariesPaid: number;
  upgradesPaid: number;
  ordersServed: number;
  customersLost: number;
  cashTotal: number;
  upiTotal: number;
  cardTotal: number;
  itemCounts: Record<string, number>;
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
  floor: FloorId;
  kind: 'circle' | 'heart' | 'spark' | 'smoke' | 'confetti';
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  text: string;
  color: string;
  floor: FloorId;
  size?: number;
}

export interface ParkedCar {
  id: string;
  customerId: string;
  color: string;
  slotIndex: number; // 0..5 (3 left, 3 right outer parking bays!)
  x: number; // world 2D coords (negative y = outside north of entrance!)
  y: number;
  targetX: number;
  targetY: number;
  angle: number;
  state: 'arriving' | 'waiting_valet' | 'parking' | 'parked' | 'leaving';
  valetAssigned: boolean;
}

export interface MissionGuide {
  title: string;
  icon: 'order' | 'serve' | 'clean' | 'trash' | 'cook' | 'bill' | 'idle';
  done: number;
  total: number;
  targetX?: number;
  targetY?: number;
  targetFloor?: FloorId;
}

export interface InteractionPrompt {
  kind: 'cashier' | 'service_counter' | 'table_clean' | 'table_serve' | 'dustbin' | 'stairs' | 'coffee_machine' | 'none';
  label: string;
  targetId?: string;
}

export interface CalendarInfo {
  globalDay: number;
  month: number;
  monthName: string;
  dayOfMonth: number;
  dayOfWeekIndex: number; // 0=Mon..6=Sun
  dayOfWeek: string;
  isWeekend: boolean;
  festivalName: string | null;
  rushMultiplier: number;
  isSalaryDay: boolean; // 3rd day of every month!
}

export interface PayrollSnapshot {
  month: number;
  dayOfMonth: number;
  items: { name: string; roleTitle: string; amount: number }[];
  totalAmount: number;
  balanceBefore: number;
  balanceAfter: number;
}

export interface LevelUpSnapshot {
  newLevel: number;
  title: string;
  cashBonus: number;
  perkUnlocked: string;
  ratingBonus?: number;
  freeGift?: string;
}

export interface TaskSnapshot {
  id: string;
  title: string;
  description: string;
  kind: 'daily' | 'milestone';
  progress: number;
  target: number;
  rewardCash: number;
  rewardXP: number;
  claimed: boolean;
  ready: boolean;
}

export interface GameSnapshot {
  started: boolean;
  paused: boolean;
  speedMultiplier: 1 | 2;
  money: number;
  level: number;
  xp: number;
  xpToNext: number;
  levelTitle: string;
  pendingLevelUp: LevelUpSnapshot | null;
  currentFloor: FloorId;
  timeMinutes: number; // 660 (11:00 AM) to 1380 (11:00 PM)
  calendar: CalendarInfo;
  upstairsUnlocked: boolean;
  reputation: number; // 1.0..5.0
  streak: number;
  todayStats: DailyRecord;
  history: DailyRecord[];
  ownerUpgrades: Record<string, number>;
  staff: { def: StaffDef; hired: boolean; busyState: string; level: number }[];
  activeOrderCount: number;
  waitingCounterCustomers: Customer[];
  pendingPayCustomers: Customer[];
  dirtyTableCount: number;
  readyTrayCount: number;
  tables: TableState[];
  orders: Order[];
  interaction: InteractionPrompt;
  mission: MissionGuide;
  ownerInsideZone: 'none' | 'kitchen' | 'cashier';
  lightingMode: 'auto' | 'day' | 'night';
  pizzaActive: boolean;
  isNightMode: boolean;
  toast: { id: number; text: string; tone: 'rose' | 'emerald' | 'amber' | 'sky' } | null;
  ownerCarryCount: number;
  ownerCarryCapacity: number;
  ownerWasteCount: number;
  soundEnabled: boolean;
  pendingPayroll: PayrollSnapshot | null;
  dayEndedSummary: DailyRecord | null;
  totalOrdersLifetime: number;
  totalRevenueLifetime: number;
  tasks: TaskSnapshot[];
  claimableTaskCount: number;
}

export type LaptopTab = 'orders' | 'pending' | 'analytics' | 'staff' | 'upgrades';

export interface ActivePrintSlip {
  kind: 'kot' | 'bill';
  order: Order;
  tableNumber: number;
}

export interface ActivePaymentFlow {
  order: Order;
  method: PaymentMethod;
  customer: Customer | null;
  isPostPay: boolean;
  tableNumber: number;
  onComplete?: () => void;
}
