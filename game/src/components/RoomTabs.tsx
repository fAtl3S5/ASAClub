import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Shirt } from 'lucide-react';
import { SUB_ROOMS, subRoomCaption } from './campusRooms';
import './room-tabs.css';

// Inside a building of the town: a row of light tabs under the top bar, one per room of the building (campusRooms),
// the room shown pressed. On the arena a last tab leads out to the locker room's own page.

/** Which room of a building is shown: back to the first one on every new visit (`visit` changes) or another building. */
export function useSubRoom(building: string | null, visit: unknown) {
  const [picked, setPicked] = useState<{ at: string; id: string } | null>(null);
  const at = `${building ?? ''}|${String(visit)}`;
  const sub = building && picked?.at === at ? picked.id : undefined;
  return {
    building,
    sub,
    pick: (id: string) => setPicked({ at, id }),
    caption: subRoomCaption(building, sub),
  };
}

export function RoomTabs({ state, locker }: { state: ReturnType<typeof useSubRoom>; locker?: boolean }) {
  const list = state.building ? SUB_ROOMS[state.building] : undefined;
  if (!list || list.length < 2) return null;
  const current = state.sub ?? list[0].id;
  return (
    <nav className="hroom-tabs" aria-label="Комнаты здания">
      {list.map(r => (
        <button key={r.id} type="button" aria-pressed={r.id === current} onClick={() => state.pick(r.id)} data-room={r.id}>{r.name}</button>
      ))}
      {locker && state.building === 'arena' && (
        <Link to="/locker" className="hroom-tab-link" aria-label="Раздевалка: комната клуба и конструктор формы">
          <Shirt size={16} aria-hidden="true" />Раздевалка
        </Link>
      )}
    </nav>
  );
}
