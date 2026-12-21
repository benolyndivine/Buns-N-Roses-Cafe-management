import React, { useEffect, useState } from 'react';
import {
  Camera,
  Cloud,
  CloudDownload,
  CloudUpload,
  FastForward,
  Gamepad2,
  LogOut,
  Moon,
  Music,
  Settings,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  CloudUser,
  loadGameFromCloud,
  saveGameToCloud,
  signInWithGoogle,
  signInWithGoogleRedirect,
  signOutGoogle,
  subscribeAuth,
} from '../firebase/firebaseService';
import { formatINR } from '../game/calendarData';
import {
  checkPlayGamesSignIn,
  isPlayGamesAvailable,
  loadFromPlayGames,
  PlayGamesUser,
  saveToPlayGames,
  signInPlayGames,
} from '../game/playGamesService';
import { CafeSimulation } from '../game/simulation';
import { sound } from '../game/sound';
import { GameSnapshot } from '../game/types';

interface Props {
  sim: CafeSimulation;
  snap: GameSnapshot;
  cameraMode: 'follow' | 'overview';
  onToggleCamera: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<Props> = ({
  sim,
  snap,
  cameraMode,
  onToggleCamera,
  onClose,
}) => {
  const [musicOn, setMusicOn] = useState(sound.musicEnabled);
  const [musicVol, setMusicVol] = useState(Math.round(sound.musicVolume * 100));
  const [sfxOn, setSfxOn] = useState(sound.sfxEnabled);
  const [sfxVol, setSfxVol] = useState(Math.round(sound.sfxVolume * 100));

  const [user, setUser] = useState<CloudUser | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showRedirectHint, setShowRedirectHint] = useState(false);
  const [cloudMsg, setCloudMsg] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);

  const [pgUser, setPgUser] = useState<PlayGamesUser | null>(null);
  const [pgBusy, setPgBusy] = useState(false);
  const [pgMsg, setPgMsg] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);
  const pgNative = isPlayGamesAvailable();

  useEffect(() => {
    const unsub = subscribeAuth((u) => setUser(u));
    if (pgNative) {
      checkPlayGamesSignIn().then((p) => setPgUser(p));
    }
    return unsub;
  }, [pgNative]);

  const handlePgSignIn = async () => {
    setPgBusy(true);
    setPgMsg(null);
    const res = await signInPlayGames();
    if (res.ok && res.user) {
      setPgUser(res.user);
      const syncRes = await sim.syncWithPlayGamesOnLogin(true);
      setPgBusy(false);
      sound.upiSuccess();
      setPgMsg({
        text: syncRes.message || `Signed in to Play Games as ${res.user.playerName}!`,
        tone: syncRes.ok ? 'ok' : 'err',
      });
    } else {
      setPgBusy(false);
      sound.error();
      setPgMsg({ text: res.error ?? 'Play Games sign-in failed.', tone: 'err' });
    }
  };

  const handlePgSave = async () => {
    setPgBusy(true);
    setPgMsg(null);
    const res = await saveToPlayGames(sim.getSavePayload());
    setPgBusy(false);
    if (res.ok) {
      sound.upiSuccess();
      setPgMsg({ text: 'Saved to Google Play Games! ✓', tone: 'ok' });
    } else {
      sound.error();
      setPgMsg({ text: res.error ?? 'Save failed.', tone: 'err' });
    }
  };

  const handlePgLoad = async () => {
    setPgBusy(true);
    setPgMsg(null);
    const res = await loadFromPlayGames();
    setPgBusy(false);
    if (res.ok && res.data) {
      sim.applySaveData(res.data);
      sound.upgrade();
      setPgMsg({
        text: `Loaded Lv ${res.data.level ?? 1} · ${formatINR(res.data.money)} from Play Games!`,
        tone: 'ok',
      });
    } else {
      sound.error();
      setPgMsg({ text: res.error ?? 'No save found.', tone: 'err' });
    }
  };

  const handleMusicToggle = () => {
    const next = !musicOn;
    setMusicOn(next);
    sound.setMusicEnabled(next);
    if (next) sound.click();
    sim.emit();
  };

  const handleMusicVol = (v: number) => {
    setMusicVol(v);
    sound.setMusicVolume(v / 100);
    if (!musicOn && v > 0) {
      setMusicOn(true);
      sound.setMusicEnabled(true);
    }
  };

  const handleSfxToggle = () => {
    const next = !sfxOn;
    setSfxOn(next);
    sound.setSfxEnabled(next);
    if (next) sound.click();
    sim.emit();
  };

  const handleSfxVol = (v: number) => {
    setSfxVol(v);
    sound.setSfxVolume(v / 100);
    if (!sfxOn && v > 0) {
      setSfxOn(true);
      sound.setSfxEnabled(true);
    }
  };

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setShowRedirectHint(false);
    setCloudMsg(null);
    try {
      const res = await signInWithGoogle();
      if (res.ok && res.user) {
        setUser(res.user);
        const syncRes = await sim.syncWithCloudOnLogin(res.user.uid, true);
        sound.upiSuccess();
        setCloudMsg({
          text: syncRes.message || `Signed in as ${res.user.displayName}!`,
          tone: syncRes.ok ? 'ok' : 'err',
        });
      } else {
        sound.error();
        if (res.suggestRedirect) setShowRedirectHint(true);
        setCloudMsg({ text: res.error ?? 'Sign-in failed.', tone: 'err' });
      }
    } catch {
      sound.error();
      setShowRedirectHint(true);
      setCloudMsg({ text: 'Google popup failed to respond. Try Redirect Sign-In below or use browser.', tone: 'err' });
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleRedirect = async () => {
    setBusy(true);
    setCloudMsg({ text: 'Opening Google Sign-In...', tone: 'ok' });
    try {
      await signInWithGoogleRedirect();
    } catch {
      setBusy(false);
      sound.error();
      setCloudMsg({ text: 'Redirect sign-in unavailable in this WebView.', tone: 'err' });
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    await signOutGoogle();
    setUser(null);
    setBusy(false);
    setCloudMsg({ text: 'Signed out from Google.', tone: 'ok' });
  };

  const handleCloudSave = async () => {
    if (!user) return;
    setBusy(true);
    setCloudMsg(null);
    const res = await saveGameToCloud(user.uid, sim.getSavePayload());
    setBusy(false);
    if (res.ok) {
      sound.upiSuccess();
      setCloudMsg({ text: 'Game & Levels saved to Firebase Cloud! ✓', tone: 'ok' });
    } else {
      sound.error();
      setCloudMsg({ text: res.error ?? 'Save failed.', tone: 'err' });
    }
  };

  const handleCloudLoad = async () => {
    if (!user) return;
    setBusy(true);
    setCloudMsg(null);
    const res = await loadGameFromCloud(user.uid);
    setBusy(false);
    if (res.ok && res.data) {
      sim.applySaveData(res.data);
      sound.upgrade();
      setCloudMsg({
        text: `Loaded Lv ${res.data.level ?? 1} · ${formatINR(res.data.money)} from Cloud!`,
        tone: 'ok',
      });
    } else {
      sound.error();
      setCloudMsg({ text: res.error ?? 'No save found.', tone: 'err' });
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="panel-card"
        style={{
          width: '100%',
          maxWidth: 430,
          maxHeight: '92dvh',
          overflowY: 'auto',
          borderRadius: 24,
          padding: 18,
          background: '#0f172a',
          border: '2px solid #334155',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                background: 'linear-gradient(135deg,#f43f5e,#be123c)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Settings size={18} color="#fff" />
            </div>
            <div>
              <div style={{ fontWeight: 900, fontSize: 16 }}>Settings & Cloud Save</div>
              <div style={{ fontSize: 11, color: '#94a3b8' }}>
                Audio · Music · Display · Firebase Sync
              </div>
            </div>
          </div>
          <button className="btn-xs btn-slate" onClick={onClose} style={{ borderRadius: 99, padding: '6px 8px' }}>
            <X size={15} />
          </button>
        </div>

        {/* Audio & Lo-Fi Music */}
        <div className="panel-card" style={{ background: '#1e293b', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: '#fbbf24', letterSpacing: '0.06em' }}>
            AUDIO & COZY CAFE MUSIC
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700 }}>
                <Music size={15} color="#a78bfa" /> Background Music (Lo-Fi)
              </span>
              <button
                className={`btn-xs ${musicOn ? 'btn-emerald' : 'btn-slate'}`}
                onClick={handleMusicToggle}
              >
                {musicOn ? 'ON' : 'OFF'}
              </button>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input
                type="range"
                min={0}
                max={100}
                value={musicVol}
                onChange={(e) => handleMusicVol(Number(e.target.value))}
                style={{ flex: 1, accentColor: '#a78bfa' }}
              />
              <span style={{ fontSize: 11, fontFamily: 'var(--font-mono)', width: 34, textAlign: 'right' }}>
                {musicVol}%
              </span>
            </div>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700 }}>
                {sfxOn ? <Volume2 size={15} color="#38bdf8" /> : <VolumeX size={15} color="#64748b" />}
                Sound Effects (SFX)
              </span>
              <div style={{ display: 'flex', gap: 5 }}>
                <button className="btn-xs btn-sky" onClick={() => sound.cashRegister()}>
                  Test
                </button>
                <button
                  className={`btn-xs ${sfxOn ? 'btn-emerald' : 'btn-slate'}`}
                  onClick={handleSfxToggle}
                >
                  {sfxOn ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input
                type="range"
                min={0}
                max={100}
                value={sfxVol}
                onChange={(e) => handleSfxVol(Number(e.target.value))}
                style={{ flex: 1, accentColor: '#38bdf8' }}
              />
              <span style={{ fontSize: 11, fontFamily: 'var(--font-mono)', width: 34, textAlign: 'right' }}>
                {sfxVol}%
              </span>
            </div>
          </div>
        </div>

        {/* Display & Gameplay */}
        <div className="panel-card" style={{ background: '#1e293b', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: '#7dd3fc', letterSpacing: '0.06em' }}>
            DISPLAY & CAMERA
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}>
            <button
              className="btn-xs btn-slate"
              style={{ padding: '9px 6px', flexDirection: 'column', gap: 3 }}
              onClick={() => sim.cycleLightingMode()}
            >
              {snap.isNightMode ? <Moon size={15} color="#fde047" /> : <Sun size={15} color="#fbbf24" />}
              <span>{snap.lightingMode === 'night' ? 'Night Lamps' : snap.lightingMode === 'day' ? 'Daylight' : 'Auto'}</span>
            </button>
            <button
              className="btn-xs btn-slate"
              style={{ padding: '9px 6px', flexDirection: 'column', gap: 3 }}
              onClick={onToggleCamera}
            >
              <Camera size={15} color="#38bdf8" />
              <span>{cameraMode === 'follow' ? 'Follow 3D' : 'Overview'}</span>
            </button>
            <button
              className="btn-xs btn-slate"
              style={{ padding: '9px 6px', flexDirection: 'column', gap: 3 }}
              onClick={() => sim.toggleSpeed()}
            >
              <FastForward size={15} color={snap.speedMultiplier === 2 ? '#fbbf24' : '#cbd5e1'} />
              <span>Speed {snap.speedMultiplier}x</span>
            </button>
          </div>
        </div>

        {/* Google Sign-In & Firebase Cloud Save */}
        <div
          className="panel-card"
          style={{
            background: 'linear-gradient(180deg, #1e293b, #172033)',
            border: '1.5px solid #38bdf8',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11, fontWeight: 800, color: '#7dd3fc' }}>
              <Cloud size={14} /> GOOGLE & FIREBASE CLOUD SAVE
            </span>
            <span style={{ fontSize: 9.5, color: '#94a3b8' }}>buns-n-roses</span>
          </div>

          {!user ? (
            <>
              <p style={{ margin: 0, fontSize: 11.5, color: '#cbd5e1', lineHeight: 1.45 }}>
                Sign in with Google to safely back up your <strong>Level, XP, Cash, Staff, Upgrades & Profit History</strong> in Firebase Firestore.
              </p>
              <button
                className="btn-primary"
                disabled={busy}
                onClick={handleGoogleSignIn}
                style={{
                  background: '#ffffff',
                  color: '#0f172a',
                  boxShadow: '0 6px 20px rgba(255,255,255,0.16)',
                  fontSize: 13.5,
                  padding: '11px 14px',
                }}
              >
                <span style={{ fontWeight: 900, color: '#4285F4', fontSize: 15 }}>G</span>
                {busy ? 'Opening Google Sign-In...' : 'Sign in with Google'}
              </button>
              {showRedirectHint && (
                <button
                  className="btn-xs btn-sky"
                  disabled={busy}
                  onClick={handleGoogleRedirect}
                  style={{ width: '100%', padding: '9px' }}
                >
                  Popup blocked? Try Redirect Sign-In
                </button>
              )}
            </>
          ) : (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: '#0f172a', padding: 10, borderRadius: 12 }}>
                {user.photoURL && !avatarFailed ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    style={{ width: 38, height: 38, borderRadius: 99, border: '2px solid #38bdf8', objectFit: 'cover' }}
                  />
                ) : (
                  <div
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 99,
                      background: '#0284c7',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 900,
                    }}
                  >
                    {user.displayName[0]}
                  </div>
                )}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <div style={{ fontWeight: 800, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {user.displayName}
                    </div>
                    <span style={{ fontSize: 9.5, fontWeight: 800, color: '#6ee7b7', background: 'rgba(16,185,129,0.18)', border: '1px solid rgba(52,211,153,0.4)', borderRadius: 99, padding: '1px 6px', whiteSpace: 'nowrap' }}>
                      Auto-Sync ON
                    </span>
                  </div>
                  <div style={{ fontSize: 10.5, color: '#94a3b8', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {user.email}
                  </div>
                </div>
                <button className="btn-xs btn-slate" onClick={handleSignOut} disabled={busy} title="Sign Out">
                  <LogOut size={13} />
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <button className="btn-xs btn-emerald" disabled={busy} style={{ padding: '10px' }} onClick={handleCloudSave}>
                  <CloudUpload size={14} /> Save to Cloud
                </button>
                <button className="btn-xs btn-sky" disabled={busy} style={{ padding: '10px' }} onClick={handleCloudLoad}>
                  <CloudDownload size={14} /> Load from Cloud
                </button>
              </div>
            </>
          )}

          {cloudMsg && (
            <div
              style={{
                fontSize: 11,
                fontWeight: 700,
                padding: '7px 10px',
                borderRadius: 10,
                background: cloudMsg.tone === 'ok' ? 'rgba(16,185,129,0.16)' : 'rgba(239,68,68,0.16)',
                color: cloudMsg.tone === 'ok' ? '#6ee7b7' : '#fca5a5',
              }}
            >
              {cloudMsg.text}
            </div>
          )}
        </div>

        {/* Google Play Games Cloud Save (Android Native SDK v2) */}
        <div
          className="panel-card"
          style={{
            background: 'linear-gradient(180deg, #0b291d, #0f172a)',
            border: '1.5px solid #22c55e',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11, fontWeight: 800, color: '#86efac' }}>
              <Gamepad2 size={15} /> GOOGLE PLAY GAMES SAVE
            </span>
            <span
              style={{
                fontSize: 9.5,
                fontWeight: 700,
                padding: '2px 7px',
                borderRadius: 99,
                background: pgNative ? 'rgba(34,197,94,0.22)' : 'rgba(148,163,184,0.18)',
                color: pgNative ? '#86efac' : '#cbd5e1',
              }}
            >
              {pgNative ? 'Android Ready' : 'Android APK'}
            </span>
          </div>

          {!pgNative ? (
            <p style={{ margin: 0, fontSize: 11.5, color: '#cbd5e1', lineHeight: 1.45 }}>
              Google Play Games Saved Games automatically activates when running the installed <strong>Android app</strong> (<code>com.divine.bunsnroses</code>). In the browser, use <strong>Firebase Cloud Save</strong> above!
            </p>
          ) : !pgUser ? (
            <>
              <p style={{ margin: 0, fontSize: 11.5, color: '#cbd5e1', lineHeight: 1.45 }}>
                Save & sync your <strong>Level, Cash, Staff & Profit History</strong> with Google Play Games Saved Games across Android devices.
              </p>
              <button
                className="btn-primary"
                disabled={pgBusy}
                onClick={handlePgSignIn}
                style={{
                  background: 'linear-gradient(135deg,#22c55e,#15803d)',
                  boxShadow: '0 6px 20px rgba(34,197,94,0.32)',
                  fontSize: 13.5,
                  padding: '11px 14px',
                }}
              >
                <Gamepad2 size={17} />
                {pgBusy ? 'Connecting...' : 'Sign in with Play Games'}
              </button>
            </>
          ) : (
            <>
              <div style={{ background: '#0f172a', padding: '9px 12px', borderRadius: 12, fontSize: 12.5 }}>
                <span style={{ color: '#86efac', fontWeight: 800 }}>● Connected:</span> {pgUser.playerName}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <button className="btn-xs btn-emerald" disabled={pgBusy} style={{ padding: '10px' }} onClick={handlePgSave}>
                  <CloudUpload size={14} /> Save Snapshot
                </button>
                <button className="btn-xs btn-sky" disabled={pgBusy} style={{ padding: '10px' }} onClick={handlePgLoad}>
                  <CloudDownload size={14} /> Load Snapshot
                </button>
              </div>
            </>
          )}

          {pgMsg && (
            <div
              style={{
                fontSize: 11,
                fontWeight: 700,
                padding: '7px 10px',
                borderRadius: 10,
                background: pgMsg.tone === 'ok' ? 'rgba(16,185,129,0.16)' : 'rgba(239,68,68,0.16)',
                color: pgMsg.tone === 'ok' ? '#6ee7b7' : '#fca5a5',
              }}
            >
              {pgMsg.text}
            </div>
          )}
        </div>

        <button className="btn-secondary" onClick={onClose} style={{ padding: '10px 14px' }}>
          Done
        </button>
      </div>
    </div>
  );
};
