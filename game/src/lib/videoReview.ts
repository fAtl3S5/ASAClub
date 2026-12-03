// Video reviews: a shot or a barbell lift from a video file, analysed on the device.
// The pose detector reads the frames one by one (seeking, so the phone never falls behind),
// then the numbers come from the trajectories: bar speed per rep and joint angles for the barbell,
// wrist speed, rotation and knee bend at release for the shot.
import { ensureDetector } from './poseDetector';

export type Pt = { x: number; y: number; score: number };
export type Frame = { t: number; kp: Record<string, Pt> };
export type Poses = { frames: Frame[]; width: number; height: number; duration: number; fps: number };
export type ReviewKind = 'shot' | 'barbell';

const KP_NAMES = ['nose', 'left_eye', 'right_eye', 'left_shoulder', 'right_shoulder', 'left_elbow', 'right_elbow', 'left_wrist', 'right_wrist',
  'left_hip', 'right_hip', 'left_knee', 'right_knee', 'left_ankle', 'right_ankle'];

/** Reads the poses of a video file at a fixed rate. Progress is 0..1. */
export async function extractPoses(file: File, opts: { fps?: number; maxSec?: number; onProgress?: (p: number) => void; signal?: { stop: boolean } } = {}): Promise<Poses & { url: string }> {
  const fps = opts.fps ?? 12, maxSec = opts.maxSec ?? 40;
  const detector = await ensureDetector();
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true; video.playsInline = true; video.preload = 'auto'; video.src = url;
  await new Promise<void>((res, rej) => { video.onloadedmetadata = () => res(); video.onerror = () => rej(new Error('Не удалось открыть видео')); });
  const duration = Math.min(video.duration || 0, maxSec);
  if (!(duration > 0.3)) throw new Error('Видео слишком короткое');
  const width = video.videoWidth, height = video.videoHeight;
  const frames: Frame[] = [];
  const seek = (t: number) => new Promise<void>(res => { video.onseeked = () => res(); video.currentTime = t; });
  const n = Math.floor(duration * fps);
  for (let i = 0; i <= n; i++) {
    if (opts.signal?.stop) break;
    const t = Math.min(duration - 0.01, i / fps);
    await seek(t);
    let kp: Record<string, Pt> = {};
    try {
      const poses = await detector.estimatePoses(video, { flipHorizontal: false });
      const p = poses?.[0];
      if (p?.keypoints) for (const k of p.keypoints) if (KP_NAMES.includes(k.name)) kp[k.name] = { x: k.x, y: k.y, score: k.score ?? 0 };
    } catch { kp = {}; }
    frames.push({ t, kp });
    opts.onProgress?.((i + 1) / (n + 1));
  }
  return { frames, width, height, duration, fps, url };
}

const ok = (p?: Pt, min = 0.3) => !!p && p.score >= min;
const mid = (a?: Pt, b?: Pt): Pt | null => ok(a) && ok(b) ? { x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2, score: Math.min(a!.score, b!.score) } : ok(a) ? a! : ok(b) ? b! : null;
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
/** Angle at b of the a-b-c joint, degrees. */
function angle(a?: Pt, b?: Pt, c?: Pt): number | null {
  if (!ok(a) || !ok(b) || !ok(c)) return null;
  const v1 = { x: a!.x - b!.x, y: a!.y - b!.y }, v2 = { x: c!.x - b!.x, y: c!.y - b!.y };
  const d = (v1.x * v2.x + v1.y * v2.y) / (Math.hypot(v1.x, v1.y) * Math.hypot(v2.x, v2.y) || 1);
  return Math.round(Math.acos(Math.max(-1, Math.min(1, d))) * 180 / Math.PI);
}
const median = (xs: number[]) => { if (!xs.length) return 0; const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
const smooth = (xs: (number | null)[], r = 1): (number | null)[] => xs.map((_, i) => {
  const win = xs.slice(Math.max(0, i - r), i + r + 1).filter((v): v is number => v != null);
  return win.length ? win.reduce((a, b) => a + b, 0) / win.length : null;
});

/** Metres per pixel from the athlete's height: nose to ankles is about 0.9 of the height. */
function scaleOf(frames: Frame[], heightCm: number): number {
  const hs: number[] = [];
  for (const f of frames) {
    const head = f.kp.nose, ankle = mid(f.kp.left_ankle, f.kp.right_ankle);
    if (ok(head) && ankle) { const h = Math.abs(ankle.y - head.y); if (h > 40) hs.push(h); }
  }
  const px = median(hs);
  return px ? (heightCm / 100 * 0.9) / px : 0.004;
}
const kneeAngle = (f: Frame) => { const l = angle(f.kp.left_hip, f.kp.left_knee, f.kp.left_ankle), r = angle(f.kp.right_hip, f.kp.right_knee, f.kp.right_ankle); return l != null && r != null ? Math.min(l, r) : l ?? r; };
const hipAngle = (f: Frame) => { const l = angle(f.kp.left_shoulder, f.kp.left_hip, f.kp.left_knee), r = angle(f.kp.right_shoulder, f.kp.right_hip, f.kp.right_knee); return l != null && r != null ? Math.min(l, r) : l ?? r; };
/** Lean of the torso from the vertical, degrees. */
const trunkLean = (f: Frame) => { const s = mid(f.kp.left_shoulder, f.kp.right_shoulder), h = mid(f.kp.left_hip, f.kp.right_hip); if (!s || !h) return null; return Math.round(Math.abs(Math.atan2(s.x - h.x, h.y - s.y)) * 180 / Math.PI); };

export type Rep = { n: number; start: number; bottom: number; end: number; ecc_s: number; con_s: number; rom_cm: number; mean_v: number; peak_v: number; knee: number | null; hip: number | null; lean: number | null; drift_cm: number };
export type BarbellResult = {
  kind: 'barbell'; reps: Rep[]; best_v: number; mean_v: number; velocity_loss_pct: number; tempo: string; knee_min: number | null; lean_max: number | null; drift_max_cm: number;
  tips: string[]; score: number; key_times: { label: string; t: number }[]; path: { t: number; x: number; y: number }[];
};

export function analyzeBarbell(p: Poses, heightCm: number): BarbellResult {
  const m = scaleOf(p.frames, heightCm);
  const pts = p.frames.map(f => mid(f.kp.left_wrist, f.kp.right_wrist) ?? mid(f.kp.left_shoulder, f.kp.right_shoulder));
  const ys = smooth(pts.map(q => q ? q.y : null), 1);
  const xs = smooth(pts.map(q => q ? q.x : null), 1);
  const torso = median(p.frames.map(f => { const s = mid(f.kp.left_shoulder, f.kp.right_shoulder), h = mid(f.kp.left_hip, f.kp.right_hip); return s && h ? dist(s, h) : 0; }).filter(Boolean)) || 120;
  const step = Math.max(1.5, torso * 0.02);
  const dt = 1 / p.fps;
  // the state machine of the live measurement: descent → ascent → pause at the top = a rep
  const reps: Rep[] = [];
  let dir = 0, descI = 0, conStartI = 0, topI = 0;
  const finish = (i: number) => {
    const b = descI, a = conStartI, e = i;
    const bottomI = (() => { let k = a; for (let j = b; j <= a; j++) if ((ys[j] ?? -1) > (ys[k] ?? -1)) k = j; return k; })();
    const rom = Math.abs((ys[a] ?? 0) - (ys[e] ?? 0)) * m;
    const conS = Math.max(dt, (e - a) * dt), eccS = Math.max(dt, (a - b) * dt);
    if (rom < 0.08) return;  // a twitch, not a rep
    let peak = 0;
    for (let j = a + 1; j <= e; j++) { const v = Math.abs((ys[j] ?? 0) - (ys[j - 1] ?? 0)) * m / dt; if (v > peak) peak = v; }
    const f = p.frames[bottomI];
    reps.push({ n: reps.length + 1, start: p.frames[b].t, bottom: f.t, end: p.frames[e].t, ecc_s: +eccS.toFixed(2), con_s: +conS.toFixed(2), rom_cm: Math.round(rom * 100),
      mean_v: +(rom / conS).toFixed(2), peak_v: +peak.toFixed(2), knee: kneeAngle(f), hip: hipAngle(f), lean: trunkLean(f),
      drift_cm: Math.round(Math.abs((xs[bottomI] ?? 0) - (xs[topI] ?? 0)) * m * 100) });
  };
  for (let i = 1; i < ys.length; i++) {
    const y0 = ys[i - 1], y1 = ys[i];
    if (y0 == null || y1 == null) continue;
    const dy = y1 - y0;
    if (dy > step) { if (dir === 1) { finish(i - 1); } if (dir !== -1) { dir = -1; descI = i - 1; topI = i - 1; } }
    else if (dy < -step) { if (dir === -1) { dir = 1; conStartI = i - 1; } }
    else if (dir === 1) { finish(i); dir = 0; }
  }
  if (dir === 1) finish(ys.length - 1);
  const best = reps.reduce((a, r) => Math.max(a, r.mean_v), 0);
  const meanV = reps.length ? +(reps.reduce((a, r) => a + r.mean_v, 0) / reps.length).toFixed(2) : 0;
  const loss = reps.length > 1 && reps[0].mean_v > 0 ? Math.round((1 - reps[reps.length - 1].mean_v / reps[0].mean_v) * 100) : 0;
  const kneeMin = reps.map(r => r.knee).filter((v): v is number => v != null).reduce<number | null>((a, v) => a == null ? v : Math.min(a, v), null);
  const leanMax = reps.map(r => r.lean).filter((v): v is number => v != null).reduce<number | null>((a, v) => a == null ? v : Math.max(a, v), null);
  const driftMax = reps.reduce((a, r) => Math.max(a, r.drift_cm), 0);
  const ecc = reps.length ? reps.reduce((a, r) => a + r.ecc_s, 0) / reps.length : 0, con = reps.length ? reps.reduce((a, r) => a + r.con_s, 0) / reps.length : 0;
  const tips: string[] = [];
  if (!reps.length) tips.push('Повторы не распознаны: сними сбоку, целиком в кадре, при хорошем свете, гриф держи двумя руками.');
  if (reps.length && meanV < 0.3) tips.push('Средняя скорость ниже 0,3 м/с — вес близок к максимуму. Для скоростно-силовой работы возьми 70–80% и разгоняй гриф.');
  if (reps.length && meanV >= 0.3 && meanV < 0.5) tips.push('Скорость 0,3–0,5 м/с — силовая зона. Хорошо для набора силы, следи за техникой в последних повторах.');
  if (reps.length && meanV >= 0.75) tips.push('Скорость выше 0,75 м/с — лёгкий вес, зона мощности. Можно добавить нагрузку, если техника чистая.');
  if (loss >= 20) tips.push(`Скорость упала на ${loss}% от первого к последнему повтору — подход доведён до усталости. Для качества техники останавливайся при потере 15–20%.`);
  if (kneeMin != null && kneeMin > 110) tips.push(`Колено в нижней точке ${kneeMin}° — амплитуда неполная. Садись глубже, если позволяет мобильность.`);
  if (leanMax != null && leanMax > 45) tips.push(`Наклон корпуса до ${leanMax}° — гриф уходит вперёд, спина перегружается. Держи грудь выше, вес на середине стопы.`);
  if (driftMax >= 8) tips.push(`Гриф смещается по горизонтали до ${driftMax} см — траектория не вертикальная. Веди гриф ближе к телу.`);
  if (reps.length && ecc < 0.6) tips.push('Опускание быстрее 0,6 с — контролируй эксцентрику: 1–2 с вниз, мощно вверх.');
  if (reps.length && !tips.length) tips.push('Техника ровная: вертикальная траектория, стабильная скорость. Так держать.');
  const score = reps.length ? Math.max(20, Math.min(100, 100 - Math.max(0, loss - 10) - (kneeMin != null && kneeMin > 110 ? 15 : 0) - (leanMax != null && leanMax > 45 ? 15 : 0) - (driftMax >= 8 ? 10 : 0))) : 0;
  const key = reps.length ? [{ label: 'Старт', t: reps[0].start }, { label: 'Нижняя точка', t: reps[0].bottom }, { label: 'Финиш', t: reps[0].end }] : [{ label: 'Кадр', t: p.frames[Math.floor(p.frames.length / 2)]?.t ?? 0 }];
  const path = p.frames.map((f, i) => xs[i] != null && ys[i] != null ? { t: f.t, x: xs[i] as number, y: ys[i] as number } : null).filter((q): q is { t: number; x: number; y: number } => !!q);
  return { kind: 'barbell', reps, best_v: +best.toFixed(2), mean_v: meanV, velocity_loss_pct: loss, tempo: reps.length ? `${ecc.toFixed(1)} с вниз · ${con.toFixed(1)} с вверх` : '—',
    knee_min: kneeMin, lean_max: leanMax, drift_max_cm: driftMax, tips, score, key_times: key, path };
}

export type ShotResult = {
  kind: 'shot'; hand: 'left' | 'right'; peak_wrist_v: number; release_t: number; load_s: number; follow_s: number; knee_release: number | null; rotation_deg: number;
  shift_cm: number; hands_apart: number | null; follow_high: boolean; tips: string[]; score: number; key_times: { label: string; t: number }[]; speed: { t: number; v: number }[];
};

export function analyzeShot(p: Poses, heightCm: number): ShotResult {
  const m = scaleOf(p.frames, heightCm);
  const dt = 1 / p.fps;
  const speedOf = (name: string) => {
    const xs = smooth(p.frames.map(f => ok(f.kp[name]) ? f.kp[name].x : null), 1), ys = smooth(p.frames.map(f => ok(f.kp[name]) ? f.kp[name].y : null), 1);
    return p.frames.map((_, i) => i > 0 && xs[i] != null && xs[i - 1] != null && ys[i] != null && ys[i - 1] != null ? Math.hypot((xs[i] as number) - (xs[i - 1] as number), (ys[i] as number) - (ys[i - 1] as number)) * m / dt : 0);
  };
  const vl = speedOf('left_wrist'), vr = speedOf('right_wrist');
  const peakL = Math.max(...vl), peakR = Math.max(...vr);
  const hand: 'left' | 'right' = peakL >= peakR ? 'left' : 'right';
  const v = hand === 'left' ? vl : vr;
  const peak = Math.max(peakL, peakR);
  const relI = v.indexOf(peak);
  let startI = relI; while (startI > 0 && v[startI - 1] > peak * 0.15) startI--;
  let endI = relI; while (endI < v.length - 1 && v[endI + 1] > peak * 0.2) endI++;
  const fRel = p.frames[relI], fStart = p.frames[startI], fEnd = p.frames[endI];
  const shoulderAngle = (f: Frame) => { const a = f.kp.left_shoulder, b = f.kp.right_shoulder; return ok(a) && ok(b) ? Math.atan2(b!.y - a!.y, b!.x - a!.x) * 180 / Math.PI : null; };
  const a0 = shoulderAngle(fStart), a1 = shoulderAngle(fRel);
  const width = (f: Frame) => { const a = f.kp.left_shoulder, b = f.kp.right_shoulder; return ok(a) && ok(b) ? Math.abs(b!.x - a!.x) : null; };
  // rotation seen from the side: the shoulder line shortens and turns; we report the change in the apparent width as degrees
  const w0 = width(fStart), w1 = width(fRel);
  const torso = median(p.frames.map(f => { const s = mid(f.kp.left_shoulder, f.kp.right_shoulder), h = mid(f.kp.left_hip, f.kp.right_hip); return s && h ? dist(s, h) : 0; }).filter(Boolean)) || 120;
  const byAngle = a0 != null && a1 != null ? Math.abs(a1 - a0) : 0;
  const byWidth = w0 && w1 ? Math.abs(Math.acos(Math.max(-1, Math.min(1, Math.min(w0, w1) / Math.max(w0, w1)))) * 180 / Math.PI) : 0;
  const rotation = Math.round(Math.max(byAngle, byWidth));
  const hip0 = mid(fStart.kp.left_hip, fStart.kp.right_hip), hip1 = mid(fRel.kp.left_hip, fRel.kp.right_hip);
  const shift = hip0 && hip1 ? Math.round(Math.abs(hip1.x - hip0.x) * m * 100) : 0;
  const hands = ok(fRel.kp.left_wrist) && ok(fRel.kp.right_wrist) ? +(dist(fRel.kp.left_wrist, fRel.kp.right_wrist) / torso).toFixed(2) : null;
  const knee = kneeAngle(fRel);
  const sh = mid(fEnd.kp.left_shoulder, fEnd.kp.right_shoulder), wr = fEnd.kp[`${hand}_wrist`];
  const followHigh = !!(sh && ok(wr) && wr.y < sh.y + torso * 0.2);
  const loadS = +((relI - startI) * dt).toFixed(2), followS = +((endI - relI) * dt).toFixed(2);
  const tips: string[] = [];
  if (peak < 2) tips.push('Кисть разгоняется слабо (меньше 2 м/с) — бросок без «щелчка». Работай на резкий доворот кистей в момент выпуска.');
  else if (peak < 4) tips.push('Скорость кисти средняя. Добавь работу ног: перенос веса с задней ноги на переднюю разгоняет клюшку.');
  else tips.push('Скорость кисти высокая — выпуск резкий. Теперь шлифуй точность и стабильность.');
  if (knee != null && knee > 150) tips.push(`Колени почти прямые (${knee}°) в момент выпуска. Садись ниже — сила броска идёт от ног.`);
  if (shift < 10) tips.push('Перенос веса небольшой: корпус почти не движется к цели. Шагай в бросок, таз идёт вперёд.');
  if (rotation < 15) tips.push('Мало разворота плеч — бросок «руками». Начинай движение с бёдер и плеч, руки догоняют.');
  if (hands != null && hands < 0.6) tips.push('Руки близко друг к другу на клюшке — меньше рычаг. Нижняя рука ниже по клюшке для рычага при кистевом броске.');
  if (!followHigh) tips.push('Короткое сопровождение: после выпуска клюшка должна «показать» на цель, кисти — на уровне груди и выше.');
  if (loadS < 0.25) tips.push('Замах очень короткий — шайба не успевает «прилипнуть» к крюку. Протяни шайбу дольше перед выпуском.');
  if (tips.length === 1) tips.push('Фазы броска читаются чисто: замах, перенос веса, выпуск, сопровождение.');
  const score = Math.max(20, Math.min(100, 40 + Math.min(30, Math.round(peak * 6)) + (knee != null && knee <= 150 ? 10 : 0) + (shift >= 10 ? 8 : 0) + (rotation >= 15 ? 7 : 0) + (followHigh ? 5 : 0)));
  return { kind: 'shot', hand, peak_wrist_v: +peak.toFixed(1), release_t: +fRel.t.toFixed(2), load_s: loadS, follow_s: followS, knee_release: knee, rotation_deg: rotation, shift_cm: shift,
    hands_apart: hands, follow_high: followHigh, tips, score,
    key_times: [{ label: 'Замах', t: fStart.t }, { label: 'Выпуск', t: fRel.t }, { label: 'Сопровождение', t: fEnd.t }],
    speed: p.frames.map((f, i) => ({ t: +f.t.toFixed(2), v: +v[i].toFixed(2) })) };
}

const BONES: [string, string][] = [['left_shoulder', 'right_shoulder'], ['left_shoulder', 'left_elbow'], ['left_elbow', 'left_wrist'], ['right_shoulder', 'right_elbow'], ['right_elbow', 'right_wrist'],
  ['left_shoulder', 'left_hip'], ['right_shoulder', 'right_hip'], ['left_hip', 'right_hip'], ['left_hip', 'left_knee'], ['left_knee', 'left_ankle'], ['right_hip', 'right_knee'], ['right_knee', 'right_ankle']];

/** Draws the video frame at t with the skeleton (and the bar path) on a canvas; returns a JPEG data URL. */
export async function keyFrameImage(url: string, poses: Poses, t: number, opts: { path?: { x: number; y: number }[]; maxW?: number } = {}): Promise<string> {
  const video = document.createElement('video');
  video.muted = true; video.playsInline = true; video.src = url;
  await new Promise<void>((res, rej) => { video.onloadedmetadata = () => res(); video.onerror = () => rej(new Error('video')); });
  await new Promise<void>(res => { video.onseeked = () => res(); video.currentTime = t; });
  const maxW = opts.maxW ?? 540;
  const k = Math.min(1, maxW / poses.width);
  const c = document.createElement('canvas'); c.width = Math.round(poses.width * k); c.height = Math.round(poses.height * k);
  const ctx = c.getContext('2d')!;
  ctx.drawImage(video, 0, 0, c.width, c.height);
  const f = poses.frames.reduce((a, b) => Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a, poses.frames[0]);
  if (opts.path?.length) {
    ctx.strokeStyle = 'rgba(243, 205, 120, 0.9)'; ctx.lineWidth = 3 * k + 1; ctx.beginPath();
    opts.path.forEach((q, i) => i ? ctx.lineTo(q.x * k, q.y * k) : ctx.moveTo(q.x * k, q.y * k)); ctx.stroke();
  }
  ctx.lineWidth = Math.max(2, 4 * k); ctx.strokeStyle = 'rgba(90, 136, 235, 0.95)'; ctx.lineCap = 'round';
  for (const [a, b] of BONES) { const pa = f.kp[a], pb = f.kp[b]; if (ok(pa) && ok(pb)) { ctx.beginPath(); ctx.moveTo(pa.x * k, pa.y * k); ctx.lineTo(pb.x * k, pb.y * k); ctx.stroke(); } }
  ctx.fillStyle = '#fff';
  for (const q of Object.values(f.kp)) if (ok(q)) { ctx.beginPath(); ctx.arc(q.x * k, q.y * k, Math.max(3, 5 * k), 0, Math.PI * 2); ctx.fill(); }
  return c.toDataURL('image/jpeg', 0.72);
}
