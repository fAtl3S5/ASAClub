// Sounds of the broadcast, synthesised on the device: the goal horn, the referee's whistle, a hit on the boards,
// the crowd swelling. No files to download; everything is a few oscillators and filtered noise.
let ctx: AudioContext | null = null;
const ac = () => {
  if (!ctx) { try { ctx = new (window.AudioContext || (window as any).webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
  return ctx;
};
const noise = (c: AudioContext, seconds: number) => {
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * seconds), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource(); src.buffer = buf; return src;
};

/** The arena horn after a goal: two detuned saws, a slow swell, a second of tail. */
export function horn(volume = 0.5) {
  const c = ac(); if (!c) return;
  const t = c.currentTime, g = c.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(volume, t + 0.08); g.gain.setValueAtTime(volume, t + 1.1); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.7);
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
  for (const f of [146, 148.5, 220]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start(t); o.stop(t + 1.8); }
  lp.connect(g).connect(c.destination);
}

/** The referee: two short blasts. */
export function whistle(volume = 0.25) {
  const c = ac(); if (!c) return;
  const t = c.currentTime;
  for (const [start, len] of [[0, 0.18], [0.24, 0.3]] as const) {
    const o = c.createOscillator(); o.type = 'square'; o.frequency.setValueAtTime(2850, t + start); o.frequency.linearRampToValueAtTime(2700, t + start + len);
    const v = c.createOscillator(); v.type = 'sine'; v.frequency.value = 38; const vg = c.createGain(); vg.gain.value = 120; v.connect(vg).connect(o.frequency);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t + start); g.gain.exponentialRampToValueAtTime(volume, t + start + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + start + len);
    o.connect(g).connect(c.destination); o.start(t + start); o.stop(t + start + len + 0.05); v.start(t + start); v.stop(t + start + len + 0.05);
  }
}

/** A body check into the boards: a low thump and a short burst of noise. */
export function hit(volume = 0.4) {
  const c = ac(); if (!c) return;
  const t = c.currentTime;
  const n = noise(c, 0.25); const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 0.8;
  const g = c.createGain(); g.gain.setValueAtTime(volume, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
  n.connect(bp).connect(g).connect(c.destination); n.start(t);
  const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.2);
  const og = c.createGain(); og.gain.setValueAtTime(volume, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
  o.connect(og).connect(c.destination); o.start(t); o.stop(t + 0.25);
}

/** The crowd: filtered noise that swells and falls; longer and louder after a goal. */
export function crowd(seconds = 1.2, volume = 0.12) {
  const c = ac(); if (!c) return;
  const t = c.currentTime;
  const n = noise(c, seconds + 0.5); const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 650;
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(volume, t + seconds * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + seconds + 0.4);
  n.connect(lp).connect(g).connect(c.destination); n.start(t);
}

/** A stick on the puck: a short click, slightly different each time. */
export function shot(volume = 0.3) {
  const c = ac(); if (!c) return;
  const t = c.currentTime;
  const n = noise(c, 0.08); const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1800 + Math.random() * 800;
  const g = c.createGain(); g.gain.setValueAtTime(volume, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
  n.connect(hp).connect(g).connect(c.destination); n.start(t);
}

/** Picks the commentator's voice: a male Russian voice when the device has one, else the default Russian voice with a lower pitch. */
export function commentatorVoice(): { voice: SpeechSynthesisVoice | null; pitch: number } {
  try {
    const voices = window.speechSynthesis?.getVoices?.() ?? [];
    const ru = voices.filter(v => /^ru/i.test(v.lang));
    const male = ru.find(v => /yuri|юрий|dmitry|дмитрий|pavel|павел|artem|артём|maxim|максим|male|мужск/i.test(v.name));
    if (male) return { voice: male, pitch: 0.95 };
    const notFemale = ru.find(v => !/milena|милена|katya|катя|alena|алёна|female|женск|google/i.test(v.name));
    return { voice: notFemale ?? ru[0] ?? null, pitch: 0.72 };
  } catch { return { voice: null, pitch: 0.8 }; }
}
