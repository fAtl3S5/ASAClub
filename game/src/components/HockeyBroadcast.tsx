import { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import { broadcastApi, type Broadcast, type BroadcastEvent, type ClubCrest } from '../api/hockey';
import { CrestOf } from './HockeyLeague';
import { commentatorVoice, crowd, hit, horn, shot, whistle } from '../games/broadcastSfx';
import './hockey-broadcast.css';

const KIND_LABEL: Record<BroadcastEvent['kind'], string> = {
  start: 'Начало матча', shot: 'Бросок', save: 'Сейв', hit: 'Силовой', penalty: 'Удаление', goal: 'ГОЛ!', period: 'Перерыв', ot: 'Овертайм', final: 'Конец матча', shootout: 'Буллит',
};
const clock = (m: number) => (m > 60 ? `ОТ ${m - 60}'` : `${m}'`);

// A match told like a TV broadcast: the puck moves over the rink, the score and the clock follow the event log,
// a commentary line under the picture. The numbers come from the server; nothing here decides the result.
export default function HockeyBroadcast({ myCrest, onClose }: { myCrest: ClubCrest; onClose: () => void }) {
  const [voice, setVoice] = useState('classic');
  const [data, setData] = useState<Broadcast | null>(null);
  const [error, setError] = useState('');
  const [at, setAt] = useState(-1);
  const [playing, setPlaying] = useState(true);
  const [fast, setFast] = useState(false);
  const [sound, setSound] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    setData(null); setError('');
    broadcastApi.last(voice).then(d => { if (alive) { setData(d); setAt(-1); setPlaying(true); } })
      .catch(e => alive && setError((e as Error).message || 'Трансляция недоступна'));
    return () => { alive = false; };
  }, [voice]);

  const events = data?.events ?? [];
  const current: BroadcastEvent | null = at >= 0 ? events[at] ?? null : null;
  const finished = !!data && at >= events.length - 1;

  // The sounds of the arena come first (horn, whistle, boards), the commentator a beat later in a male voice when the device has one.
  const speak = useCallback((text: string, kind?: BroadcastEvent['kind']) => {
    if (!sound) return;
    try {
      if (kind === 'goal') { horn(); crowd(2.2, 0.16); }
      else if (kind === 'penalty' || kind === 'period' || kind === 'final' || kind === 'start') whistle();
      else if (kind === 'hit') hit();
      else if (kind === 'shot' || kind === 'save') { shot(); if (kind === 'save') crowd(0.8, 0.07); }
    } catch { /* no audio in this client */ }
    try {
      if (!('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      const v = commentatorVoice();
      if (v.voice) u.voice = v.voice;
      u.lang = 'ru-RU'; u.rate = fast ? 1.25 : 1.02; u.pitch = v.pitch;
      window.setTimeout(() => { try { window.speechSynthesis.speak(u); } catch { /* ignore */ } }, kind === 'goal' ? 650 : 120);
    } catch { /* no speech in this client */ }
  }, [sound, fast]);

  useEffect(() => {
    if (!data || !playing || finished) return;
    const next = events[at + 1];
    const pause = (next?.kind === 'goal' ? 2600 : next?.kind === 'period' || next?.kind === 'final' ? 2000 : 1500) / (fast ? 2.4 : 1);
    timer.current = window.setTimeout(() => { setAt(a => a + 1); if (next) speak(next.text, next.kind); }, pause);
    return () => window.clearTimeout(timer.current);
  }, [data, playing, at, finished, fast, events, speak]);

  useEffect(() => () => { try { window.speechSynthesis?.cancel(); } catch { /* ignore */ } }, []);
  // voices arrive asynchronously on most devices: ask once so the commentator's voice is known by the first line
  useEffect(() => { try { window.speechSynthesis?.getVoices(); window.speechSynthesis?.addEventListener?.('voiceschanged', () => window.speechSynthesis.getVoices()); } catch { /* ignore */ } }, []);
  useEffect(() => { if (!sound) { try { window.speechSynthesis?.cancel(); } catch { /* ignore */ } } }, [sound]);

  // The score at this point: the last event that carries one.
  const shown = [...events.slice(0, at + 1)].reverse().find(e => e.score)?.score ?? [0, 0];
  const lastGoal = current?.kind === 'goal';
  const goalsSoFar = events.slice(0, at + 1).filter(e => e.kind === 'goal' && e.scorer);
  const puck = current && current.kind !== 'start' ? { x: current.x, y: current.y } : { x: 50, y: 50 };
  const meLeft = true;
  const px = meLeft ? puck.x : 100 - puck.x;
  const goalSide = lastGoal ? current!.side : null;

  const replay = () => { window.clearTimeout(timer.current); setAt(-1); setPlaying(true); };

  return (
    <div className="hbc" role="dialog" aria-modal="true" aria-label="Трансляция матча">
      <div className="hbc-top">
        <span className={`hbc-live${finished ? ' is-replay' : ''}`}>{finished ? 'Повтор' : 'Прямой эфир'}</span>
        <span className="hbc-voice-title">Комментатор: {data?.voices.find(v => v.id === voice)?.title ?? '…'}</span>
        <button type="button" className="hbc-x" onClick={onClose} aria-label="Закрыть трансляцию"><X size={18} /></button>
      </div>

      {error && <p className="hk-error" role="alert">{error}</p>}
      {!data && !error && <p className="hbc-wait">Подключаем трансляцию…</p>}

      {data && (
        <>
          <div className="hbc-board" aria-live="off">
            <div className="hbc-team"><CrestOf c={myCrest} size={34} /><strong>{data.me.name}</strong></div>
            <div className="hbc-score"><b className="hk-num">{shown[0]}</b><i>:</i><b className="hk-num">{shown[1]}</b>
              <small>{current ? clock(current.minute) : "0'"}</small></div>
            <div className="hbc-team"><CrestOf c={data.opp.crest} size={34} /><strong>{data.opp.name}</strong></div>
          </div>

          <div className={`hbc-rink${lastGoal ? ' is-goal' : ''}`} data-goal={goalSide ?? ''}>
            <i className="hbc-line c" /><i className="hbc-line l" /><i className="hbc-line r" /><i className="hbc-circle" />
            <i className="hbc-net left" /><i className="hbc-net right" />
            <span className="hbc-puck" style={{ left: `${px}%`, top: `${puck.y}%` }} />
            {lastGoal && <span className="hbc-flash">ГОЛ!<small>{current?.scorer}</small></span>}
            {current?.kind === 'penalty' && <span className="hbc-flag">Удаление</span>}
            {current?.kind === 'shootout' && <span className={`hbc-flag${current.scored ? ' goal' : ''}`}>{current.scored ? 'Буллит забит' : 'Буллит отбит'}</span>}
          </div>

          {goalsSoFar.length > 0 && (
            <ul className="hbc-goals" aria-label="Голы матча">
              {goalsSoFar.map(g => (
                <li key={g.i} className={g.side === 'me' ? 'me' : 'opp'}>
                  <span>{g.minute > 60 ? 'ОТ' : `${g.minute}'`}</span><b>{g.scorer}</b>
                  {g.assist && <em>({g.assist})</em>}<i className="hk-num">{g.score?.[0]}:{g.score?.[1]}</i>
                </li>
              ))}
            </ul>
          )}

          {finished && data?.stats && (
            <div className="hbc-stats" aria-label="Статистика матча">
              {([['Броски', 'shots'], ['Сейвы', 'saves'], ['Силовые', 'hits'], ['Удаления', 'penalties'], ['Голы в большинстве', 'pp_goals']] as const).map(([t, k]) => (
                <div key={k}><b className="hk-num">{data.stats!.me[k]}</b><span>{t}</span><b className="hk-num">{data.stats!.opp[k]}</b></div>
              ))}
            </div>
          )}
          <div className="hbc-cap" key={current?.i ?? -1}>
            <span className="hbc-tag">{current ? KIND_LABEL[current.kind] : 'Перед вбрасыванием'}</span>
            <p>{current ? current.text : 'Команды выходят на лёд. Через несколько секунд начнём.'}</p>
          </div>

          <div className="hbc-ctl">
            <button type="button" onClick={() => (finished ? replay() : setPlaying(p => !p))} aria-label={finished ? 'Смотреть заново' : playing ? 'Пауза' : 'Продолжить'}>
              {finished ? <RotateCcw size={18} /> : playing ? <Pause size={18} /> : <Play size={18} />}
            </button>
            <button type="button" className={fast ? 'on' : ''} onClick={() => setFast(f => !f)}>×2</button>
            <button type="button" onClick={() => setAt(events.length - 1)}>К итогу</button>
            <button type="button" className={sound ? 'on' : ''} onClick={() => setSound(s => !s)} aria-label={sound ? 'Выключить озвучку' : 'Включить озвучку'}>
              {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
            </button>
          </div>

          <div className="hbc-voices" role="group" aria-label="Голос комментатора">
            {data.voices.map(v => (
              <button key={v.id} type="button" className={v.id === voice ? 'on' : ''} onClick={() => setVoice(v.id)}>{v.title}</button>
            ))}
          </div>
          {data.ai && <p className="hbc-note">Ключевые реплики написал ИИ. Счёт и ход матча определила игра.</p>}
        </>
      )}
    </div>
  );
}
