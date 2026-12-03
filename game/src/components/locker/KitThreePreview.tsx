import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Expand, RotateCcw, ZoomIn } from 'lucide-react';
import { isLowEndDevice, isLowPower, onLowPowerChange } from '../../lib/devicePerf';
import { loadHockeyAvatar } from './kitAvatar';
import { PIECE_LABEL, type KitContext, type KitDesign, type KitPiece } from './kitTemplates';
import './kit-preview.css';

const IllustratedPreview = lazy(() => import('./KitIllustratedPreview'));
export type KitPreviewProps = { kit: KitDesign; ctx: KitContext; showBack?: boolean; piece?: KitPiece; active?: boolean };
type Avatar = Awaited<ReturnType<typeof loadHockeyAvatar>>;
type Runtime = { update(): void; view(back: boolean): void; focus(): void; motion(): void; reset(): void };

/** Actual geometry: the camera orbits the player, including the sides and rear. */
export default function KitThreePreview({ kit, ctx, showBack = false, piece = 'jersey', active = true }: KitPreviewProps) {
  const host = useRef<HTMLDivElement>(null), mount = useRef<HTMLDivElement>(null);
  const runtime = useRef<Runtime | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [retry, setRetry] = useState(0), [zoom, setZoom] = useState(false), [fallback, setFallback] = useState(false);
  const latest = useRef({ kit, ctx, showBack, piece, zoom, active });
  latest.current = { kit, ctx, showBack, piece, zoom, active };

  useEffect(() => {
    if (fallback || !mount.current || !host.current) return;
    const stage = mount.current, container = host.current, lowEnd = isLowEndDevice();
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let disposed = false, avatar: Avatar | null = null, frame = 0, timer = 0, shown = true, lost = false;
    let renderer: THREE.WebGLRenderer;
    setStatus('loading');
    try { renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' }); }
    catch { setStatus('error'); return; }
    // A sharp silhouette matters more than a high frame rate on a small phone.
    // Keep the framebuffer bounded, including on devices reporting a 3×/4× DPR.
    renderer.setPixelRatio(Math.min(Math.max(window.devicePixelRatio || 1, lowEnd ? 1 : 1.5), lowEnd ? 1.25 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.setClearColor(0x0b1428, 0);
    const canvas = renderer.domElement;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'Объёмный хоккеист в вашей форме. Перетащите для вращения.');
    stage.appendChild(canvas);
    const scene = new THREE.Scene();
    // Static studio reflections give the helmet, visor and skate hardware their
    // own material response. The environment is baked once, never per frame.
    const environmentRoom = new RoomEnvironment();
    const environmentBaker = new THREE.PMREMGenerator(renderer);
    const environment = environmentBaker.fromScene(environmentRoom, .06, .1, 30);
    scene.environment = environment.texture;
    scene.environmentIntensity = .65;
    environmentRoom.dispose(); environmentBaker.dispose();
    const camera = new THREE.PerspectiveCamera(36, 1, .05, 30);
    camera.position.set(0, 1.05, 3.6);
    const controls = new OrbitControls(camera, canvas);
    controls.target.set(0, .98, 0);
    controls.enablePan = false; controls.enableDamping = false;
    controls.rotateSpeed = .68; controls.zoomSpeed = .65;
    controls.minDistance = .5; controls.maxDistance = 6;
    controls.minPolarAngle = Math.PI * .25; controls.maxPolarAngle = Math.PI * .59;
    scene.add(new THREE.HemisphereLight(0xe7f3ff, 0x1e2940, 1.15));
    const key = new THREE.DirectionalLight(0xfff3e5, 2.7); key.position.set(-2.5, 4, 4); scene.add(key);
    const fill = new THREE.DirectionalLight(0xc5deff, 1.05); fill.position.set(3, 2, 1); scene.add(fill);
    const rim = new THREE.DirectionalLight(0x91bdff, 2.2); rim.position.set(0, 3, -3); scene.add(rim);
    const pedestalMaterial = new THREE.MeshStandardMaterial({ color: 0x101e33, roughness: .62, metalness: .25 });
    const pedestalGeometry = new THREE.CylinderGeometry(.62, .68, .045, lowEnd ? 40 : 64);
    const pedestal = new THREE.Mesh(pedestalGeometry, pedestalMaterial);
    pedestal.position.y = -.025; scene.add(pedestal);
    let time = 0, last = 0, count = 0;
    const visible = () => !disposed && shown && latest.current.active && !document.hidden && !lost;
    const stop = () => { cancelAnimationFrame(frame); clearTimeout(timer); frame = 0; timer = 0; last = 0; };
    const draw = (now: number) => {
      frame = 0;
      if (!visible()) return;
      if (avatar) {
        if (last) time += Math.min(.09, (now - last) / 1000);
        avatar.animate(time, preference.matches ? .16 : 1);
      }
      last = now;
      controls.update(); renderer.render(scene, camera);
      container.dataset.renderCount = String(++count);
      container.dataset.azimuth = controls.getAzimuthalAngle().toFixed(3);
      container.dataset.animationTime = time.toFixed(3);
      container.dataset.motion = preference.matches ? 'gentle' : 'on';
      if (avatar) timer = window.setTimeout(invalidate, preference.matches ? 80 : lowEnd || isLowPower() ? 50 : 24);
    };
    function invalidate() {
      clearTimeout(timer); timer = 0;
      if (visible() && !frame) frame = requestAnimationFrame(draw);
    }
    const fit = (back?: boolean) => {
      if (!avatar) return;
      const { piece: selected, zoom: detail } = latest.current;
      const target = detail ? avatar.focus[selected].center : new THREE.Vector3(0, .98, 0);
      const vertical = THREE.MathUtils.degToRad(camera.fov * .5);
      const halfAngle = Math.min(vertical, Math.atan(Math.tan(vertical) * camera.aspect));
      // Fit the tall player and the pedestal independently; a bounding sphere
      // wastes much of a narrow phone's preview on empty space beside the body.
      const distance = detail
        ? Math.max(.55, avatar.focus[selected].radius / Math.sin(halfAngle) * 1.09)
        : Math.max(1.02 / Math.tan(vertical), .7 / (Math.tan(vertical) * camera.aspect)) * 1.08;
      const angle = back === undefined ? controls.getAzimuthalAngle() : back ? Math.PI : 0;
      controls.target.copy(target);
      camera.position.set(target.x + Math.sin(angle) * distance, target.y + distance * .035, target.z + Math.cos(angle) * distance);
      controls.update(); invalidate();
    };
    const resize = () => {
      const { width, height } = stage.getBoundingClientRect();
      if (!width || !height) return;
      renderer.setSize(width, height, false); camera.aspect = width / height; camera.updateProjectionMatrix();
      if (avatar) fit(); else invalidate();
    };
    const io = new IntersectionObserver(([entry]) => { shown = entry.isIntersecting; if (shown) invalidate(); else stop(); });
    io.observe(container);
    const ro = new ResizeObserver(resize); ro.observe(stage);
    const visibility = () => { if (document.hidden) stop(); else invalidate(); };
    const preferenceChanged = () => { stop(); invalidate(); };
    const removePower = onLowPowerChange(() => { stop(); invalidate(); });
    document.addEventListener('visibilitychange', visibility);
    preference.addEventListener('change', preferenceChanged);
    controls.addEventListener('change', invalidate);
    const contextLost = (event: Event) => { event.preventDefault(); lost = true; stop(); setStatus('error'); };
    const contextRestored = () => { if (!disposed) setRetry(n => n + 1); };
    canvas.addEventListener('webglcontextlost', contextLost);
    canvas.addEventListener('webglcontextrestored', contextRestored);
    runtime.current = {
      update: () => { avatar?.updateKit(latest.current.kit, latest.current.ctx); invalidate(); },
      view: back => fit(back), focus: () => fit(), motion: () => { stop(); invalidate(); }, reset: () => fit(false),
    };
    resize();
    void loadHockeyAvatar(latest.current.kit, latest.current.ctx).then(loaded => {
      // A download can finish while the GPU context is unavailable. Keep the
      // recoverable error visible until retry or webglcontextrestored rebuilds it.
      if (disposed || lost) { loaded.dispose(); return; }
      avatar = loaded; avatar.updateKit(latest.current.kit, latest.current.ctx);
      scene.add(avatar.group); avatar.animate(0);
      container.dataset.model = 'hockey-player'; setStatus('ready'); fit(latest.current.showBack);
    }).catch(() => { if (!disposed) { stop(); setStatus('error'); } });
    return () => {
      disposed = true; stop(); runtime.current = null;
      io.disconnect(); ro.disconnect(); removePower();
      document.removeEventListener('visibilitychange', visibility); preference.removeEventListener('change', preferenceChanged);
      canvas.removeEventListener('webglcontextlost', contextLost); canvas.removeEventListener('webglcontextrestored', contextRestored);
      controls.removeEventListener('change', invalidate); controls.dispose();
      avatar?.dispose(); pedestalGeometry.dispose(); pedestalMaterial.dispose(); environment.dispose();
      renderer.dispose(); renderer.forceContextLoss(); canvas.remove();
    };
  }, [retry, fallback]);
  useEffect(() => { runtime.current?.update(); }, [kit, ctx]);
  useEffect(() => { runtime.current?.view(showBack); }, [showBack]);
  useEffect(() => { runtime.current?.focus(); }, [piece, zoom]);
  useEffect(() => { runtime.current?.motion(); }, [active]);

  if (fallback) return <Suspense fallback={<div className="lk-loading">Загружаем рисунок…</div>}>
    <IllustratedPreview kit={kit} ctx={ctx} showBack={showBack} piece={piece} />
  </Suspense>;
  return <div ref={host} className="lk-kit-preview lki-preview lki-three" data-renderer="3d" data-status={status}
    data-view={showBack ? 'back' : 'front'} data-detail={zoom} data-motion="on" data-active={active} aria-busy={status === 'loading'}>
    <div ref={mount} className="lki-three-stage" hidden={status !== 'ready'} />
    {status === 'loading' && <div className="lki-state" role="status">Готовим 3D-примерку…</div>}
    {status === 'error' && <div className="lki-state" role="alert"><span>Не удалось открыть 3D-примерку</span>
      <button type="button" onClick={() => setRetry(n => n + 1)}>Повторить загрузку</button>
      <button type="button" className="lki-fallback" onClick={() => setFallback(true)}>Показать рисунок формы</button>
    </div>}
    {status === 'ready' && <>
      <div className="lki-tools" role="group" aria-label="Управление 3D-примеркой">
        <button type="button" aria-label={zoom ? 'Показать весь комплект' : 'Рассмотреть выбранный элемент'} aria-pressed={zoom} onClick={() => setZoom(v => !v)}>
          {zoom ? <Expand size={20} /> : <ZoomIn size={20} />}
        </button>
        <button type="button" aria-label="Вернуть ракурс спереди" onClick={() => runtime.current?.reset()}><RotateCcw size={18} /></button>
      </div>
      <div className="lki-stage-label"><b>{zoom ? PIECE_LABEL[piece] : 'Ваша форма · 360°'}</b><span>Вращайте и приближайте</span></div>
    </>}
  </div>;
}
