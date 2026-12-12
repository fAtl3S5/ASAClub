import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { citySnapshot, cardTraits } from './venue';
import { arenaApi, hockeyApi, type ClubSettings } from '../api/hockey';
import { ClubEditor } from '../components/HockeyClub';
import CloudSeason from './CloudSeason';
import type { Skater } from './league';

async function squad(): Promise<Skater[]> {
  const [team, owned] = await Promise.all([hockeyApi.squad(), hockeyApi.players({ owned: true, limit: 50 })]);
  const slots = team.slots
    .filter((t) => t.player && t.slot !== 'RES')
    .sort((a, b) => a.slot.localeCompare(b.slot, 'en', { numeric: true }));
  return [...slots.map((t) => t.player), ...owned.items].map((p) => {
    const base: Skater = {
      id: 'card:' + p.id,
      name: p.full_name_ru || p.latin_name,
      power: Math.min(99, Math.max(1, Math.round(p.ovr ?? 70))),
      role: p.position === 'D' || p.position === 'G' ? p.position : 'F',
    };
    return { ...base, traits: cardTraits(p, base) };
  });
}
export default function CareerBridge({
  initial,
  uid,
  done,
}: {
  initial: ClubSettings;
  uid: string;
  done: (club: ClubSettings) => void;
}) {
  const [club, setClub] = useState(initial);
  const navigate = useNavigate();
  return (
    <CloudSeason
      key={uid}
      uid={uid}
      name={club.created ? club.name : undefined}
      city={club.city}
      onExit={() => (club.created ? done(club) : navigate('/play', { replace: true }))}
      toGames={() => navigate('/play', { replace: true })}
      squad={squad}
      venue={() => arenaApi.get().then((a) => citySnapshot(a, club))}
      register={(ready) => (
        <div className="hm-club-gate">
          <div className="hk-root hut hm7">
            <ClubEditor
              initialClub={club}
              onCreated={(next) => {
                setClub(next);
                ready(next.name, next.city);
              }}
            />
          </div>
        </div>
      )}
      clubLink={
        window.parent === window
          ? undefined
          : () => window.parent.postMessage({ type: 'asa-club-season-access' }, location.origin)
      }
    />
  );
}
