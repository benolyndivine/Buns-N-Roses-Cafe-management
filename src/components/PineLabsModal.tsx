import React, { useMemo, useState } from 'react';
import { CheckCircle2, CreditCard, QrCode, Smartphone, X } from 'lucide-react';
import { formatINR } from '../game/calendarData';
import { generateQRMatrix } from '../game/qrDraw';
import { sound } from '../game/sound';
import { PaymentMethod } from '../game/types';

interface Props {
  method: PaymentMethod; // 'upi' | 'card'
  amount: number;
  customerName: string;
  tableNumber: number;
  onSuccess: () => void;
  onCancel: () => void;
}

export const PineLabsModal: React.FC<Props> = ({
  method,
  amount,
  customerName,
  tableNumber,
  onSuccess,
  onCancel,
}) => {
  const isUPI = method === 'upi';
  // Card starts with 'insert_card', UPI starts with 'enter_amount'
  const [step, setStep] = useState<'insert_card' | 'enter_amount' | 'show_qr' | 'customer_pin' | 'approved'>(
    isUPI ? 'enter_amount' : 'insert_card'
  );
  const [typedAmount, setTypedAmount] = useState('');
  const [pin, setPin] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [scanning, setScanning] = useState(false);

  const qrMatrix = useMemo(
    () => generateQRMatrix(`upi://pay?pa=bunsnroses@pinelabs&pn=BunsNRoses&am=${amount}&tn=Table${tableNumber}`, 25),
    [amount, tableNumber]
  );

  const handleDigit = (d: string) => {
    sound.beep();
    setErrorMsg('');
    if (step === 'enter_amount') {
      if (typedAmount.length < 6) setTypedAmount((prev) => prev + d);
    } else if (step === 'customer_pin') {
      if (pin.length < 4) setPin((prev) => prev + d);
    }
  };

  const handleBackspace = () => {
    sound.beep();
    setErrorMsg('');
    if (step === 'enter_amount') setTypedAmount((p) => p.slice(0, -1));
    if (step === 'customer_pin') setPin((p) => p.slice(0, -1));
  };

  const handleClear = () => {
    sound.beep();
    setErrorMsg('');
    if (step === 'enter_amount') setTypedAmount('');
    if (step === 'customer_pin') setPin('');
  };

  const handleInsertCard = () => {
    sound.cardInsert();
    setStep('enter_amount');
  };

  const handleConfirmAmount = () => {
    const val = parseInt(typedAmount, 10);
    if (val !== amount) {
      sound.error();
      setErrorMsg(`Enter exact bill amount: ${amount}`);
      return;
    }
    sound.click();
    setErrorMsg('');
    if (isUPI) {
      setStep('show_qr');
    } else {
      setStep('customer_pin');
    }
  };

  const handleCustomerScanUPI = () => {
    setScanning(true);
    sound.beep();
    setTimeout(() => {
      setScanning(false);
      setStep('approved');
      sound.upiSuccess();
      setTimeout(() => onSuccess(), 900);
    }, 1050);
  };

  const handleConfirmPin = () => {
    if (pin.length !== 4) {
      sound.error();
      setErrorMsg('Customer must enter 4-digit PIN');
      return;
    }
    setScanning(true);
    sound.beep();
    setTimeout(() => {
      setScanning(false);
      setStep('approved');
      sound.upiSuccess();
      setTimeout(() => onSuccess(), 900);
    }, 850);
  };

  return (
    <div className="modal-backdrop">
      <div className="pinelabs-device" onClick={(e) => e.stopPropagation()}>
        {/* Top brand bar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div
              style={{
                width: 10,
                height: 10,
                borderRadius: 99,
                background: step === 'approved' ? '#10b981' : '#38bdf8',
                boxShadow: '0 0 8px #38bdf8',
              }}
            />
            <span style={{ fontWeight: 900, fontSize: 13, letterSpacing: '0.06em', color: '#e2e8f0' }}>
              PINE<span style={{ color: '#10b981' }}>LABS</span> POS
            </span>
          </div>
          <button
            className="btn-xs btn-slate"
            onClick={onCancel}
            style={{ padding: '4px 7px', borderRadius: 99 }}
            title="Cancel"
          >
            <X size={13} />
          </button>
        </div>

        {/* Glossy LCD Screen */}
        <div className="pinelabs-screen">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: 10,
              fontWeight: 700,
              color: '#64748b',
              borderBottom: '1px solid #e2e8f0',
              paddingBottom: 6,
              marginBottom: 8,
            }}
          >
            <span>BUNS N ROSES · T#{tableNumber}</span>
            <span>{isUPI ? 'UPI QR' : 'CHIP CARD'}</span>
          </div>

          {step === 'insert_card' && (
            <div style={{ textAlign: 'center', padding: '14px 4px' }}>
              <CreditCard size={48} color="#0284c7" style={{ margin: '0 auto 10px' }} />
              <div style={{ fontWeight: 800, fontSize: 16, color: '#0f172a' }}>Insert or Tap Card</div>
              <div style={{ fontSize: 12, color: '#475569', margin: '6px 0 14px' }}>
                Bill for {customerName}: <strong>{formatINR(amount)}</strong>
              </div>
              <button
                className="btn-xs btn-sky"
                style={{ width: '100%', padding: '12px', fontSize: 13, borderRadius: 12 }}
                onClick={handleInsertCard}
              >
                <CreditCard size={16} /> Insert Customer Card →
              </button>
            </div>
          )}

          {step === 'enter_amount' && (
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#475569' }}>
                TYPE EXACT BILL AMOUNT ({formatINR(amount)})
              </div>
              <div
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 32,
                  fontWeight: 900,
                  color: '#0f172a',
                  margin: '12px 0 6px',
                  padding: '10px',
                  background: '#e2e8f0',
                  borderRadius: 12,
                }}
              >
                ₹{typedAmount || '0'}
              </div>
              {errorMsg && (
                <div style={{ fontSize: 11, fontWeight: 700, color: '#dc2626', marginTop: 4 }}>{errorMsg}</div>
              )}
              <button
                style={{
                  marginTop: 10,
                  border: 'none',
                  background: 'transparent',
                  color: '#0284c7',
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: 'pointer',
                  textDecoration: 'underline',
                }}
                onClick={() => {
                  sound.beep();
                  setTypedAmount(String(amount));
                  setErrorMsg('');
                }}
              >
                Quick Fill {formatINR(amount)}
              </button>
            </div>
          )}

          {step === 'show_qr' && (
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#059669', marginBottom: 6 }}>
                <QrCode size={13} style={{ verticalAlign: -2 }} /> SCAN TO PAY {formatINR(amount)}
              </div>
              <div
                style={{
                  display: 'inline-block',
                  padding: 8,
                  background: '#fff',
                  borderRadius: 12,
                  border: '2px solid #0f172a',
                }}
              >
                <svg width="142" height="142" viewBox="0 0 25 25" shapeRendering="crispEdges">
                  {qrMatrix.map((row, y) =>
                    row.map((cell, x) =>
                      cell ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="#0f172a" /> : null
                    )
                  )}
                </svg>
              </div>
              <div style={{ fontSize: 10, color: '#64748b', marginTop: 6 }}>
                bunsnroses@pinelabs · GPay / PhonePe / Paytm
              </div>
              <button
                className="btn-xs btn-emerald"
                disabled={scanning}
                style={{ width: '100%', padding: '11px', fontSize: 12, marginTop: 10, borderRadius: 10 }}
                onClick={handleCustomerScanUPI}
              >
                <Smartphone size={14} />
                {scanning ? 'Customer Paying...' : 'Customer Scan & Pay ✓'}
              </button>
            </div>
          )}

          {step === 'customer_pin' && (
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#0369a1' }}>
                HAND MACHINE TO {customerName.toUpperCase()}
              </div>
              <div style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                Enter 4-Digit Card PIN for <strong>{formatINR(amount)}</strong>
              </div>
              <div
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 30,
                  letterSpacing: 12,
                  fontWeight: 900,
                  margin: '16px 0 8px',
                  padding: '10px',
                  background: '#e2e8f0',
                  borderRadius: 12,
                  minHeight: 56,
                }}
              >
                {'●'.repeat(pin.length)}
                {'○'.repeat(4 - pin.length)}
              </div>
              {errorMsg && (
                <div style={{ fontSize: 11, fontWeight: 700, color: '#dc2626' }}>{errorMsg}</div>
              )}
              <button
                style={{
                  marginTop: 4,
                  border: 'none',
                  background: 'transparent',
                  color: '#059669',
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: 'pointer',
                  textDecoration: 'underline',
                }}
                onClick={() => {
                  sound.beep();
                  setPin('2468');
                }}
              >
                Auto-enter Customer PIN
              </button>
              {scanning && (
                <div style={{ fontSize: 12, fontWeight: 700, color: '#0284c7', marginTop: 6 }}>
                  Contacting Bank...
                </div>
              )}
            </div>
          )}

          {step === 'approved' && (
            <div style={{ textAlign: 'center', padding: '26px 8px' }}>
              <CheckCircle2 size={60} color="#10b981" style={{ margin: '0 auto 10px' }} />
              <div style={{ fontWeight: 900, fontSize: 20, color: '#065f46' }}>PAYMENT APPROVED!</div>
              <div style={{ fontSize: 14, fontWeight: 700, color: '#0f172a', marginTop: 4 }}>
                {formatINR(amount)} received via {method.toUpperCase()}
              </div>
            </div>
          )}
        </div>

        {/* Physical PineLabs Keypad */}
        <div className="keypad-grid">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button key={d} className="keypad-btn" onClick={() => handleDigit(d)}>
              {d}
            </button>
          ))}
          <button className="keypad-btn red" onClick={handleClear}>
            CLR
          </button>
          <button className="keypad-btn" onClick={() => handleDigit('0')}>
            0
          </button>
          <button className="keypad-btn amber" onClick={handleBackspace}>
            ⌫
          </button>
        </div>

        <button
          className="keypad-btn green"
          style={{ width: '100%', marginTop: 8, fontSize: 14 }}
          onClick={() => {
            if (step === 'enter_amount') handleConfirmAmount();
            else if (step === 'customer_pin') handleConfirmPin();
            else if (step === 'show_qr') handleCustomerScanUPI();
            else if (step === 'insert_card') handleInsertCard();
          }}
        >
          {step === 'insert_card'
            ? 'INSERT CARD'
            : step === 'enter_amount'
            ? isUPI
              ? 'GENERATE QR CODE ✓'
              : 'PROCEED TO PIN ✓'
            : step === 'show_qr'
            ? 'CONFIRM SCAN ✓'
            : step === 'customer_pin'
            ? 'APPROVE PIN ✓'
            : 'DONE'}
        </button>

        {/* Decorative chip slot */}
        <div
          style={{
            marginTop: 12,
            height: 6,
            borderRadius: 99,
            background: '#020617',
            border: '1px solid #334155',
            width: '60%',
            marginInline: 'auto',
          }}
        />
      </div>
    </div>
  );
};
