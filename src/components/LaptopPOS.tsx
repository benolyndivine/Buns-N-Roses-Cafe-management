import React, { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  BarChart3,
  Check,
  ChefHat,
  CreditCard,
  Laptop,
  Plus,
  Printer,
  QrCode,
  Receipt,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { formatINR } from '../game/calendarData';
import { isItemAvailableAt, MENU_CATEGORIES, MENU_ITEMS, MENU_MAP } from '../game/menuData';
import { CafeSimulation } from '../game/simulation';
import { getStaffUpgradeCost, getUpgradeCost, MAX_STAFF_LEVEL, OWNER_UPGRADES } from '../game/staffData';
import {
  ActivePaymentFlow,
  ActivePrintSlip,
  DailyRecord,
  GameSnapshot,
  LaptopTab,
  MenuCategory,
  OrderItem,
  PaymentMethod,
} from '../game/types';

interface Props {
  sim: CafeSimulation;
  snap: GameSnapshot;
  initialTab?: LaptopTab;
  onClose: () => void;
  onPrintSlip: (slip: ActivePrintSlip) => void;
  onStartPayment: (flow: ActivePaymentFlow) => void;
}

export const LaptopPOS: React.FC<Props> = ({
  sim,
  snap,
  initialTab = 'orders',
  onClose,
  onPrintSlip,
  onStartPayment,
}) => {
  const [tab, setTab] = useState<LaptopTab>(initialTab);
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);
  const [selectedCustId, setSelectedCustId] = useState<string | null>(
    snap.waitingCounterCustomers[0]?.id ?? null
  );
  const [activeCategory, setActiveCategory] = useState<MenuCategory>('To Start');
  const [cart, setCart] = useState<OrderItem[]>([]);
  const [tableNoInput, setTableNoInput] = useState('');
  const [kotCreatedOrderId, setKotCreatedOrderId] = useState<string | null>(null);
  const [posError, setPosError] = useState('');

  // Keep selected customer synced with queue
  const selectedCust =
    snap.waitingCounterCustomers.find((c) => c.id === selectedCustId) ??
    snap.waitingCounterCustomers[0] ??
    null;

  const selectedTable = selectedCust
    ? snap.tables.find((t) => t.def.id === selectedCust.tableId) ?? null
    : null;

  const isUpstairsOrder = selectedTable?.def.floor === 'upstairs';
  const visibleCategories: MenuCategory[] = isUpstairsOrder
    ? MENU_CATEGORIES.filter((c) => c === 'Coffee' || c === 'Mocktail' || c === 'Teas & more')
    : MENU_CATEGORIES;

  useEffect(() => {
    if (isUpstairsOrder && !visibleCategories.includes(activeCategory)) {
      setActiveCategory('Coffee');
    }
  }, [isUpstairsOrder, activeCategory, visibleCategories]);

  const activeOrderForCust = selectedCust?.orderId
    ? snap.orders.find((o) => o.id === selectedCust.orderId) ?? null
    : kotCreatedOrderId
    ? snap.orders.find((o) => o.id === kotCreatedOrderId) ?? null
    : null;

  const suggestNextTableNumber = () => {
    const used = new Set(snap.tables.map((t) => t.assignedNumber).filter((n): n is number => n !== null));
    for (let i = 1; i <= 30; i++) {
      if (!used.has(i)) return i;
    }
    return 1;
  };

  const handleSelectCustomer = (id: string) => {
    setSelectedCustId(id);
    setCart([]);
    setKotCreatedOrderId(null);
    setPosError('');
    const c = snap.waitingCounterCustomers.find((x) => x.id === id);
    const t = c ? snap.tables.find((tb) => tb.def.id === c.tableId) : null;
    setTableNoInput(t?.assignedNumber ? String(t.assignedNumber) : '');
  };

  const handleAssignTable = () => {
    if (!selectedTable) return;
    const num = parseInt(tableNoInput, 10);
    const res = sim.assignTableNumber(selectedTable.def.id, num);
    if (!res.ok) setPosError(res.error ?? 'Invalid number');
    else setPosError('');
  };

  const handleQuickAutoAssign = () => {
    if (!selectedTable) return;
    const next = suggestNextTableNumber();
    setTableNoInput(String(next));
    sim.assignTableNumber(selectedTable.def.id, next);
    setPosError('');
  };

  const addToCart = (menuId: string) => {
    const item = MENU_MAP[menuId];
    if (!item) return;
    if (
      isUpstairsOrder &&
      item.category !== 'Coffee' &&
      item.category !== 'Mocktail' &&
      item.category !== 'Teas & more' &&
      item.station !== 'cafe'
    ) {
      setPosError('Upstairs serves DRINKS ONLY (Coffee, Mocktail & Teas)!');
      return;
    }
    if (!isItemAvailableAt(item, snap.timeMinutes)) {
      setPosError('Pizzas are only available from 6:00 PM to 10:00 PM!');
      return;
    }
    setPosError('');
    setCart((prev) => {
      const idx = prev.findIndex((x) => x.menuId === menuId);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], qty: copy[idx].qty + 1 };
        return copy;
      }
      return [
        ...prev,
        {
          menuId: item.id,
          name: item.name,
          price: item.price,
          cost: item.cost,
          qty: 1,
          station: item.station,
        },
      ];
    });
  };

  const removeFromCart = (menuId: string) => {
    setCart((prev) => prev.filter((x) => x.menuId !== menuId));
  };

  const autoFillWish = () => {
    if (!selectedCust) return;
    setCart(selectedCust.wishList.map((w) => ({ ...w })));
    setPosError('');
  };

  const cartSubtotal = cart.reduce(
    (s, it) => s + (it.price + (it.withAddon ? it.addonPrice ?? 0 : 0)) * it.qty,
    0
  );
  const cartGst = Math.round(cartSubtotal * 0.05);
  const cartTotal = cartSubtotal + cartGst;

  const handlePrintKOT = (printBillToo = false) => {
    if (!selectedCust || !selectedTable) return;
    if (cart.length === 0) {
      setPosError('Add items matching the customer order first!');
      return;
    }
    let tableNum = selectedTable.assignedNumber;
    if (tableNum === null) {
      const parsed = parseInt(tableNoInput, 10);
      if (!isNaN(parsed) && parsed >= 1) {
        const res = sim.assignTableNumber(selectedTable.def.id, parsed);
        if (!res.ok) {
          setPosError(res.error ?? 'Assign table number first!');
          return;
        }
        tableNum = parsed;
      } else {
        setPosError('Please assign a Table Number first (Tables start as + No.)!');
        return;
      }
    }

    const order = sim.submitOrderKOT(selectedCust.id, selectedTable.def.id, cart, tableNum, printBillToo);
    if (!order) return;
    setKotCreatedOrderId(order.id);
    setPosError('');
    onPrintSlip({ kind: printBillToo ? 'bill' : 'kot', order, tableNumber: tableNum });
  };

  const handlePayCurrent = (method: PaymentMethod) => {
    let order = activeOrderForCust;
    if (!order && selectedCust && selectedTable) {
      // Automatically create KOT if user goes straight to pay
      if (cart.length === 0) {
        setPosError('Add items first & print KOT!');
        return;
      }
      let tableNum = selectedTable.assignedNumber;
      if (tableNum === null) {
        const parsed = parseInt(tableNoInput, 10);
        if (!isNaN(parsed) && parsed >= 1) {
          const res = sim.assignTableNumber(selectedTable.def.id, parsed);
          if (!res.ok) {
            setPosError(res.error ?? 'Assign table number first!');
            return;
          }
          tableNum = parsed;
        } else {
          setPosError('Assign a Table Number first!');
          return;
        }
      }
      order = sim.submitOrderKOT(selectedCust.id, selectedTable.def.id, cart, tableNum, true);
      if (!order) return;
      setKotCreatedOrderId(order.id);
    }
    if (!order || !selectedCust) return;
    onStartPayment({
      order,
      method,
      customer: selectedCust,
      isPostPay: false,
      tableNumber: order.assignedTableNumber ?? 0,
      onComplete: () => {
        setCart([]);
        setKotCreatedOrderId(null);
      },
    });
  };

  // Analytics calculations (all days including live today!)
  const allDays: DailyRecord[] = useMemo(() => {
    const map = new Map<number, DailyRecord>();
    snap.history.forEach((d) => map.set(d.dayIndex, d));
    map.set(snap.todayStats.dayIndex, snap.todayStats);
    return Array.from(map.values()).sort((a, b) => a.dayIndex - b.dayIndex);
  }, [snap.history, snap.todayStats]);

  const monthGroups = useMemo(() => {
    const groups: Record<
      number,
      {
        month: number;
        revenue: number;
        gst: number;
        cogs: number;
        tips: number;
        salaries: number;
        upgrades: number;
        orders: number;
        days: number;
        cash: number;
        upi: number;
        card: number;
      }
    > = {};
    allDays.forEach((d) => {
      if (!groups[d.month]) {
        groups[d.month] = {
          month: d.month,
          revenue: 0,
          gst: 0,
          cogs: 0,
          tips: 0,
          salaries: 0,
          upgrades: 0,
          orders: 0,
          days: 0,
          cash: 0,
          upi: 0,
          card: 0,
        };
      }
      const g = groups[d.month];
      g.revenue += d.revenue;
      g.gst += d.gstCollected;
      g.cogs += d.cogs;
      g.tips += d.tips;
      g.salaries += d.salariesPaid;
      g.upgrades += d.upgradesPaid;
      g.orders += d.ordersServed;
      g.days += 1;
      g.cash += d.cashTotal;
      g.upi += d.upiTotal;
      g.card += d.cardTotal;
    });
    return Object.values(groups).sort((a, b) => b.month - a.month);
  }, [allDays]);

  const topItems = useMemo(() => {
    const counts: Record<string, number> = {};
    allDays.forEach((d) => {
      Object.entries(d.itemCounts).forEach(([id, q]) => {
        counts[id] = (counts[id] ?? 0) + q;
      });
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([id, qty]) => ({ name: MENU_MAP[id]?.name ?? id, qty, revenue: (MENU_MAP[id]?.price ?? 0) * qty }));
  }, [allDays]);

  const monthlyPayrollTotal = snap.staff
    .filter((s) => s.hired)
    .reduce((sum, s) => sum + s.def.monthlySalary, 0);

  const daysUntilSalary =
    snap.calendar.dayOfMonth <= 3
      ? 3 - snap.calendar.dayOfMonth
      : 30 - snap.calendar.dayOfMonth + 3;

  const todayProfit =
    snap.todayStats.revenue + snap.todayStats.tips - snap.todayStats.cogs - snap.todayStats.salariesPaid;

  const filteredMenu = MENU_ITEMS.filter((m) => m.category === activeCategory);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="laptop-shell" onClick={(e) => e.stopPropagation()}>
        {/* Sleek Boutique Cafe OS Laptop Header (clean top-right X button — tabs live in Bottom Navbar!) */}
        <div className="laptop-topbar" style={{ flexWrap: 'nowrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
            <div style={{ display: 'flex', gap: 5, marginRight: 2, flexShrink: 0 }}>
              <button
                onClick={onClose}
                aria-label="Close"
                style={{ width: 10, height: 10, borderRadius: 99, background: '#f43f5e', border: 'none', padding: 0, cursor: 'pointer' }}
              />
              <span style={{ width: 10, height: 10, borderRadius: 99, background: '#fbbf24' }} />
              <span style={{ width: 10, height: 10, borderRadius: 99, background: '#10b981' }} />
            </div>
            <div
              style={{
                width: 34,
                height: 34,
                flexShrink: 0,
                borderRadius: 11,
                background: 'linear-gradient(135deg,#f43f5e,#be123c)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 14px rgba(244,63,94,0.4)',
              }}
            >
              <Laptop size={18} color="#fff" />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 800, fontSize: 13.5, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span>
                  {tab === 'orders'
                    ? 'Orders POS'
                    : tab === 'pending'
                    ? 'Bills & KOT'
                    : tab === 'analytics'
                    ? 'Profit & Analytics'
                    : tab === 'staff'
                    ? 'Staff & Payroll'
                    : 'Cafe Upgrades'}
                </span>
                <span
                  style={{
                    fontSize: 9.5,
                    fontWeight: 800,
                    padding: '2px 7px',
                    borderRadius: 99,
                    background: 'rgba(251,191,36,0.18)',
                    color: '#fde68a',
                    border: '1px solid rgba(251,191,36,0.45)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  ★ Lv {snap.level}
                </span>
              </div>
              <div style={{ fontSize: 10.5, color: '#94a3b8', display: 'flex', alignItems: 'center', gap: 8, marginTop: 2 }}>
                <span>Cash: <strong style={{ color: '#34d399', fontFamily: 'var(--font-mono)' }}>{formatINR(snap.money)}</strong></span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  XP:
                  <span style={{ display: 'inline-block', width: 44, height: 5, background: '#334155', borderRadius: 99, overflow: 'hidden' }}>
                    <span style={{ display: 'block', height: '100%', width: `${Math.min(100, Math.round((snap.xp / Math.max(1, snap.xpToNext)) * 100))}%`, background: '#fbbf24' }} />
                  </span>
                </span>
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close Laptop POS"
            style={{
              flexShrink: 0,
              width: 34,
              height: 34,
              borderRadius: 999,
              border: '1.5px solid rgba(255,255,255,0.2)',
              background: 'rgba(244,63,94,0.18)',
              color: '#fff',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={17} />
          </button>
        </div>

        {/* Live Cafe Pulse Strip */}
        <div className="laptop-status-strip">
          <span className="status-chip">
            <span className="dot" style={{ background: '#f43f5e' }} />
            Queue: <strong>{snap.waitingCounterCustomers.length}</strong>
          </span>
          <span className="status-chip">
            <span className="dot" style={{ background: '#fbbf24' }} />
            Bills: <strong>{snap.pendingPayCustomers.length}</strong>
          </span>
          <span className="status-chip">
            <span className="dot" style={{ background: '#38bdf8' }} />
            Dirty: <strong>{snap.dirtyTableCount}</strong>
          </span>
          <span className="status-chip">
            <span className="dot" style={{ background: '#10b981' }} />
            Profit: <strong style={{ color: todayProfit >= 0 ? '#6ee7b7' : '#fca5a5' }}>{formatINR(todayProfit)}</strong>
          </span>
          <span className="status-chip">
            <span className="dot" style={{ background: '#a78bfa' }} />
            Team: <strong>{snap.staff.filter((s) => s.hired).length}/{snap.staff.length}</strong>
          </span>
        </div>

        <div className="laptop-body scrollbar-thin">
          {/* ============ TAB 1: ORDERS & BILLING ============ */}
          {tab === 'orders' && (
            <div className="orders-grid">
              {/* Left: Waiting Customers */}
              <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 8, overflowY: 'auto' }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: '#94a3b8', letterSpacing: '0.06em' }}>
                  CASHIER QUEUE ({snap.waitingCounterCustomers.length})
                </div>
                {snap.waitingCounterCustomers.length === 0 ? (
                  <div style={{ fontSize: 12, color: '#64748b', padding: '18px 4px', textAlign: 'center' }}>
                    No customers ordering right now. Wait for seated guests to read the menu!
                  </div>
                ) : (
                  snap.waitingCounterCustomers.map((c) => {
                    const tb = snap.tables.find((x) => x.def.id === c.tableId);
                    const isSel = selectedCust?.id === c.id;
                    return (
                      <button
                        key={c.id}
                        onClick={() => handleSelectCustomer(c.id)}
                        style={{
                          textAlign: 'left',
                          borderRadius: 12,
                          padding: 10,
                          cursor: 'pointer',
                          border: isSel ? '2px solid #f43f5e' : '1px solid #334155',
                          background: isSel ? 'rgba(244,63,94,0.16)' : '#0f172a',
                          color: '#f8fafc',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: 12.5 }}>
                          <span>{c.isVIP ? '👑 ' : ''}{c.name}</span>
                          <span style={{ color: tb?.assignedNumber ? '#38bdf8' : '#fbbf24' }}>
                            {tb?.assignedNumber ? `#${tb.assignedNumber}` : '+ No.'}
                          </span>
                        </div>
                        <div style={{ fontSize: 10.5, color: '#94a3b8', marginTop: 2 }}>
                          {c.paymentTiming === 'prepay' ? 'Pay Now' : 'Pay After Meal'} · Prefers {c.preferredPayment.toUpperCase()}
                        </div>
                        <div style={{ fontSize: 10, color: '#fda4af', marginTop: 3 }}>
                          Wants {c.wishList.reduce((s, w) => s + w.qty, 0)} item(s)
                        </div>
                      </button>
                    );
                  })
                )}

                {snap.pendingPayCustomers.length > 0 && (
                  <button
                    className="btn-xs btn-sky"
                    style={{ marginTop: 'auto', padding: '9px' }}
                    onClick={() => setTab('pending')}
                  >
                    {snap.pendingPayCustomers.length} Guest(s) Waiting to Pay →
                  </button>
                )}
              </div>

              {/* Center: Table # Assign + Menu Picker */}
              <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 10, overflowY: 'auto' }}>
                {selectedCust && selectedTable ? (
                  <>
                    {/* Assign Table Number Bar */}
                    <div
                      style={{
                        background: '#0f172a',
                        border: `1.5px solid ${selectedTable.assignedNumber ? '#38bdf8' : '#fbbf24'}`,
                        borderRadius: 12,
                        padding: '10px 12px',
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 10.5, fontWeight: 700, color: selectedTable.assignedNumber ? '#7dd3fc' : '#fde68a' }}>
                          {selectedTable.assignedNumber
                            ? `TABLE NUMBER ASSIGNED: #${selectedTable.assignedNumber}`
                            : '⚠ ASSIGN TABLE NUMBER FIRST (+ No.)'}
                        </div>
                        <div style={{ fontSize: 10, color: '#94a3b8' }}>
                          {selectedTable.def.floor === 'main'
                            ? 'Main Floor'
                            : selectedTable.def.isAC
                            ? `Upstairs (${selectedTable.def.defaultLabel} · ❄ AC · 🚭 No Smoking)`
                            : `Upstairs (${selectedTable.def.defaultLabel} · 🚬 Smoking Area)`}{' '}
                          · {selectedCust.name}
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <input
                          type="number"
                          min={1}
                          max={99}
                          placeholder="#"
                          value={tableNoInput}
                          onChange={(e) => setTableNoInput(e.target.value)}
                          style={{
                            width: 56,
                            padding: '6px 8px',
                            borderRadius: 8,
                            border: '1px solid #475569',
                            background: '#1e293b',
                            color: '#fff',
                            fontFamily: 'var(--font-mono)',
                            fontWeight: 800,
                            textAlign: 'center',
                          }}
                        />
                        <button className="btn-xs btn-sky" onClick={handleAssignTable}>
                          Set #
                        </button>
                        <button className="btn-xs btn-amber" onClick={handleQuickAutoAssign}>
                          Auto #{suggestNextTableNumber()}
                        </button>
                      </div>
                    </div>

                    {/* Customer Wish List */}
                    <div
                      style={{
                        background: 'rgba(244,63,94,0.1)',
                        border: '1px solid rgba(244,63,94,0.35)',
                        borderRadius: 12,
                        padding: '8px 10px',
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                      }}
                    >
                      <div style={{ fontSize: 11.5 }}>
                        <strong style={{ color: '#fda4af' }}>{selectedCust.name}'s Order:</strong>{' '}
                        {selectedCust.wishList.map((w) => `${w.qty}× ${w.name}`).join(', ')}
                      </div>
                      <button className="btn-xs btn-rose" onClick={autoFillWish}>
                        <Plus size={12} /> Auto-Fill Order
                      </button>
                    </div>
                  </>
                ) : (
                  <div style={{ fontSize: 12, color: '#94a3b8' }}>
                    Select a waiting customer on the left to take their order & assign their table number.
                  </div>
                )}

                {/* Menu Category Pills */}
                {isUpstairsOrder && (
                  <div
                    style={{
                      fontSize: 10.5,
                      fontWeight: 800,
                      color: '#fde68a',
                      background: 'rgba(180,83,9,0.22)',
                      border: '1px solid rgba(251,191,36,0.45)',
                      borderRadius: 9,
                      padding: '5px 10px',
                      marginBottom: 4,
                      flexShrink: 0,
                    }}
                  >
                    ☕ Upstairs Policy: Drinks Only (Coffee, Mocktail &amp; Teas)
                  </div>
                )}
                <div
                  className="scrollbar-thin"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    overflowX: 'auto',
                    overflowY: 'hidden',
                    flexShrink: 0,
                    minHeight: 40,
                    padding: '4px 2px 6px',
                  }}
                >
                  {visibleCategories.map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setActiveCategory(cat)}
                      className={`btn-xs ${activeCategory === cat ? 'btn-rose' : 'btn-slate'}`}
                      style={{ whiteSpace: 'nowrap', flexShrink: 0, padding: '7px 11px' }}
                    >
                      {cat === 'Pizza' ? (snap.pizzaActive ? '🍕 Pizza OPEN' : '🔒 Pizza 6–10PM') : cat}
                    </button>
                  ))}
                </div>

                {/* Menu Grid */}
                <div
                  className="scrollbar-thin"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
                    gap: 8,
                    overflowY: 'auto',
                    flex: 1,
                    minHeight: 200,
                    alignContent: 'start',
                  }}
                >
                  {filteredMenu.map((m) => {
                    const avail = isItemAvailableAt(m, snap.timeMinutes);
                    const wished = selectedCust?.wishList.some((w) => w.menuId === m.id);
                    return (
                      <button
                        key={m.id}
                        disabled={!avail}
                        onClick={() => addToCart(m.id)}
                        style={{
                          textAlign: 'left',
                          borderRadius: 12,
                          padding: '9px 10px',
                          cursor: avail ? 'pointer' : 'not-allowed',
                          opacity: avail ? 1 : 0.45,
                          border: wished ? '2px solid #fbbf24' : '1px solid #334155',
                          background: wished ? 'rgba(251,191,36,0.12)' : '#0f172a',
                          color: '#f8fafc',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <span
                              style={{
                                width: 10,
                                height: 10,
                                borderRadius: 3,
                                border: `1.5px solid ${
                                  m.diet === 'veg' ? '#22c55e' : m.diet === 'pork' ? '#ec4899' : m.diet === 'beef' ? '#f97316' : '#ef4444'
                                }`,
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <span
                                style={{
                                  width: 4.5,
                                  height: 4.5,
                                  borderRadius: 99,
                                  background:
                                    m.diet === 'veg' ? '#22c55e' : m.diet === 'pork' ? '#ec4899' : m.diet === 'beef' ? '#f97316' : '#ef4444',
                                }}
                              />
                            </span>
                            {wished && (
                              <span style={{ fontSize: 9, fontWeight: 900, color: '#fbbf24' }}>★ WISH</span>
                            )}
                          </span>
                          <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, fontSize: 11.5, color: '#6ee7b7' }}>
                            ₹{m.price}
                          </span>
                        </div>
                        <div style={{ fontSize: 11.5, fontWeight: 700, marginTop: 4 }}>{m.name}</div>
                        <div style={{ fontSize: 9.5, color: '#94a3b8', marginTop: 2 }}>{m.description}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right: Cart, Print KOT, Bill & Payment Actions */}
              <div className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: '#94a3b8', letterSpacing: '0.06em' }}>
                  ORDER TICKET & BILLING
                </div>

                <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6, minHeight: 110 }}>
                  {cart.length === 0 ? (
                    <div style={{ fontSize: 11.5, color: '#64748b', textAlign: 'center', paddingTop: 24 }}>
                      Tap menu items or click “Auto-Fill Order”
                    </div>
                  ) : (
                    cart.map((it) => (
                      <div
                        key={it.menuId}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          background: '#0f172a',
                          padding: '7px 9px',
                          borderRadius: 9,
                          fontSize: 11.5,
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 700 }}>
                            {it.qty}× {it.name}
                          </div>
                          <div style={{ fontSize: 10, color: '#94a3b8' }}>{formatINR(it.price * it.qty)}</div>
                        </div>
                        <button className="btn-xs btn-slate" onClick={() => removeFromCart(it.menuId)}>
                          <Trash2 size={12} />
                        </button>
                      </div>
                    ))
                  )}
                </div>

                <div style={{ borderTop: '1px solid #334155', paddingTop: 8, fontSize: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#94a3b8' }}>
                    <span>Subtotal</span>
                    <span>{formatINR(cartSubtotal)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#94a3b8', fontSize: 11 }}>
                    <span>GST (5%)</span>
                    <span>{formatINR(cartGst)}</span>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontWeight: 900,
                      fontSize: 16,
                      color: '#6ee7b7',
                      marginTop: 4,
                    }}
                  >
                    <span>Total</span>
                    <span>{formatINR(cartTotal)}</span>
                  </div>
                </div>

                {posError && (
                  <div style={{ fontSize: 11, color: '#fca5a5', fontWeight: 700, textAlign: 'center' }}>{posError}</div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                  <button
                    className="btn-xs btn-amber"
                    style={{ padding: '9px' }}
                    disabled={!selectedCust}
                    onClick={() => handlePrintKOT(false)}
                  >
                    <Printer size={13} /> Print KOT
                  </button>
                  <button
                    className="btn-xs btn-slate"
                    style={{ padding: '9px' }}
                    disabled={!selectedCust}
                    onClick={() => {
                      if (activeOrderForCust) {
                        sim.markBillPrinted(activeOrderForCust.id);
                        onPrintSlip({
                          kind: 'bill',
                          order: activeOrderForCust,
                          tableNumber: activeOrderForCust.assignedTableNumber ?? 0,
                        });
                      } else {
                        handlePrintKOT(true);
                      }
                    }}
                  >
                    <Receipt size={13} /> Print Bill
                  </button>
                </div>

                {selectedCust?.paymentTiming === 'postpay' && activeOrderForCust ? (
                  <div
                    style={{
                      background: 'rgba(56,189,248,0.14)',
                      border: '1px solid #38bdf8',
                      borderRadius: 10,
                      padding: 8,
                      fontSize: 11,
                      textAlign: 'center',
                      color: '#7dd3fc',
                      fontWeight: 700,
                    }}
                  >
                    <Check size={13} style={{ verticalAlign: -2 }} /> KOT Sent! Customer will pay after eating.
                  </div>
                ) : (
                  <>
                    <div style={{ fontSize: 10, fontWeight: 800, color: '#94a3b8', textAlign: 'center', marginTop: 2 }}>
                      COLLECT PAYMENT NOW
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}>
                      <button
                        className="btn-xs btn-emerald"
                        style={{ padding: '10px 4px' }}
                        disabled={!selectedCust}
                        onClick={() => handlePayCurrent('cash')}
                      >
                        <Banknote size={13} /> Cash
                      </button>
                      <button
                        className="btn-xs btn-sky"
                        style={{ padding: '10px 4px' }}
                        disabled={!selectedCust}
                        onClick={() => handlePayCurrent('upi')}
                      >
                        <QrCode size={13} /> UPI
                      </button>
                      <button
                        className="btn-xs btn-rose"
                        style={{ padding: '10px 4px' }}
                        disabled={!selectedCust}
                        onClick={() => handlePayCurrent('card')}
                      >
                        <CreditCard size={13} /> Card
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* ============ TAB 2: PENDING POST-PAY BILLS & KOT TRACKER ============ */}
          {tab === 'pending' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 12 }}>
              <div className="panel-card">
                <div style={{ fontSize: 12, fontWeight: 800, color: '#38bdf8', marginBottom: 10 }}>
                  CUSTOMERS WAITING TO PAY AFTER MEAL ({snap.pendingPayCustomers.length})
                </div>
                {snap.pendingPayCustomers.length === 0 ? (
                  <div style={{ fontSize: 12, color: '#64748b' }}>No pending post-pay bills right now.</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {snap.pendingPayCustomers.map((c) => {
                      const ord = snap.orders.find((o) => o.id === c.orderId);
                      if (!ord) return null;
                      return (
                        <div key={c.id} style={{ background: '#0f172a', borderRadius: 12, padding: 12, border: '1px solid #38bdf8' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}>
                            <span>{c.name} · Table #{ord.assignedTableNumber}</span>
                            <span style={{ color: '#6ee7b7', fontFamily: 'var(--font-mono)' }}>{formatINR(ord.total)}</span>
                          </div>
                          <div style={{ fontSize: 11, color: '#94a3b8', margin: '4px 0 8px' }}>
                            {ord.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}
                          </div>
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}>
                            {(['cash', 'upi', 'card'] as PaymentMethod[]).map((m) => (
                              <button
                                key={m}
                                className={`btn-xs ${m === 'cash' ? 'btn-emerald' : m === 'upi' ? 'btn-sky' : 'btn-rose'}`}
                                style={{ padding: '8px' }}
                                onClick={() =>
                                  onStartPayment({
                                    order: ord,
                                    method: m,
                                    customer: c,
                                    isPostPay: true,
                                    tableNumber: ord.assignedTableNumber ?? 0,
                                  })
                                }
                              >
                                {m.toUpperCase()}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="panel-card">
                <div style={{ fontSize: 12, fontWeight: 800, color: '#fbbf24', marginBottom: 10 }}>
                  LIVE KITCHEN KOT STATUS ({snap.activeOrderCount})
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 420, overflowY: 'auto' }}>
                  {snap.orders.filter((o) => o.status !== 'completed').length === 0 ? (
                    <div style={{ fontSize: 12, color: '#64748b' }}>Kitchen is clear!</div>
                  ) : (
                    snap.orders
                      .filter((o) => o.status !== 'completed')
                      .slice()
                      .reverse()
                      .map((ord) => (
                        <div key={ord.id} style={{ background: '#0f172a', borderRadius: 10, padding: 10, border: '1px solid #334155' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 800 }}>
                            <span>Table #{ord.assignedTableNumber} · {ord.customerName}</span>
                            <span style={{ color: ord.status === 'ready' ? '#fbbf24' : ord.status === 'served' ? '#34d399' : '#fb7185' }}>
                              {ord.status.toUpperCase()}
                            </span>
                          </div>
                          <div style={{ fontSize: 10.5, color: '#94a3b8', marginTop: 2 }}>
                            {ord.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}
                          </div>
                          {ord.status === 'cooking' && (
                            <div style={{ height: 6, background: '#1e293b', borderRadius: 99, marginTop: 6, overflow: 'hidden' }}>
                              <div style={{ height: '100%', width: `${Math.round(ord.cookProgress * 100)}%`, background: '#f43f5e' }} />
                            </div>
                          )}
                        </div>
                      ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ============ TAB 3: PROFIT & ANALYTICS ============ */}
          {tab === 'analytics' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {/* Live Daily Revenue Target Bar (₹40k Mon–Fri / ₹80k–₹1L Sat/Sun/Festivals!) */}
              {(() => {
                const isPeak = snap.calendar.isWeekend || Boolean(snap.calendar.festivalName);
                const target = snap.calendar.festivalName ? 100000 : snap.calendar.isWeekend ? 85000 : 40000;
                const pct = Math.min(100, Math.round((snap.todayStats.revenue / target) * 100));
                return (
                  <div className="panel-card" style={{ borderColor: isPeak ? '#f59e0b' : '#38bdf8', background: 'linear-gradient(90deg, rgba(15,23,42,0.95), rgba(30,41,59,0.95))' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11.5, marginBottom: 6 }}>
                      <span style={{ fontWeight: 800, color: isPeak ? '#fde68a' : '#7dd3fc' }}>
                        {isPeak ? '🔥 RUSH DAY TARGET' : '📈 WEEKDAY TARGET'} ({snap.calendar.dayOfWeek}{snap.calendar.festivalName ? ` · ${snap.calendar.festivalName}` : ''})
                      </span>
                      <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 800 }}>
                        {formatINR(snap.todayStats.revenue)} / {formatINR(target)} ({pct}%)
                      </span>
                    </div>
                    <div style={{ height: 9, borderRadius: 99, background: '#0f172a', overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${pct}%`, borderRadius: 99, background: isPeak ? 'linear-gradient(90deg,#f59e0b,#f43f5e)' : 'linear-gradient(90deg,#0284c7,#10b981)', transition: 'width 0.3s ease' }} />
                    </div>
                    <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 5 }}>
                      Mon–Fri Average: <strong style={{ color: '#e2e8f0' }}>₹40,000</strong> · Sat, Sun & Festivals: <strong style={{ color: '#fde68a' }}>₹80,000 – ₹1,00,000</strong>
                    </div>
                  </div>
                );
              })()}

              <div className="analytics-kpis">
                <div className="panel-card">
                  <div style={{ fontSize: 10, color: '#94a3b8' }}>TODAY REVENUE</div>
                  <div style={{ fontSize: 20, fontWeight: 900, color: '#38bdf8', fontFamily: 'var(--font-mono)' }}>
                    {formatINR(snap.todayStats.revenue)}
                  </div>
                </div>
                <div className="panel-card">
                  <div style={{ fontSize: 10, color: '#94a3b8' }}>TODAY NET PROFIT</div>
                  <div
                    style={{
                      fontSize: 20,
                      fontWeight: 900,
                      color: todayProfit >= 0 ? '#34d399' : '#f87171',
                      fontFamily: 'var(--font-mono)',
                    }}
                  >
                    {formatINR(todayProfit)}
                  </div>
                </div>
                <div className="panel-card">
                  <div style={{ fontSize: 10, color: '#94a3b8' }}>TODAY INGREDIENTS (COGS)</div>
                  <div style={{ fontSize: 20, fontWeight: 900, color: '#fca5a5', fontFamily: 'var(--font-mono)' }}>
                    {formatINR(snap.todayStats.cogs)}
                  </div>
                </div>
                <div className="panel-card">
                  <div style={{ fontSize: 10, color: '#94a3b8' }}>TIPS + GST</div>
                  <div style={{ fontSize: 20, fontWeight: 900, color: '#fbbf24', fontFamily: 'var(--font-mono)' }}>
                    {formatINR(snap.todayStats.tips)}
                  </div>
                  <div style={{ fontSize: 10, color: '#94a3b8' }}>GST: {formatINR(snap.todayStats.gstCollected)}</div>
                </div>
              </div>

              {/* Day-by-Day Bar Chart */}
              <div className="panel-card">
                <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 10 }}>
                  DAY-BY-DAY REVENUE & PROFIT (GROWTH CHART)
                </div>
                {(() => {
                  const recent = allDays.slice(-14);
                  const maxVal = Math.max(
                    1000,
                    ...recent.map((d) => Math.max(d.revenue, Math.abs(d.revenue + d.tips - d.cogs - d.salariesPaid)))
                  );
                  return (
                    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: 155, paddingTop: 12, overflowX: 'auto' }}>
                      {recent.map((d) => {
                        const prof = d.revenue + d.tips - d.cogs - d.salariesPaid;
                        const revH = Math.max(6, (d.revenue / maxVal) * 115);
                        const profH = Math.max(6, (Math.max(0, prof) / maxVal) * 115);
                        return (
                          <div key={d.dayIndex} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: 38 }}>
                            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height: 118 }}>
                              <div
                                title={`Rev: ${formatINR(d.revenue)}`}
                                style={{ width: 12, height: revH, background: '#38bdf8', borderRadius: '4px 4px 0 0' }}
                              />
                              <div
                                title={`Profit: ${formatINR(prof)}`}
                                style={{
                                  width: 12,
                                  height: profH,
                                  background: prof >= 0 ? '#10b981' : '#ef4444',
                                  borderRadius: '4px 4px 0 0',
                                }}
                              />
                            </div>
                            <div style={{ fontSize: 9.5, color: '#cbd5e1', fontWeight: 700, marginTop: 4 }}>
                              D{d.dayOfMonth}
                            </div>
                            <div style={{ fontSize: 8.5, color: d.festivalName ? '#fbbf24' : '#64748b' }}>
                              {d.dayOfWeek.slice(0, 2)}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
                <div style={{ display: 'flex', gap: 14, fontSize: 10.5, color: '#94a3b8', marginTop: 8 }}>
                  <span><span style={{ color: '#38bdf8' }}>■</span> Revenue</span>
                  <span><span style={{ color: '#10b981' }}>■</span> Net Profit</span>
                </div>
              </div>

              {/* Monthly Income Full Analysis */}
              <div className="panel-card" style={{ overflowX: 'auto' }}>
                <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 10 }}>
                  MONTHLY INCOME & FULL PROFIT ANALYSIS
                </div>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11.5, minWidth: 540 }}>
                  <thead>
                    <tr style={{ color: '#94a3b8', textAlign: 'left', borderBottom: '1px solid #334155' }}>
                      <th style={{ padding: '6px 8px' }}>Month</th>
                      <th style={{ padding: '6px 8px' }}>Revenue</th>
                      <th style={{ padding: '6px 8px' }}>COGS</th>
                      <th style={{ padding: '6px 8px' }}>Salaries (3rd)</th>
                      <th style={{ padding: '6px 8px' }}>Upgrades</th>
                      <th style={{ padding: '6px 8px' }}>Net Profit</th>
                      <th style={{ padding: '6px 8px' }}>Margin</th>
                    </tr>
                  </thead>
                  <tbody>
                    {monthGroups.map((m) => {
                      const net = m.revenue + m.tips - m.cogs - m.salaries - m.upgrades;
                      const margin = m.revenue > 0 ? Math.round((net / m.revenue) * 100) : 0;
                      return (
                        <tr key={m.month} style={{ borderBottom: '1px solid #1e293b' }}>
                          <td style={{ padding: '8px', fontWeight: 800 }}>Month {m.month} ({m.days}d)</td>
                          <td style={{ padding: '8px', color: '#38bdf8', fontFamily: 'var(--font-mono)' }}>{formatINR(m.revenue)}</td>
                          <td style={{ padding: '8px', color: '#fca5a5', fontFamily: 'var(--font-mono)' }}>-{formatINR(m.cogs)}</td>
                          <td style={{ padding: '8px', color: '#fca5a5', fontFamily: 'var(--font-mono)' }}>-{formatINR(m.salaries)}</td>
                          <td style={{ padding: '8px', color: '#fde68a', fontFamily: 'var(--font-mono)' }}>-{formatINR(m.upgrades)}</td>
                          <td style={{ padding: '8px', color: net >= 0 ? '#34d399' : '#f87171', fontWeight: 800, fontFamily: 'var(--font-mono)' }}>
                            {formatINR(net)}
                          </td>
                          <td style={{ padding: '8px' }}>{margin}%</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Payment Split & Top Selling Items */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
                <div className="panel-card">
                  <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 8 }}>TODAY PAYMENT MODES</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>💵 Cash</span>
                      <strong>{formatINR(snap.todayStats.cashTotal)}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>📱 UPI (PineLabs QR)</span>
                      <strong>{formatINR(snap.todayStats.upiTotal)}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>💳 Card (PineLabs PIN)</span>
                      <strong>{formatINR(snap.todayStats.cardTotal)}</strong>
                    </div>
                  </div>
                </div>
                <div className="panel-card">
                  <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 8 }}>TOP SELLING MENU ITEMS</div>
                  {topItems.length === 0 ? (
                    <div style={{ fontSize: 11.5, color: '#64748b' }}>Serve orders to see best-sellers!</div>
                  ) : (
                    topItems.map((it, i) => (
                      <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, marginBottom: 4 }}>
                        <span>{i + 1}. {it.name} ({it.qty})</span>
                        <strong style={{ color: '#6ee7b7' }}>{formatINR(it.revenue)}</strong>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ============ TAB 4: STAFF & PAYROLL ============ */}
          {tab === 'staff' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div
                className="panel-card"
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                  borderColor: '#fbbf24',
                }}
              >
                <div>
                  <div style={{ fontWeight: 800, fontSize: 14 }}>Monthly Payroll (Paid on 3rd of Every Month)</div>
                  <div style={{ fontSize: 11.5, color: '#94a3b8' }}>
                    Next Salary Day in <strong style={{ color: '#fde68a' }}>{daysUntilSalary} day(s)</strong> · Active Team:{' '}
                    {snap.staff.filter((s) => s.hired).length} workers + Owner Nikitha
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 10, color: '#94a3b8' }}>MONTHLY SALARY TOTAL</div>
                  <div style={{ fontSize: 20, fontWeight: 900, color: '#fbbf24', fontFamily: 'var(--font-mono)' }}>
                    {formatINR(monthlyPayrollTotal)}
                  </div>
                </div>
              </div>

              <div className="staff-grid">
                {snap.staff.map((s) => (
                  <div
                    key={s.def.id}
                    className="panel-card"
                    style={{
                      borderColor: s.hired ? '#10b981' : '#334155',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div
                          style={{
                            width: 32,
                            height: 32,
                            borderRadius: 99,
                            background: s.def.color,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 900,
                            fontSize: 13,
                          }}
                        >
                          {s.def.name[0]}
                        </div>
                        <div>
                          <div style={{ fontWeight: 800, fontSize: 13.5 }}>{s.def.name}</div>
                          <div style={{ fontSize: 10.5, color: '#94a3b8' }}>{s.def.roleTitle}</div>
                        </div>
                      </div>
                      {s.hired && (
                        <span className="btn-xs btn-emerald" style={{ cursor: 'default' }}>
                          ✓ ACTIVE
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 11, color: '#cbd5e1' }}>{s.def.specialty}</div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#94a3b8', marginTop: 2 }}>
                      <span>Salary: <strong style={{ color: '#fde68a' }}>{formatINR(s.def.monthlySalary)}/mo</strong></span>
                      <span>Status: {s.hired ? s.busyState : 'Available'}</span>
                    </div>
                    {!s.hired ? (
                      <button
                        className="btn-xs btn-rose"
                        style={{ marginTop: 4, padding: '9px' }}
                        onClick={() => {
                          const res = sim.hireStaff(s.def.id);
                          if (!res.ok) sim.showToast(res.error ?? 'Not enough cash', 'amber');
                        }}
                      >
                        Hire {s.def.name} · {formatINR(s.def.hireCost)}
                      </button>
                    ) : (
                      (() => {
                        const maxed = s.level >= MAX_STAFF_LEVEL;
                        const upCost = getStaffUpgradeCost(s.def, s.level);
                        return (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 4 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, fontWeight: 800 }}>
                              <span style={{ color: '#fbbf24' }}>★ Staff Level {s.level}/{MAX_STAFF_LEVEL}</span>
                              <span style={{ color: '#6ee7b7' }}>+{Math.round((s.level - 1) * 14)}% Boost</span>
                            </div>
                            <div style={{ height: 5, background: '#0f172a', borderRadius: 99, overflow: 'hidden' }}>
                              <div
                                style={{
                                  height: '100%',
                                  width: `${(s.level / MAX_STAFF_LEVEL) * 100}%`,
                                  background: 'linear-gradient(90deg, #f59e0b, #10b981)',
                                }}
                              />
                            </div>
                            {maxed ? (
                              <div className="btn-xs btn-emerald" style={{ padding: '7px', cursor: 'default' }}>
                                ★ MAX LEVEL {MAX_STAFF_LEVEL}
                              </div>
                            ) : (
                              <button
                                className="btn-xs btn-amber"
                                style={{ padding: '8px' }}
                                onClick={() => {
                                  const res = sim.upgradeStaff(s.def.id);
                                  if (!res.ok) sim.showToast(res.error ?? 'Need more cash', 'amber');
                                }}
                              >
                                Upgrade {s.def.name} → Lv {s.level + 1} · {formatINR(upCost)}
                              </button>
                            )}
                          </div>
                        );
                      })()
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ============ TAB 5: OWNER, COOKING, POPULARITY & CAFE UPGRADES ============ */}
          {tab === 'upgrades' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div
                className="panel-card"
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                  borderColor: '#ec4899',
                  background: 'linear-gradient(135deg, rgba(236,72,153,0.16), rgba(15,23,42,0.95))',
                }}
              >
                <div>
                  <div style={{ fontWeight: 800, fontSize: 13.5, color: '#f9a8d4' }}>
                    📣 Live Popularity &amp; Crowd Growth
                  </div>
                  <div style={{ fontSize: 11, color: '#cbd5e1' }}>
                    Boost arrivals with Instagram Reels, Google Ads, Hoardings &amp; Vloggers · Upgrade each worker in <strong>Staff</strong> tab!
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 12, fontSize: 11.5 }}>
                  <div>
                    <div style={{ fontSize: 9.5, color: '#94a3b8' }}>ARRIVAL RATE</div>
                    <strong style={{ color: '#f472b6', fontSize: 15 }}>
                      {sim.getPopularityMultiplier().toFixed(2)}×
                    </strong>
                  </div>
                  <div>
                    <div style={{ fontSize: 9.5, color: '#94a3b8' }}>COOK SPEED</div>
                    <strong style={{ color: '#fbbf24', fontSize: 15 }}>
                      {sim.getKitchenSpeedMultiplier().toFixed(2)}×
                    </strong>
                  </div>
                  <div>
                    <div style={{ fontSize: 9.5, color: '#94a3b8' }}>RATING</div>
                    <strong style={{ color: '#6ee7b7', fontSize: 15 }}>
                      ★ {snap.reputation.toFixed(2)}
                    </strong>
                  </div>
                </div>
              </div>

              {(
                [
                  { id: 'popularity', title: '📣 POPULARITY, ADS & INSTAGRAM', color: '#f472b6', bar: '#ec4899', btn: 'btn-rose' },
                  { id: 'cooking', title: '🔥 COOKING & BAR EQUIPMENT UPGRADES', color: '#fbbf24', bar: '#f59e0b', btn: 'btn-amber' },
                  { id: 'owner', title: '★ OWNER NIKITHA UPGRADES', color: '#fda4af', bar: '#f43f5e', btn: 'btn-rose' },
                  { id: 'cafe', title: '🌿 CAFE EXPANSION & AMBIENCE', color: '#7dd3fc', bar: '#38bdf8', btn: 'btn-sky' },
                ] as const
              ).map((sec) => (
                <div key={sec.id}>
                  <div style={{ fontSize: 12, fontWeight: 800, color: sec.color, marginBottom: 8 }}>
                    {sec.title}
                  </div>
                  <div className="staff-grid">
                    {OWNER_UPGRADES.filter((u) => u.category === sec.id).map((u) => {
                      const lvl = snap.ownerUpgrades[u.id] ?? 0;
                      const maxed = lvl >= u.maxLevel;
                      const cost = getUpgradeCost(u, lvl);
                      return (
                        <div key={u.id} className="panel-card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div style={{ fontWeight: 800, fontSize: 13 }}>{u.name}</div>
                            <span style={{ fontSize: 11, fontWeight: 800, color: '#fbbf24' }}>
                              Lv {lvl}/{u.maxLevel}
                            </span>
                          </div>
                          <div style={{ fontSize: 11, color: '#cbd5e1' }}>{u.description}</div>
                          <div style={{ height: 6, background: '#0f172a', borderRadius: 99, overflow: 'hidden', margin: '4px 0' }}>
                            <div
                              style={{
                                height: '100%',
                                width: `${(lvl / u.maxLevel) * 100}%`,
                                background: sec.bar,
                              }}
                            />
                          </div>
                          {maxed ? (
                            <div className="btn-xs btn-emerald" style={{ padding: '8px', cursor: 'default' }}>
                              ✓ MAXED OUT
                            </div>
                          ) : (
                            <button
                              className={`btn-xs ${sec.btn}`}
                              style={{ padding: '9px' }}
                              onClick={() => {
                                const res = sim.buyUpgrade(u.id);
                                if (!res.ok) sim.showToast(res.error ?? 'Need more cash', 'amber');
                              }}
                            >
                              Upgrade · {formatINR(cost)}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
