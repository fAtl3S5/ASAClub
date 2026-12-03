import PackEmoji from '../components/PackEmoji';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, type CosmeticItem, type CosmeticsState } from '../api/client';
import Icon from '../components/Icon';
import './social.css';

const KINDS: { kind: CosmeticItem['kind']; title: string; slot: 'background' | 'frame' | 'emoji_pack' }[] = [
  { kind: 'background', title: 'Фоны профиля', slot: 'background' },
  { kind: 'frame', title: 'Рамки аватара', slot: 'frame' },
  { kind: 'emoji', title: 'Эмодзи-паки', slot: 'emoji_pack' },
];

export default function Cosmetics() {
  const navigate = useNavigate();
  const [data, setData] = useState<CosmeticsState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const load = () => api.cosmetics().then(setData).catch(e => setError(e instanceof Error ? e.message : 'Не удалось загрузить'));
  useEffect(() => { void load(); }, []);

  async function run(job: () => Promise<unknown>, done: string) {
    if (busy) return;
    setBusy(true); setError(''); setNotice('');
    try { await job(); setNotice(done); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Не получилось'); }
    finally { setBusy(false); }
  }
  const price = (i: CosmeticItem) => i.crystals ? `${i.crystals} ◆` : i.coins ? `${i.coins} ₳` : 'Бесплатно';
  const worn = (i: CosmeticItem, slot: string) => data?.worn[slot as 'background' | 'frame' | 'emoji_pack'] === i.key || (!data?.worn[slot as 'background'] && i.key === 'cos_bg_ice' && slot === 'background');

  return <div className="sf-page fade-in">
    <header className="sf-head"><button type="button" className="sf-back" aria-label="Назад" onClick={() => navigate(-1)}><Icon name="chevron" size={16} detail="lite" style={{ transform: 'rotate(180deg)' }} /></button><h1>Оформление профиля</h1></header>
    {data && <p className="sf-muted">У тебя {data.coins} ₳ и {data.crystals} ◆. Купленное остаётся навсегда.</p>}
    {notice && <p className="sf-notice" role="status">{notice}</p>}
    {error && <p className="state-error" role="alert">{error}</p>}
    {data && <section className="sf-preview" data-bg={data.worn.background ?? 'cos_bg_ice'} aria-label="Как выглядит твой профиль">
      <span className="sf-ava big" data-frame={data.worn.frame ?? ''}>Я</span>
      {data.worn.emoji.length > 0 && <span className="sf-emoji-row">{data.worn.emoji.map((e, i) => <i key={i}><PackEmoji ch={e} size={26} /></i>)}</span>}
    </section>}
    {KINDS.map(({ kind, title, slot }) => <section className="sf-block" key={kind}><h2>{title}</h2>
      <ul className="sf-grid">{data?.items.filter(i => i.kind === kind).map(i => {
        const on = worn(i, slot);
        return <li key={i.key} className={`sf-card${on ? ' on' : ''}`}>
          <span className={`sf-swatch ${kind}`} data-key={i.key}>{kind === 'emoji' ? <span className="sf-pack-art">{i.emoji.slice(0, 4).map((e, n) => <PackEmoji key={n} ch={e} size={34} />)}</span> : kind === 'frame' ? <em data-frame={i.key} /> : null}</span>
          <b>{i.title}</b>
          {i.owned
            ? on ? <button type="button" className="ghost" disabled={busy} onClick={() => run(() => api.cosmeticWear(kind, null), 'Снято')}>Снять</button>
              : <button type="button" disabled={busy} onClick={() => run(() => api.cosmeticWear(kind, i.key), `Надето: ${i.title}`)}>Надеть</button>
            : <button type="button" className="buy" disabled={busy || (i.crystals ? data.crystals < i.crystals : data.coins < i.coins)}
                onClick={() => run(async () => { await api.cosmeticBuy(i.key); await api.cosmeticWear(kind, i.key); }, `Куплено и надето: ${i.title}`)}>{price(i)}</button>}
        </li>;
      })}</ul></section>)}
  </div>;
}
