import { api } from '../api/client';
import MediaStore from './MediaStore';

const films = { kind: 'films' as const, list: api.films, buy: api.buyFilm, send: api.sendFilm };

export default function Films() {
  return <MediaStore key="films" catalog={films} />;
}
