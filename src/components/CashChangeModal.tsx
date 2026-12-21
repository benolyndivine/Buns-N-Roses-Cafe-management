import React, { useMemo, useState } from 'react';
import { Banknote, CheckCircle2, RotateCcw, X } from 'lucide-react';
import { formatINR } from '../game/calendarData';
import { sound } from '../game/sound';

interface Props {
  amount: number;
  customerName: string;
  tableNumber: number;
  onSuccess: (exactBonus: boolean) => void;
  onCancel: () => void;
}

const DENOMINATIONS = [
  { val: 500, label: '₹500', bg: '#64748b' },
  { val: 200, label: '₹200', bg: '#d97706' },
  { val: 100, label: '₹100', bg: '#7c3aed' },
  { val: 50, label: '₹50', bg: '#0891b2' },
  { val: 20, label: '₹20', bg: '#65a30d' },
  { val: 10, label: '₹10', bg: '#a16207' },
  { val: 5, label: '₹5', bg: '#0f766e' },
  { val: 2, label: '₹2', bg: '#475569' },
  { val: 1, label: '₹1', bg: '#334155' },
];

export const CashChangeModal: React.FC<Props> = ({
  amount,
  customerName,
  tableNumber,
  onSuccess,
  onCancel,
}) => {
  // Realistic note tendered by customer >= amount
  const tendered = useMemo(() => {
    const options = [500, 1000, 1500, 2000, 2500, 3000, 4000, 5000];
    const match = options.find((o) => o >= amount);
    return match ?? Math.ceil(amount / 500) * 500;
  }, [amount]);

  const expectedChange = tendered - amount;
  const [givenList, setGivenList] = useState<number[]>([]);
  const [error, setError] = useState('');

  const givenTotal = givenList.reduce((s, v) => s + v, 0);
  const remaining = expectedChange - givenTotal;

  const addDenom = (v: number) => {
    sound.click();
    setError('');
    setGivenList((prev) => [...prev, v]);
  };

  const undo = () => {
    sound.beep();
    setError('');
    setGivenList((prev) => prev.slice(0, -1));
  };

  const clear = () => {
    sound.beep();
    setError('');
    setGivenList([]);
  };

  const autoFill = () => {
    sound.click();
    let rem = expectedChange;
    const picked: number[] = [];
    for (const d of DENOMINATIONS) {
      while (rem >= d.val) {
        picked.push(d.val);
        rem -= d.val;
      }
    }
    setGivenList(picked);
    setError('');
  };

  const handleConfirm = () => {
    if (givenTotal !== expectedChange) {
      sound.error();
      setError(`Change must be exact! Return ${formatINR(expectedChange)} (currently ${formatINR(givenTotal)})`);
      return;
    }
    sound.cashRegister();
    onSuccess(true);
  };

  return (
    <div className="modal-backdrop">
      <div
        className="panel-card"
        style={{ width: '100%', maxWidth: 420, borderRadius: 24, padding: 18, background: '#0f172a', border: '2px solid #10b981' }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Banknote size={22} color="#10b981" />
            <div>
              <div style={{ fontWeight: 800, fontSize: 15 }}>Cash Drawer & Change</div>
              <div style={{ fontSize: 11, color: '#94a3b8' }}>
                {customerName} · Table #{tableNumber}
              </div>
            </div>
          </div>
          <button className="btn-xs btn-slate" onClick={onCancel} style={{ borderRadius: 99, padding: '5px 8px' }}>
            <X size={14} />
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginBottom: 12 }}>
          <div className="panel-card" style={{ padding: 8, textAlign: 'center' }}>
            <div style={{ fontSize: 10, color: '#94a3b8' }}>BILL TOTAL</div>
            <div style={{ fontSize: 16, fontWeight: 800, fontFamily: 'var(--font-mono)' }}>{formatINR(amount)}</div>
          </div>
          <div className="panel-card" style={{ padding: 8, textAlign: 'center' }}>
            <div style={{ fontSize: 10, color: '#94a3b8' }}>CASH GIVEN</div>
            <div style={{ fontSize: 16, fontWeight: 800, color: '#38bdf8', fontFamily: 'var(--font-mono)' }}>
              {formatINR(tendered)}
            </div>
          </div>
          <div
            className="panel-card"
            style={{
              padding: 8,
              textAlign: 'center',
              borderColor: remaining === 0 ? '#10b981' : '#f59e0b',
            }}
          >
            <div style={{ fontSize: 10, color: '#fde68a' }}>RETURN CHANGE</div>
            <div style={{ fontSize: 16, fontWeight: 800, color: '#fbbf24', fontFamily: 'var(--font-mono)' }}>
              {formatINR(expectedChange)}
            </div>
          </div>
        </div>

        <div
          style={{
            background: '#1e293b',
            borderRadius: 12,
            padding: '10px 12px',
            marginBottom: 12,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <div style={{ fontSize: 10, color: '#94a3b8' }}>YOU SELECTED</div>
            <div
              style={{
                fontSize: 20,
                fontWeight: 900,
                fontFamily: 'var(--font-mono)',
                color: remaining === 0 ? '#34d399' : remaining < 0 ? '#f87171' : '#fff',
              }}
            >
              {formatINR(givenTotal)}
            </div>
          </div>
          <div style={{ textAlign: 'right', fontSize: 11, color: remaining === 0 ? '#34d399' : '#fbbf24', fontWeight: 700 }}>
            {remaining === 0
              ? 'Exact Match! (+₹25 bonus)'
              : remaining > 0
              ? `Need ${formatINR(remaining)} more`
              : `Too much by ${formatINR(-remaining)}`}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 12 }}>
          {DENOMINATIONS.map((d) => (
            <button
              key={d.val}
              className="inr-note"
              style={{ background: d.bg }}
              onClick={() => addDenom(d.val)}
            >
              {d.label}
            </button>
          ))}
        </div>

        {error && (
          <div style={{ fontSize: 11, color: '#f87171', fontWeight: 700, marginBottom: 8, textAlign: 'center' }}>
            {error}
          </div>
        )}

        <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
          <button className="btn-xs btn-slate" style={{ flex: 1, padding: '8px' }} onClick={undo}>
            Undo
          </button>
          <button className="btn-xs btn-slate" style={{ flex: 1, padding: '8px' }} onClick={clear}>
            <RotateCcw size={12} /> Clear
          </button>
          <button className="btn-xs btn-amber" style={{ flex: 1.4, padding: '8px' }} onClick={autoFill}>
            Auto-Count
          </button>
        </div>

        <button className="btn-primary" style={{ background: 'linear-gradient(135deg,#10b981,#059669)' }} onClick={handleConfirm}>
          <CheckCircle2 size={17} /> Hand Change & Complete Payment
        </button>
      </div>
    </div>
  );
};
