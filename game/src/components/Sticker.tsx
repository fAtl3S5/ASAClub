/** Reaction stickers from the shop packs, drawn as small flat emblems in the ASA palette. */
const W = '#f4f6fb', G = '#f1d48f', G2 = '#b8860b', B = '#2f69e5', R = '#ff5a5a', I = '#9cc2ff';

export const STICKER_TITLES: Record<string, string> = {
  fire: 'Огонь', clap: 'Аплодисменты', puck: 'Шайба', ice: 'Лёд', heart: 'Сердце', laugh: 'Смех',
  siren: 'Сирена', cup: 'Кубок', gloves: 'Перчатки', helmet: 'Шлем', whistle: 'Свисток', megaphone: 'Мегафон',
  crown: 'Корона', bolt: 'Молния', star: 'Звезда', medal: 'Медаль', rocket: 'Ракета', bomb: 'Бомба',
};

export default function Sticker({ name, size = 22 }: { name: string; size?: number }) {
  const body = (() => {
    switch (name) {
      case 'fire': return <><path d="M20 4c2 7 9 9 9 18a9 9 0 0 1-18 0c0-4 2-6 3-9 1 3 2 4 4 4 0-5 0-9 2-13z" fill="#ff8a3c" /><path d="M20 20c1 4 5 5 5 9a5 5 0 0 1-10 0c0-3 2-4 2-6 1 1 2 2 3 2z" fill="#ffd166" /></>;
      case 'clap': return <><path d="M9 20l6-8 3 2-4 6 9-9 3 2-7 8 8-6 2 3-7 6 6-3 1 3-9 6c-5 3-10 1-12-3z" fill="#f5c08a" /><path d="M28 6l3-3M31 11l4-1M26 4l1-3" stroke={G} strokeWidth="2.5" strokeLinecap="round" /></>;
      case 'puck': return <><ellipse cx="20" cy="26" rx="14" ry="6" fill="#111" /><path d="M6 20v6c0 3 6 6 14 6s14-3 14-6v-6z" fill="#222" /><ellipse cx="20" cy="20" rx="14" ry="6" fill="#3a3a3a" /><ellipse cx="20" cy="20" rx="8" ry="3" fill="none" stroke="#666" strokeWidth="1.2" /></>;
      case 'ice': return <><path d="M20 4v32M6 12l28 16M6 28l28-16" stroke={I} strokeWidth="3" strokeLinecap="round" /><path d="M20 4l-4 5M20 4l4 5M20 36l-4-5M20 36l4-5M6 12l6 0M6 12l1 6M34 28l-6 0M34 28l-1-6M6 28l6 0M6 28l1-6M34 12l-6 0M34 12l-1 6" stroke={W} strokeWidth="2" strokeLinecap="round" /></>;
      case 'heart': return <path d="M20 35S5 25 5 14a7 7 0 0 1 15-4 7 7 0 0 1 15 4c0 11-15 21-15 21z" fill={R} />;
      case 'laugh': return <><circle cx="20" cy="20" r="15" fill="#ffd166" /><path d="M11 20h18a9 9 0 0 1-18 0z" fill="#3a1f1f" /><path d="M13 21h14a7 6 0 0 1-14 0z" fill={R} /><path d="M12 13q3-2 6 0M22 13q3-2 6 0" stroke="#3a1f1f" strokeWidth="2.4" strokeLinecap="round" fill="none" /></>;
      case 'siren': return <><path d="M10 30a10 10 0 0 1 20 0z" fill={R} /><rect x="6" y="30" width="28" height="5" rx="2" fill="#555" /><path d="M20 6v6M8 10l4 4M32 10l-4 4" stroke="#ff8a8a" strokeWidth="3" strokeLinecap="round" /></>;
      case 'cup': return <><path d="M12 6h16v10a8 8 0 0 1-16 0z" fill={G} stroke={G2} strokeWidth="1.5" /><path d="M12 9H6a6 6 0 0 0 6 8M28 9h6a6 6 0 0 1-6 8" fill="none" stroke={G2} strokeWidth="2.5" /><path d="M17 23h6v5h-6zM13 28h14v5H13z" fill={G2} /></>;
      case 'gloves': return <><path d="M6 24c0-8 4-14 10-14 3 0 5 2 5 6v10a7 7 0 0 1-7 7c-5 0-8-4-8-9z" fill={B} /><path d="M34 24c0-8-4-14-10-14-3 0-5 2-5 6v10a7 7 0 0 0 7 7c5 0 8-4 8-9z" fill={B} /><path d="M9 28h8M23 28h8" stroke={W} strokeWidth="2.5" strokeLinecap="round" /></>;
      case 'helmet': return <><path d="M6 24a14 14 0 0 1 28 0v4H6z" fill={B} /><rect x="4" y="27" width="32" height="5" rx="2" fill="#163a9e" /><path d="M10 20h20" stroke={W} strokeWidth="2.5" strokeLinecap="round" /><path d="M20 10v18" stroke="#163a9e" strokeWidth="2" /></>;
      case 'whistle': return <><path d="M8 20a8 8 0 1 0 16 0v-4H8z" fill="#aeb6c6" /><path d="M24 16h10l-2 6h-8z" fill="#aeb6c6" /><circle cx="16" cy="22" r="2.5" fill="#4b5466" /><path d="M31 8l3-3M34 12h4" stroke={G} strokeWidth="2.5" strokeLinecap="round" /></>;
      case 'megaphone': return <><path d="M8 16h8l14-8v24l-14-8H8z" fill={R} /><rect x="5" y="16" width="5" height="8" rx="1" fill="#8e1f33" /><path d="M32 14q4 6 0 12" fill="none" stroke="#ff8a8a" strokeWidth="2.5" strokeLinecap="round" /></>;
      case 'crown': return <><path d="M6 30l2-18 8 8 4-12 4 12 8-8 2 18z" fill={G} stroke={G2} strokeWidth="1.5" strokeLinejoin="round" /><rect x="6" y="30" width="28" height="4" fill={G2} /><circle cx="20" cy="12" r="2.2" fill={R} /></>;
      case 'bolt': return <path d="M22 4L8 22h9l-3 14 14-18h-9z" fill="#ffd166" stroke="#e6a93a" strokeWidth="1.5" strokeLinejoin="round" />;
      case 'star': return <path d="M20 4l4.8 10 11 1.4-8 7.6 2 10.8L20 28.6 10.2 33.8l2-10.8-8-7.6 11-1.4z" fill={G} stroke={G2} strokeWidth="1.5" strokeLinejoin="round" />;
      case 'medal': return <><path d="M14 4l6 12 6-12z" fill={B} /><path d="M12 4l8 14 8-14h-4l-4 7-4-7z" fill={R} /><circle cx="20" cy="26" r="9" fill={G} stroke={G2} strokeWidth="1.5" /><circle cx="20" cy="26" r="4" fill="none" stroke={G2} strokeWidth="1.5" /></>;
      case 'rocket': return <><path d="M20 3c7 5 8 16 5 24h-10C12 19 13 8 20 3z" fill={W} /><circle cx="20" cy="15" r="3.5" fill={I} /><path d="M15 22l-6 6h6zM25 22l6 6h-6z" fill={R} /><path d="M17 28h6l-3 8z" fill="#ff8a3c" /></>;
      case 'bomb': return <><circle cx="18" cy="24" r="12" fill="#2b2f3a" /><rect x="22" y="9" width="6" height="6" rx="1" fill="#555" transform="rotate(30 25 12)" /><path d="M28 10q4-6 8-2" fill="none" stroke="#888" strokeWidth="2" strokeLinecap="round" /><circle cx="36" cy="8" r="3" fill="#ff8a3c" /><circle cx="14" cy="20" r="3" fill="#4b5466" /></>;
      default: return <circle cx="20" cy="20" r="12" fill="#4b5466" />;
    }
  })();
  return <svg className="asa-sticker" data-sticker={name} width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">{body}</svg>;
}
