// The painted canvases of the locker room: floors, walls, the name plates, banners, the TV picture and the soft
// shadows. Everything is drawn once into a canvas and cached by the scene's material bank.
import * as THREE from 'three';
import { canvas, drawCrest, type KitContext } from './kitTemplates';

export const texture = (c: HTMLCanvasElement, repeat = false) => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
};

/** A seeded random in [0, 1). */
export function rand(seed: number) {
  let s = seed % 2147483647 || 1;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

function noise(g: CanvasRenderingContext2D, w: number, h: number, n: number, alpha: number, light: boolean, seed = 3, size = 2) {
  const r = rand(seed);
  g.fillStyle = light ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
  for (let i = 0; i < n; i++) g.fillRect(r() * w, r() * h, size, size);
}

// ---------------------------------------------------------------- floors (one canvas covers 2 × 2 cells)
export type FloorLook = 'vinyl' | 'checker' | 'concrete' | 'frost' | 'carpet' | 'rubber' | 'parquet' | 'ice';
export function floorCanvas(look: FloorLook): HTMLCanvasElement {
  const S = look === 'parquet' ? 1024 : 512;
  const [c, g] = canvas(S, S);
  switch (look) {
    case 'rubber': {   // interlocking gym tiles (1 m): EPDM flecks, each tile its own tone, bevelled seams
      const r = rand(5), T = S / 2;
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
        const tone = 40 + Math.floor(r() * 9);
        g.fillStyle = `rgb(${tone},${tone + 3},${tone + 8})`; g.fillRect(i * T, j * T, T, T);
      }
      noise(g, S, S, 26000, 0.28, true, 5, 2); noise(g, S, S, 14000, 0.35, false, 9, 3);
      for (let i = 0; i < 2600; i++) { g.fillStyle = ['#4f80ec', '#e0574a', '#e8e8e8', '#f2c53d'][i % 4]; g.globalAlpha = 0.28 + r() * 0.3; g.fillRect(r() * S, r() * S, 2 + r() * 3, 2 + r() * 2); }
      g.globalAlpha = 1;
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {   // the bevel: light on the top-left edge, dark on the bottom-right
        const x = i * T, y = j * T;
        g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(x + 3, y + 3, T - 6, 4); g.fillRect(x + 3, y + 3, 4, T - 6);
        g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(x, y + T - 4, T, 4); g.fillRect(x + T - 4, y, 4, T);
        g.fillStyle = 'rgba(0,0,0,0.8)'; g.fillRect(x, y, T, 2); g.fillRect(x, y, 2, T);
        // the puzzle teeth along two edges
        g.fillStyle = 'rgba(0,0,0,0.55)';
        for (let k = 1; k < 8; k += 2) { g.fillRect(x + k * T / 8, y + 1, T / 8, 3); g.fillRect(x + 1, y + k * T / 8, 3, T / 8); }
      }
      break;
    }
    case 'carpet': {   // a dense pile, the club colour multiplies it
      g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, S, S);
      noise(g, S, S, 70000, 0.1, false, 3, 2); noise(g, S, S, 50000, 0.1, true, 4, 2);
      noise(g, S, S, 9000, 0.07, false, 6, 4);
      g.fillStyle = 'rgba(0,0,0,0.04)'; for (let i = 0; i < S; i += 6) g.fillRect(0, i, S, 2);
      g.fillStyle = 'rgba(255,255,255,0.05)'; for (let i = 3; i < S; i += 6) g.fillRect(0, i, S, 1);
      break;
    }
    case 'parquet': {   // long oak boards, staggered, every one with its grain, a knot now and then and a bevelled joint
      const r = rand(21);
      const rows = 8, bw = S / rows;
      for (let row = 0; row < rows; row++) {
        const y = row * bw;
        const len = S / 2 + Math.floor(r() * 2) * S / 4;
        let x = -Math.floor(r() * len);
        while (x < S) {
          const tone = 150 + Math.floor(r() * 46), warm = Math.floor(r() * 18);
          const base = `rgb(${tone + 46 + warm},${tone + 2},${tone - 62})`;
          for (const dx of [0, S, -S]) {   // drawn wrapped, so the canvas tiles
            const x0 = x + dx;
            if (x0 > S || x0 + len < 0) continue;
            g.fillStyle = base; g.fillRect(x0, y, len, bw);
            // the grain: long wavy lines, darker near the heart of the board
            const seed = r() * 100;
            g.lineWidth = 1.2;
            for (let l = 0; l < 13; l++) {
              const yy = y + 4 + (l + 0.5) * ((bw - 8) / 13);
              g.strokeStyle = `rgba(70,38,12,${0.08 + 0.1 * Math.abs(Math.sin(l * 0.9 + seed))})`;
              g.beginPath();
              for (let xx = 0; xx <= len; xx += 16) {
                const w = Math.sin((xx + seed * 40) * 0.012 + l * 0.6) * 3 + Math.sin((xx + seed * 13) * 0.045) * 1.2;
                if (xx === 0) g.moveTo(x0 + xx, yy + w); else g.lineTo(x0 + xx, yy + w);
              }
              g.stroke();
            }
            if (r() < 0.35) {   // a knot with its rings
              const kx = x0 + 30 + r() * (len - 60), ky = y + bw * (0.3 + r() * 0.4);
              for (let ring = 4; ring >= 1; ring--) { g.fillStyle = `rgba(80,42,14,${0.12 + ring * 0.02})`; g.beginPath(); g.ellipse(kx, ky, ring * 7, ring * 3, 0, 0, Math.PI * 2); g.fill(); }
              g.fillStyle = 'rgba(50,25,8,0.55)'; g.beginPath(); g.ellipse(kx, ky, 4, 2, 0, 0, Math.PI * 2); g.fill();
            }
            // the bevel and the joint at the board's end
            g.fillStyle = 'rgba(255,240,210,0.16)'; g.fillRect(x0, y + 2, len, 2);
            g.fillStyle = 'rgba(40,20,5,0.55)'; g.fillRect(x0, y, 3, bw); g.fillRect(x0, y + bw - 2, len, 2);
          }
          x += len;
        }
      }
      // a satin sheen of lacquer
      noise(g, S, S, 12000, 0.04, true, 23, 2);
      break;
    }
    case 'ice': {
      const gr = g.createLinearGradient(0, 0, S, S); gr.addColorStop(0, '#f4fbff'); gr.addColorStop(1, '#dcefff');
      g.fillStyle = gr; g.fillRect(0, 0, S, S);
      const r = rand(31);
      g.strokeStyle = 'rgba(120,170,210,0.35)'; g.lineWidth = 1;
      for (let i = 0; i < 90; i++) { const x = r() * S, y = r() * S, a = r() * Math.PI, l = 20 + r() * 90; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
      g.fillStyle = 'rgba(79,128,236,0.35)'; g.fillRect(0, S / 2 - 3, S, 6);
      break;
    }
    case 'checker': {
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#e8dcc0' : '#7a3a26'; g.fillRect(i * S / 4, j * S / 4, S / 4, S / 4); }
      noise(g, S, S, 9000, 0.08, false, 7, 2);
      break;
    }
    case 'concrete': {
      g.fillStyle = '#9aa0a8'; g.fillRect(0, 0, S, S);
      noise(g, S, S, 22000, 0.1, false, 8, 3); noise(g, S, S, 12000, 0.1, true, 2, 2);
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 0, S, 2); g.fillRect(0, 0, 2, S);
      break;
    }
    case 'frost': {
      g.fillStyle = '#eef7fc'; g.fillRect(0, 0, S, S);
      noise(g, S, S, 9000, 0.15, false, 12, 2);
      g.fillStyle = 'rgba(110,170,210,0.45)'; g.fillRect(0, 0, S, 3); g.fillRect(0, 0, 3, S); g.fillRect(0, S / 2, S, 2); g.fillRect(S / 2, 0, 2, S);
      break;
    }
    default: {   // vinyl: a speckled sports floor
      g.fillStyle = '#c9c2b6'; g.fillRect(0, 0, S, S);
      noise(g, S, S, 16000, 0.12, false, 13, 2); noise(g, S, S, 9000, 0.25, true, 14, 2);
      g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(0, 0, S, 2); g.fillRect(0, 0, 2, S);
    }
  }
  return c;
}

// ---------------------------------------------------------------- walls (light patterns, the colour multiplies them; 2 × 2 m per canvas)
export type WallLook = 'block' | 'panel' | 'matte' | 'frost' | 'pro' | 'boards' | 'darkboards' | 'tiles';
export function wallCanvas(look: WallLook): HTMLCanvasElement {
  const S = 512;
  const [c, g] = canvas(S, S);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, S, S);
  switch (look) {
    case 'block': {   // painted cinder block
      const bh = S / 10, bw = S / 4;
      noise(g, S, S, 14000, 0.06, false, 3, 2);
      g.fillStyle = 'rgba(0,0,0,0.13)';
      for (let r = 0; r < 10; r++) { g.fillRect(0, r * bh, S, 3); const off = (r % 2) * bw / 2; for (let k = 0; k < 5; k++) g.fillRect(off + k * bw, r * bh, 3, bh); }
      break;
    }
    case 'panel': case 'darkboards': {   // vertical wood panelling
      const r = rand(look === 'panel' ? 5 : 6);
      const n = look === 'panel' ? 8 : 12;
      for (let i = 0; i < n; i++) {
        const tone = 215 + Math.floor(r() * 40);
        g.fillStyle = `rgb(${tone},${tone - 8},${tone - 18})`; g.fillRect(i * S / n, 0, S / n, S);
        g.globalAlpha = 0.18; g.fillStyle = '#5a3a20';
        for (let l = 0; l < 7; l++) g.fillRect(i * S / n + r() * S / n, 0, 1.5, S);
        g.globalAlpha = 1;
        g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(i * S / n, 0, 3, S);
      }
      break;
    }
    case 'boards': {   // horizontal boards for the low wall
      const r = rand(9);
      for (let i = 0; i < 8; i++) {
        const tone = 205 + Math.floor(r() * 45);
        g.fillStyle = `rgb(${tone},${tone - 12},${tone - 30})`; g.fillRect(0, i * S / 8, S, S / 8);
        g.globalAlpha = 0.16; g.fillStyle = '#4a2a10'; for (let l = 0; l < 5; l++) g.fillRect(0, i * S / 8 + r() * S / 8, S, 1.2); g.globalAlpha = 1;
        g.fillStyle = 'rgba(0,0,0,0.38)'; g.fillRect(0, i * S / 8, S, 3);
      }
      break;
    }
    case 'matte': {
      noise(g, S, S, 9000, 0.05, false, 4, 2);
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 0, 2, S); g.fillRect(S / 2, 0, 2, S); g.fillRect(0, S / 2, S, 2);
      break;
    }
    case 'frost': {
      const gr = g.createLinearGradient(0, 0, 0, S); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.5, '#e4f1f8'); gr.addColorStop(1, '#ffffff');
      g.fillStyle = gr; g.fillRect(0, 0, S, S);
      const r = rand(17);
      g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 1.2;
      for (let i = 0; i < 60; i++) {   // frost ferns
        const x = r() * S, y = r() * S, a = r() * Math.PI * 2;
        for (let k = 0; k < 5; k++) { const l = 10 + r() * 22, b = a + (r() - 0.5) * 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(b) * l, y + Math.sin(b) * l); g.stroke(); }
      }
      g.fillStyle = 'rgba(90,150,190,0.35)'; g.fillRect(0, 0, 3, S); g.fillRect(S / 2, 0, 3, S);
      break;
    }
    case 'tiles': {
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.fillStyle = (i + j) % 2 ? '#ffffff' : '#eef3f6'; g.fillRect(i * S / 8, j * S / 8, S / 8, S / 8); }
      g.fillStyle = 'rgba(0,0,0,0.15)'; for (let i = 0; i <= 8; i++) { g.fillRect(i * S / 8, 0, 2, S); g.fillRect(0, i * S / 8, S, 2); }
      break;
    }
    case 'pro': {
      noise(g, S, S, 8000, 0.05, false, 4, 2);
      g.fillStyle = 'rgba(0,0,0,0.2)'; for (let i = 0; i < 4; i++) g.fillRect(i * S / 4, 0, 3, S);
      break;
    }
  }
  return c;
}

// ---------------------------------------------------------------- the crest, plates, banners, boards
export function crestCanvas(ctx: KitContext, size = 256) {
  const [c, g] = canvas(size, size);
  drawCrest(g, ctx, size / 2, size / 2, size * 0.8);
  return c;
}

export const PLATE_LOOKS: Record<string, [string, string, string]> = {
  plate_tape: ['#f3f1e8', '#1a1a1a', '600 56px "Comic Sans MS", "Segoe Print", cursive'], plate_wood: ['#6b4423', '#f3e2bf', '700 60px Georgia, serif'],
  plate_brass: ['#c9a44a', '#2a1d08', '700 60px "Oswald", Arial, sans-serif'], plate_led: ['#07090c', '#7fe6ff', '700 60px "Oswald", Arial, sans-serif'],
  plate_gold: ['#d4af37', '#2a1d08', '700 60px "Oswald", Georgia, serif'], default: ['#2b2e34', '#f2f4f6', '700 60px "Oswald", Arial, sans-serif'],
};
export function plateCanvas(name: string, number: number, style: string) {
  const [c, g] = canvas(512, 128);
  const [bg, ink, font] = PLATE_LOOKS[style] ?? PLATE_LOOKS.default;
  if (style === 'plate_brass' || style === 'plate_gold') {
    const gr = g.createLinearGradient(0, 0, 512, 128); gr.addColorStop(0, bg); gr.addColorStop(0.5, '#fff1b8'); gr.addColorStop(1, bg); g.fillStyle = gr;
  } else g.fillStyle = bg;
  g.fillRect(0, 0, 512, 128);
  if (style === 'plate_wood') { g.fillStyle = 'rgba(0,0,0,0.18)'; for (let i = 0; i < 128; i += 9) g.fillRect(0, i, 512, 2); }
  if (style === 'plate_tape') { g.fillStyle = 'rgba(0,0,0,0.06)'; for (let i = 0; i < 512; i += 14) g.fillRect(i, 0, 2, 128); }
  g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink;
  if (style === 'plate_led') { g.shadowColor = ink; g.shadowBlur = 18; }
  let text = `${number}  ${name}`.trim().toUpperCase();
  while (g.measureText(text).width > 480 && text.length > 4) text = text.slice(0, -2) + '…';
  g.fillText(text, 256, 66);
  return c;
}

export function bannerCanvas(year: string, c1: string, c2: string, i: number) {
  const [c, g] = canvas(256, 512);
  g.fillStyle = c1; g.fillRect(0, 0, 256, 512);
  g.fillStyle = c2; g.fillRect(0, 0, 256, 40); g.fillRect(0, 440, 256, 24);
  g.beginPath(); g.moveTo(0, 464); g.lineTo(128, 512); g.lineTo(256, 464); g.closePath(); g.fillStyle = c1; g.fill();
  g.fillStyle = c2; g.font = '700 50px "Oswald", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(['ЧЕМПИОН', 'КУБОК', 'ЛИГА'][i % 3], 128, 140); g.font = '700 88px "Oswald", Arial, sans-serif'; g.fillText(year, 128, 260);
  g.font = '600 34px "Oswald", Arial, sans-serif'; g.fillText('ASA', 128, 380);
  return c;
}

export function mottoCanvas(text: string, color: string, neon: boolean) {
  const [c, g] = canvas(1024, 128);
  // the largest size that fits the board with room for the glow
  let size = 80;
  g.font = `700 ${size}px "Oswald", Arial, sans-serif`;
  while (size > 30 && g.measureText(text).width > 940) { size -= 4; g.font = `700 ${size}px "Oswald", Arial, sans-serif`; }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (neon) { g.shadowColor = color; g.shadowBlur = 26; }
  g.fillStyle = color; g.fillText(text, 512, 66);
  if (neon) { g.shadowBlur = 0; g.fillStyle = '#ffffff'; g.font = `500 ${size}px "Oswald", Arial, sans-serif`; g.globalAlpha = 0.6; g.fillText(text, 512, 66); }
  return c;
}

export function numberCanvas(n: number, color: string, neon: boolean) {
  const [c, g] = canvas(256, 256);
  g.font = '800 190px "Oswald", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (neon) { g.shadowColor = color; g.shadowBlur = 30; g.lineWidth = 14; g.strokeStyle = color; g.strokeText(String(n), 128, 136); g.shadowBlur = 0; g.lineWidth = 5; g.strokeStyle = '#ffffff'; g.strokeText(String(n), 128, 136); }
  else { g.fillStyle = color; g.fillText(String(n), 128, 136); }
  return c;
}

export function photoWallCanvas(c1: string, c2: string) {
  const [c, g] = canvas(768, 256);
  g.clearRect(0, 0, 768, 256);
  const r = rand(7);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) {
    const x = 10 + i * 126, y = 10 + j * 120;
    g.fillStyle = '#f4f4f4'; g.fillRect(x, y, 112, 108);
    const gr = g.createLinearGradient(0, y, 0, y + 80); gr.addColorStop(0, (i + j) % 2 ? c2 : c1); gr.addColorStop(1, '#2a3a4a');
    g.fillStyle = gr; g.fillRect(x + 8, y + 8, 96, 74);
    g.fillStyle = 'rgba(0,0,0,0.45)';
    for (let k = 0; k < 5; k++) { const px = x + 16 + r() * 76, py = y + 34 + r() * 30; g.beginPath(); g.arc(px, py, 6, 0, Math.PI * 2); g.fill(); g.fillRect(px - 5, py + 6, 10, 16); }
    g.fillStyle = '#333'; g.fillRect(x + 22, y + 90, 68, 6);
  }
  return c;
}

export function whiteboardCanvas() {
  const [c, g] = canvas(512, 256);
  g.fillStyle = '#f6f7f8'; g.fillRect(0, 0, 512, 256);
  g.strokeStyle = '#2b6cb0'; g.lineWidth = 5; g.beginPath(); g.roundRect(30, 26, 452, 204, 50); g.stroke();
  g.strokeStyle = '#d63b3b'; g.beginPath(); g.moveTo(256, 26); g.lineTo(256, 230); g.stroke();
  g.strokeStyle = '#2b6cb0'; g.beginPath(); g.arc(256, 128, 34, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = '#111'; g.lineWidth = 4;
  for (const [x1, y1, x2, y2] of [[110, 90, 190, 160], [190, 160, 330, 80], [330, 80, 410, 150], [130, 200, 230, 80]]) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
  g.fillStyle = '#111'; for (const [x, y] of [[110, 90], [190, 160], [330, 80], [410, 150]]) { g.beginPath(); g.arc(x, y, 8, 0, Math.PI * 2); g.fill(); }
  g.strokeStyle = '#d63b3b'; g.lineWidth = 3;
  for (const [x, y] of [[300, 190], [360, 200]]) { g.beginPath(); g.moveTo(x - 8, y - 8); g.lineTo(x + 8, y + 8); g.moveTo(x + 8, y - 8); g.lineTo(x - 8, y + 8); g.stroke(); }
  return c;
}

/** The board on the wall: the next match, the club against its guests, the day and the face-off time. */
export function scoreboardCanvas(club: string) {
  const [c, g] = canvas(768, 256);
  g.fillStyle = '#0b0d10'; g.fillRect(0, 0, 768, 256);
  g.fillStyle = 'rgba(255,255,255,0.04)'; for (let x = 0; x < 768; x += 6) g.fillRect(x, 0, 2, 256);   // the LED grid
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '600 26px "Oswald", Arial, sans-serif'; g.fillStyle = '#7fe6ff'; g.fillText('СЛЕДУЮЩИЙ МАТЧ', 384, 30);
  g.font = '700 40px "Oswald", Arial, sans-serif'; g.fillStyle = '#e8eef4';
  g.fillText(club.toUpperCase().slice(0, 12), 170, 112); g.fillText('ГОСТИ', 598, 112);
  g.font = '700 64px "Oswald", Arial, sans-serif'; g.fillStyle = '#ffd166'; g.shadowColor = '#ffd166'; g.shadowBlur = 18;
  g.fillText('19:00', 384, 118);
  g.shadowBlur = 0;
  g.font = '600 28px "Oswald", Arial, sans-serif'; g.fillStyle = '#ff5a3c'; g.fillText('СБ · ДОМАШНЯЯ АРЕНА', 384, 206);
  return c;
}

/** The TV picture: a score and a running ticker; `tick()` redraws it. */
export function tvScreen(club: string, c1: string, c2: string) {
  const [c, g] = canvas(512, 288);
  const t = texture(c);
  const news = `${club.toUpperCase()}  •  СЛЕДУЮЩИЙ МАТЧ В СУББОТУ 19:00  •  СОСТАВ УТВЕРЖДЁН  •  РАЗМИНКА ЧЕРЕЗ 20 МИНУТ  •  `;
  let offset = 0, scene = 0, sceneT = 0, left = 2 * 3600 + 14 * 60 + 37;
  const name = club.toUpperCase().slice(0, 10);
  const tick = (dt: number) => {
    offset = (offset + dt * 90) % 1400;
    sceneT += dt; left = Math.max(0, left - dt);
    if (sceneT > (scene === 0 ? 9 : 6)) { sceneT = 0; scene = (scene + 1) % 3; }
    const gr = g.createLinearGradient(0, 0, 0, 288); gr.addColorStop(0, scene === 2 ? '#163a26' : '#0d1b2e'); gr.addColorStop(1, '#071018');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 288);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (scene === 0) {   // the next match: the two clubs, the face-off, a countdown that runs
      g.fillStyle = '#7fe6ff'; g.font = '600 24px "Oswald", Arial, sans-serif'; g.fillText('СЛЕДУЮЩИЙ МАТЧ', 256, 26);
      g.fillStyle = c1; g.beginPath(); g.roundRect(30, 48, 190, 92, 12); g.fill();
      g.fillStyle = c2; g.beginPath(); g.roundRect(292, 48, 190, 92, 12); g.fill();
      g.font = '700 30px "Oswald", Arial, sans-serif';
      g.fillStyle = inkOf(c1); g.fillText(name, 125, 94);
      g.fillStyle = inkOf(c2); g.fillText('ГОСТИ', 387, 94);
      g.fillStyle = '#ffffff'; g.font = '700 34px "Oswald", Arial, sans-serif'; g.fillText('VS', 256, 94);
      const s = Math.floor(left), hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
      g.fillStyle = '#ffd166'; g.font = '700 40px "Oswald", Arial, sans-serif';
      g.fillText(`${hh}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`, 256, 180);
      g.fillStyle = '#c9d6e3'; g.font = '600 20px "Oswald", Arial, sans-serif'; g.fillText('ДО ВБРАСЫВАНИЯ · СБ 19:00', 256, 214);
    } else if (scene === 1) {
      g.fillStyle = c1; g.fillRect(40, 60, 190, 110); g.fillStyle = c2; g.fillRect(282, 60, 190, 110);
      g.font = '700 86px "Oswald", Arial, sans-serif';
      g.fillStyle = '#ffffff'; g.fillText('3', 135, 116); g.fillText('1', 377, 116);
      g.fillStyle = '#ffd166'; g.font = '700 34px "Oswald", Arial, sans-serif'; g.fillText('Прошлый матч · победа', 256, 200);
    } else {   // the rink from above, a puck sliding across
      g.fillStyle = '#eaf4fb'; g.beginPath(); g.roundRect(40, 30, 432, 190, 60); g.fill();
      g.fillStyle = '#d63b3b'; g.fillRect(254, 30, 4, 190); g.fillStyle = '#2b6cb0'; g.fillRect(170, 30, 4, 190); g.fillRect(338, 30, 4, 190);
      const px = 80 + ((offset * 0.6) % 350);
      g.fillStyle = '#111'; g.beginPath(); g.arc(px, 125 + Math.sin(offset / 40) * 50, 7, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = '#e5322d'; g.fillRect(0, 236, 512, 52);
    g.fillStyle = '#fff'; g.font = '600 30px "Oswald", Arial, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(news + news, 512 - offset, 262);
    t.needsUpdate = true;
  };
  tick(0);
  return { map: t, tick };
}
/** Black or white, whichever reads on this colour. */
function inkOf(hex: string) { const c = new THREE.Color(hex); return c.r * 0.3 + c.g * 0.59 + c.b * 0.11 > 0.6 ? '#111111' : '#ffffff'; }

/** A soft rounded-rectangle shadow (alpha in the red channel, white elsewhere). */
export function blobCanvas() {
  const S = 128;
  const [c, g] = canvas(S, S);
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
  g.filter = 'blur(14px)';
  g.fillStyle = '#fff'; g.beginPath(); g.roundRect(26, 26, S - 52, S - 52, 18); g.fill();
  g.filter = 'none';
  return c;
}
/** A round soft puff (steam, light pools). */
export function puffCanvas() {
  const S = 128;
  const [c, g] = canvas(S, S);
  const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  return c;
}
/** Dark at the bottom fading up: the soft shade along the foot of the walls. */
export function shadeCanvas() {
  const [c, g] = canvas(4, 64);
  const gr = g.createLinearGradient(0, 64, 0, 0); gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 64);
  return c;
}

// ---------------------------------------------------------------- rugs (a flat floor thing: the pattern over its whole top)
export type RugPattern = 'stripes' | 'rink' | 'crest' | 'border' | 'round' | 'shag' | 'geo';
/** The rug's face, `aspect` = its length over its width. `base` the field colour, `accent` the second colour. */
export function rugCanvas(pattern: RugPattern, base: string, accent: string, aspect: number, crest: HTMLCanvasElement | HTMLImageElement | null) {
  const H = 256, W = Math.round(Math.max(1, Math.min(4, aspect)) * H);
  const [c, g] = canvas(W, H);
  const r = rand(pattern.length * 31 + W);
  g.fillStyle = base; g.fillRect(0, 0, W, H);
  const pale = '#f3efe4', gold = '#d9b23c';
  const weaveIt = (a: number) => {   // the knots of the weave and a soft pile
    noise(g, W, H, W * 40, a, false, 7, 2); noise(g, W, H, W * 30, a * 0.8, true, 8, 2);
    g.fillStyle = `rgba(0,0,0,${a * 0.5})`; for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1);
  };
  switch (pattern) {
    case 'stripes': {   // a runner: bands near the ends, thin lines along its length
      for (const x of [0.08, 0.92]) { g.fillStyle = accent; g.fillRect(W * x - 22, 0, 44, H); g.fillStyle = pale; g.fillRect(W * x - 30, 0, 6, H); g.fillRect(W * x + 24, 0, 6, H); }
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(0, H * 0.18, W, 5); g.fillRect(0, H * 0.82 - 5, W, 5);
      g.fillStyle = accent; g.fillRect(W * 0.2, H * 0.47, W * 0.6, 14);
      weaveIt(0.12);
      break;
    }
    case 'rink': {   // the ice from above: boards, red centre line, blue lines, the face-off circles
      g.fillStyle = '#eef6fb'; g.beginPath(); g.roundRect(10, 10, W - 20, H - 20, H * 0.28); g.fill();
      g.strokeStyle = base; g.lineWidth = 10; g.beginPath(); g.roundRect(10, 10, W - 20, H - 20, H * 0.28); g.stroke();
      g.fillStyle = '#d63b3b'; g.fillRect(W / 2 - 5, 14, 10, H - 28);
      g.fillStyle = '#2b6cb0'; g.fillRect(W * 0.33 - 6, 14, 12, H - 28); g.fillRect(W * 0.67 - 6, 14, 12, H - 28);
      g.strokeStyle = '#2b6cb0'; g.lineWidth = 4; g.beginPath(); g.arc(W / 2, H / 2, H * 0.2, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = '#d63b3b';
      for (const x of [0.16, 0.84]) for (const y of [0.3, 0.7]) { g.beginPath(); g.arc(W * x, H * y, H * 0.12, 0, Math.PI * 2); g.stroke(); }
      g.fillStyle = '#d63b3b'; g.fillRect(W * 0.07, 14, 3, H - 28); g.fillRect(W * 0.93 - 3, 14, 3, H - 28);
      if (crest) g.drawImage(crest, W / 2 - H * 0.16, H / 2 - H * 0.16, H * 0.32, H * 0.32);
      weaveIt(0.07);
      break;
    }
    case 'crest': {   // the club's rug: a gold border, two bands in the club colours, the crest big in the middle
      g.fillStyle = gold; g.fillRect(0, 0, W, H);
      g.fillStyle = base; g.fillRect(12, 12, W - 24, H - 24);
      g.strokeStyle = accent; g.lineWidth = 8; g.strokeRect(30, 30, W - 60, H - 60);
      g.strokeStyle = gold; g.lineWidth = 2; g.strokeRect(42, 42, W - 84, H - 84);
      for (const x of [0.2, 0.8]) { g.fillStyle = accent; g.fillRect(W * x - 8, 42, 16, H - 84); }
      if (crest) g.drawImage(crest, W / 2 - H * 0.36, H / 2 - H * 0.36, H * 0.72, H * 0.72);
      weaveIt(0.1);
      break;
    }
    case 'border': case 'round': {   // an ornamental rug: borders of motifs, a medallion in the field
      const round = pattern === 'round';
      if (round) { g.fillStyle = base; g.fillRect(0, 0, W, H); }
      const ring = (k: number, col: string, lw: number) => {
        g.strokeStyle = col; g.lineWidth = lw; g.beginPath();
        if (round) g.ellipse(W / 2, H / 2, W / 2 - k, H / 2 - k, 0, 0, Math.PI * 2); else g.rect(k, k, W - 2 * k, H - 2 * k);
        g.stroke();
      };
      ring(10, accent, 16); ring(26, pale, 4); ring(40, accent, 6);
      // motifs along the border
      g.fillStyle = pale;
      const n = Math.round(W / 26);
      for (let i = 0; i < n; i++) for (const y of round ? [] : [18, H - 18]) { const x = (i + 0.5) * W / n; g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x + 6, y); g.lineTo(x, y + 6); g.lineTo(x - 6, y); g.fill(); }
      if (round) for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2, x = W / 2 + Math.cos(a) * (W / 2 - 18), y = H / 2 + Math.sin(a) * (H / 2 - 18); g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill(); }
      // the medallion
      g.save(); g.translate(W / 2, H / 2);
      for (let k = 0; k < 4; k++) {
        g.fillStyle = k % 2 ? pale : accent; g.globalAlpha = 0.9;
        const s = (H * 0.32) * (1 - k * 0.22);
        g.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, rr = i % 2 ? s * 0.72 : s; g.lineTo(Math.cos(a) * rr * (round ? 1 : 1.5), Math.sin(a) * rr); } g.closePath(); g.fill();
      }
      g.restore(); g.globalAlpha = 1;
      if (!round) for (const x of [0.18, 0.82]) for (const y of [0.3, 0.7]) { g.fillStyle = accent; g.globalAlpha = 0.7; g.beginPath(); g.arc(W * x, H * y, 10, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; }
      weaveIt(0.12);
      break;
    }
    case 'shag': {   // long soft pile: strands in light and shade
      for (let i = 0; i < W * 60; i++) {
        const x = r() * W, y = r() * H, l = 3 + r() * 7, a = r() * Math.PI * 2;
        g.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.2)'; g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
      }
      break;
    }
    case 'geo': {   // diamonds and zigzags
      const n = Math.max(3, Math.round(aspect * 3));
      for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) {
        const x = (i + 0.5) * W / n, y = (j + 0.5) * H / 3, s = Math.min(W / n, H / 3) * 0.42;
        g.fillStyle = (i + j) % 2 ? accent : pale; g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s, y); g.lineTo(x, y + s); g.lineTo(x - s, y); g.fill();
        g.fillStyle = base; g.beginPath(); g.moveTo(x, y - s * 0.45); g.lineTo(x + s * 0.45, y); g.lineTo(x, y + s * 0.45); g.lineTo(x - s * 0.45, y); g.fill();
      }
      g.strokeStyle = accent; g.lineWidth = 10; g.strokeRect(5, 5, W - 10, H - 10);
      weaveIt(0.1);
      break;
    }
  }
  return c;
}

// ---------------------------------------------------------------- the team door
/** One atlas for the door: the left half is the tunnel to the ice seen through the open door (dark, the rink's glow at
 *  its end), the top of the right half the lit sign over the door. */
export function doorCanvas(c1: string) {
  const [c, g] = canvas(512, 512);
  // the tunnel
  const gr = g.createLinearGradient(0, 512, 0, 0); gr.addColorStop(0, '#05070b'); gr.addColorStop(0.55, '#0b1622'); gr.addColorStop(1, '#05070b');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 512);
  const glow = g.createRadialGradient(128, 300, 6, 128, 300, 120); glow.addColorStop(0, 'rgba(200,236,255,0.95)'); glow.addColorStop(0.25, 'rgba(120,190,255,0.55)'); glow.addColorStop(1, 'rgba(40,80,140,0)');
  g.fillStyle = glow; g.fillRect(0, 120, 256, 360);
  g.strokeStyle = 'rgba(160,210,255,0.22)'; g.lineWidth = 2;   // the tunnel's lines running to the light
  for (const [x0, y0] of [[0, 0], [256, 0], [0, 512], [256, 512], [0, 256], [256, 256]]) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(128, 300); g.stroke(); }
  g.fillStyle = c1; g.globalAlpha = 0.35; g.fillRect(0, 470, 256, 42); g.globalAlpha = 1;   // a carpet strip in the club colour
  // the sign
  g.fillStyle = '#0a0c10'; g.fillRect(256, 0, 256, 96);
  g.font = '700 54px "Oswald", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#7fe6ff'; g.shadowColor = '#7fe6ff'; g.shadowBlur = 16; g.fillText('НА ЛЁД', 384, 50); g.shadowBlur = 0;
  return c;
}
