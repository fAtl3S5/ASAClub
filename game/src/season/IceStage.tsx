import { useEffect, useRef, useState, type MutableRefObject, type ReactNode } from 'react';
import { Camera, Expand, Shrink, Layers } from 'lucide-react';
import './ice.css';
import { homeIce, type Venue } from './venue';
import type { State, Play } from './league';
export type Lens = 'tv' | 'glass' | 'goal' | 'high';
type Clock = MutableRefObject<{ position: number; seek?: () => void }>;
export type FrameData = {
  p?: Play;
  s: State;
  venue: Venue;
  paused: boolean;
  speed: number;
  pulled: boolean;
  replay?: Clock;
  lens: Lens;
  us: number;
  them: number;
  away: string;
};
const labels = { tv: 'Эфир', glass: 'У борта', goal: 'Ворота', high: 'Сверху' };
type Props = Omit<FrameData, 'lens' | 'venue'> & { children: ReactNode; venue?: Venue };
export function IceStage({ children, ...args }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const [lens, select] = useState<Lens>(args.replay ? 'goal' : 'tv');
  const [enabled, switchView] = useState(() => {
    try {
      return localStorage.getItem('asa.ice.view') !== 'flat';
    } catch {
      return true;
    }
  });
  const [on, show] = useState(false),
    [error, failed] = useState(false),
    [large, zoom] = useState(false);
  const venue = args.venue ?? args.s.match?.venue ?? homeIce(args.s);
  const data = { ...args, venue, lens };
  const live = useRef<FrameData>(data);
  live.current = data;
  const stage = useRef<ReturnType<typeof import('./iceView').broadcast>>();
  const [motion, moving] = useState(true);
  const [override, allowMotion] = useState(false);
  const animated = motion || override;
  useEffect(() => {
    const el = host.current?.closest('.zb');
    if (!el) return;
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    const check = () => moving(!el.classList.contains('zb-still') && !mq.matches);
    const obs = new MutationObserver(check);
    obs.observe(el, { attributes: true, attributeFilter: ['class'] });
    mq.addEventListener?.('change', check);
    check();
    return () => {
      obs.disconnect();
      mq.removeEventListener?.('change', check);
    };
  }, []);
  useEffect(() => {
    if (
      !enabled ||
      !animated ||
      !host.current ||
      (!override &&
        (host.current.closest('.zb-still') || matchMedia('(prefers-reduced-motion: reduce)').matches))
    )
      return;
    let active = true;
    const stop = () => {
      stage.current?.stop();
      stage.current = undefined;
      if (args.replay) args.replay.current.seek = undefined;
    };
    const fail = () => {
      if (active) {
        stop();
        failed(true);
        show(false);
      }
    };
    import('./iceView')
      .then((mod) => {
        if (!active || !host.current) return;
        stage.current = mod.broadcast(
          host.current,
          () => live.current,
          () => show(true),
          fail,
        );
        if (args.replay) args.replay.current.seek = stage.current.seek;
      })
      .catch(fail);
    return () => {
      active = false;
      stop();
      show(false);
    };
  }, [enabled, animated, override, venue.level, venue.name, args.away]);
  useEffect(() => stage.current?.wake(), [args.p?.tick, args.paused, args.pulled, args.speed, lens]);
  const pick = (val: boolean) => {
    failed(false);
    switchView(val);
    try {
      localStorage.setItem('asa.ice.view', val ? 'arena' : 'flat');
    } catch {}
  };
  return (
    <div className={'ice-stage' + (on ? ' showing' : '') + (large ? ' expanded' : '')}>
      <div className="ice-visual">
        <div ref={host} className="ice-world" />
        <div className="ice-diagram">{children}</div>
        {on && (
          <div className="ice-bug">
            <i />
            {args.replay ? 'ПОВТОР' : 'ASA ICE'}{' '}
            <span>
              {args.p?.tick === 66
                ? 'БУЛЛИТ'
                : args.p?.empty || args.pulled
                  ? 'БЕЗ ВРАТАРЯ'
                  : args.p?.opened
                    ? '3 НА 2'
                    : args.p?.hit
                      ? 'СИЛОВОЙ'
                      : args.p?.shot
                        ? 'БРОСОК'
                        : args.p
                          ? 'АТАКА'
                          : 'ВБРАСЫВАНИЕ'}
            </span>
          </div>
        )}
      </div>
      {!animated && (
        <div className="ice-bar">
          <button
            type="button"
            onClick={() => {
              failed(false);
              switchView(true);
              allowMotion(true);
            }}
          >
            <Layers /> Включить 3D на этот матч
          </button>
        </div>
      )}
      {animated && (
        <div className="ice-bar">
          {on && (
            <button
              type="button"
              aria-label={'Камера · ' + labels[lens]}
              onClick={() =>
                select(({ tv: 'glass', glass: 'goal', goal: 'high', high: 'tv' } as const)[lens])
              }
            >
              <Camera />
              {labels[lens]}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (error) {
                pick(false);
                window.setTimeout(() => pick(true), 0);
              } else pick(!enabled);
            }}
          >
            <Layers />
            {error ? 'Повторить 3D' : on ? 'Схема' : enabled ? 'Загрузка 3D…' : 'Арена 3D'}
          </button>
          {on && (
            <button
              type="button"
              aria-pressed={large}
              aria-label={large ? 'Уменьшить арену' : 'Увеличить арену'}
              onClick={() => zoom(!large)}
            >
              {large ? <Shrink /> : <Expand />}
            </button>
          )}
        </div>
      )}
      {error && <small>3D недоступно. Матч продолжается на схеме.</small>}
    </div>
  );
}
