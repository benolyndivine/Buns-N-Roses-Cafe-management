import React from 'react';
import { Calendar, CheckCircle2, Wallet } from 'lucide-react';
import { formatINR } from '../game/calendarData';
import { PayrollSnapshot } from '../game/types';

interface Props {
  payroll: PayrollSnapshot;
  onConfirm: () => void;
}

export const PayrollModal: React.FC<Props> = ({ payroll, onConfirm }) => {
  return (
    <div className="modal-backdrop">
      <div
        className="panel-card"
        style={{ width: '100%', maxWidth: 440, borderRadius: 24, padding: 22, background: '#0f172a', border: '2px solid #fbbf24' }}
      >
        <div style={{ textAlign: 'center', marginBottom: 14 }}>
          <div className="brand-pill" style={{ background: 'rgba(251,191,36,0.18)', borderColor: '#fbbf24', color: '#fde68a' }}>
            <Calendar size={12} /> Month {payroll.month} · Day {payroll.dayOfMonth}
          </div>
          <h2 style={{ margin: '10px 0 4px', fontSize: 22, fontWeight: 900 }}>Monthly Staff Payroll</h2>
          <p style={{ margin: 0, fontSize: 12, color: '#94a3b8' }}>
            Salaries are automatically paid on the 3rd day of every month.
          </p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 240, overflowY: 'auto', marginBottom: 14 }}>
          {payroll.items.map((item, i) => (
            <div
              key={i}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                background: '#1e293b',
                padding: '9px 12px',
                borderRadius: 12,
              }}
            >
              <div>
                <div style={{ fontWeight: 800, fontSize: 13 }}>{item.name}</div>
                <div style={{ fontSize: 10.5, color: '#94a3b8' }}>{item.roleTitle}</div>
              </div>
              <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, color: '#fca5a5' }}>
                -{formatINR(item.amount)}
              </div>
            </div>
          ))}
        </div>

        <div
          style={{
            background: '#1e293b',
            borderRadius: 14,
            padding: 12,
            marginBottom: 16,
            border: '1px solid #334155',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#94a3b8' }}>
            <span>Balance Before</span>
            <span>{formatINR(payroll.balanceBefore)}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, fontWeight: 900, color: '#fca5a5', marginTop: 4 }}>
            <span>Total Salaries Paid</span>
            <span>-{formatINR(payroll.totalAmount)}</span>
          </div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: 15,
              fontWeight: 900,
              color: payroll.balanceAfter >= 0 ? '#34d399' : '#f87171',
              borderTop: '1px solid #334155',
              marginTop: 6,
              paddingTop: 6,
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Wallet size={14} /> Remaining Cash
            </span>
            <span>{formatINR(payroll.balanceAfter)}</span>
          </div>
        </div>

        <button className="btn-primary" onClick={onConfirm}>
          <CheckCircle2 size={17} /> Acknowledge & Open Cafe
        </button>
      </div>
    </div>
  );
};
