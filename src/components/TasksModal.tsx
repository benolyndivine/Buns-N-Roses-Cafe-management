import React, { useState } from 'react';
import { CheckCircle2, Gift, Trophy, X } from 'lucide-react';
import { formatINR } from '../game/calendarData';
import { CafeSimulation } from '../game/simulation';
import { GameSnapshot } from '../game/types';

interface Props {
  sim: CafeSimulation;
  snap: GameSnapshot;
  onClose: () => void;
}

export const TasksModal: React.FC<Props> = ({ sim, snap, onClose }) => {
  const [filter, setFilter] = useState<'all' | 'daily' | 'milestone'>('all');

  const readyAll = snap.tasks.filter((t) => t.ready);
  const readyDaily = readyAll.filter((t) => t.kind === 'daily').length;
  const readyMile = readyAll.filter((t) => t.kind === 'milestone').length;

  const visibleTasks = snap.tasks
    .filter((t) => (filter === 'all' ? true : t.kind === filter))
    .slice()
    .sort((a, b) =>
      a.ready === b.ready ? (a.claimed === b.claimed ? 0 : a.claimed ? 1 : -1) : a.ready ? -1 : 1
    );

  const handleClaimAll = () => {
    readyAll.forEach((t) => {
      sim.claimTaskReward(t.id);
    });
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="laptop-shell"
        style={{ maxWidth: 520, maxHeight: '86dvh' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Clean Header with circular top-right X close button */}
        <div className="laptop-topbar" style={{ flexWrap: 'nowrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 11,
                background: 'linear-gradient(135deg, #f59e0b, #be123c)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Trophy size={18} color="#fff" />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 15, fontWeight: 900, color: '#fff', lineHeight: 1.15 }}>
                Tasks &amp; Rewards
              </div>
              <div style={{ fontSize: 10.5, color: '#fde68a', fontWeight: 700 }}>
                {readyAll.length > 0
                  ? `${readyAll.length} reward${readyAll.length > 1 ? 's' : ''} ready to claim!`
                  : 'Complete tasks for Cash & XP bonuses'}
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close Tasks"
            style={{
              width: 32,
              height: 32,
              borderRadius: 99,
              border: '1px solid rgba(255,255,255,0.2)',
              background: 'rgba(255,255,255,0.08)',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Filter Pills + Claim All */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: '10px 14px 6px',
            flexWrap: 'wrap',
            flexShrink: 0,
          }}
        >
          <button
            className={`btn-xs ${filter === 'all' ? 'btn-amber' : 'btn-slate'}`}
            onClick={() => setFilter('all')}
          >
            All ({snap.tasks.length})
          </button>
          <button
            className={`btn-xs ${filter === 'daily' ? 'btn-amber' : 'btn-slate'}`}
            onClick={() => setFilter('daily')}
          >
            📅 Daily{readyDaily > 0 ? ` (${readyDaily})` : ''}
          </button>
          <button
            className={`btn-xs ${filter === 'milestone' ? 'btn-amber' : 'btn-slate'}`}
            onClick={() => setFilter('milestone')}
          >
            🏆 Milestones{readyMile > 0 ? ` (${readyMile})` : ''}
          </button>
          {readyAll.length >= 2 && (
            <button
              className="btn-xs btn-emerald"
              style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 4 }}
              onClick={handleClaimAll}
            >
              <Gift size={12} /> Claim All ({readyAll.length})
            </button>
          )}
        </div>

        {/* Scrollable Task Cards */}
        <div
          className="scrollbar-thin"
          style={{
            padding: '8px 14px 16px',
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            flex: 1,
          }}
        >
          {visibleTasks.map((task) => {
            const pct = Math.min(100, Math.round((task.progress / Math.max(1, task.target)) * 100));
            return (
              <div
                key={task.id}
                style={{
                  background: task.ready
                    ? 'linear-gradient(135deg, rgba(16,185,129,0.18), rgba(15,23,42,0.9))'
                    : 'rgba(15,23,42,0.82)',
                  border: `1.5px solid ${task.ready ? '#10b981' : task.claimed ? '#1e293b' : '#334155'}`,
                  borderRadius: 14,
                  padding: '10px 12px',
                  opacity: task.claimed ? 0.58 : 1,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div style={{ fontSize: 13, fontWeight: 800, color: '#f8fafc' }}>
                    {task.kind === 'daily' ? '📅 ' : '🏆 '}
                    {task.title}
                  </div>
                  <span
                    style={{
                      fontSize: 10.5,
                      fontWeight: 800,
                      color: '#fbbf24',
                      background: 'rgba(245,158,11,0.14)',
                      border: '1px solid rgba(251,191,36,0.35)',
                      borderRadius: 99,
                      padding: '2px 8px',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    +{formatINR(task.rewardCash)} · +{task.rewardXP} XP
                  </span>
                </div>

                <div style={{ fontSize: 11, color: '#94a3b8' }}>{task.description}</div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div style={{ flex: 1, height: 6, background: '#0f172a', borderRadius: 99, overflow: 'hidden' }}>
                    <div
                      style={{
                        height: '100%',
                        width: `${pct}%`,
                        background: task.ready || task.claimed ? '#10b981' : 'linear-gradient(90deg, #f59e0b, #f43f5e)',
                        transition: 'width 0.25s ease',
                      }}
                    />
                  </div>
                  <span style={{ fontSize: 10.5, fontWeight: 700, color: '#cbd5e1', whiteSpace: 'nowrap' }}>
                    {task.target >= 1000
                      ? `${formatINR(task.progress)} / ${formatINR(task.target)}`
                      : `${task.progress} / ${task.target}`}
                  </span>
                </div>

                {task.claimed ? (
                  <div
                    className="btn-xs btn-slate"
                    style={{ padding: '6px', cursor: 'default', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}
                  >
                    <CheckCircle2 size={13} /> Claimed
                  </div>
                ) : task.ready ? (
                  <button
                    className="btn-xs btn-emerald"
                    style={{ padding: '8px', fontSize: 12, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
                    onClick={() => sim.claimTaskReward(task.id)}
                  >
                    <Gift size={14} /> Claim {formatINR(task.rewardCash)} + {task.rewardXP} XP
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
