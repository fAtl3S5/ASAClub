// Interface and match sounds are synthesised in the browser: the pack (zip, tear, cards, walkout), the
// interface (taps and confirmations), the arena (horn, crowd, puck, whistle, hits, saves, an organ riff) and a quiet
// piece of background music built from a few chords, a bass and a drum pattern. Everything here is made of
// oscillators and filtered noise written for this game. Club goal songs use lazily loaded licensed recordings.
//
// Three switches and one volume, kept on this device: interface, arena, music (music is off until the player turns
// it on). Nothing sounds, and no AudioContext exists, before the player's first touch: every function here is a
// safe no-op until then, and none of them throws.
const KEY = 'hk-sound';          // the old single switch (the speaker in the pack opening): read once as the interface default
const PREFS_KEY = 'hk-sound-prefs';

export type SoundPrefs = { sfx: boolean; arena: boolean; music: boolean; volume: number };
export type UiSound = 'tap' | 'buy' | 'build' | 'reward' | 'error' | 'open';
export type ArenaSound = 'horn' | 'crowd' | 'puck' | 'whistle' | 'hit' | 'save' | 'organ';

const MASTER = 0.6;              // game-audio master level at volume 1; previews have a separate bus
const MUSIC_LEVEL = 0.2;         // music sits well under everything else
const DUCK_LEVEL = 0.3;          // of the music's level while an arena sound plays

let prefs: SoundPrefs | null = null;
const listeners = new Set<(p: SoundPrefs) => void>();

function loadPrefs(): SoundPrefs {
  if (prefs) return prefs;
  const base: SoundPrefs = { sfx: true, arena: true, music: false, volume: 0.8 };
  try {
    if (localStorage.getItem(KEY) === 'off') base.sfx = false;
    const raw = JSON.parse(localStorage.getItem(PREFS_KEY) || 'null') as Partial<SoundPrefs> | null;
    if (raw && typeof raw === 'object') {
      if (typeof raw.sfx === 'boolean') base.sfx = raw.sfx;
      if (typeof raw.arena === 'boolean') base.arena = raw.arena;
      if (typeof raw.music === 'boolean') base.music = raw.music;
      if (typeof raw.volume === 'number' && Number.isFinite(raw.volume)) base.volume = Math.min(1, Math.max(0, raw.volume));
    }
  } catch { /* storage may be off: the defaults stand */ }
  prefs = base;
  return base;
}

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let buses: { sfx: GainNode; arena: GainNode; music: GainNode } | null = null;
let unlocked = false;            // the player has touched the page
let noiseBuf: AudioBuffer | null = null;

function applyLevels() {
  if (!ctx || !master || !buses) return;
  const p = loadPrefs();
  const t = ctx.currentTime;
  master.gain.setTargetAtTime(MASTER * p.volume, t, 0.03);
  buses.sfx.gain.setTargetAtTime(p.sfx ? 1 : 0, t, 0.02);
  buses.arena.gain.setTargetAtTime(p.arena ? 1 : 0, t, 0.02);
}

export const soundPrefs = {
  get(): SoundPrefs { return { ...loadPrefs() }; },
  set(next: Partial<SoundPrefs>) {
    try {
      const p = loadPrefs();
      if (typeof next.sfx === 'boolean') p.sfx = next.sfx;
      if (typeof next.arena === 'boolean') p.arena = next.arena;
      if (typeof next.music === 'boolean') p.music = next.music;
      if (typeof next.volume === 'number' && Number.isFinite(next.volume)) p.volume = Math.min(1, Math.max(0, next.volume));
      try { localStorage.setItem(PREFS_KEY, JSON.stringify(p)); localStorage.setItem(KEY, p.sfx ? 'on' : 'off'); } catch { /* fine */ }
      applyLevels();
      if (!p.arena || p.volume === 0) stopClubGoalSample();
      music.sync();
      ambience.sync();
      listeners.forEach(fn => { try { fn({ ...p }); } catch { /* a listener's own trouble */ } });
    } catch { /* never throws */ }
  },
  subscribe(fn: (p: SoundPrefs) => void): () => void { listeners.add(fn); return () => { listeners.delete(fn); }; },
};

// The old single switch is the interface switch now (the speaker in the pack opening keeps working).
export function soundOn(): boolean { return loadPrefs().sfx; }
export function setSoundOn(on: boolean) { soundPrefs.set({ sfx: on }); }

type Bus = 'sfx' | 'arena' | 'music';

// Shared by normal game audio and the explicit, independently routed preview button.
function ensureContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!ctx || ctx.state === 'closed') {
      const p = loadPrefs();
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      noiseBuf = null;
      master = ctx.createGain();
      master.gain.value = MASTER * p.volume;
      master.connect(ctx.destination);
      const mk = (v: number) => { const g = ctx!.createGain(); g.gain.value = v; g.connect(master!); return g; };
      buses = { sfx: mk(p.sfx ? 1 : 0), arena: mk(p.arena ? 1 : 0), music: mk(0) };
    }
    return ctx;
  } catch { return null; }
}

type PreviewSession = { code: ClubJingle; ctx: AudioContext; out: GainNode; sources: Set<AudioScheduledSourceNode>; timer: number | null };
let activePreview: PreviewSession | null = null;
let previewSequence = 0;
type AudioRoute = { ctx: AudioContext; out: GainNode };

// The context is made on the first sound after the first touch, never earlier.
function audio(bus: Bus): AudioRoute | null {
  if (typeof window === 'undefined' || !unlocked || (typeof document !== 'undefined' && document.hidden)) return null;
  if (!loadPrefs()[bus]) return null;
  const c = ensureContext();
  if (!c) return null;
  // WebKit can report "interrupted" after a phone call or backgrounding.
  if (c.state !== 'running') void c.resume().catch(() => undefined);
  return { ctx: c, out: buses![bus] };
}

function noiseBuffer(c: AudioContext): AudioBuffer {
  if (noiseBuf && noiseBuf.sampleRate === c.sampleRate) return noiseBuf;
  const n = c.sampleRate * 2;
  const buf = c.createBuffer(1, n, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i += 1) d[i] = Math.random() * 2 - 1;
  noiseBuf = buf;
  return buf;
}

type ToneOpts = { type?: OscillatorType; gain?: number; at?: number; lp?: number; q?: number; bus?: Bus; attack?: number; vibrato?: number };
// a short tone: frequency sweep, attack and release, through an optional lowpass
function tone(f0: number, f1: number, ms: number, opts: ToneOpts = {}) {
  const a = audio(opts.bus ?? 'sfx');
  if (!a) return;
  try {
    const { ctx: c, out } = a;
    const t = c.currentTime + (opts.at ?? 0);
    const osc = c.createOscillator();
    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + ms / 1000);
    if (opts.vibrato) {
      const lfo = c.createOscillator(); const depth = c.createGain();
      lfo.frequency.value = opts.vibrato; depth.gain.value = f0 * 0.012;
      lfo.connect(depth); depth.connect(osc.frequency);
      lfo.start(t); lfo.stop(t + ms / 1000 + 0.05);
    }
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(opts.gain ?? 0.3, t + (opts.attack ?? 0.012));
    g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
    let node: AudioNode = osc;
    if (opts.lp) {
      const f = c.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = opts.lp; f.Q.value = opts.q ?? 0.7;
      node.connect(f); node = f;
    }
    node.connect(g); g.connect(out);
    osc.start(t); osc.stop(t + ms / 1000 + 0.05);
  } catch { /* a sound that failed is silence */ }
}

type NoiseOpts = { gain?: number; at?: number; from?: number; to?: number; type?: BiquadFilterType; bus?: Bus; attack?: number; q?: number };
// filtered noise: the foil, the tear, a whoosh, the crowd
function noise(ms: number, opts: NoiseOpts = {}) {
  const a = audio(opts.bus ?? 'sfx');
  if (!a) return;
  try {
    const { ctx: c, out } = a;
    const t = c.currentTime + (opts.at ?? 0);
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c);
    src.loop = true;
    const f = c.createBiquadFilter();
    f.type = opts.type ?? 'bandpass';
    f.frequency.setValueAtTime(opts.from ?? 1200, t);
    f.frequency.exponentialRampToValueAtTime(opts.to ?? 400, t + ms / 1000);
    f.Q.value = opts.q ?? 0.9;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(opts.gain ?? 0.25, t + (opts.attack ?? 0.02));
    g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
    src.connect(f); f.connect(g); g.connect(out);
    src.start(t, Math.random() * 1.5); src.stop(t + ms / 1000 + 0.05);
  } catch { /* silence */ }
}

// ---- the interface ---------------------------------------------------------------------------------------------
let lastTap = 0;
const UI: Record<UiSound, () => void> = {
  // a light tick under the finger
  tap: () => {
    const now = Date.now();
    if (now - lastTap < 45) return;
    lastTap = now;
    tone(1250, 900, 34, { type: 'sine', gain: 0.07 });
  },
  // a sheet or a section opens: a short soft rise
  open: () => { tone(420, 760, 110, { type: 'triangle', gain: 0.09 }); noise(90, { gain: 0.03, from: 2400, to: 5200, type: 'highpass' }); },
  // paid: two bright notes, like a till
  buy: () => { tone(1568, 1568, 110, { type: 'sine', gain: 0.12 }); tone(2093, 2093, 240, { type: 'sine', gain: 0.11, at: 0.08 }); tone(4186, 4186, 180, { type: 'sine', gain: 0.03, at: 0.08 }); },
  // built: two knocks of a hammer, then the thing stands
  build: () => {
    [0, 0.13].forEach(at => { noise(55, { gain: 0.22, from: 1900, to: 700, at }); tone(210, 120, 70, { type: 'triangle', gain: 0.2, at }); });
    tone(330, 660, 320, { type: 'triangle', gain: 0.1, at: 0.28 });
  },
  // a reward: a small rising sparkle
  reward: () => { [1046.5, 1318.5, 1568, 2093].forEach((f, i) => tone(f, f, 380 - i * 30, { type: 'sine', gain: 0.11, at: i * 0.07 })); noise(500, { gain: 0.04, from: 7000, to: 3000, type: 'highpass', at: 0.2 }); },
  // refused: two low dull knocks
  error: () => { [0, 0.12].forEach(at => tone(196, 150, 95, { type: 'square', gain: 0.07, lp: 700, at })); },
};

// A medal being awarded: a soft lift, four tuned bell notes and a warm, short resolve.
// Only the achievement's confirmed claim plays this; opening the page or pressing «Забрать» does not.
function achievementSound() {
  if (typeof document !== 'undefined' && document.hidden) return;
  if (!audio('sfx')) return;
  noise(290, { gain: 0.014, from: 900, to: 2900, type: 'bandpass', q: 0.5, attack: 0.07 });
  [587.33, 739.99, 880, 1174.66].forEach((f, i) => {
    const at = 0.035 + i * 0.085;
    const ms = i === 3 ? 680 : 420;
    // Harmonic partials keep the bell bright without a sharp or dissonant metallic strike.
    tone(f, f, ms, { gain: 0.075, at, attack: 0.018 });
    tone(f * 2, f * 2, ms * 0.68, { gain: 0.018, at, attack: 0.01 });
    tone(f * 3, f * 3, ms * 0.4, { gain: 0.006, at, attack: 0.008 });
  });
  tone(293.66, 293.66, 640, { type: 'triangle', gain: 0.028, at: 0.29, attack: 0.045, lp: 1200 });
  tone(587.33, 587.33, 710, { gain: 0.026, at: 0.29, attack: 0.045 });
}

// ---- the arena -------------------------------------------------------------------------------------------------
// while an arena sound plays the music steps back, then returns
function duck(seconds: number) {
  if (!ctx || !buses || !music.playing()) return;
  try {
    const t = ctx.currentTime;
    const g = buses.music.gain;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(MUSIC_LEVEL * DUCK_LEVEL, t, 0.05);
    g.setTargetAtTime(MUSIC_LEVEL, t + seconds, 0.35);
  } catch { /* fine */ }
}

const organNote = (f: number, at: number, ms: number) => {
  // drawbars: the note, its octave, the fifth above that, two octaves
  [[1, 0.1], [2, 0.06], [3, 0.035], [4, 0.02]].forEach(([k, g]) => tone(f * k, f * k, ms, { type: 'sine', gain: g, at, bus: 'arena', attack: 0.008, vibrato: 6 }));
};

const ARENA: Record<ArenaSound, () => void> = {
  // the goal horn: two low reeds a fourth apart, slightly out of tune with each other, held and let go
  horn: () => {
    duck(1.9);
    [[146.8, 0.2], [147.9, 0.14], [196, 0.16], [73.4, 0.14]].forEach(([f, g]) => tone(f, f * 0.985, 1700, { type: 'sawtooth', gain: g, lp: 1100, q: 1.2, bus: 'arena', attack: 0.05 }));
    noise(1500, { gain: 0.05, from: 500, to: 300, bus: 'arena', attack: 0.06 });
  },
  // the crowd rises: a body of voices, the hiss of the stands on top, a few claps of the boards underneath
  crowd: () => {
    duck(2.6);
    noise(2600, { gain: 0.3, from: 650, to: 900, bus: 'arena', attack: 0.3, q: 0.5 });
    noise(2300, { gain: 0.12, from: 2200, to: 1500, bus: 'arena', attack: 0.4, q: 0.6 });
    noise(2000, { gain: 0.06, from: 5000, to: 3500, type: 'highpass', bus: 'arena', attack: 0.5 });
    tone(310, 420, 1400, { type: 'triangle', gain: 0.025, bus: 'arena', attack: 0.4, vibrato: 5 });
  },
  // the puck on the boards: a hard knock and the rattle of the glass
  puck: () => { tone(260, 110, 70, { type: 'triangle', gain: 0.28, bus: 'arena', attack: 0.003 }); noise(60, { gain: 0.2, from: 3200, to: 1400, bus: 'arena', attack: 0.003 }); noise(160, { gain: 0.05, from: 5200, to: 4200, type: 'highpass', bus: 'arena', at: 0.03 }); },
  // the referee's whistle: two close high notes with the flutter of the pea
  whistle: () => {
    duck(0.7);
    const a = audio('arena');
    if (!a) return;
    try {
      const { ctx: c, out } = a;
      const t = c.currentTime;
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.13, t + 0.02);
      g.gain.setValueAtTime(0.13, t + 0.42);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.52);
      const trem = c.createGain(); trem.gain.value = 0.7;
      const lfo = c.createOscillator(); const depth = c.createGain();
      lfo.frequency.value = 31; depth.gain.value = 0.3;
      lfo.connect(depth); depth.connect(trem.gain);
      [2850, 3120].forEach(f => { const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(trem); o.start(t); o.stop(t + 0.56); });
      trem.connect(g); g.connect(out);
      lfo.start(t); lfo.stop(t + 0.56);
    } catch { /* silence */ }
    noise(500, { gain: 0.03, from: 6000, to: 5000, type: 'highpass', bus: 'arena' });
  },
  // a body check: a heavy thump into the boards and the glass shaking after it
  hit: () => { tone(110, 42, 230, { type: 'sine', gain: 0.5, bus: 'arena', attack: 0.004 }); noise(200, { gain: 0.24, from: 900, to: 240, type: 'lowpass', bus: 'arena', attack: 0.004 }); noise(260, { gain: 0.05, from: 4200, to: 2600, bus: 'arena', at: 0.05 }); },
  // a save: the puck into the pad, dull and short
  save: () => { tone(190, 85, 110, { type: 'sine', gain: 0.36, bus: 'arena', attack: 0.003 }); noise(90, { gain: 0.16, from: 1200, to: 380, type: 'lowpass', bus: 'arena', attack: 0.003 }); },
  // the arena organ: a short call of our own, six notes climbing to a held one
  organ: () => {
    duck(2.0);
    const step = 0.17;
    const riff: [number, number, number][] = [[329.63, 0, 1], [392, 1, 1], [440, 2, 2], [440, 4, 1], [523.25, 5, 1], [587.33, 6, 4]];
    riff.forEach(([f, at, len]) => organNote(f, at * step, len * step * 1000 - 20));
  },
};

// ---- the arena's murmur: a low, slowly breathing bed for the match screen ---------------------------------------
let murmur: { src: AudioBufferSourceNode; gain: GainNode; lfo: OscillatorNode } | null = null;
let murmurWanted = false;
function stopMurmur() {
  const m = murmur;
  murmur = null;
  if (!m || !ctx) return;
  try {
    m.gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.2);
    m.src.stop(ctx.currentTime + 0.9); m.lfo.stop(ctx.currentTime + 0.9);
  } catch { /* fine */ }
}
export const ambience = {
  /** the murmur of the stands, until stop(); follows the «арена» switch */
  start() { murmurWanted = true; ambience.sync(); },
  stop() { murmurWanted = false; stopMurmur(); },
  sync() {
    try {
      if (!murmurWanted || !loadPrefs().arena || (typeof document !== 'undefined' && document.hidden)) { stopMurmur(); return; }
      if (murmur) return;
      const a = audio('arena');
      if (!a) return;
      const { ctx: c, out } = a;
      const src = c.createBufferSource();
      src.buffer = noiseBuffer(c); src.loop = true;
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 480; f.Q.value = 0.4;
      const gain = c.createGain(); gain.gain.value = 0.0001;
      gain.gain.setTargetAtTime(0.07, c.currentTime, 0.6);
      const lfo = c.createOscillator(); const depth = c.createGain();
      lfo.frequency.value = 0.13; depth.gain.value = 0.025;
      lfo.connect(depth); depth.connect(gain.gain);
      src.connect(f); f.connect(gain); gain.connect(out);
      src.start(); lfo.start();
      murmur = { src, gain, lfo };
    } catch { /* silence */ }
  },
};

// ---- background music ------------------------------------------------------------------------------------------
// An original loop of eight bars: four soft chords, each held for two bars, a bass that walks between root and
// fifth, a light kick, brush and hat, and a sparse bell line that picks chord notes by a fixed pattern.
const BPM = 82;
const BEAT = 60 / BPM;
const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);
// D minor 9, B flat major 7, F add 9, C 6: root (bass) and the notes of the pad
const CHORDS: { root: number; pad: number[] }[] = [
  { root: 38, pad: [57, 60, 64, 65] },
  { root: 34, pad: [57, 58, 62, 65] },
  { root: 41, pad: [55, 57, 60, 64] },
  { root: 36, pad: [55, 57, 60, 64] },
];
const BELL = [2, -1, 0, -1, 3, -1, 1, -1, -1, 2, -1, 0, -1, -1, 3, -1];   // per eighth over two bars: index of the pad note, −1 = rest
let musicWanted = false;
let musicTimer: number | null = null;
let nextBar = 0;       // audio time of the next bar to schedule
let barIndex = 0;

function musicNote(c: AudioContext, out: AudioNode, f: number, t: number, len: number, type: OscillatorType, gain: number, attack: number, lp?: number) {
  const osc = c.createOscillator(); osc.type = type; osc.frequency.value = f;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + attack);
  g.gain.setTargetAtTime(0.0001, t + Math.max(attack, len * 0.6), len * 0.25);
  let node: AudioNode = osc;
  if (lp) { const f1 = c.createBiquadFilter(); f1.type = 'lowpass'; f1.frequency.value = lp; node.connect(f1); node = f1; }
  node.connect(g); g.connect(out);
  osc.start(t); osc.stop(t + len * 2 + 0.1);
}
function musicNoise(c: AudioContext, out: AudioNode, t: number, len: number, gain: number, type: BiquadFilterType, freq: number) {
  const src = c.createBufferSource(); src.buffer = noiseBuffer(c);
  const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq;
  const g = c.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  src.connect(f); f.connect(g); g.connect(out);
  src.start(t, Math.random()); src.stop(t + len + 0.05);
}
function scheduleBar(c: AudioContext, out: AudioNode, bar: number, t: number) {
  const chord = CHORDS[Math.floor(bar / 2) % CHORDS.length];
  const second = bar % 2 === 1;
  // the pad: on the first bar of the chord, held for both
  if (!second) chord.pad.forEach((m, i) => musicNote(c, out, hz(m), t + i * 0.02, BEAT * 8, 'triangle', 0.05, 0.5, 1400));
  // the bass: root, root, fifth, and an approach note at the end of the second bar
  const bass: [number, number, number][] = second
    ? [[0, chord.root, 1.5], [1.5, chord.root + 7, 1], [2.5, chord.root + 12, 0.5], [3, chord.root + 7, 1]]
    : [[0, chord.root, 1.5], [1.5, chord.root, 0.5], [2, chord.root + 7, 1.5], [3.5, chord.root + 5, 0.5]];
  bass.forEach(([b, m, len]) => musicNote(c, out, hz(m), t + b * BEAT, len * BEAT, 'sine', 0.17, 0.015));
  // the drums: kick on one and the «and» of two, a brush on two and four, a hat on the off-beats
  [0, 2.5].forEach(b => {
    const o = c.createOscillator(); const g = c.createGain();
    const at = t + b * BEAT;
    o.frequency.setValueAtTime(115, at); o.frequency.exponentialRampToValueAtTime(42, at + 0.14);
    g.gain.setValueAtTime(0.26, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.2);
    o.connect(g); g.connect(out); o.start(at); o.stop(at + 0.25);
  });
  [1, 3].forEach(b => musicNoise(c, out, t + b * BEAT, 0.14, 0.05, 'bandpass', 1900));
  [0.5, 1.5, 2.5, 3.5].forEach(b => musicNoise(c, out, t + b * BEAT, 0.045, 0.022, 'highpass', 7500));
  // the bell: a few chord notes an octave up
  for (let e = 0; e < 8; e += 1) {
    const pick = BELL[(second ? 8 : 0) + e];
    if (pick < 0) continue;
    musicNote(c, out, hz(chord.pad[pick] + 12), t + e * BEAT / 2, BEAT * 0.9, 'sine', 0.035, 0.008);
  }
}
function musicTick() {
  if (!ctx || !buses) return;
  try {
    // schedule a little ahead so a busy frame does not break the rhythm
    while (nextBar < ctx.currentTime + 0.5) {
      if (nextBar < ctx.currentTime) nextBar = ctx.currentTime + 0.05;   // the tab slept: start from now, do not catch up
      scheduleBar(ctx, buses.music, barIndex, nextBar);
      barIndex = (barIndex + 1) % (CHORDS.length * 2);
      nextBar += BEAT * 4;
    }
  } catch { /* skip this bar */ }
}
function musicHalt() {
  if (musicTimer !== null) { window.clearInterval(musicTimer); musicTimer = null; }
  if (ctx && buses) {
    try { const g = buses.music.gain; g.cancelScheduledValues(ctx.currentTime); g.setTargetAtTime(0, ctx.currentTime, 0.12); } catch { /* fine */ }
  }
}
export const music = {
  /** asks for the music: it plays when the «музыка» switch is on, after the first touch, while the page is visible */
  start() { musicWanted = true; music.sync(); },
  stop() { musicWanted = false; musicHalt(); },
  playing(): boolean { return musicTimer !== null; },
  sync() {
    try {
      const want = musicWanted && loadPrefs().music && typeof document !== 'undefined' && !document.hidden;
      if (!want) { musicHalt(); return; }
      if (musicTimer !== null) return;
      const a = audio('music');
      if (!a || !buses) return;
      const g = buses.music.gain;
      g.cancelScheduledValues(a.ctx.currentTime);
      g.setTargetAtTime(MUSIC_LEVEL, a.ctx.currentTime, 0.8);   // comes in gently
      nextBar = a.ctx.currentTime + 0.12;
      barIndex = 0;
      musicTick();
      musicTimer = window.setInterval(musicTick, 120);
    } catch { /* silence */ }
  },
};

// The first touch unlocks sound; a hidden page is silent (music and murmur stop, the context sleeps).
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  const unlock = () => {
    if (unlocked) return;
    unlocked = true;
    ['pointerdown', 'touchend', 'keydown', 'click'].forEach(ev => window.removeEventListener(ev, unlock, true));
    // music or murmur asked for before the touch start now
    window.setTimeout(() => { music.sync(); ambience.sync(); }, 0);
  };
  ['pointerdown', 'touchend', 'keydown', 'click'].forEach(ev => window.addEventListener(ev, unlock, { capture: true, passive: true }));
  document.addEventListener('visibilitychange', () => {
    try {
      if (document.hidden) {
        clubJinglePreview.stop();
        stopClubGoalSample();
        musicHalt(); stopMurmur();
        if (ctx && ctx.state === 'running') window.setTimeout(() => { if (document.hidden && ctx) void ctx.suspend().catch(() => undefined); }, 400);
      } else {
        if (ctx && ctx.state === 'suspended' && unlocked) void ctx.resume().catch(() => undefined);
        music.sync(); ambience.sync();
      }
    } catch { /* fine */ }
  });
}

/** For the settings sheet and tests: has the player touched the page, does an audio context exist. */
export const soundDebug = () => ({ unlocked, hasContext: !!ctx, state: ctx?.state ?? null, music: music.playing(), murmur: !!murmur, preview: activePreview?.code ?? null });

const safe = (fn: () => void) => { try { fn(); } catch { /* a sound never breaks the game */ } };

export const sfx = {
  /** Call synchronously in a click/key handler before awaiting a claim; silently unlocks Web Audio for its result. */
  prepare: () => safe(() => { audio('sfx'); }),
  // One short Foley gesture per cut, routed through the existing volume and mute controls.
  location: (cue:string)=>safe(()=>{
    if(cue==='shop'||cue==='ring'){
      if(cue==='shop'){
        noise(990,{from:3200,to:1150,gain:.068,attack:.15})
        tone(970,410,660,{type:'triangle',gain:.025})
      }
      for(const at of [.16,.46,1.02])tone(125,87,230,{at,type:'triangle',gain:.17,vibrato:18})
    }else if(cue==='walk'){
      for(const at of [0,.28,.59,.9]){noise(110,{from:1600,to:290,gain:.14,at});tone(290,90,90,{gain:.05,at})}
    }else if(cue==='tin'){
      for(const [i,at] of [0,.12,.21,.32,.4,.46,.51].entries()){
        tone(810+i*21,635,170,{type:'triangle',at,gain:.046/(i+1)})
        noise(85,{from:3200,to:820,at,gain:.11/(i+1)})
      }
    }else if(cue==='turn'||cue==='paper'){
      noise(275,{from:300,to:1780,gain:.1,attack:.07})
      tone(128,49,245,{gain:.14,at:.07})
    }else if(cue==='rain'||cue==='snow'||cue==='lights'){
      noise(2350,{from:cue==='rain'?3100:560,to:280,gain:.058,attack:.21})
      tone(77,47,1460,{type:'triangle',gain:.067,attack:.33})
    }else if(cue==='arena'||cue==='confetti'){
      noise(2050,{bus:'arena',from:510,to:1100,gain:.14,attack:.16})
      tone(168,111,1300,{bus:'arena',gain:.05,attack:.15})
    }else{
      tone(91,74,1020,{gain:.059,attack:.08})
      noise(550,{gain:.035,from:500,to:170})
    }
  }),
  story: (cue: 'tv' | 'phone' | 'failure') => safe(() => {
    if (cue === 'phone') {
      [0, 0.19, 0.58, 0.77].forEach(at => tone(480, 520, 95, { gain: 0.07, type: 'triangle', at }));
    } else if (cue === 'tv') {
      noise(620, { gain: 0.045, from: 1400, to: 680 });
    } else {
      tone(104, 35, 560, { gain: 0.13, type: 'triangle' });
      noise(420, { gain: 0.06, from: 800, to: 220 });
    }
  }),
  /** A confirmed achievement reward; follows interface mute and volume, and stays silent in a hidden tab. */
  achievement: () => safe(achievementSound),
  /** interface sounds; follows the «интерфейс» switch */
  ui: (name: UiSound) => safe(() => UI[name]?.()),
  /** arena sounds; follows the «арена» switch, the music steps back while they play */
  arena: (name: ArenaSound) => safe(() => ARENA[name]?.()),
  // one tooth of the zip
  zipTick: () => tone(2400 + Math.random() * 600, 1600, 28, { type: 'square', gain: 0.05, lp: 3200 }),
  // the pack tears: a rip of noise, a low thump, then the rising light
  tear: () => { noise(420, { gain: 0.35, from: 3000, to: 500 }); tone(140, 40, 380, { type: 'sine', gain: 0.5 }); tone(300, 1400, 1100, { type: 'sine', gain: 0.08, at: 0.35 }); },
  // a card turning over
  flip: () => { noise(140, { gain: 0.18, from: 1800, to: 900, type: 'highpass' }); tone(900, 1300, 90, { type: 'triangle', gain: 0.08, at: 0.06 }); },
  // one clue of the walkout: a soft rising chime
  clue: (step: number) => { const f = 440 * Math.pow(2, step / 12 * 4); tone(f, f * 1.01, 420, { type: 'sine', gain: 0.18 }); tone(f * 2, f * 2, 300, { type: 'sine', gain: 0.05, at: 0.02 }); },
  // the rating rolls up: ticks that quicken
  roll: () => tone(1500, 1200, 30, { type: 'square', gain: 0.04, lp: 2600 }),
  // the star card lands: a chord, in gold or in purple light
  hero: (elite: boolean) => {
    const root = elite ? 523.25 : 392;
    [1, 1.25, 1.5, 2].forEach((r, i) => tone(root * r, root * r, 1600 - i * 100, { type: 'triangle', gain: 0.12, at: i * 0.06 }));
    noise(900, { gain: 0.12, from: 6000, to: 1500, type: 'highpass' });
    if (elite) [2.5, 3].forEach((r, i) => tone(root * r, root * r, 1800, { type: 'sine', gain: 0.07, at: 0.4 + i * 0.12 }));
  },
  // coins into the wallet
  coin: () => { tone(2100, 2600, 120, { type: 'sine', gain: 0.12 }); tone(2800, 3100, 160, { type: 'sine', gain: 0.08, at: 0.07 }); },
  // a level reached
  levelUp: () => [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, f, 700, { type: 'triangle', gain: 0.14, at: i * 0.09 })),
  // a goal on the board
  goal: (mine: boolean) => { tone(mine ? 880 : 330, mine ? 1320 : 220, 260, { type: 'triangle', gain: 0.2 }); noise(200, { gain: 0.1, from: 2500, to: 800 }); },
};


// ---- club goal songs ------------------------------------------------------------------------------------------
// Licensed recordings are fetched only for the appearance screen or a club's goal. Source attribution lives
// beside the audio assets. Automatic goals follow arena/master settings; deliberate previews use their own bus.
export type ClubJingle = 'h' | 'o' | 'r' | 'c';
export const CLUB_JINGLE_NAME: Record<ClubJingle, string> = { h: 'Голевая сирена', o: 'Орган арены', r: 'Рок-рифф', c: 'Кричалка' };
const CLUB_RECORDINGS: Record<ClubJingle, string> = {
  h: 'horn-v3.mp3', o: 'organ-v3.mp3', r: 'rock-v2.mp3', c: 'chant-v2.mp3',
};
const recordingBytes = new Map<ClubJingle, Promise<ArrayBuffer>>();
const recordingBuffers = new Map<ClubJingle, Promise<AudioBuffer>>();
let goalSample: AudioBufferSourceNode | null = null;
let goalSequence = 0;
let goalFallbackTimer: number | null = null;

function clearGoalFallback() {
  if (goalFallbackTimer !== null) window.clearTimeout(goalFallbackTimer);
  goalFallbackTimer = null;
}

function loadRecordingBytes(id: ClubJingle): Promise<ArrayBuffer> {
  const cached = recordingBytes.get(id);
  if (cached) return cached;
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 8000);
  const pending = fetch(`${import.meta.env.BASE_URL}audio/club/${CLUB_RECORDINGS[id]}`, {
    signal: controller.signal, cache: 'force-cache',
  }).then(response => {
    if (!response.ok) throw new Error('club-recording-unavailable');
    return response.arrayBuffer();
  }).catch(error => {
    recordingBytes.delete(id);
    throw error;
  }).finally(() => window.clearTimeout(timeout));
  recordingBytes.set(id, pending);
  return pending;
}

function loadRecording(id: ClubJingle, c: AudioContext): Promise<AudioBuffer> {
  const cached = recordingBuffers.get(id);
  if (cached) return cached;
  const pending = loadRecordingBytes(id).then(bytes => c.decodeAudioData(bytes.slice(0))).then(buffer => {
    if (!buffer.length || !Number.isFinite(buffer.duration) || buffer.duration <= 0) throw new Error('club-recording-empty');
    return buffer;
  }).catch(error => {
    recordingBuffers.delete(id);
    recordingBytes.delete(id);
    throw error;
  });
  recordingBuffers.set(id, pending);
  return pending;
}

function stopClubGoalSample() {
  goalSequence += 1;
  clearGoalFallback();
  const source = goalSample;
  goalSample = null;
  if (!source) return;
  try { source.stop(); } catch { /* already stopped */ }
  source.disconnect();
}

async function resumeAudio(c: AudioContext) {
  if (c.state === 'running') return;
  let timeout: number | undefined;
  try {
    // resume() itself must run before the first await, while the gesture is still active on iOS.
    const resume = c.resume();
    await Promise.race([
      resume,
      new Promise<never>((_, reject) => { timeout = window.setTimeout(() => reject(new Error('audio-resume-timeout')), 1800); }),
    ]);
    if (String(c.state) !== 'running') throw new Error('audio-not-running');
  } finally {
    if (timeout !== undefined) window.clearTimeout(timeout);
  }
}

/** Plays a club's own goal song. Takes the song's letter (h, o, r, c) or the club's whole crest field
 *  ("shape:pattern:letters", as the server sends it for any club): the song letter is found inside it.
 *  Returns false when the club has no song, so the caller can play the usual horn instead. */
export function clubGoalJingle(idOrCrest: string | null | undefined): boolean {
  const raw = idOrCrest ?? '';
  const letters = raw.includes(':') ? raw.split(':')[2] ?? '' : raw.length === 1 ? raw : '';
  const id = [...letters].find(ch => Object.prototype.hasOwnProperty.call(CLUB_RECORDINGS, ch)) as ClubJingle | undefined;
  if (!id) return false;
  const p = loadPrefs();
  if (!p.arena || p.volume === 0 || typeof document === 'undefined' || document.hidden) return true;
  const route = audio('arena');
  if (!route) return true;
  stopClubGoalSample();
  const sequence = goalSequence;
  const stillWanted = () => sequence === goalSequence && !document.hidden && loadPrefs().arena && loadPrefs().volume > 0;
  const fallback = () => {
    if (!stillWanted()) return;
    // A goal must sound promptly even on a slow connection. The recording can finish caching, but this
    // request is now consumed: a late download or rejection must not add a second celebration.
    stopClubGoalSample();
    if (route.ctx.state === 'running') sfx.arena('horn');
  };
  goalFallbackTimer = window.setTimeout(fallback, 1200);
  void (async () => {
    try {
      // Unlock now, not after a potentially slow download.
      await resumeAudio(route.ctx);
      const buffer = await loadRecording(id, route.ctx);
      if (!stillWanted() || route.ctx.state !== 'running') return;
      clearGoalFallback();
      const source = route.ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(route.out);
      source.addEventListener('ended', () => {
        if (goalSample === source) goalSample = null;
        source.disconnect();
      }, { once: true });
      goalSample = source;
      duck(buffer.duration);
      source.start();
    } catch {
      fallback();
    }
  })();
  return true;
}

export type ClubJinglePreviewResult = { ok: boolean; error?: string; durationMs?: number; cancelled?: boolean };

function stopClubJinglePreview() {
  // Also invalidates a pending resume(), which some mobile browsers resolve much later.
  previewSequence += 1;
  const session = activePreview;
  activePreview = null;
  if (!session) return;
  if (session.timer !== null) window.clearTimeout(session.timer);
  try { session.out.disconnect(); } catch { /* already detached */ }
  session.sources.forEach(source => {
    try { source.stop(); } catch { /* already stopped */ }
    try { source.disconnect(); } catch { /* already detached */ }
  });
  session.sources.clear();
}

/** Call play directly from a click/tap. A preview is audible even when match audio is muted,
 *  without changing those preferences. Only one sample may play; stop also cancels pending starts. */
export const clubJinglePreview = {
  stop: stopClubJinglePreview,
  /** Appearance-screen prefetch: downloads four small recordings, without creating an AudioContext. */
  preload() {
    if (typeof window === 'undefined') return;
    (Object.keys(CLUB_RECORDINGS) as ClubJingle[]).forEach(id => { void loadRecordingBytes(id).catch(() => undefined); });
  },
  async play(code: string): Promise<ClubJinglePreviewResult> {
    stopClubJinglePreview();
    const request = previewSequence;
    if (!Object.prototype.hasOwnProperty.call(CLUB_RECORDINGS, code)) return { ok: false, error: 'Этот звук пока недоступен.' };
    if (typeof document === 'undefined' || document.hidden) return { ok: false, cancelled: true };
    const c = ensureContext();
    if (!c) return { ok: false, error: 'Браузер не поддерживает звук. Откройте игру в обновлённом Telegram или браузере.' };
    let stage: 'resume' | 'recording' | 'play' = 'resume';
    try {
      await resumeAudio(c);
      if (request !== previewSequence || document.hidden) return { ok: false, cancelled: true };
      const id = code as ClubJingle;
      stage = 'recording';
      const buffer = await loadRecording(id, c);
      if (request !== previewSequence || document.hidden) return { ok: false, cancelled: true };
      stage = 'play';
      if (c.state !== 'running') throw new Error('audio-not-running');
      const out = c.createGain();
      // The recordings are normalised to -18 LUFS / -2 dBTP; 0.8 keeps an audition clear without clipping.
      out.gain.value = 0.8;
      out.connect(c.destination);
      const session: PreviewSession = { code: id, ctx: c, out, sources: new Set(), timer: null };
      activePreview = session;
      const source = c.createBufferSource();
      source.buffer = buffer;
      source.connect(out);
      session.sources.add(source);
      source.addEventListener('ended', () => {
        session.sources.delete(source);
        source.disconnect();
        if (activePreview === session) stopClubJinglePreview();
      }, { once: true });
      duck(buffer.duration);
      source.start();
      const durationMs = Math.ceil(buffer.duration * 1000);
      session.timer = window.setTimeout(() => {
        if (activePreview === session) stopClubJinglePreview();
      }, durationMs);
      return { ok: true, durationMs };
    } catch {
      if (request !== previewSequence || document.hidden) return { ok: false, cancelled: true };
      stopClubJinglePreview();
      if (stage === 'recording') return { ok: false, error: 'Не удалось загрузить запись. Проверьте интернет и нажмите «Слушать» ещё раз.' };
      return { ok: false, error: 'Не удалось включить звук. Нажмите «Слушать» ещё раз и проверьте громкость телефона.' };
    }
  },
};
