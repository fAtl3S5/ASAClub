import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, MouseEvent as ReactMouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import Icon from '../components/Icon';
import { ensureDetector, detectorIs3D, hasDetector, resetDetector } from '../lib/poseDetector';

const uiLabel = (value: string) => value.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').trim();

type Phase = 'select' | 'active' | 'result';
type Kind = 'exercise' | 'mobility' | 'dribble' | 'barbell';
type Ex = 'pushups' | 'plank' | 'pullups' | 'squats';
type Mob = 'mob_sidebend' | 'mob_rotation' | 'mob_shoulder' | 'mob_forwardbend' | 'mob_hip' | 'mob_neck';
type DribLevel = 'easy' | 'medium' | 'hard';

const DRIB_LEVELS: { key: DribLevel; label: string; sec: number; radius: number; timeout: number; hold: number }[] = [
  { key: 'easy', label: 'Лёгкий', sec: 30, radius: 0.16, timeout: 10000, hold: 300 },
  { key: 'medium', label: 'Средний', sec: 45, radius: 0.13, timeout: 8000, hold: 250 },
  { key: 'hard', label: 'Сложный', sec: 60, radius: 0.10, timeout: 6000, hold: 200 },
];

// icon — фирменная иконка мини-аппа (компонент Icon), вместо iOS-эмодзи
const EXERCISES: { key: Ex; label: string; emoji: string; icon: string; desc: string }[] = [
  { key: 'pushups', label: 'Отжимания', emoji: '🤸', icon: 'strength', desc: 'Корпус вниз-вверх · считаем повторы' },
  { key: 'pullups', label: 'Подтягивания', emoji: '🧗', icon: 'dumbbell', desc: 'Подъём-опускание · считаем повторы' },
  { key: 'squats', label: 'Приседания', emoji: '🦵', icon: 'bolt', desc: 'Таз вниз-вверх · считаем повторы' },
  { key: 'plank', label: 'Планка', emoji: '🧘', icon: 'clock', desc: 'Время удержания + ровность корпуса' },
];

// Краткая инструкция «как делать» для силовых упражнений (показывается во время замера)
const EX_HOWTO: Record<string, string> = {
  pushups: 'Поставь телефон сбоку, чтобы было видно тело целиком. Опускайся до ~90° в локтях и полностью выпрямляйся — повтор засчитывается за полный цикл вниз-вверх.',
  pullups: 'Камера видит тебя на турнике сбоку. Вверху подбородок выше перекладины, внизу руки прямые — это один повтор.',
  squats: 'Встань боком к камере. Опускайся до параллели бёдер с полом и вставай полностью — повтор за цикл вниз-вверх.',
  plank: 'Встань боком к камере в планке на предплечьях. Держи корпус ровно — таймер идёт, пока спина прямая.',
};

const MOBILITY: { key: Mob; label: string; emoji: string; icon: string; desc: string; target: number; hint: string }[] = [
  { key: 'mob_sidebend', label: 'Наклон корпуса вбок', emoji: '🤸‍♂️', icon: 'stretch', target: 45,
    desc: 'Тянись вбок как можно ниже', hint: 'Стой лицом к камере, плавно наклоняйся вбок' },
  { key: 'mob_rotation', label: 'Поворот корпуса', emoji: '🌀', icon: 'dna', target: 60,
    desc: 'Поворачивай плечи в стороны', hint: 'Стой ровно, затем поворачивай корпус вбок' },
  { key: 'mob_shoulder', label: 'Подвижность плеч', emoji: '🙆', icon: 'dumbbell', target: 170,
    desc: 'Поднимай прямые руки вверх', hint: 'Подними прямые руки максимально вверх' },
  { key: 'mob_forwardbend', label: 'Наклон вперёд', emoji: '🙇', icon: 'stretch', target: 90,
    desc: 'Складка корпуса вперёд', hint: 'Встань боком к камере и наклоняйся вперёд' },
  { key: 'mob_hip', label: 'Подъём колена', emoji: '🦵', icon: 'strength', target: 90,
    desc: 'Сгибание бедра — подъём колена', hint: 'Стой боком к камере, поднимай колено выше' },
  { key: 'mob_neck', label: 'Наклон шеи', emoji: '🙆‍♂️', icon: 'target', target: 40,
    desc: 'Подвижность шеи вбок', hint: 'Стой лицом к камере, наклоняй голову вбок' },
];


const DRIBBLE_SEC = 45;
// Запись — СТРОГО формат сторис: вертикаль 9:16, 720×1280.
// Размер холста ФИКСИРОВАН на всю запись (смена размера посреди записи ломала
// энкодер: он писал в начальном разрешении и растягивал кадры — отсюда
// «сплющенные» видео). Кадр камеры вписывается ЦЕЛИКОМ без кропа и искажений
// (равномерный масштаб), поля заполняются размытым фоном — как в сторис.
// 720p вместо 1080p + битрейт 3 Мбит/с: у ботов Telegram ЖЁСТКИЙ лимит 50 МБ,
// на старых настройках (1080p, 8 Мбит/с ≈ 1 МБ/с) всё длиннее ~50 секунд не
// отправлялось. Теперь ~2 минуты записи помещаются в лимит без потери вида на телефоне.
// 540×960 (9:16) + 2.2 Мбит/с: меньше пикселей на композитинг/кодирование →
// заметно легче для телефона, качества хватает для сторис/разбора. Композитинг
// кадра ещё и троттлится (~24 к/с) в loop, чтобы не грузить каждый кадр позы.
const REC_W = 540, REC_H = 960;
const REC_BITRATE = 2_200_000;              // бит/с
const REC_FPS = 24;                         // частота захвата/композитинга записи
const REC_MAX_BYTES = 45_000_000;           // автостоп до лимита Telegram (50 МБ)

// Вотермарк для записанных видео: логотип ASA. Положи файл в
// miniapp/frontend/public/ с именем asa-logo.png (или .jpg / .jpeg) — он подхватится
// автоматически. Пока файла нет — на видео рисуется текстовый вотермарк «ASA ACADEMY».
// Порядок: твой реальный файл (png/jpg) имеет приоритет; если его нет —
// используется встроенная векторная эмблема asa-logo.svg.
const _WM_SOURCES = ['/brand/atlant-plate.svg', '/asa-game-atlas-v1.png', '/asa-logo.png', '/asa-logo.jpg', '/asa-logo.jpeg', '/asa-logo.svg'];
const _wmImg: HTMLImageElement | null = typeof Image !== 'undefined' ? new Image() : null;
if (_wmImg) {
  let _wmTry = 0;
  _wmImg.crossOrigin = 'anonymous';
  // Перебираем расширения: если .png не найден — пробуем .jpg, затем .jpeg
  _wmImg.onerror = () => { _wmTry++; if (_wmImg && _wmTry < _WM_SOURCES.length) _wmImg.src = _WM_SOURCES[_wmTry]; };
  try { _wmImg.src = _WM_SOURCES[0]; } catch { /* ssr */ }
}
function wmReady(): boolean { return !!(_wmImg && _wmImg.complete && _wmImg.naturalWidth > 0); }

function kp(pose: any, name: string) {
  const k = pose.keypoints.find((p: any) => p.name === name);
  return k && k.score > 0.25 ? k : null;
}
// 3D-точка (BlazePose keypoints3D). Гейт по видимости: если у 3D-точки нет score,
// берём score соответствующей 2D-точки. null → 3D недоступно/точка не видна.
function kp3(pose: any, name: string) {
  if (!pose.keypoints3D) return null;
  const k = pose.keypoints3D.find((p: any) => p.name === name);
  if (!k) return null;
  const sc = (k.score != null) ? k.score
    : (pose.keypoints.find((p: any) => p.name === name)?.score ?? 0);
  return sc > 0.3 ? k : null;
}
// Угол в суставе b по трём 3D-точкам (a-b-c). Ракурс-независимый: настоящий
// анатомический угол, а не искажённая проекция на плоскость кадра.
function angle3D(a: any, b: any, c: any): number | null {
  if (!a || !b || !c) return null;
  const v1 = { x: a.x - b.x, y: a.y - b.y, z: (a.z ?? 0) - (b.z ?? 0) };
  const v2 = { x: c.x - b.x, y: c.y - b.y, z: (c.z ?? 0) - (b.z ?? 0) };
  const dot = v1.x * v2.x + v1.y * v2.y + v1.z * v2.z;
  const m1 = Math.hypot(v1.x, v1.y, v1.z), m2 = Math.hypot(v2.x, v2.y, v2.z);
  if (!m1 || !m2) return null;
  let cos = dot / (m1 * m2);
  cos = Math.max(-1, Math.min(1, cos));
  return Math.acos(cos) * 180 / Math.PI;
}
// Угол сустава для одной стороны: 3D (если есть), иначе 2D-проекция.
function sideAngle(pose: any, side: string, a: string, b: string, c: string): number | null {
  if (pose.keypoints3D) {
    const v = angle3D(kp3(pose, `${side}_${a}`), kp3(pose, `${side}_${b}`), kp3(pose, `${side}_${c}`));
    if (v != null) return v;
  }
  return angle(kp(pose, `${side}_${a}`), kp(pose, `${side}_${b}`), kp(pose, `${side}_${c}`));
}
function avgPt(pose: any, names: string[]): { x: number; y: number } | null {
  const pts = names.map(n => kp(pose, n)).filter(Boolean) as any[];
  if (!pts.length) return null;
  return { x: pts.reduce((s, p) => s + p.x, 0) / pts.length, y: pts.reduce((s, p) => s + p.y, 0) / pts.length };
}
function torsoLen(pose: any): number | null {
  const sh = avgPt(pose, ['left_shoulder', 'right_shoulder']);
  const hip = avgPt(pose, ['left_hip', 'right_hip']);
  if (!sh || !hip) return null;
  const d = Math.hypot(sh.x - hip.x, sh.y - hip.y);
  return d > 10 ? d : null;
}
function bodyVisible(pose: any): boolean {
  return !!(avgPt(pose, ['left_shoulder', 'right_shoulder']) && avgPt(pose, ['left_hip', 'right_hip']));
}
// Достаточная уверенность ключевых точек корпуса. Без этого слабые/шумные
// распознавания (например, махи руками, когда тело видно нечётко) дают ложные повторы.
function bodyConfident(pose: any): boolean {
  const names = ['left_shoulder', 'right_shoulder', 'left_hip', 'right_hip'];
  let sum = 0, n = 0;
  for (const nm of names) {
    const k = pose.keypoints.find((p: any) => p.name === nm);
    if (k) { sum += k.score; n++; }
  }
  return n >= 3 && (sum / n) > 0.45;
}
// Это вообще человек, а не случайный предмет в кадре? Проверяем связный скелет
// (достаточно уверенных точек тела) И правдоподобные человеческие пропорции.
// Без этого модель иногда «видит» позу в мебели/фоне и засчитывает ложные повторы.
function isHumanPose(pose: any): boolean {
  const core = ['nose', 'left_shoulder', 'right_shoulder', 'left_hip', 'right_hip',
                'left_elbow', 'right_elbow', 'left_knee', 'right_knee'];
  let conf = 0;
  for (const nm of core) {
    const k = pose.keypoints.find((p: any) => p.name === nm);
    if (k && k.score > 0.3) conf++;
  }
  if (conf < 5) return false;                       // мало связных точек тела → не человек
  const sh = avgPt(pose, ['left_shoulder', 'right_shoulder']);
  const hip = avgPt(pose, ['left_hip', 'right_hip']);
  const ls = kp(pose, 'left_shoulder'), rs = kp(pose, 'right_shoulder');
  if (!sh || !hip || !ls || !rs) return false;
  const torso = Math.hypot(sh.x - hip.x, sh.y - hip.y);
  if (torso < 20) return false;                     // слишком маленький/шумный
  const shoulderW = Math.hypot(ls.x - rs.x, ls.y - rs.y);
  const ratio = shoulderW / torso;
  if (ratio < 0.12 || ratio > 4) return false;      // непропорционально → не человек
  return true;
}
function repSignal(pose: any, ex: Ex): number | null {
  const tl = torsoLen(pose);
  if (!tl) return null;
  if (ex === 'pushups') {
    const sh = avgPt(pose, ['left_shoulder', 'right_shoulder']);
    return sh ? sh.y / tl : null;
  }
  if (ex === 'pullups') {
    const nose = kp(pose, 'nose') || avgPt(pose, ['left_shoulder', 'right_shoulder']);
    return nose ? -nose.y / tl : null;
  }
  if (ex === 'squats') {
    const hip = avgPt(pose, ['left_hip', 'right_hip']);
    return hip ? hip.y / tl : null;
  }
  return null;
}
// Угол «рабочего» сустава упражнения: локоть (отжимания/подтягивания) или колено
// (приседания). Нужен, чтобы засчитывать повтор ТОЛЬКО при реальном сгибании сустава,
// а не при махе руками/дрожании.
function repJointAngle(pose: any, ex: Ex): number | null {
  if (ex === 'pushups' || ex === 'pullups') return bothAngle(pose, 'shoulder', 'elbow', 'wrist');
  if (ex === 'squats') return bothAngle(pose, 'hip', 'knee', 'ankle');
  return null;
}
// Шаг 11: грубое автоопределение упражнения по позе. Возвращает только надёжно
// различимые вертикальные варианты: подтягивания (запястья явно над плечами) и
// приседания (вертикально, руки не над головой). Горизонтальные (отжимания/планка)
// статически не различаются → null, чтобы не переключать ошибочно.
function detectEx(pose: any): Ex | null {
  const horiz = torsoHorizontal(pose);
  if (horiz == null || horiz === true) return null;
  const sh = avgPt(pose, ['left_shoulder', 'right_shoulder']);
  const wr = avgPt(pose, ['left_wrist', 'right_wrist']);
  const tl = torsoLen(pose);
  if (!sh || !tl) return null;
  if (wr && wr.y < sh.y - tl * 0.15) return 'pullups';  // запястья над плечами → вис
  const knee = avgPt(pose, ['left_knee', 'right_knee']);
  if (knee) return 'squats';
  return null;
}
// Угол рабочего сустава для ОДНОЙ стороны — для детекта асимметрии L/R (Шаг 7).
function repJointAngleSide(pose: any, ex: Ex, side: 'left' | 'right'): number | null {
  if (ex === 'pushups' || ex === 'pullups') return sideAngle(pose, side, 'shoulder', 'elbow', 'wrist');
  if (ex === 'squats') return sideAngle(pose, side, 'hip', 'knee', 'ankle');
  return null;
}
// Минимальный угол сустава, ниже которого движение считаем настоящим повтором.
const REP_JOINT_MAX: Record<string, number> = { pushups: 120, pullups: 115, squats: 135 };

// ── Шаг 4: автопроверка установки камеры ──
// Ведёт пользователя ДО начала счёта: всё ли тело в кадре, не далеко/близко ли,
// по центру ли. Ракурс (фронт/бок) больше не навязываем — 3D-углы (Шаг 2) точны
// при любом виде. w/h — размеры кадра (пиксели). Возвращает {ready, msg}.
function setupHint(pose: any, w: number, h: number, ex: Ex): { ready: boolean; msg: string } {
  const sh = avgPt(pose, ['left_shoulder', 'right_shoulder']);
  const hip = avgPt(pose, ['left_hip', 'right_hip']);
  if (!sh || !hip) return { ready: false, msg: 'Встань так, чтобы плечи и таз были в кадре' };
  const tl = Math.hypot(sh.x - hip.x, sh.y - hip.y);
  if (tl < h * 0.10) return { ready: false, msg: 'Подойди ближе — тебя плохо видно в кадре' };
  const cx = (sh.x + hip.x) / 2;
  if (cx < w * 0.06) return { ready: false, msg: 'Сдвинься правее — встань в центр кадра' };
  if (cx > w * 0.94) return { ready: false, msg: 'Сдвинься левее — встань в центр кадра' };
  const nose = kp(pose, 'nose');
  if (nose && nose.y < h * 0.02) return { ready: false, msg: 'Отодвинь камеру — голова обрезается сверху' };
  // Приседания — стоячие, стопы должны попадать в кадр (иначе колено/глубина неточны).
  if (ex === 'squats') {
    const ankle = kp(pose, 'left_ankle') || kp(pose, 'right_ankle');
    if (!ankle) return { ready: false, msg: 'Отойди — в кадр должны попадать стопы' };
    if (ankle.y > h * 0.99) return { ready: false, msg: 'Отойди — стопы обрезаются снизу' };
  }
  return { ready: true, msg: '' };
}

// Корпус горизонтален (упор лёжа) или вертикален (стоя) — для проверки исходной позы
function torsoHorizontal(pose: any): boolean | null {
  const sh = avgPt(pose, ['left_shoulder', 'right_shoulder']);
  const hip = avgPt(pose, ['left_hip', 'right_hip']);
  if (!sh || !hip) return null;
  return Math.abs(sh.x - hip.x) > Math.abs(sh.y - hip.y);
}
// ── Шаг 6: персональная калибровка ROM (амплитуды) ──
// Сохраняем типичную (нормированную по росту) амплитуду сигнала на упражнение
// в localStorage. На следующем замере это позволяет быстрее и надёжнее начать
// счёт (гейт калибровки подстраивается под ЛИЧНУЮ амплитуду, а не средние).
function romKey(ex: string): string { return `lm_rom_${ex}`; }
function romLoad(ex: string): number {
  try { const v = parseFloat(localStorage.getItem(romKey(ex)) || ''); return isFinite(v) && v > 0 ? v : 0; }
  catch { return 0; }
}
function romSave(ex: string, range: number): void {
  try {
    if (!(range > 0)) return;
    const prev = romLoad(ex);
    // экспоненциальное усреднение к недавним замерам, чтобы адаптироваться к прогрессу
    const next = prev > 0 ? prev * 0.7 + range * 0.3 : range;
    localStorage.setItem(romKey(ex), String(+next.toFixed(3)));
  } catch { /* localStorage недоступен */ }
}

function angle(a: any, b: any, c: any): number | null {
  if (!a || !b || !c) return null;
  const ab = Math.atan2(a.y - b.y, a.x - b.x);
  const cb = Math.atan2(c.y - b.y, c.x - b.x);
  let deg = Math.abs((ab - cb) * 180 / Math.PI);
  if (deg > 180) deg = 360 - deg;
  return deg;
}
function bothAngle(pose: any, a: string, b: string, c: string): number | null {
  // 3D (BlazePose) в приоритете — угол не зависит от ракурса камеры.
  if (pose.keypoints3D) {
    const l3 = angle3D(kp3(pose, `left_${a}`), kp3(pose, `left_${b}`), kp3(pose, `left_${c}`));
    const r3 = angle3D(kp3(pose, `right_${a}`), kp3(pose, `right_${b}`), kp3(pose, `right_${c}`));
    const v3 = [l3, r3].filter(v => v != null) as number[];
    if (v3.length) return v3.reduce((s, v) => s + v, 0) / v3.length;
  }
  const l = angle(kp(pose, `left_${a}`), kp(pose, `left_${b}`), kp(pose, `left_${c}`));
  const r = angle(kp(pose, `right_${a}`), kp(pose, `right_${b}`), kp(pose, `right_${c}`));
  const vals = [l, r].filter(v => v != null) as number[];
  return vals.length ? vals.reduce((s, v) => s + v, 0) / vals.length : null;
}

// Текущее значение теста мобильности (градусы/псевдо-градусы). s — состояние с калибровкой.
function mobilityValue(pose: any, key: Mob, s: any): number | null {
  const sh = avgPt(pose, ['left_shoulder', 'right_shoulder']);
  const hip = avgPt(pose, ['left_hip', 'right_hip']);
  if (!sh || !hip) return null;

  if (key === 'mob_sidebend') {
    const dx = sh.x - hip.x, dy = sh.y - hip.y;
    return Math.atan2(Math.abs(dx), Math.abs(dy) || 0.001) * 180 / Math.PI;
  }
  if (key === 'mob_shoulder') {
    // максимальный угол подъёма руки от вертикали-вниз (0 — руки вдоль тела, ~180 — над головой)
    const sides = ['left', 'right'].map(side => {
      const s2 = kp(pose, `${side}_shoulder`), w = kp(pose, `${side}_wrist`);
      if (!s2 || !w) return null;
      const vx = w.x - s2.x, vy = w.y - s2.y;
      const mag = Math.hypot(vx, vy) || 0.001;
      const cos = (vy) / mag;           // вектор «вниз» = (0,1)
      return Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI;
    }).filter(v => v != null) as number[];
    return sides.length ? Math.max(...sides) : null;
  }
  if (key === 'mob_rotation') {
    const tl = torsoLen(pose);
    const lsh = kp(pose, 'left_shoulder'), rsh = kp(pose, 'right_shoulder');
    if (!tl || !lsh || !rsh) return null;
    const ratio = Math.hypot(lsh.x - rsh.x, lsh.y - rsh.y) / tl;
    if (!s.baseRot || ratio > s.baseRot) s.baseRot = ratio;   // нейтраль = макс. ширина плеч
    const drop = 1 - ratio / (s.baseRot || ratio);
    return Math.max(0, Math.min(90, drop * 130));
  }
  if (key === 'mob_forwardbend') {
    const hinge = bothAngle(pose, 'shoulder', 'hip', 'knee');
    if (hinge == null) return null;
    return Math.max(0, Math.min(120, 180 - hinge));
  }
  if (key === 'mob_hip') {
    // сгибание бедра: 180 (нога прямо) → меньше при подъёме колена. Берём максимально согнутую сторону.
    // 3D-угол (BlazePose) точнее при съёмке сбоку — sideAngle сам выберет 3D/2D.
    const sides = ['left', 'right'].map(side =>
      sideAngle(pose, side, 'shoulder', 'hip', 'knee')
    ).filter(v => v != null) as number[];
    if (!sides.length) return null;
    const flexed = Math.min(...sides);
    return Math.max(0, Math.min(120, 180 - flexed));
  }
  if (key === 'mob_neck') {
    const nose = kp(pose, 'nose');
    if (!nose) return null;
    const dx = nose.x - sh.x, dy = nose.y - sh.y;
    return Math.max(0, Math.min(80, Math.atan2(Math.abs(dx), Math.abs(dy) || 0.001) * 180 / Math.PI));
  }
  return null;
}

function colorDist(r: number, g: number, b: number, t: { r: number; g: number; b: number }) {
  return Math.hypot(r - t.r, g - t.g, b - t.b);
}

export default function LiveMeasure() {
  const navigate = useNavigate();
  const [phase, setPhase] = useState<Phase>('select');
  const [confirmExit, setConfirmExit] = useState(false);   // подтверждение выхода из оплаченного замера
  const [graphData, setGraphData] = useState<number[]>([]); // живой график сигнала (все замеры)
  const graphRef = useRef<number[]>([]);
  const graphTsRef = useRef(0);
  const [ready, setReady] = useState(false);
  const [modelReady, setModelReady] = useState(hasDetector());  // модель ИИ прогрета
  const [model3D, setModel3D] = useState(detectorIs3D());     // активна 3D-модель (BlazePose)?
  const [isStaff, setIsStaff] = useState(false);              // тренер/админ — виден вход в разбор
  const [meLoaded, setMeLoaded] = useState(false);            // профиль загружен (для гейта «Скоро»)
  const [coins, setCoins] = useState(0);
  const [prices, setPrices] = useState<Record<string, number>>({ exercise: 15, mobility: 15, dribble: 20, barbell: 20 });
  const [freeAvailable, setFreeAvailable] = useState(false);
  const [pending, setPending] = useState<{ kind: Kind; key: string; level?: DribLevel } | null>(null);
  const [charging, setCharging] = useState(false);
  const [weekly, setWeekly] = useState<{ goal: number; this_week: number; last_week: number } | null>(null);
  const [mobIdx, setMobIdx] = useState<{ index: number | null; done: number; total: number } | null>(null);
  const [trend, setTrend] = useState<{ label: string; index: number }[]>([]);
  const [trendPeriod, setTrendPeriod] = useState<'week' | 'month'>('week');
  const [showTrend, setShowTrend] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [shareMsg, setShareMsg] = useState('');
  const [exercise, setExercise] = useState<string>('pushups');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [cue, setCue] = useState('');
  const [reps, setReps] = useState(0);
  const [timer, setTimer] = useState(0);
  const [mobVal, setMobVal] = useState(0);
  const [mobMax, setMobMax] = useState(0);
  const [dribInfo, setDribInfo] = useState<{ hits: number; miss: number; calibrated: boolean; left: number }>({ hits: 0, miss: 0, calibrated: false, left: DRIBBLE_SEC });
  // ASA Combine
  const [combine, setCombine] = useState<Awaited<ReturnType<typeof api.lmCombine>> | null>(null);
  const [showCombine, setShowCombine] = useState(false);
  const [dribPick, setDribPick] = useState(false);
  const [records, setRecords] = useState<Record<string, number>>({});
  const [progress, setProgress] = useState<{ value: number }[]>([]);
  const [showProgress, setShowProgress] = useState(false);
  const [progAll, setProgAll] = useState<Record<string, { value: number; created_at: string | null }[]>>({});
  const [isRecord, setIsRecord] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [voice, setVoice] = useState(true);
  const voiceRef = useRef(true);
  const lastSpeakRef = useRef(0);

  // ── Штанга (VBT): вес снаряда, запись подхода, живые метрики ──
  const [barWeight, setBarWeight] = useState(60);          // кг на штанге
  const [recording, setRecording] = useState(false);       // идёт ли запись
  const [recMB, setRecMB] = useState(0);                    // размер записи, МБ (лимит TG — 50)
  const recBytesRef = useRef(0);
  const recCompTsRef = useRef(0);   // троттл композитинга записи (~REC_FPS к/с)
  const [recSending, setRecSending] = useState(false);     // отправка видео
  const [recMsg, setRecMsg] = useState('');
  const [barLive, setBarLive] = useState<{
    reps: number; vel: number; meanVel: number; peakVel: number; power: number; tonnage: number;
    radar: { move: number; form: number; str: number; pwr: number; cons: number };
    table: { rep: number; con: number; ecc: number; vel: number; peak: number }[];
    jvHist: { hip: number[]; knee: number[]; shoulder: number[]; elbow: number[] };
  }>({ reps: 0, vel: 0, meanVel: 0, peakVel: 0, power: 0, tonnage: 0,
       radar: { move: 0, form: 0, str: 0, pwr: 0, cons: 0 }, table: [],
       jvHist: { hip: [], knee: [], shoulder: [], elbow: [] } });

  const kindRef = useRef<Kind>('exercise');
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const recCanvasRef = useRef<HTMLCanvasElement | null>(null);  // офскрин-холст для записи (видео+оверлей)
  const bgRef = useRef<HTMLCanvasElement | null>(null);         // маленький офскрин для «блюр»-фона записи
  const sampleRef = useRef<HTMLCanvasElement | null>(null);
  const detectorRef = useRef<any>(null);
  const rafRef = useRef<number>(0);
  const failRef = useRef(0);              // подряд идущие сбои детектора (кадры)
  const rebuildingRef = useRef(false);    // идёт пересборка детектора на fallback
  const streamRef = useRef<MediaStream | null>(null);
  const startingRef = useRef(false);  // защита от повторного запроса камеры (двойной тап)
  const lastCueRef = useRef('');       // троттлинг подсказок, чтобы не мелькали каждые полсекунды
  const cueTsRef = useRef(0);
  // Сглаживание ключевых точек (EMA): убирает дрожание скелета и ложные срабатывания,
  // а на низкой уверенности держит прошлую позицию — модель не «прыгает» на посторонние объекты.
  const smoothRef = useRef<Record<string, { x: number; y: number }>>({});
  const stateRef = useRef<any>({});
  const dribRef = useRef<any>({});
  const barRef = useRef<any>({});            // состояние анализа штанги
  const heightRef = useRef<number>(175);     // рост атлета (см) — масштаб пиксели→метры
  const mediaRecRef = useRef<any>(null);
  const recChunksRef = useRef<Blob[]>([]);
  const recordingRef = useRef(false);
  const barWeightRef = useRef(60);
  // Камера: фронтальная (user) / задняя (environment). Можно переключать в любом замере.
  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const facingRef = useRef<'user' | 'environment'>('user');

  function videoConstraints(_kind: Kind, face: 'user' | 'environment'): MediaTrackConstraints {
    // Портрет 1080×1920 для ВСЕХ замеров: запись идёт в формате сторис, вертикальный
    // исходник заполняет кадр без полей. Детекция позы всё равно работает на
    // уменьшенной копии, поэтому на скорость это не влияет. Если камера не умеет
    // портрет (десктоп) — браузер отдаст ближайшее, кадр впишется с блюр-фоном.
    // 720×1280 вместо 1080×1920: запись всё равно 540×960, а лишние пиксели на входе
    // грузят декодирование камеры, детекцию позы и композитинг — отсюда тормоза.
    return { facingMode: { ideal: face }, width: { ideal: 720 }, height: { ideal: 1280 }, frameRate: { ideal: 30 } };
  }

  // Переключение фронт/тыл прямо во время замера: гасим текущий поток и берём другой.
  async function switchCamera() {
    const next = facingRef.current === 'user' ? 'environment' : 'user';
    const prev = facingRef.current;
    facingRef.current = next; setFacing(next);
    smoothRef.current = {};   // сброс сглаживания — иначе скелет «прыгает» со старых координат
    try {
      if (streamRef.current) { streamRef.current.getTracks().forEach(t => t.stop()); streamRef.current = null; }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraints(kindRef.current, next), audio: false,
      });
      streamRef.current = stream;
      const v = videoRef.current!;
      v.srcObject = stream;
      await v.play();
    } catch {
      // Откатываемся, если у устройства нет второй камеры
      facingRef.current = prev; setFacing(prev);
      setError('Не удалось переключить камеру — возможно, на устройстве только одна.');
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: videoConstraints(kindRef.current, prev), audio: false });
        streamRef.current = stream;
        const v = videoRef.current!; v.srcObject = stream; await v.play();
      } catch { /* ok */ }
    }
  }

  const loadRecords = () => { api.lmRecords().then(setRecords).catch(() => {}); };
  const loadMeta = () => {
    api.lmPrices().then(p => { setPrices(p.prices); setCoins(p.coins); setFreeAvailable(p.free_available); }).catch(() => {});
    api.lmWeekly().then(setWeekly).catch(() => {});
    api.lmMobilityIndex().then(setMobIdx).catch(() => {});
    api.lmCombine().then(setCombine).catch(() => {});
  };
  useEffect(() => {
    loadMeta();
    loadRecords();
    setReady(true);
    // Рост атлета для масштаба пиксели→метры в режиме «Штанга» + признак тренера/админа
    api.me().then(u => {
      if (u.height && u.height > 80) heightRef.current = u.height;
      setIsStaff(!!(u as any).is_admin || (u as any).role === 'trainer' || (u as any).role === 'admin');
    }).catch(() => {}).finally(() => setMeLoaded(true));
    // Фоновая предзагрузка модели ИИ — чтобы при выборе замера она была готова
    if (!hasDetector()) {
      ensureDetector().then(() => { setModelReady(true); setModel3D(detectorIs3D()); }).catch(() => setModelReady(false));
    }
    return () => stopSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (showTrend) api.lmMobilityTrend(trendPeriod).then(r => setTrend(r.points)).catch(() => {});
  }, [showTrend, trendPeriod]);

  // Дашборд прогресса: при раскрытии тянем динамику по всем замерам с историей.
  useEffect(() => {
    if (!showProgress) return;
    const keys = Object.keys(records);
    if (!keys.length) return;
    Promise.all(keys.map(k =>
      api.lmProgress(k).then(pts => [k, pts] as const).catch(() => [k, []] as const)
    )).then(pairs => {
      const map: Record<string, { value: number; created_at: string | null }[]> = {};
      for (const [k, pts] of pairs) if (pts.length) map[k] = pts as any;
      setProgAll(map);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showProgress]);

  // Запросить старт замера — сперва подтверждение оплаты
  function requestStart(kind: Kind, key: string, level?: DribLevel) {
    setError('');
    // Без веса нет ни мощности, ни тоннажа — не даём стартовать с нулём.
    if (kind === 'barbell' && (!barWeight || barWeight <= 0)) {
      setError('Укажи вес штанги (кг) — без него мощность и тоннаж не посчитать.');
      return;
    }
    setPending({ kind, key, level });
  }

  // Картинка результата для шаринга в Telegram
  function buildShareImage(r: any): string {
    const cv = document.createElement('canvas');
    cv.width = 640; cv.height = 400;
    const x = cv.getContext('2d')!;
    const g = x.createLinearGradient(0, 0, 640, 400);
    g.addColorStop(0, '#1b2440'); g.addColorStop(1, '#0c1020');
    x.fillStyle = g; x.fillRect(0, 0, 640, 400);
    x.fillStyle = '#00C8F0'; x.font = 'bold 26px sans-serif';
    x.fillText('ASA Academy · Лайв замеры', 36, 56);
    let title = ''; let big = ''; let sub = '';
    if (r.kind === 'dribble') { title = '🏒 Дриблинг'; big = `${r.hits}`; sub = `попаданий · точность ${r.accuracy}%`; }
    else if (r.kind === 'mobility') { title = r.label || 'Мобильность'; big = `${r.maxV}°`; sub = `цель ${r.target}° · ${r.quality}%`; }
    else { title = (EXERCISES.find(e => e.key === r.exercise)?.label || 'Упражнение'); big = r.exercise === 'plank' ? `${r.duration_sec}с` : `${r.reps}`; sub = r.exercise === 'plank' ? 'удержание' : 'повторений'; }
    x.fillStyle = '#fff'; x.font = 'bold 34px sans-serif'; x.fillText(title, 36, 130);
    x.fillStyle = '#FFB800'; x.font = 'bold 120px sans-serif'; x.fillText(big, 36, 260);
    x.fillStyle = '#aab2c2'; x.font = '24px sans-serif'; x.fillText(sub, 36, 305);
    if (r.grade) {
      x.fillStyle = '#00DC78'; x.font = 'bold 30px sans-serif'; x.fillText(`Оценка: ${r.grade}`, 36, 360);
    }
    return cv.toDataURL('image/png');
  }

  async function shareResult() {
    if (!result || sharing) return;
    setSharing(true); setShareMsg('');
    try {
      const img = buildShareImage(result);
      await api.lmShare(img, 'Мой результат в ASA Academy 💪');
      setShareMsg('Отправлено в Telegram — можешь переслать друзьям 📲');
    } catch (e: any) { setShareMsg(e.message || 'Не удалось отправить'); }
    finally { setSharing(false); }
  }

  async function confirmStart() {
    if (!pending) return;
    const p = pending;
    setPending(null);              // окно оплаты закрываем сразу — не «зависает» на экране
    setCharging(true); setError('');
    try {
      // Сначала запускаем камеру/модель и ТОЛЬКО при успехе списываем монеты —
      // иначе при отказе в доступе к камере игрок платил бы впустую.
      if (p.kind === 'dribble') await startDribble((p.level || 'medium'));
      else await start(p.key, p.kind);
      if (!streamRef.current) { setCharging(false); return; }  // камера не запустилась — без списания
      const r = await api.lmCharge(p.kind);
      setCoins(r.coins);
      if (r.free) setFreeAvailable(false);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setCharging(false);
    }
  }

  // Зафиксировать результат как возможный рекорд и подтянуть прогресс
  async function afterSession(exercise: string, metric: number) {
    const prevBest = records[exercise] ?? -1;
    setIsRecord(metric > prevBest && prevBest >= 0);
    loadRecords();
    loadMeta();
    try { setProgress(await api.lmProgress(exercise)); } catch { setProgress([]); }
  }

  function stopSession() {
    cancelAnimationFrame(rafRef.current);
    if (recordingRef.current) {
      recordingRef.current = false;
      try { if (mediaRecRef.current && mediaRecRef.current.state !== 'inactive') mediaRecRef.current.stop(); } catch { /* ok */ }
    }
    if (streamRef.current) { streamRef.current.getTracks().forEach(t => t.stop()); streamRef.current = null; }
    try { (window as any).speechSynthesis?.cancel(); } catch { /* ok */ }
  }

  // Живой график сигнала для всех замеров (упражнения — глубина/фаза, мобильность —
  // угол). Пишем в ref каждый кадр, в React-состояние — не чаще ~7 раз/сек.
  function pushGraph(v: number) {
    const a = graphRef.current;
    a.push(v); if (a.length > 80) a.shift();
    const now = Date.now();
    if (now - graphTsRef.current > 140) { graphTsRef.current = now; setGraphData(a.slice()); }
  }

  // ── Запуск pose-сессии (упражнение или мобильность) ──
  async function start(key: string, kind: Kind) {
    if (startingRef.current || streamRef.current) return;  // не запрашивать камеру повторно
    startingRef.current = true;
    setExercise(key); setError(''); showCue(''); setReps(0); setTimer(0); setMobVal(0); setMobMax(0);
    kindRef.current = kind;
    smoothRef.current = {};   // сброс сглаживания на новый замер
    graphRef.current = []; graphTsRef.current = 0; setGraphData([]);   // сброс живого графика
    stateRef.current = {
      contracted: false, reps: 0, good: 0, bad: 0, amps: [], faults: {},
      startTs: Date.now(), goodFrames: 0, totalFrames: 0,
      sigMin: Infinity, sigMax: -Infinity, peakSig: 0, calibFrames: 0, faultThisRep: '',
      mobMax: 0, baseRot: 0, exKey: key,
      // Антифрод от дрожания/махов руками: тайминги фаз повтора
      contractStartTs: 0, contractFrames: 0, lastRepTs: 0,
      // Темпоральная фильтрация сигнала повтора (Шаг 3): медиана из 3 + EMA,
      // чтобы одиночные всплески/дрожание у порога не давали ложных срабатываний.
      sigRaw3: [], sigF: null,
      // Персональная калибровка (Шаг 6): личная амплитуда с прошлых замеров +
      // лучшая глубина в этой сессии (для адаптивной оценки «глубоко/мелко»).
      romRef: romLoad(key), bestDepth: 0,
      // Детект асимметрии L/R (Шаг 7): мин. угол каждой стороны за повтор +
      // накопленные знаковые разницы (право−лево) по всем повторам.
      lMin: 999, rMin: 999, asym: [],
      // Поповторный лог (Шаг 8): по каждому повтору глубина/качество/ошибка/темп
      // для таймлайна разбора в результате.
      repLog: [],
      // Гейт честного повтора: между повторами (и перед первым) рабочий сустав
      // должен ПОЛНОСТЬЮ выпрямиться (≥150°) — полуповторы не накручивают счёт.
      needExt: true,
    };
    // Состояние анализа штанги (VBT)
    barRef.current = {
      lastY: null, lastTs: 0, dir: 0, phaseStartTs: 0,
      path: [], jv: {}, jvPrev: {},   // Lift-стиль: путь грифа и скорости суставов
      jvHist: { hip: [], knee: [], shoulder: [], elbow: [] },
      reps: 0, peakVel: 0, table: [], conVelSamples: [], maxConVel: 0, descTs: 0,
      // Антифрод: ширина хвата (EMA), счётчик «не похоже на штангу», амплитуды фаз,
      // точки начала фаз и дебаунс между повторами.
      gripW: null, badBar: 0, tl: 0, descY: null, conStartY: null, eccRom: 0, lastRepTs: 0,
    };
    barWeightRef.current = barWeight;
    if (kind === 'barbell') {
      setBarLive({ reps: 0, vel: 0, meanVel: 0, peakVel: 0, power: 0, tonnage: 0,
        radar: { move: 0, form: 0, str: 0, pwr: 0, cons: 0 }, table: [],
        jvHist: { hip: [], knee: [], shoulder: [], elbow: [] } });
      setRecMsg('');
    }
    setPhase('active');
    setStatus(hasDetector() ? 'Запрашиваем камеру…' : 'Загружаем модель…');
    try {
      // Детектор кэшируется: первый раз грузится, дальше — мгновенно
      detectorRef.current = await ensureDetector();
      setModel3D(detectorIs3D());
      setStatus('Запрашиваем камеру…');
      // Дефолт: штанга — задняя камера, остальное — фронтальная. Дальше можно переключить.
      const defFace: 'user' | 'environment' = kind === 'barbell' ? 'environment' : 'user';
      facingRef.current = defFace; setFacing(defFace);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraints(kind, defFace),
        audio: false,
      });
      streamRef.current = stream;
      const v = videoRef.current!;
      v.srcObject = stream;
      await v.play();
      setStatus('Прогрев модели…');
      try { await detectorRef.current.estimatePoses(v, { flipHorizontal: false }); } catch { /* ok */ }
      setStatus('');
      showCue(kind === 'barbell'
        ? 'Поставь телефон сбоку, чтобы было видно тебя и штангу целиком'
        : kind === 'mobility' ? 'Встань так, чтобы тело было в кадре'
        : 'Наведи камеру так, чтобы было видно всё тело');
      loop();
    } catch (e: any) {
      setError(e?.name === 'NotAllowedError'
        ? 'Доступ к камере не разрешён. Разреши камеру и попробуй снова.'
        : (e?.message || 'Не удалось запустить камеру/модель. Проверь интернет и попробуй ещё раз.'));
      setStatus('');
      stopSession();
      setPhase('select');  // возвращаем на выбор, чтобы можно было повторить
    } finally {
      startingRef.current = false;
    }
  }

  async function loop() {
    const v = videoRef.current, c = canvasRef.current, det = detectorRef.current;
    if (!v || !c || !det) return;
    // Кадры без данных (переворот камеры, пауза потока) просто пропускаем —
    // это не сбой модели, счётчик ошибок не трогаем.
    if (!v.videoWidth || v.readyState < 2) { rafRef.current = requestAnimationFrame(loop); return; }
    if (c.width !== v.videoWidth) { c.width = v.videoWidth; c.height = v.videoHeight; }
    try {
      // timestamp (мс) нужен встроенному сглаживанию детектора (One-Euro фильтр)
      const poses = await det.estimatePoses(v, { flipHorizontal: false }, performance.now());
      const ctx = c.getContext('2d')!;
      ctx.clearRect(0, 0, c.width, c.height);
      if (poses && poses[0]) {
        smoothPose(poses[0]);            // EMA-сглаживание точек до отрисовки и анализа
        drawSkeleton(ctx, poses[0]);
        if (kindRef.current === 'mobility') analyzeMobility(poses[0]);
        else if (kindRef.current === 'barbell') { analyzeBarbell(poses[0]); drawBarPath(ctx); drawJointVel(ctx, poses[0], barRef.current.jv); }
        else { analyze(poses[0]); drawJointVel(ctx, poses[0], stateRef.current.jv); }
      }
      // Запись замера: композ видео+скелет/оверлей на офскрин-холст (любой режим)
      if (recordingRef.current) compositeRec(v, poses && poses[0]);
      failRef.current = 0;  // кадр обработан — сбрасываем счётчик сбоев
    } catch {
      // Кадр пропускаем. Если детектор падает много кадров ПОДРЯД (например, WASM
      // MediaPipe не работает в этом WebView) — один раз пересобираем детектор на
      // запасном рантайме, чтобы замер не «завис» молча.
      failRef.current++;
      if (failRef.current === 45 && !rebuildingRef.current) {
        rebuildingRef.current = true;
        resetDetector();
        setStatus('Переключаем модель…');
        ensureDetector()
          .then(d => { detectorRef.current = d; setModel3D(detectorIs3D()); setStatus(''); })
          .catch(() => setError('Модель распознавания не запустилась — перезапусти замер.'))
          .finally(() => { rebuildingRef.current = false; failRef.current = 0; });
      }
    }
    setTimer(Math.floor((Date.now() - stateRef.current.startTs) / 1000));
    rafRef.current = requestAnimationFrame(loop);
  }

  // EMA-сглаживание ключевых точек прямо в объекте pose (его дальше рисуют и анализируют).
  // На уверенных точках плавно подтягиваем к новому положению; на слабых (score<0.3)
  // оставляем прошлую сглаженную позицию — это гасит «прыжки» и зацепы за фон.
  function smoothPose(pose: any) {
    const SM = smoothRef.current;
    // Детектор уже сглаживает (enableSmoothing). Здесь — только лёгкое дополнительное
    // сглаживание + защита от «телепортов»/перекрытий, чтобы не копить задержку.
    const A = 0.35;
    // Масштаб тела (плечи↔бёдра) для порога «телепорта»: точку, скакнувшую слишком
    // далеко за 1 кадр, считаем шумом/зацепом за фон и притягиваем к прошлой мягко.
    const sh = pose.keypoints.find((p: any) => p.name === 'left_shoulder');
    const hp = pose.keypoints.find((p: any) => p.name === 'left_hip');
    const scale = (sh && hp) ? Math.hypot(sh.x - hp.x, sh.y - hp.y) : 120;
    const maxJump = Math.max(60, scale * 1.2);
    for (const k of pose.keypoints) {
      const nm = k.name || k.part;
      if (!nm) continue;
      const prev = SM[nm];
      if (k.score >= 0.35) {
        if (prev) {
          const far = Math.hypot(k.x - prev.x, k.y - prev.y) > maxJump;
          const a = far ? 0.9 : A;  // резкий скачок → почти игнорируем новый шум
          k.x = SM[nm].x = a * prev.x + (1 - a) * k.x;
          k.y = SM[nm].y = a * prev.y + (1 - a) * k.y;
        } else {
          SM[nm] = { x: k.x, y: k.y };
        }
      } else if (prev) {
        // слабая точка — держим прошлую сглаженную, не доверяем шуму
        k.x = prev.x; k.y = prev.y;
      }
    }
  }

  // Сегменты скелета, которые подсвечиваем цветом в зависимости от угла —
  // для каждого теста мобильности своя «рабочая» часть тела.
  const MOB_SEGMENTS: Record<string, string[][]> = {
    mob_sidebend: [['left_shoulder', 'left_hip'], ['right_shoulder', 'right_hip']],
    mob_rotation: [['left_shoulder', 'right_shoulder']],
    mob_shoulder: [['left_shoulder', 'left_elbow'], ['left_elbow', 'left_wrist'],
                   ['right_shoulder', 'right_elbow'], ['right_elbow', 'right_wrist']],
    mob_forwardbend: [['left_shoulder', 'left_hip'], ['right_shoulder', 'right_hip'],
                      ['left_hip', 'left_knee'], ['right_hip', 'right_knee']],
    mob_hip: [['left_hip', 'left_knee'], ['left_knee', 'left_ankle'],
              ['right_hip', 'right_knee'], ['right_knee', 'right_ankle']],
    mob_neck: [['nose', 'left_shoulder'], ['nose', 'right_shoulder']],
  };

  // ratio 0→красный, 0.5→жёлтый, 1→зелёный (плавный переход по оттенку).
  function angleColor(ratio: number): string {
    const r = Math.max(0, Math.min(1, ratio));
    return `hsl(${Math.round(r * 120)}, 95%, 55%)`;
  }

  function drawSkeleton(ctx: CanvasRenderingContext2D, pose: any) {
    const pairs = [
      ['left_shoulder', 'right_shoulder'], ['left_shoulder', 'left_elbow'], ['left_elbow', 'left_wrist'],
      ['right_shoulder', 'right_elbow'], ['right_elbow', 'right_wrist'],
      ['left_shoulder', 'left_hip'], ['right_shoulder', 'right_hip'], ['left_hip', 'right_hip'],
      ['left_hip', 'left_knee'], ['left_knee', 'left_ankle'], ['right_hip', 'right_knee'], ['right_knee', 'right_ankle'],
    ];

    const s = stateRef.current;
    const mobMode = kindRef.current === 'mobility';
    const exMode = kindRef.current === 'exercise' || kindRef.current === 'barbell';
    let hiSet: Set<string> | null = null;
    let hiColor = '#00E0FF';
    let hiVal: number | null = null;
    let hiTarget = 60;
    if (mobMode) {
      const segs = MOB_SEGMENTS[s.exKey as string] || [];
      hiSet = new Set(segs.map(([a, b]) => `${a}|${b}`));
      const val = mobilityValue(pose, s.exKey as Mob, s);
      hiTarget = MOBILITY.find(m => m.key === s.exKey)?.target || 60;
      if (val != null) { hiColor = angleColor(val / hiTarget); hiVal = val; }
    }

    // ── Живые градусы для упражнений/штанги: рабочие «кости» красятся по углу ──
    // Красный = плохая позиция, зелёный = хорошая. Правила:
    //  · планка: линия корпуса 155–195° = зелёная, иначе красная (провис/таз);
    //  · отжимания/подтягивания/штанга: локоть; приседания: колено. Выпрямлен
    //    (≥155°) = нейтральный циан; в движении цвет плавно идёт от красного к
    //    зелёному по мере приближения к ПОЛНОЙ амплитуде — «доведи до зелёного».
    const exSeg: Record<string, string> = {};
    let exLabel: { x: number; y: number; text: string; sub: string; color: string } | null = null;
    if (exMode) {
      const ex = (s.exKey || 'pushups') as string;
      const isPlank = ex === 'plank';
      if (isPlank) {
        const body = bothAngle(pose, 'shoulder', 'hip', 'knee');
        const ok = body != null && body >= 155 && body <= 195;
        const color = body == null ? '#00E0FF' : ok ? 'hsl(120, 95%, 55%)' : 'hsl(0, 95%, 55%)';
        for (const [a, b] of [['left_shoulder', 'left_hip'], ['right_shoulder', 'right_hip'],
                              ['left_hip', 'left_knee'], ['right_hip', 'right_knee']]) {
          exSeg[`${a}|${b}`] = color;
        }
        const hipPt = avgPt(pose, ['left_hip', 'right_hip']);
        if (hipPt && body != null) {
          exLabel = { x: hipPt.x, y: hipPt.y, text: `${Math.round(body)}°`,
            sub: ok ? 'корпус ровный ✓' : body < 155 ? 'не провисай' : 'опусти таз', color };
        }
      } else {
        const chain: [string, string, string] =
          ex === 'squats' ? ['hip', 'knee', 'ankle'] : ['shoulder', 'elbow', 'wrist'];
        const target = ex === 'squats' ? 95 : 90;    // угол полной амплитуды
        const colorOf = (ang: number | null): string => {
          if (ang == null) return 'rgba(0,224,255,0.9)';
          if (ang >= 155) return '#00E0FF';           // выпрямлен — нейтрально
          return angleColor(Math.max(0, Math.min(1, (155 - ang) / (155 - target))));
        };
        for (const side of ['left', 'right']) {
          const ang = sideAngle(pose, side, chain[0], chain[1], chain[2]);
          const color = colorOf(ang);
          exSeg[`${side}_${chain[0]}|${side}_${chain[1]}`] = color;
          exSeg[`${side}_${chain[1]}|${side}_${chain[2]}`] = color;
        }
        const ja = bothAngle(pose, chain[0], chain[1], chain[2]);
        const jointPt = avgPt(pose, [`left_${chain[1]}`, `right_${chain[1]}`]);
        if (ja != null && jointPt) {
          exLabel = { x: jointPt.x, y: jointPt.y, text: `${Math.round(ja)}°`,
            sub: ja >= 155 ? 'выпрямлен ✓' : ja <= target + 10 ? 'полная амплитуда 🔥' : `цель ≤${target}°`,
            color: colorOf(ja) };
        }
      }
    }

    const drawLine = (a: string, b: string, color: string, w: number, glow: boolean) => {
      const ka = kp(pose, a), kb = kp(pose, b);
      if (!ka || !kb) return;
      ctx.save();
      if (glow) { ctx.shadowColor = color; ctx.shadowBlur = 14; }
      ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(ka.x, ka.y); ctx.lineTo(kb.x, kb.y); ctx.stroke();
      ctx.restore();
    };

    // База: активные сегменты — цветом угла (с подсветкой), остальные приглушены.
    for (const [a, b] of pairs) {
      if (mobMode && hiSet) {
        const isHi = hiSet.has(`${a}|${b}`) || hiSet.has(`${b}|${a}`);
        if (isHi) drawLine(a, b, hiColor, 6, true);
        else drawLine(a, b, 'rgba(255,255,255,0.28)', 2, false);
      } else if (exMode) {
        const segColor = exSeg[`${a}|${b}`] || exSeg[`${b}|${a}`];
        if (segColor) drawLine(a, b, segColor, 6, true);
        else drawLine(a, b, 'rgba(0,224,255,0.45)', 2.5, false);
      } else {
        drawLine(a, b, '#00E0FF', 3, false);
      }
    }
    // Линия шеи (нос → плечи) рисуется только для теста шеи — её нет в базовых pairs.
    if (mobMode && hiSet) {
      for (const seg of MOB_SEGMENTS[s.exKey as string] || []) {
        if (seg[0] === 'nose') drawLine(seg[0], seg[1], hiColor, 6, true);
      }
    }

    ctx.fillStyle = '#FFB800';
    for (const k of pose.keypoints) if (k.score > 0.3) { ctx.beginPath(); ctx.arc(k.x, k.y, 4, 0, 7); ctx.fill(); }

    // Градусы прямо на камере у рабочего сегмента (для тестов мобильности).
    if (mobMode && hiVal != null) {
      const segs = MOB_SEGMENTS[s.exKey as string] || [];
      const seg = segs[0];
      const ka = seg && kp(pose, seg[0]);
      const kb = seg && kp(pose, seg[1]);
      if (ka && kb) {
        const mx = (ka.x + kb.x) / 2, my = (ka.y + kb.y) / 2;
        const label = `${Math.round(hiVal)}°`;
        ctx.save();
        ctx.font = '900 26px sans-serif';
        const w = ctx.measureText(label).width;
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.beginPath();
        const rx = mx + 14, ry = my - 14;
        const cx2 = ctx as any;
        if (cx2.roundRect) cx2.roundRect(rx - 6, ry - 22, w + 12, 30, 8);
        else ctx.rect(rx - 6, ry - 22, w + 12, 30);
        ctx.fill();
        ctx.fillStyle = hiColor;
        ctx.textBaseline = 'middle';
        ctx.fillText(label, rx, ry - 7);
        // маленькая подпись цели
        ctx.font = '700 11px sans-serif';
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fillText(`цель ${hiTarget}°`, rx, ry + 12);
        ctx.restore();
      }
    }

    // Живые градусы у рабочего сустава (упражнения/штанга): значение + подсказка.
    // Пишутся и в запись видео — скелетный холст композитится в ролик.
    if (exMode && exLabel) {
      ctx.save();
      ctx.font = '900 26px sans-serif';
      const w = ctx.measureText(exLabel.text).width;
      const rx = exLabel.x + 16, ry = exLabel.y - 14;
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.beginPath();
      const cx2 = ctx as any;
      if (cx2.roundRect) cx2.roundRect(rx - 6, ry - 22, Math.max(w, 92) + 12, 32, 8);
      else ctx.rect(rx - 6, ry - 22, Math.max(w, 92) + 12, 32);
      ctx.fill();
      ctx.fillStyle = exLabel.color;
      ctx.textBaseline = 'middle';
      ctx.fillText(exLabel.text, rx, ry - 6);
      ctx.font = '700 11px sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.fillText(exLabel.sub, rx, ry + 13);
      ctx.restore();
    }
  }

  function addFault(f: string) {
    const s = stateRef.current; s.faults[f] = (s.faults[f] || 0) + 1;
  }

  // Троттлинг подсказок: держим каждую минимум ~1.4с, чтобы успевать прочитать.
  // Важные (повтор засчитан, темп, ошибки техники) показываем сразу.
  function showCue(text: string) {
    const now = Date.now();
    if (text === lastCueRef.current) return;
    const important = text === ''
      || /повтор|хорош|отличн|готов|быстр|медленн|держи планк|засчит|глубже|подбородок|ровно|не проваливай|таз|спину/i.test(text);
    if (!important && now - cueTsRef.current < 1400) return;
    lastCueRef.current = text; cueTsRef.current = now; setCue(text);
  }

  function speak(text: string) {
    if (!voiceRef.current) return;
    const synth = (window as any).speechSynthesis;
    if (!synth) return;
    const now = Date.now();
    if (now - lastSpeakRef.current < 700) return;
    lastSpeakRef.current = now;
    try {
      synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ru-RU'; u.rate = 1.05;
      synth.speak(u);
    } catch { /* tts недоступен */ }
  }

  // ── Анализ мобильности: ловим максимальный угол/значение ──
  function analyzeMobility(pose: any) {
    const s = stateRef.current;
    if (!isHumanPose(pose)) { showCue('Не вижу человека целиком — встань в кадр, убери лишние предметы'); return; }
    if (!bodyVisible(pose)) { showCue('Встань так, чтобы тело было в кадре'); return; }
    // exKey берём из ref (state.exKey), а не из React-state exercise — иначе в
    // замороженном цикле кадров всегда читался бы предыдущий тест/упражнение.
    const val = mobilityValue(pose, s.exKey as Mob, s);
    if (val == null) { showCue('Встань так, чтобы плечи и таз были в кадре'); return; }
    setMobVal(Math.round(val));
    if (val > s.mobMax) { s.mobMax = val; setMobMax(Math.round(val)); }
    const target = MOBILITY.find(m => m.key === s.exKey)?.target || 60;
    pushGraph(Math.max(0, Math.min(1, val / (target || 60))));   // живой график угла
    showCue(val >= target * 0.9 ? 'Отлично, держи!' : 'Тянись дальше…');
  }

  function analyze(pose: any) {
    const s = stateRef.current;
    // ВАЖНО: упражнение берём из ref (s.exKey), а не из React-state exercise —
    // цикл кадров «заморожен» на старом значении, из-за чего любое упражнение
    // распознавалось как отжимания. Теперь подтягивания/приседания/планка читаются верно.
    const ex = (s.exKey || exercise) as Ex;

    if (!isHumanPose(pose)) { showCue('Не вижу человека целиком — встань в кадр, убери лишние предметы'); return; }
    if (!bodyVisible(pose)) { showCue('Наведи камеру так, чтобы было видно всё тело'); return; }
    if (!bodyConfident(pose)) { showCue('Подойди ближе — тело распознаётся нечётко'); return; }
    s.totalFrames++;

    // Скорость по суставам (Lift-стиль) и для обычных упражнений. Масштаб пиксели→
    // метры берём по ДЛИНЕ тела (нос↔голеностоп, hypot) — работает при любом ракурсе
    // (и стоя, и в упоре лёжа). Значение приблизительное, но информативное.
    {
      const head = kp(pose, 'nose') || avgPt(pose, ['left_eye', 'right_eye']) || avgPt(pose, ['left_shoulder', 'right_shoulder']);
      const ankle = avgPt(pose, ['left_ankle', 'right_ankle']) || avgPt(pose, ['left_knee', 'right_knee']);
      const pxLen = (head && ankle) ? Math.hypot(ankle.x - head.x, ankle.y - head.y) : 0;
      const mpp = pxLen > 40 ? (heightRef.current / 100 * 0.9) / pxLen : (s.mpp || 0.004);
      s.mpp = mpp;
      const nowT = performance.now();
      const dtT = s.jvTs ? (nowT - s.jvTs) / 1000 : 0; s.jvTs = nowT;
      s.jv = s.jv || {}; s.jvPrev = s.jvPrev || {};
      const JVX: [string, string[]][] = [['hip', ['left_hip', 'right_hip']], ['knee', ['left_knee', 'right_knee']], ['shoulder', ['left_shoulder', 'right_shoulder']], ['elbow', ['left_elbow', 'right_elbow']]];
      for (const [k, names] of JVX) {
        const p = avgPt(pose, names); if (!p) continue;
        const pr = s.jvPrev[k];
        if (pr && dtT > 0 && dtT < 0.5) {
          const vv = Math.hypot(p.x - pr.x, p.y - pr.y) * mpp / dtT;
          s.jv[k] = (s.jv[k] == null) ? vv : s.jv[k] * 0.6 + vv * 0.4;
        }
        s.jvPrev[k] = { x: p.x, y: p.y };
      }
    }

    // Шаг 4: до первого повтора ведём по установке камеры (кадрирование/дистанция/
    // центровка). Как только всё ок — разово подтверждаем «Камера настроена» и не
    // мешаем дальше (в процессе подхода framing не блокирует счёт).
    const cv = canvasRef.current;
    if (cv && !s.contracted && s.reps === 0 && !s.setupOk) {
      const setup = setupHint(pose, cv.width, cv.height, ex);
      if (!setup.ready) { showCue(setup.msg); return; }
      s.setupOk = true;
      showCue('Камера настроена — можно начинать');
    }

    // Шаг 11: автоопределение упражнения до первого повтора. Уверенно (10 кадров
    // подряд) переключаем между приседаниями и подтягиваниями, если выбрано не то —
    // тогда счёт и техника считаются корректно. Горизонтальные не трогаем.
    if (s.reps === 0 && !s.contracted && (ex === 'squats' || ex === 'pullups')) {
      const det = detectEx(pose);
      if (det === 'squats' || det === 'pullups') {
        if (det === s.detLast) s.detVotes = (s.detVotes || 0) + 1;
        else { s.detLast = det; s.detVotes = 1; }
        if (det !== ex && s.detVotes >= 10) {
          s.exKey = det; setExercise(det);
          // сброс калибровки/фильтра под новое упражнение
          s.sigMin = Infinity; s.sigMax = -Infinity; s.calibFrames = 0;
          s.sigF = null; s.sigRaw3 = []; s.romRef = romLoad(det);
          showCue(`Определено: ${det === 'squats' ? 'приседания' : 'подтягивания'} — переключил`);
          return;
        }
      }
    }

    if (ex === 'plank') {
      const body = bothAngle(pose, 'shoulder', 'hip', 'knee');
      let ok = true;
      if (body != null) {
        // живой график ровности корпуса: 1.0 = идеальная линия (~175°)
        pushGraph(Math.max(0, Math.min(1, 1 - Math.abs(body - 175) / 40)));
        if (body < 155) { showCue('Не провисай — держи корпус ровно'); addFault('Провис корпуса'); ok = false; }
        else if (body > 195) { showCue('Не поднимай таз слишком высоко'); addFault('Таз высоко'); ok = false; }
        else showCue('Хорошо! Держи планку');
      }
      if (ok) s.goodFrames++;
      return;
    }

    // Проверка исходной позы: отжимания — корпус горизонтально (упор лёжа),
    // приседания/подтягивания — вертикально (стоя). Иначе махи руками стоя
    // не должны считаться за отжимания.
    const horiz = torsoHorizontal(pose);
    if (ex === 'pushups' && horiz === false) {
      showCue('Прими упор лёжа — камера сбоку, корпус горизонтально');
      return;
    }
    if ((ex === 'squats' || ex === 'pullups') && horiz === true) {
      showCue('Встань вертикально в кадр');
      return;
    }

    const sigRaw = repSignal(pose, ex);
    if (sigRaw == null) { showCue('Встань так, чтобы плечи и таз были в кадре'); return; }

    // ── Шаг 3: темпоральная фильтрация сигнала ──
    // 1) медиана из последних 3 сырых значений — убивает одиночные выбросы
    //    (кадр, где точка дёрнулась); 2) EMA поверх медианы — плавная кривая
    //    без задержки. Все пороги/калибровка работают по отфильтрованному sig.
    const buf = s.sigRaw3 as number[];
    buf.push(sigRaw); if (buf.length > 3) buf.shift();
    const med = [...buf].sort((a, b) => a - b)[Math.floor(buf.length / 2)];
    s.sigF = (s.sigF == null) ? med : (0.5 * s.sigF + 0.5 * med);
    const sig = s.sigF as number;

    s.sigMin = Math.min(s.sigMin, sig);
    s.sigMax = Math.max(s.sigMax, sig);
    s.calibFrames++;
    const range = s.sigMax - s.sigMin;
    // живой график фазы повтора: 0 = верх (исходное), 1 = нижняя точка
    pushGraph(range > 0.05 ? Math.max(0, Math.min(1, (sig - s.sigMin) / range)) : 0.5);
    // Шаг 6: гейт амплитуды подстраивается под ЛИЧНУЮ ROM с прошлых замеров.
    // Если знаем личную амплитуду — стартуем, как только достигнуто ~65% от неё
    // (но не ниже жёсткого пола 0.15 и не выше дефолта 0.22). Это ускоряет
    // надёжный старт и не отсекает людей с меньшей нормированной амплитудой.
    const rangeGate = s.romRef > 0
      ? Math.max(0.15, Math.min(0.22, s.romRef * 0.65))
      : 0.22;
    if (s.calibFrames < 6 || range < rangeGate) {
      showCue(ex === 'pullups' ? 'Исходное положение — вис на прямых руках' : 'Исходное положение — выпрямись');
      return;
    }

    const lowGate = s.sigMin + range * 0.65;
    const highGate = s.sigMin + range * 0.35;

    if (!s.contracted) {
      // Гейт честного повтора: пока сустав не выпрямился после прошлого повтора,
      // новое сокращение НЕ засчитывается. Полуповторы («качание» в середине
      // амплитуды) перестают накручивать счёт — считается только полная работа.
      if (s.needExt) {
        const jaExt = repJointAngle(pose, ex);
        if (jaExt == null || jaExt >= 150) {
          s.needExt = false;             // выпрямился (или сустав не виден — не мешаем)
        } else if (sig >= lowGate) {
          showCue(ex === 'pushups' ? 'Выпрямляй руки полностью — иначе повтор не считается'
            : ex === 'pullups' ? 'Опускайся до прямых рук — иначе повтор не считается'
            : 'Вставай полностью — иначе повтор не считается');
          return;
        }
      }
      if (sig >= lowGate && !s.needExt) {
        s.contracted = true; s.peakSig = sig; s.faultThisRep = '';
        s.contractStartTs = Date.now(); s.contractFrames = 0; s.jointMin = 999;
        s.jaF = null;                 // EMA угла сустава — с нуля на каждый повтор
        s.lMin = 999; s.rMin = 999;   // сброс углов сторон на новый повтор
        s.peakTs = s.contractStartTs;  // Шаг 9: момент нижней точки (пик сигнала)
        // Шаг 5: голосовая команда на старте рабочей фазы (реальный коучинг).
        speak(ex === 'pushups' ? 'Опускайся' : ex === 'squats' ? 'Садись' : 'Тянись');
        if (ex === 'pushups') {
          const back = bothAngle(pose, 'shoulder', 'hip', 'knee');
          if (back != null && back < 150) { s.faultThisRep = 'Спина прогнута'; showCue('Держи спину ровно'); }
          else if (back != null && back > 205) { s.faultThisRep = 'Таз высоко'; showCue('Не поднимай таз'); }
          else showCue('Глубже!');
        } else if (ex === 'pullups') {
          showCue('Подбородок выше!');
        } else {
          showCue('Глубже!');
        }
      }
    } else {
      // Шаг 9: обновляем момент нижней точки при каждом новом пике сигнала —
      // так делим фазу на эксцентрику (до пика) и концентрику (после пика).
      if (sig > s.peakSig) { s.peakSig = sig; s.peakTs = Date.now(); }
      s.contractFrames++;
      // Угол рабочего сустава — тоже сглаживаем EMA, чтобы одиночный выброс угла
      // не «подтвердил» ложный повтор. jointMin считаем по сглаженному углу.
      const _ja = repJointAngle(pose, ex);
      if (_ja != null) {
        s.jaF = (s.jaF == null) ? _ja : (0.5 * s.jaF + 0.5 * _ja);
        s.jointMin = Math.min(s.jointMin ?? 999, s.jaF);
      }
      // Шаг 7: минимальный угол каждой стороны за повтор (для асимметрии).
      const _jl = repJointAngleSide(pose, ex, 'left');
      const _jr = repJointAngleSide(pose, ex, 'right');
      if (_jl != null) s.lMin = Math.min(s.lMin ?? 999, _jl);
      if (_jr != null) s.rMin = Math.min(s.rMin ?? 999, _jr);
      if (sig <= highGate) {
        // Антифрод: повтор засчитывается, только если фаза удерживалась достаточно
        // долго (не мгновенный «дёрг») и прошло ≥0.5с с прошлого повтора. Это
        // отсекает ложные засчёты от дрожания камеры и махов руками.
        const now = Date.now();
        const heldLong = (now - s.contractStartTs) >= 300 && s.contractFrames >= 3;
        const debounced = (now - (s.lastRepTs || 0)) >= 500;
        const depth = (s.peakSig - s.sigMin) / (range || 1);
        // Настоящий повтор = рабочий сустав реально согнулся. Если сустав виден —
        // требуем сгибания; если перекрыт (сбоку) — требуем ГЛУБОКУЮ амплитуду (≥0.8),
        // иначе мах руками/качание корпуса не засчитывается.
        const jointMax = REP_JOINT_MAX[ex];
        const jointMeasured = (s.jointMin ?? 999) < 900;
        const jointFlexed = jointMax == null
          ? true
          : (jointMeasured ? s.jointMin <= jointMax : depth >= 0.8);
        if (!heldLong || !debounced || !jointFlexed) {
          s.contracted = false; s.peakSig = 0;
          s.needExt = true;   // после сомнительного движения — сначала выпрямись
          if (!jointFlexed) showCue(ex === 'squats' ? 'Приседай глубже — засчитываю только полноценные приседания'
            : 'Сгибай руки полноценно — мах руками/качание не считается');
          return;
        }
        s.lastRepTs = now;
        s.reps += 1;
        s.amps.push(Math.round(depth * 100));
        // Шаг 6: «глубоко» — относительно ЛИЧНОГО лучшего повтора этой сессии,
        // а не жёсткого 0.6. Первый полноценный повтор задаёт эталон, дальше
        // мелкие относительно него повторы помечаются как недоработанные.
        s.bestDepth = Math.max(s.bestDepth || 0, depth);
        const goodDepthGate = Math.max(0.55, (s.bestDepth || 0) * 0.8);
        const deepEnough = depth >= goodDepthGate;
        const good = deepEnough && !s.faultThisRep;
        // Копим личную амплитуду для следующих замеров (localStorage).
        romSave(ex, range);
        // Шаг 7: разница углов сторон за повтор (право−лево). Меньший угол =
        // глубже сгиб = сторона работает больше. Копим для итоговой оценки.
        if ((s.lMin ?? 999) < 900 && (s.rMin ?? 999) < 900) s.asym.push(s.rMin - s.lMin);
        // Темп повтора: длительность активной фазы. Слишком резко/медленно — подсказываем.
        const phaseMs = Date.now() - (s.contractStartTs || Date.now());
        const tempoMsg = phaseMs < 700 ? '⏩ Слишком быстро — контролируй движение'
          : phaseMs > 6000 ? '🐌 Слишком медленно — держи темп' : '';
        if (tempoMsg) addFault(phaseMs < 700 ? 'Темп: слишком быстро' : 'Темп: слишком медленно');
        let repFault = '';
        if (good) {
          s.good += 1;
          showCue(tempoMsg || 'Хорошее повторение 👍');
          // Каждый 5-й повтор — подбадриваем; иначе просто счёт вслух.
          const milestone = s.reps % 5 === 0;
          speak(tempoMsg ? 'Темп' : (milestone ? `${s.reps}, отлично` : String(s.reps)));
        } else {
          s.bad += 1;
          if (!deepEnough) { repFault = ex === 'pullups' ? 'Недотяг' : 'Малая глубина'; addFault(repFault); showCue(ex === 'pullups' ? 'Тянись выше' : 'Опускайся ниже'); speak(ex === 'pullups' ? 'Тянись выше' : 'Опускайся ниже'); }
          else if (s.faultThisRep) { speak(s.faultThisRep === 'Спина прогнута' ? 'Спину ровно' : 'Не поднимай таз'); }
          if (s.faultThisRep) { repFault = repFault || s.faultThisRep; addFault(s.faultThisRep); }
        }
        if (!repFault && tempoMsg) repFault = phaseMs < 700 ? 'Быстро' : 'Медленно';
        // Шаг 9: раздельный темп фаз. Эксцентрика = до нижней точки (пик сигнала),
        // концентрика = от нижней точки до завершения. Секунды с одним знаком.
        const eccMs = Math.max(0, (s.peakTs || s.contractStartTs) - s.contractStartTs);
        const conMs = Math.max(0, now - (s.peakTs || now));
        const ecc = +(eccMs / 1000).toFixed(1);
        const con = +(conMs / 1000).toFixed(1);
        // Голосовой намёк на «рывковый» подъём без контроля негатива.
        if (good && eccMs > 0 && eccMs < 250 && conMs > eccMs * 2) speak('Медленнее вниз');
        // Шаг 8: поповторный лог для таймлайна разбора.
        s.repLog.push({ i: s.reps, depth: Math.round(depth * 100), good, fault: repFault, ecc, con });
        // Шаг 10: живой детект усталости. Сравниваем текущий повтор с базой (первые
        // 3): падение глубины >20% или замедление подъёма >60% два повтора подряд →
        // предупреждаем «держи технику или заверши» (один раз за подход).
        if (s.reps >= 5 && s.repLog.length >= 4) {
          const base = s.repLog.slice(0, 3);
          const baseDepth = base.reduce((x: number, r: any) => x + r.depth, 0) / base.length;
          const baseCon = base.reduce((x: number, r: any) => x + (r.con || 0), 0) / base.length;
          const cur = s.repLog[s.repLog.length - 1];
          const depthDrop = baseDepth > 0 ? (baseDepth - cur.depth) / baseDepth : 0;
          const conRise = baseCon > 0 ? ((cur.con || 0) - baseCon) / baseCon : 0;
          s.fatigueStreak = (depthDrop > 0.2 || conRise > 0.6) ? (s.fatigueStreak || 0) + 1 : 0;
          if (s.fatigueStreak >= 2 && !s.fatigueWarned) {
            s.fatigueWarned = true;
            showCue('Заметна усталость — держи технику или заверши подход');
            speak('Держи технику');
          }
        }
        setReps(s.reps);
        s.contracted = false; s.peakSig = 0;
        s.needExt = true;   // следующий повтор — только после полного выпрямления
      }
    }
  }

  // ══ Штанга (VBT): трекинг грифа по запястьям, скорость по росту, повторы/темп ══
  function stdev(arr: number[]): number {
    if (!arr || arr.length < 2) return 0;
    const m = arr.reduce((a, c) => a + c, 0) / arr.length;
    const v = arr.reduce((a, c) => a + (c - m) * (c - m), 0) / arr.length;
    return Math.sqrt(v);
  }

  function pushBarLive() {
    const b = barRef.current;
    const w = barWeightRef.current || 0;
    // ЖИВЫЕ метрики: во время подъёма (концентрики) среднее/пик считаются из
    // ТЕКУЩЕЙ фазы — цифры тикают сразу, а не после первого засчитанного повтора.
    const conArr: number[] = (b.dir === 1 && b.conVelSamples?.length) ? b.conVelSamples : [];
    const liveMean = conArr.length ? conArr.reduce((a, c) => a + c, 0) / conArr.length : 0;
    const meanV = b.lastMeanVel || liveMean;
    const peakV = Math.max(b.peakVel || 0, b.maxConVel || 0);
    const power = Math.round(w * 9.81 * meanV);          // мощность, Вт = m·g·v
    const tonnage = Math.round(w * (b.reps || 0));        // суммарный тоннаж
    const conTimes = (b.table || []).map((t: any) => t.con);
    const form = b.table.length >= 2 ? Math.max(0, 100 - stdev(conTimes) * 60) : (b.reps ? 70 : 0);
    // CONS (стиль Lift App): консистентность подхода — насколько ровная скорость
    // от повтора к повтору. Малый разброс скорости → высокий балл.
    const velList = (b.table || []).map((t: any) => t.vel);
    const consVal = b.table.length >= 2 ? Math.max(0, 100 - stdev(velList) * 180) : (b.reps ? 70 : 0);
    const radar = {
      move: Math.round(Math.min(100, (b.reps ? 60 : 0) + Math.min(40, peakV * 40))),
      form: Math.round(Math.min(100, form)),
      str: Math.round(Math.min(100, w / 2)),
      pwr: Math.round(Math.min(100, power / 8)),
      cons: Math.round(Math.min(100, consVal)),
    };
    const H = b.jvHist || { hip: [], knee: [], shoulder: [], elbow: [] };
    setBarLive({
      reps: b.reps || 0, vel: +(b.liveVel || 0).toFixed(2), meanVel: +meanV.toFixed(2),
      peakVel: +peakV.toFixed(2), power, tonnage, radar,
      table: (b.table || []).slice(-5),
      jvHist: {
        hip: (H.hip || []).slice(), knee: (H.knee || []).slice(),
        shoulder: (H.shoulder || []).slice(), elbow: (H.elbow || []).slice(),
      },
    });
  }

  // Завершить концентрику как повтор — С АНТИФРОДОМ. Повтор засчитывается только
  // если: обе фазы длились ощутимо, амплитуда обеих фаз ≥ доли длины корпуса
  // (мелкие дёрги руками не проходят), и с прошлого повтора прошло ≥0.8с.
  function completeBarRep(now: number) {
    const b = barRef.current;
    if (b.dir !== 1 || (b.conVelSamples || []).length < 3) return;
    const conSec = (now - b.phaseStartTs) / 1000;
    const meanV = b.conVelSamples.reduce((a: number, c: number) => a + c, 0) / b.conVelSamples.length;
    const tl = b.tl || 120;                                   // длина корпуса, px
    const conRom = Math.abs((b.conStartY ?? b.lastY) - b.lastY);
    const eccRom = b.eccRom || 0;
    const fullRange = eccRom >= tl * 0.30 && conRom >= tl * 0.25;  // полная амплитуда
    const heldLong = conSec >= 0.25 && (b.eccSec || 0) >= 0.20;    // не мгновенный дёрг
    const debounced = now - (b.lastRepTs || 0) >= 800;
    if (meanV > 0.05 && heldLong && debounced && fullRange) {
      b.lastRepTs = now;
      b.reps += 1;
      b.peakVel = Math.max(b.peakVel || 0, b.maxConVel);
      b.lastMeanVel = meanV;
      b.table.push({
        rep: b.reps, con: +conSec.toFixed(2), ecc: +((b.eccSec || 0)).toFixed(2),
        vel: +meanV.toFixed(2), peak: +b.maxConVel.toFixed(2),
      });
      pushBarLive();
      speak(String(b.reps));
    } else if (!fullRange && meanV > 0.05 && conSec > 0.2) {
      // Движение было, но слишком короткое — объясняем, почему не засчитали.
      showCue('Слишком короткое движение — работай в полную амплитуду');
    }
  }

  function analyzeBarbell(pose: any) {
    const b = barRef.current;
    // Антифрод-«ступень 0»: в кадре вообще человек, а не шум/предмет.
    if (!isHumanPose(pose)) { showCue('Не вижу человека целиком — встань в кадр'); return; }
    if (!bodyConfident(pose)) { showCue('Встань ближе / целиком в кадр'); return; }
    const wl = kp(pose, 'left_wrist'), wr = kp(pose, 'right_wrist');
    const wrist = avgPt(pose, ['left_wrist', 'right_wrist']) || avgPt(pose, ['left_shoulder', 'right_shoulder']);
    if (!wrist) { showCue('Встань так, чтобы было видно руки и штангу'); return; }
    const tl = torsoLen(pose);
    if (tl) b.tl = tl;

    // Антифрод-«ступень 1»: похоже ли это на хват грифа. Если ВИДНЫ ОБЕ кисти
    // (фронтальный ракурс) — они должны быть на одном уровне (гриф горизонтален)
    // и на стабильной ширине (руки зафиксированы на грифе). Свободные махи руками
    // рушат оба условия → фазы сбрасываются, повторы не считаются.
    // Сбоку одна кисть перекрыта — проверка не мешает легальному замеру.
    if (wl && wr && tl && tl > 30) {
      const level = Math.abs(wl.y - wr.y) <= tl * 0.35;
      const width = Math.hypot(wl.x - wr.x, wl.y - wr.y);
      b.gripW = (b.gripW == null) ? width : b.gripW * 0.9 + width * 0.1;
      const widthStable = Math.abs(width - (b.gripW || width)) <= (b.gripW || width) * 0.35;
      if (!level || !widthStable) {
        b.badBar = (b.badBar || 0) + 1;
        if (b.badBar >= 8) {                    // устойчиво «не штанга» ≈ 0.3с
          b.dir = 0; b.conVelSamples = []; b.eccRom = 0;
          showCue('Похоже на махи руками 🙅 — держи гриф обеими руками на одной линии');
          b.lastY = wrist.y; b.lastTs = performance.now();
          return;
        }
      } else {
        b.badBar = 0;
      }
    }
    showCue('');

    // Масштаб пиксели→метры по росту: вертикаль голова↔голеностоп ≈ рост атлета
    const head = kp(pose, 'nose') || avgPt(pose, ['left_eye', 'right_eye']) || avgPt(pose, ['left_shoulder', 'right_shoulder']);
    const ankle = avgPt(pose, ['left_ankle', 'right_ankle']);
    if (head && ankle) {
      const pxH = Math.abs(ankle.y - head.y);
      // Расстояние нос↔голеностоп ≈ 0.90 от полного роста (макушка над носом ~12 см,
      // голеностоп над полом ~7 см). Без этой поправки масштаб (и скорость) завышались ~10%.
      if (pxH > 40) b.mPerPx = (heightRef.current / 100 * 0.90) / pxH;
    }
    const mPerPx = b.mPerPx || 0.004;

    const now = performance.now();
    const y = wrist.y;
    if (b.lastY == null) { b.lastY = y; b.lastTs = now; b.dir = 0; return; }
    const dt = (now - b.lastTs) / 1000;
    if (dt <= 0) return;
    const dyPx = y - b.lastY;                         // >0 вниз, <0 вверх (оси экрана)
    const velMs = Math.abs(dyPx) * mPerPx / dt;       // модуль скорости грифа, м/с
    const prevY = b.lastY;
    b.lastY = y; b.lastTs = now; b.liveVel = velMs;

    // Порог движения — ОТ РАЗМЕРА ТЕЛА в кадре, а не фиксированные пиксели:
    // на близкой камере 1.5px — это дрожание рук, не движение грифа.
    const step = Math.max(1.5, (b.tl || 120) * 0.02);
    const movingDown = dyPx > step;
    const movingUp = dyPx < -step;

    if (movingDown) {
      if (b.dir === 1) completeBarRep(now);               // концентрика → начался следующий спуск
      if (b.dir !== -1) { b.dir = -1; b.descTs = now; b.descY = prevY; }  // начало спуска
    } else if (movingUp) {
      if (b.dir === -1) {                                  // спуск → концентрика
        b.dir = 1; b.phaseStartTs = now;
        b.eccSec = (now - (b.descTs || now)) / 1000;
        b.eccRom = Math.abs(prevY - (b.descY ?? prevY));   // амплитуда спуска, px
        b.conStartY = prevY;                               // старт подъёма
        b.conVelSamples = []; b.maxConVel = 0;
      }
      if (b.dir === 1) {
        b.conVelSamples.push(velMs);
        if (velMs > b.maxConVel) b.maxConVel = velMs;
      }
    } else {
      if (b.dir === 1) { completeBarRep(now); b.dir = 0; } // пауза вверху — конец повтора
    }

    // Lift-стиль: скорость по ключевым суставам (м/с), EMA-сглаженная — подписи на скелете.
    const JV: [string, string[]][] = [
      ['hip', ['left_hip', 'right_hip']],
      ['knee', ['left_knee', 'right_knee']],
      ['shoulder', ['left_shoulder', 'right_shoulder']],
      ['elbow', ['left_elbow', 'right_elbow']],
    ];
    b.jvPrev = b.jvPrev || {}; b.jv = b.jv || {};
    for (const [key, names] of JV) {
      const p = avgPt(pose, names);
      if (!p) continue;
      const prev = b.jvPrev[key];
      if (prev && dt > 0) {
        const vv = Math.hypot(p.x - prev.x, p.y - prev.y) * mPerPx / dt;
        b.jv[key] = (b.jv[key] == null) ? vv : b.jv[key] * 0.6 + vv * 0.4;
      }
      b.jvPrev[key] = { x: p.x, y: p.y };
    }

    // Lift-стиль: след траектории грифа (центр запястий) — для панели «путь грифа».
    b.path = b.path || [];
    b.path.push({ x: wrist.x, y: wrist.y });
    if (b.path.length > 90) b.path.shift();

    // Lift-стиль: история скоростей суставов для живого мини-графика.
    b.jvHist = b.jvHist || { hip: [], knee: [], shoulder: [], elbow: [] };
    for (const k of ['hip', 'knee', 'shoulder', 'elbow']) {
      const arr = b.jvHist[k] as number[];
      arr.push(+(b.jv[k] || 0).toFixed(3));
      if (arr.length > 80) arr.shift();
    }

    if (!b._lastUi || now - b._lastUi > 120) { b._lastUi = now; pushBarLive(); }
  }

  // Траектория грифа «идеал vs факт» (стиль Lift App): жёлтый реальный путь,
  // пунктирная идеальная вертикаль, подпись отклонения в см.
  function drawBarPath(x: CanvasRenderingContext2D) {
    const b = barRef.current;
    const path = b.path as { x: number; y: number }[] | undefined;
    if (!path || path.length < 5) return;
    const meanX = path.reduce((s, p) => s + p.x, 0) / path.length;
    let maxDev = 0;
    for (const p of path) maxDev = Math.max(maxDev, Math.abs(p.x - meanX));
    x.save();
    // идеальная вертикаль
    x.strokeStyle = 'rgba(255,255,255,0.35)'; x.lineWidth = 2; x.setLineDash([6, 6]);
    x.beginPath(); x.moveTo(meanX, path[0].y); x.lineTo(meanX, path[path.length - 1].y); x.stroke();
    x.setLineDash([]);
    // реальный путь
    x.lineWidth = 3; x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = '#FFB800';
    x.beginPath();
    path.forEach((p, i) => { if (i === 0) x.moveTo(p.x, p.y); else x.lineTo(p.x, p.y); });
    x.stroke();
    // подпись отклонения (см)
    const dev = b.mPerPx ? Math.round(maxDev * b.mPerPx * 100) : 0;
    const label = `Путь грифа · отклонение ${dev} см`;
    x.font = '700 12px sans-serif'; x.textBaseline = 'top';
    const tw = x.measureText(label).width;
    x.fillStyle = 'rgba(0,0,0,0.55)'; x.fillRect(10, 10, tw + 12, 22);
    x.fillStyle = dev <= 5 ? '#00E0A8' : dev <= 12 ? '#FFD24A' : '#FF6B6B';
    x.fillText(label, 16, 15);
    x.restore();
  }

  // Подписи скорости у суставов (стиль Lift App). jv — источник скоростей (штанга
  // или упражнение). Рисуем на живом холсте.
  function drawJointVel(x: CanvasRenderingContext2D, pose: any, jv: Record<string, number> | undefined) {
    if (!jv) return;
    const JV: [string, string[]][] = [
      ['hip', ['left_hip', 'right_hip']],
      ['knee', ['left_knee', 'right_knee']],
      ['shoulder', ['left_shoulder', 'right_shoulder']],
      ['elbow', ['left_elbow', 'right_elbow']],
    ];
    x.save();
    x.font = '700 13px sans-serif';
    x.textBaseline = 'middle';
    for (const [key, names] of JV) {
      const v = jv[key];
      if (v == null) continue;
      const p = avgPt(pose, names);
      if (!p) continue;
      const label = `${v.toFixed(2)} m/s`;
      const tw = x.measureText(label).width;
      const bx = p.x + 10, by = p.y;
      x.fillStyle = 'rgba(0,0,0,0.55)';
      const cx = x as any;
      if (cx.roundRect) { x.beginPath(); cx.roundRect(bx - 4, by - 10, tw + 8, 20, 6); x.fill(); }
      else x.fillRect(bx - 4, by - 10, tw + 8, 20);
      x.fillStyle = v > 0.15 ? '#00E0A8' : 'rgba(255,255,255,0.9)';
      x.fillText(label, bx, by);
    }
    x.restore();
  }

  // Маркер грифа (точка по запястьям + горизонтальная линия) на холсте записи
  function drawBarMarker(x: CanvasRenderingContext2D, pose: any) {
    const wrist = avgPt(pose, ['left_wrist', 'right_wrist']);
    if (!wrist) return;
    x.strokeStyle = 'rgba(0,224,255,0.9)'; x.lineWidth = 3;
    x.beginPath(); x.moveTo(wrist.x - 90, wrist.y); x.lineTo(wrist.x + 90, wrist.y); x.stroke();
    x.fillStyle = '#00E0FF'; x.beginPath(); x.arc(wrist.x, wrist.y, 7, 0, 7); x.fill();
  }

  // Вотермарк ASA в правом верхнем углу записи (логотип, либо текст-запасной).
  function drawWatermark(x: CanvasRenderingContext2D, w: number, h: number) {
    const m = Math.round(w * 0.03);
    if (wmReady() && _wmImg) {
      const iw = Math.round(w * 0.15);
      const ih = Math.round(iw * (_wmImg.naturalHeight / _wmImg.naturalWidth));
      const lx = w - iw - m, ly = m;
      x.save();
      // Без белой подложки — только сам PNG-логотип + мягкая тень для контраста на любом фоне.
      x.shadowColor = 'rgba(0,0,0,0.55)';
      x.shadowBlur = Math.round(iw * 0.10);
      x.shadowOffsetX = 0; x.shadowOffsetY = Math.round(iw * 0.02);
      x.globalAlpha = 0.96;
      x.drawImage(_wmImg, lx, ly, iw, ih);
      x.restore();
    } else {
      const fs = Math.max(13, Math.round(w / 30));
      const t = 'ASA ACADEMY';
      x.save(); x.font = `bold ${fs}px sans-serif`; x.textAlign = 'right'; x.textBaseline = 'top';
      const tw = x.measureText(t).width;
      x.fillStyle = 'rgba(0,0,0,0.45)'; x.fillRect(w - m - tw - 12, m, tw + 12, fs + 8);
      x.fillStyle = '#00E0FF'; x.fillText(t, w - m - 6, m + 4); x.restore();
    }
  }

  // Компактный оверлей метрик: тонкая плашка вверху слева, чтобы не закрывать атлета.
  function drawBarbellOverlay(x: CanvasRenderingContext2D, w: number, h: number) {
    const b = barRef.current;
    const weight = barWeightRef.current || 0;
    // Живое среднее: во время подъёма — из текущей фазы (метрики на видео тикают сразу)
    const conArr: number[] = (b.dir === 1 && b.conVelSamples?.length) ? b.conVelSamples : [];
    const liveMean = conArr.length ? conArr.reduce((a: number, c: number) => a + c, 0) / conArr.length : 0;
    const meanV = b.lastMeanVel || liveMean;
    const power = Math.round(weight * 9.81 * meanV);
    const pad = Math.round(w * 0.045);
    const barH = Math.round(h * 0.11);
    const y0 = h - barH;
    x.save();
    const g = x.createLinearGradient(0, y0 - barH * 0.5, 0, h);
    g.addColorStop(0, 'rgba(6,10,20,0)');
    g.addColorStop(1, 'rgba(6,10,20,0.92)');
    x.fillStyle = g; x.fillRect(0, y0 - barH * 0.5, w, barH * 1.5);
    // Четыре метрики в ряд: вес · повторы · скорость · мощность
    const cells: [string, string][] = [
      [`${weight}`, 'КГ'], [`${b.reps || 0}`, 'ПОВТ'],
      [meanV.toFixed(2), 'М/С'], [`${power}`, 'ВТ'],
    ];
    const cellW = (w - pad * 2) / cells.length;
    const vfs = Math.max(20, Math.round(w / 18));
    const lfs = Math.max(11, Math.round(w / 42));
    cells.forEach(([val, lbl], i) => {
      const cx = pad + cellW * i + cellW / 2;
      x.textAlign = 'center';
      x.font = `900 ${vfs}px sans-serif`; x.fillStyle = '#fff'; x.textBaseline = 'alphabetic';
      x.fillText(val, cx, h - barH * 0.42);
      x.font = `700 ${lfs}px sans-serif`; x.fillStyle = 'rgba(255,255,255,0.7)';
      x.fillText(lbl, cx, h - barH * 0.14);
    });
    x.restore();
  }

  // Универсальный оверлей: нижняя плашка-градиент с крупной метрикой + строка деталей.
  function drawGenericOverlay(x: CanvasRenderingContext2D, w: number, h: number) {
    const k = kindRef.current;
    const s = stateRef.current || {};
    let label = 'ПОВТОРОВ'; let value = String(s.reps || 0); let sub = '';
    if (k === 'dribble') {
      const d = dribRef.current || {};
      const hits = d.hits ?? 0, miss = d.miss ?? 0;
      const acc = (hits + miss) ? Math.round(hits / (hits + miss) * 100) : 0;
      label = 'ПОПАДАНИЙ'; value = `${hits}`;
      sub = `точность ${acc}%` + (d.cfg?.label ? ` · уровень ${d.cfg.label}` : '');
    } else if (k === 'mobility') {
      const conf = MOBILITY.find(m => m.key === s.exKey);
      const tgt = conf?.target || 60;
      label = 'МАКС. УГОЛ'; value = `${Math.round(s.mobMax || 0)}°`;
      sub = `цель ${tgt}°`;
    } else if (s.exKey === 'plank') {
      label = 'УДЕРЖАНИЕ'; value = `${Math.floor((Date.now() - (s.startTs || Date.now())) / 1000)}с`;
      const q = s.totalFrames ? Math.round((s.goodFrames || 0) / s.totalFrames * 100) : 0;
      sub = `ровность корпуса ${q}%`;
    } else {
      const total = s.reps || 0, good = s.good || 0;
      sub = total ? `чистых ${good} из ${total}` : '';
    }
    const pad = Math.round(w * 0.045);
    const barH = Math.round(h * 0.13);
    const y0 = h - barH;
    x.save();
    // Затемняющий градиент снизу — текст читается на любом фоне.
    const g = x.createLinearGradient(0, y0 - barH * 0.6, 0, h);
    g.addColorStop(0, 'rgba(6,10,20,0)');
    g.addColorStop(1, 'rgba(6,10,20,0.92)');
    x.fillStyle = g; x.fillRect(0, y0 - barH * 0.6, w, barH * 1.6);
    // Крупное значение + подпись метрики
    const vfs = Math.max(30, Math.round(w / 11));
    x.textBaseline = 'alphabetic'; x.textAlign = 'left';
    x.font = `900 ${vfs}px sans-serif`; x.fillStyle = '#fff';
    const vy = h - Math.round(barH * 0.42);
    x.fillText(value, pad, vy);
    const vw2 = x.measureText(value).width;
    const lfs = Math.max(13, Math.round(w / 32));
    x.font = `800 ${lfs}px sans-serif`; x.fillStyle = 'rgba(255,255,255,0.78)';
    x.fillText(label, pad + vw2 + Math.round(w * 0.025), vy);
    // Вторая строка: детали (чистые повторы/точность/цель)
    if (sub) {
      x.font = `700 ${Math.max(12, Math.round(w / 36))}px sans-serif`;
      x.fillStyle = 'rgba(255,255,255,0.62)';
      x.fillText(sub, pad, h - Math.round(barH * 0.14));
    }
    x.restore();
  }

  // Заголовок замера для шапки сторис-видео.
  function recTitle(): string {
    const k = kindRef.current; const s = stateRef.current || {};
    if (k === 'barbell') return `Штанга · ${barWeightRef.current} кг`;
    if (k === 'dribble') return 'Дриблинг';
    if (k === 'mobility') return MOBILITY.find(m => m.key === s.exKey)?.label || 'Мобильность';
    return EXERCISES.find(e => e.key === s.exKey)?.label || 'Замер';
  }

  // Шапка сторис: затемняющий градиент сверху, название замера + дата, вотермарк.
  function drawStoryHeader(x: CanvasRenderingContext2D, w: number, h: number) {
    const hh = Math.round(h * 0.10);
    const g = x.createLinearGradient(0, 0, 0, hh * 1.4);
    g.addColorStop(0, 'rgba(6,10,20,0.85)');
    g.addColorStop(1, 'rgba(6,10,20,0)');
    x.save();
    x.fillStyle = g; x.fillRect(0, 0, w, hh * 1.4);
    const pad = Math.round(w * 0.045);
    x.textAlign = 'left'; x.textBaseline = 'top';
    x.font = `900 ${Math.round(w / 20)}px sans-serif`; x.fillStyle = '#fff';
    x.fillText(recTitle().toUpperCase(), pad, Math.round(hh * 0.26));
    x.font = `700 ${Math.round(w / 38)}px sans-serif`; x.fillStyle = 'rgba(255,255,255,0.72)';
    const dt = new Date().toLocaleDateString('ru', { day: 'numeric', month: 'long' });
    x.fillText(`${dt} · лайв-замер`, pad, Math.round(hh * 0.62));
    x.restore();
    drawWatermark(x, w, h);
  }

  function compositeRec(v: HTMLVideoElement, pose: any) {
    const rc = recCanvasRef.current;
    if (!rc || !v.videoWidth) return;
    // Троттл: не перерисовываем чаще REC_FPS — это снимает основную нагрузку записи
    // (композитинг тяжёлого кадра на каждом кадре позы). captureStream берёт холст
    // сам с частотой REC_FPS, поэтому реже рисовать безопасно.
    const nowC = performance.now();
    if (recCompTsRef.current && nowC - recCompTsRef.current < 1000 / REC_FPS - 3) return;
    recCompTsRef.current = nowC;
    // Размер холста НЕ меняется в течение записи (иначе энкодер растягивает кадры).
    if (rc.width !== REC_W || rc.height !== REC_H) { rc.width = REC_W; rc.height = REC_H; }
    const x = rc.getContext('2d'); if (!x) return;
    const vw = v.videoWidth, vh = v.videoHeight;
    // Фронталку зеркалим — запись выглядит так же, как превью на экране.
    const mirror = facingRef.current === 'user' && kindRef.current !== 'dribble';

    // 1) Фон: «блюр»-заливка как в сторис. Дешёвый блюр без ctx.filter (он медленный
    //    и не везде поддержан): кадр уменьшается в крошечный офскрин cover-кропом,
    //    затем растягивается на весь холст — сглаживание даёт мягкое размытие.
    let bg = bgRef.current;
    if (!bg) { bg = document.createElement('canvas'); bg.width = 36; bg.height = 64; bgRef.current = bg; }
    const bx = bg.getContext('2d');
    if (bx) {
      const bs = Math.max(bg.width / vw, bg.height / vh);
      bx.drawImage(v, (bg.width - vw * bs) / 2, (bg.height - vh * bs) / 2, vw * bs, vh * bs);
    }
    x.imageSmoothingEnabled = true;
    x.save();
    if (mirror) { x.translate(REC_W, 0); x.scale(-1, 1); }
    x.drawImage(bg, 0, 0, REC_W, REC_H);
    x.restore();
    x.fillStyle = 'rgba(6,10,20,0.45)'; x.fillRect(0, 0, REC_W, REC_H);  // затемнение фона

    // 2) Кадр камеры ЦЕЛИКОМ (contain): равномерный масштаб по центру —
    //    без искажений и без кропа человека.
    const s = Math.min(REC_W / vw, REC_H / vh);
    const dw = Math.round(vw * s), dh = Math.round(vh * s);
    const dx = Math.round((REC_W - dw) / 2), dy = Math.round((REC_H - dh) / 2);
    x.save();
    if (mirror) { x.translate(REC_W, 0); x.scale(-1, 1); }
    x.drawImage(v, dx, dy, dw, dh);
    // Скелет/цели живого холста — те же координаты видео, тот же масштаб.
    const live = canvasRef.current;
    if (live && live.width) { try { x.drawImage(live, dx, dy, dw, dh); } catch { /* ok */ } }
    if (kindRef.current === 'barbell' && pose) {
      x.save(); x.translate(dx, dy); x.scale(s, s); drawBarMarker(x, pose); x.restore();
    }
    x.restore();

    // 3) Текстовые оверлеи — поверх, БЕЗ зеркала (текст читается).
    drawStoryHeader(x, REC_W, REC_H);
    if (kindRef.current === 'barbell') drawBarbellOverlay(x, REC_W, REC_H);
    else drawGenericOverlay(x, REC_W, REC_H);
  }

  // ── Запись подхода (MediaRecorder поверх офскрин-холста) ──
  function pickRecMime(): string {
    const MR: any = (window as any).MediaRecorder;
    if (!MR || !MR.isTypeSupported) return '';
    // Только видеокодеки (аудиодорожки нет — h264,aac мог падать в некоторых WebView).
    const cands = ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=h264', 'video/mp4',
                   'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    for (const m of cands) { try { if (MR.isTypeSupported(m)) return m; } catch { /* ignore */ } }
    return '';
  }

  function startRecording() {
    const rc = recCanvasRef.current;
    const MR: any = (window as any).MediaRecorder;
    if (!rc || !MR) { setRecMsg('Запись не поддерживается на этом устройстве'); return; }
    recCompTsRef.current = 0;   // сброс троттла — первый кадр должен нарисоваться
    const v = videoRef.current;
    if (v && v.videoWidth) compositeRec(v, null);  // первый кадр задаёт размер холста
    else { setRecMsg('Камера ещё не готова — попробуй через секунду'); return; }
    let stream: MediaStream;
    try { stream = (rc as any).captureStream(REC_FPS); }
    catch { setRecMsg('Запись недоступна (captureStream)'); return; }
    const mime = pickRecMime();
    let mr: any;
    try { mr = mime ? new MR(stream, { mimeType: mime, videoBitsPerSecond: REC_BITRATE }) : new MR(stream); }
    catch { try { mr = new MR(stream); } catch { setRecMsg('Не удалось начать запись'); return; } }
    recChunksRef.current = [];
    recBytesRef.current = 0; setRecMB(0);
    mr.ondataavailable = (e: any) => {
      if (!(e.data && e.data.size)) return;
      recChunksRef.current.push(e.data);
      recBytesRef.current += e.data.size;
      setRecMB(+(recBytesRef.current / 1_000_000).toFixed(1));
      // Автостоп ДО лимита Telegram (50 МБ): длинный подход раньше просто
      // не отправлялся — теперь запись сама завершается и уходит в чат.
      if (recBytesRef.current >= REC_MAX_BYTES && recordingRef.current) {
        setRecMsg('Достигнут лимит видео Telegram (50 МБ) — запись остановлена и отправляется…');
        stopRecording();
      }
    };
    mr.onstop = onRecStop;
    try { mr.start(1000); } catch { setRecMsg('Не удалось начать запись'); return; }
    mediaRecRef.current = mr;
    recordingRef.current = true; setRecording(true); setRecMsg('');
  }

  async function onRecStop() {
    const mr = mediaRecRef.current;
    const type = (mr && mr.mimeType) || 'video/webm';
    const blob = new Blob(recChunksRef.current, { type });
    recChunksRef.current = [];
    if (!blob.size) { setRecMsg('Пустая запись'); return; }
    setRecSending(true); setRecMsg('Отправляю видео…');
    try {
      const k = kindRef.current; const s = stateRef.current || {};
      const dt = new Date().toLocaleDateString('ru', { day: 'numeric', month: 'long' });
      const dur = Math.floor((Date.now() - (s.startTs || Date.now())) / 1000);
      const gradeOf = (q: number) => q >= 85 ? 'A' : q >= 70 ? 'B' : q >= 50 ? 'C' : 'D';
      // «Новый рекорд?» — сравниваем метрику сессии с личным лучшим.
      const isNewRecord = (key: string, metric: number) => {
        const prev = records[key];
        return prev != null && metric > prev;
      };
      const footer = `\n📅 ${dt} · ASA Academy 🏒`;
      let caption = '';
      if (k === 'barbell') {
        const b = barRef.current; const wt = barWeightRef.current;
        const tbl: any[] = b.table || [];
        const mv = b.lastMeanVel || 0;
        const power = Math.round((wt || 0) * 9.81 * mv);
        // Зона нагрузки по скорости (VBT) + человеческая расшифровка
        const [zone, zoneDesc] = mv >= 1.0 ? ['скоростная', 'взрывная работа, лёгкий вес']
          : mv >= 0.8 ? ['скоростно-силовая', 'развитие мощности']
          : mv >= 0.5 ? ['силовая', 'развитие силы']
          : ['максимальная сила', 'около-предельный вес'];
        const avgCon = tbl.length ? +(tbl.reduce((x: number, r: any) => x + r.con, 0) / tbl.length).toFixed(1) : 0;
        const avgEcc = tbl.length ? +(tbl.reduce((x: number, r: any) => x + r.ecc, 0) / tbl.length).toFixed(1) : 0;
        // Падение скорости 1-й → последний повтор: главный маркер усталости в VBT
        const drop = tbl.length >= 3 && tbl[0].vel > 0
          ? Math.max(0, Math.round((tbl[0].vel - tbl[tbl.length - 1].vel) / tbl[0].vel * 100)) : null;
        const tip = drop != null && drop >= 20
          ? `Скорость упала на ${drop}% — подход близок к отказу. Не добавляй вес, пока скорость не стабилизируется.`
          : drop != null && drop >= 10
          ? `Скорость просела на ${drop}% — рабочий вес подобран хорошо.`
          : (b.reps || 0) > 0
          ? 'Скорость держится ровно — есть запас: можно добавить вес или повторы.'
          : 'Сделай подход целиком в кадре — я посчитаю скорость каждого повтора.';
        caption = `🏋️ <b>Штанга ${wt} кг — ${b.reps || 0} повт.</b>\n`
          + `⏱ ${dur} с · тоннаж: <b>${Math.round((wt || 0) * (b.reps || 0))} кг</b>\n\n`
          + `⚡ Скорость: средняя <b>${mv.toFixed(2)} м/с</b> · пик <b>${(b.peakVel || 0).toFixed(2)} м/с</b>\n`
          + `🔥 Мощность: <b>${power} Вт</b>\n`
          + `📊 Зона: <b>${zone}</b> — ${zoneDesc}\n`
          + (tbl.length ? `⏳ Темп: подъём ${avgCon} с · спуск ${avgEcc} с\n` : '')
          + (drop != null ? `📉 Падение скорости к концу: ${drop}%\n` : '')
          + (tbl.length > 1 ? `🔁 Повторы: ${tbl.slice(0, 8).map((r: any) => `${r.rep}) ${r.vel}`).join(' · ')} м/с\n` : '')
          + `\n💡 Скорость грифа показывает, насколько вес тяжёл именно для тебя: чем медленнее подъём — тем ближе к пределу. ${tip}` + footer;
      } else if (k === 'dribble') {
        const d = dribRef.current || {};
        const hits = d.hits ?? 0, miss = d.miss ?? 0;
        const acc = (hits + miss) ? Math.round(hits / (hits + miss) * 100) : 0;
        const tip = hits >= 20 ? 'Отличный контроль шайбы! Усложни уровень.'
          : hits >= 10 ? 'Хорошо! Работай над скоростью перевода шайбы.'
          : 'Тренируй мягкие касания и держи шайбу ближе к клюшке.';
        caption = `🏒 <b>Дриблинг · ${hits} попаданий</b>\n`
          + `⏱ ${d.cfg?.sec || DRIBBLE_SEC} с${d.cfg?.label ? ` · уровень: <b>${d.cfg.label}</b>` : ''}\n\n`
          + `🎯 Точность: <b>${acc}%</b> · промахов: ${miss}\n`
          + (isNewRecord('dribble', hits) ? `🏆 <b>Новый личный рекорд!</b>\n` : '')
          + `\n💡 ${tip}` + footer;
      } else if (k === 'mobility') {
        const conf = MOBILITY.find(m => m.key === s.exKey);
        const mx = Math.round(s.mobMax || 0);
        const tgt = conf?.target || 60;
        const q = Math.max(0, Math.min(100, Math.round(mx / tgt * 100)));
        const verdict = mx >= tgt ? 'норма ✅' : mx >= tgt * 0.8 ? 'близко к норме 👌' : 'ниже нормы';
        const tip = mx >= tgt ? 'Отличная подвижность — поддерживай регулярной растяжкой.'
          : 'Добавь регулярную растяжку этой зоны — 5–10 минут после тренировки.';
        caption = `🤸 <b>${conf?.label || 'Мобильность'} · ${mx}°</b>\n`
          + `⏱ ${dur} с · оценка: <b>${gradeOf(q)}</b>\n\n`
          + `🎯 Цель ${tgt}° · выполнено <b>${q}%</b> — ${verdict}\n`
          + (isNewRecord(s.exKey, mx) ? `🏆 <b>Новый личный рекорд!</b>\n` : '')
          + `\n💡 ${tip}` + footer;
      } else if (s.exKey === 'plank') {
        const q = s.totalFrames ? Math.round((s.goodFrames || 0) / s.totalFrames * 100) : 0;
        const faults = Object.entries(s.faults || {}).sort((a: any, b: any) => b[1] - a[1])
          .slice(0, 2).map(([n, c]) => `${n} ×${c}`).join(', ');
        caption = `🧘 <b>Планка · ${dur} с</b>\n`
          + `Оценка: <b>${gradeOf(q)}</b>\n\n`
          + `📐 Ровность корпуса: <b>${q}%</b>\n`
          + (faults ? `⚠️ Ошибки: ${faults}\n` : `✅ Корпус держал ровно всю планку\n`)
          + (isNewRecord('plank', dur) ? `🏆 <b>Новый личный рекорд!</b>\n` : '')
          + `\n💡 Держи ровную линию от плеч до пят — не проваливай и не поднимай таз.` + footer;
      } else {
        const total = s.reps || 0; const good = s.good || 0; const bad = s.bad || 0;
        const pct = total ? Math.round((good / total) * 100) : 0;
        const exTitle: Record<string, string> = { pushups: 'Отжимания', pullups: 'Подтягивания', squats: 'Приседания' };
        const amps: number[] = s.amps || [];
        const avgAmp = amps.length ? Math.round(amps.reduce((x, y) => x + y, 0) / amps.length) : 0;
        const pace = (total && dur > 0) ? +(total / (dur / 60)).toFixed(1) : 0;
        // Средний темп фаз по чистым повторам (вниз/вверх)
        const tr = (s.repLog || []).filter((r: any) => r.good && (r.ecc > 0 || r.con > 0));
        const aE = tr.length ? +(tr.reduce((x: number, r: any) => x + (r.ecc || 0), 0) / tr.length).toFixed(1) : 0;
        const aC = tr.length ? +(tr.reduce((x: number, r: any) => x + (r.con || 0), 0) / tr.length).toFixed(1) : 0;
        // Асимметрия сторон (как в итоговом разборе)
        let asymLine = '';
        if (Array.isArray(s.asym) && s.asym.length >= 3) {
          const m = s.asym.reduce((x: number, y: number) => x + y, 0) / s.asym.length;
          const deg = Math.round(Math.abs(m));
          if (deg >= 8) asymLine = `⚖️ ${m > 0 ? 'Правая' : 'Левая'} сторона отстаёт на ~${deg}°\n`;
        }
        const faults = Object.entries(s.faults || {}).sort((a: any, b: any) => b[1] - a[1])
          .slice(0, 3).map(([n, c]) => `${n} ×${c}`).join(', ');
        const TIPS: Record<string, string> = {
          pushups: 'Опускайся до ~90° в локтях, корпус — прямая линия.',
          pullups: 'Подбородок выше перекладины, вниз — на прямые руки, без раскачки.',
          squats: 'Глубина до параллели бедра с полом, колени по направлению носков.',
        };
        caption = `💪 <b>${exTitle[s.exKey as string] || 'Замер'} · ${total} повт.</b>\n`
          + `⏱ ${dur} с · оценка: <b>${gradeOf(pct)} (${pct}%)</b>\n\n`
          + `✅ Чистых: <b>${good}</b>${bad ? ` · ⚠️ с ошибками: ${bad}` : ''}\n`
          + `📐 Ср. амплитуда: ${avgAmp}%${pace ? ` · ⚡ темп: ${pace}/мин` : ''}\n`
          + ((aE > 0 || aC > 0) ? `⏳ Фазы: ${aE}с вниз · ${aC}с вверх\n` : '')
          + asymLine
          + (faults ? `🔍 Ошибки: ${faults}\n` : `✨ Техника чистая — ошибок не зафиксировано\n`)
          + (isNewRecord(s.exKey, total) ? `🏆 <b>Новый личный рекорд!</b>\n` : '')
          + `\n💡 ${TIPS[s.exKey as string] || 'Чистый повтор = правильная техника + полная амплитуда.'}` + footer;
      }
      caption = caption.slice(0, 1000);  // лимит подписи Telegram — 1024 символа
      await api.lmBarbellRecord(blob, caption, false);
      setRecMsg('Видео отправлено тебе в Telegram ✓');
    } catch (e: any) { setRecMsg(e.message || 'Не удалось отправить видео'); }
    finally { setRecSending(false); }
  }

  function stopRecording() {
    const mr = mediaRecRef.current;
    recordingRef.current = false; setRecording(false);
    try { if (mr && mr.state !== 'inactive') mr.stop(); } catch { /* ignore */ }
  }

  function finishBarbell() {
    if (recordingRef.current) stopRecording();
    const b = barRef.current;
    const dur = Math.floor((Date.now() - (stateRef.current.startTs || Date.now())) / 1000);
    const res = {
      kind: 'barbell', reps: b.reps || 0, weight: barWeightRef.current,
      meanVel: +(b.lastMeanVel || 0).toFixed(2), peakVel: +(b.peakVel || 0).toFixed(2),
      tonnage: Math.round((barWeightRef.current || 0) * (b.reps || 0)),
      duration_sec: dur, table: b.table || [],
    };
    stopSession();
    setResult(res);
    setPhase('result');
  }

  // ── Тренировка дриблинга: камера сзади, шайба по цвету, точки-цели ──
  async function startDribble(level: DribLevel) {
    if (startingRef.current || streamRef.current) return;
    startingRef.current = true;
    setError(''); showCue(''); kindRef.current = 'dribble'; setDribPick(false);
    smoothRef.current = {};
    setExercise('dribble');
    const cfg = DRIB_LEVELS.find(l => l.key === level) || DRIB_LEVELS[1];
    setDribInfo({ hits: 0, miss: 0, calibrated: false, left: cfg.sec });
    dribRef.current = {
      hits: 0, miss: 0, color: null, calibrated: false, startTs: Date.now(),
      target: null, overTs: 0, cfg,
    };
    if (!sampleRef.current) {
      const sc = document.createElement('canvas'); sc.width = 192; sc.height = 144;
      sampleRef.current = sc;
    }
    setPhase('active');
    setStatus('Запрашиваем камеру…');
    try {
      facingRef.current = 'environment'; setFacing('environment');
      const stream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraints('dribble', 'environment'), audio: false,
      });
      streamRef.current = stream;
      const v = videoRef.current!;
      v.srcObject = stream;
      await v.play();
      setStatus('');
      showCue('Закрепи телефон неподвижно, положи шайбу в кадр и тапни по ней');
      dribbleLoop();
    } catch (e: any) {
      setError(e?.name === 'NotAllowedError'
        ? 'Доступ к камере не разрешён.'
        : (e?.message || 'Не удалось запустить камеру'));
      setStatus('');
    } finally {
      startingRef.current = false;
    }
  }

  function spawnTarget(vw: number, vh: number) {
    const m = 0.15;
    return {
      x: (m + Math.random() * (1 - 2 * m)) * vw,
      y: (m + Math.random() * (1 - 2 * m)) * vh,
      bornTs: Date.now(),
    };
  }

  function dribbleLoop() {
    const v = videoRef.current, c = canvasRef.current, sc = sampleRef.current;
    if (!v || !c || !sc) return;
    const d = dribRef.current;
    if (v.videoWidth && c.width !== v.videoWidth) { c.width = v.videoWidth; c.height = v.videoHeight; }
    const vw = c.width, vh = c.height;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, vw, vh);
    const cfg = d.cfg || DRIB_LEVELS[1];

    // время
    const left = Math.max(0, cfg.sec - Math.floor((Date.now() - d.startTs) / 1000));

    if (d.calibrated && d.color && vw) {
      // даунскейл кадра для быстрого поиска цвета
      const sctx = sc.getContext('2d')!;
      sctx.drawImage(v, 0, 0, sc.width, sc.height);
      let img: ImageData | null = null;
      try { img = sctx.getImageData(0, 0, sc.width, sc.height); } catch { img = null; }

      let px = 0, py = 0, px2 = 0, py2 = 0, cnt = 0;
      let sampled = 0, motion = 0;
      const prev: Uint8Array | null = d.prevGray || null;
      const gray = new Uint8Array((sc.width >> 1) * (sc.height >> 1));
      let gi = 0;
      if (img) {
        const data = img.data;
        for (let y = 0; y < sc.height; y += 2) {
          for (let x = 0; x < sc.width; x += 2) {
            const i = (y * sc.width + x) * 4;
            const r = data[i], g = data[i + 1], b = data[i + 2];
            // движение камеры — разница яркости с прошлым кадром
            const lum = (r * 77 + g * 150 + b * 29) >> 8;
            if (prev && gi < prev.length) motion += Math.abs(lum - prev[gi]);
            gray[gi++] = lum;
            sampled++;
            if (colorDist(r, g, b, d.color) < 62) {
              px += x; py += y; px2 += x * x; py2 += y * y; cnt++;
            }
          }
        }
      }
      d.prevGray = gray;
      const motionAvg = sampled ? motion / sampled : 0;
      const cameraMoving = prev ? motionAvg > 16 : false;

      // Валидная шайба: достаточно пикселей, но не «полкадра», и компактное пятно
      let puck: { x: number; y: number } | null = null;
      if (cnt >= 6 && cnt < sampled * 0.30) {
        const mx = px / cnt, my = py / cnt;
        const sx = Math.sqrt(Math.max(0, px2 / cnt - mx * mx));
        const sy = Math.sqrt(Math.max(0, py2 / cnt - my * my));
        const spread = (sx + sy) / 2;
        if (spread < sc.width * 0.18) {
          puck = { x: mx / sc.width * vw, y: my / sc.height * vh };
        }
      }

      // цель
      if (!d.target) d.target = spawnTarget(vw, vh);
      const t = d.target;
      if (Date.now() - t.bornTs > cfg.timeout) { d.miss++; d.target = spawnTarget(vw, vh); d.overTs = 0; }

      // Засчитываем попадание только если камера неподвижна и шайба видна
      const radius = vw * cfg.radius;
      if (puck && !cameraMoving) {
        const dist = Math.hypot(puck.x - t.x, puck.y - t.y);
        if (dist < radius) {
          if (!d.overTs) d.overTs = Date.now();
          if (Date.now() - d.overTs > cfg.hold) {
            d.hits++; d.target = spawnTarget(vw, vh); d.overTs = 0;
            speak('Есть');
          }
        } else { d.overTs = 0; }
      } else { d.overTs = 0; }

      // рендер цели
      const pulse = 1 + 0.15 * Math.sin(Date.now() / 180);
      const over = d.overTs > 0;
      ctx.beginPath();
      ctx.arc(t.x, t.y, radius * pulse, 0, Math.PI * 2);
      ctx.fillStyle = over ? 'rgba(0,220,120,0.35)' : 'rgba(0,200,240,0.25)';
      ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = over ? '#00DC78' : '#00C8F0';
      ctx.stroke();
      ctx.beginPath(); ctx.arc(t.x, t.y, 6, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();

      // рендер шайбы
      if (puck) {
        ctx.beginPath(); ctx.arc(puck.x, puck.y, 12, 0, Math.PI * 2);
        ctx.fillStyle = cameraMoving ? 'rgba(255,80,80,0.8)' : 'rgba(255,184,0,0.9)'; ctx.fill();
      }

      setDribInfo({ hits: d.hits, miss: d.miss, calibrated: true, left });
      if (cameraMoving) showCue('📵 Держи телефон неподвижно');
      else if (!puck) showCue('Шайба не видна — нужен контраст с полом');
      else showCue('Веди шайбу в светящуюся точку');
    }

    // Запись дриблинга: композ кадра видео + наложение точек/шайбы
    if (recordingRef.current) compositeRec(v, null);
    if (left <= 0) { finishDribble(); return; }
    rafRef.current = requestAnimationFrame(dribbleLoop);
  }

  function onCanvasTap(e: ReactMouseEvent<HTMLCanvasElement>) {
    if (kindRef.current !== 'dribble') return;
    const c = canvasRef.current, v = videoRef.current, sc = sampleRef.current;
    if (!c || !v || !sc) return;
    const rect = c.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / rect.width;
    const ry = (e.clientY - rect.top) / rect.height;
    const sctx = sc.getContext('2d')!;
    sctx.drawImage(v, 0, 0, sc.width, sc.height);
    const sx = Math.round(rx * sc.width), sy = Math.round(ry * sc.height);
    let r = 0, g = 0, b = 0, n = 0;
    try {
      const reg = sctx.getImageData(Math.max(0, sx - 3), Math.max(0, sy - 3), 7, 7).data;
      for (let i = 0; i < reg.length; i += 4) { r += reg[i]; g += reg[i + 1]; b += reg[i + 2]; n++; }
    } catch { /* ignore */ }
    if (!n) return;
    const d = dribRef.current;
    d.color = { r: r / n, g: g / n, b: b / n };
    d.calibrated = true; d.startTs = Date.now(); d.target = null; d.prevGray = null;
    setDribInfo(s => ({ ...s, calibrated: true }));
    showCue('Готово! Веди шайбу в точки');
  }

  async function finishDribble() {
    stopSession();
    const d = dribRef.current;
    const cfg = d.cfg || DRIB_LEVELS[1];
    const attempts = d.hits + d.miss;
    const accuracy = attempts ? Math.round(d.hits / attempts * 100) : 0;
    const grade = d.hits >= 25 ? 'A' : d.hits >= 15 ? 'B' : d.hits >= 8 ? 'C' : 'D';
    const recommend = d.hits >= 20 ? 'Отличный контроль шайбы! Усложни — уменьши паузы.'
      : d.hits >= 10 ? 'Хорошо! Работай над скоростью перевода шайбы.'
      : 'Тренируй мягкие касания и держи шайбу ближе к клюшке.';
    const res = { kind: 'dribble', hits: d.hits, miss: d.miss, accuracy, grade, recommend, duration_sec: cfg.sec, level: cfg.label };
    setResult(res);
    setPhase('result');
    await afterSession('dribble', d.hits);
    try {
      await api.lmSave({ exercise: 'dribble', reps: attempts, good_reps: d.hits, bad_reps: d.miss,
        duration_sec: cfg.sec, quality: accuracy, grade });
    } catch { /* история необязательна */ }
  }

  async function finish() {
    stopSession();
    const s = stateRef.current;
    const kind = kindRef.current;

    if (kind === 'mobility') {
      const conf = MOBILITY.find(m => m.key === exercise);
      const maxV = Math.round(s.mobMax || 0);
      const target = conf?.target || 60;
      const quality = Math.max(0, Math.min(100, Math.round(maxV / target * 100)));
      const grade = quality >= 85 ? 'A' : quality >= 70 ? 'B' : quality >= 50 ? 'C' : 'D';
      const recommend = quality >= 85 ? 'Отличная подвижность!'
        : quality >= 60 ? 'Неплохо — добавь регулярную растяжку этой зоны.'
        : 'Подвижность ограничена — стоит поработать над гибкостью этой зоны.';
      const res = { kind: 'mobility', exercise, maxV, target, quality, grade, recommend, label: conf?.label };
      setResult(res);
      setPhase('result');
      await afterSession(exercise, maxV);
      try {
        await api.lmSave({ exercise, reps: maxV, good_reps: 0, bad_reps: 0,
          duration_sec: Math.floor((Date.now() - s.startTs) / 1000), quality, grade });
      } catch { /* ok */ }
      return;
    }

    const isPlank = exercise === 'plank';
    const dur = Math.floor((Date.now() - s.startTs) / 1000);
    let quality: number;
    if (isPlank) quality = s.totalFrames ? Math.round(s.goodFrames / s.totalFrames * 100) : 0;
    else quality = s.reps ? Math.round(s.good / s.reps * 100) : 0;
    const grade = quality >= 85 ? 'A' : quality >= 70 ? 'B' : quality >= 50 ? 'C' : 'D';
    const avgAmp = s.amps.length ? Math.round(s.amps.reduce((x: number, y: number) => x + y, 0) / s.amps.length) : 0;
    const speed = (!isPlank && dur > 0) ? +(s.reps / (dur / 60)).toFixed(1) : 0;
    const faultsList = Object.entries(s.faults)
      .sort((a: any, b: any) => b[1] - a[1])
      .map(([name, count]) => ({ name, count: count as number }));
    const topFault = faultsList[0]?.name;
    const EX_TIPS: Record<string, string> = {
      pushups: 'Корпус — прямая линия, опускайся до угла в локтях ~90°, локти не разводи широко.',
      pullups: 'Подбородок выше перекладины, опускайся на прямые руки, без раскачки и рывков.',
      squats: 'Опускайся до параллели бедра с полом, колени по направлению носков, спина ровная.',
      plank: 'Корпус — ровная линия от плеч до пят: не проваливай и не поднимай таз.',
    };
    // Шаг 7: итоговая асимметрия сторон. Среднее (право−лево) угла сгиба за все
    // повторы. Меньший угол = глубже = сторона работает больше; значит бОльший
    // угол — отстающая сторона. Порог 8° и минимум 3 повтора, чтобы не шуметь.
    let asymmetry: { weak: string; deg: number } | null = null;
    if (!isPlank && Array.isArray(s.asym) && s.asym.length >= 3) {
      const m = s.asym.reduce((x: number, y: number) => x + y, 0) / s.asym.length;
      const deg = Math.round(Math.abs(m));
      if (deg >= 8) asymmetry = { weak: m > 0 ? 'правая' : 'левая', deg };
    }
    const asymTip = asymmetry
      ? ` ⚖️ Асимметрия: ${asymmetry.weak} сторона отстаёт на ~${asymmetry.deg}° — добавь односторонние упражнения на неё.`
      : '';

    // Шаг 9: средний темп фаз по чистым повторам (эксцентрика/концентрика, сек).
    const tempoReps = (s.repLog || []).filter((r: any) => r.good && (r.ecc > 0 || r.con > 0));
    const avgEcc = tempoReps.length ? +(tempoReps.reduce((x: number, r: any) => x + (r.ecc || 0), 0) / tempoReps.length).toFixed(1) : 0;
    const avgCon = tempoReps.length ? +(tempoReps.reduce((x: number, r: any) => x + (r.con || 0), 0) / tempoReps.length).toFixed(1) : 0;
    const tempo = (avgEcc > 0 || avgCon > 0) ? { ecc: avgEcc, con: avgCon } : null;
    // Совет по темпу: контролируемый негатив (эксцентрика ≥ концентрики) растит силу.
    const tempoTip = (tempo && !isPlank && avgEcc > 0 && avgEcc < avgCon * 0.6)
      ? ` ⏱️ Опускайся медленнее (сейчас вниз ${avgEcc}с / вверх ${avgCon}с) — контролируемый негатив даёт больше результата.`
      : '';

    // Шаг 10: итог усталости — падение глубины первой трети сета против последней.
    let fatigue: { drop: number } | null = null;
    if (!isPlank && (s.repLog || []).length >= 6) {
      const n = s.repLog.length, k = Math.max(2, Math.floor(n / 3));
      const first = s.repLog.slice(0, k), last = s.repLog.slice(-k);
      const fd = first.reduce((x: number, r: any) => x + r.depth, 0) / first.length;
      const ld = last.reduce((x: number, r: any) => x + r.depth, 0) / last.length;
      const drop = fd > 0 ? (fd - ld) / fd : 0;
      if (drop >= 0.12) fatigue = { drop: Math.round(drop * 100) };
    }
    const fatigueTip = fatigue
      ? ` 📉 Усталость: к концу подхода глубина упала на ~${fatigue.drop}%. Это нормальная работа до отказа — следи, чтобы техника не разваливалась.`
      : '';

    const recommend = (isPlank
      ? (quality >= 85 ? 'Отличная стабильность корпуса! Держи так и увеличивай время.' : 'Работай над ровностью корпуса — не провисай и не задирай таз.')
      : topFault ? `Главная ошибка: «${topFault}». ${EX_TIPS[exercise] || ''}`
      : `Техника на высоте — добавляй объём. ${EX_TIPS[exercise] || ''}`) + asymTip + tempoTip + fatigueTip;

    // Шаг 12: персональный разбор — приоритизированный синтез всех сигналов сессии
    // с конкретной целью на следующий раз (детерминированно, из данных подхода).
    const insights: string[] = [];
    insights.push(isPlank
      ? (grade === 'A' ? `Отличная стабильность корпуса — ${quality}%.` : `Ровность корпуса ${quality}% — работай над жёсткостью средней части.`)
      : (grade === 'A' ? `Отличная сессия — качество ${quality}% при ${s.reps} повторах.`
        : grade === 'B' ? `Хорошая работа — ${quality}%, есть куда расти.`
        : `Качество ${quality}% — сейчас важнее техника, чем количество.`));
    if (topFault) insights.push(`Приоритет: убрать «${topFault}». ${EX_TIPS[exercise] || ''}`);
    if (!isPlank && s.amps.length >= 3 && stdev(s.amps) > 18)
      insights.push('Глубина скачет от повтора к повтору — держи одинаковую амплитуду на каждом повторе.');
    if (asymmetry) insights.push(`Дисбаланс: ${asymmetry.weak} сторона отстаёт на ~${asymmetry.deg}° — добавь односторонние движения на неё.`);
    if (tempo && !isPlank && avgEcc > 0 && avgEcc < avgCon * 0.6)
      insights.push(`Темп: опускайся медленнее (вниз ${avgEcc}с / вверх ${avgCon}с) — контролируемый негатив растит силу.`);
    if (fatigue) insights.push(`К концу подхода глубина упала на ~${fatigue.drop}% — это работа до отказа, следи за техникой на последних повторах.`);
    if (!isPlank) {
      const goal = grade === 'A' ? s.reps + 2 : Math.max(s.reps, s.good + 1);
      insights.push(grade === 'A'
        ? `Цель на следующий раз: ${goal} чистых повторов или усложни вариацию.`
        : `Цель на следующий раз: ${goal} чистых повторов с полной амплитудой.`);
    } else {
      insights.push('Цель на следующий раз: удерживай дольше, сохраняя ровную линию корпуса.');
    }

    // Радар качества (Lift-стиль) для упражнений: 5 осей 0..100.
    let qualityRadar: { tech: number; depth: number; stab: number; tempo: number; sym: number } | null = null;
    if (!isPlank) {
      const depthStab = s.amps.length >= 2 ? Math.max(0, 100 - stdev(s.amps) * 2.5) : (s.reps ? 70 : 0);
      const tempoScore = (tempo && avgEcc > 0 && avgCon > 0)
        ? Math.max(30, Math.min(100, 100 - Math.abs(avgEcc - avgCon) * 18))
        : (s.reps ? 70 : 0);
      const symScore = asymmetry ? Math.max(0, 100 - asymmetry.deg * 4) : (s.reps ? 100 : 0);
      qualityRadar = {
        tech: quality,
        depth: avgAmp,
        stab: Math.round(depthStab),
        tempo: Math.round(tempoScore),
        sym: Math.round(symScore),
      };
    }

    const res = { kind: 'exercise', exercise, reps: s.reps, good: s.good, bad: s.bad, duration_sec: dur,
      quality, grade, avgAmp, speed, recommend, faults: faultsList, tip: EX_TIPS[exercise] || '',
      asymmetry, repLog: s.repLog || [], tempo, fatigue, insights, qualityRadar };
    setResult(res);
    setPhase('result');
    await afterSession(exercise, isPlank ? dur : s.reps);
    try {
      // Детальный разбор — для тренерского дашборда (поповторный лог/темп/асимметрия/усталость/инсайты).
      const detail = {
        avgAmp, speed, tempo, asymmetry, fatigue, insights,
        model3D, faults: faultsList,
        repLog: (s.repLog || []).map((r: any) => ({ i: r.i, depth: r.depth, good: r.good, fault: r.fault, ecc: r.ecc, con: r.con })),
      };
      await api.lmSave({ exercise, reps: s.reps, good_reps: s.good, bad_reps: s.bad,
        duration_sec: dur, quality, grade, detail });
    } catch { /* история необязательна */ }
  }

  const isDribble = kindRef.current === 'dribble';
  const isMobility = kindRef.current === 'mobility';
  const isBarbell = kindRef.current === 'barbell';

  if (!ready) {
    return <div className="fade-in" style={{ padding: 30, textAlign: 'center', color: 'var(--text2)' }}>Загрузка…</div>;
  }

  const pendingPrice = pending ? (prices[pending.kind] ?? 0) : 0;
  const pendingLabel = pending
    ? (pending.kind === 'dribble' ? 'Тренировка дриблинга'
      : pending.kind === 'barbell' ? `Замер штанги (${barWeight} кг)`
      : pending.kind === 'mobility' ? (MOBILITY.find(m => m.key === pending.key)?.label || 'Тест мобильности')
      : (EXERCISES.find(e => e.key === pending.key)?.label || 'Упражнение'))
    : '';

  // ── Лайв-замеры временно закрыты для атлетов (дорабатываем). Тренеры/админы
  //    сохраняют доступ для тестирования. Весь функционал ниже НЕ удалён — просто
  //    закрыт этим гейтом, снять его = убрать этот if. ──
  if (meLoaded && !isStaff) {
    return (
      <div className="fade-in">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '16px 14px 4px' }}>
          <button className="btn btn-ghost btn-sm" aria-label="Назад" onClick={() => navigate('/shop')} style={{ borderRadius: 10 }}><Icon name="arrow" size={20} style={{ transform: 'rotate(180deg)' }} /></button>
          <div style={{ fontWeight: 800, fontSize: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Icon name="video" size={24} /> Лайв замеры
          </div>
        </div>
        <div style={{ padding: '48px 24px', textAlign: 'center' }}>
          <div style={{ marginBottom: 12 }}><Icon name="gear" size={52} /></div>
          <div style={{ fontWeight: 900, fontSize: 22, marginBottom: 8 }}>Скоро</div>
          <div style={{ fontSize: 14, color: 'var(--text2)', lineHeight: 1.5, maxWidth: 320, margin: '0 auto' }}>
            Лайв-замеры на доработке — мы улучшаем точность анализа техники.
            Функция вернётся обновлённой. Спасибо за терпение!
          </div>
          <button className="btn btn-cyan" style={{ marginTop: 22, minWidth: 160 }} onClick={() => navigate('/shop')}>
            Вернуться
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fade-in">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '16px 14px 4px' }}>
        <button className="btn btn-ghost btn-sm" onClick={() => {
          // Из активного (оплаченного) замера выходим только после подтверждения —
          // чтобы случайно не выйти, потеряв монеты и не сделав замер.
          if (phase === 'active') setConfirmExit(true);
          else { stopSession(); navigate('/shop'); }
        }} aria-label="Назад" style={{ borderRadius: 10 }}><Icon name="arrow" size={20} style={{ transform: 'rotate(180deg)' }} /></button>
        <div style={{ fontWeight: 800, fontSize: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Icon name="video" size={24} /> Лайв замеры
        </div>
      </div>

      <div style={{ padding: '8px 14px 24px' }}>
        {error && <div className="error-box" style={{ marginBottom: 10 }} onClick={() => setError('')}>Ошибка: {error}</div>}

        {confirmExit && (
          <div className="modal-overlay" onClick={() => setConfirmExit(false)}>
            <div className="modal-sheet-center fade-in" onClick={e => e.stopPropagation()} style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>Внимание</div>
              <div style={{ fontWeight: 800, fontSize: 18, marginBottom: 8 }}>Выйти из замера?</div>
              <div style={{ fontSize: 14, color: 'var(--text2)', lineHeight: 1.5, marginBottom: 18 }}>
                Замер оплачен и ещё не завершён. Если выйдешь сейчас — <b>монеты не вернутся</b>, а результат не сохранится.
              </div>
              <button className="btn btn-cyan" style={{ width: '100%', marginBottom: 8 }}
                onClick={() => setConfirmExit(false)}>Остаться и продолжить</button>
              <button className="btn btn-ghost" style={{ width: '100%' }}
                onClick={() => { setConfirmExit(false); stopSession(); navigate('/shop'); }}>Всё равно выйти</button>
            </div>
          </div>
        )}

        {phase === 'select' && (
          <>
            {/* Статус модели ИИ (предзагрузка) */}
            <div style={{
              display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, fontSize: 12,
              padding: '8px 12px', borderRadius: 10,
              background: modelReady ? 'rgba(0,200,120,0.10)' : 'var(--surface2)',
              color: modelReady ? 'var(--green)' : 'var(--text2)',
            }}>
              <Icon name={modelReady ? 'check' : 'clock'} size={18} />
              {modelReady
                ? (model3D
                    ? 'Модель распознавания готова · 3D-анализ техники (углы точны при любом ракурсе)'
                    : 'Модель распознавания готова — замеры запустятся сразу')
                : 'Готовим модель распознавания… можно начинать, запуск чуть дольше в первый раз'}
            </div>

            {/* Вход в тренерский разбор — только для тренеров/админов */}
            {isStaff && (
              <button className="btn btn-ghost" style={{ width: '100%', marginBottom: 12, justifyContent: 'center' }}
                onClick={() => navigate('/trainer-measures')}>
                 Разбор замеров игроков
              </button>
            )}

            {/* Мой прогресс по дням */}
            <div style={{ marginBottom: 12 }}>
              <button onClick={() => setShowProgress(v => !v)} style={{
                width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12,
                padding: '11px 14px', cursor: 'pointer', color: 'var(--text)', fontWeight: 800, fontSize: 14,
              }}>
                <span> Мой прогресс по дням</span>
                <Icon name="chevron" size={16} style={{ transform: `rotate(${showProgress ? -90 : 90}deg)` }} />
              </button>
              {showProgress && (
                <div style={{ marginTop: 8 }}>
                  {Object.keys(progAll).length === 0 ? (
                    <div style={{ fontSize: 12, color: 'var(--text2)', textAlign: 'center', padding: '10px 0', lineHeight: 1.5 }}>
                      Пока мало данных. Сделай несколько замеров — здесь появится динамика по дням и видно будет рост.
                    </div>
                  ) : Object.entries(progAll).map(([key, pts]) => {
                    const vals = pts.map(p => p.value);
                    const first = vals[0] ?? 0, last = vals[vals.length - 1] ?? 0;
                    const delta = +(last - first).toFixed(1);
                    const unit = recordUnit(key);
                    const mn = Math.min(...vals), mx = Math.max(...vals), rng = mx - mn || 1;
                    const W = 260, H = 44;
                    const path = pts.map((p, i) => {
                      const x = pts.length > 1 ? (i / (pts.length - 1)) * W : 0;
                      const y = H - 5 - ((p.value - mn) / rng) * (H - 10);
                      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                    }).join(' ');
                    const up = delta >= 0;
                    return (
                      <div key={key} style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: '10px 12px', marginBottom: 8 }}>
                        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 4 }}>
                          <span style={{ fontSize: 13, fontWeight: 700, flex: 1 }}>{measureLabel(key)}</span>
                          <span style={{ fontSize: 12, color: 'var(--gold)', fontWeight: 700, marginRight: 8 }}><Icon name="trophy" size={16} /> {records[key]}{unit}</span>
                          <span style={{ fontSize: 12, fontWeight: 800, color: delta === 0 ? 'var(--text2)' : up ? 'var(--green)' : 'var(--red)' }}>
                            {delta === 0 ? '0' : `${up ? '+' : '-'}${Math.abs(delta)}${unit}`}
                          </span>
                        </div>
                        <svg width="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ display: 'block' }}>
                          <path d={path} fill="none" stroke={up ? 'var(--green)' : 'var(--cyan)'} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
                          {pts.map((p, i) => {
                            const x = pts.length > 1 ? (i / (pts.length - 1)) * W : 0;
                            const y = H - 5 - ((p.value - mn) / rng) * (H - 10);
                            return <circle key={i} cx={x} cy={y} r="2" fill={up ? 'var(--green)' : 'var(--cyan)'} />;
                          })}
                        </svg>
                        <div style={{ fontSize: 10, color: 'var(--text2)', marginTop: 2 }}>
                          {pts.length} замеров · от {first}{unit} до {last}{unit}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Недельная цель + баланс */}
            {weekly && (
              <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: '12px 14px', marginBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <div style={{ fontWeight: 800, fontSize: 14, flex: 1 }}> Цель недели: {weekly.this_week}/{weekly.goal} замеров</div>
                  <div style={{ fontSize: 12, color: 'var(--gold)', fontWeight: 700 }}><Icon name="coin" size={16} /> {Math.round(coins)} ₳</div>
                </div>
                <div style={{ height: 7, borderRadius: 99, background: 'var(--surface2)', overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${Math.min(100, weekly.this_week / weekly.goal * 100)}%`, background: 'linear-gradient(90deg, var(--blue), var(--cyan))' }} />
                </div>
                <div style={{ fontSize: 11, color: 'var(--text2)', marginTop: 6 }}>
                  Прошлая неделя: {weekly.last_week}{weekly.this_week > weekly.last_week ? ' · ты идёшь лучше ' : weekly.this_week < weekly.last_week ? ' · добавь активности' : ''}
                </div>
                {freeAvailable && (
                  <div style={{ fontSize: 12, color: 'var(--green)', fontWeight: 700, marginTop: 6 }}> Первый замер сегодня — бесплатно</div>
                )}
              </div>
            )}

            {/* ASA Combine: атлетический рейтинг из всех замеров + буст к карточным боям */}
            {combine && (
              <div style={{ background: 'linear-gradient(135deg, rgba(255,184,0,0.10), rgba(0,200,240,0.10))', border: '1px solid rgba(255,184,0,0.35)', borderRadius: 16, padding: 14, marginBottom: 14 }}>
                <button onClick={() => setShowCombine(v => !v)} style={{
                  width: '100%', display: 'flex', alignItems: 'center', gap: 10, background: 'none',
                  border: 'none', cursor: 'pointer', color: 'var(--text)', padding: 0, textAlign: 'left',
                }}>
                  <Icon name="medal" size={26} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 900, fontSize: 15 }}>ASA Combine · атлетический рейтинг</div>
                    <div style={{ fontSize: 11, color: 'var(--text2)', marginTop: 2 }}>
                      Твоя реальная форма усиливает команду в карточных боях: сейчас <b style={{ color: 'var(--gold)' }}>+{combine.boost_pct}%</b> к силе состава
                    </div>
                  </div>
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: 22, fontWeight: 900, color: 'var(--gold)' }}>{combine.score}</div>
                    <div style={{ fontSize: 9, color: 'var(--text2)' }}>из 100</div>
                  </div>
                  <Icon name="chevron" size={16} style={{ transform: `rotate(${showCombine ? -90 : 90}deg)` }} />
                </button>
                {showCombine && (
                  <div style={{ marginTop: 10 }}>
                    {combine.items.map(it => (
                      <div key={it.key} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '5px 0', fontSize: 12 }}>
                        <Icon name="medal" size={20} />
                        <span style={{ width: 104, color: 'var(--text2)' }}>{it.label}</span>
                        <div style={{ flex: 1, height: 6, borderRadius: 99, background: 'var(--surface2)', overflow: 'hidden' }}>
                          <div style={{ height: '100%', width: `${it.score}%`, background: it.score >= 70 ? 'var(--green)' : it.score > 0 ? 'var(--cyan)' : 'transparent' }} />
                        </div>
                        <span style={{ width: 66, textAlign: 'right', fontWeight: 700, color: it.done ? 'var(--text)' : 'var(--text2)' }}>
                          {it.done ? `${it.best} / ${it.target} ${it.unit}` : '—'}
                        </span>
                      </div>
                    ))}
                    {/* Инструкция: как работает комбайн, что делать, что нажимать */}
                    <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: '10px 12px', marginTop: 10, fontSize: 12, lineHeight: 1.55, color: 'var(--text2)' }}>
                      <div style={{ fontWeight: 800, fontSize: 13, color: 'var(--text)', marginBottom: 6 }}> Как работает ASA Combine</div>
                      <div style={{ marginBottom: 5 }}><b style={{ color: 'var(--text)' }}>1.</b> Проходи замеры на этом экране: упражнения (отжимания, подтягивания, приседания, планка), дриблинг и тесты мобильности. Просто выбери карточку ниже и нажми «Оплатить и начать» — первый замер каждый день бесплатный.</div>
                      <div style={{ marginBottom: 5 }}><b style={{ color: 'var(--text)' }}>2.</b> У каждой дисциплины есть цель (например, отжимания — 40). Твой ЛУЧШИЙ результат за всё время превращается в очки: достиг цели — 100 очков за дисциплину.</div>
                      <div style={{ marginBottom: 5 }}><b style={{ color: 'var(--text)' }}>3.</b> Рейтинг — среднее по всем {combine.total} дисциплинам. Не прошёл дисциплину — она даёт 0, поэтому выгодно закрыть все шкалы выше.</div>
                      <div style={{ marginBottom: 5 }}><b style={{ color: 'var(--text)' }}>4.</b> Рейтинг усиливает твою команду в разделе «Карточные бои»: до +{combine.boost_max_pct ?? 8}% к атаке, защите и вратарю в каждом матче. Бонус применяется автоматически — ничего включать не нужно.</div>
                      <div><b style={{ color: 'var(--text)' }}>5.</b> Побил личный рекорд в любом замере — рейтинг и бонус пересчитаются сразу. Тренируешься в реале и побеждаешь в игре.</div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Штанга (VBT): скорость грифа, темп, мощность + запись подхода */}
            <div style={{ fontSize: 13, color: 'var(--text2)', marginBottom: 10 }}>Штанга · скорость грифа, темп, мощность + запись</div>
            <div style={{ background: 'linear-gradient(135deg, rgba(0,200,240,0.12), rgba(27,79,196,0.12))', border: '1px solid rgba(0,200,240,0.35)', borderRadius: 16, padding: 14, marginBottom: 18 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                <Icon name="dumbbell" size={34} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 800, fontSize: 16 }}>Штанга (VBT)</div>
                  <div style={{ fontSize: 11, color: 'var(--text2)', lineHeight: 1.35 }}>Трекинг грифа, скорость по росту, повторы/темп. Запись с метриками придёт в Telegram.</div>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 10 }}>
                <span style={{ fontSize: 13, color: 'var(--text2)' }}>Вес:</span>
                <button onClick={() => setBarWeight(w => Math.max(0, w - 5))}
                  style={{ width: 38, height: 38, borderRadius: 10, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--text)', fontWeight: 800, fontSize: 16, cursor: 'pointer' }}>−</button>
                <input type="number" inputMode="numeric" value={barWeight}
                  onChange={e => setBarWeight(Math.max(0, Math.min(500, Number(e.target.value) || 0)))}
                  style={{ width: 76, textAlign: 'center', fontWeight: 800, fontSize: 17, padding: '7px 4px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--text)' }} />
                <span style={{ fontSize: 13, color: 'var(--text2)' }}>кг</span>
                <button onClick={() => setBarWeight(w => Math.min(500, w + 5))}
                  style={{ width: 38, height: 38, borderRadius: 10, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--text)', fontWeight: 800, fontSize: 16, cursor: 'pointer' }}>+</button>
              </div>
              <button className="btn btn-cyan" style={{ width: '100%', fontWeight: 800 }}
                onClick={() => requestStart('barbell', 'barbell')}>
                 Начать замер штанги
              </button>
            </div>

            <div style={{ fontSize: 13, color: 'var(--text2)', marginBottom: 10 }}>Упражнения · считаем повторы и технику</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 18 }}>
              {EXERCISES.map(e => (
                <button key={e.key} onClick={() => requestStart('exercise', e.key)} style={cardStyle}>
                  <Icon name={e.icon} size={32} />
                  <div style={{ fontWeight: 800, fontSize: 15, marginTop: 4 }}>{e.label}</div>
                  <div style={{ fontSize: 11, color: 'var(--text2)', marginTop: 2, lineHeight: 1.3 }}>{e.desc}</div>
                  <RecordBadge value={records[e.key]} unit={recordUnit(e.key)} />
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <div style={{ fontSize: 13, color: 'var(--text2)', flex: 1 }}>Мобильность · меряем подвижность суставов</div>
              {mobIdx && mobIdx.index != null && (
                <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--cyan)' }}>Индекс: {mobIdx.index}/100</div>
              )}
            </div>
            {mobIdx && mobIdx.index == null && (
              <div style={{ fontSize: 11, color: 'var(--text2)', marginBottom: 8 }}>Пройди тесты, чтобы получить общий индекс мобильности.</div>
            )}
            {mobIdx && mobIdx.index != null && (
              <div style={{ marginBottom: 10 }}>
                <button onClick={() => setShowTrend(s => !s)} style={{
                  background: 'none', border: 'none', cursor: 'pointer', color: 'var(--cyan)', fontSize: 12, fontWeight: 700, padding: '2px 0',
                }}>График мобильности <Icon name="chevron" size={16} style={{ transform: `rotate(${showTrend ? -90 : 90}deg)` }} /></button>
                {showTrend && (
                  <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: '10px 12px', marginTop: 6 }}>
                    <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
                      {(['week', 'month'] as const).map(p => (
                        <button key={p} onClick={() => setTrendPeriod(p)} style={{
                          padding: '4px 12px', borderRadius: 8, cursor: 'pointer', fontSize: 12, fontWeight: 700,
                          border: '1px solid ' + (trendPeriod === p ? 'var(--cyan)' : 'var(--border)'),
                          background: trendPeriod === p ? 'rgba(0,200,240,0.15)' : 'transparent',
                          color: trendPeriod === p ? 'var(--cyan)' : 'var(--text2)',
                        }}>{p === 'week' ? 'Недели' : 'Месяцы'}</button>
                      ))}
                    </div>
                    {trend.length > 1 ? (
                      <>
                        <Sparkline data={trend.map(t => t.index)} />
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--text2)', marginTop: 2 }}>
                          <span>{trend[0].label}: {trend[0].index}</span>
                          <span>{trend[trend.length - 1].label}: {trend[trend.length - 1].index}</span>
                        </div>
                      </>
                    ) : (
                      <div style={{ fontSize: 12, color: 'var(--text2)', textAlign: 'center', padding: '6px 0' }}>Мало данных — пройди тесты в разные недели.</div>
                    )}
                  </div>
                )}
              </div>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 18 }}>
              {MOBILITY.map(m => (
                <button key={m.key} onClick={() => requestStart('mobility', m.key)} style={cardStyle}>
                  <Icon name={m.icon} size={30} />
                  <div style={{ fontWeight: 800, fontSize: 14, marginTop: 4 }}>{m.label}</div>
                  <div style={{ fontSize: 11, color: 'var(--text2)', marginTop: 2, lineHeight: 1.3 }}>{m.desc}</div>
                  <RecordBadge value={records[m.key]} unit={recordUnit(m.key)} />
                </button>
              ))}
            </div>

            <button onClick={() => setDribPick(v => !v)} style={{
              width: '100%', padding: '18px', borderRadius: 18, cursor: 'pointer', border: 'none',
              background: 'linear-gradient(135deg, #1b4fc4, #00c8f0)', color: '#fff',
              display: 'flex', alignItems: 'center', gap: 12, boxShadow: '0 6px 18px rgba(0,140,200,0.35)',
            }}>
              <Icon name="hockey" size={36} />
              <div style={{ textAlign: 'left', flex: 1 }}>
                <div style={{ fontWeight: 900, fontSize: 18 }}>Тренировка дриблинга</div>
                <div style={{ fontSize: 12, opacity: 0.9 }}>
                  Веди реальную шайбу в светящиеся точки
                  {records['dribble'] != null ? ` · рекорд: ${records['dribble']} поп.` : ''}
                </div>
              </div>
              <Icon name="chevron" size={18} style={{ transform: `rotate(${dribPick ? -90 : 90}deg)` }} />
            </button>
            {dribPick && (
              <div style={{ marginTop: 10 }}>
                <div style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 8 }}>Выбери уровень — от него зависят время, размер точек и темп:</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                  {DRIB_LEVELS.map(l => (
                    <button key={l.key} onClick={() => requestStart('dribble', 'dribble', l.key)} style={{
                      padding: '12px 6px', borderRadius: 14, cursor: 'pointer', textAlign: 'center',
                      border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--text)',
                    }}>
                      <div style={{ fontWeight: 800, fontSize: 14 }}>{l.label}</div>
                      <div style={{ fontSize: 11, color: 'var(--text2)', marginTop: 2 }}>{l.sec}с</div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {phase === 'active' && (
          <>
            <div style={{ position: 'relative', borderRadius: 16, overflow: 'hidden', background: '#000', marginBottom: 12 }}>
              <video ref={videoRef} playsInline muted style={{ width: '100%', display: 'block', transform: (facing === 'user' && !isDribble) ? 'scaleX(-1)' : 'none' }} />
              <canvas ref={canvasRef} onClick={onCanvasTap}
                style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', transform: (facing === 'user' && !isDribble) ? 'scaleX(-1)' : 'none' }} />
              {/* Офскрин-холст для записи (видео+скелет+оверлей вшиваются сюда) */}
              <canvas ref={recCanvasRef} style={{ display: 'none' }} />
              {/* Переключить фронтальную/заднюю камеру — доступно в любом замере */}
              {!status && (
                <button onClick={switchCamera} title="Перевернуть камеру"
                  style={{
                    position: 'absolute', top: 10, right: 10, zIndex: 2,
                    background: 'rgba(0,0,0,0.6)', color: '#fff', border: 'none', borderRadius: 10,
                    padding: '6px 10px', cursor: 'pointer', fontWeight: 700, fontSize: 12,
                    display: 'flex', alignItems: 'center', gap: 6,
                  }}>
                  <Icon name="camera" size={18} /> {facing === 'user' ? 'Фронт' : 'Тыл'}
                </button>
              )}
              <div style={{ position: 'absolute', top: 10, left: 10, display: 'flex', gap: 8 }}>
                <span style={{ background: 'rgba(0,0,0,0.6)', color: '#fff', borderRadius: 10, padding: '4px 10px', fontWeight: 800, fontSize: 16 }}>
                  {isDribble ? `${dribInfo.hits} попаданий · ${dribInfo.left}с`
                    : isMobility ? `${mobVal}° · макс ${mobMax}°`
                    : isBarbell ? `${barLive.reps} повт · ${barLive.vel} м/с`
                    : exercise === 'plank' ? `${timer}с` : `${reps} повт.`}
                </span>
                {recording && (
                  <span style={{ background: recMB >= 38 ? 'rgba(255,140,0,0.92)' : 'rgba(255,45,85,0.9)', color: '#fff', borderRadius: 10, padding: '4px 10px', fontWeight: 800, fontSize: 13, display: 'flex', alignItems: 'center', gap: 5 }}>
                    <span style={{ width: 8, height: 8, borderRadius: 5, background: '#fff' }} className="pulse" /> REC · {recMB} МБ / 45
                  </span>
                )}
              </div>
              {status && <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', background: 'rgba(0,0,0,0.5)', fontSize: 14 }}>{status}</div>}
            </div>
            {cue && (
              <div style={{ textAlign: 'center', fontWeight: 700, fontSize: 15, marginBottom: 12,
                color: cue.includes('Хорош') || cue.includes('Отлично') || cue.includes('Готово') ? 'var(--green)' : 'var(--gold)' }}>{uiLabel(cue)}</div>
            )}
            {/* Живой график сигнала — для упражнений и мобильности (как у штанги) */}
            {!isBarbell && !isDribble && graphData.length > 3 && (
              <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: '8px 10px', marginBottom: 10 }}>
                <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 4 }}>
                  {isMobility ? 'Угол в реальном времени' : exercise === 'plank' ? 'Ровность корпуса' : 'Фаза повтора'}
                </div>
                {(() => {
                  const d = graphData; const W = 220, Hh = 54; const N = Math.max(d.length, 2);
                  const pts = d.map((v, i) => `${((i / (N - 1)) * W).toFixed(1)},${(Hh - Math.max(0, Math.min(1, v)) * Hh).toFixed(1)}`).join(' ');
                  const area = `0,${Hh} ${pts} ${W},${Hh}`;
                  return (
                    <svg viewBox={`0 0 ${W} ${Hh}`} width="100%" style={{ display: 'block' }}>
                      <polygon points={area} fill="rgba(0,224,255,0.15)" />
                      <polyline points={pts} fill="none" stroke="var(--cyan)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
                    </svg>
                  );
                })()}
              </div>
            )}
            {isMobility && (
              <div style={{ fontSize: 12, color: 'var(--text2)', textAlign: 'center', marginBottom: 10 }}>
                {MOBILITY.find(m => m.key === exercise)?.hint}
              </div>
            )}
            {!isMobility && !isBarbell && !isDribble && EX_HOWTO[exercise] && (
              <div style={{ fontSize: 12, color: 'var(--text2)', lineHeight: 1.45, marginBottom: 10,
                background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, padding: '8px 10px' }}>
                {EX_HOWTO[exercise]}
              </div>
            )}
            {isBarbell && (
              <>
                {/* Живые метрики штанги */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginBottom: 8 }}>
                  <Stat label="Ср. скорость" value={`${barLive.meanVel} м/с`} color="var(--cyan)"
                    info="Средняя скорость подъёма снаряда в метрах в секунду. Чем выше — тем мощнее и взрывнее повтор. Для скоростно-силовой работы держи 0.8–1.0 м/с, для силы — 0.3–0.5 м/с." />
                  <Stat label="Пик" value={`${barLive.peakVel} м/с`} color="var(--gold)"
                    info="Пиковая (максимальная) скорость за повтор, м/с. Показывает самый взрывной момент подъёма." />
                  <Stat label="Мощность" value={`${barLive.power} Вт`} color="var(--green)"
                    info="Мощность в ваттах = вес × 9.81 × скорость. Сколько работы в единицу времени — главный показатель взрывной силы." />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
                  <Stat label="Вес снаряда" value={`${barWeightRef.current} кг`} color="var(--text)"
                    info="Рабочий вес штанги/снаряда, который ты указал перед подходом." />
                  <Stat label="Тоннаж" value={`${barLive.tonnage} кг`} color="var(--text)"
                    info="Суммарно поднятые килограммы за подход = вес × число повторов. Общий объём нагрузки." />
                </div>
                {/* Радар-пентагон (стиль Lift App): MOVE/FORM/STR/PWR/CONS + общий балл */}
                <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: 8, marginBottom: 8, display: 'flex', justifyContent: 'center' }}>
                  {(() => {
                    const R = barLive.radar || { move: 0, form: 0, str: 0, pwr: 0, cons: 0 };
                    const axes: [string, number][] = [['Движ', R.move], ['Форма', R.form], ['Сила', R.str], ['Мощь', R.pwr], ['Стаб', R.cons]];
                    const cx = 110, cy = 98, rad = 60;
                    const pt = (i: number, f: number): [number, number] => {
                      const a = -Math.PI / 2 + i * 2 * Math.PI / 5;
                      return [cx + Math.cos(a) * rad * f, cy + Math.sin(a) * rad * f];
                    };
                    const grid = [0.25, 0.5, 0.75, 1].map(f => axes.map((_, i) => pt(i, f).join(',')).join(' '));
                    const poly = axes.map(([, v], i) => pt(i, Math.max(0, Math.min(100, v)) / 100).join(',')).join(' ');
                    const avg = Math.round(axes.reduce((s, [, v]) => s + v, 0) / axes.length);
                    return (
                      <svg viewBox="0 0 220 200" width="100%" style={{ maxWidth: 260 }}>
                        {grid.map((g, i) => <polygon key={i} points={g} fill="none" stroke="var(--border)" strokeWidth="1" />)}
                        {axes.map((_, i) => { const [x, y] = pt(i, 1); return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="var(--border)" strokeWidth="1" />; })}
                        <polygon points={poly} fill="rgba(0,224,255,0.25)" stroke="var(--cyan)" strokeWidth="2" />
                        {axes.map(([lab, v], i) => { const [x, y] = pt(i, 1.28); return <text key={i} x={x} y={y} fill="var(--text2)" fontSize="10" textAnchor="middle" dominantBaseline="middle">{lab} {v}</text>; })}
                        <text x={cx} y={cy + 6} fill="var(--gold)" fontSize="22" fontWeight="900" textAnchor="middle">{avg}</text>
                      </svg>
                    );
                  })()}
                </div>
                {/* Живой график скорости по суставам (стиль Lift App) */}
                {barLive.jvHist && barLive.jvHist.hip.length > 3 && (
                  <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: '8px 10px', marginBottom: 8 }}>
                    <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 4 }}>Скорость по суставам, м/с</div>
                    {(() => {
                      const H = barLive.jvHist;
                      const series: [string, string, number[]][] = [['Бедро', 'var(--cyan)', H.hip], ['Колено', '#B57BFF', H.knee], ['Плечо', 'var(--green)', H.shoulder], ['Локоть', 'var(--gold)', H.elbow]];
                      const N = Math.max(...series.map(s => s[2].length), 1);
                      const maxV = Math.max(0.6, ...series.flatMap(s => s[2]));
                      const W = 220, Hh = 60;
                      const line = (arr: number[]) => arr.map((v, i) => `${(i / Math.max(1, N - 1)) * W},${(Hh - (v / maxV) * Hh).toFixed(1)}`).join(' ');
                      return (
                        <>
                          <svg viewBox={`0 0 ${W} ${Hh}`} width="100%" style={{ display: 'block' }}>
                            {series.map(([, c, arr], i) => arr.length > 1 ? <polyline key={i} points={line(arr)} fill="none" stroke={c} strokeWidth="2" strokeLinejoin="round" /> : null)}
                          </svg>
                          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: 11, color: 'var(--text2)', marginTop: 4 }}>
                            {series.map(([lab, c]) => <span key={lab}><span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 2, background: c, marginRight: 4 }} />{lab}</span>)}
                          </div>
                        </>
                      );
                    })()}
                  </div>
                )}
                <div style={{ fontSize: 11, color: 'var(--text2)', lineHeight: 1.45, marginBottom: 8,
                  background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, padding: '8px 10px' }}>
                  <b>Что значат цифры:</b> скорость — м/с (метры в секунду) подъёма снаряда; мощность — Вт (ватты) = вес × 9.81 × скорость;
                  тоннаж — суммарно поднятые кг. В таблице: <b>Конц</b> — фаза подъёма (концентрическая), <b>Эксц</b> — опускание (эксцентрическая), <b>Пик</b> — пиковая скорость повтора.
                </div>
                {barLive.table.length > 0 && (
                  <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: '8px 10px', marginBottom: 8, fontSize: 12 }}>
                    <div style={{ display: 'flex', color: 'var(--text2)', fontWeight: 700, marginBottom: 3 }}>
                      <span style={{ flex: 1 }}>Повт</span><span style={{ flex: 1 }}>Конц</span><span style={{ flex: 1 }}>Эксц</span><span style={{ flex: 1 }}>Скор</span><span style={{ flex: 1 }}>Пик</span>
                    </div>
                    {barLive.table.map(r => (
                      <div key={r.rep} style={{ display: 'flex' }}>
                        <span style={{ flex: 1 }}>{r.rep}</span><span style={{ flex: 1 }}>{r.con}с</span><span style={{ flex: 1 }}>{r.ecc}с</span><span style={{ flex: 1 }}>{r.vel}</span><span style={{ flex: 1 }}>{r.peak}</span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
            {/* Запись видео с метриками — доступна в любом замере */}
            <button className="btn" style={{ width: '100%', marginBottom: 8, fontWeight: 800,
              background: recording ? 'var(--red)' : 'linear-gradient(135deg, var(--cyan), var(--blue))', color: '#fff' }}
              disabled={recSending}
              onClick={() => { if (recording) stopRecording(); else startRecording(); }}>
              {recording ? ' Остановить и отправить' : recSending ? 'Отправка…' : (isBarbell ? ' Записать подход' : ' Записать видео')}
            </button>
            {recMsg && <div style={{ textAlign: 'center', fontSize: 13, marginBottom: 8, color: recMsg.includes('✓') ? 'var(--green)' : 'var(--text2)' }}>{recMsg === 'Видео отправлено тебе в Telegram ✓' ? 'Видео отправлено тебе в Telegram' : recMsg}</div>}
            {!isDribble && (
              <button className="btn btn-ghost btn-sm" style={{ width: '100%', marginBottom: 8 }}
                onClick={() => { const v = !voice; setVoice(v); voiceRef.current = v; }}>
                {voice ? ' Голос: вкл' : ' Голос: выкл'}
              </button>
            )}
            <button className="btn" style={{ width: '100%', background: 'var(--red)', color: '#fff' }}
              onClick={() => { if (isDribble) finishDribble(); else if (isBarbell) finishBarbell(); else finish(); }}>
              Завершить и показать результат
            </button>
          </>
        )}

        {phase === 'result' && result && result.kind === 'dribble' && (
          <>
            <div style={{ background: 'var(--surface)', borderRadius: 18, padding: '18px', textAlign: 'center', marginBottom: 12, border: '1px solid var(--border)' }}>
              <div style={{ fontSize: 13, color: 'var(--text2)' }}> Тренировка дриблинга</div>
              <div style={{ fontSize: 52, fontWeight: 900, color: 'var(--gold)', lineHeight: 1.1 }}>{result.hits}</div>
              <div style={{ fontSize: 13, color: 'var(--text2)' }}>точек поражено</div>
              <div style={{ display: 'inline-block', marginTop: 8, padding: '4px 14px', borderRadius: 20, fontWeight: 800,
                background: 'rgba(0,200,240,0.15)', color: 'var(--cyan)' }}>Уровень {result.level} · точность {result.accuracy}%</div>
            </div>
            <RecordResult isRecord={isRecord} progress={progress} />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
              <Stat label="Попаданий" value={`${result.hits}`} color="var(--green)" />
              <Stat label="Промахов" value={`${result.miss}`} color="var(--red)" />
            </div>
            <div style={{ background: 'rgba(0,200,240,0.07)', borderRadius: 12, padding: '12px 14px', fontSize: 13, lineHeight: 1.5, marginBottom: 12 }}>{uiLabel(result.recommend)}</div>
            <ShareRow sharing={sharing} shareMsg={shareMsg} recMsg={recMsg} onShare={shareResult} />
            <button className="btn btn-cyan" style={{ width: '100%', marginBottom: 8 }} onClick={() => setPhase('select')}>Ещё раз</button>
            <button className="btn btn-ghost" style={{ width: '100%' }} onClick={() => navigate('/shop')}>В магазин</button>
          </>
        )}

        {phase === 'result' && result && result.kind === 'mobility' && (
          <>
            <div style={{ background: 'var(--surface)', borderRadius: 18, padding: '18px', textAlign: 'center', marginBottom: 12, border: '1px solid var(--border)' }}>
              <div style={{ fontSize: 13, color: 'var(--text2)' }}>{result.label}</div>
              <div style={{ fontSize: 52, fontWeight: 900, color: 'var(--gold)', lineHeight: 1.1 }}>{result.maxV}°</div>
              <div style={{ fontSize: 13, color: 'var(--text2)' }}>макс. амплитуда (цель {result.target}°)</div>
              <div style={{ display: 'inline-block', marginTop: 8, padding: '4px 14px', borderRadius: 20, fontWeight: 800,
                background: 'rgba(0,200,240,0.15)', color: 'var(--cyan)' }}>Оценка: {result.grade} · {result.quality}%</div>
            </div>
            <RecordResult isRecord={isRecord} progress={progress} />
            <div style={{ background: 'rgba(0,200,240,0.07)', borderRadius: 12, padding: '12px 14px', fontSize: 13, lineHeight: 1.5, marginBottom: 12 }}>{uiLabel(result.recommend)}</div>
            <div style={{ fontSize: 11, color: 'var(--text2)', textAlign: 'center', marginBottom: 12 }}>Оценка приблизительная — измерение по одной камере.</div>
            <ShareRow sharing={sharing} shareMsg={shareMsg} recMsg={recMsg} onShare={shareResult} />
            <button className="btn btn-cyan" style={{ width: '100%', marginBottom: 8 }} onClick={() => setPhase('select')}>Ещё тест</button>
            <button className="btn btn-ghost" style={{ width: '100%' }} onClick={() => navigate('/shop')}>В магазин</button>
          </>
        )}

        {phase === 'result' && result && result.kind === 'exercise' && (
          <>
            <div style={{ background: 'var(--surface)', borderRadius: 18, padding: '18px', textAlign: 'center', marginBottom: 12, border: '1px solid var(--border)' }}>
              <div style={{ fontSize: 13, color: 'var(--text2)' }}>{EXERCISES.find(e => e.key === result.exercise)?.label}</div>
              <div style={{ fontSize: 52, fontWeight: 900, color: 'var(--gold)', lineHeight: 1.1 }}>
                {result.exercise === 'plank' ? `${result.duration_sec}с` : result.reps}
              </div>
              <div style={{ fontSize: 13, color: 'var(--text2)' }}>{result.exercise === 'plank' ? 'удержание' : 'повторений'}</div>
              <div style={{ display: 'inline-block', marginTop: 8, padding: '4px 14px', borderRadius: 20, fontWeight: 800,
                background: 'rgba(0,200,240,0.15)', color: 'var(--cyan)' }}>Оценка: {result.grade} · {result.quality}%</div>
            </div>
            <RecordResult isRecord={isRecord} progress={progress} />

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
              {result.exercise !== 'plank' && (
                <>
                  <Stat label="Правильных" value={`${result.good}`} color="var(--green)" />
                  <Stat label="С ошибками" value={`${result.bad}`} color="var(--red)" />
                  <Stat label="Ср. амплитуда" value={`${result.avgAmp}%`} color="var(--cyan)" />
                  <Stat label="Скорость" value={`${result.speed}/мин`} color="var(--purple)" />
                </>
              )}
              {result.exercise === 'plank' && (
                <>
                  <Stat label="Ровность корпуса" value={`${result.quality}%`} color="var(--green)" />
                  <Stat label="Длительность" value={`${result.duration_sec}с`} color="var(--cyan)" />
                </>
              )}
            </div>

            {/* Радар качества (Lift-стиль) */}
            {result.qualityRadar && (
              <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: 8, marginBottom: 12, display: 'flex', justifyContent: 'center' }}>
                {(() => {
                  const R = result.qualityRadar;
                  const axes: [string, number][] = [['Техн', R.tech], ['Глуб', R.depth], ['Стаб', R.stab], ['Темп', R.tempo], ['Симм', R.sym]];
                  const cx = 110, cy = 98, rad = 60;
                  const pt = (i: number, f: number): [number, number] => { const a = -Math.PI / 2 + i * 2 * Math.PI / 5; return [cx + Math.cos(a) * rad * f, cy + Math.sin(a) * rad * f]; };
                  const grid = [0.25, 0.5, 0.75, 1].map(f => axes.map((_, i) => pt(i, f).join(',')).join(' '));
                  const poly = axes.map(([, v], i) => pt(i, Math.max(0, Math.min(100, v)) / 100).join(',')).join(' ');
                  const avg = Math.round(axes.reduce((s, [, v]) => s + v, 0) / axes.length);
                  return (
                    <svg viewBox="0 0 220 200" width="100%" style={{ maxWidth: 260 }}>
                      {grid.map((g, i) => <polygon key={i} points={g} fill="none" stroke="var(--border)" strokeWidth="1" />)}
                      {axes.map((_, i) => { const [x, y] = pt(i, 1); return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="var(--border)" strokeWidth="1" />; })}
                      <polygon points={poly} fill="rgba(0,224,255,0.25)" stroke="var(--cyan)" strokeWidth="2" />
                      {axes.map(([lab, v], i) => { const [x, y] = pt(i, 1.28); return <text key={i} x={x} y={y} fill="var(--text2)" fontSize="10" textAnchor="middle" dominantBaseline="middle">{lab} {v}</text>; })}
                      <text x={cx} y={cy + 6} fill="var(--gold)" fontSize="22" fontWeight="900" textAnchor="middle">{avg}</text>
                    </svg>
                  );
                })()}
              </div>
            )}

            {/* Шаг 9: темп фаз (эксцентрика/концентрика) */}
            {result.tempo && (
              <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: '12px 14px', marginBottom: 12 }}>
                <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 8 }}> Темп повтора</div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <div style={{ flex: 1, textAlign: 'center', background: 'var(--surface2)', borderRadius: 10, padding: '8px 4px' }}>
                    <div style={{ fontSize: 20, fontWeight: 900, color: 'var(--cyan)' }}>{result.tempo.ecc}с</div>
                    <div style={{ fontSize: 11, color: 'var(--text2)' }}>вниз (негатив)</div>
                  </div>
                  <div style={{ flex: 1, textAlign: 'center', background: 'var(--surface2)', borderRadius: 10, padding: '8px 4px' }}>
                    <div style={{ fontSize: 20, fontWeight: 900, color: 'var(--purple)' }}>{result.tempo.con}с</div>
                    <div style={{ fontSize: 11, color: 'var(--text2)' }}>вверх (усилие)</div>
                  </div>
                </div>
              </div>
            )}

            {/* Шаг 7: баланс сторон (асимметрия) */}
            {result.asymmetry && (
              <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: '12px 14px', marginBottom: 12 }}>
                <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 8 }}> Баланс сторон</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: 12, color: result.asymmetry.weak === 'левая' ? 'var(--red)' : 'var(--text2)', width: 48 }}>Левая</span>
                  <div style={{ flex: 1, height: 10, borderRadius: 6, background: 'var(--surface2)', position: 'relative', overflow: 'hidden' }}>
                    <div style={{ position: 'absolute', left: '50%', top: 0, bottom: 0, width: 2, background: 'var(--border)' }} />
                    <div style={{ position: 'absolute', top: 0, bottom: 0,
                      ...(result.asymmetry.weak === 'правая'
                        ? { left: '50%', width: `${Math.min(50, result.asymmetry.deg * 2)}%`, background: 'var(--red)' }
                        : { right: '50%', width: `${Math.min(50, result.asymmetry.deg * 2)}%`, background: 'var(--red)' }) }} />
                  </div>
                  <span style={{ fontSize: 12, color: result.asymmetry.weak === 'правая' ? 'var(--red)' : 'var(--text2)', width: 48, textAlign: 'right' }}>Правая</span>
                </div>
                <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 8 }}>
                  {result.asymmetry.weak === 'правая' ? 'Правая' : 'Левая'} сторона отстаёт на ~{result.asymmetry.deg}°. Добавь односторонние упражнения на неё для симметрии.
                </div>
              </div>
            )}

            {/* Разбор техники: частота ошибок за подход */}
            {result.faults && result.faults.length > 0 && (
              <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: '12px 14px', marginBottom: 12 }}>
                <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 8 }}> Разбор техники</div>
                {result.faults.map((f: any) => (
                  <div key={f.name} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, padding: '4px 0', borderBottom: '1px solid var(--border)' }}>
                    <span style={{ color: 'var(--text2)' }}>{f.name}</span>
                    <span style={{ color: 'var(--red)', fontWeight: 700 }}>×{f.count}</span>
                  </div>
                ))}
              </div>
            )}
            {result.faults && result.faults.length === 0 && result.exercise !== 'plank' && (
              <div style={{ background: 'rgba(0,230,118,0.08)', borderRadius: 12, padding: '10px 14px', fontSize: 13, color: 'var(--green)', fontWeight: 700, marginBottom: 12 }}>
                 Чистая техника — ошибок не зафиксировано
              </div>
            )}

            {/* Шаг 8: поповторный таймлайн — высота = глубина, цвет = чисто/ошибка */}
            {result.repLog && result.repLog.length > 0 && (
              <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: '12px 14px', marginBottom: 12 }}>
                <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 10 }}> Разбор по повторам</div>
                <div style={{ display: 'flex', alignItems: 'flex-end', gap: 4, height: 84, overflowX: 'auto', paddingBottom: 4 }}>
                  {result.repLog.map((r: any) => (
                    <div key={r.i} title={`Повтор ${r.i}: глубина ${r.depth}%${r.fault ? ' · ' + r.fault : ''}`}
                      style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, minWidth: 22 }}>
                      <div style={{ width: 16, height: `${Math.max(8, Math.min(64, r.depth * 0.64))}px`, borderRadius: 4,
                        background: r.good ? 'var(--green)' : 'var(--red)' }} />
                      <span style={{ fontSize: 9, color: 'var(--text2)' }}>{r.i}</span>
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: 14, marginTop: 8, fontSize: 11, color: 'var(--text2)' }}>
                  <span><span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 2, background: 'var(--green)', marginRight: 4 }} />чисто</span>
                  <span><span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 2, background: 'var(--red)', marginRight: 4 }} />с ошибкой</span>
                  <span style={{ marginLeft: 'auto' }}>высота — глубина</span>
                </div>
                {result.repLog.some((r: any) => r.fault) && (
                  <div style={{ marginTop: 8, fontSize: 12, color: 'var(--text2)', lineHeight: 1.5 }}>
                    {result.repLog.filter((r: any) => r.fault).map((r: any) =>
                      `#${r.i} — ${r.fault}`).join(' · ')}
                  </div>
                )}
              </div>
            )}

            {/* Шаг 12: персональный разбор */}
            {result.insights && result.insights.length > 0 ? (
              <div style={{ background: 'linear-gradient(180deg, rgba(0,200,240,0.10), rgba(124,92,255,0.08))', border: '1px solid var(--border)', borderRadius: 12, padding: '12px 14px', marginBottom: 12 }}>
                <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 8 }}> Персональный разбор</div>
                {result.insights.map((t: string, i: number) => (
                  <div key={i} style={{ display: 'flex', gap: 8, fontSize: 13, lineHeight: 1.5, padding: '4px 0', color: i === 0 ? 'var(--text)' : 'var(--text2)' }}>
                    <Icon name={i === 0 ? 'dot' : 'arrow'} size={16} />
                    <span>{t}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ background: 'rgba(0,200,240,0.07)', borderRadius: 12, padding: '12px 14px', fontSize: 13, lineHeight: 1.5, marginBottom: 12 }}>
                {uiLabel(result.recommend)}
              </div>
            )}

            <ShareRow sharing={sharing} shareMsg={shareMsg} recMsg={recMsg} onShare={shareResult} />
            <button className="btn btn-cyan" style={{ width: '100%', marginBottom: 8 }} onClick={() => setPhase('select')}>Ещё подход</button>
            <button className="btn btn-ghost" style={{ width: '100%' }} onClick={() => navigate('/shop')}>В магазин</button>
          </>
        )}

        {phase === 'result' && result && result.kind === 'barbell' && (
          <>
            <div style={{ background: 'var(--surface)', borderRadius: 18, padding: '18px', textAlign: 'center', marginBottom: 12, border: '1px solid var(--border)' }}>
              <div style={{ fontSize: 13, color: 'var(--text2)' }}> Штанга · {result.weight} кг</div>
              <div style={{ fontSize: 52, fontWeight: 900, color: 'var(--gold)', lineHeight: 1.1 }}>{result.reps}</div>
              <div style={{ fontSize: 13, color: 'var(--text2)' }}>повторений</div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
              <Stat label="Ср. скорость" value={`${result.meanVel} м/с`} color="var(--cyan)" />
              <Stat label="Пик скорости" value={`${result.peakVel} м/с`} color="var(--gold)" />
              <Stat label="Тоннаж" value={`${result.tonnage} кг`} color="var(--green)" />
              <Stat label="Длительность" value={`${result.duration_sec}с`} color="var(--purple)" />
            </div>
            {result.table && result.table.length > 0 && (
              <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: '10px 12px', marginBottom: 12, fontSize: 13 }}>
                <div style={{ display: 'flex', color: 'var(--text2)', fontWeight: 700, marginBottom: 4 }}>
                  <span style={{ flex: 1 }}>Rep</span><span style={{ flex: 1 }}>Con</span><span style={{ flex: 1 }}>Ecc</span><span style={{ flex: 1 }}>Vel</span><span style={{ flex: 1 }}>Peak</span>
                </div>
                {result.table.map((r: any) => (
                  <div key={r.rep} style={{ display: 'flex' }}>
                    <span style={{ flex: 1 }}>{r.rep}</span><span style={{ flex: 1 }}>{r.con}с</span><span style={{ flex: 1 }}>{r.ecc}с</span><span style={{ flex: 1 }}>{r.vel}</span><span style={{ flex: 1 }}>{r.peak}</span>
                  </div>
                ))}
              </div>
            )}
            {recMsg && <div style={{ textAlign: 'center', fontSize: 13, marginBottom: 10, color: recMsg.includes('✓') ? 'var(--green)' : 'var(--text2)' }}>{recMsg === 'Видео отправлено тебе в Telegram ✓' ? 'Видео отправлено тебе в Telegram' : recMsg}</div>}
            <div style={{ fontSize: 11, color: 'var(--text2)', textAlign: 'center', marginBottom: 12 }}>Скорость оценочная (по росту, одна камера). Запись подхода приходит в Telegram.</div>
            <button className="btn btn-cyan" style={{ width: '100%', marginBottom: 8 }} onClick={() => setPhase('select')}>Ещё подход</button>
            <button className="btn btn-ghost" style={{ width: '100%' }} onClick={() => navigate('/shop')}>В магазин</button>
          </>
        )}

        {/* Подтверждение оплаты сессии */}
        {pending && (
          <div className="modal-overlay" onClick={() => !charging && setPending(null)}>
            <div className="modal-sheet fade-in" onClick={e => e.stopPropagation()} style={{ textAlign: 'center' }}>
              <div><Icon name={freeAvailable ? 'gift' : 'wallet'} size={40} /></div>
              <div style={{ fontWeight: 900, fontSize: 18, margin: '6px 0 2px' }}>{pendingLabel}</div>
              {freeAvailable ? (
                <div style={{ fontSize: 14, color: 'var(--green)', fontWeight: 700, marginBottom: 14 }}>
                  Первый замер сегодня — бесплатно!
                </div>
              ) : (
                <>
                  <div style={{ fontSize: 14, color: 'var(--text2)', marginBottom: 4 }}>
                    Стоимость замера: <b style={{ color: 'var(--gold)' }}>{pendingPrice} ₳</b>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 14 }}>
                    У тебя: {Math.round(coins)} ₳. Списать и начать?
                  </div>
                </>
              )}
              {error && <div className="error-box" style={{ marginBottom: 10 }} onClick={() => setError('')}>{error}</div>}
              <button className="btn btn-cyan" style={{ width: '100%', marginBottom: 8 }}
                disabled={charging || (!freeAvailable && coins < pendingPrice)} onClick={confirmStart}>
                {charging ? '…' : freeAvailable ? 'Начать бесплатно' : coins < pendingPrice ? 'Недостаточно монет' : `Оплатить ${pendingPrice} ₳ и начать`}
              </button>
              <button className="btn btn-ghost" style={{ width: '100%' }} disabled={charging} onClick={() => setPending(null)}>Отмена</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const cardStyle: CSSProperties = {
  background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16,
  padding: '16px 12px', cursor: 'pointer', textAlign: 'left', color: 'var(--text)',
};

function recordUnit(key: string): string {
  if (key === 'plank') return 'с';
  if (key === 'dribble') return ' поп.';
  if (key.startsWith('mob_')) return '°';
  return ' повт.';
}

function measureLabel(key: string): string {
  const ex = EXERCISES.find(e => e.key === key); if (ex) return ex.label;
  const mb = MOBILITY.find(m => m.key === key); if (mb) return mb.label;
  if (key === 'dribble') return 'Дриблинг';
  if (key === 'plank') return 'Планка';
  if (key === 'barbell') return 'Штанга';
  return key;
}

function RecordBadge({ value, unit }: { value?: number; unit: string }) {
  if (value == null) return null;
  return (
    <div style={{ fontSize: 11, color: 'var(--gold)', fontWeight: 700, marginTop: 4 }}>
       рекорд: {value}{unit}
    </div>
  );
}

function ShareRow({ sharing, shareMsg, recMsg, onShare }: { sharing: boolean; shareMsg: string; recMsg?: string; onShare: () => void }) {
  return (
    <>
      {recMsg && (
        <div style={{ fontSize: 12, color: recMsg.includes('✓') ? 'var(--green)' : 'var(--text2)', textAlign: 'center', marginBottom: 8 }}>
          {recMsg === 'Видео отправлено тебе в Telegram ✓' ? 'Видео отправлено тебе в Telegram' : recMsg}
        </div>
      )}
      <button className="btn btn-ghost" style={{ width: '100%', marginBottom: 8 }} disabled={sharing} onClick={onShare}>
        {sharing ? '…' : ' Поделиться результатом'}
      </button>
      {shareMsg && <div style={{ fontSize: 12, color: 'var(--green)', textAlign: 'center', marginBottom: 8 }}>{shareMsg === 'Отправлено в Telegram — можешь переслать друзьям 📲' ? 'Отправлено в Telegram — можешь переслать друзьям' : shareMsg}</div>}
    </>
  );
}

function RecordResult({ isRecord, progress }: { isRecord: boolean; progress: { value: number }[] }) {
  return (
    <>
      {isRecord && (
        <div style={{ textAlign: 'center', fontWeight: 800, color: 'var(--gold)', fontSize: 15, marginBottom: 12 }}>
           Новый личный рекорд!
        </div>
      )}
      {progress.length > 1 && (
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14, padding: '10px 12px', marginBottom: 12 }}>
          <div style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 4 }}>Прогресс · последние {progress.length}</div>
          <Sparkline data={progress.map(p => p.value)} />
        </div>
      )}
    </>
  );
}

function Sparkline({ data }: { data: number[] }) {
  if (data.length < 2) return null;
  const w = 240, h = 44, pad = 4;
  const max = Math.max(...data), min = Math.min(...data);
  const range = max - min || 1;
  const pts = data.map((v, i) => {
    const x = pad + (i / (data.length - 1)) * (w - 2 * pad);
    const y = h - pad - ((v - min) / range) * (h - 2 * pad);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: 44, display: 'block' }}>
      <polyline points={pts} fill="none" stroke="var(--cyan)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      {data.map((v, i) => {
        const x = pad + (i / (data.length - 1)) * (w - 2 * pad);
        const y = h - pad - ((v - min) / range) * (h - 2 * pad);
        return <circle key={i} cx={x} cy={y} r={i === data.length - 1 ? 3 : 1.8} fill={i === data.length - 1 ? 'var(--gold)' : 'var(--cyan)'} />;
      })}
    </svg>
  );
}

function Stat({ label, value, color, info }: { label: string; value: string; color: string; info?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div onClick={() => info && setShow(s => !s)} style={{
      background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: '12px 8px',
      textAlign: 'center', cursor: info ? 'pointer' : 'default', position: 'relative',
      minHeight: 62, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
    }}>
      {/* tabular-nums + фикс. высота — цифры не «прыгают» и не меняют ширину плитки */}
      <div style={{ fontSize: 19, fontWeight: 900, color, fontVariantNumeric: 'tabular-nums', lineHeight: 1.1, whiteSpace: 'nowrap' }}>{value}</div>
      <div style={{ fontSize: 11, color: 'var(--text2)', marginTop: 2 }}>
        {label}{info && <Icon name="question" size={12} />}
      </div>
      {info && show && (
        <div onClick={e => { e.stopPropagation(); setShow(false); }} style={{
          position: 'absolute', left: 0, right: 0, top: '100%', marginTop: 6, zIndex: 5,
          background: 'var(--surface2)', border: '1px solid var(--cyan)', borderRadius: 10,
          padding: '8px 10px', fontSize: 11, lineHeight: 1.45, color: 'var(--text)', textAlign: 'left',
          boxShadow: '0 6px 18px rgba(0,0,0,0.4)',
        }}>{info}</div>
      )}
    </div>
  );
}
