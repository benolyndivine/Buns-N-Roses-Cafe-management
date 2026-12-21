import React, { useEffect, useRef, useState } from 'react';
import { Laptop, Trophy, Utensils } from 'lucide-react';
import { LiquidGlassNav } from './components/LiquidGlassNav';
import { TasksModal } from './components/TasksModal';
import { CashChangeModal } from './components/CashChangeModal';
import { DaySummaryModal } from './components/DaySummaryModal';
import { HudBar } from './components/HudBar';
import { LaptopPOS } from './components/LaptopPOS';
import { LevelUpModal } from './components/LevelUpModal';
import { LoadingScreen } from './components/LoadingScreen';
import { PayrollModal } from './components/PayrollModal';
import { PineLabsModal } from './components/PineLabsModal';
import { PrintSlipModal } from './components/PrintSlipModal';
import { SettingsModal } from './components/SettingsModal';
import { TitleScreen } from './components/TitleScreen';
import { VirtualJoystick } from './components/VirtualJoystick';
import { subscribeAuth } from './firebase/firebaseService';
import { checkPlayGamesSignIn, isPlayGamesAvailable } from './game/playGamesService';
import { CafeRenderer3D } from './game/renderer3d';
import { gameSim } from './game/simulation';
import { loadSave } from './game/storage';
import { ActivePaymentFlow, ActivePrintSlip, GameSnapshot, LaptopTab } from './game/types';

export function App() {
  const webglCanvasRef = useRef<HTMLCanvasElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<CafeRenderer3D | null>(null);
  const [snap, setSnap] = useState<GameSnapshot>(() => gameSim.getSnapshot());
  const [laptopOpen, setLaptopOpen] = useState(false);
  const [laptopTab, setLaptopTab] = useState<LaptopTab>('orders');
  const [printSlip, setPrintSlip] = useState<ActivePrintSlip | null>(null);
  const [paymentFlow, setPaymentFlow] = useState<ActivePaymentFlow | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tasksOpen, setTasksOpen] = useState(false);
  const [cameraMode, setCameraMode] = useState<'overview' | 'follow'>('follow');
  const [loading, setLoading] = useState(true);
  const [savedPreview] = useState(() => loadSave());

  // Always save exact last time, month, date & live customers immediately when closing/backgrounding!
  useEffect(() => {
    const saveNow = () => {
      if (gameSim.started) gameSim.saveGame(true);
    };
    const onVis = () => {
      if (document.visibilityState === 'hidden') saveNow();
    };
    window.addEventListener('beforeunload', saveNow);
    window.addEventListener('pagehide', saveNow);
    document.addEventListener('visibilitychange', onVis);

    // Automatically load latest database save when logged in (Firebase Google + Android Play Games)!
    const unsubAuth = subscribeAuth((u) => {
      if (u) {
        gameSim.syncWithCloudOnLogin(u.uid).catch(() => {});
      } else {
        gameSim.clearCloudSyncSession();
      }
    });
    if (isPlayGamesAvailable()) {
      checkPlayGamesSignIn()
        .then((pg) => {
          if (pg) gameSim.syncWithPlayGamesOnLogin().catch(() => {});
        })
        .catch(() => {});
    }

    return () => {
      unsubAuth();
      window.removeEventListener('beforeunload', saveNow);
      window.removeEventListener('pagehide', saveNow);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  // Subscribe to simulation state snapshots
  useEffect(() => {
    const unsub = gameSim.subscribe(() => {
      setSnap(gameSim.getSnapshot());
    });
    return unsub;
  }, []);

  // Main Three.js 3D animation loop
  useEffect(() => {
    const canvas = webglCanvasRef.current;
    const overlay = overlayCanvasRef.current;
    if (!canvas || !overlay) return;

    const r3d = new CafeRenderer3D(canvas);
    rendererRef.current = r3d;

    const resize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      r3d.resize(w, h);
      overlay.width = Math.floor(w * dpr);
      overlay.height = Math.floor(h * dpr);
      overlay.style.width = `${w}px`;
      overlay.style.height = `${h}px`;
    };
    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      gameSim.update(dt);

      const ctx = overlay.getContext('2d');
      if (ctx) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      r3d.render(gameSim, overlay, window.innerWidth, window.innerHeight);

      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      r3d.dispose();
      rendererRef.current = null;
    };
  }, []);

  const toggleCameraMode = () => {
    const next = cameraMode === 'overview' ? 'follow' : 'overview';
    setCameraMode(next);
    if (rendererRef.current) rendererRef.current.cameraMode = next;
  };

  // Keyboard support for desktop testing
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      gameSim.keys[e.code] = true;
      if (e.code === 'KeyE' || e.code === 'Space') {
        const res = gameSim.triggerInteract();
        if (res === 'open_laptop') {
          setLaptopTab('orders');
          setLaptopOpen(true);
        }
      }
      if (e.code === 'KeyC') {
        toggleCameraMode();
      }
      if (e.code === 'Escape') {
        setLaptopOpen(false);
        setPrintSlip(null);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      gameSim.keys[e.code] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [cameraMode]);

  const openLaptop = (tab: LaptopTab = 'orders') => {
    setLaptopTab(tab);
    setLaptopOpen(true);
  };

  const handleActionClick = () => {
    const res = gameSim.triggerInteract();
    if (res === 'open_laptop') {
      openLaptop(
        snap.waitingCounterCustomers.length > 0
          ? 'orders'
          : snap.pendingPayCustomers.length > 0
          ? 'pending'
          : 'orders'
      );
    }
  };

  const cashierAlertCount = snap.waitingCounterCustomers.length + snap.pendingPayCustomers.length;

  return (
    <div className="app-root">
      <canvas ref={webglCanvasRef} className="game-canvas" />
      <canvas
        ref={overlayCanvasRef}
        className="game-canvas"
        style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 4 }}
      />

      {loading && (
        <LoadingScreen
          savedPreview={savedPreview}
          onFinished={() => {
            setLoading(false);
            if (!gameSim.started && loadSave()) {
              // Automatically resume from the exact last saved Month, Day & Time (or newly auto-loaded cloud save)!
              gameSim.continueGame();
            }
          }}
        />
      )}

      {!loading && !snap.started && (
        <TitleScreen
          hasSavedGame={gameSim.hasSavedGame}
          onNewGame={() => gameSim.startNewGame()}
          onContinue={() => gameSim.continueGame()}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      )}

      {snap.started && (
        <>
          <HudBar
            snap={snap}
            cameraMode={cameraMode}
            onSwitchFloor={(fl) => gameSim.switchFloor(fl)}
            onTogglePause={() => gameSim.togglePause()}
            onToggleSpeed={() => gameSim.toggleSpeed()}
            onToggleSound={() => gameSim.toggleSound()}
            onCycleLighting={() => gameSim.cycleLightingMode()}
            onToggleCamera={toggleCameraMode}
            onOpenSettings={() => setSettingsOpen(true)}
            onEndDay={() => gameSim.endDayEarly()}
          />

          <VirtualJoystick onMove={(dx, dy) => gameSim.setJoystick(dx, dy)} />

          {/* Dedicated Floating Tasks Button on the game screen */}
          <button
            className={`tasks-float-btn ${snap.claimableTaskCount > 0 ? 'has-ready' : ''}`}
            onClick={() => setTasksOpen(true)}
            aria-label="Open Tasks"
          >
            <Trophy size={16} />
            <span>Tasks</span>
            {snap.claimableTaskCount > 0 && (
              <span className="tasks-float-badge">{snap.claimableTaskCount}</span>
            )}
          </button>

          {/* Contextual Floating Action Pill right above Bottom Navbar */}
          {snap.interaction.kind !== 'none' && (
            <button className="context-action-float" onClick={handleActionClick}>
              {snap.interaction.kind === 'cashier' ? <Laptop size={16} /> : <Utensils size={16} />}
              {snap.interaction.label}
            </button>
          )}

          {/* iPhone-style Liquid Glass Bottom Navigation Bar (tap or hold & drag!) */}
          <LiquidGlassNav
            activeTab={laptopOpen ? laptopTab : null}
            orderCount={snap.waitingCounterCustomers.length}
            billCount={snap.pendingPayCustomers.length}
            onSelect={(t) => openLaptop(t)}
          />
        </>
      )}

      {/* Counter Laptop POS Modal */}
      {laptopOpen && (
        <LaptopPOS
          sim={gameSim}
          snap={snap}
          initialTab={laptopTab}
          onClose={() => setLaptopOpen(false)}
          onPrintSlip={(slip) => setPrintSlip(slip)}
          onStartPayment={(flow) => setPaymentFlow(flow)}
        />
      )}

      {/* Dedicated Tasks & Rewards Screen */}
      {tasksOpen && (
        <TasksModal
          sim={gameSim}
          snap={snap}
          onClose={() => setTasksOpen(false)}
        />
      )}

      {/* Thermal Printer KOT / Bill Slip */}
      {printSlip && <PrintSlipModal slip={printSlip} onClose={() => setPrintSlip(null)} />}

      {/* PineLabs UPI QR / Card PIN Terminal */}
      {paymentFlow && (paymentFlow.method === 'upi' || paymentFlow.method === 'card') && (
        <PineLabsModal
          method={paymentFlow.method}
          amount={paymentFlow.order.total}
          customerName={paymentFlow.order.customerName}
          tableNumber={paymentFlow.tableNumber}
          onCancel={() => setPaymentFlow(null)}
          onSuccess={() => {
            gameSim.completePayment(paymentFlow.order.id, paymentFlow.method, false);
            paymentFlow.onComplete?.();
            setPaymentFlow(null);
          }}
        />
      )}

      {/* Interactive INR Cash Drawer & Change Calculator */}
      {paymentFlow && paymentFlow.method === 'cash' && (
        <CashChangeModal
          amount={paymentFlow.order.total}
          customerName={paymentFlow.order.customerName}
          tableNumber={paymentFlow.tableNumber}
          onCancel={() => setPaymentFlow(null)}
          onSuccess={(bonus) => {
            gameSim.completePayment(paymentFlow.order.id, 'cash', bonus);
            paymentFlow.onComplete?.();
            setPaymentFlow(null);
          }}
        />
      )}

      {/* Settings, Audio/Music & Firebase Google Cloud Save Modal */}
      {settingsOpen && (
        <SettingsModal
          sim={gameSim}
          snap={snap}
          cameraMode={cameraMode}
          onToggleCamera={toggleCameraMode}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {/* Level Up Reward Modal! */}
      {snap.pendingLevelUp && (
        <LevelUpModal levelUp={snap.pendingLevelUp} onClaim={() => gameSim.dismissLevelUp()} />
      )}

      {/* Monthly 3rd-Day Payroll Sheet */}
      {snap.pendingPayroll && !snap.pendingLevelUp && (
        <PayrollModal payroll={snap.pendingPayroll} onConfirm={() => gameSim.dismissPayroll()} />
      )}

      {/* End of Day Report */}
      {snap.dayEndedSummary && !snap.pendingPayroll && !snap.pendingLevelUp && (
        <DaySummaryModal summary={snap.dayEndedSummary} onNextDay={() => gameSim.startNextDay()} />
      )}
    </div>
  );
}

export default App;
