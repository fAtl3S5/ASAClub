import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { getInitData } from '../api/client';
import type { State } from './league';
import { key, read } from './office';
import { validState } from './schema.mjs';
import Season, { type Host } from './Season';

type Revision = { revision: string | null; saved: number };
type Remote = Revision & { state: State | null };
type Meta = Revision & { stamp: number };
type Message = 'local' | 'saving' | 'saved' | 'conflict' | 'ready';
type Loaded = { initial: State | null; enqueue?: (s: State) => void };
type Choice = { local: State; remote: State; select: (remote: boolean) => void };
const label = (s: State) =>
  (s.club || s.hero) +
  ' · сезон ' +
  (s.career?.year || 1) +
  ' · ' +
  (s.career?.summer ? 'лето' : s.history.length + ' из 16 матчей') +
  ' · ' +
  new Date(s.stamp).toLocaleString('ru-RU');
const url = '/api/club/season';

async function request(auth: string, change?: { state: State; revision: string | null }, closing = false) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6500);
  const body = change ? JSON.stringify(change) : undefined;
  try {
    const r = await fetch(url, {
      method: change ? 'PUT' : 'GET',
      cache: 'no-store',
      headers: { 'X-Init-Data': auth, 'Content-Type': 'application/json' },
      body,
      signal: controller.signal,
      keepalive: closing && !!body && new Blob([body]).size < 60000,
    });
    if (!r.ok) throw Error(String(r.status));
    const record = (await r.json()) as Remote;
    if (
      typeof record.saved !== 'number' ||
      (typeof record.revision !== 'string' && (change || record.revision !== null))
    )
      throw Error('save');
    if (!change && (record.revision === null ? record.state !== null : !validState(record.state)))
      throw Error('save');
    return record;
  } finally {
    clearTimeout(timer);
  }
}

// One writer per game. A PUT acknowledges only the state it actually carried.
// A different browser can never be overwritten by retrying a stale revision.
function writer(uid: string, auth: string, remote: Remote, notify: (status: Message) => void) {
  let revision = remote.revision,
    stopped = false,
    busy = false,
    timer: number | undefined;
  let pending: State | undefined;
  const ack = (s: State, r: Revision) => {
    revision = r.revision;
    try {
      localStorage.setItem(key(uid) + ':sync', JSON.stringify({ revision, saved: r.saved, stamp: s.stamp }));
    } catch {
      /* The server still has this copy. */
    }
  };
  let retry = 0,
    detached = false;
  let uncertain: State | undefined;
  function schedule(delay: number) {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      timer = undefined;
      void flush();
    }, delay);
  }
  const flush = async (closing = false) => {
    if (stopped || busy || !pending) return;
    const state = pending;
    pending = undefined;
    busy = true;
    try {
      if (uncertain) {
        // A lost response is different from a rejected write. Check before
        // sending a second PUT, so another device's update always wins the race.
        const current = await request(auth);
        if (JSON.stringify(current.state) === JSON.stringify(uncertain)) {
          ack(uncertain, current);
          if (uncertain === state) {
            uncertain = undefined;
            retry = 0;
            if (!pending) notify('saved');
            return;
          }
        } else if (current.revision !== revision) throw Error('409');
        uncertain = undefined;
      }
      uncertain = state;
      const reply = await request(auth, { state, revision }, closing);
      ack(state, reply);
      uncertain = undefined;
      retry = 0;
      if (!pending) notify('saved');
    } catch (e) {
      const code = e instanceof Error ? e.message : '';
      if (['401', '403', '409', '413', '422', 'save'].includes(code)) {
        stopped = true;
        notify(code === '409' ? 'conflict' : 'local');
      } else {
        pending ??= state;
        notify('local');
        if (!detached) schedule(Math.min(30000, 1200 * 2 ** Math.min(5, retry++)));
      }
    } finally {
      busy = false;
      if (pending && !stopped && !retry) void flush(closing || detached);
    }
  };
  function enqueue(s: State) {
    if (stopped || detached) return;
    pending = s;
    if (retry) return;
    notify('saving');
    if (timer !== undefined && s.phase === 'live' && !s.match?.gate) return;
    schedule(s.phase === 'live' && !s.match?.gate ? 3500 : 350);
  }
  function leave() {
    window.clearTimeout(timer);
    timer = undefined;
    void flush(true);
  }
  function dispose() {
    detached = true;
    leave();
  }
  return { enqueue, leave, ack, dispose };
}

export default function CloudSeason(props: Host) {
  const uid = props.uid;
  const [source, setSource] = useState<Loaded | null>(null);
  const [choice, setChoice] = useState<Choice | null>(null);
  const [msg, setMsg] = useState<Message>('ready');
  useEffect(() => {
    let alive = true,
      queue: ReturnType<typeof writer> | undefined;
    const hide = () => {
      if (document.hidden) queue?.leave();
    };
    const exit = () => queue?.leave();
    const online = () => queue?.leave();
    window.addEventListener('online', online);
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', exit);
    async function connect() {
      try {
        const auth = getInitData();
        if (
          !/^\d+$/.test(uid) ||
          String(JSON.parse(new URLSearchParams(auth).get('user') || 'null')?.id) !== uid
        )
          throw Error('local');
        const remote = await request(auth);
        if (!alive) return;
        const local = read(uid);
        let meta: Meta | undefined;
        try {
          meta = JSON.parse(localStorage.getItem(key(uid) + ':sync') || 'null');
        } catch {
          /* ask before overwriting */
        }
        const resolve = (useServer: boolean) => {
          if (!alive) return;
          if (read(uid)?.stamp !== local?.stamp) {
            location.reload();
            return;
          }
          const initial = useServer ? remote.state : local;
          queue = writer(uid, auth, remote, (m) => {
            if (alive) setMsg(m);
          });
          if (initial && useServer) {
            try {
              localStorage.setItem(key(uid), JSON.stringify(initial));
              queue.ack(initial, remote);
            } catch {
              /* memory plus remote */
            }
            setMsg('saved');
          } else if (initial) queue.enqueue(initial);
          setChoice(null);
          setSource({ initial, enqueue: queue.enqueue });
        };
        if (!remote.state) return resolve(false);
        if (!local || JSON.stringify(local) === JSON.stringify(remote.state) || meta?.stamp === local.stamp)
          return resolve(true);
        if (meta?.revision === remote.revision) return resolve(false);
        setChoice({ remote: remote.state, local, select: resolve });
      } catch {
        if (alive) {
          setMsg('local');
          setSource({ initial: read(uid) });
        }
      }
    }
    void connect();
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', exit);
      window.removeEventListener('online', online);
      queue?.dispose();
    };
  }, [uid]);
  if (source) return <Season {...props} {...source} syncStatus={msg} />;
  return createPortal(
    <div className="zb">
      <div className="zb-wrap">
        <main className="zb-content">
          {choice ? (
            <div className="zb-box">
              <h2>Две версии карьеры</h2>
              <p>Выбери, какую сохранить на обоих устройствах. Вторая версия будет заменена.</p>
              <button className="zb-row" onClick={() => choice.select(false)}>
                <span>
                  Это устройство<small>{label(choice.local)}</small>
                </span>
              </button>
              <button className="zb-row" onClick={() => choice.select(true)}>
                <span>
                  Сервер ASA Club<small>{label(choice.remote)}</small>
                </span>
              </button>
              <button className="zb-row" onClick={props.onExit}>
                Выйти без изменений
              </button>
            </div>
          ) : (
            <p role="status">Загружаем карьеру…</p>
          )}
        </main>
      </div>
    </div>,
    document.body,
  );
}
