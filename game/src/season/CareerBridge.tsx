import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { citySnapshot } from './venue';
import { arenaApi, type ClubSettings } from '../api/hockey';
import { ClubEditor } from '../components/HockeyClub';
import CloudSeason from './CloudSeason';
import { squad } from './matchRoster';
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
