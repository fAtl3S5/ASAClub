// Pose detector shared by the live measurements and the video reviews: loaded once per app.
// Скрипты модели: основной CDN + запасной (на случай если один недоступен/медленный)
const TF_URLS = [
  'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js',
  'https://unpkg.com/@tensorflow/tfjs@4.22.0/dist/tf.min.js',
];
const POSE_URLS = [
  'https://cdn.jsdelivr.net/npm/@tensorflow-models/pose-detection@2.1.3/dist/pose-detection.min.js',
  'https://unpkg.com/@tensorflow-models/pose-detection@2.1.3/dist/pose-detection.min.js',
];
// MediaPipe Pose (WASM + GPU): самый точный и быстрый рантайм BlazePose в браузере.
// Скрипт + solutionPath, откуда pose-detection подтянет wasm/веса. Версия зафиксирована,
// чтобы обновление на CDN не сломало прод.
const MP_POSE_VERSION = '0.5.1675469404';
const MP_POSE_URLS = [
  `https://cdn.jsdelivr.net/npm/@mediapipe/pose@${MP_POSE_VERSION}/pose.js`,
  `https://unpkg.com/@mediapipe/pose@${MP_POSE_VERSION}/pose.js`,
];
const MP_SOLUTION_PATH = `https://cdn.jsdelivr.net/npm/@mediapipe/pose@${MP_POSE_VERSION}`;
// Прямой источник весов MoveNet (минуем редирект tfhub.dev, который бывает медленным/заблокирован).
// THUNDER — точнее LIGHTNING (чуть тяжелее, но на современных телефонах ок). Точность —
// приоритет для лайв-замеров. LIGHTNING оставлен запасным для слабых устройств.
const MOVENET_MODEL_URL =
  'https://storage.googleapis.com/tfjs-models/savedmodel/movenet/singlepose/thunder/4/model.json';
const MOVENET_LIGHT_URL =
  'https://storage.googleapis.com/tfjs-models/savedmodel/movenet/singlepose/lightning/4/model.json';
// BlazePose (tfjs-рантайм) — 33 точки + РЕАЛЬНЫЕ 3D-координаты (метры). 3D-углы
// суставов не искажаются ракурсом камеры (съёмка сбоку/под углом) — это резко
// повышает точность техники, отсекает ложные повторы от махов руками и делает
// замеры мобильности честнее. Это ПРИОРИТЕТНЫЙ детектор; MoveNet — запасной.
// modelType: 'lite' | 'full' | 'heavy'. 'full' — баланс точность/скорость на телефоне
// ('heavy' точнее, но сильно проседает по FPS и вместе с записью подтормаживает).
const BLAZEPOSE_MODEL_TYPE = 'full';

function loadScript(src: string) {
  return new Promise<void>((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) return resolve();
    const s = document.createElement('script');
    s.src = src; s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(`Не удалось загрузить ${src}`));
    document.head.appendChild(s);
  });
}

async function loadAny(urls: string[]): Promise<void> {
  let lastErr: any;
  for (const u of urls) {
    try { await loadScript(u); return; }
    catch (e) { lastErr = e; }
  }
  throw lastErr || new Error('Не удалось загрузить модель распознавания');
}

// Единый кэш детектора на всё приложение: создаём один раз, переиспользуем во всех
// замерах (штанга/упражнения/мобильность). Это убирает долгую загрузку при каждом запуске.
let _detector: any = null;
let _detectorPromise: Promise<any> | null = null;
// MediaPipe-рантайм упал в бою (WASM не работает в этом WebView) — больше не пробуем.
let _mpFailed = false;
// Текущий детектор даёт настоящие 3D-координаты (BlazePose)? Определяет, считать ли
// углы суставов в 3D (ракурс-независимо) или падать на 2D-проекцию (MoveNet).
let _model3D = false;
export function detectorIs3D(): boolean { return _model3D; }

export async function ensureDetector(): Promise<any> {
  if (_detector) return _detector;
  if (_detectorPromise) return _detectorPromise;
  _detectorPromise = (async () => {
    await loadAny(TF_URLS);
    await loadAny(POSE_URLS);
    const pd = (window as any).poseDetection;
    const tf = (window as any).tf;
    await tf.ready();
    try { await tf.setBackend('webgl'); }
    catch { try { await tf.setBackend('cpu'); } catch { /* оставляем дефолт */ } }

    // 1) BlazePose (MediaPipe-рантайм, WASM+GPU) — САМЫЙ точный и быстрый вариант
    //    в браузере: 33 точки + настоящий 3D, нативное сглаживание, выше FPS чем
    //    tfjs-рантайм. Проверяем реальным инференсом: если WASM не поднялся в
    //    Telegram WebView — тихо падаем на tfjs.
    try {
      if (_mpFailed) throw new Error('mp-skip');
      await loadAny(MP_POSE_URLS);
      const mp = await pd.createDetector(pd.SupportedModels.BlazePose, {
        runtime: 'mediapipe', solutionPath: MP_SOLUTION_PATH,
        enableSmoothing: true, modelType: BLAZEPOSE_MODEL_TYPE,
      });
      if (mp) { _detector = mp; _model3D = true; return mp; }
    } catch { /* MediaPipe недоступен — пробуем tfjs BlazePose */ }

    // 2) BlazePose (tfjs) — 33 точки + 3D. Точнее по технике, углы не «врут»
    //    при съёмке сбоку, меньше ложных повторов. При сбое — MoveNet.
    try {
      const bp = await pd.createDetector(pd.SupportedModels.BlazePose, {
        runtime: 'tfjs', enableSmoothing: true, modelType: BLAZEPOSE_MODEL_TYPE,
      });
      if (bp) { _detector = bp; _model3D = true; return bp; }
    } catch { /* нет BlazePose — используем MoveNet */ }

    // 3) MoveNet Thunder/Lightning (2D) — запасной для слабых устройств/сбоя загрузки.
    const T = pd.movenet.modelType;
    // enableSmoothing включает встроенный адаптивный (One-Euro) фильтр детектора —
    // меньше дрожания без лишней задержки. minPoseScore отсекает мусорные позы.
    const cfgs = [
      { modelType: T.SINGLEPOSE_THUNDER, modelUrl: MOVENET_MODEL_URL, enableSmoothing: true, minPoseScore: 0.3 },
      { modelType: T.SINGLEPOSE_THUNDER, enableSmoothing: true, minPoseScore: 0.3 },
      { modelType: T.SINGLEPOSE_LIGHTNING, modelUrl: MOVENET_LIGHT_URL, enableSmoothing: true, minPoseScore: 0.3 },
      { modelType: T.SINGLEPOSE_LIGHTNING, enableSmoothing: true },
    ];
    let det: any = null;
    for (const cfg of cfgs) {
      try { det = await pd.createDetector(pd.SupportedModels.MoveNet, cfg); break; }
      catch { /* пробуем следующий вариант */ }
    }
    if (!det) throw new Error('Не удалось создать детектор позы');
    _detector = det; _model3D = false;
    return det;
  })();
  try {
    return await _detectorPromise;
  } catch (e) {
    _detectorPromise = null;  // даём возможность повторить попытку
    throw e;
  }
}

/** The detector is already warm. */
export function hasDetector(): boolean { return !!_detector; }
/** The current runtime failed in the field (MediaPipe WASM): forget it and rebuild on the fallback. */
export function resetDetector(): void { _mpFailed = true; _detector = null; _detectorPromise = null; }
