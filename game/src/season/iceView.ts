import * as T from 'three';
import { buildArena } from '../components/match3d/arena';
import { buildFigures } from '../components/match3d/figures';
import * as S from '../components/match3d/state';
import { iceFX } from '../components/match3d/iceFx';
import { shiftTrack } from './shift3d';
import { isLowEndDevice } from '../lib/devicePerf';
import type { FrameData, Lens } from './IceStage';

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (x: number) => Math.min(1, Math.max(0, x));
export function broadcast(host: HTMLDivElement, get: () => FrameData, ready: () => void, fail: () => void) {
  const canvas = document.createElement('canvas'),
    low = isLowEndDevice(),
    tier = low ? 0 : window.devicePixelRatio > 2 ? 1 : 2;
  const gl = canvas.getContext('webgl2', {
    antialias: !low,
    alpha: false,
    powerPreference: 'high-performance',
  });
  if (!gl) throw Error('WebGL2');
  const renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: !low, alpha: false });
  const { venue: v, s, away } = get();
  const home = { name: s.club, color1: v.color, color2: v.trim };
  const awayLook = { name: away, color1: '#db152e', color2: '#f1f6ff' };
  const scene = new T.Scene();
  const arena = buildArena(v.level, home, awayLook, tier, v.crowd / v.seats),
    d = arena.dims;
  const sizes = new Float32Array(2 * S.N).fill(1);
  const players = buildFigures(home, awayLook, sizes);
  const camera = new T.PerspectiveCamera(34, 1.55, 0.25, 260);
  const sun = new T.DirectionalLight(0xfffaf4, 1.62),
    sky = new T.HemisphereLight(0xffffff, 0x759dd9, 1.53);
  sun.position.set(1.4, 3, 1.7);
  const puck = new T.Mesh(
    new T.CylinderGeometry(0.167, 0.167, 0.094, 18),
    new T.MeshBasicMaterial({ color: 0x021024 }),
  );
  const ring = new T.Mesh(
    new T.RingGeometry(0.56, 0.64, 48),
    new T.MeshBasicMaterial({ color: 0x00cdeb, transparent: true, opacity: 0.82, depthWrite: false }),
  );
  ring.rotation.x = -Math.PI / 2;
  const arc = new T.BufferGeometry(),
    points = new Float32Array(21);
  arc.setAttribute('position', new T.BufferAttribute(points, 3));
  const tail = new T.Line(
    arc,
    new T.LineBasicMaterial({ color: 0x19406b, transparent: true, opacity: 0.5, depthWrite: false }),
  );
  tail.frustumCulled = false;
  scene.background = new T.Color(0x051327);
  scene.add(arena.group, players.group, puck, sun, sky, ring, tail);
  const fx = iceFX(scene, d, tier);
  let frame = 0,
    stopped = false,
    initial = true,
    mode: Lens = 'tv',
    prevKey = '',
    phase = 0,
    last = 0,
    lastDraw = -1,
    ratio = Math.min(window.devicePixelRatio || 1, low ? 1 : 1.85);
  let track: ReturnType<typeof shiftTrack> | undefined;
  let below = 0,
    announce = '',
    loaded = false;
  const P = new Float32Array(S.N * S.STRIDE),
    G = new Float64Array(S.GSIZE);
  const focus = new T.Vector3(),
    pos = new T.Vector3();
  const resize = () => {
    const w = Math.max(1, host.clientWidth),
      h = Math.max(1, host.clientHeight);
    camera.aspect = w / h;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    camera.updateProjectionMatrix();
  };
  const draw = (now: number, force = false) => {
    const data = get(),
      p = data.p,
      tick = p?.tick || 0;
    const key = [tick, data.pulled, p?.empty, p?.home, p?.to, p?.from, p?.goal].join('.');
    const dt = Math.min(0.36, (now - last) / 1000);
    const changed = key !== prevKey;
    if (changed || !track) {
      track = shiftTrack(d, data.s, p, data.pulled);
      for (let i = 0; i < S.N; i++) {
        players.setNumber(i, track.jersey[i]);
        sizes[2 * i] = 1 + (track.people[i].weight - 85) * 0.0038;
        sizes[2 * i + 1] = 1 + (track.people[i].height - 185) * 0.0035;
      }
      phase = p && initial && !data.replay?.current && data.paused ? 1 : 0;
      initial = false;
      prevKey = key;
    } else if (!data.paused && !data.replay && last && !document.hidden)
      phase = Math.min(1, phase + (dt * data.speed) / 3);
    if (data.replay) phase = data.replay.current.position;
    last = now;
    if (!changed && !force && mode === data.lens && phase === lastDraw) return;
    if (dt > 0.075 && !changed && phase !== lastDraw && ratio > 0.75 && !data.paused && ++below > 15) {
      ratio = Math.max(0.75, ratio * 0.75);
      below = 0;
      resize();
    }
    mode = data.lens;
    lastDraw = phase;
    const f = track.sample(phase, P, G),
      dir = track.dir;
    players.update(P, G);
    puck.position.set(G[0], G[1], G[2]);
    const actor = f < 81 && tick !== 66 ? track.helper : track.shooter;
    ring.visible = !!p && f < track.impact;
    ring.position.set(P[actor * S.STRIDE], 0.034, P[actor * S.STRIDE + 1]);
    ring.material.color.setHex(dir === 1 ? 0x009bc9 : 0xe0233c);
    tail.visible = (tick !== 66 && f > 52 && f < 106) || !!(p?.shot && f >= 123 && f <= 153);
    if (tail.visible) {
      for (let i = 0; i < 7; i++) {
        const j = Math.max(0, Math.floor(f) - i) * 3;
        points[i * 3] = track.puck[j];
        points[i * 3 + 1] = track.puck[j + 1];
        points[i * 3 + 2] = track.puck[j + 2];
      }
      arc.attributes.position.needsUpdate = true;
    }
    const scored = !!p?.goal && f >= track.impact;
    const goalTime = Math.max(0, (f - track.impact) / 60);
    arena.setLamp(-1, scored && dir === -1);
    arena.setLamp(1, scored && dir === 1);
    const tension = scored ? Math.sin(goalTime * 18) * Math.exp(-goalTime * 6) : 0;
    arena.setNet(1, dir === 1 ? tension : 0);
    arena.setNet(-1, dir === -1 ? tension : 0);
    const us = data.us - Number(!!p?.goal && p.home && !scored),
      them = data.them - Number(!!p?.goal && !p.home && !scored);
    const score = us + '-' + them + '-' + tick;
    if (announce !== score) {
      announce = score;
      arena.setScore(Math.max(0, us), Math.max(0, them), Math.max(1, Math.ceil(tick / 20)));
    }
    arena.crowd.uExcite.value = dir === 1 ? (scored ? 1 : 0.12 + 0.25 * phase) : 0.06;
    arena.crowd.uExciteAway.value = dir === -1 ? (scored ? 1 : 0.1 + 0.23 * phase) : 0.06;
    arena.crowd.uTime.value = 3 * tick + 3 * phase;
    const intro = p ? 0 : 1 - smooth(phase * 1.45);
    fx.update(P, 3 * tick + 3 * phase, intro, scored ? dir : 0);
    sky.intensity = 1.53 - intro * 0.87;
    sun.intensity = 1.62 - intro * 0.98;
    const sx = P[track.shooter * S.STRIDE],
      sz = P[track.shooter * S.STRIDE + 1];
    const attention = smooth((phase - 0.54) * 2.1);
    const x = p ? mix(G[0], sx, p.goal && scored ? 0.62 : 0.24) : 0,
      z = p ? mix(G[2], sz, 0.26) : 0;
    const tight = mode === 'glass',
      wide = mode === 'high';
    if (wide) {
      pos.set(x * 0.5, d.camY * 1.25, d.b * 1.48);
      focus.set(x * 0.79, 0.1, z * 0.7);
      camera.fov = 46;
    } else if (mode === 'goal') {
      pos.set(dir * (d.goalX + 1.25), 5.9, -dir * 8.1);
      focus.set(x * 0.8 + d.goalX * dir * 0.2, 0.92, z * 0.73);
      camera.fov = 47;
    } else if (!p) {
      pos.set(4 * intro, 6 + intro * d.camY * 0.7, 10 + intro * d.b * 0.94);
      focus.set(0, 0.83, 0);
      camera.fov = 37;
    } else {
      const reach = tight ? 9.2 : 14.8 - attention * 1.55;
      pos.set(
        x - dir * (tight ? 4.8 : 2.6) + Math.sin(phase * 2) * 1.7,
        tight ? 3.4 : 7.9 - attention * 1.3,
        z + reach,
      );
      focus.set(x + dir * 0.6, 0.75, z * 0.98);
      camera.fov = (tight ? 40 : 36) + Math.max(0, 1.6 - camera.aspect) * 14;
    }
    camera.position.copy(pos);
    camera.lookAt(focus);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    if (!loaded) {
      canvas.dataset.ice = 'ready';
      loaded = true;
      ready();
    }
  };
  const wake = () => {
    if (!stopped && !frame && !document.hidden) {
      last = 0;
      frame = requestAnimationFrame(loop);
    }
  };
  const loop = (now: number) => {
    frame = 0;
    if (stopped || document.hidden) return;
    try {
      draw(now);
    } catch {
      fail();
      return;
    }
    const data = get();
    if (!data.paused && !data.replay && phase < 1) frame = requestAnimationFrame(loop);
  };
  const resizeObserver = new ResizeObserver(() => {
    if (!stopped) {
      try {
        resize();
        draw(performance.now(), true);
      } catch {
        fail();
      }
    }
  });
  const lost = (e: Event) => {
    e.preventDefault();
    if (!stopped) fail();
  };
  canvas.addEventListener('webglcontextlost', lost);
  host.append(canvas);
  document.addEventListener('visibilitychange', wake);
  resizeObserver.observe(host);
  function stop() {
    stopped = true;
    cancelAnimationFrame(frame);
    resizeObserver.disconnect();
    document.removeEventListener('visibilitychange', wake);
    canvas.removeEventListener('webglcontextlost', lost);
    fx.dispose();
    arena.dispose();
    players.dispose();
    for (const e of [puck, ring, tail]) {
      e.geometry.dispose();
      e.material.dispose();
    }
    sky.dispose();
    sun.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  }
  try {
    resize();
    draw(performance.now(), true);
    wake();
  } catch (e) {
    stop();
    throw e;
  }
  return {
    stop,
    wake,
    seek: () => {
      if (!stopped && !frame) frame = requestAnimationFrame(loop);
    },
  };
}
