// Round 7: two more wall pictures for the locker room's wall finishes (the rest reuse lockerArt.ts): red brick and the
// club's band. Each is painted once into a canvas and cached by the scene's material bank.
import { canvas } from './kitTemplates';
import { rand } from './lockerArt';

/** Red brick in a running bond, every brick its own tone, light mortar. The wall's colour multiplies it. */
export function brickCanvas(): HTMLCanvasElement {
  const S = 512;
  const [c, g] = canvas(S, S);
  g.fillStyle = '#d9d2c6'; g.fillRect(0, 0, S, S);
  const r = rand(41), rows = 16, bh = S / rows, bw = S / 5;
  for (let j = 0; j < rows; j++) {
    const off = (j % 2) * bw / 2;
    for (let i = -1; i < 6; i++) {
      const t = r();
      g.fillStyle = `rgb(${150 + Math.floor(t * 50)},${62 + Math.floor(t * 28)},${48 + Math.floor(t * 20)})`;
      g.fillRect(off + i * bw + 2, j * bh + 2, bw - 4, bh - 4);
      g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(off + i * bw + 2, j * bh + bh - 6, bw - 4, 4);
      g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect(off + i * bw + 2, j * bh + 2, bw - 4, 3);
    }
  }
  g.fillStyle = 'rgba(0,0,0,0.05)';
  for (let i = 0; i < 5000; i++) g.fillRect(r() * S, r() * S, 2, 2);
  return c;
}

/** A plain wall with the club's wide band and a thin second line across it (the canvas covers the wall's whole height). */
export function clubBandCanvas(c1: string, c2: string): HTMLCanvasElement {
  const S = 512;
  const [c, g] = canvas(S, S);
  g.fillStyle = '#f1ede4'; g.fillRect(0, 0, S, S);
  const r = rand(23);
  g.fillStyle = 'rgba(0,0,0,0.04)';
  for (let i = 0; i < 7000; i++) g.fillRect(r() * S, r() * S, 2, 2);
  g.fillStyle = c1; g.fillRect(0, S * 0.3, S, S * 0.3);
  g.fillStyle = c2; g.fillRect(0, S * 0.24, S, S * 0.035); g.fillRect(0, S * 0.625, S, S * 0.035);
  g.fillStyle = 'rgba(255,255,255,0.16)';
  for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(i * 64 + 40, S * 0.3); g.lineTo(i * 64 + 64, S * 0.3); g.lineTo(i * 64 + 24, S * 0.6); g.lineTo(i * 64, S * 0.6); g.fill(); }
  return c;
}
