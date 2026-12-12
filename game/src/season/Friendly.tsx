import { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Volume2, VolumeX } from 'lucide-react';
import { arenaApi, clubApi } from '../api/hockey';
import { getInitData } from '../api/client';
import { sfx } from '../components/HockeySound';
import { Live, Replay, Report } from './Rink';
import { citySnapshot } from './venue';
import { blank, clubs, roster, faceoff, shift, type State } from './league';
import { squad } from './matchRoster';
import './season.css';
import './film.css';
import './friendly.css';

// This match lives only in React state. No writes to the season, economy, standings or player cards.
async function makeFriendly(guest: boolean) {
  const s = blank('', true, crypto.getRandomValues(new Uint32Array(1))[0], 0, false);
  const team = guest ? null : await clubApi.get({ allowCached: false }).catch(() => null);
  const [arena, cards] = team?.created
    ? await Promise.all([arenaApi.get().catch(() => null), squad().catch(() => [])])
    : ([null, []] as const);
  s.club = team?.created ? team.name : 'Северный лёд';
  s.city = team?.city || 'Новосибирск';
  roster(s, [...cards]);
  s.phase = 'office';
  if (!arena) {
    s.stats.rink = 82;
    s.stats.fans = 68;
  }
  // Pick a first-leg fixture before faceoff so the opponent and its opening tactic agree.
  const options = clubs.flatMap((name, i) => (i && name !== s.club ? [i - 1] : []));
  s.week = options[s.seed % options.length];
  faceoff(s, 'even', arena ? citySnapshot(arena, team || undefined) : undefined);
  return s;
}
function exit() {
  if (window.parent !== window) window.parent.postMessage({ type: 'asa-ice-exit' }, location.origin);
  else location.replace('/#16');
}
export default function Friendly() {
  const [state, write] = useState<State>();
  const [speed, pace] = useState(1);
  const [paused, pause] = useState(false);
  const [cycle, again] = useState(0);
  const [sound, mute] = useState(false);
  const [degraded, offline] = useState(false);
  const screen = useRef<HTMLDivElement>(null);
  const m = state?.match;
  const gate = m?.gate;
  const phase = state?.phase;
  const tick = m?.tick;
  const commit = useCallback((action: (v: State) => void) => {
    write((old) => {
      if (!old) return old;
      const next = JSON.parse(JSON.stringify(old)) as State;
      action(next);
      return next;
    });
  }, []);
  useEffect(() => {
    let active = true;
    const guest = new URLSearchParams(location.search).get('guest') === '1' || !getInitData();
    const fallback = async () => {
      if (!active) return;
      const s = await makeFriendly(true);
      if (active) {
        active = false;
        write(s);
        offline(!guest);
      }
    };
    const expiry = setTimeout(fallback, 4800);
    const load = async () => {
      if (!active) return;
      if (guest) {
        await fallback();
        return;
      }
      try {
        const s = await makeFriendly(false);
        if (active) {
          active = false;
          write(s);
          offline(!s.match?.venue?.connected);
        }
      } catch {
        await fallback();
      }
    };
    // Skip the discarded StrictMode mount before starting reads.
    void Promise.resolve().then(load);
    return () => {
      active = false;
      clearTimeout(expiry);
    };
  }, [cycle]);
  useEffect(() => {
    if (phase !== 'live' || gate || paused) return;
    const timer = setInterval(() => {
      if (!document.hidden)
        commit((v) => {
          if (!v.match?.gate) shift(v);
        });
    }, 3000 / speed);
    return () => clearInterval(timer);
  }, [commit, gate, phase, paused, speed]);
  useEffect(() => {
    if (!sound || paused || phase !== 'live' || !tick) return;
    const p = m?.events[tick - 1];
    if (!p) return;
    const timer = setTimeout(
      () => {
        if (!document.hidden)
          sfx.arena(p.goal ? 'horn' : gate ? 'whistle' : p.shot ? 'save' : p.hit ? 'hit' : 'puck');
      },
      (p.goal ? 2483 : 1500) / speed,
    );
    return () => clearTimeout(timer);
  }, [sound, phase, paused, tick, gate, speed]);
  useEffect(() => {
    if (gate || phase !== 'live') screen.current?.scrollTo(0, 0);
  }, [phase, gate]);
  const replay = () => {
    write(undefined);
    offline(false);
    again((c) => c + 1);
    pause(false);
  };
  const against = m ? clubs[m.face] : '';
  return createPortal(
    <div className="zb ice-friendly" ref={screen}>
      <div className="zb-wrap">
        <header className="zb-head">
          <button onClick={exit} aria-label="Выйти из быстрого матча">
            <ArrowLeft />
          </button>
          <div>
            <b>
              ASA <em>ICE</em>
            </b>
            <small>Товарищеский матч</small>
          </div>
          <button
            aria-label={sound ? 'Выключить звук' : 'Включить звук'}
            onClick={() => {
              if (!sound) sfx.prepare();
              mute((v) => !v);
            }}
          >
            {sound ? <Volume2 /> : <VolumeX />}
          </button>
        </header>
        <main className="zb-content">
          {!m || !state ? (
            <div className="ice-load" role="status">
              <i />
              Готовим лёд…
            </div>
          ) : (
            <>
              {phase === 'live' ? (
                <Live
                  friendly
                  s={state}
                  commit={commit}
                  speed={speed}
                  accelerate={() => pace(speed === 8 ? 1 : speed * 2)}
                  pause={() => pause((v) => !v)}
                  blocked={false}
                  paused={paused}
                />
              ) : (
                <>
                  <div className="zb-score">
                    <span>{state.club}</span>
                    <b>
                      {m.us} : {m.them}
                    </b>
                    <span>{against}</span>
                  </div>
                  <p className="zb-label">
                    {m.us > m.them ? 'Победа' : 'Поражение'} · {m.tick > 60 ? 'Овертайм' : 'Финальная сирена'}
                  </p>
                  <button className="zb-main" onClick={replay}>
                    Ещё матч
                  </button>
                  <button className="zb-row" onClick={exit}>
                    Вернуться в ASA Game
                  </button>
                  <Report s={state} />
                  <Replay
                    s={state}
                    goals={m.events.filter((e) => e.goal)}
                    events={m.events}
                    venue={m.venue}
                    away={against}
                  />
                </>
              )}
              <p className="ice-practice">
                {degraded ? 'Сейчас доступна тренировочная арена. ' : ''}Товарищеский матч не меняет рейтинг,
                баланс и сохранение сезона.
              </p>
            </>
          )}
        </main>
      </div>
    </div>,
    document.body,
  );
}
