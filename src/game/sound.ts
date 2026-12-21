// Upgraded Web Audio API Sound & Cozy Lo-Fi Cafe Background Music Engine
// Zero external MP3 dependencies — works 100% offline inside Capacitor Android!

const AUDIO_PREFS_KEY = 'buns_n_roses_audio_prefs_v1';

interface AudioPrefs {
  sfxEnabled: boolean;
  sfxVolume: number;
  musicEnabled: boolean;
  musicVolume: number;
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private musicTimer: number | null = null;
  private beatIndex = 0;
  private masterMusicGain: GainNode | null = null;
  private masterSfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  public enabled = true; // legacy alias for sfxEnabled
  public sfxEnabled = true;
  public sfxVolume = 0.85;
  public musicEnabled = true;
  public musicVolume = 0.35;
  public isNightMood = false;

  constructor() {
    this.loadPrefs();
  }

  private loadPrefs(): void {
    try {
      const raw = localStorage.getItem(AUDIO_PREFS_KEY);
      if (!raw) return;
      const p = JSON.parse(raw) as Partial<AudioPrefs>;
      if (typeof p.sfxEnabled === 'boolean') this.sfxEnabled = p.sfxEnabled;
      if (typeof p.sfxVolume === 'number') this.sfxVolume = p.sfxVolume;
      if (typeof p.musicEnabled === 'boolean') this.musicEnabled = p.musicEnabled;
      if (typeof p.musicVolume === 'number') this.musicVolume = p.musicVolume;
      this.enabled = this.sfxEnabled;
    } catch {
      // ignore
    }
  }

  private savePrefs(): void {
    try {
      const prefs: AudioPrefs = {
        sfxEnabled: this.sfxEnabled,
        sfxVolume: this.sfxVolume,
        musicEnabled: this.musicEnabled,
        musicVolume: this.musicVolume,
      };
      localStorage.setItem(AUDIO_PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // ignore
    }
  }

  private ensure(): AudioContext | null {
    if (!this.ctx && typeof window !== 'undefined') {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
        this.masterMusicGain = this.ctx.createGain();
        this.masterMusicGain.gain.value = this.musicEnabled ? this.musicVolume * 0.45 : 0;
        this.masterMusicGain.connect(this.ctx.destination);

        this.masterSfxGain = this.ctx.createGain();
        this.masterSfxGain.gain.value = this.sfxEnabled ? this.sfxVolume : 0;
        this.masterSfxGain.connect(this.ctx.destination);

        // Pre-build short noise buffer for sponge wipe / shaker percussion
        const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.3, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        this.noiseBuffer = buf;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private syncGains(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (this.masterMusicGain) {
      this.masterMusicGain.gain.setTargetAtTime(
        this.musicEnabled ? this.musicVolume * 0.45 : 0,
        t,
        0.08
      );
    }
    if (this.masterSfxGain) {
      this.masterSfxGain.gain.setTargetAtTime(this.sfxEnabled ? this.sfxVolume : 0, t, 0.04);
    }
  }

  public setSfxEnabled(v: boolean): void {
    this.sfxEnabled = v;
    this.enabled = v;
    this.syncGains();
    this.savePrefs();
  }

  public setSfxVolume(v: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, v));
    this.syncGains();
    this.savePrefs();
  }

  public setMusicEnabled(v: boolean): void {
    this.musicEnabled = v;
    this.syncGains();
    this.savePrefs();
    if (v) this.startMusic();
    else this.stopMusic();
  }

  public setMusicVolume(v: number): void {
    this.musicVolume = Math.max(0, Math.min(1, v));
    this.syncGains();
    this.savePrefs();
  }

  public unlock(): void {
    this.ensure();
    if (this.musicEnabled) this.startMusic();
  }

  // ============ COZY LO-FI CAFE BACKGROUND MUSIC ============
  public startMusic(): void {
    if (this.musicTimer !== null || !this.musicEnabled) return;
    this.ensure();
    // Gentle 88 BPM lo-fi groove (quarter beat = ~682ms)
    this.musicTimer = window.setInterval(() => {
      if (!this.musicEnabled || !this.ctx || this.ctx.state !== 'running') return;
      this.playMusicBeat(this.beatIndex);
      this.beatIndex = (this.beatIndex + 1) % 16;
    }, 680);
  }

  public stopMusic(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private playMusicBeat(beat: number): void {
    const ctx = this.ctx;
    const out = this.masterMusicGain;
    if (!ctx || !out) return;
    const t = ctx.currentTime;

    // Warm jazz chord progression: Fmaj7 -> Em7 -> Dm7 -> Cmaj7 (shifts slightly mellow at night!)
    const dayChords = [
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [164.81, 196.0, 246.94, 293.66], // Em7
      [146.83, 174.61, 220.0, 261.63], // Dm7
      [130.81, 164.81, 196.0, 246.94], // Cmaj7
    ];
    const nightChords = [
      [130.81, 155.56, 196.0, 233.08], // Cm7
      [116.54, 146.83, 174.61, 220.0], // Bbmaj7
      [110.0, 130.81, 164.81, 196.0],  // Am7
      [146.83, 174.61, 220.0, 261.63], // Dm7
    ];
    const chords = this.isNightMood ? nightChords : dayChords;
    const barIdx = Math.floor(beat / 4);
    const sub = beat % 4;
    const chord = chords[barIdx];

    // Play warm Rhodes electric piano pad on beat 1 of each bar
    if (sub === 0) {
      chord.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const lp = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t + idx * 0.03);
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(this.isNightMood ? 680 : 920, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.075, t + 0.08 + idx * 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 2.5);
        osc.connect(lp);
        lp.connect(g);
        g.connect(out);
        osc.start(t + idx * 0.03);
        osc.stop(t + 2.6);
      });
    }

    // Soft plucked bass root on beats 0 & 2
    if (sub === 0 || sub === 2) {
      const bOsc = ctx.createOscillator();
      const bG = ctx.createGain();
      bOsc.type = 'sine';
      bOsc.frequency.setValueAtTime(chord[0] / 2, t);
      bG.gain.setValueAtTime(0.001, t);
      bG.gain.linearRampToValueAtTime(0.14, t + 0.02);
      bG.gain.exponentialRampToValueAtTime(0.001, t + 0.52);
      bOsc.connect(bG);
      bG.connect(out);
      bOsc.start(t);
      bOsc.stop(t + 0.55);
    }

    // Delicate lo-fi melody sparkle on occasional off-beats
    if ((sub === 1 || sub === 3) && Math.random() < 0.55) {
      const note = chord[Math.floor(Math.random() * chord.length)] * 2;
      const mOsc = ctx.createOscillator();
      const mG = ctx.createGain();
      mOsc.type = 'sine';
      mOsc.frequency.setValueAtTime(note, t);
      mG.gain.setValueAtTime(0.0001, t);
      mG.gain.linearRampToValueAtTime(0.055, t + 0.02);
      mG.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);
      mOsc.connect(mG);
      mG.connect(out);
      mOsc.start(t);
      mOsc.stop(t + 0.7);
    }

    // Subtle brushed café shaker on beats 1 & 3
    if (this.noiseBuffer && (sub === 1 || sub === 3)) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(4200, t);
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.028, t);
      sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
      src.connect(hp);
      hp.connect(sg);
      sg.connect(out);
      src.start(t);
      src.stop(t + 0.09);
    }
  }

  // ============ RICH MULTI-LAYERED SFX ============
  private tone(
    freq: number,
    dur: number,
    type: OscillatorType = 'sine',
    gainVal = 0.08,
    delay = 0,
    slideTo?: number
  ) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensure();
    const out = this.masterSfxGain;
    if (!ctx || !out) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gainVal, t + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  private noiseBurst(dur: number, filterFreq: number, gainVal = 0.06, delay = 0) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensure();
    const out = this.masterSfxGain;
    if (!ctx || !out || !this.noiseBuffer) return;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(filterFreq, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gainVal, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp);
    bp.connect(g);
    g.connect(out);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  public click() {
    this.tone(540, 0.045, 'triangle', 0.08, 0, 720);
  }

  public customerArrive() {
    // Cozy shop-door chime!
    this.tone(783.99, 0.16, 'sine', 0.07, 0);
    this.tone(1046.5, 0.24, 'sine', 0.06, 0.08);
    this.tone(1567.98, 0.28, 'sine', 0.03, 0.12);
  }

  public orderBell() {
    // Crisp brass counter service bell!
    this.tone(1046.5, 0.28, 'sine', 0.1, 0);
    this.tone(2093.0, 0.2, 'sine', 0.045, 0);
    this.tone(3135.96, 0.14, 'sine', 0.02, 0);
  }

  public kotPrint() {
    // Thermal printer rattle + paper tear swoosh!
    for (let i = 0; i < 6; i++) {
      this.tone(260 + (i % 2) * 90, 0.038, 'square', 0.03, i * 0.05);
    }
    this.noiseBurst(0.12, 2400, 0.07, 0.31);
    this.tone(880, 0.14, 'sine', 0.06, 0.38);
  }

  public cashRegister() {
    // Satisfying metallic ka-ching!
    this.tone(987.77, 0.1, 'triangle', 0.1, 0);
    this.tone(1318.51, 0.24, 'sine', 0.11, 0.06);
    this.tone(1975.53, 0.38, 'sine', 0.07, 0.11);
    this.noiseBurst(0.08, 3500, 0.04, 0.01);
  }

  public upiSuccess() {
    // Crisp PineLabs / GPay-style positive double chime!
    this.tone(659.25, 0.14, 'sine', 0.11, 0);
    this.tone(987.77, 0.22, 'sine', 0.12, 0.09);
    this.tone(1318.51, 0.36, 'sine', 0.1, 0.18);
  }

  public cardInsert() {
    this.noiseBurst(0.08, 1200, 0.05, 0);
    this.tone(420, 0.09, 'triangle', 0.08, 0.04, 620);
  }

  public beep() {
    this.tone(1180, 0.05, 'sine', 0.06, 0);
  }

  public error() {
    this.tone(240, 0.13, 'sawtooth', 0.065, 0, 175);
    this.tone(190, 0.18, 'sawtooth', 0.055, 0.11, 145);
  }

  public serve() {
    this.tone(523.25, 0.1, 'triangle', 0.09, 0);
    this.tone(659.25, 0.12, 'triangle', 0.09, 0.055);
    this.tone(783.99, 0.2, 'sine', 0.09, 0.11);
  }

  public clean() {
    // Crisp sponge swoosh + sparkle ping!
    this.noiseBurst(0.14, 1800, 0.065, 0);
    this.tone(880, 0.12, 'sine', 0.07, 0.09, 1320);
  }

  public trash() {
    this.tone(185, 0.12, 'triangle', 0.1, 0, 88);
    this.noiseBurst(0.09, 900, 0.06, 0.03);
  }

  public upgrade() {
    this.tone(523.25, 0.12, 'triangle', 0.1, 0);
    this.tone(659.25, 0.12, 'triangle', 0.1, 0.08);
    this.tone(783.99, 0.14, 'triangle', 0.1, 0.16);
    this.tone(1046.5, 0.36, 'sine', 0.12, 0.24);
  }

  public salaryDay() {
    this.tone(392, 0.16, 'triangle', 0.09, 0);
    this.tone(493.88, 0.16, 'triangle', 0.09, 0.12);
    this.tone(587.33, 0.16, 'triangle', 0.09, 0.24);
    this.tone(783.99, 0.38, 'sine', 0.11, 0.36);
  }

  public levelUp() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((n, i) => {
      this.tone(n, i === notes.length - 1 ? 0.55 : 0.14, 'triangle', 0.12, i * 0.08);
      this.tone(n * 1.5, 0.18, 'sine', 0.04, i * 0.08 + 0.03);
    });
  }
}

export const sound = new SoundEngine();
