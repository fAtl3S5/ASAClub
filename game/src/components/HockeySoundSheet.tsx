import { useEffect, useState } from 'react';
import { Megaphone, MousePointerClick, Music, Volume1, Volume2 } from 'lucide-react';
import HutSheet from './HutSheet';
import { music, sfx, soundPrefs, type SoundPrefs } from './HockeySound';
import { ClubModeRow } from './HockeyRosterPanel';
import '../hm6-onboard.css';

type Key = 'sfx' | 'arena' | 'music';
const ROWS: { key: Key; name: string; note: string; Icon: typeof Music }[] = [
  { key: 'sfx', name: 'Интерфейс', note: 'Нажатия, покупки, награды, открытие паков', Icon: MousePointerClick },
  { key: 'arena', name: 'Арена', note: 'Сирена, трибуны, шайба о борт, свисток, орган', Icon: Megaphone },
  { key: 'music', name: 'Музыка', note: 'Тихая фоновая мелодия в менеджере', Icon: Music },
];

/** Follows the sound settings of this device. */
export function useSoundPrefs(): SoundPrefs {
  const [p, setP] = useState<SoundPrefs>(() => soundPrefs.get());
  useEffect(() => soundPrefs.subscribe(setP), []);
  return p;
}

// Three switches and the volume. Turning a switch on plays what it turns on, so the choice is heard at once.
export default function HockeySoundSheet({ onClose }: { onClose: () => void }) {
  const p = useSoundPrefs();
  const flip = (key: Key) => {
    const on = !p[key];
    soundPrefs.set({ [key]: on });
    if (!on) return;
    if (key === 'sfx') sfx.ui('reward');
    if (key === 'arena') { sfx.arena('horn'); window.setTimeout(() => sfx.arena('crowd'), 500); }
    if (key === 'music') music.start();
  };
  const pct = Math.round(p.volume * 100);
  return (
    <HutSheet title="Звук" onClose={onClose} className="hm6-own hm6-sound">
      <ul className="hm6-sw-list">
        {ROWS.map(({ key, name, note, Icon }) => (
          <li key={key}>
            <button type="button" role="switch" aria-checked={p[key]} className="hm6-sw" onClick={() => flip(key)}>
              <span className="hm6-sw-ic" aria-hidden="true"><Icon size={20} /></span>
              <span className="hm6-sw-text"><b>{name}</b><small>{note}</small></span>
              <span className="hm6-sw-track" aria-hidden="true"><i /></span>
            </button>
          </li>
        ))}
      </ul>
      <label className="hm6-vol">
        <span className="hm6-vol-head"><b>Громкость</b><output className="hk-num">{pct}%</output></span>
        <span className="hm6-vol-row">
          <Volume1 size={18} aria-hidden="true" />
          <input type="range" min={0} max={100} step={5} value={pct} aria-label="Громкость"
            style={{ '--v': `${pct}%` } as React.CSSProperties}
            onChange={e => soundPrefs.set({ volume: Number(e.target.value) / 100 })}
            onPointerUp={() => sfx.ui('tap')} />
          <Volume2 size={18} aria-hidden="true" />
        </span>
      </label>
      <ClubModeRow />
      <p className="hm6-note">Настройки управляют звуками игры. Гол-песни можно отдельно прослушать в оформлении клуба. Настройки хранятся на этом устройстве.</p>
    </HutSheet>
  );
}
