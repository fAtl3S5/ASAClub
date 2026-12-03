import { hexOf, paintJerseyPanel, paintSleeve, paintSocks, trimHex, type KitContext, type KitDesign } from './kitTemplates';

// One texture for the complete outfit: projected UVs keep the imported model's
// original albedo/normal UVs available for its seams, folds and face.
export const AVATAR_TILE = { front: 0, back: 1, sleeve: 2, socks: 3, pantsFront: 4, pantsBack: 5, helmet: 6, gloves: 7, skates: 8, stick: 9 } as const;
export const AVATAR_ATLAS_SIZE = 2048;
export function paintAvatarAtlas(canvas: HTMLCanvasElement, kit: KitDesign, ctx: KitContext, size = AVATAR_ATLAS_SIZE): void {
  const w = size / 4;
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('Не удалось подготовить текстуры формы');
  g.fillStyle = '#fff'; g.fillRect(0, 0, canvas.width, canvas.height);
  const tile = (index: number, painter: () => void) => {
    g.save(); g.translate(index % 4 * w, Math.floor(index / 4) * w); g.beginPath(); g.rect(0, 0, w, w); g.clip(); painter(); g.restore();
  };
  tile(AVATAR_TILE.front, () => paintJerseyPanel(g, kit, ctx, 0, 0, w, w, false));
  tile(AVATAR_TILE.back, () => paintJerseyPanel(g, kit, ctx, 0, 0, w, w, true));
  tile(AVATAR_TILE.sleeve, () => paintSleeve(g, kit, ctx, w, w));
  tile(AVATAR_TILE.socks, () => paintSocks(g, kit, ctx, w, w));
  const rect = (x: number, y: number, width: number, height: number, color: string) => { g.fillStyle = color; g.fillRect(x * w, y * w, width * w, height * w); };
  const panel = (points: [number, number][], color: string) => {
    g.fillStyle = color; g.beginPath(); points.forEach(([x, y], i) => i ? g.lineTo(x * w, y * w) : g.moveTo(x * w, y * w)); g.closePath(); g.fill();
  };
  const carbon = () => {
    g.save(); g.globalAlpha = .12;
    for (let y = 0; y < w; y += 12) for (let x = 0; x < w; x += 12) {
      g.fillStyle = (x + y) % 24 ? '#fff' : '#000'; g.fillRect(x, y, 9, 4); g.fillRect(x + 4, y + 5, 4, 7);
    }
    g.restore();
  };
  const stitch = (points: [number, number][], light = false) => {
    g.save(); g.strokeStyle = light ? '#ffffff36' : '#0209165c'; g.lineWidth = Math.max(1, w * .0025);
    g.setLineDash([w * .008, w * .006]); g.beginPath();
    points.forEach(([x, y], i) => i ? g.lineTo(x * w, y * w) : g.moveTo(x * w, y * w));
    g.stroke(); g.restore();
  };
  const cloth = () => {
    // Fine, low-contrast weave, baked once with the design instead of a per-frame effect.
    g.save(); g.fillStyle = '#fff'; g.globalAlpha = .025;
    for (let y = 2; y < w; y += 4) for (let x = y % 8; x < w; x += 8) g.fillRect(x, y, 2, 1);
    g.restore();
  };
  for (const index of [AVATAR_TILE.pantsFront, AVATAR_TILE.pantsBack]) tile(index, () => {
    const d = kit.pants, p = hexOf(ctx, d.primary), s = hexOf(ctx, d.secondary, '#fff'), a = trimHex(d, ctx);
    rect(0, 0, 1, 1, p); rect(0, 0, 1, .05, a);
    if (d.template === 'stripe') { rect(0, 0, .12, 1, s); rect(.88, 0, .12, 1, s); rect(.12, 0, .018, 1, a); rect(.862, 0, .018, 1, a); }
    if (d.finish === 'gold_trim') rect(0, .96, 1, .025, a);
    const shade = g.createLinearGradient(0, 0, w, 0);
    shade.addColorStop(0, '#0003'); shade.addColorStop(.23, '#ffffff06'); shade.addColorStop(.5, '#0002'); shade.addColorStop(.77, '#ffffff06'); shade.addColorStop(1, '#0003');
    g.fillStyle = shade; g.fillRect(0, 0, w, w); cloth();
    stitch([[.17, .08], [.19, .58], [.23, .98]]); stitch([[.83, .08], [.81, .58], [.77, .98]]);
    stitch([[0, .075], [1, .075]], true); stitch([[0, .96], [1, .96]], true);
  });
  tile(AVATAR_TILE.helmet, () => {
    const d = kit.helmet; rect(0, 0, 1, 1, hexOf(ctx, d.primary));
    if (d.template === 'two_tone' || d.template === 'visor_pro') rect(0, 0, 1, .37, hexOf(ctx, d.secondary, '#fff'));
    if (d.template === 'visor_tint') { rect(.23, 0, .06, 1, trimHex(d, ctx)); rect(.73, 0, .06, 1, trimHex(d, ctx)); }
    if (d.template === 'cage_pro') { rect(0, .77, 1, .04, trimHex(d, ctx)); carbon(); }
    if (d.finish === 'gold_trim') rect(0, .88, 1, .035, trimHex(d, ctx));
    // The shell retains its real vents and embossed edge from the imported PBR maps.
    const lacquer = g.createLinearGradient(0, 0, 0, w);
    lacquer.addColorStop(0, '#ffffff0c'); lacquer.addColorStop(.6, '#ffffff00'); lacquer.addColorStop(1, '#00000012');
    g.fillStyle = lacquer; g.fillRect(0, 0, w, w);
  });
  tile(AVATAR_TILE.gloves, () => {
    const d = kit.gloves, a = trimHex(d, ctx), s = hexOf(ctx, d.secondary, '#fff'); rect(0, 0, 1, 1, hexOf(ctx, d.primary));
    rect(0, 0, 1, .23, s); rect(0, .23, 1, .025, a);
    if (d.template === 'pro') for (let n = 0; n < 3; n++) rect(.12, .4 + n * .17, .76, .035, a);
    if (d.template === 'heritage') {
      rect(0, .03, 1, .035, a); rect(0, .16, 1, .035, a);
      for (let n = 0; n < 4; n++) {
        rect(.09 + n * .21, .31, .16, .58, s); rect(.09 + n * .21, .57, .16, .025, a);
        stitch([[.105 + n * .21, .34], [.105 + n * .21, .85]], true);
      }
    }
    if (d.template === 'split') {
      rect(.5, .27, .5, .73, s);
      for (let n = 0; n < 4; n++) rect(.1 + n * .23, .31, .025, .6, a);
      rect(.05, .89, .9, .035, a);
    }
    if (d.template === 'ice') {
      panel([[0, .38], [1, .69], [1, .89], [0, .58]], s);
      panel([[0, .34], [1, .65], [1, .69], [0, .38]], a);
      panel([[0, .58], [1, .89], [1, .93], [0, .62]], a);
    }
    if (d.finish === 'gold_trim') { rect(.04, .27, .02, .65, a); rect(.94, .27, .02, .65, a); }
    stitch([[0, .055], [1, .055]], true); stitch([[0, .19], [1, .19]], true);
    stitch([[.08, .29], [.08, .9], [.92, .9], [.92, .29]]);
  });
  tile(AVATAR_TILE.skates, () => {
    const d = kit.skates, a = trimHex(d, ctx), s = hexOf(ctx, d.secondary, '#e4e7ed'); rect(0, 0, 1, 1, hexOf(ctx, d.primary));
    rect(0, .93, 1, .04, a);
    if (d.template === 'pro') {
      g.fillStyle = hexOf(ctx, d.secondary, '#e4e7ed'); g.beginPath(); g.moveTo(w * .12, w * .1); g.lineTo(w * .36, w * .15); g.lineTo(w * .81, w * .8); g.lineTo(w * .61, w * .8); g.closePath(); g.fill();
      g.strokeStyle = a; g.lineWidth = w * .012; g.stroke();
    }
    if (d.template === 'speed') {
      panel([[.05, .10], [.22, .12], [.62, .57], [.93, .6], [.89, .73], [.53, .73]], s);
      panel([[.09, .28], [.55, .76], [.91, .77], [.87, .83], [.5, .82]], a);
      rect(.06, .05, .16, .035, a);
    }
    if (d.template === 'heritage') {
      panel([[.03, .13], [.19, .09], [.68, .78], [.61, .85]], s);
      rect(0, .87, 1, .055, s); rect(.04, .02, .26, .045, a);
      for (let n = 0; n < 7; n++) {
        const y = .22 + n * .077, x = .2 + n * .059;
        panel([[x - .06, y], [x + .06, y + .015], [x + .075, y + .035], [x - .05, y + .02]], '#ecf1f4');
      }
    }
    if (d.template === 'carbon_pro') {
      carbon(); panel([[.1, .06], [.32, .1], [.78, .72], [.72, .83], [.48, .42]], s);
      panel([[.18, .08], [.24, .1], [.76, .78], [.70, .79]], a);
      rect(.05, .83, .8, .03, a);
    }
    stitch([[.11, .13], [.34, .18], [.76, .81]], true);
    stitch([[0, .89], [1, .89]], true);
  });
  tile(AVATAR_TILE.stick, () => {
    const d = kit.stick, a = trimHex(d, ctx), s = hexOf(ctx, d.secondary, '#e4e7ed'); rect(0, 0, 1, 1, hexOf(ctx, d.primary));
    if (d.template === 'classic') rect(0, .84, 1, .16, a);
    if (d.template === 'carbon') {
      g.globalAlpha = .48; g.strokeStyle = a; g.lineWidth = w * .016;
      for (let y = -w; y < w * 2; y += w / 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + w * .3); g.stroke(); }
      g.globalAlpha = 1;
    }
    if (d.template === 'flame') {
      g.fillStyle = a;
      for (const y of [.24, .45, .69]) { g.beginPath(); g.moveTo(0, w * y); g.lineTo(w, w * (y - .08)); g.lineTo(w, w * (y + .025)); g.lineTo(0, w * (y + .105)); g.closePath(); g.fill(); }
    }
    if (d.template === 'tape') {
      rect(0, 0, 1, .15, s); rect(0, .83, 1, .17, s);
      for (const [start, end] of [[0, .15], [.83, 1]]) for (let y = start; y < end; y += .014) rect(0, y, 1, .002, '#05112655');
      rect(0, .20, 1, .025, a); rect(0, .73, 1, .025, a);
    }
    if (d.template === 'lightning') {
      carbon();
      for (const y of [.2, .44, .68]) panel([[.1, y], [.83, y - .04], [.56, y + .035], [1, y + .015], [.18, y + .15], [.43, y + .07], [0, y + .10]], a);
      rect(0, .86, 1, .14, s);
    }
    if (d.template === 'heritage') {
      rect(0, 0, 1, 1, s);
      g.save(); g.globalAlpha = .23; g.strokeStyle = '#5b321c'; g.lineWidth = w * .007;
      for (let n = 0; n < 24; n++) { g.beginPath(); g.moveTo(w * n / 24, 0); g.bezierCurveTo(w * (n / 24 + .03), w * .35, w * (n / 24 - .025), w * .65, w * n / 24, w); g.stroke(); }
      g.restore(); rect(0, 0, 1, .10, a); rect(0, .86, 1, .14, a);
      rect(0, .32, 1, .012, a); rect(0, .35, 1, .012, a);
    }
    rect(0, 0, 1, .02, '#bcc2c9');
    if (d.finish === 'gold_trim') rect(.1, .84, .05, .16, a);
  });
}
