import React from 'react';
import { Award, Sparkles, Star } from 'lucide-react';
import { formatINR } from '../game/calendarData';
import { LevelUpSnapshot } from '../game/types';

interface Props {
  levelUp: LevelUpSnapshot;
  onClaim: () => void;
}

export const LevelUpModal: React.FC<Props> = ({ levelUp, onClaim }) => {
  return (
    <div className="modal-backdrop">
      <div
        className="panel-card"
        style={{
          width: '100%',
          maxWidth: 360,
          borderRadius: 28,
          padding: 26,
          textAlign: 'center',
          background: 'linear-gradient(180deg, #fffbeb, #fef3c7 55%, #fde68a)',
          border: '3px solid #f59e0b',
          color: '#451a03',
          boxShadow: '0 24px 64px rgba(0,0,0,0.55), 0 0 50px rgba(251,191,36,0.45)',
          animation: 'slipSlide 0.35s cubic-bezier(0.2, 0.9, 0.2, 1)',
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '5px 12px',
            borderRadius: 999,
            background: '#be123c',
            color: '#fff',
            fontSize: 11,
            fontWeight: 800,
            letterSpacing: '0.06em',
          }}
        >
          <Sparkles size={12} /> LEVEL UP!
        </div>

        <div
          style={{
            position: 'relative',
            width: 96,
            height: 96,
            margin: '16px auto 10px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Star size={96} color="#d97706" fill="#fbbf24" />
          <span
            style={{
              position: 'absolute',
              fontSize: 30,
              fontWeight: 900,
              color: '#78350f',
            }}
          >
            {levelUp.newLevel}
          </span>
        </div>

        <h2 style={{ margin: '4px 0 4px', fontSize: 22, fontWeight: 900, color: '#78350f' }}>
          {levelUp.title}
        </h2>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            fontSize: 12,
            fontWeight: 700,
            color: '#92400e',
            marginBottom: 16,
          }}
        >
          <Award size={14} /> {levelUp.perkUnlocked}
        </div>

        <div
          style={{
            background: 'rgba(255,255,255,0.82)',
            border: '2px solid #f59e0b',
            borderRadius: 16,
            padding: '12px 14px',
            marginBottom: 18,
          }}
        >
          <div style={{ fontSize: 10.5, fontWeight: 800, color: '#92400e' }}>REWARD BONUS</div>
          <div style={{ fontSize: 28, fontWeight: 900, color: '#059669', fontFamily: 'var(--font-mono)' }}>
            +{formatINR(levelUp.cashBonus)}
          </div>
        </div>

        <button
          className="btn-primary"
          style={{ background: 'linear-gradient(135deg, #10b981, #059669)', boxShadow: '0 10px 24px rgba(5,150,105,0.4)' }}
          onClick={onClaim}
        >
          Claim Bonus & Continue!
        </button>
      </div>
    </div>
  );
};
