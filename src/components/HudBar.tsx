import React, { useState } from 'react';
import {
  Camera,
  ChefHat,
  Clock,
  FastForward,
  Flame,
  Menu,
  Moon,
  Pause,
  Play,
  Receipt,
  Settings,
  Sparkles,
  Star,
  Sun,
  Trash2,
  Utensils,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from 'lucide-react';
import { formatClock, formatINR } from '../game/calendarData';
import { GameSnapshot } from '../game/types';

interface Props {
  snap: GameSnapshot;
  cameraMode: 'follow' | 'overview';
  onSwitchFloor: (floor: 'main' | 'upstairs') => void;
  onTogglePause: () => void;
  onToggleSpeed: () => void;
  onToggleSound: () => void;
  onCycleLighting: () => void;
  onToggleCamera: () => void;
  onOpenSettings: () => void;
  onEndDay: () => void;
}

export const HudBar: React.FC<Props> = ({
  snap,
  cameraMode,
  onSwitchFloor,
  onTogglePause,
  onToggleSpeed,
  onToggleSound,
  onCycleLighting,
  onToggleCamera,
  onOpenSettings,
  onEndDay,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const { calendar, mission } = snap;
  const pct = mission.total > 0 ? Math.min(100, Math.round((mission.done / mission.total) * 100)) : 0;

  const MissionIcon =
    mission.icon === 'order' || mission.icon === 'bill'
      ? Receipt
      : mission.icon === 'serve'
      ? Utensils
      : mission.icon === 'cook'
      ? ChefHat
      : mission.icon === 'trash'
      ? Trash2
      : Sparkles;

  const lightLabel =
    snap.lightingMode === 'night'
      ? 'Night Lamps'
      : snap.lightingMode === 'day'
      ? 'Daylight'
      : 'Auto';

  return (
    <div className="hud-stack">
      {/* Row 1: Single-line guaranteed non-wrapping stat bar */}
      <div className="hud-row-1">
        <div className="hud-pill star-pill compact" title={snap.levelTitle}>
          <Star size={13} color="#d97706" fill="#fbbf24" />
          <span>Lv {snap.level}</span>
          <div
            style={{
              width: 34,
              height: 6,
              borderRadius: 99,
              background: 'rgba(120,53,15,0.2)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                height: '100%',
                width: `${Math.min(100, Math.round((snap.xp / Math.max(1, snap.xpToNext)) * 100))}%`,
                background: 'linear-gradient(90deg,#f59e0b,#e11d48)',
              }}
            />
          </div>
        </div>
        <div className="hud-pill money compact">
          <Wallet size={13} />
          <span>{formatINR(snap.money)}</span>
        </div>
        <div className="hud-pill time-pill compact">
          <Clock size={12} color="#0284c7" />
          <span>
            D{calendar.dayOfMonth} · {formatClock(snap.timeMinutes).replace(' ', '')}
          </span>
        </div>
        <button
          className="hud-icon-btn menu-btn"
          onClick={() => setMenuOpen((v) => !v)}
          aria-label="Open Options Menu"
        >
          {menuOpen ? <X size={16} /> : <Menu size={16} />}
        </button>
      </div>

      {/* Row 2: Clean Floor + Quick View Strip */}
      <div className="hud-row-3">
        <div className="hud-row-3-left">
          <button
            className={`mini-chip ${snap.currentFloor === 'main' ? 'active' : ''}`}
            onClick={() => onSwitchFloor('main')}
          >
            Main (14)
          </button>
          <button
            className={`mini-chip ${snap.currentFloor === 'upstairs' ? 'active' : ''}`}
            onClick={() => onSwitchFloor('upstairs')}
          >
            {snap.upstairsUnlocked ? 'Upstairs' : '🔒 Upstairs'}
          </button>
          {snap.ownerInsideZone !== 'none' && (
            <span
              className="mini-chip"
              style={{
                background: snap.ownerInsideZone === 'kitchen' ? '#e11d48' : '#0284c7',
                color: '#fff',
                borderColor: 'rgba(255,255,255,0.65)',
                pointerEvents: 'none',
              }}
            >
              {snap.ownerInsideZone === 'kitchen' ? 'In Kitchen' : 'In Cashier'}
            </span>
          )}
        </div>

        <div className="hud-row-3-right">
          <button
            className={`mini-chip ${snap.isNightMode ? 'night-on' : ''}`}
            onClick={onCycleLighting}
            title="Toggle Day / Auto / Night Lamps"
          >
            {snap.isNightMode ? <Moon size={12} /> : <Sun size={12} />}
            <span>{lightLabel}</span>
          </button>
          <button
            className={`mini-chip ${cameraMode === 'follow' ? 'cam-on' : ''}`}
            onClick={onToggleCamera}
            title="Toggle Follow / Overview 3D Camera"
          >
            <Camera size={12} />
            <span>{cameraMode === 'follow' ? 'Follow' : 'Overview'}</span>
          </button>
        </div>
      </div>

      {/* Row 3: Centered Mission Card moved cleanly below the Floor/View strip! */}
      <div className="mission-card">
        <div className="mission-icon-badge">
          <MissionIcon size={17} color="#fff" />
        </div>
        <div className="mission-body">
          <div className="mission-title">{mission.title}</div>
          <div className="mission-track">
            <div className="mission-fill" style={{ width: `${Math.max(12, pct)}%` }} />
            <span className="mission-count">
              {mission.icon === 'cook' ? `${mission.done}%` : `${mission.total} active`}
            </span>
          </div>
        </div>
      </div>

      {/* Compact Event Badges (Festival / Weekend / Pizza 6-10 PM) */}
      {(calendar.festivalName || calendar.isWeekend || snap.pizzaActive) && (
        <div className="hud-badges-row">
          {(calendar.festivalName || calendar.isWeekend) && (
            <span className="hud-event-pill rush">
              <Flame size={11} /> {calendar.festivalName ?? `${calendar.dayOfWeek} Rush`}
            </span>
          )}
          {snap.pizzaActive && (
            <span className="hud-event-pill pizza">🍕 Pizza 6–10PM</span>
          )}
        </div>
      )}

      {/* Clean Slide-Down Mobile Options Menu Drawer */}
      {menuOpen && (
        <div className="options-drawer">
          <div className="options-header">
            <span>Cafe Options · M{calendar.month} D{calendar.dayOfMonth} ({calendar.dayOfWeek})</span>
            <button className="btn-xs btn-slate" onClick={() => setMenuOpen(false)}>
              <X size={13} />
            </button>
          </div>
          <div className="options-grid">
            <button className="opt-tile" onClick={onToggleSpeed}>
              <FastForward size={16} color={snap.speedMultiplier === 2 ? '#f59e0b' : '#475569'} />
              <strong>Speed {snap.speedMultiplier}x</strong>
              <small>Tap to switch</small>
            </button>
            <button className="opt-tile" onClick={onTogglePause}>
              {snap.paused ? <Play size={16} color="#10b981" /> : <Pause size={16} color="#e11d48" />}
              <strong>{snap.paused ? 'Resume' : 'Pause'}</strong>
              <small>Freeze time</small>
            </button>
            <button className="opt-tile" onClick={onToggleSound}>
              {snap.soundEnabled ? <Volume2 size={16} color="#0284c7" /> : <VolumeX size={16} color="#64748b" />}
              <strong>{snap.soundEnabled ? 'SFX On' : 'SFX Off'}</strong>
              <small>Audio effects</small>
            </button>
            <button className="opt-tile" onClick={onCycleLighting}>
              {snap.isNightMode ? <Moon size={16} color="#6366f1" /> : <Sun size={16} color="#f59e0b" />}
              <strong>{lightLabel}</strong>
              <small>Lamp lighting</small>
            </button>
            <button className="opt-tile" onClick={onToggleCamera}>
              <Camera size={16} color="#0ea5e9" />
              <strong>{cameraMode === 'follow' ? 'Follow 3D' : 'Overview 3D'}</strong>
              <small>Camera angle</small>
            </button>
            <button
              className="opt-tile"
              onClick={() => {
                setMenuOpen(false);
                onOpenSettings();
              }}
              style={{ background: '#eff6ff', borderColor: '#93c5fd', gridColumn: 'span 2' }}
            >
              <Settings size={17} color="#0284c7" />
              <strong>Settings, Music & Google Cloud Save</strong>
              <small>Audio sliders · Firebase backup</small>
            </button>
            <button
              className="opt-tile danger"
              onClick={() => {
                setMenuOpen(false);
                onEndDay();
              }}
              style={{ gridColumn: 'span 2' }}
            >
              <Clock size={16} color="#e11d48" />
              <strong>Close Day</strong>
              <small>Daily profit report</small>
            </button>
          </div>
        </div>
      )}

      {snap.toast && (
        <div key={snap.toast.id} className={`toast-banner toast-${snap.toast.tone}`}>
          {snap.toast.text}
        </div>
      )}
    </div>
  );
};
