// Round 7: fourteen more things for the locker room (ids `l7_*`, the catalogue is backend/locker_catalog.py), drawn with
// the same kit of boxes, rods and lathes as the rest (lockerItems.ts) and registered as item models, so the scene bakes
// and merges them per material like everything else. Frames: a floor thing stands on y = 0 centred on its cells and
// faces +z; a wall thing hangs on z = 0 facing +z, x along the wall; a ceiling thing hangs down from y = 0.
// (`l7_logo_rug` needs no model: its id makes it the club's crest rug of lockerItems.ts.)
import * as THREE from 'three';
import { glove, hangingJersey, helmet, stick } from './kitFigure';
import { glowColour, isPale, registerItemModel, type ItemKit } from './lockerItems';

type Draw = (k: ItemKit) => void;
const hex = (c: THREE.ColorRepresentation) => new THREE.Color(c).getHex();

const MODELS: Record<string, Draw> = {
  // a goalie's corner: a wide stall with the big pads standing in it, the mask on the shelf, the blocker and the trapper
  l7_goalie_corner(k) {
    const { m, lv, env } = k;
    const wood = k.body(lv >= 2 ? m.walnut() : m.oak()), trim = k.trim();
    const W = k.w - 0.08, H = 2.05, D = 0.62, back = -k.d / 2 + 0.03;
    const g = k.group(0, 0, back);
    k.box(W, H, 0.04, wood, 0, 0, 0.02, g);
    for (const s of [-1, 1]) k.box(0.05, H, D, wood, s * (W / 2 - 0.025), 0, D / 2, g);
    k.box(W, 0.05, D, wood, 0, H - 0.05, D / 2, g);
    k.box(W - 0.1, 0.035, D - 0.1, wood, 0, 1.62, D / 2 - 0.03, g);                    // the shelf
    k.box(W - 0.04, 0.06, 0.5, m.leather(0x1b1d21), 0, 0.4, 0.3, g);                   // the bench
    for (const s of [-1, 1]) k.box(0.04, 0.4, 0.04, trim, s * (W / 2 - 0.1), 0, 0.5, g);
    k.box(W * 0.5, 0.09, 0.012, m.paint(env.c1), 0, H - 0.11, D + 0.002, g);           // the plate on the lintel
    // the pads: two tall soft blocks in the club's colours, leaning on the back
    const pad = m.std(isPale(env.c2) ? 0xf3f1ec : hex(env.c2), 0.6, 0), band = m.paint(env.c1);
    for (const s of [-1, 1]) {
      const p = k.group(s * 0.5, 0.46, 0.2, g); p.rotation.x = -0.12;
      k.rbox(0.3, 0.86, 0.14, 0.05, pad, 0, 0, 0, p);
      k.box(0.31, 0.1, 0.15, band, 0, 0.2, 0, p); k.box(0.31, 0.1, 0.15, band, 0, 0.55, 0, p);
      k.rbox(0.3, 0.14, 0.22, 0.04, pad, 0, 0, 0.06, p);                                // the toe
    }
    const mask = k.group(-0.42, 1.66, 0.3, g); mask.add(helmet(env.kit, true));         // the mask on the shelf
    k.rbox(0.34, 0.22, 0.1, 0.03, m.std(hex(env.c1), 0.55, 0.05), 0.4, 1.66, 0.28, g);  // the blocker
    k.box(0.36, 0.03, 0.12, band, 0.4, 1.72, 0.28, g);
    const tr = k.group(0.05, 1.68, 0.3, g); tr.add(glove(env.kit, 1)); tr.scale.setScalar(1.5);   // the trapper
    const j = k.group(0, 1.55, 0.14, g); j.add(hangingJersey(env.kit, { back: true, swing: true, hanger: m.walnut() }));
    const st = k.group(W / 2 - 0.16, 0, 0.12, g); st.add(stick(env.kit)); st.rotation.z = 0.06;
    if (lv >= 2) { k.box(W, 0.36, D, wood, 0, H, D / 2, g); k.plane(0.24, 0.28, m.pic('crest', env.crest, 0.6, 0, true), 0, H + 0.18, D + 0.004, g); }
    if (lv >= 3) {
      const lit = m.glow(glowColour(k.col ?? env.c1), 1.9);
      for (const s of [-1, 1]) k.box(0.014, H + 0.3, 0.014, lit, s * (W / 2 - 0.02), 0.04, D + 0.006, g);
      k.box(W + 0.02, 0.04, D + 0.04, m.gold(), 0, H + 0.36, D / 2, g);
      k.light(0, 1.2, back + D + 0.4, glowColour(env.c1), 1.2, 3);
    }
  },

  // a skate dryer: a low cabinet with warm tubes, pairs of skates upside down on them
  l7_skate_dryer(k) {
    const { m, lv, env } = k;
    const W = k.w - 0.16, z0 = -k.d / 2 + 0.34;
    const cab = lv >= 3 ? m.std(0x1b1d21, 0.3, 0.6) : m.std(0x3a3f46, 0.45, 0.4);
    k.rbox(W, 0.5, 0.52, 0.03, cab, 0, 0, z0);
    k.box(W - 0.1, 0.02, 0.4, m.steel(), 0, 0.5, z0);
    for (let v = 0; v < 5; v++) k.box(W - 0.3, 0.012, 0.006, m.black(), 0, 0.12 + v * 0.05, z0 + 0.262);   // the vents
    k.box(0.12, 0.05, 0.006, m.glow(0xff9a3c, 1.6), W / 2 - 0.16, 0.4, z0 + 0.263);                          // the heat lamp
    const n = lv >= 2 ? 4 : 3, boot = m.std(0x15171a, 0.5, 0.1), blade = m.chrome(), lace = m.white();
    for (let i = 0; i < n; i++) {
      const x = -W / 2 + 0.24 + i * ((W - 0.48) / (n - 1));
      for (const s of [-1, 1]) {
        const zz = z0 + s * 0.1;
        k.cyl(0.018, 0.022, 0.46, m.steel(), x, 0.52, zz, 8);                          // the warm tube
        k.rbox(0.09, 0.2, 0.2, 0.03, boot, x, 0.78, zz);                                // the boot, sole up
        k.box(0.1, 0.03, 0.05, i % 2 ? m.paint(env.c1) : lace, x, 0.84, zz + 0.09);
        k.box(0.012, 0.035, 0.24, blade, x, 1.0, zz); k.box(0.03, 0.03, 0.2, m.std(0xdfe5ea, 0.4, 0.2), x, 0.975, zz);
      }
    }
    if (lv >= 2) k.box(W - 0.2, 0.014, 0.014, m.glow(0xffb060, 1.5), 0, 0.515, z0 + 0.2);
    if (lv >= 3) { k.box(W, 0.014, 0.014, k.edge(), 0, 0.02, z0 + 0.265); k.light(0, 0.9, z0 + 0.3, 0xffb060, 0.9, 2.2); }
    k.pool(0, z0 + 0.5, 0.9, 0xff9a3c, 0.35);
  },

  // the coach's tactics table: a small rink under glass with magnets on it
  l7_tactics_table(k) {
    const { m, lv, env } = k;
    const W = k.w - 0.3, D = k.d - 0.5, top = 0.86;
    const leg = lv >= 3 ? m.gold() : lv === 2 ? m.chrome() : m.darkMetal();
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(0.07, top - 0.08, 0.07, leg, sx * (W / 2 - 0.1), 0, sz * (D / 2 - 0.1));
    k.box(W - 0.2, 0.03, D - 0.2, leg, 0, 0.2, 0);
    k.rbox(W, 0.1, D, 0.03, m.walnut(), 0, top - 0.1, 0);
    k.box(W - 0.1, 0.012, D - 0.1, m.std(0xf4f9fc, 0.25, 0.02), 0, top, 0);             // the ice
    const red = m.paint(0xd43a3a), blue = m.paint(0x2f69e5);
    k.box(0.02, 0.004, D - 0.12, red, 0, top + 0.012, 0);
    for (const s of [-1, 1]) { k.box(0.02, 0.004, D - 0.12, blue, s * W * 0.2, top + 0.012, 0); k.box(0.012, 0.004, D - 0.4, red, s * (W / 2 - 0.2), top + 0.012, 0); }
    k.tor(0.16, 0.008, blue, 0, top + 0.016, 0, true, 5, 28);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.tor(0.11, 0.007, red, sx * W * 0.33, top + 0.016, sz * D * 0.22, true, 5, 22);
    const mine = m.paint(env.c1), theirs = m.std(0x23252a, 0.5, 0.1);
    const spots: [number, number][] = [[-0.12, 0], [-0.3, 0.2], [-0.3, -0.2], [-0.5, 0.12], [-0.5, -0.12], [-0.72, 0]];
    for (const [x, z] of spots) { k.cyl(0.035, 0.035, 0.02, mine, x * W * 0.62, top + 0.014, z * D); k.cyl(0.035, 0.035, 0.02, theirs, -x * W * 0.62, top + 0.014, -z * D * 0.9); }
    k.cyl(0.02, 0.02, 0.012, m.black(), 0.05, top + 0.014, 0.06, 10);                    // the puck
    k.box(W + 0.02, 0.05, 0.03, m.walnut(), 0, top, D / 2); k.box(W + 0.02, 0.05, 0.03, m.walnut(), 0, top, -D / 2);
    k.box(0.03, 0.05, D, m.walnut(), W / 2, top, 0); k.box(0.03, 0.05, D, m.walnut(), -W / 2, top, 0);
    if (lv >= 2) { k.box(W - 0.06, 0.008, D - 0.06, m.glass(0xeaf6ff, 0.18), 0, top + 0.05, 0); k.rbox(0.3, 0.02, 0.2, 0.008, m.black(), W / 2 - 0.3, top + 0.06, D / 2 - 0.24); }
    if (lv >= 3) { k.box(W - 0.3, 0.014, 0.014, k.edge(), 0, top - 0.12, D / 2 + 0.006); k.light(0, 1.5, 0, 0xffffff, 1.1, 2.6); k.pool(0, 0, 1.3, 0xdfefff, 0.5); }
  },

  // table hockey: the game on four legs, little players on rods
  l7_table_hockey(k) {
    const { m, lv, env } = k;
    const W = k.w - 0.24, D = 0.74, top = 0.8;
    const body = k.col ? m.std(k.col, 0.5, 0.1) : lv >= 2 ? m.walnut() : m.std(0x2b2f36, 0.5, 0.2);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.limb([sx * (W / 2 - 0.12), top - 0.1, sz * (D / 2 - 0.1)], [sx * (W / 2 - 0.02), 0, sz * (D / 2)], 0.03, k.trim());
    k.rbox(W, 0.2, D, 0.03, body, 0, top - 0.2, 0);
    k.box(W - 0.08, 0.01, D - 0.08, m.std(0xf4f9fc, 0.22, 0.02), 0, top, 0);
    k.box(0.016, 0.004, D - 0.1, m.paint(0xd43a3a), 0, top + 0.008, 0);
    for (const s of [-1, 1]) {
      k.box(0.016, 0.004, D - 0.1, m.paint(0x2f69e5), s * W * 0.18, top + 0.008, 0);
      k.box(0.03, 0.1, 0.2, m.std(0xd43a3a, 0.5, 0.2), s * (W / 2 - 0.07), top, 0);     // the goals
      k.box(W - 0.02, 0.07, 0.03, body, 0, top, s * (D / 2 - 0.015));
    }
    const a = m.paint(env.c1), b = m.paint(isPale(env.c2) ? 0x23252a : env.c2);
    for (let i = 0; i < 6; i++) {
      const x = -W / 2 + 0.2 + i * ((W - 0.4) / 5), z = ((i * 37) % 5 - 2) * 0.09;
      k.rod(0.006, D + 0.2, m.chrome(), x, top + 0.07, 0, 'z', 6);
      k.sph(0.022, m.black(), x, top + 0.07, (i % 2 ? 1 : -1) * (D / 2 + 0.1), 8, 6);
      k.box(0.03, 0.08, 0.02, i % 2 ? a : b, x, top + 0.01, z); k.sph(0.016, m.std(0xf0c9a0, 0.7, 0), x, top + 0.105, z, 8, 6);
    }
    k.cyl(0.014, 0.014, 0.008, m.black(), 0.06, top + 0.006, 0.05, 8);
    if (lv >= 2) k.box(0.36, 0.1, 0.04, m.black(), 0, top + 0.16, -D / 2 + 0.0);
    if (lv >= 2) k.box(0.3, 0.06, 0.006, m.glow(0xff5a4f, 1.6), 0, top + 0.18, -D / 2 + 0.023);
    if (lv >= 3) { k.box(W - 0.1, 0.014, 0.014, k.edge(), 0, top - 0.21, D / 2 + 0.005); k.pool(0, 0, 1.1, glowColour(env.c1), 0.35); }
  },

  // a table of snacks: fruit, bottles and a tray of bars under a cloth in the club's colour
  l7_snack_table(k) {
    const { m, lv, env } = k;
    const W = k.w - 0.2, D = 0.62, top = 0.78;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(0.05, top, 0.05, k.trim(), sx * (W / 2 - 0.06), 0, sz * (D / 2 - 0.06));
    k.box(W, 0.04, D, lv >= 2 ? m.walnut() : m.oak(), 0, top, 0);
    k.box(W * 0.5, 0.008, D + 0.02, m.fabric(k.col ?? env.c1), 0, top + 0.04, 0);                              // the runner
    for (const s of [-1, 1]) k.box(W * 0.5, 0.2, 0.006, m.fabric(k.col ?? env.c1), 0, top - 0.16, s * (D / 2 + 0.012));
    k.lathe([[0, 0], [0.08, 0], [0.16, 0.06], [0.17, 0.07], [0, 0.07]], m.white(), -W / 2 + 0.3, top + 0.05, 0, 16);   // the bowl
    const fruit = [0xf2a33a, 0xe0483a, 0x8fc24a, 0xf2d33a, 0xe0483a];
    for (let i = 0; i < 5; i++) k.sph(0.045, m.std(fruit[i], 0.55, 0), -W / 2 + 0.3 + Math.cos(i * 1.3) * 0.07, top + 0.13 + (i === 4 ? 0.05 : 0), Math.sin(i * 1.3) * 0.07, 10, 8);
    for (let i = 0; i < (lv >= 2 ? 5 : 3); i++) {
      const x = W / 2 - 0.16 - i * 0.1;
      k.cyl(0.03, 0.035, 0.2, m.glass(i % 2 ? 0x9fe0ff : 0xc8f0d0, 0.6), x, top + 0.04, -0.12, 10);
      k.cyl(0.016, 0.03, 0.05, m.paint(i % 2 ? env.c1 : 0xf3f1ec), x, top + 0.24, -0.12, 8);
    }
    k.rbox(0.34, 0.02, 0.22, 0.008, m.steel(), W / 2 - 0.3, top + 0.04, 0.14);
    for (let i = 0; i < 4; i++) k.rbox(0.06, 0.025, 0.14, 0.008, m.std([0x6a3f22, 0xc98a3a][i % 2], 0.7, 0), W / 2 - 0.42 + i * 0.08, top + 0.06, 0.14);
    if (lv >= 3) { k.cyl(0.07, 0.09, 0.3, m.chrome(), 0, top + 0.05, 0.05, 14); k.cyl(0.08, 0.05, 0.06, m.gold(), 0, top + 0.35, 0.05, 14); k.box(W - 0.1, 0.014, 0.014, k.edge(), 0, 0.02, D / 2); }
  },

  // a bean bag in the club's colour
  l7_bean_bag(k) {
    const { m, lv, env } = k;
    const cloth = m.fabric(k.col ?? env.c1), s = [0.92, 1, 1.08][lv - 1];
    const b = k.sph(1, cloth, 0, 0.24 * s, 0.02, 18, 12); b.scale.set(0.4 * s, 0.26 * s, 0.4 * s);
    const t = k.sph(1, cloth, 0, 0.5 * s, -0.14 * s, 16, 10); t.scale.set(0.32 * s, 0.26 * s, 0.2 * s);
    const seat = k.sph(1, m.fabric(new THREE.Color(k.col ?? env.c1).multiplyScalar(0.8).getHex()), 0, 0.38 * s, 0.08 * s, 14, 8); seat.scale.set(0.26 * s, 0.07 * s, 0.24 * s);
    k.cyl(0.03, 0.03, 0.01, m.white(), 0, 0.74 * s, -0.16 * s, 8);
    if (lv >= 2) k.plane(0.16 * s, 0.19 * s, m.pic('crest', env.crest, 0.8, 0, true), 0, 0.5 * s, 0.065 * s).rotation.x = -0.5;
    if (lv >= 3) { k.tor(0.34 * s, 0.012, m.gold(), 0, 0.02, 0.02, true, 6, 28); k.rbox(0.3, 0.14, 0.3, 0.06, cloth, 0.42, 0, 0.3); }
  },

  // a laundry cart: a canvas bin on wheels with jerseys piled in it
  l7_laundry_cart(k) {
    const { m, lv, env } = k;
    const frame = k.trim(), bag = m.fabric(k.col ?? '#e9e3d6');
    const W = 0.66, D = 0.5, H = 0.62;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      k.box(0.03, H + 0.12, 0.03, frame, sx * W / 2, 0.08, sz * D / 2);
      k.cyl(0.045, 0.045, 0.03, m.rubber(), sx * W / 2, 0.02, sz * D / 2, 10).rotation.x = Math.PI / 2;
    }
    for (const sz of [-1, 1]) k.rod(0.014, W, frame, 0, H + 0.2, sz * D / 2, 'x', 8);
    for (const sx of [-1, 1]) k.rod(0.014, D, frame, sx * W / 2, H + 0.2, 0, 'z', 8);
    k.rbox(W - 0.04, H - 0.06, D - 0.04, 0.04, bag, 0, 0.14, 0);
    k.box(W - 0.2, 0.1, 0.006, m.paint(env.c1), 0, 0.4, D / 2 - 0.016);
    const heap = [env.c1, isPale(env.c2) ? '#f3f1ec' : env.c2, env.c1];
    for (let i = 0; i < 3; i++) { const h = k.sph(1, m.fabric(heap[i]), -0.14 + i * 0.14, H + 0.1 + (i === 1 ? 0.05 : 0), (i - 1) * 0.06, 10, 8); h.scale.set(0.17, 0.09, 0.16); }
    if (lv >= 2) { k.rod(0.012, W + 0.1, frame, 0, H + 0.42, -D / 2, 'x', 8); for (const sx of [-1, 1]) k.box(0.02, 0.24, 0.02, frame, sx * W / 2, H + 0.2, -D / 2); }
    if (lv >= 3) { const j = k.group(0, H + 0.44, -D / 2 + 0.02); j.add(hangingJersey(env.kit, { swing: true, hanger: m.walnut() })); j.scale.setScalar(0.8); }
  },

  // a bucket of pucks
  l7_puck_bucket(k) {
    const { m, lv, env } = k;
    const pail = k.body(lv >= 3 ? m.gold() : lv === 2 ? m.chrome() : m.std(0xdfe5ea, 0.5, 0.3));
    k.lathe([[0, 0], [0.17, 0], [0.22, 0.36], [0.23, 0.37], [0.22, 0.38], [0, 0.38]], pail, 0, 0, 0, 18);
    k.cyl(0.215, 0.215, 0.012, m.black(), 0, 0.345, 0, 16);
    const puck = m.rubber();
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, r = i < 6 ? 0.12 : 0.05;
      const p = k.cyl(0.038, 0.038, 0.026, puck, Math.cos(a) * r, 0.36 + (i % 3) * 0.022, Math.sin(a) * r, 12); p.rotation.set((i % 3) * 0.35, 0, (i % 2) * 0.4);
    }
    k.tor(0.2, 0.008, m.steel(), 0, 0.5, 0, false, 5, 18).scale.set(1, 0.7, 1);          // the handle
    k.box(0.16, 0.08, 0.004, m.paint(env.c1), 0, 0.18, 0.2);
    for (const [x, z] of [[0.34, 0.2], [0.3, -0.08]] as [number, number][]) k.cyl(0.038, 0.038, 0.026, puck, x, 0, z, 12);
    if (lv >= 2) { const c = k.cyl(0.05, 0.06, 0.3, m.std(0xf28a2a, 0.7, 0), -0.34, 0, 0.16, 10); c.scale.x = c.scale.z; k.box(0.14, 0.012, 0.14, m.std(0xf28a2a, 0.7, 0), -0.34, 0, 0.16); }
    if (lv >= 3) k.tor(0.24, 0.01, m.glow(0xfff0c8, 1.6), 0, 0.012, 0, true, 6, 24);
  },

  // a wall of sticks: a rail with the team's sticks hung blade down
  l7_stick_wall(k) {
    const { m, lv, env } = k;
    const W = k.w - 0.24, rail = k.body(lv >= 2 ? m.walnut() : m.oak());
    k.box(W, 0.12, 0.05, rail, 0, 1.92, 0.025); k.box(W, 0.08, 0.04, rail, 0, 0.62, 0.02);
    k.box(W + 0.04, 0.02, 0.07, k.trim(), 0, 2.04, 0.035);
    const n = Math.max(5, Math.round(W / 0.26));
    for (let i = 0; i < n; i++) {
      const x = -W / 2 + 0.14 + i * ((W - 0.28) / (n - 1));
      const s = k.group(x, 0.52, 0.07); s.add(stick(env.kit)); s.rotation.y = Math.PI / 2 + (i % 2 ? 0.1 : -0.1); s.scale.setScalar(0.94);
      for (const sx of [-1, 1]) k.box(0.012, 0.06, 0.06, k.trim(), x + sx * 0.03, 1.9, 0.07);
    }
    k.plane(0.26, 0.3, m.pic('crest', env.crest, 0.6, 0, true), 0, 2.3, 0.012);
    if (lv >= 2) for (let i = 0; i < n; i++) k.box(0.12, 0.035, 0.004, m.paint(i % 2 ? env.c1 : 0xf3f1ec), -W / 2 + 0.14 + i * ((W - 0.28) / (n - 1)), 1.985, 0.052);
    if (lv >= 3) { k.box(W, 0.014, 0.014, k.edge(), 0, 2.07, 0.06); k.light(0, 2.0, 0.6, glowColour(env.c1), 1.1, 3); k.pool(0, 0.7, 1.2, glowColour(env.c1), 0.4); }
  },

  // a game sweater in a frame under glass, a brass plate below it
  l7_jersey_frame(k) {
    const { m, lv, env } = k;
    const W = Math.min(1.5, k.w - 0.3), H = 1.3, y0 = 1.05;
    const fr = lv >= 3 ? m.gold() : lv === 2 ? m.walnut() : m.black();
    k.box(W, H, 0.03, m.std(0x1c2233, 0.9, 0), 0, y0, 0.015);                            // the backing
    k.box(W + 0.1, 0.06, 0.07, fr, 0, y0 - 0.05, 0.035); k.box(W + 0.1, 0.06, 0.07, fr, 0, y0 + H - 0.01, 0.035);
    for (const s of [-1, 1]) k.box(0.06, H + 0.1, 0.07, fr, s * (W / 2 + 0.02), y0 - 0.05, 0.035);
    const j = k.group(0, y0 + H - 0.12, 0.05); j.add(hangingJersey(env.kit, { back: true })); j.scale.set(1.25, 1.25, 0.5);
    k.box(W - 0.04, H - 0.04, 0.006, m.glass(0xeaf6ff, 0.12), 0, y0 + 0.02, 0.075);
    k.box(0.4, 0.07, 0.01, m.brass(), 0, y0 + 0.06, 0.082);
    if (lv >= 2) for (const s of [-1, 1]) { k.box(0.05, 0.04, 0.16, fr, s * W * 0.3, y0 + H + 0.08, 0.1); k.box(0.12, 0.02, 0.04, m.glow(0xfff0d6, 1.8), s * W * 0.3, y0 + H + 0.06, 0.17); }
    if (lv >= 2) k.pool(0, 0.5, 0.9, 0xfff0d6, 0.5);
    if (lv >= 3) { k.box(W + 0.12, 0.014, 0.014, k.edge(), 0, y0 - 0.08, 0.07); k.light(0, 2.2, 0.7, 0xfff0d6, 1.2, 2.6); }
  },

  // the clock to the face-off: a dark case with lit digits
  l7_match_clock(k) {
    const { m, lv, env } = k;
    const W = 0.82, H = 0.36, y0 = 2.0;
    k.rbox(W, H, 0.07, 0.02, m.black(), 0, y0, 0.035);
    k.box(W + 0.03, 0.02, 0.08, k.trim(), 0, y0 + H, 0.04);
    const lit = m.glow(lv >= 2 ? glowColour(env.c1) : 0xff5a4f, 2);
    const seg = (x: number, on: number[]) => {   // a seven-segment digit, 0.12 wide, 0.2 tall
      const y = y0 + 0.08, t = 0.02;
      const parts: [number, number, number, number][] = [[0, 0.2, 0.1, t], [0.05, 0.15, t, 0.1], [0.05, 0.05, t, 0.1], [0, 0, 0.1, t], [-0.05, 0.05, t, 0.1], [-0.05, 0.15, t, 0.1], [0, 0.1, 0.1, t]];
      on.forEach(i => { const [px, py, pw, ph] = parts[i]; k.box(pw, ph, 0.006, lit, x + px, y + py - ph / 2 + t / 2, 0.073); });
    };
    seg(-0.27, [0, 1, 2, 3, 4, 5]); seg(-0.11, [1, 2]); seg(0.11, [0, 1, 6, 4, 3]); seg(0.27, [0, 5, 6, 2, 3]);   // 01:25
    for (const dy of [0.06, 0.14]) k.box(0.02, 0.02, 0.006, lit, 0, y0 + 0.08 + dy, 0.073);
    if (lv >= 2) k.box(0.3, 0.04, 0.006, m.glow(0xfff0d6, 1.4), 0, y0 + 0.02, 0.073);
    if (lv >= 3) { k.box(W, 0.014, 0.014, k.edge(), 0, y0 - 0.02, 0.06); k.light(0, y0, 0.5, glowColour(env.c1), 0.9, 2.4); }
    k.pool(0, 0.5, 0.6, lv >= 2 ? glowColour(env.c1) : 0xff5a4f, 0.3);
  },

  // a first-aid cabinet: white, a red cross, a shelf of bandages when it is better
  l7_first_aid(k) {
    const { m, lv } = k;
    const W = 0.56, H = 0.62, y0 = 1.5;
    k.rbox(W, H, 0.16, 0.02, m.white(), 0, y0, 0.08);
    k.box(W + 0.02, 0.02, 0.17, k.trim(), 0, y0 + H, 0.085);
    const red = m.paint(0xd43a3a);
    k.box(0.26, 0.08, 0.006, red, 0, y0 + H / 2 - 0.04, 0.163); k.box(0.08, 0.26, 0.006, red, 0, y0 + H / 2 - 0.13, 0.163);
    k.box(0.02, 0.1, 0.02, k.trim(), W / 2 - 0.06, y0 + H / 2 - 0.05, 0.17);
    if (lv >= 2) { k.box(W, 0.02, 0.2, m.steel(), 0, y0 - 0.14, 0.1); for (let i = 0; i < 3; i++) k.cyl(0.04, 0.04, 0.08, m.white(), -0.16 + i * 0.16, y0 - 0.12, 0.1, 10); }
    if (lv >= 3) { k.box(W, 0.014, 0.014, m.glow(0x7fe6a0, 1.8), 0, y0 - 0.02, 0.165); k.rbox(0.2, 0.26, 0.1, 0.03, red, W / 2 + 0.16, y0 - 0.1, 0.06); k.box(0.1, 0.03, 0.006, m.white(), W / 2 + 0.16, y0 + 0.04, 0.112); }
  },

  // a ceiling fan with a lamp under it
  l7_ceiling_fan(k) {
    const { m, lv } = k;
    const metal = lv >= 3 ? m.gold() : lv === 2 ? m.chrome() : m.darkMetal();
    k.cyl(0.07, 0.07, 0.03, metal, 0, -0.03, 0, 14); k.cyl(0.02, 0.02, 0.36, metal, 0, -0.38, 0, 8);
    k.cyl(0.13, 0.11, 0.14, metal, 0, -0.52, 0, 16);
    const blade = lv >= 2 ? m.walnut() : m.oak(), n = lv >= 3 ? 5 : 4;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const b = k.group(0, -0.46, 0); b.rotation.y = a;
      const bl = k.box(0.72, 0.014, 0.15, blade, 0.5, 0, 0, b); bl.rotation.x = 0.16;
      k.box(0.16, 0.012, 0.05, metal, 0.14, 0.004, 0, b);
    }
    k.sph(0.1, m.std(0xfff5e0, 0.4, 0, { emissive: 0xfff0d6, ei: 1.8 }), 0, -0.6, 0, 14, 10);
    k.light(0, -0.8, 0, 0xfff0d6, 2.2, 5); k.pool(0, 0, 1.8, 0xfff0d6, 0.8);
  },

  // the club's flag under the ceiling: a pole on two chains, the cloth in the club's colours with the crest
  l7_club_flag(k) {
    const { m, lv, env } = k;
    const W = k.w - 0.4, H = [0.9, 1.05, 1.2][lv - 1];
    const metal = lv >= 3 ? m.gold() : m.steel();
    for (const s of [-1, 1]) k.cyl(0.008, 0.008, 0.22, metal, s * (W / 2 - 0.1), -0.22, 0, 6);
    k.rod(0.02, W + 0.14, metal, 0, -0.24, 0, 'x', 10);
    for (const s of [-1, 1]) k.sph(0.035, metal, s * (W / 2 + 0.08), -0.24, 0, 10, 8);
    const c1 = m.std(hex(env.c1), 0.85, 0, { side: THREE.DoubleSide }), c2 = m.std(isPale(env.c2) ? 0xf3f1ec : hex(env.c2), 0.85, 0, { side: THREE.DoubleSide });
    k.box(W, H, 0.012, c1, 0, -0.26 - H, 0);
    k.box(W, H * 0.14, 0.016, c2, 0, -0.26 - H * 0.3, 0); k.box(W, H * 0.05, 0.016, c2, 0, -0.26 - H * 0.42, 0);
    for (const sz of [-1, 1]) { const p = k.plane(H * 0.42, H * 0.5, m.pic('crest', env.crest, 0.8, 0, true), 0, -0.26 - H * 0.66, sz * 0.012); if (sz < 0) p.rotation.y = Math.PI; }
    if (lv >= 2) { const n = Math.round(W / 0.12); for (let i = 0; i < n; i++) k.box(0.02, 0.08, 0.014, m.gold(), -W / 2 + 0.06 + i * ((W - 0.12) / (n - 1)), -0.26 - H - 0.08, 0); }
    if (lv >= 3) { k.box(W, 0.02, 0.02, m.glow(glowColour(env.c1), 1.8), 0, -0.2, 0); k.light(0, -0.6, 0.5, glowColour(env.c1), 1.2, 4); k.pool(0, 0, 1.4, glowColour(env.c1), 0.5); }
  },
};

registerItemModel({ test: id => id in MODELS, draw: (k, id) => MODELS[id](k) });

/** The ids this file draws (the scene's own sizes come from the catalogue). */
export const ITEMS7 = Object.keys(MODELS);
