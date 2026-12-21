import React, { useRef, useState } from 'react';

interface Props {
  onMove: (dx: number, dy: number) => void;
}

// Dynamic floating invisible-until-drag joystick (works anywhere on open game screen!)
export const VirtualJoystick: React.FC<Props> = ({ onMove }) => {
  const pointerIdRef = useRef<number | null>(null);
  const originRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [visible, setVisible] = useState(false);
  const [origin, setOrigin] = useState({ x: 0, y: 0 });
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const maxR = 42;

  const updateKnob = (cx: number, cy: number) => {
    let dx = cx - originRef.current.x;
    let dy = cy - originRef.current.y;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    onMove(dx / maxR, dy / maxR);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    // Only capture primary button / touch on the open playfield
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (pointerIdRef.current !== null) return;
    pointerIdRef.current = e.pointerId;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    originRef.current = { x: e.clientX, y: e.clientY };
    setOrigin({ x: e.clientX, y: e.clientY });
    setKnob({ x: 0, y: 0 });
    setVisible(true);
    onMove(0, 0);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (pointerIdRef.current !== e.pointerId) return;
    updateKnob(e.clientX, e.clientY);
  };

  const handlePointerEnd = (e: React.PointerEvent) => {
    if (pointerIdRef.current !== e.pointerId) return;
    pointerIdRef.current = null;
    setVisible(false);
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };

  return (
    <div
      className="joystick-touch-layer"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
    >
      {visible && (
        <div
          className="joystick-floating"
          style={{
            left: origin.x,
            top: origin.y,
          }}
        >
          <div className="joystick-base">
            <div
              className="joystick-knob"
              style={{
                transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))`,
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
