import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useBack } from '../lib/back';
import { useShellPlayer } from '../components/ShellPlayer';
import { ArrowLeft, Check, Flame, Hand, Sparkles, Trophy, Utensils } from 'lucide-react';
import { crystalApi } from '../api/hockey';
import { shopCollection, type PetLeaderboardEntry } from '../api/shopCollection';
import { XpGem } from '../components/home/StatIcons';
import CompanionArt from '../components/shop/CompanionArt';
import { useProfileAppearance, type ProfileAppearanceData } from '../components/shop/ProfileAppearance';
import '../asa-hut-theme.css';
import '../hut-rewards.css';
import './materials.css';
import './companion.css';
import '../hm7-hub.css';

// What each level of the companion gives: the ladder of titles and the perks that unlock on the way.
const PERKS: { level: number; text: string }[] = [
  { level: 2, text: 'Звание «Друг» в карточке и в рейтинге компаньонов' },
  { level: 3, text: 'Новый трюк при тапе по компаньону' },
  { level: 5, text: 'Звание «Напарник», рамка уровня на Главной' },
  { level: 7, text: 'Компаньон приносит +5 ₳ к ежедневному чек-ину' },
  { level: 10, text: 'Звание «Ветеран», золотая миска бесплатно' },
  { level: 15, text: 'Звание «Легенда», аура вокруг компаньона' },
];
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, ch => { const r = Math.random() * 16 | 0; return (ch === 'x' ? r : (r & 3) | 8).toString(16); }));

type Mood = 'happy' | 'calm' | 'wait';
/** Mood: what the server says about feeding, lifted one step when the athlete keeps a series of 3 days or more. */
function moodOf(pet: ProfileAppearanceData, streak: number): Mood {
  if (pet.pet_mood === 'рад') return 'happy';
  if (pet.pet_mood === 'ждёт внимания') return streak >= 3 ? 'calm' : 'wait';
  return streak >= 3 ? 'happy' : 'calm';
}
const MOOD_WORD: Record<Mood, string> = { happy: 'рад', calm: 'спокоен', wait: 'ждёт тебя' };
function phrase(mood: Mood, pet: ProfileAppearanceData, streak: number): string {
  if (pet.pet_can_feed && mood === 'wait') return 'Я проголодался. Покормишь?';
  if (pet.pet_can_feed) return streak >= 3 ? `Ты ${streak} дн. подряд в деле! Я горжусь. Пора перекусить.` : 'Привет! Пора перекусить.';
  if (streak >= 3) return `${streak} дн. подряд! Так держать, я рядом.`;
  return mood === 'happy' ? 'Спасибо, было вкусно! Погладь меня.' : 'Я сыт. Заходи завтра, и не пропускай рутину.';
}

export default function Companion() {
  const { appearance: initial } = useProfileAppearance();
  const player = useShellPlayer();
  const goBack = useBack('/home');
  const [pet, setPet] = useState<ProfileAppearanceData | null>(null);
  const [crystals, setCrystals] = useState<number | null>(null);
  const [board, setBoard] = useState<PetLeaderboardEntry[]>([]);
  const [busy, setBusy] = useState<'feed' | 'boost' | null>(null);
  const [error, setError] = useState('');
  const [flash, setFlash] = useState('');
  const [trick, setTrick] = useState(0);
  const [act, setAct] = useState<'feed' | 'celebrate' | 'signature' | 'pet' | 'wave' | 'hop'>('signature');
  const [levelUp, setLevelUp] = useState(0);
  const taps = useRef(0);
  useEffect(() => { if (initial) setPet(initial); }, [initial]);
  useEffect(() => {
    crystalApi.get().then(d => setCrystals(d.balance)).catch(() => setCrystals(null));
    shopCollection.petLeaderboard().then(setBoard).catch(() => setBoard([]));
  }, []);
  const play = (next: typeof act) => { setAct(next); setTrick(t => t + 1); };

  const feed = async () => {
    if (busy || !pet?.pet_can_feed) return;
    setBusy('feed'); setError(''); setFlash('');
    try {
      const before = pet.pet_bond_level;
      const r = await shopCollection.feedPet(pet.pet_key ?? undefined);
      const next = r.appearance as ProfileAppearanceData;
      setPet(next); setFlash(next.pet_bond_level > before ? `Новый уровень: ${next.pet_bond_level}!` : '+10 к дружбе');
      if (next.pet_bond_level > before) setLevelUp(n => n + 1);
      play('feed');
    }
    catch (e) { setError(e instanceof Error ? e.message : 'Не получилось покормить'); }
    finally { setBusy(null); }
  };
  const boost = async () => {
    if (busy || !pet) return;
    setBusy('boost'); setError(''); setFlash('');
    try {
      const r = await shopCollection.boostPet(uuid(), pet.pet_key ?? undefined);
      setPet(r.appearance as ProfileAppearanceData); setCrystals(r.crystals);
      window.dispatchEvent(new Event('asa:crystals-changed'));
      setFlash(`Новый уровень: ${r.appearance.pet_bond_level}!`); setLevelUp(n => n + 1); play('celebrate');
    } catch (e) { setError(e instanceof Error ? e.message : 'Не получилось улучшить'); }
    finally { setBusy(null); }
  };
  // a tap: the companion answers with a different move each time; from level 3 the own trick joins the round
  const tap = () => {
    const round: (typeof act)[] = (pet?.pet_bond_level ?? 0) >= 3 ? ['wave', 'hop', 'signature'] : ['wave', 'hop'];
    play(round[taps.current++ % round.length]);
  };

  const level = pet?.pet_bond_level ?? 0;
  const pct = pet ? Math.min(100, Math.round(pet.pet_level_xp / Math.max(1, pet.pet_next_level_xp) * 100)) : 0;
  const cost = pet?.pet_boost_cost ?? 2;
  const canBoost = !!pet && crystals !== null && crystals >= cost;
  const streak = player?.user?.streak_days ?? 0;
  const mood: Mood = pet ? moodOf(pet, streak) : 'calm';
  const nextPerk = PERKS.find(p => p.level > level);

  return <div className="store-page asa-hut hr-page hr-shop companion-page h7 h7-pet">
    <header className="h7-head">
      <button type="button" className="h7-round" onClick={goBack} aria-label="Назад" title="Назад"><ArrowLeft size={20} aria-hidden="true" /></button>
      <div className="h7-head-copy"><span>Компаньон</span><b>{pet?.pet_owned ? pet.pet_name || 'Мой друг' : 'Мой друг'}</b></div>
      {crystals !== null && <span className="h7-chip"><XpGem size={18} /><b>{crystals}</b></span>}
    </header>
    {error && <p className="h7-error" role="alert">{error}</p>}
    {!pet && !error && <p className="h7-quest-note" role="status">Зовём компаньона…</p>}

    {pet && !pet.pet_owned && (
      <section className="h7-empty">
        <b>Компаньона пока нет</b>
        <p>Выбери друга в магазине. Он живёт на Главной, радуется твоим тренировкам и растёт, когда ты его кормишь.</p>
        <Link to="/shop?tab=pet" className="h7-btn gold">Выбрать компаньона</Link>
      </section>
    )}

    {pet && pet.pet_owned && (
      <>
        <section className="h7-pet-stage" data-mood={mood}>
          <i className="h7-pet-light" aria-hidden="true" />
          <p className="h7-pet-say" aria-live="polite" key={flash || mood}>{flash || phrase(mood, pet, streak)}</p>
          <div className="h7-pet-actor" key={levelUp} data-levelup={levelUp > 0 || undefined}>
            <CompanionArt petKey={pet.pet_key} skinKey={pet.pet_skin_key} accessoryKey={pet.pet_accessory_key} bowlKey={pet.pet_bowl_key} stageKey={pet.pet_stage_key}
              action={trick ? act : null} actionToken={trick} mood={mood} lively look={level >= 15 ? { aura: 'glow' } : undefined}
              label={`Компаньон ${pet.pet_name ?? ''}`} onInteract={tap} />
          </div>
          <div className="h7-pet-info">
            <span className="h7-pet-level"><b>Уровень {level}</b><i>{pet.pet_title}</i><em data-mood={mood}>{MOOD_WORD[mood]}</em></span>
            <span className="h7-bar gold" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="До следующего уровня"><i style={{ width: `${pct}%` }} /></span>
            <small>Дружба: {pet.pet_level_xp} из {pet.pet_next_level_xp} до уровня {level + 1}{streak > 0 && <span className="h7-pet-streak"><Flame size={13} aria-hidden="true" />{streak} дн. подряд</span>}</small>
          </div>
        </section>

        <section className="h7-pet-actions">
          <button type="button" className="h7-btn" disabled={busy !== null || !pet.pet_can_feed} onClick={() => void feed()}>
            {pet.pet_can_feed ? <Utensils size={18} aria-hidden="true" /> : <Check size={18} aria-hidden="true" />}{pet.pet_can_feed ? (busy === 'feed' ? 'Кормим…' : 'Покормить') : 'Сыт до завтра'}
          </button>
          <button type="button" className="h7-btn line" onClick={() => play('pet')}><Hand size={18} aria-hidden="true" />Погладить</button>
          <button type="button" className="h7-btn gold h7-pet-boost" disabled={busy !== null || !canBoost} onClick={() => void boost()}>
            <XpGem size={18} />{busy === 'boost' ? 'Улучшаем…' : `Поднять до уровня ${level + 1}`}<span className="h7-price">{cost} ◆</span>
          </button>
        </section>
        <p className="h7-quest-note">Кормить можно раз в день: +10 к дружбе. {!canBoost && crystals !== null ? <>Для улучшения нужно {cost} ◆, у тебя {crystals}. <Link className="h7-inline-link" to="/crystals">Где взять кристаллы</Link></> : 'За кристаллы уровень растёт сразу.'}</p>

        <details className="h7-details" open={!!nextPerk}>
          <summary><span><Sparkles size={16} aria-hidden="true" /> Что даёт уровень</span><small>{nextPerk ? `дальше: уровень ${nextPerk.level}` : 'всё открыто'}</small></summary>
          <ul className="h7-perks">
            {PERKS.map(p => <li key={p.level} className={level >= p.level ? 'got' : p === nextPerk ? 'next' : undefined}><b>{p.level}</b><span>{p.text}</span>{level >= p.level && <Check size={16} aria-hidden="true" />}</li>)}
          </ul>
        </details>

        <details className="h7-details">
          <summary><span><Trophy size={16} aria-hidden="true" /> Рейтинг компаньонов</span><small>{board.length ? `топ ${Math.min(10, board.length)}` : 'пока пусто'}</small></summary>
          {board.length === 0 && <p className="h7-quest-note h7-pad">Покорми компаньона, и он появится в рейтинге.</p>}
          <ol className="h7-board">
            {board.slice(0, 10).map(r => <li key={r.user_id}><b>{r.rank}</b><span>{r.pet_name || r.athlete_name}<small>{r.athlete_name}</small></span><em>ур. {r.level}</em></li>)}
          </ol>
        </details>
      </>
    )}
  </div>;
}
