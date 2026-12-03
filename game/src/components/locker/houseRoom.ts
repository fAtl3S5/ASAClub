// The rooms of the house (/house), drawn like the locker room's shell (lockerRoom.ts: a base slab, the floor, four walls
// each in a full and a low cut-away version) but furnished as a home: wallpaper, plaster or tiles over a wainscot, parquet,
// carpet or tiles on the floor, white skirting and a cornice, high windows on the back wall and a tall one on the right
// wall with a view of the club town, and a doorway in the front wall that shows the hall beyond. Also the painted canvases
// the house things use (rugs, paintings, the town view, the arcade screen).
// `shellFor` is the scene's one entry point: a `house_<room>` kind gets a house room, anything else the locker room shell.
import * as THREE from 'three';
import { canvas } from './kitTemplates';
import { rand, shadeCanvas } from './lockerArt';
import { ROOM_H, type Collapse, type LightReq, type Pool } from './lockerItems';
import type { MatBank } from './lockerMats';
import { SIDES, WALL_T, buildShell, mergeTree, type RoomStyle, type Shell, type Side } from './lockerRoom';
import { isHouseKind } from './lockerTypes';

const LOW_H = 0.42;

// ---------------------------------------------------------------- canvases
function noise(g: CanvasRenderingContext2D, w: number, h: number, n: number, alpha: number, light: boolean, seed = 3, size = 2) {
  const r = rand(seed);
  g.fillStyle = light ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
  for (let i = 0; i < n; i++) g.fillRect(r() * w, r() * h, size, size);
}

export type HouseWall = 'damask' | 'stripes' | 'plaster' | 'subway' | 'bathtile' | 'mosaic' | 'panel' | 'beadboard' | 'dots';
/** Light wall patterns (the colour multiplies them); one canvas covers 2 × 2 m. */
export function houseWallCanvas(look: HouseWall): HTMLCanvasElement {
  const S = 512;
  const [c, g] = canvas(S, S);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, S, S);
  switch (look) {
    case 'damask': {   // a soft wallpaper: rows of medallions between thin lines
      noise(g, S, S, 6000, 0.03, false, 4, 2);
      g.strokeStyle = 'rgba(120,100,70,0.16)'; g.fillStyle = 'rgba(120,100,70,0.1)'; g.lineWidth = 2;
      for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) {
        const x = col * S / 4 + (row % 2) * S / 8 + S / 8, y = row * S / 4 + S / 8;
        g.beginPath(); g.ellipse(x, y, 18, 30, 0, 0, Math.PI * 2); g.stroke();
        g.beginPath(); g.ellipse(x, y, 7, 14, 0, 0, Math.PI * 2); g.fill();
        for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x, y - 30); g.quadraticCurveTo(x + s * 26, y - 40, x + s * 30, y - 20); g.stroke(); g.beginPath(); g.moveTo(x, y + 30); g.quadraticCurveTo(x + s * 26, y + 40, x + s * 30, y + 20); g.stroke(); }
      }
      break;
    }
    case 'stripes': {   // a linen wallpaper with broad soft stripes
      noise(g, S, S, 9000, 0.04, false, 5, 2);
      for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? 'rgba(0,0,0,0.06)' : 'rgba(0,0,0,0)'; g.fillRect(i * S / 8, 0, S / 8, S); }
      g.fillStyle = 'rgba(0,0,0,0.08)'; for (let i = 0; i < 8; i++) g.fillRect(i * S / 8 + S / 16, 0, 2, S);
      break;
    }
    case 'dots': {   // the playroom: plaster with confetti dots
      noise(g, S, S, 9000, 0.04, false, 6, 3);
      const r = rand(44);
      for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(0,0,0,${0.05 + r() * 0.06})`; g.beginPath(); g.arc(r() * S, r() * S, 4 + r() * 8, 0, Math.PI * 2); g.fill(); }
      break;
    }
    case 'plaster': {
      noise(g, S, S, 26000, 0.035, false, 7, 3); noise(g, S, S, 16000, 0.05, true, 8, 3);
      break;
    }
    case 'subway': {   // white kitchen bricks
      const bh = S / 16, bw = S / 4;
      g.fillStyle = '#fbfbf9'; g.fillRect(0, 0, S, S);
      g.fillStyle = 'rgba(0,0,0,0.16)';
      for (let r = 0; r < 16; r++) { g.fillRect(0, r * bh, S, 3); const off = (r % 2) * bw / 2; for (let k = 0; k < 5; k++) g.fillRect(off + k * bw, r * bh, 3, bh); }
      g.fillStyle = 'rgba(255,255,255,0.6)'; for (let r = 0; r < 16; r++) g.fillRect(0, r * bh + 4, S, 2);
      break;
    }
    case 'bathtile': case 'mosaic': {
      const n = look === 'mosaic' ? 16 : 8;
      const r = rand(look === 'mosaic' ? 12 : 13);
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = 238 + Math.floor(r() * 17); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(i * S / n, j * S / n, S / n, S / n); }
      g.fillStyle = 'rgba(0,0,0,0.18)'; for (let i = 0; i <= n; i++) { g.fillRect(i * S / n, 0, 2, S); g.fillRect(0, i * S / n, S, 2); }
      break;
    }
    case 'panel': {   // raised wood panels (the study's wainscot)
      const r = rand(15);
      g.fillStyle = '#e9dcc8'; g.fillRect(0, 0, S, S);
      noise(g, S, S, 9000, 0.06, false, 3, 2);
      for (let i = 0; i < 4; i++) {
        const x = i * S / 4;
        g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(x + 16, 30, S / 4 - 32, 3); g.fillRect(x + 16, 30, 3, S - 60);
        g.fillStyle = 'rgba(255,255,255,0.45)'; g.fillRect(x + 16, S - 33, S / 4 - 32, 3); g.fillRect(x + S / 4 - 19, 30, 3, S - 60);
        g.globalAlpha = 0.12; g.fillStyle = '#4a2a10'; for (let l = 0; l < 6; l++) g.fillRect(x + 20 + r() * (S / 4 - 40), 34, 1.2, S - 68); g.globalAlpha = 1;
      }
      break;
    }
    case 'beadboard': {
      for (let i = 0; i < 16; i++) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(i * S / 16, 0, 2, S); g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(i * S / 16 + 3, 0, 2, S); }
      break;
    }
  }
  return c;
}

export type HouseFloor = 'herringbone' | 'oak' | 'laminate' | 'carpet' | 'tiles' | 'checker' | 'marble' | 'mosaic' | 'walnut';
/** House floors (full colour); one canvas covers 2 × 2 cells. */
export function houseFloorCanvas(look: HouseFloor): HTMLCanvasElement {
  const S = 512;
  const [c, g] = canvas(S, S);
  const r = rand(look.length * 7 + 3);
  const plankGrain = (x: number, y: number, w: number, h: number, base: [number, number, number], vertical: boolean) => {
    const t = Math.floor(r() * 26) - 13;
    g.fillStyle = `rgb(${base[0] + t},${base[1] + t},${base[2] + t})`; g.fillRect(x, y, w, h);
    g.globalAlpha = 0.14; g.fillStyle = '#2a160a';
    for (let l = 0; l < 5; l++) { if (vertical) g.fillRect(x + 2 + r() * (w - 4), y, 1.2, h); else g.fillRect(x, y + 2 + r() * (h - 4), w, 1.2); }
    g.globalAlpha = 1; g.fillStyle = 'rgba(30,15,5,0.5)'; g.fillRect(x, y, vertical ? 2 : w, vertical ? h : 2); g.fillRect(x, y, vertical ? w : 2, vertical ? 2 : h);
  };
  switch (look) {
    case 'herringbone': case 'walnut': {   // a chevron of short planks
      const base: [number, number, number] = look === 'walnut' ? [120, 78, 48] : [196, 150, 98];
      g.fillStyle = `rgb(${base.join(',')})`; g.fillRect(0, 0, S, S);
      const L = S / 4, Wd = S / 16;
      g.save();
      for (let row = -2; row < 10; row++) for (let col = -1; col < 6; col++) {
        const x = col * L, y = row * Wd * 2 + col * Wd * 2;
        g.save(); g.translate(x, y); g.rotate(Math.PI / 4); plankGrain(0, 0, L * 0.7, Wd, base, false); g.restore();
        g.save(); g.translate(x + L * 0.5, y + L * 0.5 - Wd * 0.7); g.rotate(-Math.PI / 4); plankGrain(0, 0, L * 0.7, Wd, base, false); g.restore();
      }
      g.restore();
      break;
    }
    case 'oak': {
      const n = 8, pl = S / 2;
      for (let col = 0; col < n; col++) for (let k = -1; k < 3; k++) plankGrain(col * S / n, k * pl + (col % 3) * pl / 3, S / n, pl, [204, 160, 108], true);
      break;
    }
    case 'laminate': {
      const n = 6, pl = S / 1.5;
      for (let col = 0; col < n; col++) for (let k = -1; k < 3; k++) plankGrain(col * S / n, k * pl + (col % 2) * pl / 2, S / n, pl, [222, 205, 178], true);
      break;
    }
    case 'carpet': {
      g.fillStyle = '#d9d4cc'; g.fillRect(0, 0, S, S);
      noise(g, S, S, 40000, 0.07, false, 3, 2); noise(g, S, S, 30000, 0.08, true, 4, 2);
      break;
    }
    case 'tiles': {   // large stone-look tiles
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 214 + Math.floor(r() * 20); g.fillStyle = `rgb(${v},${v - 3},${v - 8})`; g.fillRect(i * S / 4, j * S / 4, S / 4, S / 4); }
      noise(g, S, S, 12000, 0.05, false, 9, 2);
      g.fillStyle = 'rgba(80,70,60,0.45)'; for (let i = 0; i <= 4; i++) { g.fillRect(i * S / 4 - 1, 0, 3, S); g.fillRect(0, i * S / 4 - 1, S, 3); }
      break;
    }
    case 'checker': {   // the kitchen's black and white
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.fillStyle = (i + j) % 2 ? '#2b2d31' : '#f1efe9'; g.fillRect(i * S / 8, j * S / 8, S / 8, S / 8); }
      noise(g, S, S, 9000, 0.05, true, 7, 2);
      break;
    }
    case 'mosaic': {   // the bath's small tiles, two tones of blue-grey
      for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) { const k = r(); g.fillStyle = k < 0.15 ? '#8fb3c4' : k < 0.5 ? '#d7e3e8' : '#e9eff1'; g.fillRect(i * S / 16, j * S / 16, S / 16, S / 16); }
      g.fillStyle = 'rgba(255,255,255,0.8)'; for (let i = 0; i <= 16; i++) { g.fillRect(i * S / 16, 0, 2, S); g.fillRect(0, i * S / 16, S, 2); }
      break;
    }
    case 'marble': {
      g.fillStyle = '#f2f0ec'; g.fillRect(0, 0, S, S);
      g.strokeStyle = 'rgba(120,120,130,0.35)';
      for (let v = 0; v < 14; v++) {
        g.lineWidth = 0.6 + r() * 1.8; g.beginPath();
        let x = r() * S, y = 0; g.moveTo(x, y);
        while (y < S) { x += (r() - 0.5) * 50; y += 20 + r() * 30; g.lineTo(x, y); }
        g.stroke();
      }
      g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, 0, S, 2); g.fillRect(0, 0, 2, S); g.fillRect(S / 2, 0, 2, S); g.fillRect(0, S / 2, S, 2);
      break;
    }
  }
  return c;
}

/** The club town seen from a window: sky, far hills, the town's roofs and the arena with a band in the club colour. */
export function townViewCanvas(c1: string, night = false): HTMLCanvasElement {
  const W = 512, H = 320;
  const [c, g] = canvas(W, H);
  const sky = g.createLinearGradient(0, 0, 0, H);
  if (night) { sky.addColorStop(0, '#0d1630'); sky.addColorStop(1, '#3a3f6b'); } else { sky.addColorStop(0, '#6fb3ea'); sky.addColorStop(0.75, '#cfe6f6'); sky.addColorStop(1, '#f4ead6'); }
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  const r = rand(77);
  if (!night) { g.fillStyle = 'rgba(255,255,255,0.85)'; for (let i = 0; i < 5; i++) { const x = r() * W, y = 30 + r() * 70; for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(x + k * 18, y + (k % 2) * 6, 26, 12, 0, 0, Math.PI * 2); g.fill(); } } }
  g.fillStyle = night ? '#1f2547' : '#9fb7a6';   // far hills
  g.beginPath(); g.moveTo(0, H * 0.62); for (let x = 0; x <= W; x += 32) g.lineTo(x, H * 0.55 + Math.sin(x * 0.02) * 16 + r() * 8); g.lineTo(W, H); g.lineTo(0, H); g.fill();
  // the arena: a wide dome with the club band
  const ax = W * 0.62, ay = H * 0.66;
  g.fillStyle = night ? '#2c3352' : '#e7ecef'; g.beginPath(); g.ellipse(ax, ay, 120, 46, 0, Math.PI, 0); g.fill();
  g.fillRect(ax - 120, ay - 2, 240, 30);
  g.fillStyle = c1; g.fillRect(ax - 118, ay + 6, 236, 9);
  if (night) { g.fillStyle = 'rgba(255,230,160,0.9)'; for (let i = 0; i < 12; i++) g.fillRect(ax - 110 + i * 19, ay + 18, 8, 4); }
  // the town's roofs in front
  for (let i = 0; i < 14; i++) {
    const bw = 30 + r() * 40, bh = 40 + r() * 70, x = i * 38 - 10, y = H - bh;
    g.fillStyle = night ? '#252a46' : ['#d9cbb4', '#c7b39a', '#e4ddd0', '#bfc8cf'][i % 4]; g.fillRect(x, y, bw, bh);
    g.fillStyle = night ? '#171b33' : ['#b5523e', '#7d5a4a', '#5f6b7a', '#9a4b3b'][i % 4];
    g.beginPath(); g.moveTo(x - 4, y); g.lineTo(x + bw / 2, y - 16 - r() * 10); g.lineTo(x + bw + 4, y); g.fill();
    for (let wy = y + 10; wy < H - 10; wy += 16) for (let wx = x + 6; wx < x + bw - 8; wx += 12) {
      g.fillStyle = night ? (r() < 0.5 ? 'rgba(255,214,140,0.95)' : 'rgba(40,46,80,1)') : 'rgba(80,110,140,0.5)'; g.fillRect(wx, wy, 6, 8);
    }
  }
  g.fillStyle = night ? '#141a2c' : '#5f8f57';   // trees
  for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(20 + i * 60 + r() * 20, H - 8, 18 + r() * 12, 0, Math.PI * 2); g.fill(); }
  return c;
}

/** The hall beyond a doorway: a warm corridor with a runner, a lamp and a picture. */
export function hallCanvas(): HTMLCanvasElement {
  const W = 256, H = 512;
  const [c, g] = canvas(W, H);
  const wall = g.createLinearGradient(0, 0, 0, H); wall.addColorStop(0, '#e9dcc6'); wall.addColorStop(1, '#bfa98a');
  g.fillStyle = wall; g.fillRect(0, 0, W, H);
  g.fillStyle = '#d8c7aa'; g.fillRect(W * 0.25, H * 0.2, W * 0.5, H * 0.55);   // the far wall
  g.fillStyle = '#8a5a33'; g.beginPath(); g.moveTo(0, H); g.lineTo(W * 0.25, H * 0.75); g.lineTo(W * 0.75, H * 0.75); g.lineTo(W, H); g.fill();
  g.fillStyle = '#9c2f3f'; g.beginPath(); g.moveTo(W * 0.2, H); g.lineTo(W * 0.4, H * 0.75); g.lineTo(W * 0.6, H * 0.75); g.lineTo(W * 0.8, H); g.fill();
  g.fillStyle = '#5b3a22'; g.fillRect(W * 0.38, H * 0.33, W * 0.24, H * 0.16); g.fillStyle = '#7fa8c8'; g.fillRect(W * 0.4, H * 0.345, W * 0.2, H * 0.13);
  const lamp = g.createRadialGradient(W / 2, H * 0.22, 0, W / 2, H * 0.22, W * 0.5); lamp.addColorStop(0, 'rgba(255,236,190,0.9)'); lamp.addColorStop(1, 'rgba(255,236,190,0)');
  g.fillStyle = lamp; g.fillRect(0, 0, W, H * 0.6);
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 0, 10, H); g.fillRect(W - 10, 0, 10, H);
  return c;
}

/** A rug's pattern (light, the colour multiplies it): 'geo' diamonds, 'persian' medallion and borders, 'rings', 'stripes'. */
export function rugCanvas(look: 'geo' | 'persian' | 'rings' | 'stripes', level: number): HTMLCanvasElement {
  const S = 512;
  const [c, g] = canvas(S, look === 'stripes' ? S / 2 : S);
  const H = c.height;
  g.fillStyle = '#f4efe6'; g.fillRect(0, 0, S, H);
  noise(g, S, H, 20000, 0.06, false, 5, 2);
  switch (look) {
    case 'geo': {
      g.strokeStyle = 'rgba(40,40,40,0.55)'; g.lineWidth = 6;
      g.strokeRect(18, 18, S - 36, H - 36);
      for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
        const x = 50 + i * (S - 100) / 5, y = 50 + j * (H - 100) / 5;
        g.fillStyle = (i + j) % 2 ? 'rgba(40,40,40,0.4)' : 'rgba(0,0,0,0.12)';
        g.beginPath(); g.moveTo(x, y - 30); g.lineTo(x + 30, y); g.lineTo(x, y + 30); g.lineTo(x - 30, y); g.fill();
      }
      if (level >= 2) { g.lineWidth = 3; g.strokeRect(36, 36, S - 72, H - 72); }
      break;
    }
    case 'persian': {
      g.fillStyle = '#8c2f2f'; g.fillRect(0, 0, S, H);
      g.fillStyle = '#1f3557'; g.fillRect(20, 20, S - 40, H - 40);
      g.fillStyle = '#c9a25a'; g.fillRect(34, 34, S - 68, H - 68);
      g.fillStyle = '#7d2626'; g.fillRect(46, 46, S - 92, H - 92);
      const r = rand(31);
      g.fillStyle = 'rgba(230,200,140,0.55)';
      for (let i = 0; i < 160; i++) { const x = 60 + r() * (S - 120), y = 60 + r() * (H - 120); g.beginPath(); g.arc(x, y, 3 + r() * 4, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = '#1f3557'; g.beginPath(); g.ellipse(S / 2, H / 2, S * 0.2, H * 0.24, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#c9a25a'; g.beginPath(); g.ellipse(S / 2, H / 2, S * 0.12, H * 0.15, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#8c2f2f'; g.beginPath(); g.ellipse(S / 2, H / 2, S * 0.05, H * 0.07, 0, 0, Math.PI * 2); g.fill();
      for (const [x, y] of [[90, 90], [S - 90, 90], [90, H - 90], [S - 90, H - 90]]) { g.fillStyle = '#c9a25a'; g.beginPath(); g.arc(x, y, 26, 0, Math.PI * 2); g.fill(); g.fillStyle = '#1f3557'; g.beginPath(); g.arc(x, y, 14, 0, Math.PI * 2); g.fill(); }
      break;
    }
    case 'rings': {
      for (let i = 0; i < 6; i++) { g.strokeStyle = i % 2 ? 'rgba(0,0,0,0.3)' : 'rgba(0,0,0,0.12)'; g.lineWidth = 16; g.beginPath(); g.arc(S / 2, H / 2, 40 + i * 36, 0, Math.PI * 2); g.stroke(); }
      break;
    }
    case 'stripes': {
      for (let i = 0; i < 12; i++) { g.fillStyle = i % 3 === 0 ? 'rgba(0,0,0,0.35)' : i % 3 === 1 ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.4)'; g.fillRect(i * S / 12, 0, S / 12, H); }
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, 10, S, 6); g.fillRect(0, H - 16, S, 6);
      break;
    }
  }
  return c;
}

/** A painting: 'abstract' colour fields, 'landscape' mountains over a lake, 'portrait' a hockey player, 'rink' an arena at night. */
export function paintingCanvas(kind: 'abstract' | 'landscape' | 'rink', c1: string): HTMLCanvasElement {
  const W = 384, H = kind === 'abstract' ? 384 : 256;
  const [c, g] = canvas(W, H);
  const r = rand(kind.length * 13);
  if (kind === 'abstract') {
    g.fillStyle = '#efe6d6'; g.fillRect(0, 0, W, H);
    const cols = [c1, '#2f4b6e', '#e2a33b', '#c65a46', '#7fa38a'];
    for (let i = 0; i < 9; i++) { g.globalAlpha = 0.85; g.fillStyle = cols[i % cols.length]; g.beginPath(); g.arc(r() * W, r() * H, 30 + r() * 70, 0, Math.PI * 2); g.fill(); }
    g.globalAlpha = 1; g.strokeStyle = '#1d1d1d'; g.lineWidth = 6; g.beginPath(); g.moveTo(30, H * 0.7); g.bezierCurveTo(W * 0.3, H * 0.2, W * 0.6, H * 0.9, W - 30, H * 0.3); g.stroke();
  } else if (kind === 'landscape') {
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#f2b77a'); sky.addColorStop(0.6, '#f7dcb4'); sky.addColorStop(1, '#6c8fa8');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    g.fillStyle = '#fbe9c4'; g.beginPath(); g.arc(W * 0.7, H * 0.32, 24, 0, Math.PI * 2); g.fill();
    for (const [col, base, amp] of [['#6f7f99', 0.55, 70], ['#4f5f78', 0.62, 50]] as const) {
      g.fillStyle = col; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 24) g.lineTo(x, H * base - Math.abs(Math.sin(x * 0.018 + amp)) * amp); g.lineTo(W, H); g.fill();
    }
    g.fillStyle = '#5d86a2'; g.fillRect(0, H * 0.72, W, H * 0.28);
    g.fillStyle = 'rgba(255,255,255,0.35)'; for (let i = 0; i < 20; i++) g.fillRect(r() * W, H * 0.74 + r() * H * 0.24, 20 + r() * 30, 2);
    g.fillStyle = '#2f4a32'; for (let i = 0; i < 12; i++) { const x = r() * W; g.beginPath(); g.moveTo(x, H * 0.74); g.lineTo(x + 9, H * 0.6); g.lineTo(x + 18, H * 0.74); g.fill(); }
  } else {
    g.fillStyle = '#0f1424'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#e8f2fb'; g.beginPath(); g.ellipse(W / 2, H * 0.78, W * 0.46, H * 0.2, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = c1; g.lineWidth = 3; g.beginPath(); g.moveTo(W / 2, H * 0.6); g.lineTo(W / 2, H * 0.97); g.stroke();
    g.beginPath(); g.ellipse(W / 2, H * 0.78, 22, 10, 0, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#28324d'; for (let row = 0; row < 4; row++) g.fillRect(0, H * 0.18 + row * 22, W, 14);
    for (let i = 0; i < 160; i++) { g.fillStyle = r() < 0.5 ? c1 : '#f4f4f4'; g.fillRect(r() * W, H * 0.18 + r() * 84, 3, 3); }
    const beam = g.createRadialGradient(W / 2, 0, 0, W / 2, 0, H); beam.addColorStop(0, 'rgba(255,255,255,0.4)'); beam.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = beam; g.fillRect(0, 0, W, H);
  }
  return c;
}

/** The arcade cabinet's screen: a strip twice as tall as the screen, scrolled by the item (a falling-blocks game). */
export function arcadeCanvas(): HTMLCanvasElement {
  const W = 128, H = 256;
  const [c, g] = canvas(W, H);
  g.fillStyle = '#05060f'; g.fillRect(0, 0, W, H);
  const r = rand(91);
  const cols = ['#ff4d6d', '#ffd166', '#06d6a0', '#4cc9f0', '#b388ff'];
  for (let i = 0; i < 40; i++) { g.fillStyle = cols[i % cols.length]; const x = Math.floor(r() * 8) * 16, y = Math.floor(r() * 16) * 16; g.fillRect(x + 1, y + 1, 14, 14); }
  g.fillStyle = 'rgba(255,255,255,0.08)'; for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1);
  return c;
}

// ---------------------------------------------------------------- the rooms' looks
type Look = {
  wall: HouseWall; wallColor: string; lower: HouseWall | null; lowerColor: string; wainscot: number;
  floor: HouseFloor; trim: number; base: number; sky: number; ground: number; lamp: number;
  bg: { day: [string, string]; night: [string, string] };
};
const LOOKS: Record<string, Look> = {
  living: { wall: 'damask', wallColor: '#efe3cf', lower: 'beadboard', lowerColor: '#f7f4ee', wainscot: 0.95, floor: 'herringbone', trim: 0xf7f4ee, base: 0x3b2c22,
    sky: 0xfff1dc, ground: 0x4a3626, lamp: 0xffd9a8, bg: { day: ['#f6ece0', '#dccab4'], night: ['#231b18', '#0f0b09'] } },
  kitchen: { wall: 'plaster', wallColor: '#e8efe6', lower: 'subway', lowerColor: '#ffffff', wainscot: 1.35, floor: 'checker', trim: 0xffffff, base: 0x2e3530,
    sky: 0xf4fbff, ground: 0x3a4440, lamp: 0xfff0d0, bg: { day: ['#eef4ef', '#cfdcd2'], night: ['#16201b', '#080c0a'] } },
  bedroom: { wall: 'stripes', wallColor: '#dfe4ef', lower: null, lowerColor: '#ffffff', wainscot: 0, floor: 'carpet', trim: 0xffffff, base: 0x2c3040,
    sky: 0xf2f0ff, ground: 0x34364a, lamp: 0xffd6b0, bg: { day: ['#eef0f7', '#ccd2e2'], night: ['#181b2a', '#090a12'] } },
  bath: { wall: 'bathtile', wallColor: '#eef6f8', lower: 'mosaic', lowerColor: '#bcd6df', wainscot: 1.1, floor: 'mosaic', trim: 0xffffff, base: 0x2c3a40,
    sky: 0xeefaff, ground: 0x30454c, lamp: 0xf4fbff, bg: { day: ['#eef7fa', '#c8dde4'], night: ['#122028', '#060b0e'] } },
  study: { wall: 'plaster', wallColor: '#4f6b58', lower: 'panel', lowerColor: '#a8774c', wainscot: 1.15, floor: 'walnut', trim: 0x6b4428, base: 0x24180f,
    sky: 0xffe9cc, ground: 0x2a1f16, lamp: 0xffcf8a, bg: { day: ['#efe6d8', '#cdb99c'], night: ['#1d1610', '#0b0806'] } },
  playroom: { wall: 'dots', wallColor: '#ffe7a8', lower: 'beadboard', lowerColor: '#9fd0f0', wainscot: 0.9, floor: 'laminate', trim: 0xffffff, base: 0x2a3446,
    sky: 0xfffaf0, ground: 0x2f3a4f, lamp: 0xfff2d8, bg: { day: ['#fff6e0', '#e6d8b8'], night: ['#1a1d2c', '#0a0b12'] } },
};
const FINISH_FLOOR: Record<string, HouseFloor> = {
  h_floor_laminate: 'laminate', h_floor_oak: 'oak', h_floor_herringbone: 'herringbone', h_floor_carpet: 'carpet', h_floor_tiles: 'tiles', h_floor_marble: 'marble',
};

/** The scene's shell: a house room for `house_<room>`, the locker room's shell otherwise. */
export function shellFor(room: { kind: string; w: number; d: number; wallColor: string; floorItem: string; wallFinish?: string; ceiling?: string }, mats: MatBank, c1: string, c2: string,
  wallHex: string | null, crest: THREE.Texture): Shell {
  return isHouseKind(room.kind) ? buildHouseShell(room, mats, c1, wallHex) : buildShell(room, mats, c1, c2, wallHex, crest);
}

type Hole = { x0: number; x1: number; y0: number; y1: number; door: boolean };
/** The rectangles of [x from -len/2 to len/2] × [y0, y1] that the holes leave. */
function rects(len: number, y0: number, y1: number, holes: Hole[]): [number, number, number, number][] {
  const xs = [-len / 2, len / 2, ...holes.flatMap(h => [h.x0, h.x1])].filter(x => x >= -len / 2 && x <= len / 2).sort((a, b) => a - b);
  const out: [number, number, number, number][] = [];
  for (let i = 0; i < xs.length - 1; i++) {
    const a = xs[i], b = xs[i + 1];
    if (b - a < 1e-4) continue;
    const cover = holes.filter(h => h.x0 <= a + 1e-4 && h.x1 >= b - 1e-4).map(h => [Math.max(y0, h.y0), Math.min(y1, h.y1)] as const).filter(([p, q]) => q > p).sort((p, q) => p[0] - q[0]);
    let y = y0;
    for (const [p, q] of cover) { if (p > y) out.push([a, b, y, p]); y = Math.max(y, q); }
    if (y < y1) out.push([a, b, y, y1]);
  }
  return out;
}

export function buildHouseShell(room: { kind: string; w: number; d: number; wallColor: string; floorItem: string }, mats: MatBank, c1: string, wallHex: string | null): Shell {
  const { w, d } = room;
  const H = ROOM_H, T = WALL_T;
  const id = room.kind.replace(/^house_/, '');
  const look = LOOKS[id] ?? LOOKS.living;
  const style: RoomStyle = { upper: 'matte', upperColor: look.wallColor, lower: 'boards', lowerColor: look.lowerColor, wainscot: look.wainscot, floor: 'parquet', floorColor: '#ffffff',
    trim: 'steel', cut: look.base, base: look.base, sky: look.sky, ground: look.ground, lamp: look.lamp, bg: look.bg,
    crew: false, door: false };   // a home: no team mates, no coach, no door to the ice
  const collapse: Collapse = mt => mats.collapse(mt);
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const lights: LightReq[] = [], pools: Pool[] = [];
  const box = (p: THREE.Object3D, bw: number, bh: number, bd: number, mat: THREE.Material, x: number, y: number, z: number) => {
    const g = new THREE.BoxGeometry(bw, bh, bd); geos.push(g);
    const me = new THREE.Mesh(g, mat); me.position.set(x, y + bh / 2, z); p.add(me); return me;
  };
  /** A flat face with world-sized uvs (one texture per 2 m), so the pattern runs on across the pieces. */
  const face = (p: THREE.Object3D, x0: number, x1: number, y0: number, y1: number, z: number, mat: THREE.Material) => {
    const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1) / 2, (y0 + y1) / 2, z); geos.push(g);
    const pos = g.attributes.position as THREE.BufferAttribute, uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 2, pos.getY(i) / 2);
    const me = new THREE.Mesh(g, mat); p.add(me); return me;
  };

  // --- the base slab
  box(group, w + 2 * T + 0.5, 0.36, d + 2 * T + 0.5, mats.std(look.base, 0.85, 0.05), w / 2, -0.38, d / 2);
  box(group, w + 2 * T + 0.56, 0.04, d + 2 * T + 0.56, mats.std(0xd9d2c6, 0.5, 0.1), w / 2, -0.09, d / 2);

  // --- the floor
  const fl = FINISH_FLOOR[room.floorItem] ?? look.floor;
  const floorTex = mats.tex(`hfloor:${fl}`, () => houseFloorCanvas(fl), true);
  const floorMat = mats.std('#ffffff', fl === 'marble' ? 0.18 : fl === 'carpet' ? 1 : fl === 'checker' || fl === 'tiles' || fl === 'mosaic' ? 0.32 : 0.48, fl === 'marble' ? 0.08 : 0.02, { map: floorTex });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), floorMat); geos.push(floor.geometry);
  { const uv = floor.geometry.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 2, uv.getY(i) * d / 2); }
  floor.rotation.x = -Math.PI / 2; floor.position.set(w / 2, 0, d / 2); floor.userData.keep = true; group.add(floor);

  // --- the walls
  const paint = wallHex ? new THREE.Color(wallHex).lerp(new THREE.Color(0xffffff), 0.25).getStyle() : look.wallColor;
  const upperMat = mats.std(paint, 0.88, 0.02, { map: mats.tex(`hwall:${look.wall}`, () => houseWallCanvas(look.wall), true) });
  const lowerMat = look.lower ? mats.std(look.lowerColor, look.lower === 'subway' || look.lower === 'mosaic' ? 0.3 : 0.7, 0.03, { map: mats.tex(`hwall:${look.lower}`, () => houseWallCanvas(look.lower!), true) }) : upperMat;
  const bodyMat = mats.std(0xe9e4dc, 0.9, 0);
  const trimMat = mats.std(look.trim, 0.45, 0.05);
  const frameMat = mats.std(0xf8f6f2, 0.4, 0.05);
  const sillMat = mats.std(id === 'study' ? 0x6b4428 : 0xf3f0ea, 0.35, 0.05);
  const view = mats.basic(`town:${c1}`, mats.tex(`town:${c1}`, () => townViewCanvas(c1)));
  const hall = mats.basic('hall', mats.tex('hall', hallCanvas));
  const glassMat = mats.std(0xd8eefc, 0.05, 0.1, { transparent: true, opacity: 0.18 });
  const shadeMat = mats.custom('wallshade', () => new THREE.MeshBasicMaterial({ map: mats.tex('shade', shadeCanvas), transparent: true, depthWrite: false, color: 0x000000, opacity: 1 }));
  const frames: Record<Side, { len: number; pos: [number, number]; rot: number }> = {
    back: { len: w, pos: [w / 2, 0], rot: 0 },
    left: { len: d, pos: [0, d / 2], rot: Math.PI / 2 },
    front: { len: w, pos: [w / 2, d], rot: Math.PI },
    right: { len: d, pos: [w, d / 2], rot: -Math.PI / 2 },
  };
  // the openings, in the wall's own frame (x along the wall from -len/2, its inner face towards +z)
  const holesOf = (side: Side, len: number): Hole[] => {
    if (side === 'back') {   // high windows over the furniture
      const n = len >= 7 ? 2 : 1, ww = Math.min(1.5, len / (n + 1.6));
      return Array.from({ length: n }, (_, i) => { const cx = n === 1 ? 0 : (i === 0 ? -len / 4 : len / 4); return { x0: cx - ww / 2, x1: cx + ww / 2, y0: 1.98, y1: 2.8, door: false }; });
    }
    if (side === 'right' && len >= 4) return [{ x0: -0.8, x1: 0.8, y0: id === 'bath' ? 1.6 : 0.85, y1: 2.55, door: false }];
    if (side === 'front') { const x1 = len / 2 - 0.55; return [{ x0: x1 - 1.0, x1, y0: 0, y1: 2.15, door: true }]; }
    return [];
  };
  const walls = {} as Shell['walls'];
  for (const side of SIDES) {
    const f = frames[side];
    const ext = side === 'back' || side === 'front' ? T : 0;
    const holes = holesOf(side, f.len);
    const make = (low: boolean) => {
      const g = new THREE.Group();
      g.position.set(f.pos[0], 0, f.pos[1]); g.rotation.y = f.rot;
      const h = low ? LOW_H : H;
      // the body around the openings; the corners run over at the back and front
      for (const [x0, x1, y0, y1] of rects(f.len + 2 * ext, 0, h, holes)) box(g, x1 - x0, y1 - y0, T, bodyMat, (x0 + x1) / 2, y0, -T / 2);
      const lowH = Math.min(h, look.wainscot);
      for (const [x0, x1, y0, y1] of rects(f.len, 0, lowH, holes)) face(g, x0, x1, y0, y1, 0.002, lowerMat);
      if (h > lowH) for (const [x0, x1, y0, y1] of rects(f.len, lowH, h, holes)) face(g, x0, x1, y0, y1, 0.002, upperMat);
      if (look.lower && !low) for (const [x0, x1] of rects(f.len, lowH - 0.03, lowH, holes).map(r => [r[0], r[1]])) box(g, x1 - x0, 0.045, 0.04, trimMat, (x0 + x1) / 2, lowH - 0.03, 0.02);   // the dado rail
      for (const [x0, x1] of rects(f.len, 0, 0.12, holes).map(r => [r[0], r[1]])) box(g, x1 - x0, 0.12, 0.025, trimMat, (x0 + x1) / 2, 0, 0.012);   // skirting
      if (!low) {
        box(g, f.len, 0.09, 0.07, trimMat, 0, H - 0.09, 0.035);                                 // cornice
        box(g, f.len + 2 * ext, 0.05, T + 0.04, bodyMat, 0, H, -T / 2 + 0.02);                 // the cap
      } else box(g, f.len + 2 * ext, 0.04, T + 0.04, trimMat, 0, h, -T / 2 + 0.02);
      for (const hl of holes) {
        const hw = hl.x1 - hl.x0, cx = (hl.x0 + hl.x1) / 2;
        if (hl.door) {
          // the hall beyond, the reveal and the casing; the low wall keeps a threshold
          box(g, hw + 0.04, 0.02, T + 0.02, mats.std(0x8a6a4a, 0.5, 0.05), cx, 0, -T / 2);
          if (!low) {
            const pic = face(g, hl.x0 - 0.05, hl.x1 + 0.05, -0.02, hl.y1 + 0.05, -T - 0.01, hall); pic.userData.keep = true;
            for (const s of [-1, 1]) { box(g, 0.02, hl.y1, T, frameMat, cx + s * (hw / 2 - 0.01), 0, -T / 2); box(g, 0.08, hl.y1 + 0.08, 0.03, trimMat, cx + s * (hw / 2 + 0.04), 0, 0.015); }
            box(g, hw, 0.02, T, frameMat, cx, hl.y1 - 0.02, -T / 2);
            box(g, hw + 0.24, 0.08, 0.03, trimMat, cx, hl.y1, 0.015);
          }
          continue;
        }
        if (low || hl.y0 >= h) continue;
        // a window: the town in the glass, a white frame with a cross bar, a sill
        const vh = hl.y1 - hl.y0;
        const pic = face(g, hl.x0, hl.x1, hl.y0, hl.y1, -T + 0.02, view); pic.userData.keep = true;
        const gl = face(g, hl.x0, hl.x1, hl.y0, hl.y1, -T * 0.45, glassMat); gl.userData.keep = true;
        for (const s of [-1, 1]) box(g, 0.025, vh, T, frameMat, cx + s * (hw / 2 - 0.012), hl.y0, -T / 2);
        box(g, hw, 0.025, T, frameMat, cx, hl.y1 - 0.025, -T / 2);
        box(g, hw + 0.1, 0.05, T * 0.6 + 0.08, sillMat, cx, hl.y0 - 0.05, -T * 0.3 + 0.04);
        box(g, 0.04, vh, 0.04, frameMat, cx, hl.y0, -T * 0.45);                                  // the bar
        if (vh > 1) box(g, hw, 0.04, 0.04, frameMat, cx, hl.y0 + vh * 0.62, -T * 0.45);
        for (const s of [-1, 1]) box(g, 0.06, vh + 0.1, 0.025, trimMat, cx + s * (hw / 2 + 0.03), hl.y0 - 0.05, 0.012);
        box(g, hw + 0.18, 0.06, 0.025, trimMat, cx, hl.y1, 0.012);
      }
      const sh = face(g, -f.len / 2, f.len / 2, 0, 0.55, 0.02, shadeMat); sh.userData.keep = true;   // the soft shade at the foot
      mergeTree(g, collapse);
      g.userData.noMerge = true;
      group.add(g);
      return g;
    };
    walls[side] = make(false);   // one version: the scene slides a cut-away wall down to a kerb (feat/locker360)
  }

  // the room's own light: two ceiling lamps, and daylight from the windows
  lights.push({ pos: new THREE.Vector3(w * 0.32, H - 0.3, d * 0.4), color: look.lamp, intensity: 7, dist: Math.max(w, d) * 1.1 });
  lights.push({ pos: new THREE.Vector3(w * 0.7, H - 0.3, d * 0.62), color: look.lamp, intensity: 6, dist: Math.max(w, d) * 1.1 });
  pools.push({ x: w / 2, z: 0.9, r: Math.min(2, w / 3), color: 0xfff1d0, k: 0.25 });
  mergeTree(group, collapse);
  return {
    group, walls, style, lights, pools,
    dispose() {
      group.traverse(o => { const me = o as THREE.Mesh; if (me.isMesh && !me.geometry.userData.shared) me.geometry.dispose(); });
      for (const g of geos) g.dispose();
    },
  };
}
