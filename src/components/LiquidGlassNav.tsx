import React, { useRef, useState } from 'react';
import { BarChart3, Laptop, LucideIcon, Receipt, Sparkles, Users } from 'lucide-react';
import { sound } from '../game/sound';
import { LaptopTab } from '../game/types';

interface NavItem {
  id: LaptopTab;
  label: string;
  color: string;
  badge?: number;
  badgeTone?: 'rose' | 'sky';
  icon: LucideIcon;
}

interface Props {
  activeTab: LaptopTab | null;
  orderCount: number;
  billCount: number;
  upgradeBadgeCount?: number;
  onSelect: (tab: LaptopTab) => void;
}

export const LiquidGlassNav: React.FC<Props> = ({
  activeTab,
  orderCount,
  billCount,
  upgradeBadgeCount = 0,
  onSelect,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const pointerIdRef = useRef<number | null>(null);
  const lastXRef = useRef<number>(0);

  const items: NavItem[] = [
    { id: 'orders', label: 'POS', color: '#38bdf8', badge: orderCount, badgeTone: 'rose', icon: Laptop },
    { id: 'pending', label: 'Bills', color: '#a78bfa', badge: billCount, badgeTone: 'sky', icon: Receipt },
    { id: 'analytics', label: 'Profit', color: '#34d399', icon: BarChart3 },
    { id: 'staff', label: 'Staff', color: '#fbbf24', icon: Users },
    { id: 'upgrades', label: 'Upgrade', color: '#fb7185', badge: upgradeBadgeCount, badgeTone: 'rose', icon: Sparkles },
  ];

  const activeIdx = Math.max(
    0,
    activeTab ? items.findIndex((it) => it.id === activeTab) : 0
  );

  const [dragging, setDragging] = useState(false);
  const [dragCenterPct, setDragCenterPct] = useState<number>(activeIdx * 20 + 10);
  const [hoveredIdx, setHoveredIdx] = useState<number>(activeIdx);
  const [stretch, setStretch] = useState<number>(0);

  const updateFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const rawPct = ((clientX - rect.left) / rect.width) * 100;
    const clampedPct = Math.max(10, Math.min(90, rawPct));
    const idx = Math.max(0, Math.min(items.length - 1, Math.floor((clampedPct / 100) * items.length)));
    const vel = clientX - lastXRef.current;
    lastXRef.current = clientX;
    setStretch(Math.max(-1, Math.min(1, vel / 18)));
    setDragCenterPct(clampedPct);
    if (idx !== hoveredIdx) {
      setHoveredIdx(idx);
      sound.beep();
    }
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    pointerIdRef.current = e.pointerId;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    lastXRef.current = e.clientX;
    setDragging(true);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (pointerIdRef.current !== e.pointerId) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerEnd = (e: React.PointerEvent) => {
    if (pointerIdRef.current !== e.pointerId) return;
    pointerIdRef.current = null;
    const chosen = items[hoveredIdx] ?? items[activeIdx];
    setDragging(false);
    setStretch(0);
    sound.click();
    onSelect(chosen.id);
  };

  const lensCenterPct = dragging ? dragCenterPct : activeIdx * 20 + 10;
  const shownIdx = dragging ? hoveredIdx : activeIdx;
  const scaleX = dragging ? 1.18 + Math.abs(stretch) * 0.18 : activeTab ? 1 : 0.92;
  const scaleY = dragging ? 1.24 - Math.abs(stretch) * 0.08 : activeTab ? 1 : 0.92;

  return (
    <nav className="liquid-nav-shell" aria-label="Liquid Glass Navigation">
      <div
        ref={trackRef}
        className={`liquid-nav-track ${dragging ? 'is-dragging' : ''}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
      >
        {/* Sliding & Zooming Liquid Glass Droplet Lens */}
        <div
          className={`liquid-droplet ${dragging ? 'zoomed' : ''}`}
          style={{
            left: `${lensCenterPct}%`,
            transform: `translate(-50%, -50%) scale(${scaleX}, ${scaleY})`,
            opacity: dragging || activeTab ? 1 : 0.7,
          }}
        >
          <div className="liquid-droplet-sheen" />
        </div>

        {/* Navigation Tabs */}
        {items.map((item, idx) => {
          const Icon = item.icon;
          const isHot = idx === shownIdx;
          const isAct = activeTab === item.id;
          return (
            <div
              key={item.id}
              className={`liquid-tab ${isHot && dragging ? 'magnifying' : ''} ${isAct ? 'active' : ''}`}
            >
              <span className="nav-icon-wrap">
                <Icon
                  size={isHot && dragging ? 22 : 19}
                  color={isHot || isAct ? item.color : '#f1f5f9'}
                />
                {item.badge !== undefined && item.badge > 0 && (
                  <span className={`nav-badge ${item.badgeTone === 'sky' ? 'sky' : ''}`}>
                    {item.badge}
                  </span>
                )}
              </span>
              <span className="liquid-tab-label">{item.label}</span>
            </div>
          );
        })}
      </div>
    </nav>
  );
};
