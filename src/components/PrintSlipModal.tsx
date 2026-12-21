import React from 'react';
import { Check, Printer } from 'lucide-react';
import { formatClock, formatINR } from '../game/calendarData';
import { ActivePrintSlip } from '../game/types';

interface Props {
  slip: ActivePrintSlip;
  onClose: () => void;
}

export const PrintSlipModal: React.FC<Props> = ({ slip, onClose }) => {
  const { kind, order, tableNumber } = slip;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="thermal-slip" onClick={(e) => e.stopPropagation()}>
        <div style={{ textAlign: 'center', borderBottom: '1px dashed #9ca3af', paddingBottom: 8, marginBottom: 10 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 800, fontSize: 11, color: '#e11d48' }}>
            <Printer size={13} /> {kind === 'kot' ? 'KITCHEN ORDER TICKET (KOT)' : 'TAX INVOICE / BILL'}
          </div>
          <div style={{ fontSize: 18, fontWeight: 900, marginTop: 2, letterSpacing: '0.04em' }}>BUNS N ROSES</div>
          <div style={{ fontSize: 10, color: '#52525b' }}>Outdoor Garden Cafe · Near Sakyaa Textiles</div>
          <div style={{ fontSize: 10, color: '#52525b', marginTop: 2 }}>
            {formatClock(order.createdAtMinute)} · Table <strong>#{tableNumber}</strong> · {order.customerName}
          </div>
        </div>

        <div style={{ borderBottom: '1px dashed #9ca3af', paddingBottom: 8, marginBottom: 8 }}>
          {order.items.map((it, idx) => (
            <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, gap: 8 }}>
              <span style={{ fontWeight: 700 }}>
                {it.qty}× {it.name}
                {it.withAddon ? ' (+add-on)' : ''}
              </span>
              {kind === 'bill' && (
                <span>{formatINR((it.price + (it.withAddon ? it.addonPrice ?? 0 : 0)) * it.qty)}</span>
              )}
            </div>
          ))}
        </div>

        {kind === 'kot' ? (
          <div style={{ textAlign: 'center', fontSize: 11, color: '#374151', marginBottom: 12 }}>
            <div>Sent to: <strong>Chef Dinesh & Kitchen Team</strong></div>
            <div style={{ marginTop: 2, color: '#be123c', fontWeight: 700 }}>PREPARE & PLACE ON SERVICE COUNTER</div>
          </div>
        ) : (
          <div style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
              <span>Subtotal</span>
              <span>{formatINR(order.subtotal)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#52525b' }}>
              <span>GST (5%)</span>
              <span>{formatINR(order.gst)}</span>
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 15,
                fontWeight: 900,
                borderTop: '1px solid #18181b',
                marginTop: 6,
                paddingTop: 6,
              }}
            >
              <span>GRAND TOTAL</span>
              <span>{formatINR(order.total)}</span>
            </div>
            <div style={{ textAlign: 'center', fontSize: 10, color: '#52525b', marginTop: 6 }}>
              Status: {order.paid ? `PAID (${order.paymentMethod?.toUpperCase()})` : 'PAYMENT PENDING'}
            </div>
          </div>
        )}

        <button className="btn-primary" style={{ padding: '10px 14px', fontSize: 13 }} onClick={onClose}>
          <Check size={15} /> Done
        </button>
      </div>
    </div>
  );
};
