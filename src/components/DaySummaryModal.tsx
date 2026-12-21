import React from 'react';
import { ArrowRight, TrendingUp } from 'lucide-react';
import { formatINR } from '../game/calendarData';
import { DailyRecord } from '../game/types';

interface Props {
  summary: DailyRecord;
  onNextDay: () => void;
}

export const DaySummaryModal: React.FC<Props> = ({ summary, onNextDay }) => {
  const netProfit =
    summary.revenue + summary.tips - summary.cogs - summary.salariesPaid;

  return (
    <div className="modal-backdrop">
      <div
        className="panel-card"
        style={{ width: '100%', maxWidth: 420, borderRadius: 24, padding: 22, background: '#0f172a', border: '2px solid #fb7185' }}
      >
        <div style={{ textAlign: 'center', marginBottom: 14 }}>
          <div className="brand-pill">
            <TrendingUp size={12} /> Day Closed · {summary.dayOfWeek}
          </div>
          <h2 style={{ margin: '10px 0 2px', fontSize: 24, fontWeight: 900 }}>
            Month {summary.month}, Day {summary.dayOfMonth}
          </h2>
          {summary.festivalName && (
            <div style={{ fontSize: 12, color: '#fbbf24', fontWeight: 700 }}>🎉 {summary.festivalName}</div>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
          <div className="panel-card" style={{ padding: 10 }}>
            <div style={{ fontSize: 10, color: '#94a3b8' }}>SALES REVENUE</div>
            <div style={{ fontSize: 18, fontWeight: 900, color: '#38bdf8', fontFamily: 'var(--font-mono)' }}>
              {formatINR(summary.revenue)}
            </div>
          </div>
          <div className="panel-card" style={{ padding: 10 }}>
            <div style={{ fontSize: 10, color: '#94a3b8' }}>NET PROFIT</div>
            <div
              style={{
                fontSize: 18,
                fontWeight: 900,
                color: netProfit >= 0 ? '#34d399' : '#f87171',
                fontFamily: 'var(--font-mono)',
              }}
            >
              {formatINR(netProfit)}
            </div>
          </div>
          <div className="panel-card" style={{ padding: 10 }}>
            <div style={{ fontSize: 10, color: '#94a3b8' }}>ORDERS SERVED</div>
            <div style={{ fontSize: 17, fontWeight: 900 }}>{summary.ordersServed}</div>
          </div>
          <div className="panel-card" style={{ padding: 10 }}>
            <div style={{ fontSize: 10, color: '#94a3b8' }}>TIPS EARNED</div>
            <div style={{ fontSize: 17, fontWeight: 900, color: '#fbbf24', fontFamily: 'var(--font-mono)' }}>
              {formatINR(summary.tips)}
            </div>
          </div>
        </div>

        <div style={{ fontSize: 11.5, color: '#cbd5e1', background: '#1e293b', borderRadius: 12, padding: 10, marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Cash / UPI / Card</span>
            <strong>
              {formatINR(summary.cashTotal)} / {formatINR(summary.upiTotal)} / {formatINR(summary.cardTotal)}
            </strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
            <span>Ingredients (COGS)</span>
            <span style={{ color: '#fca5a5' }}>-{formatINR(summary.cogs)}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
            <span>GST Collected (5%)</span>
            <span>{formatINR(summary.gstCollected)}</span>
          </div>
          {summary.salariesPaid > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
              <span>Salaries Paid (3rd)</span>
              <span style={{ color: '#fca5a5' }}>-{formatINR(summary.salariesPaid)}</span>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
            <span>Customers Walked Out</span>
            <span style={{ color: summary.customersLost > 0 ? '#f87171' : '#34d399' }}>
              {summary.customersLost}
            </span>
          </div>
        </div>

        <button className="btn-primary" onClick={onNextDay}>
          Open Next Day <ArrowRight size={17} />
        </button>
      </div>
    </div>
  );
};
