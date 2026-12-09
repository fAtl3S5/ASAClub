import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import { ArrowLeft, RefreshCw, ShieldCheck } from 'lucide-react';
import { clubApi, type ClubSettings } from '../api/hockey';
import { ClubEditor } from './HockeyClub';
import { HockeyClubContext } from './hockeyClubContext';
import { HockeyStory } from '../story/HockeyStory';
import { HockeyStoryAdminReset } from './HockeyStoryAdminReset';
import { isForceStory, loadStory, setForceStory } from '../story/storage';
import '../cardgame.css';
import '../hockey-fonts.css';
import '../hockey.css';
import '../hockey-hut.css';
import '../hm7-shell.css';
import './hockey-club-gate.css';

function storyUid() {
  try {
    const tg = (window as unknown as { Telegram?: { WebApp?: { initDataUnsafe?: { user?: { id?: number } } } } }).Telegram?.WebApp;
    const id = tg?.initDataUnsafe?.user?.id;
    return id ? String(id) : 'guest';
  } catch {
    return 'guest';
  }
}

function pickEntry(clubCreated: boolean): 'story' | 'editor' | 'play' {
  const uid = storyUid();
  // Admin «сюжет заново»: open VN even if the club row still exists (backend wipe pending).
  if (isForceStory(uid)) {
    if (!clubCreated) setForceStory(uid, false);
    return 'story';
  }
  if (clubCreated) {
    const save = loadStory(uid);
    // Resume VN only if club was made inside an unfinished story run.
    if (save.status === 'playing' && save.clubName) return 'story';
    return 'play';
  }
  const save = loadStory(uid);
  return save.status === 'skipped' ? 'editor' : 'story';
}

/** Route boundary: no manager screen or its requests mount before a team exists. */
export default function HockeyClubGate() {
  const [club, setClub] = useState<ClubSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [entry, setEntry] = useState<'story' | 'editor' | 'play' | null>(null);
  const generation = useRef(0), alive = useRef(true);
  const navigate = useNavigate();
  const checkClub = useCallback(async () => {
    const current = ++generation.current;
    setLoading(true); setError('');
    try {
      // A cached team is display data, never proof that this account has created one.
      const result = await clubApi.get({ allowCached: false });
      if (alive.current && current === generation.current) {
        setClub(result);
        setEntry((prev) => prev ?? pickEntry(!!result.created));
      }
    } catch (e) {
      if (alive.current && current === generation.current) setError(e instanceof Error ? e.message : 'Не удалось загрузить команду.');
    } finally { if (alive.current && current === generation.current) setLoading(false); }
  }, []);
  useEffect(() => {
    alive.current = true; void checkClub();
    return () => { alive.current = false; generation.current += 1; };
  }, [checkClub]);
  const refreshClub = useCallback(async () => {
    const current = ++generation.current;
    const result = await clubApi.get({ allowCached: false });
    if (alive.current && current === generation.current) setClub(result);
  }, []);
  const value = useMemo(() => club ? { club, refreshClub } : null, [club, refreshClub]);
  const created = (saved: ClubSettings) => {
    if (!alive.current) return;
    generation.current += 1;
    setClub(saved); setError(''); setLoading(false); setEntry('play');
    // First-time players always start at their team; a stale deep link must not jump into a purchase.
    navigate('/cardgame?tab=play', { replace: true });
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  if (club?.created && value && entry === 'play') {
    return (
      <HockeyClubContext.Provider value={value}>
        <HockeyStoryAdminReset uid={storyUid()} />
        <Outlet />
      </HockeyClubContext.Provider>
    );
  }

  if (!loading && !error && club && entry === 'story') {
    return (
      <HockeyStory
        uid={storyUid()}
        initialClub={club}
        onSkipToEditor={() => setEntry('editor')}
        onComplete={(saved) => {
          if (saved?.created) created(saved);
          else if (club.created) created(club);
          else setEntry('editor');
        }}
      />
    );
  }

  return <div className="cg-page hut-page hm-club-gate">
    <div className="hk-root hut hm7">
      <header className="hm-club-gate-head">
        <Link to="/play" aria-label="Назад к играм"><ArrowLeft size={20} aria-hidden="true" /></Link>
        <span>Хоккейный менеджер<small>Твоя команда. Твоя история.</small></span>
      </header>
      {loading || error || !club || !entry ? <section className="hm-club-gate-state" aria-label="Вход в хоккейный менеджер">
        <ShieldCheck size={38} aria-hidden="true" />
        <h1>{loading ? 'Открываем твой клуб' : 'Не удалось загрузить команду'}</h1>
        <p role={error ? 'alert' : 'status'}>{error || 'Проверяем данные команды…'}</p>
        {error && <button type="button" onClick={() => void checkClub()}><RefreshCw size={17} aria-hidden="true" />Попробовать снова</button>}
      </section> : <div className="hm-club-gate-editor">
        <p className="hm-club-gate-intro"><ShieldCheck size={19} aria-hidden="true" /><span>Сначала создай свою команду. Затем откроются состав, матчи, город и магазин.</span></p>
        <ClubEditor initialClub={club} onCreated={created} />
      </div>}
    </div>
  </div>;
}
