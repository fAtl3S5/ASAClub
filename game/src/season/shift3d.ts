import * as S from '../components/match3d/state';
import type { Dims } from '../components/match3d/arena';
import type { Play, State } from './league';
import { traits, rinkRoles } from './venue';
import { slot } from './iceMotion';

// One event = a televised cut of a shift. Build the positions at 60 Hz once.
// Both the live broadcast and the replay scrubber read the same immutable track.
const N = 180,
  dt = 1 / 60,
  stride = S.N * S.STRIDE,
  floor = 0.068;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (x: number, l: number, h: number) => Math.min(h, Math.max(l, x));
const ramp = (t: number, a: number, b: number) => {
  const f = clamp((t - a) / (b - a), 0, 1);
  return f * f * (3 - 2 * f);
};
const sign = (v: number) => (v < 0 ? -1 : 1);
const actor = (p: Play, k: 'from' | 'to') => (slot(p, k) === 6 ? 13 : (p.home ? 0 : 6) + slot(p, k));
type V = [number, number, number];
export function shiftTrack(d: Dims, s: State, p?: Play, pull = false) {
  const tick = p?.tick || 0,
    dir = p?.home === false ? -1 : 1,
    att = dir === 1 ? 0 : 6,
    other = 6 - att;
  const shooter = p ? actor(p, 'to') : 1,
    helper = p ? actor(p, 'from') : 0,
    keeper = other + 5;
  const zone = sign(Math.sin(tick * 7.3)),
    hit = p?.hit,
    netEmpty = !!(p?.empty || pull);
  const ids = rinkRoles[(p?.unit || 1) - 1] || rinkRoles[0];
  const sixth =
    s.crew.slice(6, 20).find((x) => x.role === 'F' && x.name.split(' ').pop() === p?.extraName) ||
    s.crew[s.match?.extra ?? 6];
  const roster = [...ids.map((i) => s.crew[i]), s.crew[5]];
  const people = Array.from({ length: S.N }, (_, i) =>
    traits((i === 13 ? sixth : roster[i]) || { id: 'visitor-' + i, name: '', role: 'F', power: 73 }),
  );
  const frames = new Float32Array((N + 1) * stride),
    puck = new Float32Array((N + 1) * 3);
  const box = p?.advantage === 1 ? 10 : p?.advantage === -1 ? 4 : -1;
  const penaltyShot = tick === 66;
  const absent = (i: number) =>
    penaltyShot
      ? i !== shooter && i !== keeper && i !== 12
      : i === 14 || (i === 13 && !netEmpty) || (i === 5 && netEmpty) || i === box;
  const victim = other + 3;
  const blue = d.blueX,
    goal = d.goalX;
  const shotX = clamp((Math.abs(p?.x ?? 65) / 100) * goal, goal - 13, goal - 3.2),
    shotZ = clamp(((p?.y || 0) / 44) * (d.b - 1.3), -d.b + 2, d.b - 2);
  const far = zone * (d.b - 1.12);
  const passStart = 52,
    receive = 105,
    shoot = 123,
    impact = 149;
  const style = (tick + shooter) % 3;
  const aimZ = (p?.goal ? 0.83 : 0.48) * (tick % 2 ? 1 : -1),
    aimY = p?.goal ? (style === 1 ? 0.27 : 1.14) : style === 0 ? 1.18 : 0.23;
  const boardPass = !!p && !p.hit && tick % 4 === 0 && p.lane == null;
  const freshShift = tick > 1 && tick % 4 === 2 && tick < 57 && p?.advantage === 0;
  const sub = att + ([0, 1, 2].find((i) => att + i !== shooter && att + i !== helper) ?? 1);
  const jersey = people.map((x, i) => (i === 12 ? 0 : x.number));
  for (const team of [0, 1]) {
    const used = new Set<number>();
    for (const id of [...S.SKATERS[team], team * 6 + 5]) {
      while (used.has(jersey[id])) jersey[id] = (jersey[id] % 99) + 1;
      used.add(jersey[id]);
    }
  }
  const start = (i: number, q: number): [number, number] => {
    const k = S.role(i),
      on = S.team(i) === 0 ? 1 : -1;
    if (absent(i)) return [on * (i === box ? d.boxDoor : 3.1 + k * 1.05), i === box ? d.boxZ : d.benchZ];
    if (i === 12) return !p ? [0, -1.42 - q * 3] : [dir * (blue + 3 * q), -far * 0.92];
    if (k === 5)
      return [
        -on * (goal - 1.24),
        i === keeper && p
          ? clamp(shotZ * 0.16, -0.8, 0.8) + ramp(q, 0.62, 0.84) * (p.goal ? -0.4 : aimZ * 0.65)
          : 0,
      ];
    if (!p) return [on * [-1, -1.24, -1, -6.4, -6.4, 0, 0, -2.7][k], [-4.5, 0, 4.5, -3.4, 3.4, 0, 0, -2][k]];
    if (penaltyShot && i === shooter)
      return [dir * lerp(0, goal - 3.1, ramp(q, 0, 0.83)), zone * 1.64 * Math.sin(q * 7.6)];
    if (freshShift && i === sub && q < 0.31) return [on * d.benchDoor, d.benchZ - 0.25 + 4 * q];
    const offense = on === dir,
      v = ramp(q, 0, 0.81);
    let x = offense ? [-2, -0.4, -2, -8, -8, 0, 0, -2][k] : [7, 9, 7, 12, 12, 0, 0, 8][k];
    let z = [-5.9, 0.6, 5.9, -3.6, 3.6, 0, 0, 2.3][k];
    let tx = offense
      ? [goal - 6, goal - 4.4, goal - 6, blue + 2, blue + 2, 0, 0, goal - 3.3][k]
      : [goal - 9, goal - 8, goal - 9, goal - 4.8, goal - 4.8, 0, 0, goal - 8][k];
    let tz = z * (offense ? 1 : 0.72);
    if (i === helper) {
      x = 2;
      z = shotZ > 0 ? -d.b * 0.51 : d.b * 0.51;
      tx = blue + 4;
      tz = z * 0.6;
    }
    if (i === shooter) {
      tx = shotX;
      tz = shotZ;
      x = tx - 13.8;
      z = clamp(shotZ + zone * 2.4, -d.b + 2, d.b - 2);
      if (p.goal) {
        tx += ramp(q, 0.79, 1) * 1.5;
        tz += ramp(q, 0.76, 1) * zone * 3;
      }
    }
    if (hit && (i === victim || i === shooter)) {
      x = i === victim ? 8 : 3;
      z = i === victim ? far * 0.88 : far * 0.4;
      tx = blue + 5;
      tz = far - (i === victim ? 0 : 0.84 * zone);
    }
    if (netEmpty && dir === -1 && i === 3 && p.shot && !p.goal) {
      tx = goal - 0.54;
      tz = aimZ;
    }
    // Force one winger to the boards when the line changes.
    if (freshShift && i === sub) {
      x = dir * on * d.benchDoor;
      z = d.benchZ + 1;
      return [dir * lerp(x, tx, ramp(q, 0.31, 1)), lerp(z, tz, ramp(q, 0.31, 1))];
    }
    const arc = Math.sin(Math.PI * v) * (i === shooter ? 1.2 : 1.75) * Math.sin(2 * i + tick);
    return [dir * lerp(x, tx, v), lerp(z, tz, v) + arc];
  };
  for (let f = 0; f <= N; f++) {
    const q = f / N,
      base = f * stride;
    for (let i = 0; i < S.N; i++) {
      const o = base + i * S.STRIDE,
        old = o - stride,
        role = S.role(i),
        g = role === 5,
        a = people[i];
      const [x, z] = start(i, q),
        [leadX, leadZ] = start(i, Math.min(1, q + 0.064));
      const vmax = g ? 5.3 : 6.4 + a.speed * 0.038;
      let xx = x,
        zz = z,
        vx = 0,
        vz = 0;
      if (f && p && !absent(i)) {
        const dx = leadX - frames[old + S.X],
          dz = leadZ - frames[old + S.Z];
        const k = Math.min(5.5, vmax / Math.max(0.01, Math.hypot(dx, dz)));
        const dvx = k * dx - frames[old + S.VX],
          dvz = k * dz - frames[old + S.VZ];
        const c = Math.min(1, (dt * (g ? 24 : 8 + a.skating * 0.08)) / Math.max(0.01, Math.hypot(dvx, dvz)));
        vx = frames[old + S.VX] + c * dvx;
        vz = frames[old + S.VZ] + c * dvz;
        xx = frames[old + S.X] + dt * vx;
        zz = frames[old + S.Z] + dt * vz;
        zz = clamp(zz, freshShift && i === sub && q < 0.42 ? d.benchZ - 0.5 : -d.b + 0.56, d.b - 0.56);
        const ex = Math.max(0, Math.abs(xx) - (d.a - d.r)),
          ez = Math.max(0, Math.abs(zz) - (d.b - d.r));
        if (ex && ez && Math.hypot(ex, ez) > d.r - 0.56)
          zz = sign(zz) * (d.b - d.r + Math.sqrt(Math.max(0, (d.r - 0.56) ** 2 - ex * ex)));
      }
      frames[o + S.X] = xx;
      frames[o + S.Z] = zz;
      frames[o + S.VX] = vx;
      frames[o + S.VZ] = vz;
      const v = Math.hypot(vx, vz),
        forward = S.team(i) === 1 ? -1 : 1;
      const yaw =
        i === 12
          ? 0
          : absent(i)
            ? i === box
              ? Math.PI
              : 0
            : Math.atan2(forward, clamp(-zz * 0.057 + vz * 0.048, -0.75, 0.75));
      frames[o + S.YAW] = yaw;
      frames[o + S.BACK] = vx * forward < -0.8 ? 1 : 0;
      frames[o + S.PITCH] = g ? 0.38 : p ? 0.26 + v * 0.034 : 0.52;
      frames[o + S.PHASE] = (f ? frames[old + S.PHASE] : i) + (v * 1.22 + 2.5) * dt;
      frames[o + S.AMP] = Math.min(0.91, v * 0.16);
      frames[o + S.ROLL] = clamp(vz * 0.048, -0.32, 0.32) * forward;
      function act(kind: number, begin: number, duration: number) {
        frames[o + S.ACT] = kind;
        frames[o + S.ACTT] = (f - begin) * dt;
        frames[o + S.ACTD] = duration * dt;
      }
      if (absent(i)) act(S.A_SIT, 0, 180);
      else if (!p && (i === 1 || i === 7)) act(S.A_FACEOFF, 0, 180);
      else if (!p && i === 12) act(S.A_REFDROP, 0, 180);
      else if (i === 12 && box !== -1) act(S.A_REFARM, 0, 180);
      else if (hit && f >= 107 && (i === shooter || i === victim))
        act(i === victim ? S.A_HITTAKE : S.A_HITGIVE, 107, 57);
      else if (netEmpty && dir === -1 && i === 3 && p?.shot && !p.goal && f > 124) act(S.A_BLOCK, 124, 55);
      else if (i === helper && f > 32 && f < 70) act(S.A_PASS, 32, 31);
      else if (p?.goal && f >= impact && i === shooter) act(S.A_CELEB, impact, 30);
      else if (i === shooter && p?.shot && f >= 103) act(style === 2 ? S.A_SLAP : S.A_SHOOT, 103, 33);
      else if (g && i === keeper && p?.shot && f >= 135) {
        act(p.goal || style === 1 ? S.A_BUTTERFLY : style === 0 ? S.A_GLOVE : S.A_BLOCKER, 135, 66);
        frames[o + S.AIMX] = dir * (goal - 1.8);
        frames[o + S.AIMY] = aimY;
        frames[o + S.AIMZ] = aimZ;
      }
    }
    // Impulse split by mass. No contact between a seated player and his replacement.
    for (let i = 0; i < S.N; i++)
      if (!absent(i)) {
        const a = base + i * S.STRIDE;
        for (let j = 0; j < i; j++)
          if (!absent(j)) {
            const b = base + j * S.STRIDE,
              dx = frames[a] - frames[b],
              dz = frames[a + 1] - frames[b + 1],
              dist = Math.hypot(dx, dz);
            if (dist > 1.15 || dist < 0.001) continue;
            const w = people[i].weight / (people[i].weight + people[j].weight);
            const impulse = (1.15 - dist) / dist;
            frames[a] += dx * impulse * (1 - w);
            frames[a + 1] += dz * impulse * (1 - w);
            frames[b] -= dx * impulse * w;
            frames[b + 1] -= dz * impulse * w;
          }
      }
  }
  function blade(f: number, id: number): V {
    const o = f * stride + id * S.STRIDE,
      y = frames[o + S.YAW],
      w = 0.55 * S.stickSide(id);
    return [
      frames[o] + Math.sin(y) * 1.09 + Math.cos(y) * w,
      floor,
      frames[o + 1] + Math.cos(y) * 1.09 - Math.sin(y) * w,
    ];
  }
  const A = blade(passStart, helper),
    B = blade(receive, shooter),
    C = blade(shoot, shooter);
  const wall = (d.b - 0.18) * zone;
  const wallFraction = Math.abs(wall - A[2]) / (Math.abs(wall - A[2]) + Math.abs(wall - B[2]));
  const endX = dir * (goal + (p?.goal ? 0.51 : netEmpty && dir === -1 ? -0.35 : -1.79));
  let px = endX,
    py = aimY,
    pz = aimZ,
    dx = (p?.goal ? -1.6 : -7) * dir,
    dy = 1.1,
    dz = zone * 4.1;
  const goalCatch = !p?.goal && (!netEmpty || dir === 1) && style === 0;
  for (let f = 0; f <= N; f++) {
    let v: V;
    if (!p) v = [0, Math.max(floor, 1.3 - 2.9 * (f / 180) ** 2), 0];
    else if (penaltyShot && f < shoot) v = blade(f, shooter);
    else if (f < passStart) v = blade(f, helper);
    else if (f <= receive) {
      const u = (f - passStart) / (receive - passStart);
      const z = boardPass
        ? u < wallFraction
          ? lerp(A[2], wall, u / wallFraction)
          : lerp(wall, B[2], (u - wallFraction) / (1 - wallFraction))
        : lerp(A[2], B[2], u);
      v = [lerp(A[0], B[0], u), floor + Math.sin(u * Math.PI) * 0.09, z];
    } else if (!p.shot || f < shoot) v = blade(f, shooter);
    else if (f <= impact) {
      const u = (f - shoot) / (impact - shoot),
        time = (impact - shoot) * dt;
      v = [lerp(C[0], endX, u), lerp(C[1], aimY, u) + 4.905 * time * time * u * (1 - u), lerp(C[2], aimZ, u)];
    } else {
      if (!goalCatch) {
        dy -= 9.81 * dt;
        py += dy * dt;
        px += dx * dt;
        pz += dz * dt;
        if (py < floor) {
          py = floor;
          dy = Math.abs(dy) * 0.31;
          dx *= 0.95;
          dz *= 0.95;
        }
        if (p.goal && Math.abs(pz) > d.goalW * 0.43) {
          pz = sign(pz) * d.goalW * 0.43;
          dz *= -0.25;
        }
        if (p.goal && Math.abs(px) < goal + 0.12) {
          px = dir * (goal + 0.12);
          dx = 0;
        }
      }
      v = [px, py, pz];
    }
    puck.set(v, f * 3);
  }
  return {
    frames,
    puck,
    people,
    jersey,
    shooter,
    helper,
    keeper,
    dir,
    boardPass,
    impact,
    shoot,
    sample(u: number, P: Float32Array, G: Float64Array) {
      const f = clamp(u, 0, 1) * N,
        i = Math.floor(f),
        j = Math.min(N, i + 1),
        mix = f - i;
      for (let k = 0; k < stride; k++)
        P[k] =
          k % S.STRIDE === S.ACT
            ? frames[i * stride + k]
            : lerp(frames[i * stride + k], frames[j * stride + k], mix);
      for (let k = 0; k < 3; k++) G[k] = lerp(puck[i * 3 + k], puck[j * 3 + k], mix);
      return f;
    },
  };
}
