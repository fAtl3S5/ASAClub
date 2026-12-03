import { ClubEditor } from './HockeyClub';
import type { NavigateFn } from './HockeyUi';
import { useHockeyClub } from './hockeyClubContext';

// Own club: name, city, crest and colours. The arena and buildings are on «База».
export default function HockeyClubSection({ onChanged, onNavigate }: { onChanged?: () => void; onNavigate?: NavigateFn }) {
  const { club } = useHockeyClub();
  return <ClubEditor initialClub={club} onSaved={onChanged} onDone={onNavigate ? () => onNavigate('play') : undefined} />;
}
