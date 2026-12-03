import { api } from '../api/client';
import MediaStore from './MediaStore';

const books = { kind: 'books' as const, list: api.books, buy: api.buyBook, send: api.sendBook };

export default function Books() {
  return <MediaStore key="books" catalog={books} />;
}
