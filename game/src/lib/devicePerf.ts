// How much the phone can take. A weak phone (four cores or fewer, 4 GB of memory or less) gets a lighter app: no
// endless decorative animations, no blur behind panels, a lighter 3D scene. The html element carries the result as
// data-lite="1", so CSS can drop the costly effects; with a low battery it also carries data-low-power="1".

type Nav = Navigator & { deviceMemory?: number; getBattery?: () => Promise<{ level: number; charging: boolean; addEventListener: (t: string, f: () => void) => void }> };

export function isLowEndDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const n = navigator as Nav;
  return (n.hardwareConcurrency ?? 8) <= 4 || (n.deviceMemory ?? 8) <= 4;
}

let lowPower = false;
const listeners = new Set<(low: boolean) => void>();
/** True while the battery is below 20 % and not charging (where the browser tells). */
export const isLowPower = () => lowPower;
export function onLowPowerChange(fn: (low: boolean) => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

let marked = false;
/** Sets data-lite and data-low-power on <html> once, and keeps data-low-power up to date. */
export function markDeviceClass(): void {
  if (marked || typeof document === 'undefined') return;
  marked = true;
  const root = document.documentElement;
  if (isLowEndDevice()) root.dataset.lite = '1';
  const n = navigator as Nav;
  n.getBattery?.().then(b => {
    const update = () => {
      const next = !b.charging && b.level < 0.2;
      if (next === lowPower) return;
      lowPower = next;
      if (next) root.dataset.lowPower = '1'; else delete root.dataset.lowPower;
      listeners.forEach(f => f(next));
    };
    update();
    b.addEventListener('levelchange', update);
    b.addEventListener('chargingchange', update);
  }).catch(() => undefined);
}
