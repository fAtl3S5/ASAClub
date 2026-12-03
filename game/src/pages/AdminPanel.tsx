import Icon from '../components/Icon';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import type { ReferralContestSummary } from '../api/client';
import MembershipFunnelCard from '../components/membership/MembershipFunnelCard';

interface Proof {
  id: number;
  student_id: number;
  student_name: string;
  proof_type: string;
  post_url: string | null;
  platform: string | null;
  status: string;
  xp_reward: number;
  created_at: string;
  has_photo?: boolean;
}

function ProofPhoto({ proofId }: { proofId: number }) {
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true); setError('');
    try { setUrl(await api.proofPhotoUrl(proofId)); }
    catch (e: any) { setError(e.message); }
    finally { setLoading(false); }
  }

  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  if (url) {
    return (
      <img src={url} alt="Скриншот"
        style={{ width: '100%', borderRadius: 12, marginBottom: 10, border: '1px solid var(--border)' }} />
    );
  }
  return (
    <div style={{ marginBottom: 10 }}>
      {error && <div className="error-box" style={{ marginBottom: 6 }}>{error}</div>}
      <button className="btn btn-ghost btn-sm" style={{ width: '100%', borderRadius: 10 }}
        disabled={loading} onClick={load}>
        {loading ? 'Загружаем...' : <><Icon name="camera" size={16} detail="lite" />{" Показать скриншот"}</>}
      </button>
    </div>
  );
}

const TYPE_LABEL: Record<string, string> = {
  social: '📱 Соцсети',
  receipt: '🧾 Чек',
  workout: '🏋️ Тренировка',
};

const TYPE_COLOR: Record<string, string> = {
  social: 'rgba(0,200,240,0.15)',
  receipt: 'rgba(255,184,0,0.15)',
  workout: 'rgba(100,200,100,0.15)',
};

function timeAgo(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  const m = Math.floor(ms / 60000);
  if (m < 60) return `${m}м назад`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}ч назад`;
  return `${Math.floor(h / 24)}д назад`;
}

function CardsAdmin() {
  const [open, setOpen] = useState(false);
  const [cards, setCards] = useState<any[]>([]);
  const [form, setForm] = useState({ name: '', position: 'FW', slot_pos: '', rating: '75', rarity: 'common', photo_url: '', price_coins: '0', pack_weight: '1', boost: '', nationality: '' });
  const [editingId, setEditingId] = useState<number | null>(null);
  const [boosts, setBoosts] = useState<{ key: string; name: string; desc: string }[]>([]);
  const [countries, setCountries] = useState<{ code: string; name: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [csv, setCsv] = useState('');
  const [importMsg, setImportMsg] = useState('');

  const load = () => { api.cgAdminList().then(setCards).catch(() => {}); };
  useEffect(() => { if (open) { load(); api.cgCoachBoosts().then(setBoosts).catch(() => {}); api.cgCountries().then(setCountries).catch(() => {}); } }, [open]);

  function resetForm() {
    setForm({ name: '', position: 'FW', slot_pos: '', rating: '75', rarity: 'common', photo_url: '', price_coins: '0', pack_weight: '1', boost: '', nationality: '' });
    setEditingId(null);
  }
  function editCard(c: any) {
    setEditingId(c.id);
    setForm({
      name: c.name || '', position: c.position || 'FW', slot_pos: (c as any).slot_pos || '',
      rating: String(c.rating ?? 75),
      rarity: c.rarity || 'common', photo_url: c.photo_url || '',
      price_coins: String(c.price_coins ?? 0), pack_weight: String(c.pack_weight ?? 1),
      boost: c.boost || '', nationality: c.nationality || '',
    });
  }

  function onPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const img = new Image();
      img.onload = () => {
        // Уменьшаем до ~240px по ширине, чтобы карта весила немного
        const maxW = 240;
        const scale = Math.min(1, maxW / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
        setForm(f => ({ ...f, photo_url: canvas.toDataURL('image/jpeg', 0.8) }));
      };
      img.src = ev.target?.result as string;
    };
    reader.readAsDataURL(file);
  }

  async function importCsv() {
    setBusy(true); setErr(''); setImportMsg('');
    try {
      const r = await api.cgAdminImport(csv);
      setImportMsg(`Добавлено карт: ${r.created}${r.errors.length ? ` · ошибок: ${r.errors.length}` : ''}`);
      setCsv('');
      load();
    } catch (e: any) { setErr(e.message); }
    finally { setBusy(false); }
  }

  async function save() {
    setBusy(true); setErr('');
    const payload = {
      name: form.name, position: form.position, rating: Number(form.rating),
      slot_pos: form.slot_pos || null,
      rarity: form.rarity, photo_url: form.photo_url || null,
      price_coins: Number(form.price_coins), pack_weight: Number(form.pack_weight),
      boost: form.position === 'COACH' ? (form.boost || null) : null,
      nationality: form.position === 'COACH' ? null : (form.nationality || null),
    };
    try {
      if (editingId) await api.cgAdminEdit(editingId, { ...payload, is_active: true });
      else await api.cgAdminCreate(payload);
      resetForm();
      load();
    } catch (e: any) { setErr(e.message); }
    finally { setBusy(false); }
  }
  async function del(id: number) {
    try { await api.cgAdminDelete(id); load(); } catch (e: any) { setErr(e.message); }
  }

  const sel = { padding: '9px 10px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--surface2)', color: 'var(--text)', fontSize: 13 };

  return (
    <div style={{ margin: '0 14px 12px', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14, padding: '12px 14px' }}>
      <button onClick={() => setOpen(o => !o)} style={{ background: 'none', border: 'none', color: 'var(--cyan)', fontWeight: 800, fontSize: 14, cursor: 'pointer', padding: 0 }}>
        <Icon name="cards" size={14} detail="lite" /> Карты игроков (Менеджер команды) {open ? <><Icon name="chevron" size={14} detail="lite" style={{ transform: 'rotate(-90deg)' }} /></> : <><Icon name="chevron" size={14} detail="lite" style={{ transform: 'rotate(90deg)' }} /></>}
      </button>
      {open && (
        <div style={{ marginTop: 10 }}>
          {err && <div className="error-box" style={{ marginBottom: 8 }} onClick={() => setErr('')}>{err}</div>}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
            <input className="input-field" placeholder="Имя игрока" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
            <div style={{ display: 'flex', gap: 8 }}>
              <select style={{ ...sel, flex: 1 }}
                value={form.position === 'COACH' ? 'H' : (form.slot_pos || (form.position === 'DEF' ? 'D' : form.position === 'GK' ? 'G' : 'C'))}
                onChange={e => {
                  const a = e.target.value;
                  const position = a === 'D' ? 'DEF' : a === 'G' ? 'GK' : a === 'H' ? 'COACH' : 'FW';
                  setForm({ ...form, position, slot_pos: a === 'H' ? 'COACH' : a });
                }}>
                <option value="C">C — Центральный</option>
                <option value="LW">LW — Левый нападающий</option>
                <option value="RW">RW — Правый нападающий</option>
                <option value="D">D — Защитник</option>
                <option value="G">G — Вратарь</option>
                <option value="H">H — Тренер</option>
              </select>
              <select style={{ ...sel, flex: 1 }} value={form.rarity} onChange={e => setForm({ ...form, rarity: e.target.value })}>
                <option value="common">Обычная</option><option value="rare">Редкая</option><option value="epic">Эпическая</option><option value="legend">Легенда</option>
              </select>
            </div>
            {form.position === 'COACH' && (
              <select style={{ ...sel }} value={form.boost} onChange={e => setForm({ ...form, boost: e.target.value })}>
                <option value="">— выбери буст тренера —</option>
                {boosts.map(b => <option key={b.key} value={b.key}>{b.name} ({b.desc})</option>)}
              </select>
            )}
            {form.position !== 'COACH' && (
              <select style={{ ...sel }} value={form.nationality} onChange={e => setForm({ ...form, nationality: e.target.value })}>
                <option value="">— страна игрока (для химии) —</option>
                {countries.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}
              </select>
            )}
            <div style={{ display: 'flex', gap: 8 }}>
              <input className="input-field" style={{ flex: 1 }} type="number" placeholder="Рейтинг 40-99" value={form.rating} onChange={e => setForm({ ...form, rating: e.target.value })} />
              <input className="input-field" style={{ flex: 1 }} type="number" placeholder="Цена ₳ (0=нет)" value={form.price_coins} onChange={e => setForm({ ...form, price_coins: e.target.value })} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {form.photo_url ? (
                <img src={form.photo_url} alt="" style={{ width: 48, height: 48, borderRadius: 8, objectFit: 'cover', border: '1px solid var(--border)' }} />
              ) : (
                <div style={{ width: 48, height: 48, borderRadius: 8, background: 'var(--surface2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, color: 'var(--text2)' }}><Icon name="camera" size={20} detail="lite" /></div>
              )}
              <label className="btn btn-ghost btn-sm" style={{ flex: 1, cursor: 'pointer', textAlign: 'center' }}>
                {form.photo_url ? 'Заменить фото' : 'Загрузить фото игрока'}
                <input type="file" accept="image/*" style={{ display: 'none' }} onChange={onPhoto} />
              </label>
              {form.photo_url && (
                <button className="btn btn-ghost btn-sm" style={{ color: '#ff6b6b' }} onClick={() => setForm({ ...form, photo_url: '' })}><Icon name="close" size={16} detail="lite" /></button>
              )}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              {editingId && <button className="btn btn-ghost" style={{ flex: 1 }} onClick={resetForm}>Отмена</button>}
              <button className="btn btn-cyan" style={{ flex: 2 }} disabled={busy || !form.name} onClick={save}>
                {busy ? '…' : editingId ? 'Сохранить изменения' : 'Добавить карту'}
              </button>
            </div>
          </div>

          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 6 }}>
              Массовый импорт (CSV): <code>имя,позиция,рейтинг,редкость,цена,вес</code><br />
              позиция: FW/DEF/GK · редкость: common/rare/epic/legend
            </div>
            <textarea className="input-field" rows={4} placeholder={'Овечкин,FW,93,legend,5000,0.2\nВасилевский,GK,90,epic,2000,0.5'}
              value={csv} onChange={e => setCsv(e.target.value)} style={{ marginBottom: 8, resize: 'vertical', fontFamily: 'monospace', fontSize: 12 }} />
            <button className="btn btn-ghost" style={{ width: '100%' }} disabled={busy || !csv.trim()} onClick={importCsv}>
              {busy ? '…' : 'Импортировать CSV'}
            </button>
            {importMsg && <div style={{ fontSize: 12, color: 'var(--green)', marginTop: 6 }}>{importMsg}</div>}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {cards.map(c => (
              <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, padding: '6px 0', borderBottom: '1px solid var(--border)', opacity: c.is_active ? 1 : 0.4 }}>
                <span style={{ fontWeight: 800, minWidth: 28 }}>{c.position === 'COACH' ? <><Icon name="coach" size={13} detail="lite" /></> : c.rating}</span>
                <span style={{ flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.name} · {c.position}{c.boost_name ? ` · ${c.boost_name}` : ` · ${c.rarity_label}`}{c.price_coins ? ` · ${c.price_coins}₳` : ''}</span>
                <button className="btn btn-ghost btn-sm" onClick={() => editCard(c)}>✎</button>
                {c.is_active
                  ? <button className="btn btn-ghost btn-sm" style={{ color: '#ff6b6b' }}
                      onClick={() => { if (confirm(`Убрать «${c.name}» из магазина и паков? У тех, кто уже получил карту, она останется в коллекции.`)) del(c.id); }}>Убрать</button>
                  : <span style={{ fontSize: 11, color: 'var(--text2)' }}>вне магазина · в коллекциях</span>}
              </div>
            ))}
            {cards.length === 0 && <div style={{ color: 'var(--text2)', fontSize: 13, textAlign: 'center', padding: 10 }}>Карт пока нет</div>}
          </div>
        </div>
      )}
    </div>
  );
}

function SpecialPrizesAdmin() {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<any[]>([]);
  const load = () => { api.routineSpecialPrizes().then(setRows).catch(() => {}); };
  useEffect(() => { if (open) load(); }, [open]);
  const pending = rows.filter(r => r.status === 'pending').length;
  async function done(id: number) { try { await api.routineSpecialPrizeDone(id); load(); } catch { /* ignore */ } }
  return (
    <div style={{ margin: '0 14px 12px', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14, padding: '12px 14px' }}>
      <button onClick={() => setOpen(o => !o)} style={{ background: 'none', border: 'none', color: 'var(--gold)', fontWeight: 800, fontSize: 14, cursor: 'pointer', padding: 0 }}>
        <Icon name="medal" size={14} detail="lite" /> Особые призы рутины{pending ? ` (${pending})` : ''} {open ? <><Icon name="chevron" size={14} detail="lite" style={{ transform: 'rotate(-90deg)' }} /></> : <><Icon name="chevron" size={14} detail="lite" style={{ transform: 'rotate(90deg)' }} /></>}
      </button>
      {open && (
        <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
          {rows.length === 0 && <div style={{ color: 'var(--text2)', fontSize: 13, textAlign: 'center', padding: 10 }}>Пока нет</div>}
          {rows.map(r => (
            <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, padding: '6px 0', borderBottom: '1px solid var(--border)', opacity: r.status === 'done' ? 0.5 : 1 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.name} · {r.prize_label}</div>
                <div style={{ fontSize: 11, color: 'var(--text2)' }}>id {r.user_id} · {new Date(r.created_at).toLocaleDateString('ru', { day: 'numeric', month: 'short' })}</div>
              </div>
              {r.status === 'pending'
                ? <button className="btn btn-cyan btn-sm" onClick={() => done(r.id)}>Выдал</button>
                : <span style={{ color: 'var(--green)' }}><Icon name="check" size={13} detail="lite" /></span>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function MoleAdmin() {
  const [open, setOpen] = useState(false);
  const [game, setGame] = useState<Awaited<ReturnType<typeof api.moleCurrent>> | null>(null);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Awaited<ReturnType<typeof api.xpUserSearch>>>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [xp, setXp] = useState('50');
  const [coins, setCoins] = useState('50');

  const load = () => api.moleCurrent().then(setGame).catch(() => {});
  useEffect(() => { if (open) load(); }, [open]);
  useEffect(() => {
    // Ищем среди ВСЕХ пользователей (не только role=student) и по имени тоже —
    // иначе кротом нельзя было назначить тех, у кого не проставлена роль.
    if (!open || game?.active || q.trim().length < 2) { setResults([]); return; }
    const t = setTimeout(() => api.xpUserSearch(q.trim()).then(setResults).catch(() => {}), 300);
    return () => clearTimeout(t);
  }, [q, open, game]);

  async function startGame(tgId: number) {
    setBusy(true); setMsg('');
    try { await api.moleStart(tgId); setQ(''); setResults([]); await load(); }
    catch (e: any) { setMsg(e.message); } finally { setBusy(false); }
  }
  async function resolve(target: 'all' | 'mole') {
    const nx = Number(xp) || 0, nc = Number(coins) || 0;
    const who = target === 'mole' ? 'только кроту' : 'ВСЕМ участникам академии';
    if (!window.confirm(`Начислить ${who} +${nx} XP и +${nc} ₳? Действие необратимо.`)) return;
    setBusy(true); setMsg('');
    try {
      const r = await api.moleResolve(target, nx, nc);
      setMsg(target === 'mole' ? '✅ Награда выдана кроту' : `✅ Награда выдана всем (${r.awarded} чел.)`);
      await load();
    } catch (e: any) { setMsg(e.message); } finally { setBusy(false); }
  }
  async function cancelGame() {
    if (!window.confirm('Отменить игру «Крот» без наград?')) return;
    setBusy(true);
    try { await api.moleCancel(); await load(); } catch (e: any) { setMsg(e.message); } finally { setBusy(false); }
  }

  return (
    <div style={{ margin: '0 14px 12px', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14, padding: '12px 14px' }}>
      <button onClick={() => setOpen(o => !o)} style={{ background: 'none', border: 'none', color: 'var(--gold)', fontWeight: 800, fontSize: 14, cursor: 'pointer', padding: 0 }}>
        <Icon name="anon" size={14} detail="lite" /> Игра «Крот»{game?.active ? ' · идёт' : ''} {open ? <><Icon name="chevron" size={14} detail="lite" style={{ transform: 'rotate(-90deg)' }} /></> : <><Icon name="chevron" size={14} detail="lite" style={{ transform: 'rotate(90deg)' }} /></>}
      </button>
      {open && (
        <div style={{ marginTop: 10 }}>
          {msg && <div style={{ fontSize: 12, color: 'var(--cyan)', marginBottom: 8 }}>{msg}</div>}

          {!game?.active ? (
            <>
              <div style={{ fontSize: 11, color: 'var(--text2)', marginBottom: 8 }}>
                Выбери крота — ты получишь улики о нём, чтобы кидать их в чат. Голосование ведёшь в чате, потом начислишь награду.
              </div>
              <input className="input-field" placeholder="Имя атлета (мин. 2 буквы)" value={q}
                onChange={e => setQ(e.target.value)} style={{ width: '100%', marginBottom: 6 }} />
              {results.map(a => (
                <div key={a.tg_id} onClick={() => !busy && startGame(a.tg_id)} style={{
                  display: 'flex', alignItems: 'center', gap: 8, padding: '9px 4px',
                  borderBottom: '1px solid var(--border)', cursor: 'pointer', fontSize: 14,
                }}>
                  <span style={{ flex: 1 }}>{a.name}</span>
                  <span style={{ fontSize: 11, color: 'var(--text2)' }}>{a.total_xp} XP</span>
                  <span style={{ color: 'var(--cyan)', fontWeight: 700, fontSize: 12 }}>Назначить</span>
                </div>
              ))}
            </>
          ) : (
            <>
              <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 2 }}>Крот: {game.mole_name}</div>
              <div style={{ fontSize: 11, color: 'var(--text2)', marginBottom: 8 }}>Улики (кидай их в чат по одной, не выдавая крота сразу):</div>
              <div style={{ background: 'var(--surface2)', borderRadius: 10, padding: '8px 10px', marginBottom: 12 }}>
                {(game.clues || []).map((c, i) => (
                  <div key={i} style={{ fontSize: 13, padding: '4px 0', borderBottom: i < (game.clues!.length - 1) ? '1px solid var(--border)' : 'none' }}>
                    <Icon name="search" size={13} detail="lite" /> {c}
                  </div>
                ))}
                {(game.clues || []).length === 0 && <div style={{ fontSize: 12, color: 'var(--text2)' }}>Улик нет</div>}
              </div>

              <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>Награда (XP + монеты):</div>
              <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                <input className="input-field" type="number" inputMode="numeric" placeholder="XP" value={xp}
                  onChange={e => setXp(e.target.value)} style={{ flex: 1 }} />
                <input className="input-field" type="number" inputMode="numeric" placeholder="₳" value={coins}
                  onChange={e => setCoins(e.target.value)} style={{ flex: 1 }} />
              </div>
              <button className="btn btn-cyan" style={{ width: '100%', marginBottom: 8 }} disabled={busy} onClick={() => resolve('all')}>
                <Icon name="trophy" size={16} detail="lite" /> Наградить всех участников (+{Number(xp) || 0} XP, +{Number(coins) || 0} ₳)
              </button>
              <button className="btn" style={{ width: '100%', marginBottom: 8, background: 'linear-gradient(135deg,var(--gold),#ff9500)', color: '#000', fontWeight: 800 }}
                disabled={busy} onClick={() => resolve('mole')}>
                <Icon name="anon" size={16} detail="lite" /> Наградить только крота
              </button>
              <button className="btn btn-ghost btn-sm" style={{ width: '100%', color: 'var(--text2)' }} disabled={busy} onClick={cancelGame}>
                Отменить игру без наград
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function XpAuditAdmin() {
  const [open, setOpen] = useState(false);
  const [days, setDays] = useState(30);
  const [top, setTop] = useState<{ tg_id: number; name: string; xp: number }[]>([]);
  const [detail, setDetail] = useState<Awaited<ReturnType<typeof api.xpAudit>> | null>(null);
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState('');
  const [found, setFound] = useState<Awaited<ReturnType<typeof api.xpUserSearch>>>([]);
  const [deductAmt, setDeductAmt] = useState('');
  const [deductMsg, setDeductMsg] = useState('');
  const loadTop = () => { setDetail(null); api.xpTopWeek(days).then(r => setTop(r.top)).catch(() => {}); };
  useEffect(() => { if (open) loadTop(); }, [open, days]);
  useEffect(() => {
    if (!open || detail || q.trim().length < 2) { setFound([]); return; }
    const t = setTimeout(() => api.xpUserSearch(q.trim()).then(setFound).catch(() => {}), 300);
    return () => clearTimeout(t);
  }, [q, open, detail]);
  async function inspect(tgId: number) {
    setBusy(true); setDeductMsg(''); setDeductAmt('');
    try { setDetail(await api.xpAudit(tgId, days)); } catch { /* ignore */ } finally { setBusy(false); }
  }
  async function doDeduct() {
    if (!detail) return;
    const amt = Number(deductAmt) || 0;
    if (amt <= 0) { setDeductMsg('Укажи сумму'); return; }
    if (!window.confirm(`Вычесть ${amt} XP у «${detail.name}»? Действие необратимо.`)) return;
    setBusy(true); setDeductMsg('');
    try {
      const r = await api.adminDeductXp(detail.tg_id, amt);
      setDeductMsg(`✅ Вычтено ${r.deducted} XP. Осталось: ${r.new_total} XP`);
      setDeductAmt('');
      setDetail(await api.xpAudit(detail.tg_id, days));
    } catch (e: any) { setDeductMsg(e.message); } finally { setBusy(false); }
  }
  return (
    <div style={{ margin: '0 14px 12px', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14, padding: '12px 14px' }}>
      <button onClick={() => setOpen(o => !o)} style={{ background: 'none', border: 'none', color: 'var(--gold)', fontWeight: 800, fontSize: 14, cursor: 'pointer', padding: 0 }}>
        <Icon name="search" size={14} detail="lite" /> XP-аудит (поиск фарма) {open ? <><Icon name="chevron" size={14} detail="lite" style={{ transform: 'rotate(-90deg)' }} /></> : <><Icon name="chevron" size={14} detail="lite" style={{ transform: 'rotate(90deg)' }} /></>}
      </button>
      {open && (
        <div style={{ marginTop: 10 }}>
          <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
            {[7, 14, 30, 90].map(d => (
              <button key={d} onClick={() => setDays(d)} style={{
                padding: '5px 12px', borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer',
                border: '1px solid ' + (days === d ? 'var(--cyan)' : 'var(--border)'),
                background: days === d ? 'rgba(0,200,240,0.15)' : 'var(--surface2)',
                color: days === d ? 'var(--cyan)' : 'var(--text2)',
              }}>{d} дн</button>
            ))}
          </div>
          {!detail && (
            <>
              <input className="input-field" placeholder="Найти по нику/имени (напр. misha_smeliy)" value={q}
                onChange={e => setQ(e.target.value)} style={{ width: '100%', marginBottom: 6 }} />
              {found.map(f => (
                <div key={f.tg_id} onClick={() => inspect(f.tg_id)} style={{
                  display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, padding: '7px 0',
                  borderBottom: '1px solid var(--border)', cursor: 'pointer',
                }}>
                  <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {f.name}{f.username ? ` · @${f.username}` : ''}{f.role && f.role !== 'student' ? ` · ${f.role}` : ''}
                  </span>
                  <b style={{ color: 'var(--gold)' }}>{f.total_xp} XP</b>
                </div>
              ))}
              {q.trim().length >= 2 && found.length === 0 && <div style={{ fontSize: 12, color: 'var(--text2)', padding: 6 }}>Никого не найдено</div>}
              <div style={{ fontSize: 11, color: 'var(--text2)', margin: '8px 0 6px' }}>Или топ по XP за {days} дн — нажми на атлета, чтобы увидеть источники начислений.</div>
              {top.map((t, i) => (
                <div key={t.tg_id} onClick={() => inspect(t.tg_id)} style={{
                  display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, padding: '7px 0',
                  borderBottom: '1px solid var(--border)', cursor: 'pointer',
                }}>
                  <span style={{ width: 20, color: 'var(--text2)' }}>{i + 1}</span>
                  <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.name}</span>
                  <b style={{ color: t.xp >= 2100 ? 'var(--red)' : 'var(--gold)' }}>{t.xp} XP</b>
                </div>
              ))}
              {top.length === 0 && <div style={{ color: 'var(--text2)', fontSize: 13, textAlign: 'center', padding: 10 }}>Нет данных</div>}
            </>
          )}
          {detail && (
            <div>
              <button className="btn btn-ghost btn-sm" onClick={() => setDetail(null)} style={{ marginBottom: 8 }}><Icon name="chevron" size={16} detail="lite" style={{ transform: 'rotate(180deg)' }} /> Назад</button>
              <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 2 }}>{detail.name}</div>
              <div style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 4 }}>
                В профиле всего: <b style={{ color: 'var(--gold)' }}>{detail.total_stored_xp} XP</b> · за {detail.days} дн начислено: <b>{detail.total_xp} XP</b>
              </div>
              {detail.unexplained > 200 && (
                <div style={{ fontSize: 11.5, color: '#ff6b6b', background: 'rgba(255,59,59,0.1)', border: '1px solid #ff6b6b', borderRadius: 8, padding: '7px 10px', marginBottom: 8 }}>
                  <Icon name="question" size={12} detail="lite" /> <b>{detail.unexplained} XP</b> не объясняются источниками за период. Значит XP либо старый (заработан раньше {detail.days} дн), либо проставлен напрямую в базе / ручным начислением вне ленты. Увеличь период до 90 дн — если разрыв остаётся, XP не заработан отслеживаемым способом.
                </div>
              )}
              {/* Вычет XP (откат накрутки) */}
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', margin: '4px 0 10px' }}>
                <input className="input-field" type="number" inputMode="numeric" placeholder="Вычесть XP" value={deductAmt}
                  onChange={e => setDeductAmt(e.target.value)} style={{ flex: 1 }} />
                <button className="btn btn-sm" style={{ background: 'rgba(255,59,59,0.15)', border: '1px solid #ff6b6b', color: '#ff6b6b', fontWeight: 800 }}
                  disabled={busy} onClick={doDeduct}><Icon name="dot" size={16} detail="lite" /> Вычесть XP</button>
              </div>
              {deductMsg && <div style={{ fontSize: 12, color: deductMsg.startsWith('✅') ? 'var(--green)' : '#ff6b6b', marginBottom: 8 }}>{deductMsg}</div>}
              {busy && <div style={{ fontSize: 12, color: 'var(--text2)' }}>Загрузка…</div>}
              {detail.sources.map((s, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, padding: '5px 0', borderBottom: '1px solid var(--border)' }}>
                  <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {s.origin === 'bot' ? <><Icon name="ai" size={12.5} detail="lite" />{" "}</> : <><Icon name="chat" size={12.5} detail="lite" />{" "}</>}{s.source}
                  </span>
                  <span style={{ color: 'var(--text2)', fontSize: 11 }}>×{s.count}</span>
                  <b style={{ color: 'var(--gold)', minWidth: 54, textAlign: 'right' }}>{s.xp} XP</b>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function BodyfatVerifyAdmin() {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Awaited<ReturnType<typeof api.pendingBodyfat>>>([]);
  const [busy, setBusy] = useState<number | null>(null);
  const load = () => { api.pendingBodyfat().then(setRows).catch(() => {}); };
  useEffect(() => { if (open) load(); }, [open]);
  async function verify(id: number) {
    setBusy(id);
    try { await api.verifyBodyfat(id); setRows(prev => prev.filter(r => r.id !== id)); }
    catch { /* ignore */ }
    finally { setBusy(null); }
  }
  return (
    <div style={{ margin: '0 14px 12px', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14, padding: '12px 14px' }}>
      <button onClick={() => setOpen(o => !o)} style={{ background: 'none', border: 'none', color: 'var(--gold)', fontWeight: 800, fontSize: 14, cursor: 'pointer', padding: 0 }}>
        <Icon name="strength" size={14} detail="lite" /> Замеры % жира на подтверждение{rows.length ? ` (${rows.length})` : ''} {open ? <><Icon name="chevron" size={14} detail="lite" style={{ transform: 'rotate(-90deg)' }} /></> : <><Icon name="chevron" size={14} detail="lite" style={{ transform: 'rotate(90deg)' }} /></>}
      </button>
      {open && (
        <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ fontSize: 11, color: 'var(--text2)' }}>Подтверди замер <Icon name="arrow" size={12} detail="lite" /> атлет получит достижение «Стронгмен».</div>
          {rows.length === 0 && <div style={{ color: 'var(--text2)', fontSize: 13, textAlign: 'center', padding: 10 }}>Пока нет</div>}
          {rows.map(r => (
            <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, padding: '6px 0', borderBottom: '1px solid var(--border)' }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.name} · {r.body_fat}% ({r.category})</div>
                <div style={{ fontSize: 11, color: 'var(--text2)' }}>id {r.student_id}{r.date ? ` · ${new Date(r.date).toLocaleDateString('ru', { day: 'numeric', month: 'short' })}` : ''}</div>
              </div>
              <button className="btn btn-cyan btn-sm" disabled={busy === r.id} onClick={() => verify(r.id)}>
                {busy === r.id ? '…' : 'Подтвердить'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function OwnerDashboard() {
  const [data, setData] = useState<Awaited<ReturnType<typeof api.adminDashboard>> | null>(null);
  const [open, setOpen] = useState(true);
  const [reporting, setReporting] = useState<number | null>(null);
  const [msg, setMsg] = useState('');
  const [pushMsg, setPushMsg] = useState('');
  const [pushing, setPushing] = useState(false);

  useEffect(() => { api.adminDashboard().then(setData).catch(() => {}); }, []);
  if (!data) return null;

  async function report(tgId: number) {
    setReporting(tgId); setMsg('');
    try { await api.adminMeasureReport(tgId); setMsg('📄 PDF отправлен тебе в Telegram'); }
    catch (e: any) { setMsg(e.message || 'Ошибка'); }
    finally { setReporting(null); }
  }

  async function testPush() {
    setPushing(true); setPushMsg('Отправляю…');
    try {
      const r = await api.adminTestPush();
      setPushMsg(r.ok
        ? '✅ Пуш отправлен — проверь личку с ботом'
        : `❌ HTTP ${r.status}: ${r.response}`);
    } catch (e: any) { setPushMsg(`❌ ${e.message}`); }
    finally { setPushing(false); }
  }

  const Cell = ({ label, value, color }: { label: string; value: number | string; color?: string }) => (
    <div style={{ background: 'var(--surface2)', borderRadius: 12, padding: '10px', textAlign: 'center' }}>
      <div style={{ fontSize: 22, fontWeight: 900, color: color || 'var(--text)' }}>{value}</div>
      <div style={{ fontSize: 11, color: 'var(--text2)', marginTop: 2 }}>{label}</div>
    </div>
  );

  return (
    <div style={{ padding: '0 14px', marginBottom: 12 }}>
      <button onClick={() => setOpen(o => !o)} style={{
        background: 'none', border: 'none', cursor: 'pointer', color: 'var(--cyan)', fontWeight: 800, fontSize: 15, padding: '6px 2px',
      }}><Icon name="chart" size={15} detail="lite" /> Дашборд владельца {open ? <><Icon name="chevron" size={15} detail="lite" style={{ transform: 'rotate(-90deg)' }} /></> : <><Icon name="chevron" size={15} detail="lite" style={{ transform: 'rotate(90deg)' }} /></>}</button>
      {open && (
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14, padding: 12 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginBottom: 10 }}>
            <Cell label="Учеников" value={data.students} />
            <Cell label="Активны сегодня" value={data.dau} color="var(--cyan)" />
            <Cell label="За неделю" value={data.wau} color="var(--cyan)" />
            <Cell label="Риск оттока" value={data.churn_risk} color="var(--red)" />
            <Cell label="Ср. серия" value={data.avg_checkin_streak} color="var(--gold)" />
            <Cell label="Рутина сегодня" value={data.funnel.routine_today} color="var(--green)" />
          </div>

          <div style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 6 }}>
            Воронка дня: зашли {data.funnel.active_today} <Icon name="arrow" size={12} detail="lite" /> рутина {data.funnel.routine_today} <Icon name="arrow" size={12} detail="lite" /> сундук {data.funnel.chest_today}
          </div>

          <button className="btn btn-ghost btn-sm" style={{ marginTop: 4 }} disabled={pushing} onClick={testPush}>
            <Icon name="bell" size={16} detail="lite" /> Тест пуша
          </button>
          {pushMsg && (
            <div style={{ fontSize: 12, marginTop: 6, color: 'var(--text2)', wordBreak: 'break-word' }}>{pushMsg}</div>
          )}

          {data.activity_time && (
            <div style={{ marginTop: 12 }}>
              <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 6 }}><Icon name="chart" size={12} detail="lite" /> Активность во времени</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                <Cell label="Новые за 7д" value={data.activity_time.new_7d} color="var(--green)" />
                <Cell label="Новые за 30д" value={data.activity_time.new_30d} color="var(--green)" />
                <Cell label="Актив. за месяц" value={data.activity_time.mau} color="var(--cyan)" />
              </div>
            </div>
          )}

          {data.economy && (
            <div style={{ marginTop: 12 }}>
              <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 6 }}><Icon name="coin" size={12} detail="lite" /> Экономика за 7 дней</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                <Cell label="XP начислено" value={data.economy.xp_earned_7d} color="var(--cyan)" />
                <Cell label="Монет выдано" value={data.economy.coins_earned_7d} color="var(--gold)" />
                <Cell label="Монет потрачено" value={data.economy.coins_spent_7d} color="var(--red)" />
              </div>
              {data.economy.top_xp_sources.length > 0 && (
                <div style={{ marginTop: 8 }}>
                  <div style={{ fontSize: 11, color: 'var(--text2)', marginBottom: 4 }}>Источники XP:</div>
                  {data.economy.top_xp_sources.map((s, i) => (
                    <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, padding: '3px 0', borderBottom: '1px solid var(--border)' }}>
                      <span style={{ color: 'var(--text2)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.reason}</span>
                      <span style={{ color: 'var(--cyan)', fontWeight: 700, flexShrink: 0, marginLeft: 8 }}>{s.xp} XP</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <MembershipFunnelCard />

          {data.features_7d && (
            <div style={{ marginTop: 12 }}>
              <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 6 }}><Icon name="gamepad" size={12} detail="lite" /> Активность по фичам за 7 дней</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                <Cell label="Тренировки" value={data.features_7d.workouts} />
                <Cell label="Карт. битвы" value={data.features_7d.card_battles} />
                <Cell label="Квизы" value={data.features_7d.quizzes} />
                <Cell label="Покупки" value={data.features_7d.purchases} />
                <Cell label="Замеры" value={data.features_7d.measurements} />
                <Cell label="Дуэли" value={data.features_7d.duels_active} />
              </div>
            </div>
          )}

          {data.top_week.length > 0 && (
            <>
              <div style={{ fontSize: 12, fontWeight: 800, margin: '10px 0 6px' }}><Icon name="trophy" size={12} detail="lite" /> Топ за неделю (XP) · PDF замеров <Icon name="arrow" size={12} detail="lite" /></div>
              {data.top_week.map((t, i) => (
                <div key={t.tg_id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0', borderBottom: '1px solid var(--border)' }}>
                  <span style={{ fontWeight: 800, color: i < 3 ? 'var(--gold)' : 'var(--text2)', minWidth: 22 }}>#{i + 1}</span>
                  <span style={{ flex: 1, minWidth: 0, fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.name}</span>
                  <span style={{ fontSize: 12, color: 'var(--cyan)', fontWeight: 700 }}>{t.xp} XP</span>
                  <button className="btn btn-ghost btn-sm" style={{ borderRadius: 8, flexShrink: 0 }}
                    disabled={reporting === t.tg_id} onClick={() => report(t.tg_id)}>
                    {reporting === t.tg_id ? '…' : <><Icon name="notes" size={16} detail="lite" /></>}
                  </button>
                </div>
              ))}
            </>
          )}
          {msg && <div style={{ fontSize: 12, color: 'var(--green)', marginTop: 8 }}>{msg}</div>}
        </div>
      )}
    </div>
  );
}

// ── Реферальный конкурс: кто сколько привёл по принятым чекам ─────────────────
function ReferralContestAdmin() {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<ReferralContestSummary | null>(null);
  const [tab, setTab] = useState<'leaders' | 'days' | 'months' | 'log'>('leaders');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  function load() { api.referralContest().then(setData).catch((e: any) => setErr(e.message)); }
  useEffect(() => { if (open && !data) load(); }, [open, data]);

  async function savePeriod(body: { start?: string | null; end?: string | null; clear?: boolean }) {
    setBusy(true); setErr(''); setMsg('');
    try { setData(await api.referralContestPeriod(body)); setMsg('Период сохранён'); }
    catch (e: any) { setErr(e.message); }
    finally { setBusy(false); }
  }
  async function exportXlsx() {
    setBusy(true); setErr(''); setMsg('');
    try { await api.referralContestExport(); setMsg('Excel отправлен тебе в Telegram'); }
    catch (e: any) { setErr(e.message); }
    finally { setBusy(false); }
  }

  const row: React.CSSProperties = { display: 'flex', justifyContent: 'space-between', gap: 8, padding: '6px 0', borderBottom: '1px solid var(--border)', fontSize: 13 };
  const input: React.CSSProperties = { flex: 1, minWidth: 0, padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--surface2)', color: 'var(--text)', fontSize: 13 };
  const TABS = [['leaders', 'Лидеры'], ['days', 'По дням'], ['months', 'По месяцам'], ['log', 'Все чеки']] as const;

  return (
    <div style={{ padding: '0 14px', marginBottom: 12 }}>
      <button onClick={() => setOpen(o => !o)} style={{
        background: 'none', border: 'none', cursor: 'pointer', color: 'var(--cyan)', fontWeight: 800, fontSize: 15, padding: '6px 2px',
      }}>🏁 Реферальный конкурс {open ? '▲' : '▼'}</button>
      {open && (
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14, padding: 12 }}>
          {err && <div className="error-box" style={{ marginBottom: 8 }} onClick={() => setErr('')}>{err}</div>}
          {!data ? <div style={{ fontSize: 13, color: 'var(--text2)' }}>Загрузка…</div> : (
            <>
              <div style={{ fontSize: 13, color: 'var(--text2)', marginBottom: 8, lineHeight: 1.6 }}>
                Период: <b style={{ color: 'var(--text)' }}>{data.start ? `с ${data.start}${data.end ? ` по ${data.end}` : ''}` : 'всё время'}</b> (МСК)<br />
                Привели: <b style={{ color: 'var(--cyan)' }}>{data.total}</b> · сегодня: <b>{data.today}</b> · чеков на проверке: <b style={{ color: 'var(--gold)' }}>{data.pending_receipts}</b>
              </div>
              <div style={{ display: 'flex', gap: 6, marginBottom: 6 }}>
                <input type="datetime-local" value={start} onChange={e => setStart(e.target.value)} style={input} aria-label="Начало" />
                <input type="datetime-local" value={end} onChange={e => setEnd(e.target.value)} style={input} aria-label="Окончание" />
              </div>
              <div style={{ display: 'flex', gap: 6, marginBottom: 10, flexWrap: 'wrap' }}>
                <button className="btn btn-cyan btn-sm" disabled={busy} onClick={() => savePeriod({ start: start || null, end: end || null })}>
                  {start ? 'Задать период' : 'Старт с текущего момента'}
                </button>
                <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => savePeriod({ clear: true })}>За всё время</button>
                <button className="btn btn-ghost btn-sm" disabled={busy} onClick={exportXlsx}>📄 Excel</button>
              </div>
              {msg && <div style={{ fontSize: 12, color: 'var(--green)', marginBottom: 8 }}>{msg}</div>}
              <div style={{ display: 'flex', gap: 6, marginBottom: 8, flexWrap: 'wrap' }}>
                {TABS.map(([k, label]) => (
                  <button key={k} onClick={() => setTab(k)} style={{
                    padding: '6px 10px', borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer',
                    border: '1px solid ' + (tab === k ? 'var(--cyan)' : 'var(--border)'),
                    background: tab === k ? 'rgba(0,200,240,0.15)' : 'var(--surface2)',
                    color: tab === k ? 'var(--cyan)' : 'var(--text2)',
                  }}>{label}</button>
                ))}
              </div>
              {tab === 'leaders' && (data.leaders.length === 0
                ? <div style={{ fontSize: 13, color: 'var(--text2)' }}>Пока никого не засчитано.</div>
                : data.leaders.map((l, i) => (
                  <div key={l.tg_id} style={row}>
                    <span>{i + 1}. {l.name}</span>
                    <span style={{ whiteSpace: 'nowrap' }}><b style={{ color: 'var(--cyan)' }}>{l.count}</b> <span style={{ color: 'var(--text2)', fontSize: 11 }}>посл. {l.last_at}</span></span>
                  </div>
                )))}
              {(tab === 'days' || tab === 'months') && ((tab === 'days' ? data.days : data.months).length === 0
                ? <div style={{ fontSize: 13, color: 'var(--text2)' }}>Пока пусто.</div>
                : (tab === 'days' ? data.days : data.months).map(p => (
                  <div key={p.period} style={{ ...row, flexDirection: 'column', gap: 2 }}>
                    <div><b>{p.period}</b> — всего <b style={{ color: 'var(--cyan)' }}>{p.total}</b></div>
                    <div style={{ color: 'var(--text2)', fontSize: 12 }}>{p.by.map(b => `${b.name}: ${b.count}`).join(' · ')}</div>
                  </div>
                )))}
              {tab === 'log' && (data.log.length === 0
                ? <div style={{ fontSize: 13, color: 'var(--text2)' }}>Пока пусто.</div>
                : data.log.map((r, i) => (
                  <div key={i} style={row}>
                    <span style={{ color: 'var(--text2)', whiteSpace: 'nowrap' }}>{r.at}</span>
                    <span style={{ textAlign: 'right' }}>{r.name}{r.invitee ? ` → ${r.invitee}` : ''}</span>
                  </div>
                )))}
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ── Топ месяца (монеты / XP) ──────────────────────────────────────────────────
function MonthTop() {
  const [data, setData] = useState<Awaited<ReturnType<typeof api.adminTopMonth>> | null>(null);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'coins' | 'xp'>('coins');
  useEffect(() => { if (open && !data) api.adminTopMonth().then(setData).catch(() => {}); }, [open, data]);

  return (
    <div style={{ padding: '0 14px', marginBottom: 12 }}>
      <button onClick={() => setOpen(o => !o)} style={{
        background: 'none', border: 'none', cursor: 'pointer', color: 'var(--cyan)', fontWeight: 800, fontSize: 15, padding: '6px 2px',
      }}><Icon name="trophy" size={15} detail="lite" /> Топ месяца {open ? <><Icon name="chevron" size={15} detail="lite" style={{ transform: 'rotate(-90deg)' }} /></> : <><Icon name="chevron" size={15} detail="lite" style={{ transform: 'rotate(90deg)' }} /></>}</button>
      {open && (
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14, padding: 12 }}>
          <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
            {(['coins', 'xp'] as const).map(k => (
              <button key={k} onClick={() => setTab(k)} style={{
                flex: 1, padding: '7px', borderRadius: 9, cursor: 'pointer', fontSize: 13, fontWeight: 700,
                border: '1px solid ' + (tab === k ? 'var(--cyan)' : 'var(--border)'),
                background: tab === k ? 'rgba(0,200,240,0.15)' : 'var(--surface2)',
                color: tab === k ? 'var(--cyan)' : 'var(--text2)',
              }}>{k === 'coins' ? 'По монетам' : 'По XP'}</button>
            ))}
          </div>
          {!data ? <div style={{ color: 'var(--text2)', fontSize: 13 }}>Загрузка…</div> : (
            (tab === 'coins' ? data.top_coins : data.top_xp).map((t: any, i: number) => (
              <div key={t.tg_id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0', borderBottom: '1px solid var(--border)' }}>
                <span style={{ fontWeight: 800, color: i < 3 ? 'var(--gold)' : 'var(--text2)', minWidth: 22 }}>#{i + 1}</span>
                <span style={{ flex: 1, minWidth: 0, fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.name}</span>
                <span style={{ fontSize: 12, color: tab === 'coins' ? 'var(--gold)' : 'var(--cyan)', fontWeight: 700 }}>
                  {tab === 'coins' ? `${t.coins} ₳` : `${t.xp} XP`}
                </span>
              </div>
            ))
          )}
          {data && (tab === 'coins' ? data.top_coins : data.top_xp).length === 0 && (
            <div style={{ color: 'var(--text2)', fontSize: 13 }}>Нет данных за месяц.</div>
          )}
          {data && data.popular_purchases.length > 0 && (
            <div style={{ marginTop: 12, borderTop: '1px solid var(--border)', paddingTop: 8 }}>
              <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 6 }}><Icon name="cart" size={12} detail="lite" /> Что чаще всего покупают</div>
              {data.popular_purchases.slice(0, 8).map((p, i) => (
                <div key={p.type} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 0', fontSize: 13 }}>
                  <span style={{ color: 'var(--text2)', minWidth: 18 }}>{i + 1}.</span>
                  <span style={{ flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.type}</span>
                  <span style={{ color: 'var(--cyan)', fontWeight: 700 }}>×{p.count}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Отчёт по конкретному атлету (поиск → сводка → выгрузка CSV) ───────────────
function AthleteReports() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Awaited<ReturnType<typeof api.adminAthleteSearch>>>([]);
  const [report, setReport] = useState<Awaited<ReturnType<typeof api.adminAthlete>> | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  async function search() {
    setBusy(true); setMsg('');
    try { setResults(await api.adminAthleteSearch(q)); }
    catch (e: any) { setMsg(e.message || 'Ошибка'); }
    finally { setBusy(false); }
  }
  async function openReport(tgId: number) {
    setBusy(true); setMsg('');
    try { setReport(await api.adminAthlete(tgId)); }
    catch (e: any) { setMsg(e.message || 'Ошибка'); }
    finally { setBusy(false); }
  }
  async function exportCsv(tgId: number) {
    setBusy(true); setMsg('');
    try { await api.adminAthleteExport(tgId); setMsg('📊 CSV отправлен тебе в Telegram'); }
    catch (e: any) { setMsg(e.message || 'Ошибка'); }
    finally { setBusy(false); }
  }

  const Row = ({ label, value }: { label: string; value: any }) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', fontSize: 13, borderBottom: '1px solid var(--border)' }}>
      <span style={{ color: 'var(--text2)' }}>{label}</span><span style={{ fontWeight: 700 }}>{value}</span>
    </div>
  );

  return (
    <div style={{ padding: '0 14px', marginBottom: 12 }}>
      <button onClick={() => setOpen(o => !o)} style={{
        background: 'none', border: 'none', cursor: 'pointer', color: 'var(--cyan)', fontWeight: 800, fontSize: 15, padding: '6px 2px',
      }}><Icon name="user" size={15} detail="lite" /> Отчёт по атлету {open ? <><Icon name="chevron" size={15} detail="lite" style={{ transform: 'rotate(-90deg)' }} /></> : <><Icon name="chevron" size={15} detail="lite" style={{ transform: 'rotate(90deg)' }} /></>}</button>
      {open && (
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14, padding: 12 }}>
          <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Имя, @username или ID"
              onKeyDown={e => e.key === 'Enter' && search()}
              style={{ flex: 1, padding: '8px 10px', borderRadius: 9, border: '1px solid var(--border)', background: 'var(--surface2)', color: 'var(--text)', fontSize: 13 }} />
            <button className="btn btn-cyan btn-sm" disabled={busy} onClick={search}>Найти</button>
          </div>

          {!report && results.map(r => (
            <div key={r.tg_id} onClick={() => openReport(r.tg_id)} style={{
              display: 'flex', alignItems: 'center', gap: 8, padding: '8px 0', borderBottom: '1px solid var(--border)', cursor: 'pointer',
            }}>
              <span style={{ flex: 1, minWidth: 0, fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.name}</span>
              <span style={{ fontSize: 12, color: 'var(--cyan)' }}>{r.total_xp} XP</span>
              <span style={{ fontSize: 12, color: 'var(--gold)' }}>{r.coins} ₳</span>
              <span style={{ color: 'var(--text2)' }}><Icon name="chevron" size={16} detail="lite" /></span>
            </div>
          ))}

          {report && (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <button className="btn btn-ghost btn-sm" onClick={() => setReport(null)}><Icon name="chevron" size={16} detail="lite" style={{ transform: 'rotate(180deg)' }} /> Назад</button>
                <div style={{ fontWeight: 800, fontSize: 15, flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{report.name}</div>
              </div>
              <Row label="Ранг" value={report.rank || '—'} />
              <Row label="Всего XP / монеты" value={`${report.total_xp} XP · ${report.coins} ₳`} />
              <Row label="Заработано сегодня" value={`${report.today.xp_earned} XP · ${report.today.coins_earned} ₳`} />
              <Row label="Заработано за месяц" value={`${report.month.xp_earned} XP · +${report.month.coins_earned} −${report.month.coins_spent} ₳`} />
              <Row label="Заходов: всего / за месяц" value={`${report.active_days} / ${report.active_days_month} дн`} />
              <Row label="Рутина: дней / сундуков" value={`${report.routine.days_done} / ${report.routine.chest_claims}`} />
              <Row label="Ср. % сундука / серия" value={`${report.routine.avg_chest_pct}% / ${report.routine.current_streak} дн`} />
              <Row label="Замеры / дуэли / карты / покупки" value={`${report.usage.measures} / ${report.usage.duels} / ${report.usage.card_battles} / ${report.usage.purchases}`} />
              <Row label="Вес / сон / самочувствие" value={`${report.metrics.weight ?? '—'} / ${report.metrics.sleep ?? '—'} / ${report.metrics.feelings ?? '—'}`} />
              <Row label="Открытые функции" value={report.unlocks.length ? report.unlocks.join(', ') : '—'} />
              {report.purchases_by_type.length > 0 && (
                <div style={{ marginTop: 6 }}>
                  <div style={{ fontSize: 12, color: 'var(--text2)', fontWeight: 700, margin: '4px 0' }}>Что покупал:</div>
                  {report.purchases_by_type.map(p => (
                    <div key={p.type} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, padding: '2px 0' }}>
                      <span>{p.type}</span><span style={{ color: 'var(--text2)' }}>×{p.count} · {p.spent} ₳</span>
                    </div>
                  ))}
                </div>
              )}
              {/* Детальная статистика лайв-замеров */}
              <div style={{ marginTop: 8 }}>
                <div style={{ fontSize: 12, color: 'var(--text2)', fontWeight: 700, margin: '4px 0' }}>Замеры (последние):</div>
                {report.recent_measures && report.recent_measures.length > 0 ? (
                  report.recent_measures.map((m, i) => (
                    <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, padding: '3px 0', borderBottom: '1px solid var(--border)' }}>
                      <span>{m.exercise || '—'}{m.grade ? ` · ${m.grade}` : ''}</span>
                      <span style={{ color: 'var(--text2)' }}>
                        {m.duration_sec ? `${m.duration_sec}с` : `${m.reps} повт`}{m.quality ? ` · ${m.quality}%` : ''}
                        {m.date ? ` · ${new Date(m.date).toLocaleDateString('ru', { day: 'numeric', month: 'short' })}` : ''}
                      </span>
                    </div>
                  ))
                ) : (
                  <div style={{ fontSize: 12, color: 'var(--text2)' }}>Пока нет замеров</div>
                )}
              </div>
              <button className="btn btn-cyan" style={{ width: '100%', marginTop: 10 }} disabled={busy}
                onClick={() => exportCsv(report.tg_id)}><Icon name="chart" size={16} detail="lite" /> Скачать Excel (XLSX) — в Telegram</button>
            </div>
          )}
          {msg && <div style={{ fontSize: 12, color: msg.includes('📊') ? 'var(--green)' : 'var(--red)', marginTop: 8 }}>{msg}</div>}
        </div>
      )}
    </div>
  );
}

function XpRaceAdmin() {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ title: 'Командная битва ASA', description: '', recruit_hours: '24', days: '7', max_per_faction: '20', reward_xp: '200', reward_coins: '200', goal_target: '5000', round_hours: '24' });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [stats, setStats] = useState<any>(null);
  const sel = { padding: '9px 10px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--surface2)', color: 'var(--text)', fontSize: 13, width: '100%' };

  async function loadStats() {
    try { const r = await api.currentBattle(); setStats(r.battle); }
    catch { setStats(null); }
  }
  useEffect(() => { if (open) loadStats(); }, [open]);

  async function createClassic() {
    setBusy(true); setMsg('');
    try {
      const r = await api.createClassic({
        title: f.title || 'Командная битва ASA', description: f.description || '',
        recruit_hours: Number(f.recruit_hours) || 0, days: Number(f.days) || 7,
        max_per_faction: Number(f.max_per_faction) || 20, reward_xp: Number(f.reward_xp) || 0, reward_coins: Number(f.reward_coins) || 0,
      });
      setMsg(`✓ Обычная битва создана. Награда победителям: ${r.reward_xp} XP + ${r.reward_coins} ₳. Текущая незавершённая битва закрыта.`);
      loadStats();
    } catch (e: any) { setMsg(e.message); }
    finally { setBusy(false); }
  }

  async function startNow() {
    if (!window.confirm('Завершить набор и начать битву сейчас?')) return;
    setBusy(true); setMsg('');
    try { await api.battleStartNow(); setMsg('✓ Набор завершён — битва началась.'); loadStats(); }
    catch (e: any) { setMsg(e.message); } finally { setBusy(false); }
  }
  async function finishNow() {
    if (!window.confirm('Завершить битву сейчас и начислить награды победителям?')) return;
    setBusy(true); setMsg('');
    try {
      const r = await api.battleFinishNow();
      setMsg(r.rewarded > 0
        ? `✓ Битва завершена. Награду (${r.reward_xp} XP + ${r.reward_coins} ₳) получили ${r.rewarded} чел.`
        : '✓ Битва завершена. Награждать некого (нет набранного XP).');
      loadStats();
    } catch (e: any) { setMsg(e.message); } finally { setBusy(false); }
  }
  async function cancelBattle() {
    if (!window.confirm('Отменить битву? Победитель не определяется, награды НЕ начисляются.')) return;
    setBusy(true); setMsg('');
    try { await api.battleCancel(); setMsg('✓ Битва отменена (без наград).'); loadStats(); }
    catch (e: any) { setMsg(e.message); } finally { setBusy(false); }
  }

  async function createRace() {
    setBusy(true); setMsg('');
    try {
      await api.createXpRace({
        title: f.title || 'Командная гонка XP', recruit_hours: Number(f.recruit_hours) || 0, days: Number(f.days) || 7,
        max_per_faction: Number(f.max_per_faction) || 20, reward_xp: Number(f.reward_xp) || 0, reward_coins: Number(f.reward_coins) || 0,
      });
      setMsg('✓ Гонка XP создана. Текущая незавершённая битва закрыта.');
      loadStats();
    } catch (e: any) { setMsg(e.message); }
    finally { setBusy(false); }
  }
  async function createCoop() {
    setBusy(true); setMsg('');
    try {
      await api.createCoop({
        title: f.title && f.title !== 'Командная гонка XP' ? f.title : 'Командная цель',
        recruit_hours: Number(f.recruit_hours) || 0, days: Number(f.days) || 7,
        goal_target: Number(f.goal_target) || 5000, reward_xp: Number(f.reward_xp) || 0, reward_coins: Number(f.reward_coins) || 0,
      });
      setMsg('✓ Кооп-цель создана. Текущая незавершённая битва закрыта.');
      loadStats();
    } catch (e: any) { setMsg(e.message); }
    finally { setBusy(false); }
  }
  async function createPlayoff() {
    setBusy(true); setMsg('');
    try {
      await api.createPlayoff({
        title: f.title && f.title !== 'Командная гонка XP' ? f.title : 'Плей-офф команд',
        recruit_hours: Number(f.recruit_hours) || 0, round_hours: Number(f.round_hours) || 24,
        max_per_faction: Number(f.max_per_faction) || 20, reward_xp: Number(f.reward_xp) || 0, reward_coins: Number(f.reward_coins) || 0,
      });
      setMsg('✓ Плей-офф создан. Текущая незавершённая битва закрыта.');
      loadStats();
    } catch (e: any) { setMsg(e.message); }
    finally { setBusy(false); }
  }

  return (
    <div style={{ margin: '0 14px 12px', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14, padding: '12px 14px' }}>
      <button onClick={() => setOpen(o => !o)} style={{ background: 'none', border: 'none', color: 'var(--cyan)', fontWeight: 800, fontSize: 14, cursor: 'pointer', padding: 0 }}>
        <Icon name="swords" size={14} detail="lite" /> Командные битвы: статистика {open ? <><Icon name="chevron" size={14} detail="lite" style={{ transform: 'rotate(-90deg)' }} /></> : <><Icon name="chevron" size={14} detail="lite" style={{ transform: 'rotate(90deg)' }} /></>}
      </button>
      {open && (
        <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {msg && <div style={{ fontSize: 12, color: msg.startsWith('✓') ? 'var(--green)' : 'var(--red)' }}>{msg}</div>}
          <div style={{ fontSize: 12, color: 'var(--text2)', lineHeight: 1.45 }}>
            Битвы теперь идут сами: новая стартует в понедельник 00:00 МСК, закрывается в воскресенье 21:00 МСК, награды начисляются автоматически один раз. Создавать вручную не нужно. Ниже можно досрочно завершить или отменить текущую.
          </div>

          {/* Текущая статистика битвы */}
          <div style={{ borderTop: '1px solid var(--border)', marginTop: 6, paddingTop: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <div style={{ fontSize: 13, fontWeight: 800 }}><Icon name="chart" size={13} detail="lite" /> Текущая битва</div>
              <button className="btn btn-ghost btn-sm" style={{ borderRadius: 10 }} onClick={loadStats}><Icon name="habits" size={16} detail="lite" /> Обновить</button>
            </div>
            {!stats ? (
              <div style={{ fontSize: 12, color: 'var(--text2)' }}>Активной битвы нет.</div>
            ) : (
              <div style={{ fontSize: 12 }}>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{stats.title}</div>
                <div style={{ color: 'var(--text2)', margin: '2px 0 8px' }}>
                  Статус: {stats.status === 'recruiting' ? 'набор' : stats.status === 'active' ? 'идёт' : 'завершена'}
                  {' · '}участников: {stats.participants_count ?? 0}
                  {' · '}награда: {stats.reward_xp ?? 0} XP + {stats.reward_coins ?? 0} ₳
                </div>
                {(stats.factions || []).slice().sort((a: any, b: any) => (b.score || 0) - (a.score || 0)).map((fc: any, i: number) => (
                  <div key={fc.key} style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0', borderBottom: '1px solid var(--border)' }}>
                    <span>{i + 1}. {fc.emoji} {fc.label} <span style={{ color: 'var(--text2)' }}>({fc.count})</span></span>
                    <span style={{ fontWeight: 700, color: 'var(--gold)' }}>{Math.round(fc.score || 0)} XP</span>
                  </div>
                ))}
                {stats.winner_faction && (
                  <div style={{ marginTop: 8, color: 'var(--green)', fontWeight: 700 }}>
                    <Icon name="trophy" size={12} detail="lite" /> Победитель: {(stats.factions || []).find((x: any) => x.key === stats.winner_faction)?.label || stats.winner_faction}
                    {stats.mvp_name ? ` · MVP: ${stats.mvp_name}` : ''}
                  </div>
                )}

                {/* Кнопки управления битвой */}
                {(stats.status === 'recruiting' || stats.status === 'active') && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
                    {stats.status === 'recruiting' && (
                      <button className="btn btn-cyan btn-sm" style={{ flex: 1, minWidth: 130 }} disabled={busy} onClick={startNow}>
                        <Icon name="play" size={12} detail="lite" /> Завершить набор
                      </button>
                    )}
                    <button className="btn btn-sm" style={{ flex: 1, minWidth: 130, background: 'var(--green)', color: '#04140b', fontWeight: 800 }} disabled={busy} onClick={finishNow}>
                      <Icon name="flag" size={12} detail="lite" /> Завершить + награды
                    </button>
                    <button className="btn btn-ghost btn-sm" style={{ flex: 1, minWidth: 130, color: 'var(--red)' }} disabled={busy} onClick={cancelBattle}>
                      <Icon name="close" size={12} detail="lite" /> Отменить битву
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function PremiumDiscountsAdmin() {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Awaited<ReturnType<typeof api.premiumAdminList>>>([]);
  const [codes, setCodes] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState<number | null>(null);
  const [msg, setMsg] = useState('');
  const load = () => { api.premiumAdminList().then(setRows).catch(() => {}); };
  useEffect(() => { if (open) load(); }, [open]);

  const pending = rows.filter(r => r.status === 'pending');

  async function issue(id: number) {
    const code = (codes[id] || '').trim();
    if (!code) { setMsg('Введи промокод'); return; }
    setBusy(id); setMsg('');
    try { await api.premiumAdminIssue(id, code); setMsg('✓ Промокод выдан и отправлен атлету.'); load(); }
    catch (e: any) { setMsg(e.message); } finally { setBusy(null); }
  }
  async function reject(id: number) {
    if (!window.confirm('Отклонить заявку? Монеты вернутся атлету.')) return;
    setBusy(id); setMsg('');
    try { const r = await api.premiumAdminReject(id); setMsg(`✓ Отклонено, возвращено ${r.refunded} ₳.`); load(); }
    catch (e: any) { setMsg(e.message); } finally { setBusy(null); }
  }

  return (
    <div style={{ margin: '0 14px 12px', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14, padding: '12px 14px' }}>
      <button onClick={() => setOpen(o => !o)} style={{ background: 'none', border: 'none', color: 'var(--cyan)', fontWeight: 800, fontSize: 14, cursor: 'pointer', padding: 0 }}>
        <Icon name="gem" size={14} detail="lite" /> Заявки на скидку абонемента {pending.length > 0 ? `(${pending.length})` : ''} {open ? <><Icon name="chevron" size={14} detail="lite" style={{ transform: 'rotate(-90deg)' }} /></> : <><Icon name="chevron" size={14} detail="lite" style={{ transform: 'rotate(90deg)' }} /></>}
      </button>
      {open && (
        <div style={{ marginTop: 10 }}>
          {pending.length === 0 && <div style={{ fontSize: 12, color: 'var(--text2)' }}>Новых заявок нет.</div>}
          {pending.map(r => (
            <div key={r.id} style={{ borderBottom: '1px solid var(--border)', padding: '8px 0' }}>
              <div style={{ fontSize: 13, fontWeight: 700 }}>{r.username} · скидка −{r.discount_rub} ₽</div>
              <div style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 6 }}>
                списано {r.coins_spent} ₳
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <input placeholder="Промокод" value={codes[r.id] || ''}
                  onChange={e => setCodes({ ...codes, [r.id]: e.target.value })}
                  style={{ flex: 1, padding: '8px 10px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--surface2)', color: 'var(--text)', fontSize: 13 }} />
                <button className="btn btn-cyan btn-sm" disabled={busy === r.id} onClick={() => issue(r.id)}>Выдать</button>
                <button className="btn btn-ghost btn-sm" style={{ color: 'var(--red)' }} disabled={busy === r.id} onClick={() => reject(r.id)}><Icon name="close" size={16} detail="lite" /></button>
              </div>
            </div>
          ))}
          {msg && <div style={{ fontSize: 12, marginTop: 8, color: msg.startsWith('✓') ? 'var(--green)' : 'var(--red)' }}>{msg}</div>}
        </div>
      )}
    </div>
  );
}

export default function AdminPanel() {
  const navigate = useNavigate();
  const [proofs, setProofs] = useState<Proof[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
  const [processing, setProcessing] = useState<number | null>(null);
  const [successMsg, setSuccessMsg] = useState('');
  const [pendingCount, setPendingCount] = useState(0);
  // Владелец видит дашборд/карты/призы; тренер — только очередь заявок.
  const [isOwner, setIsOwner] = useState(false);

  async function load(status: string) {
    setLoading(true); setError('');
    try {
      const data = await api.adminProofs(status);
      setProofs(data);
    } catch (e: any) {
      setError(e.message || 'Ошибка загрузки');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(filter);
    api.adminStats().then(s => setPendingCount(s.pending_proofs || 0)).catch(() => {});
  }, [filter]);

  useEffect(() => {
    api.me().then(u => setIsOwner(!!u.is_owner)).catch(() => {});
  }, []);

  async function approve(proof: Proof) {
    setProcessing(proof.id);
    try {
      await api.approveProof(proof.id);
      setProofs(prev => prev.filter(p => p.id !== proof.id));
      setPendingCount(c => Math.max(0, c - 1));
      setSuccessMsg(`✅ Одобрено: ${proof.student_name} +${proof.xp_reward} XP`);
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setProcessing(null);
    }
  }

  async function reject(proof: Proof) {
    setProcessing(proof.id);
    try {
      await api.rejectProof(proof.id);
      setProofs(prev => prev.filter(p => p.id !== proof.id));
      setPendingCount(c => Math.max(0, c - 1));
      setSuccessMsg(`❌ Отклонено: ${proof.student_name}`);
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setProcessing(null);
    }
  }

  const STATUS_TABS: { key: typeof filter; label: string }[] = [
    { key: 'pending',  label: `На проверке${pendingCount ? ` (${pendingCount})` : ''}` },
    { key: 'approved', label: 'Одобрено' },
    { key: 'rejected', label: 'Отклонено' },
    { key: 'all',      label: 'Все' },
  ];

  return (
    <div className="fade-in">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '16px 14px 8px' }}>
        <button className="btn btn-ghost btn-sm" onClick={() => navigate('/profile')} style={{ borderRadius: 10 }}><Icon name="chevron" size={16} detail="lite" style={{ transform: 'rotate(180deg)' }} /></button>
        <div style={{ fontWeight: 800, fontSize: 20 }}><Icon name="shield" size={20} detail="lite" /> Проверка заявок</div>
        {pendingCount > 0 && (
          <span style={{
            marginLeft: 'auto', background: 'rgba(255,59,59,0.2)', borderRadius: 20,
            padding: '3px 10px', fontSize: 13, fontWeight: 800, color: '#ff6b6b',
          }}>{pendingCount}</span>
        )}
      </div>

      {/* Владельческие блоки — только для владельца. Тренер видит лишь очередь заявок. */}
      {isOwner && (
        <>
          {/* Дашборд владельца */}
          <OwnerDashboard />

          {/* Реферальный конкурс */}
          <ReferralContestAdmin />

          {/* Топ месяца */}
          <MonthTop />

          {/* Отчёт по атлету */}
          <AthleteReports />

          {/* Командная гонка XP */}
          <XpRaceAdmin />

          {/* Заявки на скидку абонемента */}
          <PremiumDiscountsAdmin />

          {/* Управление картами игроков */}
          <CardsAdmin />

          {/* Особые призы рутины */}
          <SpecialPrizesAdmin />

          {/* Игра «Крот» */}
          <MoleAdmin />

          {/* XP-аудит: поиск фарма по источникам начислений */}
          <XpAuditAdmin />
        </>
      )}

      {/* Подтверждение замеров % жира — доступно и тренерам (достижение «Стронгмен») */}
      <BodyfatVerifyAdmin />

      {/* Filter tabs */}
      <div style={{ display: 'flex', gap: 6, padding: '0 14px', marginBottom: 10, overflowX: 'auto' }}>
        {STATUS_TABS.map(t => (
          <button key={t.key} onClick={() => setFilter(t.key)} style={{
            padding: '8px 14px', border: 'none', borderRadius: 20, cursor: 'pointer',
            fontWeight: 700, fontSize: 12, whiteSpace: 'nowrap', flexShrink: 0,
            background: filter === t.key ? 'var(--cyan)' : 'var(--surface2)',
            color: filter === t.key ? '#000' : 'var(--text2)',
          }}>{t.label}</button>
        ))}
      </div>

      {successMsg && (
        <div className="success-box" style={{ margin: '0 14px 8px' }}>{successMsg}</div>
      )}
      {error && (
        <div className="error-box" style={{ margin: '0 14px 8px' }} onClick={() => setError('')}>{error}</div>
      )}

      {loading && (
        <div className="loading"><div className="spinner" /><span>Загружаем...</span></div>
      )}

      {!loading && proofs.length === 0 && (
        <div className="empty-state">
          <div className="empty-state-icon"><Icon name="check" size={16} detail="lite" /></div>
          <div className="empty-state-title">Нет заявок</div>
          <div className="empty-state-sub">
            {filter === 'pending' ? 'Все заявки проверены!' : 'По этому фильтру ничего нет'}
          </div>
        </div>
      )}

      <div style={{ padding: '0 14px' }}>
        {proofs.map(proof => (
          <div key={proof.id} style={{
            background: 'var(--surface)',
            border: `1px solid ${proof.status === 'approved' ? 'rgba(0,200,100,0.3)' : proof.status === 'rejected' ? 'rgba(255,80,80,0.3)' : 'var(--border)'}`,
            borderRadius: 16, padding: '14px', marginBottom: 10,
          }}>
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <div style={{
                width: 40, height: 40, borderRadius: '50%', flexShrink: 0,
                background: TYPE_COLOR[proof.proof_type] || 'var(--surface2)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 18,
              }}>
                {proof.proof_type === 'social' ? <><Icon name="chat" size={18} detail="lite" /></> : proof.proof_type === 'receipt' ? <><Icon name="notes" size={18} detail="lite" /></> : <><Icon name="strength" size={18} detail="lite" /></>}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {proof.student_name}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 1, display: 'flex', gap: 6 }}>
                  <span>{TYPE_LABEL[proof.proof_type] || proof.proof_type}</span>
                  {proof.platform && <span>· {proof.platform}</span>}
                </div>
              </div>
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <div style={{ fontSize: 11, color: 'var(--text2)' }}>{timeAgo(proof.created_at)}</div>
                <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--gold)', marginTop: 2 }}>
                  +{proof.xp_reward} XP
                </div>
              </div>
            </div>

            {/* Screenshot if present */}
            {proof.has_photo && <ProofPhoto proofId={proof.id} />}

            {/* URL if present */}
            {proof.post_url && (
              <div style={{
                background: 'var(--surface2)', borderRadius: 10, padding: '8px 12px',
                marginBottom: 10, fontSize: 12, color: 'var(--cyan)',
                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              }}>
                <Icon name="ticket" size={12} detail="lite" /> {proof.post_url}
              </div>
            )}

            {/* Status badge or action buttons */}
            {proof.status !== 'pending' ? (
              <div style={{ textAlign: 'center' }}>
                <span style={{
                  padding: '4px 14px', borderRadius: 20, fontSize: 12, fontWeight: 700,
                  background: proof.status === 'approved' ? 'rgba(0,200,100,0.15)' : 'rgba(255,80,80,0.15)',
                  color: proof.status === 'approved' ? '#4caf50' : '#ff6b6b',
                }}>
                  {proof.status === 'approved' ? <><Icon name="check" size={12} detail="lite" />{" Одобрено"}</> : <><Icon name="close" size={12} detail="lite" />{" Отклонено"}</>}
                </span>
              </div>
            ) : (
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  className="btn btn-ghost"
                  style={{ flex: 1, borderRadius: 10, color: '#ff6b6b', borderColor: 'rgba(255,80,80,0.3)' }}
                  disabled={processing === proof.id}
                  onClick={() => reject(proof)}
                >
                  {processing === proof.id ? '...' : <><Icon name="close" size={16} detail="lite" />{" Отклонить"}</>}
                </button>
                <button
                  className="btn btn-cyan"
                  style={{ flex: 1.5, borderRadius: 10 }}
                  disabled={processing === proof.id}
                  onClick={() => approve(proof)}
                >
                  {processing === proof.id ? '...' : <><Icon name="check" size={16} detail="lite" />{" Одобрить +"}{String(proof.xp_reward)}{" XP"}</>}
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      <div style={{ height: 20 }} />
    </div>
  );
}
