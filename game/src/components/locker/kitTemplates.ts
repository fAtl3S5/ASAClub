// The kit designer's drawing rules: every template of every piece painted on a canvas. The same canvases become the
// textures of the 3D figure and of the kits hanging in the locker room, and, small, the thumbnails in the designer.

export type KitPiece = 'jersey' | 'pants' | 'socks' | 'helmet' | 'gloves' | 'skates' | 'stick';
export const KIT_PIECES: KitPiece[] = ['jersey', 'pants', 'socks', 'helmet', 'gloves', 'skates', 'stick'];
export type Finish = 'standard' | 'matte' | 'chrome' | 'gold_trim';
export type PieceDesign = { template: string; primary: string; secondary?: string; accent?: string; finish: Finish; logo?: 'chest' | 'shoulder' | 'none' };
export type KitDesign = {
  jersey: PieceDesign; pants: PieceDesign; socks: PieceDesign; helmet: PieceDesign; gloves: PieceDesign; skates: PieceDesign; stick: PieceDesign;
  number_font: 'block' | 'college'; captain: 'none' | 'C' | 'A'; name_on_back: boolean; number: number;
};
export type PaletteEntry = { id: string; hex: string; name: string; premium: boolean; option: string | null };
export type TemplateEntry = { id: string; name: string; premium: boolean; option: string | null };
export type KitRules = {
  pieces: { id: KitPiece; name: string; colors: ('primary' | 'secondary' | 'accent')[]; templates: TemplateEntry[] }[];
  palette: PaletteEntry[];
  finishes: { id: Finish; name: string; premium: boolean; option: string | null }[];
  fonts: { id: 'block' | 'college'; name: string }[];
  captain: string[]; logo: string[]; number: [number, number];
};
export type ClubLook = { name: string; emblem: string; crest: string; color1_hex: string; color2_hex: string };
/** Everything the painter needs beside the design itself. */
export type KitContext = { hex: Record<string, string>; club: ClubLook; name: string; crest?: HTMLImageElement | null };

export const PIECE_LABEL: Record<KitPiece, string> = {
  jersey: 'Свитер', pants: 'Шорты', socks: 'Гамаши', helmet: 'Шлем', gloves: 'Краги', skates: 'Коньки', stick: 'Клюшка',
};
export const COLOR_FIELD_LABEL = { primary: 'Основной', secondary: 'Второй', accent: 'Акцент' } as const;
export const FINISH_LABEL: Record<Finish, string> = { standard: 'Обычная', matte: 'Матовая', chrome: 'Хром', gold_trim: 'Золотая кайма' };

const GOLD = '#d4af37';
export const hexOf = (ctx: KitContext, id: string | undefined, fallback = '#888888') => (id && ctx.hex[id]) || fallback;
/** Dark or light ink that reads on the colour. */
export function inkOn(hex: string): string {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? '#111418' : '#f6f7f9';
}
export const numberFont = (font: KitDesign['number_font'], size: number) =>
  font === 'college' ? `700 ${size}px "Oswald", "Arial Narrow", Impact, sans-serif` : `900 ${size}px "Arial Black", Impact, "Helvetica Neue", sans-serif`;

export function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (!g) throw new Error('no 2d context');
  return [c, g];
}

/** Trim colour for the piece's finish: gold trim paints its lines gold, the others keep the accent. */
const trim = (d: PieceDesign, ctx: KitContext) => (d.finish === 'gold_trim' ? GOLD : hexOf(ctx, d.accent, '#111418'));

// Subtle fabric weave over any fill, so a flat colour still reads as cloth.
function weave(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, alpha = 0.06) {
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = '#000';
  for (let i = 0; i < h; i += 4) g.fillRect(x, y + i, w, 1);
  g.globalAlpha = alpha * 0.6;
  g.fillStyle = '#fff';
  for (let i = 2; i < h; i += 4) g.fillRect(x, y + i, w, 1);
  g.restore();
}

function text(g: CanvasRenderingContext2D, s: string, x: number, y: number, font: string, fill: string, stroke?: string, lw = 0) {
  g.save();
  g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  if (stroke && lw) { g.lineWidth = lw; g.strokeStyle = stroke; g.strokeText(s, x, y); }
  g.fillStyle = fill; g.fillText(s, x, y);
  g.restore();
}

/** The club crest: the rasterised SVG when it has loaded, a drawn shape with the initials until then. */
export function drawCrest(g: CanvasRenderingContext2D, ctx: KitContext, cx: number, cy: number, size: number) {
  if (ctx.crest && ctx.crest.complete && ctx.crest.naturalWidth > 0) {
    g.drawImage(ctx.crest, cx - size / 2, cy - size * 0.58, size, size * 1.16);
    return;
  }
  const { color1_hex: c1, color2_hex: c2, name } = ctx.club;
  const r = size / 2;
  g.save();
  g.beginPath();
  g.moveTo(cx, cy - r); g.lineTo(cx + r, cy - r * 0.7); g.lineTo(cx + r, cy + r * 0.2);
  g.quadraticCurveTo(cx + r * 0.9, cy + r * 0.9, cx, cy + r * 1.1);
  g.quadraticCurveTo(cx - r * 0.9, cy + r * 0.9, cx - r, cy + r * 0.2); g.lineTo(cx - r, cy - r * 0.7); g.closePath();
  g.fillStyle = c1; g.fill(); g.lineWidth = Math.max(2, size * 0.07); g.strokeStyle = c2; g.stroke();
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || 'АС';
  text(g, initials, cx, cy + r * 0.08, `700 ${size * 0.42}px "Oswald", Arial, sans-serif`, c2);
  g.restore();
}

// ---------------------------------------------------------------- the jersey body (front and back share the pattern)
/** Paints one side of the jersey body into the box x,y,w,h. `back` draws the number and the name instead of the crest. */
export function paintJerseyPanel(g: CanvasRenderingContext2D, d: KitDesign, ctx: KitContext, x: number, y: number, w: number, h: number, back: boolean) {
  const j = d.jersey;
  const p = hexOf(ctx, j.primary), s = hexOf(ctx, j.secondary, '#ffffff'), a = trim(j, ctx);
  g.save();
  g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = p; g.fillRect(x, y, w, h);
  const band = (yy: number, hh: number, fill: string, edge?: string, ew = 0) => {
    g.fillStyle = fill; g.fillRect(x, y + yy, w, hh);
    if (edge && ew) { g.fillStyle = edge; g.fillRect(x, y + yy - ew, w, ew); g.fillRect(x, y + yy + hh, w, ew); }
  };
  switch (j.template) {
    case 'classic':
      band(h * 0.84, h * 0.07, s, a, h * 0.015);
      break;
    case 'stripes':
      band(h * 0.5, h * 0.09, s, a, h * 0.02);
      band(h * 0.7, h * 0.09, s, a, h * 0.02);
      break;
    case 'chest_band':
      band(h * 0.36, h * 0.24, s, a, h * 0.025);
      break;
    case 'shoulder_yoke':
      g.fillStyle = s;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w, y + h * 0.22); g.lineTo(x + w * 0.5, y + h * 0.34); g.lineTo(x, y + h * 0.22); g.closePath(); g.fill();
      g.strokeStyle = a; g.lineWidth = h * 0.02;
      g.beginPath(); g.moveTo(x, y + h * 0.22); g.lineTo(x + w * 0.5, y + h * 0.34); g.lineTo(x + w, y + h * 0.22); g.stroke();
      band(h * 0.9, h * 0.05, a);
      break;
    case 'sleeve_stripes':
      band(h * 0.88, h * 0.05, s, a, h * 0.012);
      break;
    case 'pro_diagonal': {
      // The illustrated kit: a light body, coloured shoulders and sharp lower ribbons.
      // This same pattern is used by shop thumbnails and jerseys hanging in the room.
      const ribbon = (color: string, points: [number, number][]) => {
        g.fillStyle = color; g.beginPath();
        points.forEach(([px, py], i) => i ? g.lineTo(x + px * w, y + py * h) : g.moveTo(x + px * w, y + py * h));
        g.closePath(); g.fill();
      };
      band(0, h * .08, a);
      ribbon(s, [[0, .08], [.54, .08], [0, .28]]);
      ribbon(s, [[0, .86], [1, .62], [1, 1], [0, 1]]);
      ribbon(a, [[0, .96], [1, .73], [1, .83], [.25, 1], [0, 1]]);
      ribbon(p, [[0, .91], [.9, .69], [.68, .78], [0, .96]]);
      ribbon(a, [[.64, 1], [1, .85], [1, .94], [.84, 1]]);
      break;
    }
    case 'diagonal':
      g.fillStyle = s;
      g.beginPath(); g.moveTo(x + (back ? w : 0), y + h * 0.12); g.lineTo(x + (back ? 0 : w), y + h * 0.62); g.lineTo(x + (back ? 0 : w), y + h * 0.84);
      g.lineTo(x + (back ? w : 0), y + h * 0.34); g.closePath(); g.fill();
      g.strokeStyle = a; g.lineWidth = h * 0.02; g.stroke();
      break;
    case 'modern':
      g.fillStyle = s;
      g.beginPath(); g.moveTo(x, y + h * 0.3); g.lineTo(x + w * 0.22, y + h * 0.3); g.lineTo(x + w * 0.1, y + h); g.lineTo(x, y + h); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(x + w, y + h * 0.3); g.lineTo(x + w * 0.78, y + h * 0.3); g.lineTo(x + w * 0.9, y + h); g.lineTo(x + w, y + h); g.closePath(); g.fill();
      g.strokeStyle = a; g.lineWidth = h * 0.016;
      g.beginPath(); g.moveTo(x + w * 0.24, y + h * 0.28); g.lineTo(x + w * 0.12, y + h); g.moveTo(x + w * 0.76, y + h * 0.28); g.lineTo(x + w * 0.88, y + h); g.stroke();
      band(h * 0.92, h * 0.04, a);
      break;
    case 'retro':
      band(h * 0.56, h * 0.44, s);
      g.fillStyle = a; g.fillRect(x, y + h * 0.56, w, h * 0.025);
      for (let i = 0; i < 3; i++) band(h * (0.66 + i * 0.1), h * 0.035, p);
      break;
    case 'chevron':
      g.lineJoin = 'miter';
      for (const [offset, color, width] of [[.3, s, .13], [.4, a, .025]] as const) {
        g.strokeStyle = color; g.lineWidth = h * width;
        g.beginPath(); g.moveTo(x - w * .1, y + h * offset); g.lineTo(x + w * .5, y + h * (offset + .22)); g.lineTo(x + w * 1.1, y + h * offset); g.stroke();
      }
      band(h * .88, h * .05, s);
      break;
    case 'pinstripe':
      g.fillStyle = s; g.globalAlpha = .65;
      for (let i = 1; i < 10; i++) g.fillRect(x + w * i / 10 - w * .008, y, w * .016, h);
      g.globalAlpha = 1; band(h * .82, h * .08, s, a, h * .018);
      break;
    case 'split':
      g.fillStyle = s; g.fillRect(x + (back ? 0 : w / 2), y, w / 2, h);
      g.fillStyle = a; g.fillRect(x + w * .485, y, w * .03, h);
      band(h * .88, h * .05, a);
      break;
    case 'glacier': {
      const shards: [number, number, number, number, string][] = [[0, .7, .26, .39, s], [.2, .83, .48, .5, a], [.4, .72, .7, .24, s], [.65, .84, .94, .42, a], [.83, .68, 1.2, .32, s]];
      for (const [left, base, tip, peak, color] of shards) {
        g.fillStyle = color; g.beginPath(); g.moveTo(x + w * left, y + h); g.lineTo(x + w * left, y + h * base);
        g.lineTo(x + w * tip, y + h * peak); g.lineTo(x + w * (left + .25), y + h); g.closePath(); g.fill();
      }
      band(h * .94, h * .035, a); break;
    }
    case 'lightning':
      for (const [dx, color] of [[.035, a], [0, s]] as const) {
        g.fillStyle = color; g.beginPath();
        for (const [i, [px, py]] of [[.58, .08], [.23, .53], [.43, .53], [.23, .97], [.8, .38], [.56, .38]].entries()) {
          const xx = x + w * ((back ? 1 - px : px) + dx), yy = y + h * py;
          if (!i) g.moveTo(xx, yy); else g.lineTo(xx, yy);
        }
        g.closePath(); g.fill();
      }
      break;
    case 'varsity':
      band(0, h * .18, s, a, h * .018);
      band(h * .68, h * .1, s, a, h * .022);
      band(h * .86, h * .055, s);
      break;
  }
  // the shoulder seams: where the pads' square ends and the sleeves begin, a line of piping in the trim colour
  g.save();
  g.strokeStyle = a; g.lineWidth = h * 0.012; g.globalAlpha = 0.9;
  for (const sx of [0.06, 0.94]) { g.beginPath(); g.moveTo(x + w * sx, y + h * 0.02); g.quadraticCurveTo(x + w * (sx < 0.5 ? sx + 0.05 : sx - 0.05), y + h * 0.16, x + w * (sx < 0.5 ? sx + 0.01 : sx - 0.01), y + h * 0.3); g.stroke(); }
  g.restore();
  // the collar: a band in the trim colour round the neck, deeper in front, laced like a real hockey sweater
  const dip = back ? 0.045 : 0.13;
  g.fillStyle = a;
  g.beginPath(); g.moveTo(x + w * 0.33, y); g.quadraticCurveTo(x + w * 0.5, y + h * dip * 2, x + w * 0.67, y); g.closePath(); g.fill();
  g.fillStyle = 'rgba(0, 0, 0, 0.55)';   // the opening inside the band
  g.beginPath(); g.moveTo(x + w * 0.39, y); g.quadraticCurveTo(x + w * 0.5, y + h * dip * 1.25, x + w * 0.61, y); g.closePath(); g.fill();
  if (!back) {
    g.strokeStyle = 'rgba(255, 255, 255, 0.9)'; g.lineWidth = Math.max(1, h * 0.007); g.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const yy = y + h * (0.105 + i * 0.022), hw = w * (0.022 - i * 0.004);
      g.beginPath(); g.moveTo(x + w * 0.5 - hw, yy); g.lineTo(x + w * 0.5 + hw, yy + h * 0.012); g.moveTo(x + w * 0.5 + hw, yy); g.lineTo(x + w * 0.5 - hw, yy + h * 0.012); g.stroke();
    }
  }
  // the hem: a row of stitches (and the gold edge of the gold finish)
  g.fillStyle = 'rgba(0, 0, 0, 0.22)'; g.fillRect(x, y + h * 0.975, w, Math.max(1, h * 0.006));
  if (j.finish === 'gold_trim') { g.fillStyle = GOLD; g.fillRect(x, y + h - h * 0.02, w, h * 0.02); }
  weave(g, x, y, w, h);
  // cloth over pads: the sides turn away from the light, the chest and the shoulders catch it
  const shade = g.createLinearGradient(x, 0, x + w, 0);
  shade.addColorStop(0, 'rgba(0, 0, 0, 0.2)'); shade.addColorStop(0.16, 'rgba(0, 0, 0, 0)'); shade.addColorStop(0.84, 'rgba(0, 0, 0, 0)'); shade.addColorStop(1, 'rgba(0, 0, 0, 0.2)');
  g.fillStyle = shade; g.fillRect(x, y, w, h);
  const numColor = s === p ? a : s;
  if (back) {
    const num = String(d.number || 10);
    if (d.name_on_back) {
      // the name bar: a strip of the jersey's own cloth sewn across the shoulders, the name on it
      const name = (ctx.name || 'ИГРОК').toUpperCase();
      const size = h * 0.105;
      g.font = `700 ${size}px "Oswald", "Arial Narrow", sans-serif`;
      const bw = Math.min(w * 0.74, Math.max(w * 0.34, g.measureText(name).width + w * 0.1)), bh = h * 0.135, bx = x + (w - bw) / 2, by = y + h * 0.16;
      g.fillStyle = p; g.fillRect(bx, by, bw, bh);
      g.fillStyle = 'rgba(255, 255, 255, 0.08)'; g.fillRect(bx, by, bw, bh);
      g.save(); g.strokeStyle = 'rgba(0, 0, 0, 0.42)'; g.lineWidth = Math.max(1, h * 0.005); g.setLineDash([h * 0.014, h * 0.01]); g.strokeRect(bx + h * 0.008, by + h * 0.008, bw - h * 0.016, bh - h * 0.016); g.restore();
      g.save(); g.beginPath(); g.rect(bx, by, bw, bh); g.clip();
      const fit = Math.min(1, (bw - w * 0.06) / Math.max(1, g.measureText(name).width));
      text(g, name, x + w / 2, by + bh * 0.54, `700 ${size * fit}px "Oswald", "Arial Narrow", sans-serif`, numColor, a, h * 0.012);
      g.restore();
    }
    text(g, num, x + w / 2, y + h * (d.name_on_back ? 0.6 : 0.5), numberFont(d.number_font, h * (num.length > 1 ? 0.4 : 0.46)), numColor, a, h * 0.03);
  } else {
    if (j.logo === 'chest') drawCrest(g, ctx, x + w / 2, y + h * 0.42, w * 0.36);
    if (d.captain !== 'none') {
      text(g, d.captain, x + w * 0.24, y + h * 0.3, numberFont(d.number_font, h * 0.12), numColor, a, h * 0.012);
    }
  }
  g.restore();
}

/** The sleeve, wrapping around a cylinder: shoulder at the top, cuff at the bottom. */
export function paintSleeve(g: CanvasRenderingContext2D, d: KitDesign, ctx: KitContext, w: number, h: number, marks = true) {
  const j = d.jersey;
  const p = hexOf(ctx, j.primary), s = hexOf(ctx, j.secondary, '#ffffff'), a = trim(j, ctx);
  g.fillStyle = p; g.fillRect(0, 0, w, h);
  const band = (yy: number, hh: number, fill: string, edge?: string, ew = 0) => {
    g.fillStyle = fill; g.fillRect(0, yy, w, hh);
    if (edge && ew) { g.fillStyle = edge; g.fillRect(0, yy - ew, w, ew); g.fillRect(0, yy + hh, w, ew); }
  };
  switch (j.template) {
    case 'classic': band(h * 0.74, h * 0.1, s, a, h * 0.02); break;
    case 'stripes': band(h * 0.6, h * 0.1, s, a, h * 0.02); band(h * 0.78, h * 0.1, s, a, h * 0.02); break;
    case 'chest_band': band(h * 0.3, h * 0.24, s, a, h * 0.025); break;
    case 'shoulder_yoke': band(0, h * 0.3, s); band(h * 0.3, h * 0.03, a); break;
    case 'sleeve_stripes': for (let i = 0; i < 3; i++) band(h * (0.5 + i * 0.13), h * 0.07, i === 1 ? a : s); break;
    case 'pro_diagonal': band(0, h, s); band(0, h * .13, a); band(h * .69, h * .31, a); band(h * .68, h * .09, p); break;
    case 'diagonal': band(h * 0.76, h * 0.08, s, a, h * 0.02); break;
    case 'modern': g.fillStyle = s; g.beginPath(); g.moveTo(0, h * 0.2); g.lineTo(w * 0.3, h * 0.2); g.lineTo(w * 0.2, h); g.lineTo(0, h); g.closePath(); g.fill(); band(h * 0.9, h * 0.05, a); break;
    case 'retro': band(h * 0.5, h * 0.5, s); band(h * 0.5, h * 0.03, a); band(h * 0.66, h * 0.04, p); band(h * 0.78, h * 0.04, p); break;
    case 'chevron': band(h * .58, h * .13, s, a, h * .02); band(h * .8, h * .05, s); break;
    case 'pinstripe':
      g.fillStyle = s; g.globalAlpha = .65; for (let i = 1; i < 8; i++) g.fillRect(w * i / 8, 0, w * .018, h);
      g.globalAlpha = 1; band(h * .76, h * .09, s, a, h * .018); break;
    case 'split': band(0, h * .5, s); band(h * .48, h * .03, a); band(h * .8, h * .05, s); break;
    case 'glacier':
    case 'lightning':
      g.fillStyle = s; g.beginPath(); g.moveTo(0, h * .4); g.lineTo(w, h * .65); g.lineTo(w, h * .82); g.lineTo(0, h * .57); g.closePath(); g.fill();
      band(h * .86, h * .035, a); break;
    case 'varsity': band(0, h * .22, s); band(h * .56, h * .1, s, a, h * .02); band(h * .78, h * .05, s); break;
  }
  band(h * 0.95, h * 0.05, a);   // the cuff
  weave(g, 0, 0, w, h);
  // the elbow pad under the cloth: a soft shade round the arm
  const el = g.createLinearGradient(0, h * 0.4, 0, h * 0.6);
  el.addColorStop(0, 'rgba(0, 0, 0, 0)'); el.addColorStop(0.5, 'rgba(0, 0, 0, 0.14)'); el.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = el; g.fillRect(0, h * 0.4, w, h * 0.2);
  // the outside of the arm is a quarter (the right arm) and three quarters (the left) round the tube: the number on the
  // upper arm, and over it the crest when the club wears it on the shoulder
  const num = String(d.number || 10), numColor = j.template === 'pro_diagonal' ? p : s === p ? a : s;
  const crestOn = j.logo === 'shoulder';
  if (!marks) { if (crestOn) drawCrest(g, ctx, w * 0.5, h * 0.14, w * 0.32); return; }   // a flat picture of the sleeve (the designer's thumbnail)
  for (const u of [0.25, 0.75]) {
    if (crestOn) drawCrest(g, ctx, w * u, h * 0.12, w * 0.24);
    text(g, num, w * u, h * (crestOn ? 0.335 : 0.27), numberFont(d.number_font, h * 0.15), numColor, a, h * 0.014);
  }
}

/** Socks wrap around a cylinder: the knee at the top, the ankle at the bottom. */
export function paintSocks(g: CanvasRenderingContext2D, d: KitDesign, ctx: KitContext, w: number, h: number) {
  const k = d.socks;
  const p = hexOf(ctx, k.primary), s = hexOf(ctx, k.secondary, '#ffffff'), a = trim(k, ctx);
  g.fillStyle = p; g.fillRect(0, 0, w, h);
  const band = (yy: number, hh: number, fill: string) => { g.fillStyle = fill; g.fillRect(0, yy, w, hh); };
  if (k.template === 'stripes') { band(h * 0.3, h * 0.1, s); band(h * 0.43, h * 0.04, a); band(h * 0.5, h * 0.1, s); }
  else if (k.template === 'hoops') for (let i = 0; i < 5; i++) band(h * (0.12 + i * 0.16), h * 0.07, i % 2 ? a : s);
  else if (k.template === 'double_band') { band(h * .24, h * .16, s); band(h * .42, h * .025, a); band(h * .6, h * .13, s); band(h * .75, h * .025, a); }
  else if (k.template === 'chevron') {
    g.lineJoin = 'round';
    for (const [offset, color] of [[.3, s], [.47, a]] as const) {
      g.strokeStyle = color; g.lineWidth = h * .065; g.beginPath(); g.moveTo(0, h * offset); g.lineTo(w * .5, h * (offset + .13)); g.lineTo(w, h * offset); g.stroke();
    }
  } else if (k.template === 'fade') {
    const fade = g.createLinearGradient(0, h * .22, 0, h * .92); fade.addColorStop(0, p); fade.addColorStop(1, s); g.fillStyle = fade; g.fillRect(0, 0, w, h);
    band(h * .8, h * .025, a); band(h * .86, h * .025, a);
  } else if (k.template === 'pro_stripe') {
    g.fillStyle = s; for (const xx of [.18, .68]) g.fillRect(w * xx, 0, w * .12, h);
    g.fillStyle = a; for (const xx of [.15, .65]) g.fillRect(w * xx, 0, w * .025, h);
    band(h * .8, h * .035, a);
  }
  if (k.finish === 'gold_trim') band(0, h * 0.04, GOLD);
  weave(g, 0, 0, w, h, 0.1);
}

/** The trim colour of a piece as the 3D builder paints it (gold with the gold finish). */
export const trimHex = (d: PieceDesign, ctx: KitContext) => trim(d, ctx);

/** Material look of a finish for a three.js standard material. */
export function finishLook(finish: Finish): { metalness: number; roughness: number } {
  switch (finish) {
    case 'matte': return { metalness: 0, roughness: 1 };
    case 'chrome': return { metalness: 0.85, roughness: 0.22 };
    case 'gold_trim': return { metalness: 0.35, roughness: 0.5 };
    default: return { metalness: 0.08, roughness: 0.75 };
  }
}

// ---------------------------------------------------------------- thumbnails for the designer
/** A small picture of a piece in its design, for the template picker. */
// A hockey jersey on a hanger, as it hangs in a stall: the hook over the collar, the long wide sleeves falling down
// along the body, a laced collar, a slightly flared hem; the folds and the light give it cloth, not a flat cut-out.
// The silhouette is traced in unit coordinates (0..1 of the canvas) and scaled.
type Pt = [number, number];
const JERSEY_OUTLINE: Array<['M' | 'L', Pt] | ['Q', Pt, Pt] | ['C', Pt, Pt, Pt]> = [
  ['M', [0.40, 0.15]],
  ['Q', [0.50, 0.27], [0.60, 0.15]],                         // the collar dips at the front
  ['C', [0.68, 0.16], [0.76, 0.18], [0.81, 0.23]],           // the right shoulder
  ['C', [0.88, 0.33], [0.93, 0.50], [0.95, 0.64]],           // the right sleeve, its outer edge
  ['L', [0.80, 0.70]],                                       // its cuff
  ['C', [0.78, 0.59], [0.75, 0.49], [0.72, 0.41]],           // its inner edge up to the armpit
  ['C', [0.73, 0.60], [0.74, 0.80], [0.76, 0.93]],           // the right side, flaring a little
  ['Q', [0.50, 0.97], [0.24, 0.93]],                         // the hem
  ['C', [0.26, 0.80], [0.27, 0.60], [0.28, 0.41]],           // the left side
  ['C', [0.25, 0.49], [0.22, 0.59], [0.20, 0.70]],           // the left sleeve, inner edge down
  ['L', [0.05, 0.64]],                                       // its cuff
  ['C', [0.07, 0.50], [0.12, 0.33], [0.19, 0.23]],           // its outer edge up
  ['C', [0.24, 0.18], [0.32, 0.16], [0.40, 0.15]],           // the left shoulder
];
function tracePath(g: CanvasRenderingContext2D, w: number, h: number, steps: typeof JERSEY_OUTLINE) {
  g.beginPath();
  for (const s of steps) {
    if (s[0] === 'M') g.moveTo(s[1][0] * w, s[1][1] * h);
    else if (s[0] === 'L') g.lineTo(s[1][0] * w, s[1][1] * h);
    else if (s[0] === 'Q') g.quadraticCurveTo(s[1][0] * w, s[1][1] * h, s[2][0] * w, s[2][1] * h);
    else { const c = s as ['C', Pt, Pt, Pt]; g.bezierCurveTo(c[1][0] * w, c[1][1] * h, c[2][0] * w, c[2][1] * h, c[3][0] * w, c[3][1] * h); }
  }
  g.closePath();
}
// one sleeve alone (side 1 the right, -1 the left), to paint its own pattern along it
function sleevePath(g: CanvasRenderingContext2D, w: number, h: number, side: 1 | -1) {
  const x = (u: number) => (side === 1 ? u : 1 - u) * w;
  g.beginPath();
  g.moveTo(x(0.70), 0.19 * h);
  g.lineTo(x(0.81), 0.23 * h);
  g.bezierCurveTo(x(0.88), 0.33 * h, x(0.93), 0.50 * h, x(0.95), 0.64 * h);
  g.lineTo(x(0.80), 0.70 * h);
  g.bezierCurveTo(x(0.78), 0.59 * h, x(0.75), 0.49 * h, x(0.72), 0.41 * h);
  g.closePath();
}
function paintHangingJersey(g: CanvasRenderingContext2D, w: number, h: number, d: KitDesign, ctx: KitContext) {
  const flat = { ...ctx, crest: null };
  const lw = Math.max(1, w / 80);
  // the hanger's hook above the collar
  g.save();
  g.strokeStyle = '#9aa3ad'; g.lineWidth = lw * 1.6; g.lineCap = 'round';
  g.beginPath(); g.arc(w * 0.5, h * 0.075, w * 0.035, Math.PI * 1.05, Math.PI * 2.2); g.stroke();
  g.beginPath(); g.moveTo(w * 0.5, h * 0.11); g.lineTo(w * 0.5, h * 0.17); g.stroke();
  g.restore();
  // a soft shadow behind the cloth, as on the back wall of a stall
  g.save();
  tracePath(g, w, h, JERSEY_OUTLINE);
  g.shadowColor = 'rgba(0, 0, 0, 0.45)'; g.shadowBlur = w * 0.06; g.shadowOffsetY = h * 0.02;
  g.fillStyle = hexOf(ctx, d.jersey.primary); g.fill();
  g.restore();
  // the pattern inside the silhouette: the body panel, then each sleeve's own pattern along its length
  g.save();
  tracePath(g, w, h, JERSEY_OUTLINE); g.clip();
  paintJerseyPanel(g, { ...d, captain: 'none' }, flat, w * 0.24, h * 0.12, w * 0.52, h * 0.85, false);
  for (const side of [1, -1] as const) {
    g.save();
    sleevePath(g, w, h, side); g.clip();
    // the sleeve runs from the shoulder (0.76, 0.21) to the cuff centre (0.875, 0.67), mirrored on the left
    const sx = (side === 1 ? 0.76 : 0.24) * w, sy = 0.2 * h;
    const ex = (side === 1 ? 0.875 : 0.125) * w, ey = 0.67 * h;
    const len = Math.hypot(ex - sx, ey - sy), sw = w * 0.2;
    g.translate(sx, sy); g.rotate(Math.atan2(ex - sx, ey - sy) * -1);
    g.translate(-sw / 2, 0);
    paintSleeve(g, d, flat, sw, len * 1.08, false);
    g.restore();
  }
  // cloth: the sides of the body turn away from the light, the chest catches it, folds fall from the armpits
  const side = g.createLinearGradient(w * 0.24, 0, w * 0.76, 0);
  side.addColorStop(0, 'rgba(0, 0, 0, 0.32)'); side.addColorStop(0.2, 'rgba(0, 0, 0, 0.06)');
  side.addColorStop(0.5, 'rgba(0, 0, 0, 0)'); side.addColorStop(0.8, 'rgba(0, 0, 0, 0.08)'); side.addColorStop(1, 'rgba(0, 0, 0, 0.36)');
  g.fillStyle = side; g.fillRect(0, 0, w, h);
  const light = g.createRadialGradient(w * 0.42, h * 0.32, 0, w * 0.42, h * 0.32, w * 0.42);
  light.addColorStop(0, 'rgba(255, 255, 255, 0.22)'); light.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = light; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(0, 0, 0, 0.18)'; g.lineWidth = lw * 1.2; g.lineCap = 'round';
  for (const [x0, y0, x1, y1, x2, y2] of [[0.30, 0.44, 0.33, 0.62, 0.32, 0.86], [0.70, 0.44, 0.67, 0.64, 0.69, 0.88], [0.47, 0.7, 0.49, 0.8, 0.46, 0.92]]) {
    g.beginPath(); g.moveTo(x0 * w, y0 * h); g.quadraticCurveTo(x1 * w, y1 * h, x2 * w, y2 * h); g.stroke();
  }
  // the inner seam of each sleeve where it meets the body
  g.strokeStyle = 'rgba(0, 0, 0, 0.28)'; g.lineWidth = lw;
  for (const sideX of [1, -1]) {
    const x = (u: number) => (sideX === 1 ? u : 1 - u) * w;
    g.beginPath(); g.moveTo(x(0.70), 0.2 * h); g.bezierCurveTo(x(0.71), 0.28 * h, x(0.72), 0.35 * h, x(0.72), 0.41 * h); g.stroke();
  }
  g.restore();
  // the laced collar: its band in the accent and the laces in the V
  const accent = trim(d.jersey, ctx);
  g.save();
  g.strokeStyle = accent; g.lineWidth = lw * 2.4; g.lineCap = 'round';
  g.beginPath(); g.moveTo(w * 0.40, h * 0.15); g.quadraticCurveTo(w * 0.50, h * 0.27, w * 0.60, h * 0.15); g.stroke();
  g.strokeStyle = 'rgba(255, 255, 255, 0.85)'; g.lineWidth = lw * 0.9;
  for (let i = 0; i < 3; i++) { const y = h * (0.17 + i * 0.022); g.beginPath(); g.moveTo(w * (0.47 + i * 0.005), y); g.lineTo(w * (0.53 - i * 0.005), y + h * 0.012); g.stroke(); }
  // the outline, a hair darker than the cloth
  tracePath(g, w, h, JERSEY_OUTLINE);
  g.strokeStyle = 'rgba(0, 0, 0, 0.45)'; g.lineWidth = lw; g.stroke();
  g.restore();
}

// Light on any painted piece: only where something was drawn (source-atop), a highlight from the top left and the
// lower edge in shade, so a flat shape reads as a thing with volume.
function shadePiece(g: CanvasRenderingContext2D, w: number, h: number) {
  g.save();
  g.globalCompositeOperation = 'source-atop';
  const light = g.createRadialGradient(w * 0.38, h * 0.3, 0, w * 0.38, h * 0.3, w * 0.6);
  light.addColorStop(0, 'rgba(255, 255, 255, 0.24)'); light.addColorStop(0.6, 'rgba(255, 255, 255, 0)');
  g.fillStyle = light; g.fillRect(0, 0, w, h);
  const low = g.createLinearGradient(0, h * 0.45, 0, h);
  low.addColorStop(0, 'rgba(0, 0, 0, 0)'); low.addColorStop(1, 'rgba(0, 0, 0, 0.3)');
  g.fillStyle = low; g.fillRect(0, 0, w, h);
  g.restore();
}

export function paintThumb(c: HTMLCanvasElement, piece: KitPiece, d: KitDesign, ctx: KitContext) {
  const g = c.getContext('2d');
  if (!g) return;
  const w = c.width, h = c.height;
  g.clearRect(0, 0, w, h);
  const k = d[piece];
  const p = hexOf(ctx, k.primary), s = hexOf(ctx, k.secondary, '#ffffff'), a = trim(k, ctx);
  g.save();
  if (piece === 'jersey') {
    paintHangingJersey(g, w, h, d, ctx);
  } else if (piece === 'socks') {
    g.beginPath(); g.moveTo(w * .29, h * .12); g.quadraticCurveTo(w * .5, h * .08, w * .71, h * .12);
    g.lineTo(w * .64, h * .88); g.quadraticCurveTo(w * .5, h * .94, w * .36, h * .88); g.closePath(); g.clip();
    g.fillStyle = p; g.fillRect(0, 0, w, h);
    g.translate(w * .28, h * .1);
    paintSocks(g, d, ctx, w * .44, h * .8);
    g.strokeStyle = '#ffffff20'; g.lineWidth = w * .012; for (const xx of [.08, .16, .24, .32]) { g.beginPath(); g.moveTo(w * xx, 0); g.lineTo(w * (xx * .76 + .05), h * .8); g.stroke(); }
  } else if (piece === 'pants') {
    // hockey breezers: the waistband, the legs flaring a little, hems curved, a split between the legs
    g.beginPath();
    g.moveTo(w * 0.22, h * 0.16); g.lineTo(w * 0.78, h * 0.16);
    g.bezierCurveTo(w * 0.84, h * 0.32, w * 0.88, h * 0.6, w * 0.87, h * 0.82);
    g.quadraticCurveTo(w * 0.72, h * 0.88, w * 0.55, h * 0.82);
    g.quadraticCurveTo(w * 0.52, h * 0.6, w * 0.5, h * 0.52);
    g.quadraticCurveTo(w * 0.48, h * 0.6, w * 0.45, h * 0.82);
    g.quadraticCurveTo(w * 0.28, h * 0.88, w * 0.13, h * 0.82);
    g.bezierCurveTo(w * 0.12, h * 0.6, w * 0.16, h * 0.32, w * 0.22, h * 0.16);
    g.closePath();
    g.save(); g.clip();
    g.fillStyle = p; g.fillRect(0, 0, w, h);
    if (k.template === 'stripe') {
      g.fillStyle = s; g.fillRect(w * 0.1, 0, w * 0.1, h); g.fillRect(w * 0.8, 0, w * 0.1, h);
      g.fillStyle = a; g.fillRect(w * 0.2, 0, w * 0.025, h); g.fillRect(w * 0.775, 0, w * 0.025, h);
    }
    g.fillStyle = a; g.fillRect(0, h * 0.16, w, h * 0.07);
    g.fillStyle = 'rgba(0, 0, 0, 0.25)';
    g.fillRect(0, h * 0.78, w, h * 0.1);
    g.strokeStyle = 'rgba(0, 0, 0, 0.3)'; g.lineWidth = w / 70;
    g.beginPath(); g.moveTo(w * 0.33, h * 0.3); g.quadraticCurveTo(w * 0.3, h * 0.55, w * 0.31, h * 0.78); g.stroke();
    g.beginPath(); g.moveTo(w * 0.67, h * 0.3); g.quadraticCurveTo(w * 0.7, h * 0.55, w * 0.69, h * 0.78); g.stroke();
    g.restore();
  } else if (piece === 'helmet') {
    // the shell with its ear flaps, a stripe over the top in two-tone, and the cage over the face
    g.beginPath();
    g.moveTo(w * 0.16, h * 0.62);
    g.bezierCurveTo(w * 0.12, h * 0.28, w * 0.34, h * 0.14, w * 0.52, h * 0.14);
    g.bezierCurveTo(w * 0.74, h * 0.14, w * 0.9, h * 0.32, w * 0.86, h * 0.62);
    g.lineTo(w * 0.78, h * 0.66); g.lineTo(w * 0.74, h * 0.52);
    g.lineTo(w * 0.28, h * 0.52); g.lineTo(w * 0.24, h * 0.66); g.closePath();
    g.save(); g.clip();
    g.fillStyle = p; g.fillRect(0, 0, w, h);
    if (k.template === 'two_tone' || k.template === 'visor_pro') { g.fillStyle = s; g.fillRect(0, 0, w, h * 0.34); g.fillStyle = a; g.fillRect(0, h * 0.34, w, h * 0.035); }
    if (k.template === 'cage_pro' || k.template === 'visor_tint') { g.fillStyle = s; g.fillRect(w * .43, 0, w * .14, h * .52); }
    g.strokeStyle = '#ffffff40'; g.lineWidth = w * .012;
    for (const x of [.29, .71]) { g.beginPath(); g.moveTo(w * x, h * .24); g.quadraticCurveTo(w * (x < .5 ? .2 : .8), h * .37, w * x, h * .49); g.stroke(); }
    g.fillStyle = '#07101bbb'; for (const x of [.36, .46, .56, .66]) { g.beginPath(); g.roundRect(w * (x - .015), h * .22, w * .03, h * .075, w * .012); g.fill(); }
    g.fillStyle = '#ffffff90'; g.fillRect(w * .42, h * .425, w * .16, h * .018);
    g.restore();
    if (k.template.startsWith('visor')) {
      const glass = g.createLinearGradient(0, h * .49, 0, h * .7);
      glass.addColorStop(0, k.template === 'visor_tint' ? '#516778cc' : '#d3f2ff7a'); glass.addColorStop(1, k.template === 'visor_tint' ? '#33414a99' : '#a9dbf52a');
      g.fillStyle = glass; g.strokeStyle = '#d2efffd0'; g.lineWidth = w * .012;
      g.beginPath(); g.moveTo(w * .23, h * .48); g.lineTo(w * .77, h * .48); g.lineTo(w * .74, h * .66); g.quadraticCurveTo(w * .5, h * .76, w * .26, h * .66); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = '#ffffffba'; g.beginPath(); g.moveTo(w * .31, h * .51); g.lineTo(w * .38, h * .65); g.moveTo(w * .36, h * .51); g.lineTo(w * .42, h * .65); g.stroke();
      g.strokeStyle = '#455369'; g.lineWidth = w * .025; g.beginPath(); g.moveTo(w * .22, h * .6); g.lineTo(w * .35, h * .85); g.quadraticCurveTo(w * .5, h * .9, w * .65, h * .85); g.lineTo(w * .78, h * .6); g.stroke();
    } else {
      g.strokeStyle = k.template === 'cage_pro' ? '#3c4b60' : '#b8c0ca'; g.lineWidth = w / 60;
      g.beginPath(); g.roundRect(w * .25, h * .49, w * .5, h * .37, w * .12); g.stroke();
      for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(w * .27, h * (.5 + i * .09)); g.quadraticCurveTo(w * .5, h * (.53 + i * .09), w * .73, h * (.5 + i * .09)); g.stroke(); }
      for (const x of [.39, .5, .61]) { g.beginPath(); g.moveTo(w * x, h * .52); g.lineTo(w * x, h * .85); g.stroke(); }
      g.fillStyle = '#283448'; g.beginPath(); g.roundRect(w * .4, h * .79, w * .2, h * .07, w * .035); g.fill();
    }
    g.fillStyle = '#d7e3ef'; for (const x of [.22, .78]) { g.beginPath(); g.arc(w * x, h * .51, w * .02, 0, Math.PI * 2); g.fill(); }
  } else if (piece === 'gloves') {
    // Segmented fingers, floating backhand pads, reinforced thumb and a flared cuff.
    const pad = (x: number, y: number, ww: number, hh: number, color: string, radius = .025) => {
      const light = g.createLinearGradient(0, h * y, 0, h * (y + hh)); light.addColorStop(0, color); light.addColorStop(1, color);
      g.fillStyle = light; g.beginPath(); g.roundRect(w * x, h * y, w * ww, h * hh, w * radius); g.fill();
      g.strokeStyle = '#071323b0'; g.lineWidth = w * .009; g.stroke();
      g.strokeStyle = '#ffffff45'; g.lineWidth = w * .006; g.beginPath(); g.moveTo(w * (x + .015), h * (y + .018)); g.lineTo(w * (x + ww - .015), h * (y + .018)); g.stroke();
    };
    g.fillStyle = '#121d2a'; g.beginPath(); g.roundRect(w * .23, h * .28, w * .5, h * .45, w * .08); g.fill();
    for (let f = 0; f < 4; f++) {
      const yy = .12 + (f === 0 || f === 3 ? .035 : 0), xx = .23 + f * .12;
      const color = k.template === 'split' && f > 1 ? s : p;
      pad(xx, yy, .108, .12, color, .04); pad(xx, yy + .126, .108, .095, color);
    }
    const rows = k.template === 'heritage' ? 3 : 2;
    for (let r = 0; r < rows; r++) for (let col = 0; col < 2; col++) pad(.235 + col * .24, .4 + r * (.21 / rows), .23, .21 / rows - .01, k.template === 'split' && col === 1 ? s : p);
    pad(.72, .3, .14, .18, k.template === 'heritage' ? s : p, .05); pad(.7, .485, .14, .13, p, .04);
    pad(.17, .65, .61, .21, s, .05); pad(.2, .665, .55, .055, a, .018);
    if (k.template === 'pro') { g.fillStyle = a; g.fillRect(w * .25, h * .43, w * .43, h * .025); g.fillRect(w * .25, h * .53, w * .43, h * .025); }
    if (k.template === 'ice') { g.fillStyle = s; g.beginPath(); g.moveTo(w * .26, h * .56); g.lineTo(w * .67, h * .39); g.lineTo(w * .67, h * .46); g.lineTo(w * .26, h * .63); g.closePath(); g.fill(); }
    text(g, 'ASA', w * .475, h * .782, `800 ${h * .065}px Arial`, inkOn(s));
    g.save(); g.setLineDash([w * .013, w * .012]); g.strokeStyle = '#ffffff6a'; g.lineWidth = w * .005; g.strokeRect(w * .2, h * .74, w * .55, h * .09); g.restore();
  } else if (piece === 'skates') {
    // the boot with its tongue and toe cap, the holder and the steel runner
    g.fillStyle = p;
    g.beginPath();
    g.moveTo(w * 0.26, h * 0.16); g.quadraticCurveTo(w * 0.42, h * 0.1, w * 0.56, h * 0.18);
    g.lineTo(w * 0.6, h * 0.46); g.quadraticCurveTo(w * 0.86, h * 0.5, w * 0.88, h * 0.62);
    g.lineTo(w * 0.88, h * 0.7); g.lineTo(w * 0.2, h * 0.7); g.quadraticCurveTo(w * 0.16, h * 0.44, w * 0.26, h * 0.16);
    g.closePath(); g.fill();
    g.save(); g.clip();
    if (k.template === 'pro') { g.fillStyle = s; g.beginPath(); g.moveTo(w * 0.28, h * 0.2); g.quadraticCurveTo(w * 0.42, h * 0.15, w * 0.54, h * 0.22); g.lineTo(w * 0.55, h * 0.3); g.lineTo(w * 0.27, h * 0.3); g.closePath(); g.fill(); }
    if (k.template === 'carbon_pro') {
      g.strokeStyle = '#bccadb36'; g.lineWidth = w * .007;
      for (let i = -.5; i < 1.5; i += .065) { g.beginPath(); g.moveTo(w * i, 0); g.lineTo(w * (i + .65), h); g.stroke(); }
      g.strokeStyle = '#070d1955'; for (let i = 0; i < 1.5; i += .065) { g.beginPath(); g.moveTo(w * i, 0); g.lineTo(w * (i - .65), h); g.stroke(); }
    }
    if (k.template === 'speed' || k.template === 'carbon_pro') {
      g.fillStyle = a; g.beginPath(); g.moveTo(w * .24, h * .36); g.lineTo(w * .58, h * .46); g.lineTo(w * .38, h * .51); g.lineTo(w * .73, h * .6); g.lineTo(w * .27, h * .54); g.closePath(); g.fill();
    }
    g.strokeStyle = k.template === 'heritage' ? '#ece6d4' : '#b2c7e377'; g.lineWidth = w * (k.template === 'heritage' ? .035 : .012);
    g.beginPath(); g.moveTo(w * .27, h * .23); g.quadraticCurveTo(w * .24, h * .44, w * .26, h * .59); g.lineTo(w * .67, h * .62); g.stroke();
    g.restore();
    g.fillStyle = '#151e2d'; g.beginPath(); g.moveTo(w * .55, h * .48); g.quadraticCurveTo(w * .87, h * .47, w * .88, h * .62); g.lineTo(w * .88, h * .66); g.lineTo(w * .67, h * .66); g.quadraticCurveTo(w * .65, h * .52, w * .55, h * .48); g.fill();
    g.strokeStyle = '#d5e5ef66'; g.lineWidth = w * .009; g.beginPath(); g.moveTo(w * .69, h * .53); g.quadraticCurveTo(w * .8, h * .53, w * .83, h * .6); g.stroke();
    g.fillStyle = a; g.fillRect(w * 0.2, h * 0.63, w * 0.68, h * 0.05);
    g.strokeStyle = '#eff7fc'; g.lineWidth = w * .014;
    for (let i = 0; i < 5; i++) { const y = h * (.225 + i * .052); g.beginPath(); g.moveTo(w * .45, y); g.lineTo(w * .57, y + h * .035); g.moveTo(w * .45, y + h * .033); g.lineTo(w * .56, y); g.stroke(); }
    g.fillStyle = '#d4e1ed'; g.beginPath(); g.moveTo(w * .25, h * .69); g.lineTo(w * .34, h * .69); g.lineTo(w * .34, h * .77); g.lineTo(w * .72, h * .77); g.lineTo(w * .72, h * .69); g.lineTo(w * .81, h * .69); g.lineTo(w * .81, h * .8); g.lineTo(w * .25, h * .8); g.closePath(); g.fill();
    const steel = g.createLinearGradient(0, h * .79, 0, h * .85); steel.addColorStop(0, '#f5fbff'); steel.addColorStop(.45, '#8fa9bc'); steel.addColorStop(1, '#e3f2fb');
    g.fillStyle = steel; g.beginPath(); g.roundRect(w * .18, h * .8, w * .72, h * .047, h * .02); g.fill();
    g.fillStyle = a; g.beginPath(); g.arc(w * .285, h * .725, w * .017, 0, Math.PI * 2); g.fill();
  } else if (piece === 'stick') {
    // A bevelled composite shaft and curved blade, with real grip and tape detail.
    g.lineCap = 'square'; g.lineJoin = 'round';
    const shaft = k.template === 'heritage' ? '#bd8b55' : k.template === 'carbon' ? '#2a2d33' : p;
    g.strokeStyle = '#0b1524'; g.lineWidth = w * .085; g.beginPath(); g.moveTo(w * .25, h * .12); g.lineTo(w * .58, h * .8); g.stroke();
    g.strokeStyle = shaft; g.lineWidth = w * .067; g.stroke();
    g.strokeStyle = '#ffffff66'; g.lineWidth = w * .011; g.beginPath(); g.moveTo(w * .228, h * .12); g.lineTo(w * .558, h * .8); g.stroke();
    g.fillStyle = k.template === 'heritage' ? '#a46e3f' : a;
    g.beginPath(); g.moveTo(w * .56, h * .765); g.lineTo(w * .63, h * .79); g.quadraticCurveTo(w * .76, h * .79, w * .89, h * .7); g.lineTo(w * .92, h * .775); g.quadraticCurveTo(w * .76, h * .895, w * .61, h * .89); g.lineTo(w * .56, h * .85); g.closePath(); g.fill();
    g.strokeStyle = '#eff7fc77'; g.lineWidth = w * .009; g.stroke();
    for (let i = 0; i < 5; i++) {
      const t = .05 + i * .035;
      g.strokeStyle = k.template === 'tape' || k.template === 'heritage' ? '#eee9dd' : a; g.lineWidth = w * .018;
      g.beginPath(); g.moveTo(w * (.22 + .33 * t), h * (.12 + .68 * t)); g.lineTo(w * (.28 + .33 * t), h * (.115 + .68 * t)); g.stroke();
    }
    if (k.template === 'carbon' || k.template === 'flame' || k.template === 'lightning') {
      g.strokeStyle = a; g.lineWidth = w * .028;
      for (let i = 0; i < 3; i++) { const t = .34 + i * .14; g.beginPath(); g.moveTo(w * (.22 + .33 * t), h * (.12 + .68 * t)); g.lineTo(w * (.28 + .33 * t), h * (.095 + .68 * t)); g.stroke(); }
      if (k.template === 'lightning') { g.strokeStyle = '#ffffffba'; g.lineWidth = w * .014; g.beginPath(); g.moveTo(w * .37, h * .36); g.lineTo(w * .43, h * .44); g.lineTo(w * .385, h * .44); g.lineTo(w * .47, h * .57); g.stroke(); }
    }
    if (k.template === 'tape') {
      g.strokeStyle = '#e9e9e2'; g.lineWidth = w * .022; for (let i = 0; i < 7; i++) { const x = .66 + i * .03; g.beginPath(); g.moveTo(w * x, h * (.79 - i * .008)); g.lineTo(w * (x + .015), h * (.875 - i * .012)); g.stroke(); }
    }
    if (k.template === 'heritage') { g.strokeStyle = '#62462377'; g.lineWidth = w * .007; g.beginPath(); g.moveTo(w * .25, h * .25); g.lineTo(w * .52, h * .79); g.stroke(); }
  }
  g.restore();
  if (piece !== 'jersey') shadePiece(g, w, h);
}

/** The whole kit's canvases, ready to become textures. */
export type KitCanvases = { jersey: HTMLCanvasElement; sleeve: HTMLCanvasElement; socks: HTMLCanvasElement };
export function paintKit(d: KitDesign, ctx: KitContext, scale = 1): KitCanvases {
  const [jersey, jg] = canvas(1024 * scale, 512 * scale);
  paintJerseyPanel(jg, d, ctx, 0, 0, 512 * scale, 512 * scale, false);
  paintJerseyPanel(jg, d, ctx, 512 * scale, 0, 512 * scale, 512 * scale, true);
  const [sleeve, sg] = canvas(256 * scale, 256 * scale);
  paintSleeve(sg, d, ctx, 256 * scale, 256 * scale);
  const [socks, kg] = canvas(128 * scale, 256 * scale);
  paintSocks(kg, d, ctx, 128 * scale, 256 * scale);
  return { jersey, sleeve, socks };
}

/** The crest as an image the canvases can draw: the real SVG crest rasterised once per look. */
const crestCache = new Map<string, Promise<HTMLImageElement>>();
export function loadCrestImage(club: ClubLook, svgMarkup: () => string): Promise<HTMLImageElement> {
  const key = `${club.emblem}|${club.crest}|${club.color1_hex}|${club.color2_hex}`;
  let p = crestCache.get(key);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('crest'));
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup())}`;
    });
    crestCache.set(key, p);
  }
  return p;
}
