/**
 * All sound in ECHOBORN is synthesised at runtime with WebAudio: original, zero
 * download, and easy to keep stylistically coherent.
 */
type Wave = OscillatorType;

export type MusicTrack = 'grove' | 'crossing' | 'refuge' | 'expedition' | 'archivist' | 'theme' | 'memory';

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

export class Audio {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private sfxBus!: GainNode;
  private musicBus!: GainNode;
  private combatBus!: GainNode;
  private delayIn!: GainNode;
  private noise!: AudioBuffer;
  private last = new Map<string, number>();
  private sfxVol = 0.8;
  private musicVol = 0.6;
  private platformMuted = false;
  private paused = false;
  private seqTimer: number | null = null;
  private nextNoteTime = 0;
  private step = 0;
  private intensity = 0;
  private targetIntensity = 0;
  private track: MusicTrack | 'none' = 'none';
  /** Music cut (the prologue's Fracture): the sequencer keeps time but plays nothing. */
  private silent = false;
  private eighth = 0.3;
  /** Archivist fight: 0 none, 1 mysterious, 2 percussion, 3 the main theme transformed. */
  private bossPhase = 0;
  private pendingBossPhase = 0;
  private bossBus!: GainNode;
  /** Listener position for panning (camera centre). */
  listener = { x: 0, y: 0 };

  constructor() {
    const unlock = () => this.unlock();
    for (const ev of ['pointerdown', 'touchend', 'keydown', 'click']) window.addEventListener(ev, unlock, { capture: true });
  }

  get ready(): boolean {
    return !!this.ctx && this.ctx.state === 'running';
  }

  /** Must run inside a user gesture (iOS). Safe to call repeatedly. */
  unlock(): void {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.build();
      }
      if (this.ctx.state === 'suspended' && !this.paused) void this.ctx.resume();
    } catch {
      /* audio unavailable: the game stays fully playable */
    }
  }

  private build(): void {
    const c = this.ctx!;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    this.master = c.createGain();
    this.master.connect(comp).connect(c.destination);
    this.sfxBus = c.createGain();
    this.sfxBus.connect(this.master);
    this.musicBus = c.createGain();
    this.musicBus.connect(this.master);
    this.combatBus = c.createGain();
    this.combatBus.gain.value = 0;
    this.combatBus.connect(this.musicBus);
    this.bossBus = c.createGain();
    this.bossBus.gain.value = 0;
    this.bossBus.connect(this.musicBus);
    // a soft feedback delay for the lead line
    this.delayIn = c.createGain();
    const delay = c.createDelay(1);
    delay.delayTime.value = 0.32;
    const fb = c.createGain();
    fb.gain.value = 0.32;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2200;
    const wet = c.createGain();
    wet.gain.value = 0.35;
    this.delayIn.connect(delay);
    delay.connect(lp).connect(fb).connect(delay);
    lp.connect(wet).connect(this.musicBus);
    const len = c.sampleRate;
    this.noise = c.createBuffer(1, len, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.applyVolumes();
    if (this.track !== 'none') this.startSequencer();
  }

  setVolumes(music: number, sfx: number): void {
    this.musicVol = music;
    this.sfxVol = sfx;
    this.applyVolumes();
  }

  setPlatformMuted(m: boolean): void {
    this.platformMuted = m;
    this.applyVolumes();
  }

  /** Pause (ads, app in background, pause menu with audio off). */
  setPaused(p: boolean): void {
    this.paused = p;
    if (!this.ctx) return;
    if (p) void this.ctx.suspend();
    else void this.ctx.resume();
  }

  private applyVolumes(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const m = this.platformMuted ? 0 : 1;
    this.master.gain.setTargetAtTime(m, t, 0.02);
    this.sfxBus.gain.setTargetAtTime(this.sfxVol * 0.9, t, 0.02);
    this.musicBus.gain.setTargetAtTime(this.musicVol * 0.55, t, 0.05);
  }

  /** Sets the Archivist music level; the change lands on the next bar line, never mid-phrase. */
  setBossPhase(p: number): void {
    this.pendingBossPhase = p;
  }

  /** 0 = exploration, 1 = full combat layer. */
  setIntensity(v: number): void {
    this.targetIntensity = v;
  }

  // ------------------------------------------------------------ voices

  private tone(type: Wave, f0: number, f1: number, dur: number, vol: number, when = 0, pan = 0, bus?: AudioNode): void {
    const c = this.ctx!;
    const t = c.currentTime + when;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const p = c.createStereoPanner();
    p.pan.value = pan;
    o.connect(g).connect(p).connect(bus ?? this.sfxBus);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private hiss(dur: number, vol: number, type: BiquadFilterType, f0: number, f1: number, when = 0, pan = 0, q = 1, bus?: AudioNode): void {
    const c = this.ctx!;
    const t = c.currentTime + when;
    const s = c.createBufferSource();
    s.buffer = this.noise;
    s.loop = dur > 0.45; // long textures (wind) loop the one-second noise
    const f = c.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const p = c.createStereoPanner();
    p.pan.value = pan;
    s.connect(f).connect(g).connect(p).connect(bus ?? this.sfxBus);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.05);
  }

  /** Plays a named effect. World position (optional) drives pan and distance. */
  play(id: string, x?: number, y?: number): void {
    if (!this.ready || this.paused) return;
    const now = performance.now();
    const minGap = id === 'hit' || id === 'slash' ? 25 : 45;
    if (now - (this.last.get(id) ?? 0) < minGap) return;
    this.last.set(id, now);
    let pan = 0;
    let v = 1;
    if (x !== undefined && y !== undefined) {
      const dx = x - this.listener.x;
      const dy = y - this.listener.y;
      pan = Math.max(-0.7, Math.min(0.7, dx / 220));
      v = Math.max(0.25, 1 - Math.hypot(dx, dy) / 420);
    }
    const r = 0.94 + Math.random() * 0.12; // tiny pitch variation keeps repeats lively
    switch (id) {
      case 'slash':
        this.hiss(0.09, 0.32 * v, 'bandpass', 3800 * r, 1300, 0, pan, 2);
        this.tone('triangle', 900 * r, 500, 0.05, 0.06 * v, 0, pan);
        break;
      case 'slashHeavy':
        this.hiss(0.16, 0.42 * v, 'bandpass', 2600 * r, 700, 0, pan, 1.5);
        this.tone('triangle', 520 * r, 220, 0.12, 0.1 * v, 0, pan);
        break;
      case 'ghostSlash':
        this.hiss(0.12, 0.16 * v, 'bandpass', 2400, 900, 0, pan, 4);
        this.tone('sine', 1320 * r, 990, 0.18, 0.05 * v, 0, pan);
        break;
      case 'hit':
        this.tone('square', 190 * r, 60, 0.08, 0.16 * v, 0, pan);
        this.hiss(0.04, 0.25 * v, 'highpass', 2500, 1500, 0, pan);
        break;
      case 'hurt':
        this.tone('sawtooth', 420, 140, 0.22, 0.14, 0, 0);
        this.hiss(0.1, 0.2, 'lowpass', 1800, 400);
        break;
      case 'death':
        [0, 0.12, 0.24, 0.4].forEach((w, i) => this.tone('triangle', mtof(69 - i * 5), mtof(66 - i * 5), 0.25, 0.12, w));
        break;
      case 'dodge':
        this.hiss(0.16, 0.22, 'highpass', 900, 4200, 0, 0, 0.8);
        break;
      case 'denied':
        this.tone('square', 160, 150, 0.06, 0.07);
        this.tone('square', 130, 120, 0.08, 0.07, 0.07);
        break;
      case 'emberThrow':
        this.tone('triangle', 300 * r, 640, 0.14, 0.1 * v, 0, pan);
        break;
      case 'seedLand':
        this.tone('square', 1400, 1200, 0.03, 0.05 * v, 0, pan);
        this.tone('square', 1400, 1200, 0.03, 0.04 * v, 0.2, pan);
        break;
      case 'burst':
        this.hiss(0.45, 0.5 * v, 'lowpass', 1600, 160, 0, pan);
        this.tone('sine', 110, 38, 0.35, 0.4 * v, 0, pan);
        break;
      case 'burstSmall':
        this.hiss(0.22, 0.3 * v, 'lowpass', 2200, 300, 0, pan);
        this.tone('sine', 160, 60, 0.18, 0.2 * v, 0, pan);
        break;
      case 'blink':
        this.tone('sine', 420, 1700, 0.14, 0.14 * v, 0, pan);
        this.tone('triangle', 2100, 2600, 0.12, 0.05 * v, 0.06, pan);
        break;
      case 'pulse':
        this.tone('sine', 150, 40, 0.38, 0.38 * v, 0, pan);
        this.hiss(0.3, 0.25 * v, 'lowpass', 900, 200, 0, pan);
        break;
      case 'pulseSmall':
        this.tone('sine', 200, 70, 0.2, 0.22 * v, 0, pan);
        break;
      case 'mirror':
        [72, 76, 79, 84].forEach((m, i) => this.tone('sine', mtof(m) * 1.003, mtof(m), 0.7, 0.06, i * 0.05));
        break;
      case 'phantom':
        this.tone('sine', 1760 * r, 1320, 0.25, 0.07 * v, 0, pan);
        this.hiss(0.08, 0.12 * v, 'bandpass', 3000, 1800, 0, pan, 3);
        break;
      case 'reflect':
        this.tone('square', 1800, 2400, 0.08, 0.08 * v, 0, pan);
        break;
      case 'spawn':
        this.tone('sine', 220, 880, 0.4, 0.1, 0);
        this.tone('triangle', 330, 1100, 0.4, 0.05, 0.05);
        break;
      case 'enemyDie':
        this.hiss(0.18, 0.28 * v, 'bandpass', 1800, 500, 0, pan, 1);
        this.tone('triangle', 600 * r, 120, 0.2, 0.12 * v, 0, pan);
        break;
      case 'skitterTele':
        for (let i = 0; i < 4; i++) this.tone('square', 1300, 1250, 0.02, 0.05 * v, i * 0.07, pan);
        break;
      case 'emberTele':
        this.hiss(0.5, 0.12 * v, 'bandpass', 600, 2400, 0, pan, 3);
        break;
      case 'thudTele':
        this.tone('sawtooth', 70, 90, 0.5, 0.12 * v, 0, pan);
        break;
      case 'lunge':
        this.hiss(0.14, 0.2 * v, 'bandpass', 1500, 3500, 0, pan, 1);
        break;
      case 'charge':
        this.hiss(0.6, 0.25 * v, 'lowpass', 500, 300, 0, pan);
        break;
      case 'thud':
        this.tone('sine', 90, 30, 0.4, 0.5 * v, 0, pan);
        this.hiss(0.2, 0.3 * v, 'lowpass', 800, 100, 0, pan);
        break;
      case 'tink':
        this.tone('square', 2200 * r, 2000, 0.05, 0.06 * v, 0, pan);
        break;
      case 'burn':
        for (let i = 0; i < 6; i++) this.hiss(0.05, 0.15 * v, 'highpass', 3000, 2000, i * 0.06 + Math.random() * 0.03, pan);
        this.hiss(0.6, 0.15 * v, 'lowpass', 1200, 300, 0, pan);
        break;
      case 'rumble':
        this.hiss(0.4, 0.3 * v, 'lowpass', 300, 120, 0, pan);
        break;
      case 'plateOn':
        this.tone('square', 600, 600, 0.04, 0.06, 0, pan);
        this.tone('square', 900, 900, 0.05, 0.06, 0.05, pan);
        break;
      case 'plateOff':
        this.tone('square', 500, 500, 0.04, 0.04, 0, pan);
        break;
      case 'solve':
        [67, 71, 74, 79].forEach((m, i) => this.tone('triangle', mtof(m), mtof(m), 0.3, 0.1, i * 0.08));
        break;
      case 'shrine':
        [64, 71, 76, 83].forEach((m, i) => this.tone('sine', mtof(m), mtof(m), 1.1, 0.07, i * 0.12));
        break;
      case 'lantern':
        [72, 79].forEach((m, i) => this.tone('triangle', mtof(m), mtof(m), 0.6, 0.08, i * 0.1));
        break;
      case 'mote':
        this.tone('sine', 900, 1500, 0.12, 0.08);
        break;
      case 'echoGained':
        [62, 66, 69, 74, 78].forEach((m, i) => this.tone('triangle', mtof(m), mtof(m), 0.35, 0.1, i * 0.07));
        break;
      case 'fusion':
        [50, 57, 62, 66, 69, 74].forEach((m, i) => this.tone(i < 2 ? 'triangle' : 'sine', mtof(m), mtof(m), 1.4, 0.08, i * 0.06));
        this.hiss(1, 0.08, 'bandpass', 800, 5000, 0, 0, 2);
        break;
      case 'rift':
        this.tone('sawtooth', 55, 40, 1.4, 0.18);
        this.tone('sine', 880, 220, 1.2, 0.06);
        this.hiss(1.2, 0.3, 'bandpass', 300, 2400, 0, 0, 1);
        break;
      case 'thorn':
        this.hiss(0.18, 0.3 * v, 'bandpass', 2600, 900, 0, pan, 3);
        for (let i = 0; i < 4; i++) this.tone('square', 900 + i * 170, 600, 0.05, 0.05 * v, i * 0.03, pan);
        break;
      case 'thornSmall':
        this.hiss(0.1, 0.16 * v, 'bandpass', 3000, 1400, 0, pan, 3);
        break;
      case 'chainThrow':
        this.hiss(0.12, 0.2 * v, 'highpass', 2000, 5000, 0, pan);
        break;
      case 'chain':
        for (let i = 0; i < 3; i++) this.tone('square', 1500 - i * 200, 1300 - i * 200, 0.04, 0.06 * v, i * 0.04, pan);
        this.tone('sine', 120, 60, 0.2, 0.2 * v, 0, pan);
        break;
      case 'orbit':
        [79, 83, 86].forEach((m, i) => this.tone('sine', mtof(m), mtof(m + 2), 0.35, 0.05, i * 0.05, pan));
        break;
      case 'orbitSmall':
        this.tone('sine', mtof(84), mtof(86), 0.2, 0.04 * v, 0, pan);
        break;
      case 'discThrow':
        this.tone('triangle', 700, 1400, 0.18, 0.08 * v, 0, pan);
        this.hiss(0.15, 0.12 * v, 'bandpass', 1500, 3000, 0, pan, 2);
        break;
      case 'discTurn':
        this.tone('triangle', 1400, 700, 0.15, 0.07 * v, 0, pan);
        break;
      case 'rewind':
        [84, 79, 76, 72].forEach((m, i) => this.tone('sine', mtof(m), mtof(m), 0.12, 0.06 * v, i * 0.05, pan));
        break;
      case 'phaseMark':
        this.tone('sine', 300, 900, 0.5, 0.06 * v, 0, pan);
        break;
      case 'phase':
        this.tone('sine', 1800, 500, 0.12, 0.1 * v, 0, pan);
        break;
      case 'attune':
        [60, 67, 72].forEach((m, i) => this.tone('square', mtof(m), mtof(m), 0.4, 0.05, i * 0.08, pan));
        break;
      case 'wardenTele':
        this.tone('sawtooth', 160, 320, 0.4, 0.07 * v, 0, pan);
        break;
      case 'beam':
        this.tone('sawtooth', 900, 300, 0.25, 0.12 * v, 0, pan);
        this.hiss(0.2, 0.2 * v, 'highpass', 3000, 1500, 0, pan);
        break;
      case 'shards':
        for (let i = 0; i < 5; i++) this.tone('square', 2000 + i * 150, 1700, 0.04, 0.04 * v, i * 0.02, pan);
        break;
      case 'rootsTele':
        this.hiss(0.8, 0.12 * v, 'lowpass', 200, 500, 0, pan);
        break;
      case 'roots':
        this.hiss(0.25, 0.3 * v, 'lowpass', 900, 200, 0, pan);
        this.tone('square', 140, 60, 0.15, 0.1 * v, 0, pan);
        break;
      case 'bossIntro':
        [40, 47, 52, 55].forEach((m, i) => this.tone('sawtooth', mtof(m), mtof(m), 1.6, 0.05, i * 0.15));
        this.tone('sine', 60, 40, 1.5, 0.3);
        break;
      case 'bossPhase':
        this.tone('sawtooth', 220, 55, 0.9, 0.15, 0, pan);
        this.hiss(0.9, 0.3, 'bandpass', 400, 2400, 0, pan, 1);
        break;
      case 'bossCharge':
        this.tone('sawtooth', 60, 130, 1.6, 0.12, 0, pan);
        break;
      case 'bossDie':
        [64, 67, 71, 76, 79].forEach((m, i) => this.tone('triangle', mtof(m), mtof(m), 0.9, 0.09, i * 0.12));
        this.hiss(1.2, 0.3, 'lowpass', 2000, 100);
        break;
      case 'collapse':
        this.hiss(1, 0.4, 'lowpass', 600, 60, 0, pan);
        this.tone('sine', 80, 30, 0.8, 0.3, 0, pan);
        break;
      case 'lever':
        this.tone('square', 300, 200, 0.08, 0.08, 0, pan);
        this.tone('square', 500, 500, 0.06, 0.06, 0.1, pan);
        break;
      case 'upgrade':
        [67, 71, 74, 79, 83].forEach((m, i) => this.tone('sine', mtof(m), mtof(m), 0.6, 0.08, i * 0.08));
        break;
      case 'transition':
        this.tone('sine', 200, 1200, 0.6, 0.08);
        this.hiss(0.6, 0.15, 'bandpass', 300, 3000, 0, 0, 1);
        break;
      case 'ui':
        this.tone('square', 1100, 1100, 0.025, 0.03);
        break;
      case 'uiOk':
        this.tone('triangle', 880, 1320, 0.08, 0.06);
        break;
      case 'unlock':
        // a bright rising arpeggio with a glassy tail: the Heart answers
        [72, 76, 79, 84, 88].forEach((m, i) => this.tone('triangle', mtof(m), mtof(m), 0.5, 0.07, i * 0.06));
        this.tone('sine', mtof(96), mtof(96), 1.2, 0.03, 0.32);
        break;
      case 'shard':
        this.tone('sine', mtof(88), mtof(91), 0.18, 0.06);
        this.tone('triangle', mtof(95), mtof(95), 0.25, 0.03, 0.05);
        break;
      case 'victory':
        // a short fanfare (I - IV - V - I in D)
        [
          [62, 66, 69],
          [67, 71, 74],
          [69, 73, 76],
          [74, 78, 81],
        ].forEach((ch, i) => ch.forEach((m) => this.tone(i === 3 ? 'triangle' : 'square', mtof(m), mtof(m), i === 3 ? 1.4 : 0.22, i === 3 ? 0.06 : 0.035, i * 0.2)));
        break;
      case 'rec':
        // the Archivist starts recording: a low click and a rising sine
        this.tone('square', 90, 90, 0.04, 0.08);
        this.tone('sine', 220, 660, 0.5, 0.05, 0.05);
        break;
      case 'replay':
        this.tone('sawtooth', 660, 220, 0.5, 0.04);
        this.hiss(0.4, 0.06, 'bandpass', 2400, 600, 0, 0, 2);
        break;
      case 'backlash':
        this.tone('sine', 140, 40, 0.6, 0.35);
        this.hiss(0.5, 0.2, 'bandpass', 3000, 300, 0, 0, 1);
        [79, 74, 70].forEach((m, i) => this.tone('triangle', mtof(m), mtof(m), 0.3, 0.06, 0.05 + i * 0.07));
        break;
      case 'bell': {
        // a bronze bell: inharmonic partials, long decay
        const b = 392;
        this.tone('sine', b, b, 2.8, 0.11 * v, 0, pan);
        this.tone('sine', b * 2.0, b * 2.0, 2.0, 0.05 * v, 0, pan);
        this.tone('sine', b * 2.76, b * 2.76, 1.3, 0.035 * v, 0, pan);
        this.tone('triangle', b * 5.4, b * 5.4, 0.5, 0.018 * v, 0, pan);
        break;
      }
      case 'freeze':
        // time stops: a glassy fall and a breath of air drawn in
        this.tone('sine', 2093, 1397, 0.9, 0.05, 0, 0);
        this.tone('triangle', 3136, 3136, 0.5, 0.025, 0.04, 0.2);
        this.hiss(0.7, 0.05, 'highpass', 9000, 4000, 0, 0, 1);
        this.tone('sine', 70, 40, 0.6, 0.18, 0, 0);
        break;
      case 'wind':
        this.hiss(3.2, 0.06, 'bandpass', 380, 900, 0, -0.4, 1.4);
        this.hiss(2.8, 0.045, 'bandpass', 760, 320, 0.5, 0.4, 1.6);
        break;
      case 'memory':
        // an Echo Memory opens: a soft rising shimmer
        [76, 79, 83, 88].forEach((m, i) => this.tone('sine', mtof(m), mtof(m), 1.4, 0.03, i * 0.09, i % 2 ? 0.3 : -0.3));
        this.hiss(1.2, 0.03, 'bandpass', 3000, 6000, 0, 0, 3);
        break;
      case 'talk':
        this.tone('triangle', 660, 620, 0.05, 0.02, 0, 0);
        break;
      case 'erasure':
        this.tone('sawtooth', 50, 30, 2.2, 0.1);
        this.hiss(2.2, 0.08, 'lowpass', 600, 120, 0, 0, 1);
        break;
      // ---------------------------------------------------------- Phase 7
      case 'laugh':
        // a child's laugh: three quick rising chirps
        [0, 0.13, 0.25].forEach((w, i) => this.tone('triangle', 620 + i * 60, 900 + i * 80, 0.1, 0.05 * v, w, pan));
        break;
      case 'cup':
        this.tone('sine', 2400, 2350, 0.25, 0.05 * v, 0, pan);
        this.tone('sine', 3700, 3650, 0.15, 0.025 * v, 0.01, pan);
        break;
      case 'pop':
        this.tone('sine', 300, 900, 0.09, 0.12 * v, 0, pan);
        this.tone('square', 1200, 1600, 0.05, 0.03 * v, 0.06, pan);
        break;
      case 'crack':
        this.hiss(0.35, 0.18 * v, 'highpass', 4000, 1500, 0, pan, 1);
        this.tone('sine', 1800, 300, 0.4, 0.06 * v, 0, pan);
        break;
      case 'drawer':
        this.hiss(0.3, 0.08 * v, 'bandpass', 700, 400, 0, pan, 2);
        this.tone('square', 90, 70, 0.05, 0.05 * v, 0.28, pan);
        break;
      case 'stoneSlide':
        this.hiss(1.1, 0.12 * v, 'lowpass', 500, 160, 0, pan, 1);
        this.tone('sine', 55, 45, 1, 0.12 * v, 0, pan);
        break;
      case 'chime':
        [88, 91, 95].forEach((m, i) => this.tone('sine', mtof(m), mtof(m), 0.9, 0.03 * v, i * 0.05, pan));
        break;
      case 'bellflower':
        this.tone('triangle', mtof(84), mtof(84), 0.5, 0.05 * v, 0, pan);
        this.tone('sine', mtof(91), mtof(91), 0.4, 0.03 * v, 0.02, pan);
        break;
      case 'acorn':
        this.tone('square', 700, 500, 0.04, 0.05 * v, 0, pan);
        this.tone('square', 650, 480, 0.04, 0.04 * v, 0.11, pan);
        break;
      case 'puff':
        this.hiss(0.25, 0.08 * v, 'lowpass', 1200, 300, 0, pan, 1);
        break;
      case 'wisp':
        [96, 100, 103].forEach((m, i) => this.tone('sine', mtof(m), mtof(m), 0.4, 0.02 * v, i * 0.08, pan));
        break;
      case 'snore':
        this.hiss(0.9, 0.05 * v, 'lowpass', 300, 200, 0, pan, 4);
        break;
      case 'sneeze':
        this.hiss(0.12, 0.08 * v, 'bandpass', 1500, 2500, 0, pan, 2);
        this.hiss(0.35, 0.16 * v, 'bandpass', 2500, 500, 0.2, pan, 1);
        break;
      case 'birds':
        for (let i = 0; i < 6; i++) this.hiss(0.08, 0.04 * v, 'bandpass', 1600, 900, i * 0.07, pan, 3);
        this.tone('triangle', 2600, 3200, 0.08, 0.02 * v, 0.1, pan);
        break;
      case 'creak':
        this.tone('sawtooth', 160, 120, 0.6, 0.025 * v, 0, pan);
        break;
      case 'hum':
        this.tone('sine', mtof(57), mtof(57), 1.4, 0.05 * v, 0, pan);
        this.tone('sine', mtof(64), mtof(64), 1.2, 0.03 * v, 0.1, pan);
        break;
      case 'tick':
        this.tone('square', 2000, 1800, 0.02, 0.03 * v, 0, pan);
        this.tone('square', 1700, 1500, 0.02, 0.03 * v, 0.5, pan);
        break;
      case 'rainStart':
        this.rain(true);
        break;
    }
  }

  /** One sung note (MIDI), the way the singing crystals sound. */
  note(midi: number, x?: number, y?: number): void {
    if (!this.ready || this.paused) return;
    let pan = 0;
    if (x !== undefined && y !== undefined) pan = Math.max(-0.7, Math.min(0.7, (x - this.listener.x) / 220));
    this.tone('sine', mtof(midi), mtof(midi), 1.6, 0.06, 0, pan);
    this.tone('triangle', mtof(midi + 12), mtof(midi + 12), 0.9, 0.02, 0.01, pan);
    // the game's signature: every note answers itself an octave below
    this.tone('sine', mtof(midi - 12), mtof(midi - 12), 1.2, 0.025, 0.36, pan);
  }

  /** A faraway note (the Ninefold Seal humming the Echo motif): volume and pan given by the caller. */
  far(midi: number, vol: number, pan: number): void {
    if (!this.ready || this.paused || vol <= 0.002) return;
    this.tone('sine', mtof(midi), mtof(midi), 1.4, vol, 0, pan);
    this.tone('sine', mtof(midi - 12), mtof(midi - 12), 1.1, vol * 0.4, 0.36, pan);
  }

  /** Short original tunes for Phase 7 events. */
  tune(kind: 'mushrooms' | 'heart' | 'singer'): void {
    if (!this.ready || this.paused) return;
    if (kind === 'mushrooms') {
      // a bouncy pentatonic dance (D major pentatonic), plucked
      const mel = [62, 66, 69, 66, 71, 69, 66, 62, 64, 66, 69, 74, 71, 69, 66, 69];
      mel.forEach((m, i) => {
        this.tone('triangle', mtof(m), mtof(m), 0.18, 0.05, i * 0.18);
        if (i % 2 === 0) this.tone('sine', mtof(m - 24), mtof(m - 24), 0.2, 0.06, i * 0.18);
      });
      return;
    }
    // the Echo motif (A D E F | E D), slow, over open fifths, with its echo voice
    const mot = kind === 'singer' ? [69, 74, 76, 77, 76, 74, 81] : [69, 74, 76, 77, 76, 74];
    mot.forEach((m, i) => {
      const w = i * 0.5;
      this.tone('sine', mtof(m), mtof(m), 1.1, 0.06, w);
      this.tone('sine', mtof(m - 12), mtof(m - 12), 0.9, 0.025, w + 0.37);
    });
    if (kind === 'heart') for (const [i, ch] of [[0, [50, 57, 62]], [4, [46, 53, 58]], [8, [48, 55, 60]]] as [number, number[]][]) for (const n of ch) this.tone('triangle', mtof(n), mtof(n), 2.2, 0.03, i * 0.5);
  }

  private rainNodes: { src: AudioBufferSourceNode; gain: GainNode } | null = null;

  /** A loop of soft rain (filtered noise) that fades in and out. */
  rain(on: boolean): void {
    const c = this.ctx;
    if (!c || !this.ready) return;
    const t = c.currentTime;
    if (on && !this.rainNodes) {
      const src = c.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2600;
      bp.Q.value = 0.6;
      const gain = c.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.09, t + 1.5);
      src.connect(bp).connect(gain).connect(this.sfxBus);
      src.start();
      this.rainNodes = { src, gain };
    } else if (!on && this.rainNodes) {
      const n = this.rainNodes;
      this.rainNodes = null;
      n.gain.gain.setTargetAtTime(0.0001, t, 1.2);
      n.src.stop(t + 5);
    }
  }

  // ------------------------------------------------------------ music

  /** Stops the music at once (a narrative cut); the next playTrack resumes. */
  stopMusic(): void {
    this.silent = true;
  }

  playTrack(t: MusicTrack): void {
    this.silent = false;
    if (t !== 'archivist') this.bossPhase = this.pendingBossPhase = 0;
    if (this.track !== t) this.step = 0;
    this.track = t;
    if (this.ctx) this.startSequencer();
  }

  private startSequencer(): void {
    if (this.seqTimer !== null || !this.ctx) return;
    this.nextNoteTime = this.ctx.currentTime + 0.1;
    this.seqTimer = window.setInterval(() => this.schedule(), 50);
  }

  private schedule(): void {
    const c = this.ctx;
    if (!c || this.paused || c.state !== 'running') return;
    this.intensity += (this.targetIntensity - this.intensity) * 0.05;
    this.combatBus.gain.setTargetAtTime(Math.min(1, this.intensity), c.currentTime, 0.3);
    // the Archivist's first phase keeps its drums low: tension that grows, not a wall of sound
    const bossLevel = this.track === 'archivist' && this.bossPhase === 1 ? 0.35 : 1;
    this.bossBus.gain.setTargetAtTime(Math.max(0, this.intensity - 1) * bossLevel, c.currentTime, 0.4);
    const eighth = 60 / (this.track === 'crossing' ? 84 : this.track in TRACKS ? TRACKS[this.track as keyof typeof TRACKS].bpm : 92) / 2;
    this.eighth = eighth;
    while (this.nextNoteTime < c.currentTime + 0.2) {
      if (this.step % 8 === 0) this.bossPhase = this.pendingBossPhase;
      if (!this.silent) this.playStep(this.step, this.nextNoteTime - c.currentTime, eighth);
      this.nextNoteTime += eighth;
      this.step = (this.step + 1) % 128; // 16 bars of 8 eighths
    }
  }

  private playStep(step: number, when: number, eighth = this.eighth): void {
    const t = this.track === 'none' ? 'grove' : this.track;
    if (t in TRACKS) return this.playTable(TRACKS[t as keyof typeof TRACKS], step, when, eighth);
    const bar = Math.floor(step / 8) % 8;
    const beat = step % 8;
    const crossing = this.track === 'crossing';
    // the Crossing: E phrygian colour, wider and colder voicings
    const CH = crossing
      ? [
          [52, 59, 64, 67],
          [53, 60, 64, 69],
          [50, 57, 62, 65],
          [52, 59, 62, 71],
        ]
      : [
          [50, 53, 57, 64],
          [46, 50, 53, 57],
          [48, 52, 55, 62],
          [45, 48, 52, 55],
        ];
    const ROOT = crossing ? [40, 41, 38, 40] : [38, 34, 36, 33];
    const chord = CH[bar % 4];
    const music = this.musicBus;
    // pad: soft chord at the start of each bar
    if (beat === 0) for (const n of chord) this.tone('triangle', mtof(n), mtof(n), 3.2, 0.035, when, 0, music);
    // bass
    if (beat === 0 || beat === 5) this.tone('sine', mtof(ROOT[bar % 4]), mtof(ROOT[bar % 4]), beat === 0 ? 1.2 : 0.5, 0.12, when, 0, music);
    // melody (second half of the 16-bar loop is livelier)
    const MEL = crossing
      ? [
          // the main theme with a flattened second: it never quite sits still
          [71, 0, 76, 0, 77, 79, 0, 0],
          [77, 0, 0, 76, 0, 0, 0, 0],
          [74, 0, 0, 77, 0, 76, 0, 74],
          [71, 0, 0, 0, 0, 0, 0, 0],
          [79, 0, 77, 0, 76, 0, 0, 77],
          [76, 0, 0, 72, 0, 0, 0, 0],
          [74, 0, 72, 0, 71, 0, 72, 0],
          [76, 0, 0, 0, 0, 0, 0, 0],
        ]
      : [
      // the main theme, quietly: A D E F, then E D
      [69, 0, 74, 0, 76, 77, 0, 0],
      [76, 0, 0, 74, 0, 0, 69, 0],
      [67, 0, 64, 0, 67, 69, 72, 0],
      [69, 0, 0, 0, 67, 0, 64, 0],
      [74, 0, 72, 0, 69, 0, 72, 74],
      [77, 0, 0, 74, 0, 72, 0, 0],
      [76, 0, 74, 0, 72, 0, 67, 0],
      [69, 0, 0, 0, 0, 0, 0, 0],
    ];
    const half = Math.floor(step / 64);
    const n = MEL[bar][beat];
    if (n && (half === 1 || bar < 4)) {
      const o = this.ctx!;
      const t = o.currentTime + when;
      const osc = o.createOscillator();
      osc.type = 'square';
      osc.frequency.value = mtof(n);
      const f = o.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 1400;
      const g = o.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.03, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      osc.connect(f).connect(g);
      g.connect(music);
      g.connect(this.delayIn);
      osc.start(t);
      osc.stop(t + 0.6);
    }
    // soft shaker
    if (beat % 2 === 1) this.hiss(0.04, 0.025, 'highpass', 7000, 6000, when, 0.2, 1, music);
    // combat layer: arpeggio + kick + snare (faded in by intensity)
    const cb = this.combatBus;
    const arp = [chord[0] + 12, chord[1] + 12, chord[2] + 12, chord[3] + 12];
    this.tone('square', mtof(arp[beat % 4]), mtof(arp[beat % 4]), 0.12, 0.02, when, beat % 2 ? 0.3 : -0.3, cb);
    if (beat % 4 === 0) this.tone('sine', 120, 40, 0.18, 0.3, when, 0, cb);
    if (beat % 4 === 2) this.hiss(0.12, 0.12, 'bandpass', 1800, 900, when, 0, 1, cb);
    // boss layer: a driving low ostinato and a heavy hit on every beat
    const bb = this.bossBus;
    this.tone('sawtooth', mtof(ROOT[bar % 4] + 12), mtof(ROOT[bar % 4] + 12), 0.1, 0.03, when, 0, bb);
    if (beat % 2 === 0) this.tone('sine', 90, 35, 0.25, 0.35, when, 0, bb);
    if (beat === 7) this.hiss(0.2, 0.15, 'bandpass', 900, 2400, when, 0, 2, bb);
  }

  /** One melody note (with its echo when the track asks for it). */
  private lead(tr: TrackDef, n: number, when: number, vol: number): void {
    const o = this.ctx!;
    const t = o.currentTime + when;
    const osc = o.createOscillator();
    osc.type = tr.lead;
    osc.frequency.value = mtof(n);
    const flt = o.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.value = tr.leadCut;
    const g = o.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + tr.leadLen);
    osc.connect(flt).connect(g);
    g.connect(this.musicBus);
    g.connect(this.delayIn);
    osc.start(t);
    osc.stop(t + tr.leadLen + 0.1);
  }

  /** Plays one eighth of a table-driven track. */
  private playTable(tr: TrackDef, step: number, when: number, eighth = this.eighth): void {
    const bar = Math.floor(step / 8) % 8;
    const beat = step % 8;
    const chord = tr.chords[bar % tr.chords.length];
    const root = tr.roots[bar % tr.roots.length];
    const music = this.musicBus;
    if (beat === 0) for (const n of chord) this.tone(tr.pad, mtof(n), mtof(n), tr.padLen, tr.padVol, when, 0, music);
    if (tr.bassBeats.includes(beat)) this.tone('sine', mtof(root), mtof(root), beat === 0 ? 1.1 : 0.45, 0.12, when, 0, music);
    // the Archivist's third phase turns its melody into the main theme
    const mel = this.track === 'archivist' && this.bossPhase >= 3 && tr.melody3 ? tr.melody3 : tr.melody;
    const n = mel[bar % mel.length][beat];
    if (n && (Math.floor(step / 64) === 1 || bar < tr.melodyBars)) {
      this.lead(tr, n, when, tr.leadVol);
      if (tr.echo) this.lead(tr, n - 12, when + eighth * 3, tr.leadVol * 0.38);
    }
    if (tr.shaker && beat % 2 === 1) this.hiss(0.04, 0.022, 'highpass', 7000, 6000, when, 0.2, 1, music);
    if (tr.pluck && beat % 2 === 0) this.tone('triangle', mtof(chord[(beat / 2) % chord.length] + 12), mtof(chord[(beat / 2) % chord.length] + 12), 0.18, 0.025, when, beat % 4 ? 0.3 : -0.3, music);
    // combat and boss layers, as for the other tracks
    const cb = this.combatBus;
    this.tone('square', mtof(chord[beat % chord.length] + 12), mtof(chord[beat % chord.length] + 12), 0.12, 0.02, when, beat % 2 ? 0.3 : -0.3, cb);
    if (beat % 4 === 0) this.tone('sine', 120, 40, 0.18, 0.3, when, 0, cb);
    if (beat % 4 === 2) this.hiss(0.12, 0.12, 'bandpass', 1800, 900, when, 0, 1, cb);
    const bb = this.bossBus;
    this.tone('sawtooth', mtof(root + 12), mtof(root + 12), 0.1, 0.03, when, 0, bb);
    if (beat % 2 === 0) this.tone('sine', 90, 35, 0.25, 0.35, when, 0, bb);
    if (beat === 7 || (t2(tr) && beat === 3)) this.hiss(0.2, 0.15, 'bandpass', 900, 2400, when, 0, 2, bb);
    // Archivist phase 2+: a driving snare and low toms join
    if (this.track === 'archivist' && this.bossPhase >= 2) {
      if (beat === 2 || beat === 6) this.hiss(0.14, 0.14, 'bandpass', 1600, 1200, when, 0, 1.2, bb);
      if (beat === 5) this.tone('sine', 140, 70, 0.22, 0.25, when, -0.3, bb);
      if (beat === 7) this.tone('sine', 110, 55, 0.22, 0.25, when, 0.3, bb);
    }
  }
}

const t2 = (tr: TrackDef) => tr.bpm > 100;

interface TrackDef {
  bpm: number;
  chords: number[][];
  roots: number[];
  melody: number[][];
  /** Bars of melody in the first half of the loop (the second half always plays it). */
  melodyBars: number;
  bassBeats: number[];
  pad: OscillatorType;
  padLen: number;
  padVol: number;
  lead: OscillatorType;
  leadCut: number;
  leadVol: number;
  leadLen: number;
  shaker: boolean;
  pluck: boolean;
  /** The melody answers itself: each note returns three eighths later, an octave lower. */
  echo?: boolean;
  /** A different melody for the Archivist's last phase (the main theme, transformed). */
  melody3?: number[][];
}

/** Original compositions, written as data. */
const TRACKS: Record<'refuge' | 'expedition' | 'archivist' | 'theme' | 'memory', TrackDef> = {
  // The Hollow Refuge: warm, slow, a lullaby in F major with a music-box lead
  refuge: {
    bpm: 72,
    chords: [
      [53, 57, 60, 64],
      [50, 53, 57, 60],
      [46, 50, 53, 58],
      [48, 52, 55, 60],
    ],
    roots: [41, 38, 34, 36],
    melody: [
      // the main theme in F: C F G A, then G F — home
      [72, 0, 77, 0, 79, 81, 0, 0],
      [79, 0, 0, 77, 0, 0, 0, 0],
      [70, 0, 72, 0, 74, 0, 70, 0],
      [72, 0, 0, 0, 0, 0, 0, 0],
      [77, 0, 76, 0, 74, 0, 72, 0],
      [69, 0, 0, 72, 0, 0, 0, 0],
      [70, 0, 74, 0, 72, 0, 70, 0],
      [69, 0, 0, 0, 0, 0, 0, 0],
    ],
    melodyBars: 4,
    bassBeats: [0, 4],
    pad: 'sine',
    padLen: 3.6,
    padVol: 0.04,
    lead: 'triangle',
    leadCut: 2400,
    leadVol: 0.035,
    leadLen: 0.9,
    shaker: false,
    pluck: true,
    echo: true,
  },
  // Expeditions: driving, D dorian, a restless square lead
  expedition: {
    bpm: 108,
    chords: [
      [50, 57, 60, 65],
      [48, 55, 59, 64],
      [46, 53, 57, 62],
      [48, 55, 60, 64],
    ],
    roots: [38, 36, 34, 36],
    melody: [
      [74, 0, 77, 0, 76, 74, 0, 72],
      [71, 0, 0, 72, 74, 0, 0, 0],
      [70, 0, 72, 74, 0, 77, 0, 76],
      [74, 0, 0, 0, 72, 0, 0, 0],
      [81, 0, 79, 0, 77, 0, 76, 0],
      [74, 0, 76, 0, 77, 0, 0, 0],
      [79, 0, 77, 76, 0, 74, 0, 72],
      [74, 0, 0, 0, 0, 0, 0, 0],
    ],
    melodyBars: 2,
    bassBeats: [0, 3, 5],
    pad: 'triangle',
    padLen: 2.4,
    padVol: 0.03,
    lead: 'square',
    leadCut: 1600,
    leadVol: 0.028,
    leadLen: 0.4,
    shaker: true,
    pluck: false,
  },
  // ECHOBORN main theme (title, prologue): D minor opening toward F; piano-like lead, harp arpeggio, echo
  theme: {
    bpm: 76,
    chords: [
      [50, 53, 57, 62],
      [46, 50, 53, 58],
      [48, 53, 57, 60],
      [48, 52, 55, 60],
      [50, 53, 57, 62],
      [46, 50, 53, 58],
      [43, 50, 55, 58],
      [45, 49, 52, 57],
    ],
    roots: [38, 34, 41, 36, 38, 34, 31, 33],
    melody: [
      [69, 0, 74, 0, 76, 77, 0, 0],
      [76, 0, 0, 74, 0, 0, 0, 0],
      [70, 0, 74, 0, 77, 79, 0, 0],
      [77, 0, 0, 76, 0, 0, 72, 0],
      [69, 0, 74, 0, 76, 77, 0, 79],
      [81, 0, 0, 79, 0, 77, 0, 0],
      [79, 0, 77, 0, 74, 0, 76, 0],
      [73, 0, 0, 0, 76, 0, 0, 0],
    ],
    melodyBars: 8,
    bassBeats: [0, 4],
    pad: 'sine',
    padLen: 3.8,
    padVol: 0.035,
    lead: 'triangle',
    leadCut: 2600,
    leadVol: 0.042,
    leadLen: 1.3,
    shaker: false,
    pluck: true,
    echo: true,
  },
  // "A Memory Remains" (Echo Memories, the Last Page, the ending): slow, a music box, unresolved
  memory: {
    bpm: 62,
    chords: [
      [53, 57, 60, 64],
      [50, 53, 57, 62],
      [46, 50, 53, 58],
      [48, 53, 55, 60],
    ],
    roots: [41, 38, 34, 36],
    melody: [
      [72, 0, 77, 0, 79, 81, 0, 0],
      [79, 0, 0, 77, 0, 0, 0, 0],
      [70, 0, 74, 0, 77, 0, 0, 0],
      [76, 0, 0, 0, 0, 0, 0, 0],
      [72, 0, 77, 0, 79, 81, 0, 84],
      [81, 0, 0, 79, 0, 0, 0, 0],
      [77, 0, 74, 0, 72, 0, 0, 0],
      [79, 0, 0, 0, 0, 0, 0, 0],
    ],
    melodyBars: 8,
    bassBeats: [0],
    pad: 'sine',
    padLen: 4.4,
    padVol: 0.03,
    lead: 'sine',
    leadCut: 3200,
    leadVol: 0.04,
    leadLen: 1.8,
    shaker: false,
    pluck: false,
    echo: true,
  },
  // The Archivist: dark, chromatic, a pipe-organ pad over a heartbeat bass
  archivist: {
    bpm: 96,
    chords: [
      [45, 52, 57, 60],
      [46, 53, 58, 61],
      [44, 51, 56, 59],
      [45, 49, 52, 57],
    ],
    roots: [33, 34, 32, 33],
    melody: [
      [69, 0, 0, 70, 0, 0, 69, 0],
      [68, 0, 0, 0, 65, 0, 0, 0],
      [69, 0, 72, 0, 71, 0, 68, 0],
      [69, 0, 0, 0, 0, 0, 0, 0],
      [76, 0, 75, 0, 72, 0, 71, 0],
      [72, 0, 0, 69, 0, 0, 68, 0],
      [69, 70, 72, 0, 75, 0, 76, 0],
      [69, 0, 0, 0, 0, 0, 0, 0],
    ],
    melodyBars: 4,
    // phase 3: the main theme in A minor, wide and loud, against the organ
    melody3: [
      [64, 0, 69, 0, 71, 72, 0, 0],
      [71, 0, 0, 69, 0, 0, 64, 0],
      [65, 0, 69, 0, 72, 74, 0, 0],
      [72, 0, 0, 71, 0, 0, 68, 0],
      [76, 0, 81, 0, 83, 84, 0, 86],
      [88, 0, 0, 86, 0, 84, 0, 0],
      [83, 0, 81, 0, 77, 0, 80, 0],
      [81, 0, 0, 0, 0, 0, 0, 0],
    ],
    bassBeats: [0, 1, 4, 5],
    pad: 'sawtooth',
    padLen: 3,
    padVol: 0.018,
    lead: 'sawtooth',
    leadCut: 1200,
    leadVol: 0.03,
    leadLen: 0.6,
    shaker: false,
    pluck: true,
  },
};
