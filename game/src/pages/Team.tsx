import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, ChevronDown, Hammer, Handshake, Info, KeyRound, Lock, LogOut, Megaphone, MessageCircle, Plus, Settings, Swords, Target, Trash2, Users, Wallet } from 'lucide-react';
import { api } from '../api/client';
import Icon, { ClubEmblem } from '../components/Icon';
import Sticker, { STICKER_TITLES } from '../components/Sticker';
import { shopCollection, type StickerInfo } from '../api/shopCollection';
import TeamDiplomacy from '../components/TeamDiplomacy';
import TeamBattlePanel from '../components/team/TeamBattlePanel';
import BaseBuilders from '../components/team/BaseBuilders';
import { team7, TEAM_COLORS, TEAM_EMBLEMS } from '../api/team7';
import '../asa-hut-theme.css';
import '../hut-team.css';
import '../hm7-team.css';

// ── Types ─────────────────────────────────────────────────────────────────────

interface ClubInfo {
  id: number; name: string; logo_photo_id: string | null;
  member_count: number; total_xp: number; team_ovr: number; treasury: number;
  status?: string; min_xp?: number; description?: string | null;
  level?: number; rank?: number; emblem?: string | null; color?: string | null;
}

interface Member {
  tg_id: number; profile_name: string;
  role: string; role_label: string; role_emoji: string;
  total_xp: number; ovr: number; is_owner: boolean;
  contract_type?: string; monthly_coins?: number; contract_until?: string | null;
  salary_delayed?: boolean; club_title?: string | null; club_title_label?: string | null;
  loyalty?: number;
}

interface ClubAchievementItem {
  key: string; name: string; emoji: string; desc: string; earned: boolean;
}

interface ClubLevel {
  level: number; avg_xp: number; npc_count: number;
  effective_xp: number; next_level_xp: number; slots: number;
}

interface MyClubData {
  club: {
    id: number; name: string; logo_photo_id: string | null; treasury: number;
    owner_id: number; owner_name: string; created_at: string; team_ovr: number;
    description: string | null; status: string; min_xp: number;
    level: ClubLevel;
    reputation?: number;
    color?: string | null; tag?: string | null; emblem?: string | null;
    achievements?: ClubAchievementItem[];
  };
  member: { role: string; role_label: string; role_emoji: string; joined_at: string };
  members: Member[];
  is_owner: boolean;
  is_captain_or_above: boolean;
  roles: { key: string; label: string; emoji: string }[];
}

interface ClubLogItem {
  id: number; action: string; action_label: string; actor_name: string;
  amount: number; comment: string | null; created_at: string;
}

const CLUB_STATUS_LABELS: Record<string, string> = {
  open: '🟢 Открытый набор',
  invite_only: '🟡 По приглашениям',
  closed: '🔴 Набор закрыт',
};

function FoldButton({ open, onClick, icon, label, count, tone }: {
  open: boolean; onClick: () => void; icon: string; label: string; count?: string | number; tone?: 'gold';
}) {
  return (
    <button type="button" className={`ht-fold${tone ? ` ${tone}` : ''}`} aria-expanded={open} onClick={onClick}>
      <Icon name={icon} size={20} /><span>{label}</span>
      {count !== undefined && <em className="ah-num">{count}</em>}
      <ChevronDown size={18} aria-hidden="true" />
    </button>
  );
}

// ── OVR Badge ─────────────────────────────────────────────────────────────────

// OVR categories: 90+ Династия · 80+ Чемпионы · 70+ На опыте · <70 Новички
function ovrCategory(ovr: number): { label: string; color: string } {
  if (ovr >= 90) return { label: 'Династия', color: '#f4c542' };
  if (ovr >= 80) return { label: 'Чемпионы', color: '#a855f7' };
  if (ovr >= 70) return { label: 'На опыте', color: 'var(--cyan)' };
  return { label: 'Новички', color: 'var(--text2)' };
}

function OVRBadge({ ovr, size = 'sm' }: { ovr: number; size?: 'sm' | 'md' | 'lg' }) {
  const color = ovrCategory(ovr).color;
  const px = size === 'lg' ? 22 : size === 'md' ? 16 : 13;
  return (
    <span style={{
      fontWeight: 900, fontSize: px, color,
      fontFamily: 'monospace', letterSpacing: -0.5,
      background: `${color}15`, borderRadius: 6, padding: '1px 5px',
      border: `1px solid ${color}40`,
    }}>
      {ovr}
    </span>
  );
}

// ── Apply Modal ───────────────────────────────────────────────────────────────

const PLAYER_ROLES = [
  { key: 'forward',    label: 'Нападающий', emoji: '⚡' },
  { key: 'defender',   label: 'Защитник',   emoji: '🛡' },
  { key: 'goalkeeper', label: 'Вратарь',    emoji: '🧤' },
  { key: 'coach',      label: 'Тренер',     emoji: '📋' },
];

// Кастомные иконки ролей (вместо хоккейных эмодзи)
const ROLE_ICON: Record<string, string> = {
  forward: 'bolt', defender: 'shield', goalkeeper: 'glove', coach: 'whistle',
};
function RoleIcon({ role, size = 15 }: { role: string; size?: number }) {
  return <Icon name={ROLE_ICON[role] || 'jersey'} size={size} style={{ verticalAlign: 'middle' }} />;
}

// Иконки клубных специалистов (включая хоккейного тренера вместо 🏒)
const SPEC_ICON: Record<string, string> = {
  spec_nutrition: 'nutrition', spec_psych: 'brain', spec_rehab: 'rehab',
  spec_ofp: 'strength', spec_ice: 'hockey',
};
function SpecIcon({ specKey, size = 22 }: { specKey: string; size?: number }) {
  return <Icon name={SPEC_ICON[specKey] || 'whistle'} size={size} style={{ verticalAlign: 'middle' }} />;
}

function ApplyModal({ club, onClose, onApplied }: {
  club: ClubInfo; onClose: () => void; onApplied: (msg: string) => void;
}) {
  const [role, setRole] = useState('forward');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function apply() {
    setLoading(true); setError('');
    try {
      const res = await api.applyToClub(club.id, role);
      onApplied(res.message); onClose();
    } catch (e: any) { setError(e.message); }
    finally { setLoading(false); }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-sheet fade-in" onClick={e => e.stopPropagation()}>
        <div style={{ fontWeight: 800, fontSize: 18, marginBottom: 4, textAlign: 'center' }}>Заявка в команду</div>
        <div style={{ fontSize: 14, color: 'var(--text2)', marginBottom: 16, textAlign: 'center' }}>{club.name}</div>
        {error && <div className="error-box" style={{ marginBottom: 10 }}>{error}</div>}
        <div style={{ marginBottom: 8 }}>
          {PLAYER_ROLES.map(r => (
            <button key={r.key} onClick={() => setRole(r.key)}
              style={{
                display: 'flex', alignItems: 'center', gap: 10, width: '100%',
                padding: '10px 14px', marginBottom: 6, border: 'none', borderRadius: 10, cursor: 'pointer',
                background: role === r.key ? 'rgba(26,86,214,0.15)' : 'var(--surface)',
                borderLeft: `3px solid ${role === r.key ? 'var(--cyan)' : 'transparent'}`,
                color: 'var(--text)',
              }}>
              <RoleIcon role={r.key} size={20} />
              <span style={{ fontWeight: 700 }}>{r.label}</span>
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-ghost" style={{ flex: 1 }} onClick={onClose}>Отмена</button>
          <button className="btn btn-cyan" style={{ flex: 1 }} disabled={loading} onClick={apply}>
            {loading ? '...' : 'Подать заявку'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Club Edit Modal (owner) ───────────────────────────────────────────────────

function ClubEditModal({ club, onClose, onSaved }: {
  club: MyClubData['club']; onClose: () => void; onSaved: () => void;
}) {
  const [name, setName] = useState(club.name);
  const [description, setDescription] = useState(club.description || '');
  const [status, setStatus] = useState(club.status || 'open');
  const [minXp, setMinXp] = useState(String(club.min_xp || 0));
  const [logoPreview, setLogoPreview] = useState<string | null>(club.logo_photo_id || null);
  const [logoData, setLogoData] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  function handleLogoFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2_000_000) { setError('Картинка слишком большая (макс. 2 МБ)'); return; }
    const reader = new FileReader();
    reader.onload = ev => {
      const dataUrl = ev.target?.result as string;
      setLogoData(dataUrl); setLogoPreview(dataUrl); setError('');
    };
    reader.readAsDataURL(file);
  }

  async function save() {
    setLoading(true); setError('');
    try {
      await api.updateClub({
        name: name.trim() || undefined,
        description,
        status,
        min_xp: Number(minXp) || 0,
        logo_photo_id: logoData || undefined,
      });
      onSaved(); onClose();
    } catch (e: any) { setError(e.message); }
    finally { setLoading(false); }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-sheet fade-in" onClick={e => e.stopPropagation()}
        style={{ textAlign: 'left', maxHeight: '85vh', overflowY: 'auto' }}>
        <div style={{ fontWeight: 800, fontSize: 18, marginBottom: 14, textAlign: 'center', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}><Icon name="gear" size={20} /> Управление клубом</div>
        {error && <div className="error-box" style={{ marginBottom: 10 }}>{error}</div>}

        <div className="measure-group">
          <label className="measure-label">Аватарка клуба</label>
          <label style={{
            display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px',
            background: 'var(--surface2)', border: '1px dashed var(--border)',
            borderRadius: 12, cursor: 'pointer',
          }}>
            <div style={{
              width: 48, height: 48, borderRadius: 14, flexShrink: 0,
              background: logoPreview && logoPreview.startsWith('data:') ? `url(${logoPreview}) center/cover` : 'var(--surface)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              border: '1px solid var(--border)',
            }}>
              {!(logoPreview && logoPreview.startsWith('data:')) && <ClubEmblem value={club.emblem} size={32} />}
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 600, fontSize: 13 }}>{logoPreview ? 'Изменить аватарку' : 'Загрузить аватарку'}</div>
              <div style={{ fontSize: 11, color: 'var(--text2)', marginTop: 2 }}>Картинка вместо эмблемы · до 2 МБ</div>
            </div>
            <input type="file" accept="image/*" onChange={handleLogoFile} style={{ display: 'none' }} />
          </label>
        </div>

        <div className="measure-group">
          <label className="measure-label">Название</label>
          <input className="input-field" maxLength={40} value={name} onChange={e => setName(e.target.value)} />
        </div>

        <div className="measure-group">
          <label className="measure-label">Описание</label>
          <textarea className="input-field" rows={3} maxLength={300}
            placeholder="Клуб для активных игроков ASA..."
            value={description} onChange={e => setDescription(e.target.value)}
            style={{ resize: 'none', fontFamily: 'inherit' }} />
        </div>

        <div className="measure-group">
          <label className="measure-label">Статус набора</label>
          {Object.entries(CLUB_STATUS_LABELS).map(([key, label]) => (
            <button key={key} onClick={() => setStatus(key)}
              style={{
                display: 'block', width: '100%', textAlign: 'left',
                padding: '10px 14px', marginBottom: 6, border: 'none',
                borderLeft: `3px solid ${status === key ? 'var(--cyan)' : 'transparent'}`,
                borderRadius: 10, cursor: 'pointer', fontWeight: 600, fontSize: 13,
                background: status === key ? 'rgba(26,86,214,0.13)' : 'var(--surface)',
                color: status === key ? 'var(--cyan)' : 'var(--text)',
              }}>{label}</button>
          ))}
        </div>

        <div className="measure-group">
          <label className="measure-label">Минимальный XP для заявки (0 = без ограничений)</label>
          <input className="input-field" type="number" min={0} value={minXp} onChange={e => setMinXp(e.target.value)} />
        </div>

        <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          <button className="btn btn-ghost" style={{ flex: 1 }} onClick={onClose}>Отмена</button>
          <button className="btn btn-cyan" style={{ flex: 1 }} disabled={loading} onClick={save}>
            {loading ? '...' : 'Сохранить'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Treasury Deposit Modal ────────────────────────────────────────────────────

function DepositModal({ clubName, onClose, onDone }: {
  clubName: string; onClose: () => void; onDone: (msg: string) => void;
}) {
  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function deposit() {
    setLoading(true); setError('');
    try {
      const res = await api.clubDeposit(Number(amount));
      onDone(`💰 Казна пополнена на ${Math.round(Number(amount))} ₳! Баланс казны: ${Math.round(res.treasury)} ₳`);
      onClose();
    } catch (e: any) { setError(e.message); }
    finally { setLoading(false); }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-sheet fade-in" onClick={e => e.stopPropagation()}>
        <div style={{ fontWeight: 800, fontSize: 18, marginBottom: 4, textAlign: 'center', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}><Icon name="coin" size={20} /> Пополнить казну</div>
        <div style={{ fontSize: 13, color: 'var(--text2)', textAlign: 'center', marginBottom: 14, lineHeight: 1.5 }}>
          Личные монеты перейдут в казну «{clubName}».<br />
          <b style={{ color: 'var(--gold)' }}>Вернуть их на личный баланс нельзя.</b>
        </div>
        {error && <div className="error-box" style={{ marginBottom: 10 }}>{error}</div>}
        <input className="input-field" type="number" placeholder="Сумма ₳ (мин. 10)" autoFocus
          value={amount} onChange={e => setAmount(e.target.value)} style={{ marginBottom: 8 }} />
        <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
          {[100, 500, 1000].map(v => (
            <button key={v} className="btn btn-ghost btn-sm" style={{ flex: 1, borderRadius: 10 }}
              onClick={() => setAmount(String(v))}>{v} ₳</button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-ghost" style={{ flex: 1 }} onClick={onClose}>Отмена</button>
          <button className="btn btn-cyan" style={{ flex: 1 }}
            disabled={loading || !amount || Number(amount) < 10} onClick={deposit}>
            {loading ? '...' : 'Пополнить'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Member Actions Modal (owner) ──────────────────────────────────────────────

function MemberModal({ member, onClose, onDone }: {
  member: Member; onClose: () => void; onDone: (msg: string) => void;
}) {
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [confirmAction, setConfirmAction] = useState<'kick' | 'transfer' | null>(null);
  const [showContract, setShowContract] = useState(false);
  const [contractPaid, setContractPaid] = useState(true);
  const [salary, setSalary] = useState('');
  const [months, setMonths] = useState(3);

  async function run(key: string, fn: () => Promise<any>, msg: string) {
    setLoading(key); setError('');
    try { await fn(); onDone(msg); onClose(); }
    catch (e: any) { setError(e.message); setConfirmAction(null); }
    finally { setLoading(null); }
  }

  async function sendContract() {
    setLoading('contract'); setError('');
    try {
      await api.clubContract(
        member.tg_id,
        contractPaid ? 'paid' : 'free',
        contractPaid ? Number(salary) : 0,
        months,
      );
      onDone(`📜 Предложение контракта отправлено: ${member.profile_name}`);
      onClose();
    } catch (e: any) { setError(e.message); }
    finally { setLoading(null); }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-sheet fade-in" onClick={e => e.stopPropagation()} style={{ textAlign: 'left' }}>
        <div style={{ fontWeight: 800, fontSize: 17, marginBottom: 2, textAlign: 'center' }}>{member.profile_name}</div>
        <div style={{ fontSize: 12, color: 'var(--text2)', textAlign: 'center', marginBottom: 6 }}>
          <RoleIcon role={member.role} /> {member.role_label} · {Math.round(member.total_xp)} XP
          {member.club_title_label && <> · {member.club_title_label}</>}
        </div>
        <div style={{ fontSize: 12, textAlign: 'center', marginBottom: 14, color: member.salary_delayed ? '#ff6b6b' : 'var(--text2)' }}>
          {member.contract_type === 'paid' ? <>📜 Контракт: {Math.round(member.monthly_coins || 0)} ₳/мес
                {member.contract_until && ` до ${new Date(member.contract_until).toLocaleDateString('ru', { day: 'numeric', month: 'short', year: 'numeric' })}`}
                {member.salary_delayed && ' · ⚠️ задержка выплаты'}</> : <><Icon name="notes" size={12} detail="lite" />{" Контракт: бесплатный"}</>}
        </div>
        {error && <div className="error-box" style={{ marginBottom: 10 }}>{error}</div>}

        {showContract ? (
          /* ── Предложение контракта ── */
          <div>
            <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 10, textAlign: 'center', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7 }}><Icon name="clipboard" size={17} /> Предложить контракт</div>
            <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
              {[{ v: true, l: '💰 Платный' }, { v: false, l: '🆓 Бесплатный' }].map(o => (
                <button key={String(o.v)} onClick={() => setContractPaid(o.v)}
                  style={{
                    flex: 1, padding: '9px 0', borderRadius: 10, border: 'none', cursor: 'pointer',
                    fontWeight: 700, fontSize: 13,
                    background: contractPaid === o.v ? 'var(--cyan)' : 'var(--surface)',
                    color: contractPaid === o.v ? '#000' : 'var(--text)',
                  }}>{o.l}</button>
              ))}
            </div>
            {contractPaid && (
              <input className="input-field" type="number" placeholder="Зарплата ₳/мес (из казны)"
                value={salary} onChange={e => setSalary(e.target.value)} style={{ marginBottom: 10 }} />
            )}
            <div style={{ fontSize: 12, color: 'var(--text2)', fontWeight: 700, marginBottom: 6 }}>Срок (месяцев):</div>
            <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
              {[1, 3, 6, 12].map(m => (
                <button key={m} onClick={() => setMonths(m)}
                  style={{
                    flex: 1, padding: '9px 0', borderRadius: 10, border: 'none', cursor: 'pointer',
                    fontWeight: 800, fontSize: 14,
                    background: months === m ? 'var(--cyan)' : 'var(--surface)',
                    color: months === m ? '#000' : 'var(--text)',
                  }}>{m}</button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn-ghost" style={{ flex: 1 }} onClick={() => setShowContract(false)}>Назад</button>
              <button className="btn btn-cyan" style={{ flex: 1 }}
                disabled={!!loading || (contractPaid && (!salary || Number(salary) < 10))}
                onClick={sendContract}>
                {loading === 'contract' ? '...' : 'Отправить'}
              </button>
            </div>
          </div>
        ) : confirmAction ? (
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 12, lineHeight: 1.5 }}>
              {confirmAction === 'kick'
                ? `Исключить ${member.profile_name} из клуба?`
                : `Передать права владельца ${member.profile_name}? Ты останешься в клубе игроком.`}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn-ghost" style={{ flex: 1 }} onClick={() => setConfirmAction(null)}>Отмена</button>
              <button className="btn" style={{ flex: 1, background: confirmAction === 'kick' ? 'var(--red)' : 'var(--gold)', color: '#000', fontWeight: 800 }}
                disabled={!!loading}
                onClick={() => confirmAction === 'kick'
                  ? run('kick', () => api.clubKick(member.tg_id), `❌ ${member.profile_name} исключён из клуба`)
                  : run('transfer', () => api.clubTransfer(member.tg_id), `👑 Права владельца переданы: ${member.profile_name}`)}>
                {loading ? '...' : 'Подтвердить'}
              </button>
            </div>
          </div>
        ) : (
          <>
            <div style={{ fontSize: 12, color: 'var(--text2)', fontWeight: 700, marginBottom: 6 }}>Сменить позицию:</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
              {PLAYER_ROLES.map(r => (
                <button key={r.key}
                  disabled={!!loading || r.key === member.role}
                  onClick={() => run('role', () => api.clubMemberRole(member.tg_id, r.key), `🔄 ${member.profile_name} теперь ${r.label}`)}
                  style={{
                    padding: '8px 12px', borderRadius: 10, border: 'none', cursor: 'pointer',
                    fontSize: 12, fontWeight: 600,
                    background: r.key === member.role ? 'var(--cyan)' : 'var(--surface)',
                    color: r.key === member.role ? '#000' : 'var(--text)',
                    opacity: loading ? 0.6 : 1,
                  }}><RoleIcon role={r.key} /> {r.label}</button>
              ))}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text2)', fontWeight: 700, marginBottom: 6 }}>Звание:</div>
            <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
              <button className="btn btn-ghost btn-sm" style={{ flex: 1.2, borderRadius: 10, color: member.club_title === 'captain' ? 'var(--gold)' : 'var(--text)' }}
                disabled={!!loading || member.club_title === 'captain'}
                onClick={() => run('title', () => api.clubTitle(member.tg_id, 'captain'), `🎖 ${member.profile_name} — капитан!`)}>
                <Icon name="medal" size={16} detail="lite" /> Капитан
              </button>
              <button className="btn btn-ghost btn-sm" style={{ flex: 1.2, borderRadius: 10, color: member.club_title === 'assistant' ? 'var(--cyan)' : 'var(--text)' }}
                disabled={!!loading || member.club_title === 'assistant'}
                onClick={() => run('title', () => api.clubTitle(member.tg_id, 'assistant'), `🅰️ ${member.profile_name} — ассистент`)}>
                <Icon name="award" size={16} detail="lite" /> Ассистент
              </button>
              {member.club_title && (
                <button className="btn btn-ghost btn-sm" style={{ flex: 1, borderRadius: 10, color: 'var(--text2)' }}
                  disabled={!!loading}
                  onClick={() => run('title', () => api.clubTitle(member.tg_id, null), `Звание снято: ${member.profile_name}`)}>
                  Снять
                </button>
              )}
            </div>

            <button className="btn btn-ghost" style={{ width: '100%', marginBottom: 8, color: 'var(--cyan)' }}
              onClick={() => setShowContract(true)}>
<Icon name="clipboard" size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />Предложить контракт
            </button>
            <button className="btn btn-ghost" style={{ width: '100%', marginBottom: 8, color: 'var(--gold)' }}
              onClick={() => setConfirmAction('transfer')}>
<Icon name="crown" size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />Передать права владельца
            </button>
            <button className="btn btn-ghost" style={{ width: '100%', marginBottom: 8, color: '#ff6b6b' }}
              onClick={() => setConfirmAction('kick')}>
<Icon name="close" size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />Исключить из клуба
            </button>
            <button className="btn btn-ghost" style={{ width: '100%' }} onClick={onClose}>Закрыть</button>
          </>
        )}
      </div>
    </div>
  );
}

// ── Club Shop: косметика и слоты за казну (владелец) ──────────────────────────

function ClubShopSection({ onDone }: { onDone: (msg: string) => void }) {
  const [data, setData] = useState<Awaited<ReturnType<typeof api.clubShop>> | null>(null);
  const [open, setOpen] = useState(false);
  const [picking, setPicking] = useState<string | null>(null);
  const [tagValue, setTagValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const load = () => { api.clubShop().then(setData).catch(() => {}); };
  useEffect(() => { if (open) load(); }, [open]);

  async function buy(item: string, value?: string) {
    setLoading(true); setError('');
    try {
      await api.clubShopBuy(item, value);
      onDone('🛍 Покупка из казны выполнена!');
      setPicking(null); setTagValue('');
      load();
    } catch (e: any) { setError(e.message); }
    finally { setLoading(false); }
  }

  return (
    <div>
      <FoldButton open={open} onClick={() => setOpen(o => !o)} icon="cart" label="Клубный магазин" />
      {open && data && (
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14, padding: '12px', marginTop: 6 }}>
          {error && <div className="error-box" style={{ marginBottom: 8 }} onClick={() => setError('')}>{error}</div>}
          <div style={{ fontSize: 11, color: 'var(--text2)', marginBottom: 8 }}>
            Оплата из казны клуба ({Math.round(data.treasury)} ₳)
          </div>
          {data.catalog.map(item => {
            const slotMaxed = item.key === 'extra_slot' && data.current.extra_slots >= data.max_extra_slots;
            const unlocked = (item.key === 'color' && !!data.current.color)
              || (item.key === 'tag' && !!data.current.tag)
              || (item.key === 'emblem' && !!data.current.emblem);
            const btnLabel = slotMaxed ? 'Макс.' : unlocked ? 'Изменить' : `${item.cost} ₳`;
            const btnDisabled = loading || slotMaxed || (!unlocked && data.treasury < item.cost);
            return (
              <div key={item.key} style={{ borderBottom: '1px solid var(--border)', padding: '8px 0' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: 13 }}>
                      {item.name}
                      {item.key === 'tag' && data.current.tag && <span className="badge badge-cyan" style={{ marginLeft: 6, fontSize: 9 }}>{data.current.tag}</span>}
                      {item.key === 'emblem' && data.current.emblem && <span style={{ marginLeft: 6, verticalAlign: 'middle' }}><ClubEmblem value={data.current.emblem} size={18} /></span>}
                      {item.key === 'color' && data.current.color && (
                        <span style={{ display: 'inline-block', width: 12, height: 12, borderRadius: 99, background: data.current.color, marginLeft: 6, verticalAlign: 'middle' }} />
                      )}
                      {item.key === 'extra_slot' && <span className="badge badge-blue" style={{ marginLeft: 6, fontSize: 9 }}>{data.current.extra_slots}/{data.max_extra_slots}</span>}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text2)' }}>{item.desc}</div>
                  </div>
                  <button className={`btn btn-sm ${unlocked ? 'btn-ghost' : 'btn-cyan'}`} style={{ borderRadius: 10, flexShrink: 0 }}
                    disabled={btnDisabled}
                    onClick={() => item.key === 'extra_slot' ? buy('extra_slot') : setPicking(picking === item.key ? null : item.key)}>
                    {btnLabel}
                  </button>
                </div>

                {picking === item.key && item.key === 'color' && (
                  <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                    {data.colors.map(c => (
                      <button key={c} onClick={() => buy('color', c)} disabled={loading}
                        style={{ width: 32, height: 32, borderRadius: 99, border: data.current.color === c ? '2px solid #fff' : 'none', background: c, cursor: 'pointer' }} />
                    ))}
                  </div>
                )}
                {picking === item.key && item.key === 'emblem' && (
                  <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                    {data.emblems.map(e => (
                      <button key={e} onClick={() => buy('emblem', e)} disabled={loading}
                        style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: '5px 8px', borderRadius: 10, border: data.current.emblem === e ? '1px solid var(--cyan)' : '1px solid var(--border)', background: 'var(--surface2)', cursor: 'pointer' }}>
                        <ClubEmblem value={e} size={26} />
                      </button>
                    ))}
                  </div>
                )}
                {picking === item.key && item.key === 'tag' && (
                  <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                    <input className="input-field" placeholder="WOLF" maxLength={6}
                      value={tagValue} onChange={e => setTagValue(e.target.value)} style={{ flex: 1 }} />
                    <button className="btn btn-cyan btn-sm" style={{ borderRadius: 10 }}
                      disabled={loading || tagValue.trim().length < 2}
                      onClick={() => buy('tag', tagValue.trim())}>OK</button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Players Market: свободные агенты + трансферы (владелец) ──────────────────

function MarketSection({ onDone }: { onDone: (msg: string) => void }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'free' | 'transfer'>('free');
  const [q, setQ] = useState('');
  const [agents, setAgents] = useState<Awaited<ReturnType<typeof api.freeAgents>>>([]);
  const [market, setMarket] = useState<Awaited<ReturnType<typeof api.playersMarket>>>([]);
  const [target, setTarget] = useState<{ tg_id: number; name: string; buyout?: number } | null>(null);
  const [role, setRole] = useState('forward');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  // Фильтры свободных агентов (#12)
  const [fPos, setFPos] = useState('');
  const [fMinOvr, setFMinOvr] = useState(0);
  const [fSort, setFSort] = useState('xp');

  const load = (query?: string) => {
    api.freeAgents({
      q: query,
      position: fPos || undefined,
      min_ovr: fMinOvr > 0 ? fMinOvr : undefined,
      sort: fSort,
    }).then(setAgents).catch(() => {});
    api.playersMarket(query).then(setMarket).catch(() => {});
  };
  useEffect(() => { if (open) load(); }, [open]);
  useEffect(() => { if (open && mode === 'free') load(q); }, [fPos, fMinOvr, fSort]);

  async function send() {
    if (!target) return;
    setLoading(true); setError('');
    try {
      if (mode === 'free') {
        await api.invitePlayer(target.tg_id, role);
        onDone(`📩 Приглашение отправлено: ${target.name}`);
      } else {
        const res = await api.transferOffer(target.tg_id, role);
        onDone(`🔁 ${res.message}`);
      }
      setTarget(null);
    } catch (e: any) { setError(e.message); }
    finally { setLoading(false); }
  }

  const rows = mode === 'free' ? agents : market;

  return (
    <div>
      <FoldButton open={open} onClick={() => setOpen(o => !o)} icon="people" label="Свободные агенты и трансферы" />
      {open && (
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14, padding: '12px', marginTop: 6 }}>
          {error && <div className="error-box" style={{ marginBottom: 8 }} onClick={() => setError('')}>{error}</div>}

          <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
            {[{ k: 'free' as const, l: 'Свободные агенты' }, { k: 'transfer' as const, l: 'Трансферы' }].map(t => (
              <button key={t.k} onClick={() => { setMode(t.k); setTarget(null); }}
                style={{
                  flex: 1, padding: '8px 0', borderRadius: 10, border: 'none', cursor: 'pointer',
                  fontWeight: 700, fontSize: 12,
                  background: mode === t.k ? 'var(--cyan)' : 'var(--surface2)',
                  color: mode === t.k ? '#000' : 'var(--text2)',
                }}>{t.l}</button>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
            <input className="input-field" placeholder="Поиск по имени..."
              value={q} onChange={e => setQ(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && load(q)} style={{ flex: 1 }} />
            <button className="btn btn-ghost btn-sm" style={{ borderRadius: 10 }} onClick={() => load(q)}><Icon name="search" size={16} /></button>
          </div>

          {mode === 'free' && (
            <div style={{ display: 'flex', gap: 6, marginBottom: 8, flexWrap: 'wrap' }}>
              <select className="input-field" value={fPos} onChange={e => setFPos(e.target.value)}
                style={{ flex: '1 1 30%', fontSize: 12, padding: '6px 8px' }}>
                <option value="">Все позиции</option>
                <option value="forward"> Нападающий</option>
                <option value="defender"> Защитник</option>
                <option value="goalkeeper"> Вратарь</option>
              </select>
              <select className="input-field" value={fMinOvr} onChange={e => setFMinOvr(Number(e.target.value))}
                style={{ flex: '1 1 30%', fontSize: 12, padding: '6px 8px' }}>
                <option value={0}>OVR любой</option>
                <option value={70}>OVR ≥ 70</option>
                <option value={75}>OVR ≥ 75</option>
                <option value={80}>OVR ≥ 80</option>
                <option value={85}>OVR ≥ 85</option>
              </select>
              <select className="input-field" value={fSort} onChange={e => setFSort(e.target.value)}
                style={{ flex: '1 1 30%', fontSize: 12, padding: '6px 8px' }}>
                <option value="xp">По XP</option>
                <option value="ovr">По OVR</option>
                <option value="value">По цене</option>
              </select>
            </div>
          )}

          {mode === 'transfer' && (
            <div style={{ fontSize: 11, color: 'var(--text2)', marginBottom: 8, lineHeight: 1.4 }}>
              Выкуп действующего контракта оплачивается из казны, 70% уходит старой команде. В битве игрок начнёт за новую команду с нуля.
            </div>
          )}

          {rows.length === 0 && (
            <div style={{ textAlign: 'center', color: 'var(--text2)', fontSize: 13, padding: '10px 0' }}>
              Никого не найдено
            </div>
          )}

          {rows.map((p: any) => (
            <div key={p.tg_id} style={{ borderBottom: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {p.profile_name}
                    {p.on_cooldown && <span className="badge badge-gold" style={{ marginLeft: 6, fontSize: 8 }}><Icon name="clock" size={12} detail="lite" /> кулдаун</span>}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text2)' }}>
                    {mode === 'free'
                      ? `${Math.round(p.total_xp)} XP${p.position ? ` · ${p.position}` : ''}`
                      : `«${p.club_name}» · ${p.role_label} · ${Math.round(p.total_xp)} XP${p.buyout > 0 ? ` · выкуп ${p.buyout} ₳` : ''}`}
                  </div>
                  <div style={{ fontSize: 11, marginTop: 1, display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                    <span style={{ color: 'var(--text2)' }}>Стоимость:</span>
                    <Icon name="coin" size={11} />
                    <b style={{ color: 'var(--gold)' }}>~{Math.round(p.value || 0)} ₳</b>
                  </div>
                </div>
                <OVRBadge ovr={p.ovr} />
                <button className="btn btn-cyan btn-sm" style={{ borderRadius: 10, flexShrink: 0 }}
                  onClick={() => setTarget(target?.tg_id === p.tg_id ? null : { tg_id: p.tg_id, name: p.profile_name, buyout: p.buyout })}>
                  {mode === 'free' ? 'Позвать' : 'Выкупить'}
                </button>
              </div>
              {target?.tg_id === p.tg_id && (
                <div style={{ padding: '0 0 10px' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                    {PLAYER_ROLES.map(r => (
                      <button key={r.key} onClick={() => setRole(r.key)}
                        style={{
                          padding: '7px 10px', borderRadius: 10, border: 'none', cursor: 'pointer',
                          fontSize: 11, fontWeight: 600,
                          background: role === r.key ? 'var(--cyan)' : 'var(--surface2)',
                          color: role === r.key ? '#000' : 'var(--text)',
                        }}><RoleIcon role={r.key} /> {r.label}</button>
                    ))}
                  </div>
                  <button className="btn btn-cyan" style={{ width: '100%' }} disabled={loading} onClick={send}>
                    {loading ? '...' : mode === 'free'
                      ? 'Отправить приглашение'
                      : `Предложить трансфер${target?.buyout ? ` (выкуп ${target?.buyout} ₳)` : ''}`}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Specialists Section ───────────────────────────────────────────────────────


function ClubStakeSection({ onDone }: { onDone: (msg: string) => void }) {
  const [data, setData] = useState<Awaited<ReturnType<typeof api.battleStake>> | null>(null);
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const load = () => api.battleStake().then(setData).catch(() => {});
  useEffect(() => { load(); }, []);
  if (!data || (!data.battle && !data.last_result)) return null;

  async function place() {
    const n = Number(amount);
    if (!n || n < 1) { onDone('Введи сумму ставки'); return; }
    setBusy(true);
    try { const r = await api.placeBattleStake(n); onDone(`Ставка ${r.amount} ₳ на ${r.faction} принята`); setAmount(''); load(); }
    catch (e: any) { onDone(e.message); }
    finally { setBusy(false); }
  }

  return (
    <div>
      <div className="ht-h"><h2><Icon name="gamepad" size={20} /> Ставка на битву</h2>{data.battle && <span>×2 в казну</span>}</div>
      <div className="ht-panel">
        {data.last_result && (
          <div style={{ fontSize: 12, marginBottom: 8, color: data.last_result.won ? 'var(--green)' : 'var(--red)', fontWeight: 700 }}>
            {data.last_result.won ? <><Icon name="check" size={12} detail="lite" />{" Прошлая ставка зашла: +"}{String(data.last_result.amount * 2)}{" ₳ в казну"}</> : <><Icon name="close" size={12} detail="lite" />{" Прошлая ставка "}{String(data.last_result.amount)}{" ₳ проиграна"}</>}
          </div>
        )}
        {!data.battle ? (
          <div style={{ fontSize: 12, color: 'var(--text2)' }}>Нет активной битвы для ставки.</div>
        ) : !data.battle.faction ? (
          <div style={{ fontSize: 12, color: 'var(--text2)' }}>Команда попадёт в битву «{data.battle.title}» сама в течение пары минут — после этого можно ставить.</div>
        ) : data.stake ? (
          <div style={{ fontSize: 13 }}>Ставка сделана: <b style={{ color: 'var(--gold)' }}>{data.stake.amount} ₳</b> на победу своей команды. Победа <Icon name="arrow" size={13} detail="lite" /> ×2 в казну.</div>
        ) : data.is_boss ? (
          <>
            <div style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 8, lineHeight: 1.4 }}>
              Битва «{data.battle.title}». Победа вашей команды <Icon name="arrow" size={12} detail="lite" /> ставка ×2 в казну, поражение <Icon name="arrow" size={12} detail="lite" /> ставка сгорает. Из казны ({data.treasury} ₳), максимум {data.max_stake} ₳.
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <input className="input-field" type="number" inputMode="numeric" placeholder={`до ${data.max_stake} ₳`}
                value={amount} onChange={e => setAmount(e.target.value)} style={{ flex: 1 }} />
              <button className="btn btn-cyan btn-sm" disabled={busy} onClick={place}>Поставить</button>
            </div>
          </>
        ) : (
          <div style={{ fontSize: 12, color: 'var(--text2)' }}>Ставку из казны делает владелец, капитан или менеджер.</div>
        )}
      </div>
    </div>
  );
}

function ClubTasksSection({ onDone, canClaim }: { onDone: (msg: string) => void; canClaim: boolean }) {
  const [data, setData] = useState<Awaited<ReturnType<typeof api.clubTasks>> | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const load = () => api.clubTasks().then(setData).catch(() => {});
  useEffect(() => { load(); }, []);
  if (!data || data.tasks.length === 0) return null;

  async function claim(key: string) {
    setBusy(key);
    try { const r = await api.clubTaskClaim(key); onDone(`Задание выполнено! +${r.reward_coins} ₳ в казну`); load(); }
    catch (e: any) { onDone(e.message); }
    finally { setBusy(null); }
  }

  const earned = data.tasks.filter(t => t.claimed).reduce((sum, t) => sum + t.reward_coins, 0);
  const total = data.tasks.reduce((sum, t) => sum + t.reward_coins, 0);
  return (
    <div>
      <div className="ht-h"><h2><Icon name="target" size={20} /> Награды недели</h2><span className="ah-num">{earned}/{total} ₳</span></div>
      <div className="ht-rewards">
        {data.tasks.map(t => {
          const pct = Math.round((t.progress / t.target) * 100);
          const ready = t.complete && !t.claimed;
          return (
            <div key={t.key} className={`ht-reward${ready ? ' ready' : ''}${t.claimed ? ' done' : ''}`}>
              <div className="ht-reward-top">
                {t.emoji && <span>{t.emoji}</span>}
                <strong>{t.name}</strong>
                <span className="ah-num">{t.progress}/{t.target}</span>
              </div>
              <div className={`ht-bar${t.complete ? ' gold' : ''}`}><i style={{ width: `${Math.min(100, pct)}%` }} /></div>
              {t.claimed ? (
                <div className="ht-reward-foot ok"><Icon name="check" size={14} detail="lite" /> Награда в казне на этой неделе</div>
              ) : t.complete && canClaim ? (
                <button className="btn btn-gold btn-sm"
                  disabled={busy === t.key} onClick={() => claim(t.key)}>Забрать +{t.reward_coins} ₳ в казну</button>
              ) : t.complete ? (
                <div className="ht-reward-foot wait">Готово — награду заберёт капитан/владелец</div>
              ) : (
                <div className="ht-reward-foot">Награда клубу <span className="ht-prize">+{t.reward_coins} ₳</span></div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Sticker reactions under an announcement: tap a sticker to toggle yours; «+» opens the stickers you own (shop packs). */
function ReactionRow({ id, reactions, onChange }: { id: number; reactions: { key: string; count: number; mine: boolean }[]; onChange: (next: { key: string; count: number; mine: boolean }[]) => void }) {
  const [open, setOpen] = useState(false);
  const [mine, setMine] = useState<StickerInfo[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { if (open && mine === null) shopCollection.stickers().then(r => setMine(r.stickers)).catch(() => setMine([])); }, [open, mine]);
  async function toggle(key: string) {
    if (busy) return;
    setBusy(true); setError('');
    try { const r = await api.clubReact(id, key); onChange(r.reactions); setOpen(false); }
    catch (e: any) { setError(e.message || 'Не удалось'); }
    finally { setBusy(false); }
  }
  return <div className="club-reactions">
    {reactions.map(r => <button key={r.key} type="button" className={'club-reaction' + (r.mine ? ' is-mine' : '')} disabled={busy} title={STICKER_TITLES[r.key] || r.key} aria-pressed={r.mine} onClick={() => void toggle(r.key)}><Sticker name={r.key} size={18} /><b>{r.count}</b></button>)}
    <button type="button" className="club-reaction club-reaction-add" aria-expanded={open} aria-label="Поставить реакцию" onClick={() => setOpen(v => !v)}>{open ? <Icon name="close" size={12} detail="lite" /> : <Icon name="plus" size={12} detail="lite" />}</button>
    {open && <div className="club-sticker-picker" role="group" aria-label="Мои стикеры">
      {mine === null ? <small>Загружаем…</small> : mine.map(s => <button key={s.key} type="button" disabled={busy} title={s.title} aria-label={s.title} onClick={() => void toggle(s.key)}><Sticker name={s.key} size={24} /></button>)}
      <Link to="/shop?tab=style#stickers" className="club-sticker-more">Ещё наборы</Link>
    </div>}
    {error && <small className="club-reaction-error" role="alert">{error}</small>}
  </div>;
}

function AnnouncementsSection({ onDone }: { onDone: (msg: string) => void }) {
  const [data, setData] = useState<Awaited<ReturnType<typeof api.clubAnnouncements>> | null>(null);
  const [text, setText] = useState('');
  const [posting, setPosting] = useState(false);
  const [composing, setComposing] = useState(false);
  const [error, setError] = useState('');

  const load = () => { api.clubAnnouncements().then(setData).catch(() => {}); };
  useEffect(load, []);

  async function post() {
    const t = text.trim();
    if (!t) return;
    setPosting(true); setError('');
    try {
      await api.clubPostAnnouncement(t);
      setText(''); setComposing(false);
      onDone('📢 Объявление опубликовано');
      load();
    } catch (e: any) { setError(e.message); }
    finally { setPosting(false); }
  }

  async function remove(id: number) {
    try { await api.clubDeleteAnnouncement(id); load(); }
    catch (e: any) { setError(e.message); }
  }

  if (!data) return null;
  const list = data.announcements;

  return (
    <div>
      <div className="ht-h">
        <h2><Icon name="bell" size={20} /> Объявления</h2>
        {data.can_post && !composing && (
          <button className="btn btn-ghost btn-sm" style={{ borderRadius: 10, fontSize: 12 }}
            onClick={() => setComposing(true)}>+ Новое</button>
        )}
      </div>

      {error && <div className="error-box" style={{ marginBottom: 8 }} onClick={() => setError('')}>{error}</div>}

      {composing && (
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14, padding: 12, marginBottom: 8 }}>
          <textarea className="input-field" placeholder="Текст объявления для участников клуба..."
            value={text} onChange={e => setText(e.target.value)} maxLength={600}
            style={{ width: '100%', minHeight: 70, resize: 'vertical', fontSize: 13 }} />
          <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
            <button className="btn btn-cyan btn-sm" style={{ flex: 1 }} disabled={posting || !text.trim()} onClick={post}>
              {posting ? '...' : 'Опубликовать'}
            </button>
            <button className="btn btn-ghost btn-sm" onClick={() => { setComposing(false); setText(''); }}>Отмена</button>
          </div>
          <div style={{ fontSize: 11, color: 'var(--text2)', marginTop: 6 }}>
            Участники получат уведомление в Telegram. {text.length}/600
          </div>
        </div>
      )}

      {list.length === 0 ? (
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14, padding: '14px', textAlign: 'center', color: 'var(--text2)', fontSize: 13 }}>
          Пока нет объявлений
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {list.map(a => (
            <div key={a.id} style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14, padding: '10px 12px' }}>
              <div style={{ fontSize: 13, lineHeight: 1.45, whiteSpace: 'pre-wrap' }}>{a.text}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
                <div style={{ fontSize: 11, color: 'var(--text2)', flex: 1 }}>
                  {a.author}{a.created_at ? ` · ${new Date(a.created_at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}` : ''}
                </div>
                {data.can_post && (
                  <button onClick={() => remove(a.id)}
                    style={{ background: 'none', border: 'none', color: 'var(--text2)', cursor: 'pointer', fontSize: 11 }}><Icon name="close" size={12} detail="lite" /></button>
                )}
              </div>
              <ReactionRow id={a.id} reactions={a.reactions || []} onChange={next => setData(d => d ? { ...d, announcements: d.announcements.map(x => x.id === a.id ? { ...x, reactions: next } : x) } : d)} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ClubBattleSection({ isOwner, onDone }: { isOwner: boolean; onDone: (msg: string) => void }) {
  const [data, setData] = useState<Awaited<ReturnType<typeof api.clubMatchOpponents>> | null>(null);
  const [history, setHistory] = useState<Awaited<ReturnType<typeof api.clubMatchHistory>>['matches']>([]);
  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [last, setLast] = useState<Awaited<ReturnType<typeof api.clubMatchPlay>> | null>(null);

  const load = () => {
    api.clubMatchOpponents().then(setData).catch(() => {});
    api.clubMatchHistory().then(r => setHistory(r.matches)).catch(() => {});
  };
  useEffect(() => { if (open && !data) load(); }, [open]);

  async function play(oppId: number) {
    setPlaying(oppId); setError(''); setLast(null);
    try {
      const r = await api.clubMatchPlay(oppId);
      setLast(r);
      const emoji = r.result === 'победа' ? '🏆' : r.result === 'ничья' ? '🤝' : '💪';
      onDone(`${emoji} ${r.result}: ${r.score_a}:${r.score_b} vs «${r.opp_name}» · +${r.reward} ₳ в казну`);
      load();
    } catch (e: any) { setError(e.message); }
    finally { setPlaying(null); }
  }

  const lastTone = last ? (last.result === 'победа' ? 'win' : last.result === 'ничья' ? 'draw' : 'loss') : '';
  return (
    <div style={{ marginBottom: 12 }}>
      <FoldButton open={open} onClick={() => setOpen(o => !o)} icon="trophy" label="Товарищеские матчи"
        count={data ? `${data.battles_left}/${data.daily_limit}` : undefined} />
      {open && (
        <div className="ht-fold-body">
          {error && <div className="error-box" onClick={() => setError('')}>{error}</div>}

          {last && (
            <div className={`ht-scoreboard ${lastTone}`} role="status">
              <div className="ht-sb-team"><strong>Мы</strong><small>OVR {last.my_team_ovr}</small></div>
              <div className="ht-sb-score"><span>{last.score_a}</span><i>:</i><span>{last.score_b}</span></div>
              <div className="ht-sb-team"><strong>{last.opp_name}</strong><small>OVR {last.opp_team_ovr}</small></div>
              <div className="ht-sb-foot">{last.result} · +{last.reward} ₳ в казну</div>
            </div>
          )}

          <div className="ht-panel">
            <p className="ah-note" style={{ marginBottom: 6 }}>
              Бросай вызов другим командам — счёт считается автоматически по среднему OVR команд.
              Награда идёт в казну: победа +{300} ₳, ничья +{100} ₳, поражение +{50} ₳.
              {data && <> Осталось сегодня: <b style={{ color: 'var(--cyan)' }}>{data.battles_left}/{data.daily_limit}</b>.</>}
            </p>

            {!isOwner && (
              <p className="ah-note" style={{ fontStyle: 'italic', marginBottom: 6 }}>
                Вызывать соперников может только глава команды.
              </p>
            )}

            {data && data.opponents.length === 0 && (
              <p className="ah-note" style={{ textAlign: 'center', padding: '8px 0' }}>
                Пока нет других команд для матча.
              </p>
            )}

            {data && data.opponents.map(o => (
              <div key={o.id} className="ht-opp">
                <div>
                  <strong>{o.name}</strong>
                  <small>{o.member_count} игр.</small>
                </div>
                <span className="ht-chip-ovr" style={{ color: ovrCategory(o.team_ovr).color }}>{o.team_ovr}</span>
                {isOwner && (
                  <button className="btn btn-cyan btn-sm" style={{ flexShrink: 0 }}
                    disabled={playing !== null || (data.battles_left <= 0)}
                    onClick={() => play(o.id)}>
                    {playing === o.id ? '...' : data.battles_left <= 0 ? 'Лимит' : 'Битва'}
                  </button>
                )}
              </div>
            ))}
          </div>

          {history.length > 0 && (
            <>
              <div className="ht-h"><h2>История матчей</h2><span>{Math.min(8, history.length)}</span></div>
              <div className="ht-list">
                {history.slice(0, 8).map(h => (
                  <div key={h.id} className="ht-row">
                    <span className={`ht-result ${h.result === 'win' ? 'win' : h.result === 'draw' ? 'draw' : 'loss'}`}
                      aria-label={h.result === 'win' ? 'Победа' : h.result === 'draw' ? 'Ничья' : 'Поражение'}>
                      {h.result === 'win' ? 'В' : h.result === 'draw' ? 'Н' : 'П'}
                    </span>
                    <div>
                      <strong>{h.is_initiator ? '' : <><Icon name="arrow" size={12} detail="lite" style={{ transform: 'rotate(180deg)' }} />{" "}</>}«{h.opp_name}»</strong>
                      {h.reward > 0 && <small>+{h.reward} ₳ в казну</small>}
                    </div>
                    <span className="ht-end ah-num" style={{ fontSize: 20 }}>{h.my_goals}:{h.opp_goals}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function SpecialistsSection({ isOwner, onChanged, reloadSignal = 0 }: { isOwner: boolean; onChanged: (msg: string) => void; reloadSignal?: number }) {
  const [data, setData] = useState<Awaited<ReturnType<typeof api.clubSpecialists>> | null>(null);
  const [open, setOpen] = useState(true);
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState('');

  const load = () => { api.clubSpecialists().then(setData).catch(() => {}); };
  useEffect(load, []);
  // Перезагрузка при внешнем сигнале (напр. купили доп. слот в магазине клуба)
  useEffect(() => { if (reloadSignal) load(); }, [reloadSignal]);

  if (!data) return null;

  async function hire(key: string, name: string) {
    setLoading(key); setError('');
    try {
      await api.clubHireSpecialist(key);
      load();
      onChanged(`🧑‍⚕️ Специалист нанят: ${name}`);
    } catch (e: any) { setError(e.message); }
    finally { setLoading(null); }
  }

  async function fire(key: string, name: string) {
    setLoading(key); setError('');
    try {
      await api.clubFireSpecialist(key);
      load();
      onChanged(`👋 Специалист уволен: ${name}`);
    } catch (e: any) { setError(e.message); }
    finally { setLoading(null); }
  }

  return (
    <div>
      <FoldButton open={open} onClick={() => setOpen(o => !o)} icon="people"
        label={`Специалисты · буст +${data.total_boost_pct}%`} count={`${data.hired_count}/${data.slots}`} />
      {open && (
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14, padding: '12px', marginTop: 6 }}>
          {error && <div className="error-box" style={{ marginBottom: 8 }} onClick={() => setError('')}>{error}</div>}
          <div style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 10, lineHeight: 1.5 }}>
            Специалисты дают XP-буст всем игрокам клуба (макс. +{data.max_boost_pct}%).
            Оплата из казны раз в месяц. Слоты растут с уровнем клуба (сейчас ур. {data.level} <Icon name="arrow" size={12} detail="lite" /> {data.slots} слота).
          </div>
          {data.catalog.map(s => {
            const locked = !s.hired && data.level < s.req_level;
            return (
            <div key={s.key} style={{
              display: 'flex', alignItems: 'center', gap: 10, padding: '9px 0',
              borderBottom: '1px solid var(--border)', opacity: locked ? 0.6 : 1,
            }}>
              <span style={{ display: 'inline-flex' }}><SpecIcon specKey={s.key} size={24} /></span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 13 }}>
                  {s.name} {s.hired && <span className="badge badge-green" style={{ fontSize: 9 }}>Нанят</span>}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text2)', marginTop: 1 }}>
                  +{s.boost_pct}% XP · {s.cost} ₳/мес
                  {' '}· <span style={{ color: locked ? '#ff6b6b' : 'var(--text2)' }}>от ур. {s.req_level}</span>
                </div>
              </div>
              {isOwner && (
                s.hired ? (
                  <button className="btn btn-ghost btn-sm" style={{ borderRadius: 10, color: '#ff6b6b', flexShrink: 0 }}
                    disabled={!!loading}
                    onClick={() => fire(s.key, s.name)}>
                    {loading === s.key ? '...' : 'Уволить'}
                  </button>
                ) : locked ? (
                  <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2, flexShrink: 0 }}>
                    <span style={{ color: 'var(--gold)', fontWeight: 800, fontSize: 13, whiteSpace: 'nowrap' }}>{s.cost} ₳</span>
                    <span className="badge badge-gold" style={{ fontSize: 10, whiteSpace: 'nowrap' }}><Icon name="lock" size={12} detail="lite" /> ур. {s.req_level}</span>
                  </span>
                ) : data.treasury < s.cost ? (
                  <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2, flexShrink: 0 }}>
                    <span style={{ color: 'var(--gold)', fontWeight: 800, fontSize: 13, whiteSpace: 'nowrap' }}>{s.cost} ₳</span>
                    <span className="badge badge-red" style={{ fontSize: 10, whiteSpace: 'nowrap' }}>Мало в казне</span>
                  </span>
                ) : (
                  <button className="btn btn-cyan btn-sm" style={{ borderRadius: 10, flexShrink: 0 }}
                    disabled={!!loading}
                    onClick={() => hire(s.key, s.name)}>
                    {loading === s.key ? '...' : `Нанять · ${s.cost} ₳`}
                  </button>
                )
              )}
            </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Battle Tasks Block ────────────────────────────────────────────────────────

interface BattleTaskItem {
  id: number; title: string; description: string | null; task_type: string; type_label: string;
  auto_action: string | null; points: number; my_status: string | null; my_grade: number | null; my_points: number;
}
interface BattleMissionItem {
  id: number; title: string; task_id: number | null; target_count: number; points: number;
  my_faction_progress: number; my_faction_done: boolean; completed_factions: string[];
}

function BattleTasksBlock({ isMemberHint }: { isMemberHint: boolean }) {
  const [tasks, setTasks] = useState<BattleTaskItem[]>([]);
  const [missions, setMissions] = useState<BattleMissionItem[]>([]);
  const [isMember, setIsMember] = useState(false);
  const [openTask, setOpenTask] = useState<BattleTaskItem | null>(null);
  const [text, setText] = useState('');
  const [mediaB64, setMediaB64] = useState<string | null>(null);
  const [mediaName, setMediaName] = useState('');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const load = () => {
    api.battleTasks().then(d => { setTasks(d.tasks); setMissions(d.missions); setIsMember(d.is_member); }).catch(() => {});
  };
  useEffect(load, []);

  if (tasks.length === 0 && missions.length === 0) return null;

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 45 * 1024 * 1024) { setError('Файл слишком большой (макс. 45 МБ)'); return; }
    const reader = new FileReader();
    reader.onload = (ev) => { setMediaB64(ev.target?.result as string); setMediaName(file.name); };
    reader.readAsDataURL(file);
  }

  async function submit(task: BattleTaskItem) {
    setLoading(true); setError(''); setMsg('');
    try {
      const res = await api.submitBattleTask(
        task.id,
        task.task_type === 'text' ? text : undefined,
        task.task_type === 'photo' || task.task_type === 'video' ? mediaB64 ?? undefined : undefined,
      );
      setMsg(res.message);
      setOpenTask(null); setText(''); setMediaB64(null); setMediaName('');
      load();
    } catch (e: any) { setError(e.message); }
    finally { setLoading(false); }
  }

  const STATUS_BADGE: Record<string, JSX.Element> = {
    approved: <span className="badge badge-green" style={{ fontSize: 9 }}><Icon name="check" size={12} detail="lite" /> Принято</span>,
    pending: <span className="badge badge-gold" style={{ fontSize: 9 }}><Icon name="clock" size={12} detail="lite" /> На проверке</span>,
    rejected: <span className="badge badge-red" style={{ fontSize: 9 }}><Icon name="close" size={12} detail="lite" /> Отклонено</span>,
  };

  return (
    <div style={{ marginTop: 12 }}>
      <div style={{ fontSize: 12, color: 'var(--text2)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 }}>
        Задания битвы
      </div>
      {msg && <div className="success-box" style={{ marginBottom: 8 }} onClick={() => setMsg('')}>{msg}</div>}
      {error && <div className="error-box" style={{ marginBottom: 8 }} onClick={() => setError('')}>{error}</div>}
      {!isMember && isMemberHint && (
        <div style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 8 }}>
          Вступи в битву, чтобы выполнять задания
        </div>
      )}

      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, overflow: 'hidden' }}>
        {tasks.map((t, i) => (
          <div key={t.id} style={{ borderBottom: i < tasks.length - 1 ? '1px solid var(--border)' : 'none' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px' }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 13 }}>
                  {t.title}{' '}
                  {t.my_status && STATUS_BADGE[t.my_status]}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text2)', marginTop: 1 }}>
                  {t.type_label} · +{Math.round(t.points)} баллов команде
                  {t.my_status === 'approved' && t.my_grade != null && ` · оценка ${t.my_grade}/10`}
                </div>
              </div>
              {isMember && (!t.my_status || t.my_status === 'rejected') && (
                <button className="btn btn-cyan btn-sm" style={{ borderRadius: 10, flexShrink: 0 }}
                  disabled={loading}
                  onClick={() => {
                    if (t.task_type === 'auto') { submit(t); }
                    else { setOpenTask(openTask?.id === t.id ? null : t); setText(''); setMediaB64(null); setMediaName(''); }
                  }}>
                  {t.task_type === 'auto' ? <><Icon name="bolt" size={16} detail="lite" />{" Проверить"}</> : 'Выполнить'}
                </button>
              )}
            </div>

            {/* Форма сдачи */}
            {openTask?.id === t.id && (
              <div style={{ padding: '0 12px 12px' }}>
                {t.description && (
                  <div style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 8, lineHeight: 1.5 }}>{t.description}</div>
                )}
                {t.task_type === 'text' && (
                  <textarea className="input-field" rows={3} maxLength={1000}
                    placeholder="Твой ответ..."
                    value={text} onChange={e => setText(e.target.value)}
                    style={{ resize: 'none', fontFamily: 'inherit', marginBottom: 8 }} />
                )}
                {(t.task_type === 'photo' || t.task_type === 'video') && (
                  <label style={{
                    display: 'block', marginBottom: 8, padding: '11px 14px',
                    background: mediaB64 ? 'rgba(26,86,214,0.1)' : 'var(--surface2)',
                    border: `1px dashed ${mediaB64 ? 'var(--cyan)' : 'var(--border)'}`,
                    borderRadius: 10, cursor: 'pointer', textAlign: 'center',
                    fontSize: 13, color: mediaB64 ? 'var(--cyan)' : 'var(--text2)', fontWeight: 600,
                  }}>
                    {mediaB64 ? <><Icon name="check" size={13} detail="lite" />{" "}{String(mediaName)}</> : (t.task_type === 'photo' ? <><Icon name="camera" size={13} detail="lite" />{" Прикрепить фото"}</> : <><Icon name="video" size={13} detail="lite" />{" Прикрепить видео"}</>)}
                    <input type="file" accept={t.task_type === 'photo' ? 'image/*' : 'video/*'}
                      onChange={handleFile} style={{ display: 'none' }} />
                  </label>
                )}
                <button className="btn btn-cyan" style={{ width: '100%' }}
                  disabled={loading || (t.task_type === 'text' ? !text.trim() : !mediaB64)}
                  onClick={() => submit(t)}>
                  {loading ? 'Отправляем...' : <><Icon name="chat" size={16} detail="lite" />{" Отправить на проверку"}</>}
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Миссии */}
      {missions.length > 0 && (
        <>
          <div style={{ fontSize: 12, color: 'var(--text2)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5, margin: '12px 0 6px' }}>
<Icon name="target" size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />Командные миссии
          </div>
          <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, overflow: 'hidden' }}>
            {missions.map((ms, i) => {
              const pct = Math.min(100, Math.round((ms.my_faction_progress / ms.target_count) * 100));
              return (
                <div key={ms.id} style={{ padding: '10px 12px', borderBottom: i < missions.length - 1 ? '1px solid var(--border)' : 'none' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <div style={{ fontWeight: 700, fontSize: 13 }}>
                      {ms.my_faction_done && <><Icon name="check" size={13} detail="lite" />{" "}</>}{ms.title}
                    </div>
                    <span style={{ color: 'var(--gold)', fontWeight: 700, fontSize: 12, flexShrink: 0 }}>+{Math.round(ms.points)} б.</span>
                  </div>
                  {isMember && (
                    <>
                      <div style={{ height: 6, background: 'var(--surface2)', borderRadius: 99, margin: '6px 0 3px', overflow: 'hidden' }}>
                        <div style={{
                          width: `${ms.my_faction_done ? 100 : pct}%`, height: '100%',
                          background: ms.my_faction_done ? 'var(--green)' : 'linear-gradient(90deg, var(--blue), var(--cyan))',
                        }} />
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text2)' }}>
                        {ms.my_faction_done ? 'Выполнена твоей командой!' : `${ms.my_faction_progress}/${ms.target_count} игроков твоей команды`}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

// ── Salaries Modal ────────────────────────────────────────────────────────────

function SalariesModal({ members, onChanged, onClose }: {
  members: Member[]; onChanged: (msg: string) => void; onClose: () => void;
}) {
  const paid = members.filter(m => m.contract_type === 'paid' && !m.is_owner);
  const [edit, setEdit] = useState<{ tgId: number; dir: 'up' | 'down' } | null>(null);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [confirmPay, setConfirmPay] = useState(false);
  const [paying, setPaying] = useState(false);

  function start(m: Member, dir: 'up' | 'down') {
    setEdit({ tgId: m.tg_id, dir });
    setAmount(String(Math.round(m.monthly_coins || 0)));
    setReason(''); setError('');
  }

  async function save(m: Member) {
    const val = Number(amount);
    const cur = Math.round(m.monthly_coins || 0);
    if (!val || val < 10) { setError('Зарплата: минимум 10 ₳'); return; }
    if (edit?.dir === 'up' && val <= cur) { setError('Новый оклад должен быть больше текущего'); return; }
    if (edit?.dir === 'down' && val >= cur) { setError('Новый оклад должен быть меньше текущего'); return; }
    if (reason.trim().length < 3) { setError('Укажите причину (мин. 3 символа)'); return; }
    setLoading(true); setError('');
    try {
      await api.clubSetSalary(m.tg_id, val, reason.trim());
      onChanged(`${edit?.dir === 'up' ? '📈' : '📉'} ${m.profile_name}: зарплата ${val} ₳/мес`);
      onClose();
    } catch (e: any) { setError(e.message); }
    finally { setLoading(false); }
  }

  async function pay() {
    setPaying(true); setError('');
    try {
      const res = await api.clubPaySalaries();
      const parts: string[] = [];
      if (res.paid_count > 0) parts.push(`выплачено ${res.paid_count} × всего ${Math.round(res.total_paid)} ₳`);
      if (res.skipped_recent > 0) parts.push(`${res.skipped_recent} уже получили за период`);
      if (res.delayed > 0) parts.push(`${res.delayed} задержано (мало в казне)`);
      onChanged(`💵 Зарплаты: ${parts.join(', ') || 'нет активных платных контрактов'}`);
      onClose();
    } catch (e: any) { setError(e.message); setConfirmPay(false); }
    finally { setPaying(false); }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-sheet fade-in" onClick={e => e.stopPropagation()}
        style={{ textAlign: 'left', maxHeight: '80vh', overflowY: 'auto' }}>
        <div style={{ fontWeight: 800, fontSize: 18, marginBottom: 2, textAlign: 'center', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          <Icon name="wallet" size={22} /> Зарплаты
        </div>
        <div style={{ fontSize: 12, color: 'var(--text2)', textAlign: 'center', marginBottom: 14 }}>
          Сотрудники на контракте · оплата из казны клуба
        </div>
        {error && <div className="error-box" style={{ marginBottom: 10 }} onClick={() => setError('')}>{error}</div>}

        {paid.length === 0 ? (
          <div style={{ textAlign: 'center', color: 'var(--text2)', padding: '20px 0', fontSize: 14 }}>
            Нет сотрудников на платном контракте
          </div>
        ) : (
          paid.map(m => {
            const editing = edit?.tgId === m.tg_id;
            return (
              <div key={m.tg_id} style={{ borderBottom: '1px solid var(--border)', padding: '10px 0' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>{m.profile_name}</div>
                    <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 1 }}>
                      <RoleIcon role={m.role} /> {m.role_label} · <span style={{ color: 'var(--gold)', fontWeight: 700 }}>{Math.round(m.monthly_coins || 0)} ₳/мес</span>
                    </div>
                  </div>
                  {!editing && (
                    <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                      <button className="btn btn-ghost btn-sm" style={{ borderRadius: 10, color: 'var(--green)' }}
                        onClick={() => start(m, 'up')}>Повысить</button>
                      <button className="btn btn-ghost btn-sm" style={{ borderRadius: 10, color: '#ff6b6b' }}
                        onClick={() => start(m, 'down')}>Понизить</button>
                    </div>
                  )}
                </div>
                {editing && (
                  <div style={{ marginTop: 10 }}>
                    <div style={{ fontSize: 12, color: 'var(--text2)', fontWeight: 700, marginBottom: 6 }}>
                      {edit?.dir === 'up' ? <><Icon name="chart" size={12} detail="lite" />{" Новый (повышенный) оклад, ₳/мес"}</> : <><Icon name="chart" size={12} detail="lite" />{" Новый (пониженный) оклад, ₳/мес"}</>}
                    </div>
                    <input className="input-field" type="number" placeholder="₳/мес"
                      value={amount} onChange={e => setAmount(e.target.value)} style={{ marginBottom: 8 }} />
                    <div style={{ fontSize: 12, color: 'var(--text2)', fontWeight: 700, marginBottom: 6 }}>
                      {edit?.dir === 'up' ? 'Причина повышения *' : 'Причина понижения *'}
                    </div>
                    <textarea className="input-field" rows={2} placeholder="Обязательно укажите причину"
                      value={reason} onChange={e => setReason(e.target.value)} style={{ marginBottom: 10, resize: 'none' }} />
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button className="btn btn-ghost" style={{ flex: 1 }} disabled={loading}
                        onClick={() => { setEdit(null); setError(''); }}>Отмена</button>
                      <button className="btn btn-cyan" style={{ flex: 1 }} disabled={loading}
                        onClick={() => save(m)}>{loading ? '...' : 'Сохранить'}</button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}

        {/* Выплата зарплат сейчас */}
        <div style={{ marginTop: 16 }}>
          {!confirmPay ? (
            <button className="btn" disabled={paid.length === 0}
              style={{ width: '100%', background: 'linear-gradient(135deg, var(--gold), #ff9500)', color: '#000', fontWeight: 800 }}
              onClick={() => { setConfirmPay(true); setError(''); }}>
              <Icon name="coin" size={16} detail="lite" /> Выплатить зарплату сейчас
            </button>
          ) : (
            <div style={{ padding: '12px 14px', background: 'rgba(255,184,0,0.08)', border: '1px solid rgba(255,184,0,0.3)', borderRadius: 12 }}>
              <div style={{ fontSize: 13, marginBottom: 10, lineHeight: 1.5 }}>
                Вы уверены, что хотите выплатить зарплаты прямо сейчас? Средства будут списаны немедленно.
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button className="btn btn-ghost" style={{ flex: 1 }} disabled={paying}
                  onClick={() => setConfirmPay(false)}>Отмена</button>
                <button className="btn" style={{ flex: 1, background: 'linear-gradient(135deg, var(--gold), #ff9500)', color: '#000', fontWeight: 800 }}
                  disabled={paying} onClick={pay}>{paying ? 'Выплачиваем...' : 'Да, выплатить'}</button>
              </div>
            </div>
          )}
        </div>

        <button className="btn btn-ghost" style={{ marginTop: 12, width: '100%' }} onClick={onClose}>Закрыть</button>
      </div>
    </div>
  );
}

// ── Creating a team: name, colour, crest; the creator becomes the head ────────
function CreateTeamCard({ onCreated }: { onCreated: (msg: string) => void }) {
  const [name, setName] = useState('');
  const [color, setColor] = useState(TEAM_COLORS[0]);
  const [emblem, setEmblem] = useState(TEAM_EMBLEMS[0]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  async function create() {
    const n = name.trim();
    if (n.length < 2) { setErr('Придумай название: от 2 букв'); return; }
    if (busy) return;
    setBusy(true); setErr('');
    try {
      await team7.createClub(n, color, emblem);
      onCreated(`Команда «${n}» создана. Ты её глава.`);
    } catch (e: any) { setErr(e.message || 'Не получилось. Попробуй ещё раз.'); }
    finally { setBusy(false); }
  }
  return (
    <div className="tm7-panel">
      <div className="tm7-h"><h3>Создать свою команду</h3><span className="tm7-chip gold">5000 ₳</span></div>
      <p>Ты станешь главой: принимаешь игроков, решаешь, кто строит базу. Команда сама попадёт в битву.</p>
      <label className="tm7-field" htmlFor="tm7-name">Название</label>
      <input id="tm7-name" className="tm7-input" placeholder="Например: Северные Волки" maxLength={40} value={name} onChange={e => setName(e.target.value)} />
      <span className="tm7-field" id="tm7-color">Цвет</span>
      <div className="tm7-swatches" role="group" aria-labelledby="tm7-color">
        {TEAM_COLORS.map(c => <button key={c} type="button" aria-pressed={color === c} aria-label={`Цвет ${c}`} style={{ '--c': c } as React.CSSProperties} onClick={() => setColor(c)} />)}
      </div>
      <span className="tm7-field" id="tm7-crest">Герб</span>
      <div className="tm7-crests" role="group" aria-labelledby="tm7-crest">
        {TEAM_EMBLEMS.map((e, i) => <button key={e} type="button" aria-pressed={emblem === e} aria-label={`Герб ${i + 1}`} onClick={() => setEmblem(e)}><ClubEmblem value={e} size={32} /></button>)}
      </div>
      <div className="tm7-preview">
        <span className="tm7-crest" style={{ '--club': color } as React.CSSProperties}><ClubEmblem value={emblem} size={40} /></span>
        <div><strong>{name.trim() || 'Твоя команда'}</strong><small>Так команду увидят другие</small></div>
      </div>
      {err && <div className="tm7-msg bad" role="alert" style={{ marginTop: 10 }}><Info size={16} aria-hidden="true" /> {err}</div>}
      <button type="button" className="tm7-btn gold" style={{ marginTop: 12 }} disabled={busy || name.trim().length < 2} onClick={create}>
        {busy ? 'Создаём…' : 'Создать команду за 5000 ₳'}
      </button>
    </div>
  );
}

function PublicBoardSection() {
  const [data, setData] = useState<Awaited<ReturnType<typeof api.teamBoard>> | null>(null);
  useEffect(() => { api.teamBoard().then(setData).catch(() => {}); }, []);
  return (
    <>
      <div className="tm7-h"><h3>Кто набирает игроков</h3></div>
      <div className="tm7-panel">
        {data?.open_clubs.length ? data.open_clubs.map(c => (
          <p key={c.id} style={{ padding: '4px 0' }}><b style={{ color: '#fff' }}>{c.name}</b> · {c.member_count} игроков{c.min_xp > 0 ? ` · от ${c.min_xp} XP` : ''}</p>
        )) : <p>Сейчас никто не набирает.</p>}
      </div>
      <div className="tm7-h"><h3>Последние переходы</h3></div>
      <div className="tm7-panel">
        {data?.recent_transfers.length ? data.recent_transfers.map((t, i) => (
          <p key={i} style={{ padding: '4px 0' }}><b style={{ color: '#fff' }}>{t.club}</b>: {t.text}</p>
        )) : <p>Переходов пока нет.</p>}
      </div>
    </>
  );
}

function PublicChallengeBtn({ onMsg }: { onMsg: (m: string) => void }) {
  const [open, setOpen] = useState(false);
  const [txt, setTxt] = useState('');
  const [busy, setBusy] = useState(false);
  async function send() {
    setBusy(true);
    try { await api.teamPublicChallenge(txt.trim()); onMsg('Вызов опубликован в общем чате'); setTxt(''); setOpen(false); }
    catch (e: any) { onMsg(e.message); } finally { setBusy(false); }
  }
  if (!open) return <button type="button" className="tm7-btn line" style={{ marginTop: 12 }} onClick={() => setOpen(true)}><Megaphone size={18} aria-hidden="true" /> Бросить вызов в общий чат</button>;
  return (
    <div className="tm7-panel" style={{ marginTop: 12 }}>
      <p>Вызов уйдёт в общий чат от имени твоей команды.</p>
      <input className="tm7-input" style={{ margin: '8px 0' }} placeholder="Кого вызываешь (необязательно)" value={txt} onChange={e => setTxt(e.target.value)} maxLength={300} />
      <button type="button" className="tm7-btn" disabled={busy} onClick={send}>Опубликовать</button>
      <button type="button" className="tm7-btn line" onClick={() => setOpen(false)}>Назад</button>
    </div>
  );
}

// An athlete who was in one of the old ready-made squads and has no team: tell him what happened and what to do.
function ArchivedSquadNote() {
  const [show, setShow] = useState(false);
  useEffect(() => { team7.battleNow().then(d => setShow(!!d.battle?.archived_member)).catch(() => {}); }, []);
  if (!show) return null;
  return (
    <div className="tm7-msg" role="note"><Info size={16} aria-hidden="true" />
      <span>Раньше ты играл в битве за готовую сборную. Сборных больше нет: теперь играют команды атлетов. Твои прошлые результаты сохранены. Создай команду или вступи в команду друзей — и ты снова в битве.</span>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
// «Моя команда»: the team's card (crest, name, level), one row of sections, only the chosen section below.

type Section = 'roster' | 'battle' | 'base' | 'tasks' | 'chat' | 'manage' | 'allies';
const SECTIONS: { key: Section; label: string; icon: typeof Users; headOnly?: boolean }[] = [
  { key: 'roster', label: 'Состав', icon: Users }, { key: 'battle', label: 'Битва', icon: Swords },
  { key: 'base', label: 'База', icon: Hammer }, { key: 'tasks', label: 'Цели', icon: Target },
  { key: 'chat', label: 'Чат', icon: MessageCircle }, { key: 'manage', label: 'Управление', icon: Settings },
  { key: 'allies', label: 'Союзы', icon: Handshake },
];
const SECTION_KEY = 'tm7-section';
const SECTION_COPY: Record<Section, { title: string; note: string }> = {
  roster: { title: 'Состав команды', note: 'Участники, позиции и сила команды. Глава может изменить роль, нажав на игрока.' },
  battle: { title: 'Битвы и матчи', note: 'Недельная битва начинается автоматически. Ниже — отдельные клубные матчи и вызовы.' },
  base: { title: 'Развитие базы', note: 'Общие здания улучшаются за средства казны. Доступ к строительству выдаёт глава.' },
  tasks: { title: 'Общие цели', note: 'Сыграйте клубные матчи, общайтесь и набирайте участников. Награды недели поступают в казну.' },
  chat: { title: 'Общение команды', note: 'Объявления команды и реакции участников. Публичный вызов отправляется в общий чат ASA только по кнопке публикации.' },
  manage: { title: 'Управление командой', note: 'Специалисты, казна и журнал событий. Покупками и зарплатами управляет глава.' },
  allies: { title: 'Союзы и соперники', note: 'Предлагайте другим командам союз или матч и следите за ответами.' },
};

export default function Team() {
  const navigate = useNavigate();
  const [myClub, setMyClub] = useState<MyClubData | null>(null);
  const [clubs, setClubs] = useState<ClubInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [applyTarget, setApplyTarget] = useState<ClubInfo | null>(null);
  const [successMsg, setSuccessMsg] = useState('');
  const [section, setSectionRaw] = useState<Section>(() => {
    try { const s = sessionStorage.getItem(SECTION_KEY) as Section | null; return s && SECTIONS.some(x => x.key === s) ? s : 'roster'; } catch { return 'roster'; }
  });
  const setSection = (s: Section) => { setSectionRaw(s); try { sessionStorage.setItem(SECTION_KEY, s); } catch { /* private mode */ } };
  const [showEdit, setShowEdit] = useState(false);
  const [showDeposit, setShowDeposit] = useState(false);
  const [memberTarget, setMemberTarget] = useState<Member | null>(null);
  const [showLogs, setShowLogs] = useState(false);
  const [showRating, setShowRating] = useState(false);
  const [showClubAch, setShowClubAch] = useState(false);
  const [showSalaries, setShowSalaries] = useState(false);
  const [showBuilders, setShowBuilders] = useState(false);
  const [rosterOpen, setRosterOpen] = useState(false);
  const [logs, setLogs] = useState<ClubLogItem[]>([]);
  const [leaving, setLeaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [specReload, setSpecReload] = useState(0);

  const load = () => {
    setError('');
    Promise.all([api.myClub(), api.clubs()])
      .then(([mc, cls]) => {
        setMyClub(mc.club ? mc as any : null);
        setClubs(cls);
        if (mc.club) api.clubLogs().then(setLogs).catch(() => {});
      })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  function actionDone(msg: string) {
    setSuccessMsg(msg.replace(/^[^\p{L}\p{N}«]+/u, ''));
    load();
    setSpecReload(n => n + 1);   // the specialists list shows a slot bought in the shop at once
  }

  async function deleteClub() {
    if (!deleting) { setDeleting(true); return; } // the first tap arms the button
    try { await api.clubDelete(); setDeleting(false); actionDone('Команда удалена'); }
    catch (e: any) { setError(e.message); setDeleting(false); }
  }
  async function leaveClub() {
    if (!leaving) { setLeaving(true); return; }
    try { await api.clubLeave(); setLeaving(false); actionDone('Ты вышел из команды'); }
    catch (e: any) { setError(e.message); setLeaving(false); }
  }

  const head = (
    <header className="tm7-top">
      <Link className="tm7-back" to="/play?tab=team" aria-label="Назад к разделу «Команда»" title="Назад"><ArrowLeft size={20} aria-hidden="true" /></Link>
      <div><h1>Моя команда</h1></div>
    </header>
  );
  const shell = 'tm7 team-page asa-hut';
  if (loading) return <div className={shell}>{head}<div className="tm7-panel"><p>Загружаем команду…</p></div></div>;
  if (error && !myClub) return <div className={shell}>{head}<div className="tm7-msg bad" role="alert">{error}</div><button type="button" className="tm7-btn" onClick={() => { setLoading(true); load(); }}>Повторить загрузку</button></div>;

  const club = myClub?.club;
  const isHead = !!myClub?.is_owner;
  const clubColor = club?.color || '#2f69e5';
  const hasPhoto = !!(club?.logo_photo_id && club.logo_photo_id.startsWith('data:'));
  const myRank = club ? clubs.find(c => c.id === club.id)?.rank : undefined;
  const lvl = club?.level;
  const lvlPct = lvl && lvl.next_level_xp > 0 ? Math.min(100, Math.round((lvl.avg_xp / lvl.next_level_xp) * 100)) : 100;
  const pending = (myClub?.member as any)?.pending_contract as { coins: number; months: number } | null | undefined;
  const visible = SECTIONS.filter(s => !s.headOnly || isHead);
  const current = visible.some(s => s.key === section) ? section : 'roster';

  return (
    <div className={`${shell} fade-in`}>
      {applyTarget && <ApplyModal club={applyTarget} onClose={() => setApplyTarget(null)} onApplied={msg => setSuccessMsg(msg.replace(/^[^\p{L}\p{N}«]+/u, ''))} />}
      {showEdit && myClub && <ClubEditModal club={myClub.club} onClose={() => setShowEdit(false)} onSaved={() => actionDone('Профиль команды обновлён')} />}
      {showDeposit && myClub && <DepositModal clubName={myClub.club.name} onClose={() => setShowDeposit(false)} onDone={actionDone} />}
      {memberTarget && <MemberModal member={memberTarget} onClose={() => setMemberTarget(null)} onDone={actionDone} />}
      {showSalaries && myClub && <SalariesModal members={myClub.members} onChanged={actionDone} onClose={() => setShowSalaries(false)} />}
      {showBuilders && <BaseBuilders onClose={() => setShowBuilders(false)} />}

      {head}
      {error && <div className="tm7-msg bad" role="alert" onClick={() => setError('')}><Info size={16} aria-hidden="true" /> {error}</div>}
      {successMsg && <div className="tm7-msg good" role="status" onClick={() => setSuccessMsg('')}><Check size={16} aria-hidden="true" /> {successMsg}</div>}

      {club && myClub ? (
        <>
          {/* the team: crest, name, level */}
          <section className="tm7-card" style={{ '--club': clubColor } as React.CSSProperties} aria-label="Команда">
            <div className="tm7-card-top">
              <span className="tm7-crest" style={hasPhoto ? { backgroundImage: `url(${club.logo_photo_id})` } : undefined}>
                {!hasPhoto && <ClubEmblem value={club.emblem} size={40} />}
              </span>
              <div className="tm7-id">
                <h2>{club.name}{club.tag && <small>{club.tag}</small>}</h2>
                <p>Уровень {lvl?.level ?? 1}{myRank != null ? ` · ${myRank} место` : ''} · {isHead ? 'ты глава' : `глава: ${club.owner_name}`}</p>
              </div>
              {isHead && <button type="button" className="tm7-gear" onClick={() => setShowEdit(true)} aria-label="Настройки команды" title="Настройки команды"><Settings size={20} aria-hidden="true" /></button>}
            </div>
            <div className="tm7-facts">
              <button type="button" className="tm7-fact gold" onClick={() => setShowDeposit(true)} aria-label={`Казна ${Math.round(club.treasury)} ₳. Пополнить`}>
                <span>Казна <Plus size={12} aria-hidden="true" style={{ verticalAlign: -1 }} /></span><b>{Math.round(club.treasury)} ₳</b>
              </button>
              <div className="tm7-fact"><span>Игроков</span><b>{myClub.members.length} из 22</b></div>
              <div className="tm7-fact"><span>Сила команды</span><b style={{ color: ovrCategory(club.team_ovr).color }}>{club.team_ovr}</b></div>
            </div>
            {lvl && lvl.next_level_xp > 0 && (
              <div className="tm7-level"><span>До уровня {lvl.level + 1}</span><div className="tm7-bar"><i style={{ width: `${lvlPct}%` }} /></div><span>{Math.round(lvl.avg_xp)} / {Math.round(lvl.next_level_xp)}</span></div>
            )}
          </section>

          {/* Fixed grid: every section remains in the same place on phones. */}
          <div className="tm7-tabs" role="tablist" aria-label="Разделы команды">
            {visible.map((s, index) => <button key={s.key} id={`team-tab-${s.key}`} type="button" role="tab" aria-selected={current === s.key} aria-controls="team-section" tabIndex={current === s.key ? 0 : -1}
              onClick={() => { setSection(s.key); setDeleting(false); setLeaving(false); }}
              onKeyDown={event => {
                const offset = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowDown' ? 4 : event.key === 'ArrowUp' ? -4 : 0;
                if (!offset && event.key !== 'Home' && event.key !== 'End') return;
                event.preventDefault();
                const next = event.key === 'Home' ? 0 : event.key === 'End' ? visible.length - 1 : (index + offset + visible.length) % visible.length;
                setSection(visible[next].key); document.getElementById(`team-tab-${visible[next].key}`)?.focus({ preventScroll: true });
              }}><s.icon aria-hidden="true" /><span>{s.label}</span></button>)}
          </div>

          <section id="team-section" role="tabpanel" aria-labelledby={`team-tab-${current}`}>
          <div className="tm7-section-intro"><h2>{SECTION_COPY[current].title}</h2><p>{SECTION_COPY[current].note}</p></div>

          {pending && (
            <div className="tm7-panel" style={{ marginBottom: 12 }}>
              <div className="tm7-h"><h3>Тебе предложили контракт</h3></div>
              <p>{pending.coins > 0 ? `${pending.coins} ₳ в месяц` : 'Без оплаты'} · на {pending.months} мес.</p>
              <button type="button" className="tm7-btn gold" style={{ marginTop: 10 }} onClick={async () => { try { await api.clubAcceptContract(); actionDone('Контракт подписан'); } catch (e: any) { setError(e.message); } }}>Подписать</button>
              <button type="button" className="tm7-btn line" onClick={async () => { try { await api.clubDeclineContract(); actionDone('Контракт отклонён'); } catch (e: any) { setError(e.message); } }}>Отказаться</button>
            </div>
          )}

          {current === 'roster' && (<>
            <ul className="tm7-list">
              {(rosterOpen ? myClub.members : myClub.members.slice(0, 8)).map((m, idx) => {
                const tappable = isHead && !m.is_owner;
                const body = (<>
                  <span className="tm7-no">{idx + 1}</span>
                  <span className="tm7-ava">{(m.profile_name || '?').charAt(0).toUpperCase()}</span>
                  <div>
                    <strong>{m.profile_name}</strong>
                    <small>{m.is_owner ? 'Глава команды' : m.role_label}{m.club_title_label ? ` · ${m.club_title_label.replace(/^[^\p{L}]+/u, '')}` : ''}{m.contract_type === 'paid' ? ` · ${Math.round(m.monthly_coins || 0)} ₳/мес` : ''}</small>
                  </div>
                  <b style={{ color: ovrCategory(m.ovr).color }}>{m.ovr}<small>{Math.round(m.total_xp)} XP</small></b>
                </>);
                return tappable
                  ? <li key={m.tg_id}><button type="button" className="tm7-row" onClick={() => setMemberTarget(m)} aria-label={`${m.profile_name}: изменить`}>{body}</button></li>
                  : <li key={m.tg_id} className={`tm7-row${m.is_owner ? ' head' : ''}`}>{body}</li>;
              })}
            </ul>
            {myClub.members.length > 8 && (
              <button type="button" className="tm7-btn line" onClick={() => setRosterOpen(o => !o)} aria-expanded={rosterOpen}>
                {rosterOpen ? 'Свернуть' : `Показать всех (${myClub.members.length})`} <ChevronDown size={16} aria-hidden="true" style={{ transform: rosterOpen ? 'rotate(180deg)' : undefined }} />
              </button>
            )}
            <p className="tm7-note">{isHead ? 'Нажми на игрока, чтобы сменить позицию, исключить или передать команду. ' : ''}Число справа — сила игрока, она растёт вместе с XP.</p>
            {clubs.length > 1 && (<>
              <FoldButton open={showRating} onClick={() => setShowRating(s => !s)} icon="chart" label="Рейтинг команд" count={clubs.length} />
              {showRating && (
                <ol className="tm7-list" style={{ marginTop: 6 }}>
                  {clubs.map((c, i) => (
                    <li key={c.id} className={`tm7-row${c.id === club.id ? ' me' : ''}`}>
                      <span className={`tm7-no${(c.rank ?? i + 1) === 1 ? ' first' : ''}`}>{c.rank ?? i + 1}</span>
                      <span className="tm7-crest sm" style={{ '--club': c.color || '#2f69e5' } as React.CSSProperties}><ClubEmblem value={c.emblem ?? null} size={26} /></span>
                      <div><strong>{c.name}{c.id === club.id ? ' · мы' : ''}</strong><small>уровень {c.level ?? 1} · {c.member_count} игр. · {Math.round(c.total_xp)} XP</small></div>
                      <b style={{ color: ovrCategory(c.team_ovr).color }}>{c.team_ovr}</b>
                    </li>
                  ))}
                </ol>
              )}
            </>)}
            {!isHead && (
              <button type="button" className={`tm7-btn danger${leaving ? ' armed' : ''}`} style={{ marginTop: 16 }} onClick={leaveClub}>
                <LogOut size={18} aria-hidden="true" /> {leaving ? 'Нажми ещё раз, чтобы выйти' : 'Выйти из команды'}
              </button>
            )}
          </>)}

          {current === 'battle' && (<>
            <TeamBattlePanel compact />
            <ClubStakeSection onDone={actionDone} />
            <BattleTasksBlock isMemberHint />
            <ClubBattleSection isOwner={isHead} onDone={actionDone} />
          </>)}

          {current === 'base' && (<>
            <div className="tm7-panel">
              <div className="tm7-h"><h3>База команды</h3><span className="tm7-chip blue">общая стройка</span></div>
              <p>Здания строятся из казны и помогают всей команде: каждый уровень даёт +1% к XP в битве. Строить можно вместе, в одно время — все видят изменения сразу.</p>
            </div>
            <button type="button" className="tm7-btn" onClick={() => navigate('/club-base')}><Hammer size={18} aria-hidden="true" /> Открыть базу</button>
            <button type="button" className="tm7-btn line" onClick={() => setShowBuilders(true)}><KeyRound size={18} aria-hidden="true" /> {isHead ? 'Кто может строить' : 'Посмотреть, кто может строить'}</button>
            <p className="tm7-note">{isHead ? 'Ты глава: строишь всегда и сам выбираешь, кому ещё разрешить.' : 'Строит глава команды и те, кому он разрешил.'}</p>
          </>)}

          {current === 'tasks' && (<>
            <ClubTasksSection onDone={actionDone} canClaim={!!(isHead || myClub.is_captain_or_above)} />
            {(club.achievements?.length ?? 0) > 0 && (<>
              <FoldButton open={showClubAch} onClick={() => setShowClubAch(s => !s)} icon="trophy" tone="gold" label="Достижения команды"
                count={`${club.achievements!.filter(a => a.earned).length}/${club.achievements!.length}`} />
              {showClubAch && (
                <ul className="tm7-list" style={{ marginTop: 6 }}>
                  {club.achievements!.map(a => (
                    <li key={a.key} className="tm7-row" style={a.earned ? undefined : { opacity: 0.55 }}>
                      {a.earned ? <Check size={20} color="#6fd49a" aria-hidden="true" /> : <Lock size={20} aria-hidden="true" />}
                      <div><strong style={{ color: a.earned ? '#ffd65a' : undefined }}>{a.name}</strong><small>{a.desc}</small></div>
                    </li>
                  ))}
                </ul>
              )}
            </>)}
          </>)}

          {current === 'chat' && (<>
            <AnnouncementsSection onDone={actionDone} />
            <PublicChallengeBtn onMsg={setSuccessMsg} />
            <PublicBoardSection />
          </>)}

          {current === 'manage' && (<>
            {isHead ? (<>
              <button type="button" className="tm7-btn gold" onClick={() => setShowSalaries(true)}><Wallet size={18} aria-hidden="true" /> Зарплаты игроков</button>
              <ClubShopSection onDone={actionDone} />
            </>) : <div className="tm7-msg" role="note"><Info size={16} aria-hidden="true" /> Командой управляет глава. Здесь видно, кто работает на команду и что происходило с казной.</div>}
            <SpecialistsSection isOwner={isHead} onChanged={actionDone} reloadSignal={specReload} />
            {isHead && <MarketSection onDone={actionDone} />}
            <FoldButton open={showLogs} onClick={() => setShowLogs(s => !s)} icon="clipboard" label="Журнал команды" count={logs.length} />
            {showLogs && (
              <ul className="tm7-list" style={{ marginTop: 6 }}>
                {logs.length === 0 && <li className="tm7-row"><div><small>Записей пока нет</small></div></li>}
                {logs.map(l => (
                  <li key={l.id} className="tm7-row">
                    <div><strong>{l.action_label.replace(/^[^\p{L}]+/u, '')}</strong><small>{l.actor_name}{l.comment ? ` · ${l.comment.replace(/^[^\p{L}\p{N}«]+/u, '')}` : ''}</small></div>
                    <b style={{ fontSize: 14 }}>{l.amount > 0 ? <span style={{ color: '#ffd65a' }}>+{Math.round(l.amount)} ₳</span> : null}<small>{new Date(l.created_at).toLocaleDateString('ru', { day: 'numeric', month: 'short' })}</small></b>
                  </li>
                ))}
              </ul>
            )}
            {isHead && (<>
              <button type="button" className={`tm7-btn danger${deleting ? ' armed' : ''}`} style={{ marginTop: 16 }} onClick={deleteClub}>
                <Trash2 size={18} aria-hidden="true" /> {deleting ? 'Нажми ещё раз — команда удалится навсегда' : 'Удалить команду'}
              </button>
              <p className="tm7-note">Все игроки выйдут из команды, казна не вернётся. Отменить нельзя.</p>
            </>)}
          </>)}

          {current === 'allies' && <TeamDiplomacy key={club.id} onBattles={() => setSection('battle')} />}
          </section>
        </>
      ) : (
        <>
          <div className="tm7-panel" style={{ marginBottom: 8 }}>
            <div className="tm7-h"><h3>Ты пока без команды</h3></div>
            <p>Создай свою или попросись в команду друзей. Команды сами участвуют в недельной битве и вместе строят базу.</p>
          </div>
          <ArchivedSquadNote />
          <CreateTeamCard onCreated={actionDone} />
          <div className="tm7-h"><h3>Команды атлетов</h3><span>{clubs.length}</span></div>
          {clubs.length > 0 ? (
            <ul className="tm7-list">
              {clubs.map(c => {
                const closed = c.status === 'closed' || c.status === 'invite_only';
                return (
                  <li key={c.id} className="tm7-panel">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span className="tm7-crest sm" style={{ '--club': c.color || '#2f69e5' } as React.CSSProperties}><ClubEmblem value={c.emblem ?? null} size={26} /></span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <strong style={{ display: 'block', font: "700 16px/1.15 'Oswald', sans-serif", textTransform: 'uppercase', overflowWrap: 'anywhere' }}>{c.name}</strong>
                        <p>уровень {c.level ?? 1} · {c.member_count} игроков{!!c.min_xp && c.min_xp > 0 ? ` · нужно от ${Math.round(c.min_xp)} XP` : ''}</p>
                      </div>
                    </div>
                    <button type="button" className={`tm7-btn${closed ? ' line' : ''}`} style={{ marginTop: 10 }} disabled={closed} onClick={() => !closed && setApplyTarget(c)}>
                      {c.status === 'closed' ? 'Набор закрыт' : c.status === 'invite_only' ? 'Только по приглашению' : 'Попроситься в команду'}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : <div className="tm7-panel"><p>Команд ещё нет. Создай первую!</p></div>}
        </>
      )}
    </div>
  );
}
