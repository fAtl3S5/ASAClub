// Clips of the «Видео-дневник техники» stay on the phone, like the videos of «Разборы»: the server
// keeps only the label, the note and a small thumbnail. This is the IndexedDB box for the clips.
const DB = 'asa.technique', STORE = 'clips';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('Хранилище видео недоступно в этом браузере')); return; }
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Не удалось открыть хранилище видео'));
  });
}
function run<T>(mode: IDBTransactionMode, act: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then(db => new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = act(tx.objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Ошибка хранилища видео'));
    tx.oncomplete = () => db.close();
  }));
}
export const clipStore = {
  put: (key: string, blob: Blob) => run('readwrite', s => s.put(blob, key)).then(() => undefined),
  get: (key: string) => run<Blob | undefined>('readonly', s => s.get(key)).catch(() => undefined),
  remove: (key: string) => run('readwrite', s => s.delete(key)).then(() => undefined).catch(() => undefined),
  keys: () => run<IDBValidKey[]>('readonly', s => s.getAllKeys()).then(k => k.map(String)).catch(() => [] as string[]),
};
export const newClipKey = () => `clip_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

/** A small JPEG of the first readable frame plus the duration; resolves with nulls if the browser cannot decode the file. */
export function clipPreview(file: File): Promise<{ thumb: string | null; duration: number | null }> {
  return new Promise(resolve => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.muted = true; video.playsInline = true; video.preload = 'metadata'; video.src = url;
    const done = (thumb: string | null, duration: number | null) => { URL.revokeObjectURL(url); resolve({ thumb, duration }); };
    const timer = window.setTimeout(() => done(null, Number.isFinite(video.duration) ? video.duration : null), 6000);
    video.onerror = () => { window.clearTimeout(timer); done(null, null); };
    video.onloadedmetadata = () => { try { video.currentTime = Math.min(0.4, Math.max(0, (video.duration || 1) / 10)); } catch { /* seek unsupported */ } };
    video.onseeked = () => {
      window.clearTimeout(timer);
      try {
        const w = 240, h = Math.max(1, Math.round(w * (video.videoHeight || 9) / (video.videoWidth || 16)));
        const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
        canvas.getContext('2d')!.drawImage(video, 0, 0, w, h);
        done(canvas.toDataURL('image/jpeg', 0.7), Number.isFinite(video.duration) ? video.duration : null);
      } catch { done(null, Number.isFinite(video.duration) ? video.duration : null); }
    };
  });
}
