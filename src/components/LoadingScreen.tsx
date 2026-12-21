import React, { useEffect, useState } from 'react';
import { formatClock } from '../game/calendarData';
import { getCalendarInfo } from '../game/calendarData';
import { SaveData } from '../game/storage';

interface Props {
  savedPreview: SaveData | null;
  onFinished: () => void;
}

const MESSAGES = [
  'Initializing divine.io engine...',
  'Warming up the brick pizza oven...',
  'Brewing espresso & lighting garden lamps...',
  'Restoring your Buns N Roses cafe...',
];

export const LoadingScreen: React.FC<Props> = ({ savedPreview, onFinished }) => {
  const [progress, setProgress] = useState(0);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const start = performance.now();
    const duration = 2350;
    let raf = 0;

    const tick = (now: number) => {
      const pct = Math.min(100, ((now - start) / duration) * 100);
      setProgress(pct);
      if (pct < 100) {
        raf = requestAnimationFrame(tick);
      } else {
        setFading(true);
        setTimeout(() => onFinished(), 420);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [onFinished]);

  const msgIdx = Math.min(MESSAGES.length - 1, Math.floor((progress / 100) * MESSAGES.length));
  const cal = savedPreview ? getCalendarInfo(savedPreview.globalDay) : null;
  const lastTimeText =
    savedPreview && cal
      ? `M${cal.month} D${cal.dayOfMonth} · ${cal.dayOfWeek} · ${formatClock(savedPreview.timeMinutes ?? 11 * 60 + 15)}`
      : null;

  return (
    <div className={`loading-screen ${fading ? 'fade-out' : ''}`}>
      {/* Ambient floating golden sparkles */}
      <div className="loading-sparkles" aria-hidden="true">
        {Array.from({ length: 14 }).map((_, i) => (
          <span
            key={i}
            className="loading-spark"
            style={{
              left: `${(i * 19 + 7) % 94}%`,
              top: `${(i * 23 + 11) % 88}%`,
              animationDelay: `${(i * 0.28) % 2.4}s`,
              width: `${4 + (i % 3) * 3}px`,
              height: `${4 + (i % 3) * 3}px`,
            }}
          />
        ))}
      </div>

      <div className="loading-center">
        {/* Studio Brand: divine.io */}
        <div className="loading-studio">
          <span className="studio-dot" />
          divine<span className="studio-io">.io</span>
        </div>

        {/* Animated Game Logo with Glowing Aura */}
        <div className="loading-logo-wrap">
          <div className="loading-logo-aura" />
          <img src="/logo.png" alt="Buns N Roses" className="loading-logo-img" />
        </div>

        {/* Game Name */}
        <h1 className="loading-game-title">Buns N Roses</h1>
        <p className="loading-game-sub">Garden Cafe Tycoon</p>

        {/* Restore Last Saved Date/Month/Time Pill */}
        {lastTimeText && (
          <div className="loading-resume-pill">
            Resuming {lastTimeText}
          </div>
        )}

        {/* Smooth Progress Bar */}
        <div className="loading-bar-track">
          <div className="loading-bar-fill" style={{ width: `${progress}%` }} />
        </div>
        <div className="loading-status">
          <span>{MESSAGES[msgIdx]}</span>
          <strong>{Math.round(progress)}%</strong>
        </div>
      </div>
    </div>
  );
};
