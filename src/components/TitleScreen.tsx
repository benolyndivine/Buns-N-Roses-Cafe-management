import React from 'react';
import { Play, RotateCcw, Settings, Sparkles } from 'lucide-react';

interface Props {
  hasSavedGame: boolean;
  onNewGame: () => void;
  onContinue: () => void;
  onOpenSettings: () => void;
}

export const TitleScreen: React.FC<Props> = ({ hasSavedGame, onNewGame, onContinue, onOpenSettings }) => {
  return (
    <div className="title-overlay">
      <div className="title-card">
        <img
          src="/logo.png"
          alt="Buns N Roses Logo"
          style={{
            width: 108,
            height: 108,
            borderRadius: 28,
            objectFit: 'cover',
            margin: '0 auto 12px',
            display: 'block',
            border: '2.5px solid rgba(251, 191, 36, 0.55)',
            boxShadow: '0 12px 30px rgba(0,0,0,0.45), 0 0 24px rgba(244,63,94,0.3)',
          }}
        />
        <div className="brand-pill">
          <Sparkles size={12} /> Outdoor Garden Dining
        </div>
        <h1 className="brand-title">Buns N Roses</h1>
        <p className="brand-sub">
          Play as owner <strong>Nikitha</strong>! Run the open-air garden cafe, upstairs smoking terrace & non-smoking AC room,
          assign table numbers, print KOTs, take UPI / Card payments on the PineLabs terminal,
          hire your dream team & grow monthly profits.
        </p>

        <div className="feature-chips">
          <span className="feature-chip">💰 Start ₹10,000 + Chef Dinesh</span>
          <span className="feature-chip">⭐ Level Up & Cash Rewards</span>
          <span className="feature-chip">🎮 Upgraded 3D .io Characters</span>
          <span className="feature-chip">🌙 Night View & Lamp Lights</span>
          <span className="feature-chip">💻 Sleek POS Laptop & Analytics</span>
          <span className="feature-chip">👨‍🍳 Hire Archana, Vikram & Team</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {hasSavedGame && (
            <button className="btn-primary" onClick={onContinue}>
              <Play size={18} fill="currentColor" /> Continue Cafe
            </button>
          )}
          <button
            className={hasSavedGame ? 'btn-secondary' : 'btn-primary'}
            onClick={onNewGame}
          >
            {hasSavedGame ? <RotateCcw size={16} /> : <Play size={18} fill="currentColor" />}
            {hasSavedGame ? 'Start Fresh Day 1' : 'Open Cafe'}
          </button>
          <button className="btn-secondary" onClick={onOpenSettings}>
            <Settings size={16} /> Settings & Google Cloud Save
          </button>
        </div>

        <p style={{ marginTop: 16, fontSize: 11, opacity: 0.55 }}>
          Touch Joystick on Mobile · WASD / Arrows on Keyboard
        </p>
      </div>
    </div>
  );
};
