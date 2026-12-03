import { sfx, soundOn } from '../components/HockeySound';
import { haptic } from '../components/HockeyMotion';

/**
 * Air hockey feedback: synthesized clacks (no files), goal horn from the shared hockey sounds and Telegram haptics.
 * Respects the app-wide sound switch (HockeySound) and reduced motion (haptic helper). Rate-limited so a puck
 * rattling in a corner does not turn into noise.
 */
let ctx: AudioContext | null = null;
let last = 0;

function audio(): AudioContext | null {
  if (typeof window === 'undefined' || !soundOn()) return null;
  try {
    if (!ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch { return null; }
}

function clack(freq: number, gain: number, ms: number) {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  const osc = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(freq * 0.55, t + ms / 1000);
  f.type = 'lowpass'; f.frequency.value = 2800;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
  osc.connect(f); f.connect(g); g.connect(c.destination);
  osc.start(t); osc.stop(t + ms / 1000 + 0.03);
}

export const hockeyFeel = {
  /** Unlock audio on the first touch (browsers start sound only after a gesture). */
  unlock() { audio(); },
  paddle(power: number, mine: boolean) {
    const now = performance.now();
    if (now - last < 45) return;
    last = now;
    clack(520 + power * 380, 0.12 + power * 0.22, 90);
    if (mine) haptic(power > 0.55 ? 'medium' : 'light');
  },
  wall(power: number) {
    const now = performance.now();
    if (now - last < 45 || power < 0.08) return;
    last = now;
    clack(300 + power * 200, 0.05 + power * 0.12, 70);
    if (power > 0.6) haptic('tick');
  },
  goal(mine: boolean) {
    sfx.goal(mine);
    haptic(mine ? 'success' : 'heavy');
  },
};
