// The match on the club's arena, in 3D: the simulator's events played by skaters on a rink inside the arena the club
// has built (contract C4 of round 6). The arena is in arena.ts, the skaters in figures.ts, what they do in director.ts;
// this file owns the renderer, the broadcast camera, the name tag, the sounds and the life cycle.
import { iceFX } from './iceFx';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { isLowEndDevice } from '../../lib/devicePerf';
import { sfx } from '../HockeySound';
import { buildArena, PS } from './arena';
import { buildFigures, teamColours } from './figures';
import { Director, STEP } from './director';
import { canvas2d, canvasTexture } from './geo';
import * as S from './state';
import type { MatchEvent, TeamLook } from './types';
import '../../hm6-stage.css';

export type { MatchEvent, TeamLook } from './types';

export type MatchStageProps = {
  home: TeamLook; away: TeamLook; arenaLevel: number; attendance?: number; events: MatchEvent[]; playing: boolean;
  speed?: 1 | 2 | 4; onEventShown?: (i: number) => void; onDone?: () => void; className?: string;
  /** which of the two is our club: the events say 'me' / 'opp', the arena has a home and an away side */
  mine?: 'home' | 'away';
  /** where the match stands when the stage starts (after «К перерыву» it starts from the next event): the score as
   *  [me, opp], like the events' own, and the period */
  from?: { score: [number, number]; period: number };
};

type ArenaSfx = { arena?: (name: string) => void };
const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
// Math.hypot allocates on every call in V8; this does not (the match runs it hundreds of times a frame)
const hyp = (a: number, b: number, c = 0) => Math.sqrt(a * a + b * b + c * c);
const toHex = (c: number[]) => '#' + c.map(v => Math.round(Math.pow(Math.max(0, Math.min(1, v)), 1 / 2.2) * 255).toString(16).padStart(2, '0')).join('');

export function MatchStage({ home, away, arenaLevel, attendance, events, playing, speed = 1, onEventShown, onDone, className, mine = 'home', from }: MatchStageProps) {
  const lens = useRef(0);
  const [angle, cameraLabel] = useState(0);
  const hostRef = useRef<HTMLDivElement>(null);
  const live = useRef({ events, playing, speed, onEventShown, onDone, mine, from });
  live.current = { events, playing, speed, onEventShown, onDone, mine, from };
  const api = useRef<{ wake(): void; refresh(): void; events(e: MatchEvent[]): void } | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    // a canvas of its own for every mount: the context is given up on unmount and cannot be had again
    const canvas = document.createElement('canvas'); canvas.className = 'hm6-stage__canvas';
    host.prepend(canvas);
    const lowEnd = isLowEndDevice(), dpr = window.devicePixelRatio || 1;
    const qs = import.meta.env.DEV ? new URLSearchParams(location.search) : null;
    const forced = qs ? Number(qs.get('tier') ?? NaN) : NaN;
    const tier = forced >= 0 && forced <= 2 ? forced : lowEnd ? 0 : ((navigator.hardwareConcurrency ?? 8) <= 6 || dpr >= 3) ? 1 : 2;
    const reduce = (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false) || !!qs?.has('still');
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: tier > 0, alpha: false, powerPreference: 'high-performance' }); }
    catch { host.dataset.webgl = 'fallback'; canvas.remove(); return; }
    host.dataset.tier = String(tier);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(Math.min(dpr, [1, 1.5, 2][tier]));
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070b14);
    scene.matrixAutoUpdate = false;
    const arena = buildArena(arenaLevel, home, away, tier, attendance);
    const d = arena.dims;
    const figures = buildFigures(home, away);
    scene.add(arena.group, figures.group);
    const fx = iceFX(scene, d, tier);
    const bright = d.L <= 3 ? 1 : d.L <= 7 ? 0.92 : 0.86;
    const hemi = new THREE.HemisphereLight(0xffffff, 0x8fa3c4, 1.5 * bright), sun = new THREE.DirectionalLight(0xffffff, 1.5 * bright);
    sun.position.set(0.25, 1, 0.75); scene.add(hemi, sun);
    // the puck
    const puckGeo = new THREE.CylinderGeometry(0.15 * PS, 0.15 * PS, 0.08 * PS, 12), puckMat = new THREE.MeshBasicMaterial({ color: 0x0c0d10 });
    const puck = new THREE.Mesh(puckGeo, puckMat); puck.matrixAutoUpdate = false; scene.add(puck);
    // a short streak behind a fast puck, so a pass or a shot reads on a phone screen
    const trailGeo = new THREE.PlaneGeometry(1, 0.11 * PS); trailGeo.rotateX(-Math.PI / 2); trailGeo.translate(-0.5, 0, 0);
    const trailMat = new THREE.MeshBasicMaterial({ color: 0x1b2230, transparent: true, opacity: 0, depthWrite: false });
    const trail = new THREE.Mesh(trailGeo, trailMat); trail.matrixAutoUpdate = false; trail.visible = false; trail.renderOrder = 2; scene.add(trail);
    const unitX = new THREE.Vector3(1, 0, 0), vDir = new THREE.Vector3();
    // the name over the man the event is about
    const tagC = canvas2d(256, 64), tagTex = canvasTexture(tagC.c, 2);
    const tagMat = new THREE.SpriteMaterial({ map: tagTex, depthTest: false, depthWrite: false, transparent: true });
    const tag = new THREE.Sprite(tagMat); tag.visible = false; tag.renderOrder = 10; tag.center.set(0.5, 0); scene.add(tag);
    const cols = teamColours(home, away);
    let tagName = '', tagTeamNow = -1;
    const drawTag = (name: string, team: number) => {
      if (name === tagName && team === tagTeamNow) return; tagName = name; tagTeamNow = team;
      const g = tagC.g; g.clearRect(0, 0, 256, 64);
      g.font = '600 34px Oswald, Arial Narrow, Arial, sans-serif';
      const w = Math.min(244, Math.ceil(g.measureText(name.toUpperCase()).width) + 44), x = (256 - w) / 2;
      g.fillStyle = 'rgba(8,13,24,0.88)'; g.beginPath(); g.roundRect(x, 8, w, 48, 10); g.fill();
      g.fillStyle = toHex(cols[team].c1); g.beginPath(); g.roundRect(x, 8, 12, 48, [10, 0, 0, 10]); g.fill();
      g.fillStyle = '#f4f7fc'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name.toUpperCase(), 128 + 6, 34, w - 30);
      tagTex.needsUpdate = true;
    };

    const play = (name: string) => { try { (sfx as unknown as ArenaSfx).arena?.(name); } catch { /* sound is optional */ } };
    const director = new Director(d, {
      shown: i => live.current.onEventShown?.(i),
      sfx: play,
      done: () => live.current.onDone?.(),
      number: (slot, n) => figures.setNumber(slot, n),
      score: (h, a, p) => arena.setScore(h, a, p),
    });
    director.allowReplay = !reduce;
    director.meAway = live.current.mine === 'away';
    { const f = live.current.from; if (f) { const [m, o] = f.score; director.setStart(director.meAway ? o : m, director.meAway ? m : o, f.period); } }
    director.setEvents(live.current.events);
    const { P, G } = director;

    // ---- the camera: a broadcast position on the near side that travels with the play ----
    const camera = new THREE.PerspectiveCamera(30, 1.6, 0.5, 400);
    const cur = { x: 0, y: d.camY * 1.45, z: d.camZ * 1.2 + 4, lx: 0, ly: 2.5, lz: -d.b * 0.25, fov: 40, fx: 0, fz: 0 };
    const want = { x: 0, y: 0, z: 0, lx: 0, ly: 0, lz: 0, fov: 30 };
    let aspect = 1.6, baseFov = 28, lastCam = -1;
    const look = new THREE.Vector3();
    const aim = (dt: number, snap: boolean) => {
      let mode = G[S.CAM];
      if (reduce && mode !== S.C_WIDE) mode = S.C_FOLLOW;
      const kf = snap ? 1 : 1 - Math.exp(-dt * 3.4);
      cur.fx += (G[S.FOCUSX] - cur.fx) * kf; cur.fz += (G[S.FOCUSZ] - cur.fz) * kf;
      const halfW = Math.tan((baseFov * Math.PI) / 360) * aspect * hyp(d.camY, d.camZ - d.b * 0.1), xmax = Math.max(0, d.a + 1.5 - halfW * 0.8);
      const cx = Math.max(-xmax, Math.min(xmax, cur.fx));
      if (mode === S.C_REPLAY) {
        const e = Math.sign(G[S.SX]) || 1;
        want.x = e * (d.goalX + 0.5); want.y = 6.2; want.z = 11; want.lx = e * (d.goalX - 4.2); want.ly = 0.6; want.lz = -0.8; want.fov = 46;
      } else if (mode === S.C_WIDE) {
        want.x = 0; want.y = d.camY * 1.45; want.z = d.camZ * 1.2 + 4; want.lx = 0; want.ly = 2.5; want.lz = -d.b * 0.25; want.fov = Math.min(60, baseFov * 1.5);
      } else if (mode === S.C_CLOSE) {
        // closer and lower on a shot, a check or a face-off, still from the broadcast side
        want.x = clamp(cur.fx * 0.85, -d.a, d.a); want.y = d.camY * 0.78; want.z = d.camZ * 0.84; want.lx = cur.fx; want.ly = 0.7; want.lz = cur.fz * 0.6 + d.RW * 0.04; want.fov = baseFov * 0.72;
      } else if (mode === S.C_GOAL) {
        want.x = cx + (cur.fx - cx) * 0.5; want.y = d.camY; want.z = d.camZ; want.lx = cur.fx; want.ly = 1.2; want.lz = cur.fz + 1; want.fov = baseFov * 0.66;
      } else {
        want.x = cx; want.y = d.camY; want.z = d.camZ; want.lx = cx + (cur.fx - cx) * 0.35; want.ly = 0.6; want.lz = d.RW * 0.07 + cur.fz * (cur.fz > 0 ? 0.5 : 0.36); want.fov = baseFov;
      }
      if (lens.current === 1) {
        Object.assign(want, { x:cur.fx - 3, y:4.2, z:cur.fz + 10.6, lx:cur.fx, ly:.75, lz:cur.fz, fov:43 });
      } else if (lens.current === 2) {
        Object.assign(want, { x:cx*.5, y:d.camY*1.32, z:d.b*1.5, lx:cur.fx*.72, ly:.3, lz:cur.fz*.6, fov:49 });
      } else if (lens.current === 3) {
        const dir = G[S.FOCUSX] < 0 ? -1 : 1;
        Object.assign(want, { x:dir*(d.goalX+1.3), y:6, z:-dir*8.1, lx:cur.fx*.85 + dir*d.goalX*.15, ly:.7, lz:cur.fz*.7, fov:48 });
      }
      const cut = snap || (mode === S.C_REPLAY) !== (lastCam === S.C_REPLAY);
      lastCam = mode;
      const k = cut ? 1 : 1 - Math.exp(-dt * 2.6);
      cur.x += (want.x - cur.x) * k; cur.y += (want.y - cur.y) * k; cur.z += (want.z - cur.z) * k;
      cur.lx += (want.lx - cur.lx) * k; cur.ly += (want.ly - cur.ly) * k; cur.lz += (want.lz - cur.lz) * k; cur.fov += (want.fov - cur.fov) * k;
      camera.position.set(cur.x, cur.y, cur.z); look.set(cur.lx, cur.ly, cur.lz); camera.lookAt(look);
      if (Math.abs(camera.fov - cur.fov) > 0.01) { camera.fov = cur.fov; camera.updateProjectionMatrix(); }
      camera.updateMatrixWorld();
    };

    const resize = () => {
      const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
      renderer.setSize(w, h, false);
      aspect = w / h; camera.aspect = aspect;
      baseFov = Math.max(18, Math.min(48, (2 * Math.atan(Math.tan((21 * Math.PI) / 180) / aspect) * 180) / Math.PI));
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(() => { resize(); if (!raf) draw(0, true); });
    ro.observe(host);

    // ---- one frame ----
    let lamp0 = false, lamp1 = false, replayShown = false;
    const draw = (dt: number, snap: boolean) => {
      figures.update(P, G);
      if (!reduce) fx.update(P,G[S.TIME],Math.max(0, 1-G[S.TIME]/3),G[S.LAMP0]>0?-1:G[S.LAMP1]>0?1:0);
      puck.position.set(G[S.PUX], G[S.PUY], G[S.PUZ]); puck.updateMatrix(); puck.updateMatrixWorld();
      const pm = G[S.PMODE], pv = pm === S.P_CARRIED || pm === S.P_HELD ? 0 : hyp(G[S.PVX], G[S.PVY], G[S.PVZ]);
      if (pv > 11) {
        const len = Math.min(2.4, pv * 0.06);
        vDir.set(G[S.PVX], G[S.PVY], G[S.PVZ]).multiplyScalar(1 / pv);
        trail.position.copy(puck.position); trail.quaternion.setFromUnitVectors(unitX, vDir); trail.scale.set(len, 1, 1);
        trail.updateMatrix(); trail.updateMatrixWorld(); trailMat.opacity = Math.min(1, (pv - 11) / 14) * 0.42; trail.visible = true;
      } else if (trail.visible) trail.visible = false;
      const l0 = G[S.LAMP0] > 0 && (G[S.LAMP0] * 4) % 1 < 0.7, l1 = G[S.LAMP1] > 0 && (G[S.LAMP1] * 4) % 1 < 0.7;
      if (l0 !== lamp0) { lamp0 = l0; arena.setLamp(-1, l0); }
      if (l1 !== lamp1) { lamp1 = l1; arena.setLamp(1, l1); }
      arena.setNet(-1, G[S.NET0]); arena.setNet(1, G[S.NET1]);
      arena.crowd.uExcite.value = Math.min(1, G[S.EXC0]); arena.crowd.uExciteAway.value = Math.min(1, G[S.EXC1]);
      if (!reduce) arena.crowd.uTime.value += dt;
      aim(dt, snap || reduce);
      const t = G[S.TAG];
      if (t >= 0 && director.tagName) {
        drawTag(director.tagName, director.tagTeam);
        const hx = figures.head[t * 3], hy = figures.head[t * 3 + 1], hz = figures.head[t * 3 + 2];
        const dist = hyp(camera.position.x - hx, camera.position.y - hy, camera.position.z - hz), w = dist * Math.tan((camera.fov * Math.PI) / 360) * 0.74;
        tag.position.set(hx, hy + 0.02, hz); tag.scale.set(w, w / 4, 1); tag.visible = true; tag.updateMatrix(); tag.updateMatrixWorld();
      } else if (tag.visible) tag.visible = false;
      if (director.replaying !== replayShown) { replayShown = director.replaying; host.classList.toggle('is-replay', replayShown); }
      renderer.render(scene, camera);
    };

    let raf = 0, last = 0, acc = 0, hold = 0, held = false, firstFrame = true;
    /** Reduced motion: no skating — jump to the moment each event shows and hold that still. */
    const still = () => {
      director.step(STEP);
      const ev = G[S.EV]; let i = 0;
      while (i++ < 6000 && !G[S.DONE] && G[S.EV] === ev && G[S.BUSY] && !G[S.SHOWN]) director.step(STEP);
      for (let k = 0; k < 14 && G[S.EV] === ev && G[S.BUSY]; k++) director.step(STEP);
      draw(0, true);
      // the rest of the event runs out of sight, so the next still starts at the next event
      while (i++ < 12000 && !G[S.DONE] && G[S.EV] === ev && G[S.BUSY]) director.step(STEP);
    };
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.1, last ? (now - last) / 1000 : 0); last = now;
      if (held) return;
      const sp = live.current.speed || 1;
      if (reduce) {
        hold -= dt;
        if (hold <= 0 && !G[S.DONE] && (G[S.BUSY] || G[S.EV] < director.events.length)) { still(); hold = 1.7 / sp; }
        else if (firstFrame) draw(0, true);
        firstFrame = false;
        return;
      }
      acc += dt * sp * director.timeScale;
      let n = 0;
      while (acc >= STEP && n < 32) { director.step(STEP); acc -= STEP; n++; }
      if (acc > STEP * 4) acc = 0;
      draw(dt, firstFrame); firstFrame = false;
    };
    const running = () => live.current.playing && !document.hidden;
    const wake = () => {
      if (running()) { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }
      else if (raf) { cancelAnimationFrame(raf); raf = 0; }
    };
    document.addEventListener('visibilitychange', wake);
    api.current = { wake, refresh: () => draw(0, true), events: e => { director.setEvents(e); } };
    resize(); director.step(STEP); draw(0, true); wake();

    if (import.meta.env.DEV) {
      (window as unknown as Record<string, unknown>).__match = {
        director, renderer, camera, scene, arena, tier, reduce,
        info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures,
          programs: renderer.info.programs?.length ?? 0, fans: arena.fans, figureTriangles: figures.triangles }),
        hold: (on: boolean) => { held = on; },
        /** Run `n` frames (a step and a draw each) with nothing returned: for timing and allocation checks. */
        bench: (n: number) => { held = true; for (let i = 0; i < n; i++) { director.step(STEP); draw(STEP, false); } },
        /** Advance the match by `sec` seconds of its own time and draw one frame. */
        step: (sec: number, camDt = 0.25) => { held = true; const n = Math.round(sec / STEP); for (let i = 0; i < n; i++) director.step(STEP); draw(camDt, false); return { ev: G[S.EV], ph: G[S.PH], pt: G[S.PT], cam: G[S.CAM], replay: director.replaying }; },
        /** Run on (without drawing) until event `i` is the one being played and its phase is at least `ph`. */
        seek: (i: number, ph = -9, max = 120000) => { held = true; let n = 0; while (n++ < max && !G[S.DONE] && !(G[S.EV] === i && G[S.BUSY] && G[S.PH] >= ph) && G[S.EV] <= i) director.step(STEP); draw(1, true); return { ev: G[S.EV], ph: G[S.PH], steps: n, time: G[S.TIME] }; },
        state: () => ({ ev: G[S.EV], ph: G[S.PH], pt: G[S.PT], busy: G[S.BUSY], cam: G[S.CAM], time: G[S.TIME], score: [G[S.SCORE0], G[S.SCORE1]], period: G[S.PERIOD], done: G[S.DONE], replay: director.replaying, tag: director.tagName,
          puck: [G[S.PUX], G[S.PUY], G[S.PUZ]], players: Array.from({ length: S.N }, (_, i) => ({ x: P[i * S.STRIDE + S.X], z: P[i * S.STRIDE + S.Z], off: P[i * S.STRIDE + S.OFF], act: P[i * S.STRIDE + S.ACT] })) }),
        draw: () => draw(0, true),
        /** Draw the current moment from any point (QA close-ups). */
        view: (px: number, py: number, pz: number, lx: number, ly: number, lz: number, fov = 30) => {
          figures.update(P, G); camera.position.set(px, py, pz); camera.fov = fov; camera.updateProjectionMatrix(); camera.lookAt(lx, ly, lz); camera.updateMatrixWorld(); renderer.render(scene, camera);
        },
      };
    }

    return () => {
      if (raf) cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', wake);
      ro.disconnect();
      api.current = null;
      scene.remove(arena.group, figures.group, puck, trail, tag, hemi, sun);
      fx.dispose(); arena.dispose(); figures.dispose();
      puckGeo.dispose(); puckMat.dispose(); trailGeo.dispose(); trailMat.dispose(); tagTex.dispose(); tagMat.dispose(); hemi.dispose(); sun.dispose();
      renderer.renderLists.dispose();
      if (import.meta.env.DEV) {
        const w = window as unknown as { __matchLeak?: { geometries: number; textures: number }[]; __match?: unknown };
        (w.__matchLeak ||= []).push({ geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures });
        delete w.__match;
      }
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      host.classList.remove('is-replay');
    };
    // a new arena, new colours or new names rebuild the stage; everything else is read live
  }, [arenaLevel, attendance, home.name, home.color1, home.color2, away.name, away.color1, away.color2, mine]);

  useEffect(() => { api.current?.events(events); }, [events]);
  useEffect(() => { api.current?.wake(); }, [playing]);

  return (<>
    <div ref={hostRef} className={`hm6-stage${className ? ' ' + className : ''}`} role="img" aria-label={`Матч на арене: ${home.name} — ${away.name}`}>
      <span className="hm6-stage__replay" aria-hidden="true">Повтор</span>
    </div>
    <button type="button" className="asa-ice-camera" onClick={() => {
      lens.current = (lens.current+1)%4;
      cameraLabel(lens.current);
      api.current?.refresh();
    }}>Камера · {['Эфир','У борта','Сверху','Ворота'][angle]}</button>
    </>
  );
}

export default MatchStage;
