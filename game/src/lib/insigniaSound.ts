export type InsigniaSound = 'tap' | 'xp' | 'coin' | 'win' | 'error' | 'tick' | 'open';
export const SOUND_STORAGE_KEY = 'asa.insignia.sound';

type Tone = [number, number, OscillatorType, number];
const tones: Record<InsigniaSound, Tone[]> = {
  // soft sine "bubbles": a short rising pair, no hard attack
  tap: [[880, .04, 'sine', .045], [1318, .09, 'sine', .03]],
  xp: [[784, .08, 'sine', .05], [1175, .09, 'sine', .05], [1568, .16, 'sine', .04]],
  coin: [[1568, .07, 'sine', .05], [2093, .2, 'sine', .04]],
  win: [[523, .1, 'sine', .07], [659, .1, 'sine', .07], [784, .1, 'sine', .07], [1046, .3, 'sine', .06]],
  error: [[220, .12, 'sine', .06], [165, .2, 'sine', .06]],
  tick: [[2000, .015, 'sine', .014]],
  open: [[392, .1, 'sine', .05], [587, .16, 'sine', .05], [880, .2, 'sine', .04]],
};
let enabled = true;
try { enabled = localStorage.getItem(SOUND_STORAGE_KEY) !== 'false'; } catch { /* Private webviews may deny storage. */ }
let context: AudioContext | undefined;
let master: GainNode | undefined;
let gestured = false;
let mounts = 0;
let lastTick = -Infinity;
const listeners = new Set<() => void>();
const played = new Set<string>();

export const getSoundEnabled = () => enabled;
export function subscribeSound(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function setSoundEnabled(value: boolean) {
  enabled = value;
  try { localStorage.setItem(SOUND_STORAGE_KEY, String(value)); } catch { /* Keep the in-memory preference. */ }
  if (context && master) master.gain.setValueAtTime(value ? 1 : 0, context.currentTime);
  if (!value) { try { navigator.vibrate?.(0); } catch { /* Optional platform capability. */ } }
  listeners.forEach(listener => listener());
}

function unlock(event: Event) {
  if (!event.isTrusted) return;
  if (event instanceof KeyboardEvent && (event.repeat || !['Enter', ' '].includes(event.key))) return;
  gestured = true;
  if (!enabled) return;
  try {
    if (!context) {
      const Constructor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Constructor) return;
      context = new Constructor();
      master = context.createGain();
      master.connect(context.destination);
    }
    if (context.state === 'suspended') void context.resume().catch(() => {});
  } catch { /* Sound must never interrupt a confirmed reward. */ }
}

export function playInsigniaSound(kind: InsigniaSound, key?: string): void {
  if (!enabled || !gestured || document.hidden || (key && played.has(key))) return;
  if (kind === 'tick' && performance.now() - lastTick < 35) return;
  if (kind === 'tick') lastTick = performance.now();
  if (key) {
    played.add(key);
    if (played.size > 256) played.delete(played.values().next().value!);
  }
  try {
    if (kind === 'win' || kind === 'coin' || kind === 'error') navigator.vibrate?.(kind === 'error' ? 60 : 20);
    // Never queue a sound for later: a suspended context must be resumed by a new gesture.
    if (!context || !master || context.state !== 'running') return;
    let start = context.currentTime;
    for (const [frequency, duration, type, volume] of tones[kind]) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = type;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(.0001, start);
      gain.gain.linearRampToValueAtTime(volume, start + Math.min(.012, duration / 3));
      gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
      oscillator.connect(gain);
      gain.connect(master);
      oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
      oscillator.start(start);
      oscillator.stop(start + duration);
      start += duration * .8;
    }
  } catch { /* Audio and haptics are optional on Telegram webviews. */ }
}

function tap(event: MouseEvent) {
  if (!event.isTrusted) return;
  const target = event.target instanceof Element ? event.target.closest('button, a[href], [role="button"]') : null;
  if (!target || target.matches(':disabled, [aria-disabled="true"]')) return;
  unlock(event);
  playInsigniaSound('tap');
}
function storage(event: StorageEvent) {
  if (event.key !== SOUND_STORAGE_KEY && event.key !== null) return;
  enabled = event.newValue !== 'false';
  if (master && context) master.gain.setValueAtTime(enabled ? 1 : 0, context.currentTime);
  listeners.forEach(listener => listener());
}

/** Shared, reference-counted gesture listeners for the shell and isolated reward dialogs. */
export function installInsigniaSound() {
  if (mounts++ === 0) {
    document.addEventListener('pointerdown', unlock, true);
    document.addEventListener('keydown', unlock, true);
    document.addEventListener('click', tap, true);
    window.addEventListener('storage', storage);
  }
  let disposed = false;
  return () => {
    if (disposed) return;
    disposed = true;
    if (--mounts !== 0) return;
    document.removeEventListener('pointerdown', unlock, true);
    document.removeEventListener('keydown', unlock, true);
    document.removeEventListener('click', tap, true);
    window.removeEventListener('storage', storage);
  };
}
