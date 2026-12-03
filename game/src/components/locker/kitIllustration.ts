import { drawCrest, hexOf, inkOn, numberFont, type KitContext, type KitDesign, type PieceDesign } from './kitTemplates';
import { illustrationMasks, type IllustrationView, type MaskName } from './kitIllustrationMasks';

export type { IllustrationView } from './kitIllustrationMasks';
export const ILLUSTRATION_WIDTH = 1024;
export const ILLUSTRATION_HEIGHT = 1536;

const W = ILLUSTRATION_WIDTH, H = ILLUSTRATION_HEIGHT;
const GOLD = '#d4af37';
const pending = new Map<IllustrationView, Promise<HTMLImageElement>>();
const backgrounds = new WeakMap<HTMLImageElement, HTMLCanvasElement>();

/** The master has a blue studio background and neutral equipment. Restore its exact
 * antialiased blue boundary after tinting so small folds never grow a coloured halo. */
function backgroundOf(image: HTMLImageElement): HTMLCanvasElement {
  const saved = backgrounds.get(image);
  if (saved) return saved;
  const layer = document.createElement('canvas'); layer.width = W; layer.height = H;
  const g = layer.getContext('2d', { willReadFrequently: true });
  if (!g) throw new Error('Не удалось подготовить изображение формы');
  g.drawImage(image, 0, 0, W, H);
  const pixels = g.getImageData(0, 0, W, H), data = pixels.data;
  for (let i = 0; i < data.length; i += 4) {
    const blue = Math.max(data[i + 2] - data[i] - 6, data[i + 2] - data[i + 1] - 7);
    data[i + 3] = Math.round(Math.max(0, Math.min(1, blue / 18)) * 255);
  }
  g.putImageData(pixels, 0, 0); backgrounds.set(image, layer);
  return layer;
}

/** One decoded master per view. A failed request can be retried by the UI. */
export function loadIllustration(view: IllustrationView): Promise<HTMLImageElement> {
  const existing = pending.get(view);
  if (existing) return existing;
  const request = new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => {
      image.onload = null; image.onerror = null;
      if (image.naturalWidth && image.naturalHeight) resolve(image);
      else reject(new Error('Пустое изображение формы'));
    };
    image.onerror = () => { image.onload = null; image.onerror = null; reject(new Error('Не удалось загрузить изображение формы')); };
    image.src = `/hockey/kit/player-${view}-neutral.webp`;
  });
  pending.set(view, request);
  void request.catch(() => { if (pending.get(view) === request) pending.delete(view); });
  return request;
}

type G = CanvasRenderingContext2D;
type Colors = { p: string; s: string; a: string };
type Bounds = [number, number, number, number];

// Black cloth still reflects light. Keeping a small minimum reflectance lets the original
// folds and seams remain visible instead of turning dark equipment into a flat cut-out.
function pigment(hex: string): string {
  if (!/^#[\da-f]{6}$/i.test(hex)) return hex;
  const value = parseInt(hex.slice(1), 16);
  const components = [value >> 16, (value >> 8) & 255, value & 255];
  const peak = Math.max(...components);
  const lift = Math.max(0, 43 - peak);
  return `rgb(${components.map(v => v + lift).join(',')})`;
}

function colors(d: PieceDesign, ctx: KitContext): Colors {
  return {
    p: hexOf(ctx, d.primary, '#f4f4f2'),
    s: hexOf(ctx, d.secondary, '#f6f7f9'),
    a: d.finish === 'gold_trim' ? GOLD : hexOf(ctx, d.accent, '#181c24'),
  };
}

function shape(g: G, path: string, fill: string) { g.fillStyle = pigment(fill); g.fill(new Path2D(path)); }
function line(g: G, path: string, color: string, width: number) {
  g.strokeStyle = pigment(color); g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(new Path2D(path));
}
function band(g: G, x: number, y: number, w: number, h: number, color: string, trim?: string, edge = 0) {
  g.fillStyle = pigment(color); g.fillRect(x, y, w, h);
  if (trim && edge) { g.fillStyle = pigment(trim); g.fillRect(x, y - edge, w, edge); g.fillRect(x, y + h, w, edge); }
}

function lettering(g: G, value: string, x: number, y: number, size: number, fill: string, outline: string, font: KitDesign['number_font'], maxWidth?: number) {
  g.save();
  g.font = numberFont(font, size); g.textAlign = 'center'; g.textBaseline = 'middle';
  if (maxWidth) {
    const fit = Math.min(1, maxWidth / Math.max(1, g.measureText(value).width));
    g.font = numberFont(font, size * fit);
  }
  g.lineJoin = 'round'; g.lineWidth = Math.max(1.2, size * .035); g.strokeStyle = outline;
  g.strokeText(value, x, y); g.fillStyle = fill; g.fillText(value, x, y);
  g.restore();
}

function material(g: G, image: HTMLImageElement, d: PieceDesign, bounds: Bounds) {
  g.save();
  const [x, y, w, h] = bounds;
  g.globalCompositeOperation = 'multiply';
  g.drawImage(image, x, y, w, h, x, y, w, h);
  // Re-use the master for specular light; no synthetic wrinkle lines are added.
  g.globalCompositeOperation = 'soft-light';
  g.globalAlpha = d.finish === 'matte' ? .06 : d.finish === 'chrome' ? .7 : .22;
  g.drawImage(image, x, y, w, h, x, y, w, h);
  if (d.finish === 'chrome') {
    const shine = g.createLinearGradient(x, y, x + w, y + h * .08);
    shine.addColorStop(0, '#18243a'); shine.addColorStop(.24, '#fff'); shine.addColorStop(.38, '#172438');
    shine.addColorStop(.54, '#fff'); shine.addColorStop(.68, '#4d6582'); shine.addColorStop(.87, '#fff'); shine.addColorStop(1, '#26364e');
    g.globalAlpha = .32; g.fillStyle = shine; g.fillRect(0, 0, W, H);
  }
  g.restore();
}

function torsoPattern(g: G, kit: KitDesign, c: Colors, back: boolean) {
  const { p, s, a } = c;
  const x = 320, y = 215, w = 370, h = 510;
  const stripe = (yy: number, hh: number, fill: string, edge = 0) => band(g, x, y + h * yy, w, h * hh, fill, edge ? a : undefined, h * edge);
  switch (kit.jersey.template) {
    case 'classic': stripe(.84, .07, s, .015); break;
    case 'stripes': stripe(.5, .09, s, .02); stripe(.7, .09, s, .02); break;
    case 'chest_band': stripe(.36, .24, s, .025); break;
    case 'shoulder_yoke':
      shape(g, 'M300 200 H710 V330 L507 389 L300 330 Z', s);
      line(g, 'M300 330 L507 389 L710 330', a, 9); stripe(.9, .05, a); break;
    case 'sleeve_stripes': stripe(.88, .05, s, .012); break;
    case 'diagonal':
      shape(g, back ? 'M690 276 L320 531 L320 643 L690 388 Z' : 'M320 276 L690 531 L690 643 L320 388 Z', s);
      line(g, back ? 'M690 276 L320 531 M690 388 L320 643' : 'M320 276 L690 531 M320 388 L690 643', a, 9); break;
    case 'modern':
      shape(g, 'M320 368 L402 368 L357 740 H320 Z M690 368 H608 L653 740 H690 Z', s);
      line(g, 'M409 358 L365 735 M601 358 L645 735', a, 6); stripe(.92, .04, a); break;
    case 'retro':
      stripe(.56, .44, s); stripe(.56, .025, a);
      for (let i = 0; i < 3; i++) stripe(.66 + i * .1, .035, p);
      break;
    case 'pro_diagonal':
      // The white central panel, red raglan arms and sweeping hem follow the approved artwork.
      if (!back) {
        shape(g, 'M319 234 L538 258 L401 377 Q386 487 359 631 L321 700 Z', s);
        shape(g, 'M409 365 L494 297 L461 333 Z', p);
        shape(g, 'M322 647 Q494 603 672 513 L681 732 H321 Z', s);
        shape(g, 'M322 664 Q497 611 674 532 L674 550 Q513 639 322 686 Z', p);
        shape(g, 'M322 689 Q489 645 671 546 L670 585 Q533 676 365 717 L322 714 Z', a);
        shape(g, 'M441 725 Q590 652 671 596 L669 626 L524 726 Z', a);
        shape(g, 'M592 730 L670 651 L672 668 L623 730 Z', a);
        shape(g, 'M300 211 L435 203 L534 258 L566 224 L690 268 L687 321 Q640 283 571 278 L539 294 L490 264 Q403 269 330 317 L300 313 Z', a);
        shape(g, 'M326 234 L359 227 L416 249 L392 257 Z M610 245 L632 253 L655 268 L639 264 Z', p);
      } else {
        shape(g, 'M315 278 L368 290 L393 534 L359 643 L322 698 Z M694 280 L644 292 L626 527 L658 647 L688 700 Z', s);
        shape(g, 'M322 525 Q500 600 684 650 L687 730 H319 Z', s);
        shape(g, 'M322 548 Q502 626 684 668 L685 687 Q503 645 323 567 Z', p);
        shape(g, 'M322 573 Q488 649 686 691 L685 717 L632 717 Q442 667 321 610 Z', a);
        shape(g, 'M322 624 L552 727 H471 L321 651 Z M322 674 L411 727 H376 L321 699 Z', a);
        shape(g, 'M313 213 H707 L704 326 Q645 273 572 265 Q501 256 430 265 Q367 271 313 326 Z', a);
        shape(g, 'M328 249 L356 235 L404 253 L376 268 Z M613 253 L658 235 L686 250 L644 269 Z', p);
      }
      break;
  }
  // The existing painted collar carries its own stitching and depth.
  shape(g, back ? 'M432 201 Q504 214 575 201 L588 215 Q504 241 431 217 Z' : 'M432 201 Q485 243 533 266 Q565 248 560 223 L571 234 Q581 258 539 294 Q481 264 425 220 Z', a);
  if (kit.jersey.finish === 'gold_trim') line(g, back ? 'M331 690 Q498 730 667 693' : 'M326 703 Q494 737 667 709', GOLD, 5);
}

function torsoMarks(g: G, kit: KitDesign, ctx: KitContext, c: Colors, back: boolean) {
  const print = kit.jersey.template === 'pro_diagonal' ? c.a : c.p === c.s ? inkOn(c.p) : c.s;
  const outline = kit.jersey.template === 'pro_diagonal' ? c.p : c.a;
  if (back) {
    if (kit.name_on_back) lettering(g, (ctx.name || 'ИГРОК').toLocaleUpperCase('ru-RU'), 502, 329, 37, print, outline, kit.number_font, 252);
    lettering(g, String(kit.number ?? 10), 504, kit.name_on_back ? 457 : 421, 157, print, outline, kit.number_font, 236);
  } else {
    if (kit.jersey.logo === 'chest') drawCrest(g, ctx, 521, 412, 143);
    if (kit.captain !== 'none') lettering(g, kit.captain, 413, 328, 40, print, outline, kit.number_font);
  }
}

function sleeve(g: G, kit: KitDesign, ctx: KitContext, c: Colors, view: IllustrationView, left: boolean) {
  const back = view === 'back';
  const [ox, oy, rotation, h] = back ? left ? [331, 292, .29, 348] : [687, 292, -.29, 348] : left ? [327, 284, .35, 325] : [664, 306, -.18, 341];
  const w = 150, x = -75;
  g.save(); g.translate(ox, oy); g.rotate(rotation);
  const stripe = (yy: number, hh: number, fill: string, edge = 0) => band(g, x, h * yy, w, h * hh, fill, edge ? c.a : undefined, h * edge);
  if (kit.jersey.template === 'pro_diagonal') {
    band(g, -170, -110, 340, h + 220, c.s);
    stripe(-.3, .39, c.a);
    stripe(.56, .09, c.p);
    stripe(.65, .5, c.a);
    shape(g, `M43 ${h * .62} L74 ${h * .73} L71 ${h * .89} L43 ${h * .73} Z`, c.s);
  } else {
    switch (kit.jersey.template) {
      case 'classic': stripe(.74, .1, c.s, .02); break;
      case 'stripes': stripe(.6, .1, c.s, .02); stripe(.78, .1, c.s, .02); break;
      case 'chest_band': stripe(.3, .24, c.s, .025); break;
      case 'shoulder_yoke': stripe(-.3, .6, c.s); stripe(.3, .03, c.a); break;
      case 'sleeve_stripes': for (let i = 0; i < 3; i++) stripe(.5 + i * .13, .07, i === 1 ? c.a : c.s); break;
      case 'diagonal': stripe(.76, .08, c.s, .02); break;
      case 'modern': shape(g, `M-75 ${h * .2} H-30 L-45 ${h + 50} H-75 Z`, c.s); stripe(.9, .05, c.a); break;
      case 'retro': stripe(.5, .7, c.s); stripe(.5, .03, c.a); stripe(.66, .04, c.p); stripe(.78, .04, c.p); break;
    }
    stripe(.95, .16, c.a);
  }
  const shoulder = kit.jersey.logo === 'shoulder';
  if (shoulder) drawCrest(g, ctx, 0, 47, 49);
  const mark = kit.jersey.template === 'pro_diagonal' ? c.p : c.p === c.s ? inkOn(c.p) : c.s;
  lettering(g, String(kit.number ?? 10), 0, shoulder ? 111 : 75, 37, mark, c.a, kit.number_font, 84);
  g.restore();
}

function pants(g: G, d: PieceDesign, c: Colors, back: boolean) {
  if (d.template === 'stripe') {
    shape(g, back ? 'M325 698 L360 707 L335 935 L301 930 Z M638 708 L669 698 L694 931 L662 937 Z' : 'M331 703 L374 712 L338 941 L303 932 Z M646 718 L671 713 L688 941 L663 945 Z', c.s);
    line(g, back ? 'M360 712 L337 928 M638 712 L662 929' : 'M375 716 L339 932 M646 720 L663 935', c.a, 6);
  }
  // Waist and hem piping remain useful on the free solid pattern too.
  line(g, back ? 'M331 706 Q496 739 663 706' : 'M333 714 Q494 741 663 721', c.a, 5);
  if (d.finish === 'gold_trim') {
    line(g, back ? 'M305 916 L465 924 M529 923 L689 920' : 'M306 922 L473 936 M514 935 L681 932', GOLD, 4);
  }
}

function sock(g: G, d: PieceDesign, c: Colors, back: boolean, left: boolean) {
  const x = left ? 275 : 515, y = 930, w = 185, h = 335;
  if (d.template === 'stripes') {
    // Follow the bowed shin silhouette rather than flattening the bands across both legs.
    const bandPath = (top: number, height: number, color: string) => {
      shape(g, `M${x} ${top} Q${x + w / 2} ${top + 19} ${x + w} ${top + 3} L${x + w} ${top + height + 3} Q${x + w / 2} ${top + height + 19} ${x} ${top + height} Z`, color);
    };
    const offset = back ? -2 : 0;
    bandPath(y + h * .4 + offset, h * .085, c.s);
    bandPath(y + h * .485 + offset, h * .11, c.a);
    bandPath(y + h * .595 + offset, h * .085, c.s);
  } else if (d.template === 'hoops') {
    for (let i = 0; i < 5; i++) band(g, x, y + h * (.12 + i * .16), w, h * .07, i % 2 === 0 ? c.s : c.a);
  }
  if (d.finish === 'gold_trim') band(g, x, y + h - 12, w, 5, GOLD);
}

function helmet(g: G, d: PieceDesign, c: Colors, back: boolean) {
  if (d.template === 'two_tone') {
    shape(g, back ? 'M460 12 H562 L551 75 L466 75 Z' : 'M468 5 H550 L563 58 Q510 46 448 71 Z', c.s);
    line(g, back ? 'M466 75 H552' : 'M448 72 Q506 47 563 59', c.a, 3);
  }
  if (d.finish === 'gold_trim') line(g, back ? 'M452 121 Q509 106 572 121' : 'M432 90 Q506 52 581 80', GOLD, 3);
}

function glove(g: G, d: PieceDesign, c: Colors, back: boolean, left: boolean) {
  const cuff = back ? left ? 'M181 630 Q233 649 283 638 L281 679 Q235 695 181 676 Z' : 'M729 618 Q778 631 822 590 L838 626 Q797 674 740 666 Z'
    : left ? 'M189 552 Q235 547 262 592 L249 615 Q220 579 178 578 Z' : 'M680 662 Q731 647 791 671 L789 708 Q735 683 689 704 Z';
  shape(g, cuff, c.s);
  line(g, back ? left ? 'M185 675 Q235 693 280 677' : 'M741 664 Q792 677 835 633'
    : left ? 'M182 578 Q218 580 250 614' : 'M690 701 Q737 683 787 706', c.a, 4);
  if (d.template === 'pro') {
    const detail = back ? left ? ['M192 698 L213 702', 'M188 727 L212 731', 'M193 754 L215 753', 'M209 780 L228 769'] : ['M762 674 Q798 685 835 658', 'M766 697 Q799 709 834 683']
      : left ? ['M141 631 Q175 657 218 646', 'M140 656 Q170 677 210 663', 'M146 681 Q171 696 205 683'] : ['M713 718 L710 750', 'M741 719 L740 750', 'M766 728 L767 757'];
    for (const path of detail) line(g, path, c.a, 5);
  }
}

function skate(g: G, d: PieceDesign, c: Colors, back: boolean, left: boolean) {
  if (d.template === 'pro') {
    const panel = back ? left ? 'M309 1274 L330 1287 L328 1340 L299 1375 L295 1363 Z M376 1273 L385 1283 L385 1338 L366 1323 Z' : 'M598 1275 L620 1286 L617 1325 L598 1347 Z M660 1274 L672 1287 L681 1368 L659 1340 Z'
      : left ? 'M299 1292 L317 1281 L313 1346 L299 1373 Z M373 1291 L383 1321 L379 1377 L368 1340 Z' : 'M565 1282 L586 1276 L602 1343 L648 1383 L616 1372 L565 1339 Z';
    shape(g, panel, c.s);
    line(g, back ? left ? 'M301 1368 L328 1337 L331 1290' : 'M677 1366 L657 1337 L653 1290' : left ? 'M301 1369 L314 1343 L316 1292' : 'M569 1339 L615 1375 L657 1386', c.a, 3);
  }
  line(g, back ? left ? 'M294 1384 Q336 1396 385 1381' : 'M598 1383 Q640 1399 690 1386' : left ? 'M301 1405 Q349 1420 390 1408' : 'M564 1373 Q646 1416 735 1400', c.a, 3);
}

function skateLaces(g: G, back: boolean) {
  if (back) return;
  // Small light laces sit over the boot pigment; their shape follows the original eyelets.
  g.save(); g.strokeStyle = '#e9edf0'; g.lineWidth = 2.7; g.lineCap = 'round'; g.lineJoin = 'round';
  const left = [[313,1284,368,1282],[312,1296,370,1299],[313,1309,371,1313],[313,1321,371,1327],[315,1334,372,1341],[317,1346,374,1354],[319,1357,378,1366]];
  const right = [[601,1282,650,1279],[605,1295,659,1292],[612,1308,665,1305],[619,1321,674,1318],[629,1332,685,1330],[639,1343,695,1341],[653,1354,708,1353]];
  for (const rows of [left, right]) {
    for (let i = 0; i < rows.length - 1; i++) {
      const [lx, ly, rx, ry] = rows[i], [nlx, nly, nrx, nry] = rows[i + 1];
      g.beginPath(); g.moveTo(lx, ly); g.quadraticCurveTo((lx + nrx) / 2, (ly + nry) / 2 - 4, nrx, nry);
      g.moveTo(rx, ry); g.quadraticCurveTo((rx + nlx) / 2, (ry + nly) / 2 - 3, nlx, nly); g.stroke();
    }
  }
  g.restore();
}

function stick(g: G, d: PieceDesign, c: Colors, back: boolean) {
  const sx = back ? 817 : 162, sy = 385, ex = back ? 752 : 241, ey = 1340;
  const rotation = Math.atan2(-(ex - sx), ey - sy);
  g.save(); g.translate(sx, sy); g.rotate(rotation);
  if (d.template === 'carbon') {
    g.globalAlpha = .4;
    for (let yy = 180; yy < 1030; yy += 13) { shape(g, `M-20 ${yy} L20 ${yy + 24} L20 ${yy + 29} L-20 ${yy + 5} Z`, c.a); }
    g.globalAlpha = 1;
  } else if (d.template === 'flame') {
    for (const yy of [215, 386, 702]) {
      shape(g, `M-22 ${yy} L22 ${yy - 61} V${yy + 47} L-22 ${yy + 109} Z`, c.a);
      shape(g, `M-22 ${yy + 121} L22 ${yy + 60} V${yy + 72} L-22 ${yy + 133} Z`, c.s);
    }
  }
  // End cap and grip tape are intentionally separate from the carbon shaft.
  band(g, -24, -14, 48, 15, '#b7b7b6');
  g.restore();
  if (d.template === 'classic') shape(g, back ? 'M733 1321 Q781 1386 925 1415 V1490 H731 Z' : 'M76 1430 Q192 1405 248 1354 L270 1489 H76 Z', c.a);
  if (d.finish === 'gold_trim') line(g, back ? 'M744 1353 Q773 1407 902 1453' : 'M100 1468 Q199 1435 245 1380', GOLD, 4);
}

/** A single event-driven repaint. The decoded photograph supplies every fold and material detail. */
export function drawKitIllustration(canvas: HTMLCanvasElement, kit: KitDesign, ctx: KitContext, view: IllustrationView, image: HTMLImageElement): void {
  if (!image.complete || !image.naturalWidth) return;
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('Не удалось открыть изображение формы');
  const paths = illustrationMasks(view), back = view === 'back';
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, W, H); g.drawImage(image, 0, 0, W, H);
  const part = (name: MaskName, d: PieceDesign, bounds: Bounds, paint?: (c: Colors) => void) => {
    const c = colors(d, ctx);
    g.save(); g.clip(paths[name]); g.fillStyle = pigment(c.p); g.fillRect(0, 0, W, H);
    paint?.(c); material(g, image, d, bounds); g.restore();
  };
  part('stick', kit.stick, back ? [735, 370, 180, 1100] : [90, 375, 170, 1110], c => stick(g, kit.stick, c, back));
  for (const left of [true, false]) {
    part(left ? 'sockLeft' : 'sockRight', kit.socks, [left ? 275 : 520, 925, 185, 350], c => sock(g, kit.socks, c, back, left));
    part(left ? 'skateLeft' : 'skateRight', kit.skates, [left ? 285 : 550, 1245, left ? 120 : 200, 185], c => skate(g, kit.skates, c, back, left));
  }
  part('pants', kit.pants, [295, 695, 405, 260], c => pants(g, kit.pants, c, back));
  skateLaces(g, back);
  part('torso', kit.jersey, [300, 200, 410, 540], c => { torsoPattern(g, kit, c, back); torsoMarks(g, kit, ctx, c, back); });
  for (const left of [true, false]) {
    part(left ? 'sleeveLeft' : 'sleeveRight', kit.jersey, [left ? 175 : 620, 250, left ? 220 : 190, 420], c => sleeve(g, kit, ctx, c, view, left));
  }
  part('helmet', kit.helmet, [425, 5, 175, 145], c => helmet(g, kit.helmet, c, back));
  for (const left of [true, false]) {
    part(left ? 'gloveLeft' : 'gloveRight', kit.gloves, [left ? 125 : 675, 550, 180, 290], c => glove(g, kit.gloves, c, back, left));
  }
  g.drawImage(backgroundOf(image), 0, 0);
  g.restore();
}
