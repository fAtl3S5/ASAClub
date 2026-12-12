import { lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, RefreshCw, ShieldCheck } from 'lucide-react';
import { clubApi, type ClubSettings } from '../api/hockey';
import { ClubEditor } from './HockeyClub';
import { HockeyClubContext } from './hockeyClubContext';
import { HockeyStory } from '../story/HockeyStory';
import { isForceStory, loadStory, setForceStory, shouldResumeStory, storyUidFromTelegram } from '../story/storage';
import '../cardgame.css';
import '../hockey-fonts.css';
import '../hockey.css';
import '../hockey-hut.css';
import '../hm7-shell.css';
import './hockey-club-gate.css';

import { getInitData } from '../api/client';
import { read as readSeason } from '../season/office';
const CareerBridge = lazy(() => import('../season/CareerBridge'));
// A club is registered partway through the story. A clean device cannot
// infer completion from the existence of a club. Check the signed account first.
async function needsDebut(uid: string) {
  if (!/^\d+$/.test(uid) || readSeason(uid) || loadStory(uid).status !== 'idle') return false;
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 3500);
  try {
    const auth = getInitData();
    if (!auth) return false;
    const res = await fetch('/api/club/season?entry=1', {
      headers: { 'X-Init-Data': auth }, cache: 'no-store', signal: controller.signal,
    });
    return res.ok && (await res.json()).resume === true;
  } catch {
    // Existing clubs remain usable during a temporary save service outage.
    return false;
  } finally { clearTimeout(timeout); }
}
type Entry = 'story' | 'editor' | 'play' | 'career';
function pickEntry(clubCreated: boolean, forceStoryQuery: boolean, career: boolean): Entry {
  const uid = storyUidFromTelegram();
  const save = loadStory(uid);
  // Active in-manager mission must mount Outlet (/house, /locker, tabs) — never the VN shell.
  if (save.status === 'mission') {
    return clubCreated ? 'play' : 'editor';
  }
  if (career) return 'career';
  // The comic entry works for existing clubs too; opening it never resets club data.
  if (forceStoryQuery || isForceStory(uid)) {
    if (!clubCreated) setForceStory(uid, false);
    return 'story';
  }
  const season = readSeason(uid);
  if ((!clubCreated && save.status === 'idle') || (season?.resume && !season.career && season.phase !== 'end')) return 'career';
  // Unfinished story always resumes on the last saved scene — before or after club create.
  if (shouldResumeStory(save, clubCreated)) return 'story';
  if (clubCreated) return 'play';
  return 'editor';
}

/** Route boundary: no manager screen or its requests mount before a team exists. */
export default function HockeyClubGate() {
  const [club, setClub] = useState<ClubSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [debut, setDebut] = useState(false);
  const [entry, setEntry] = useState<Entry | null>(null);
  const generation = useRef(0), alive = useRef(true);
  const navigate = useNavigate();
  const location = useLocation();
  const [search] = useSearchParams();
  const forceStoryQuery = search.get('story') === '1';
  const career = search.get('career') === '1';
  const checkClub = useCallback(async () => {
    const current = ++generation.current;
    setLoading(true); setError('');
    try {
      // A cached team is display data, never proof that this account has created one.
      const result = await clubApi.get({ allowCached: false });
      const resume = result.created && await needsDebut(storyUidFromTelegram());
      if (alive.current && current === generation.current) {
        setDebut(!!resume);
        setClub(result);
      }
    } catch (e) {
      if (alive.current && current === generation.current) setError(e instanceof Error ? e.message : 'Не удалось загрузить команду.');
    } finally { if (alive.current && current === generation.current) setLoading(false); }
  }, []);
  useEffect(() => {
    alive.current = true; void checkClub();
    return () => { alive.current = false; generation.current += 1; };
  }, [checkClub]);

  // Re-pick story vs play when URL or mission status changes (mission start/return).
  useEffect(() => {
    if (!club || loading || error) return;
    setEntry(pickEntry(!!club.created, forceStoryQuery, career || (debut && !forceStoryQuery)));
  }, [club, loading, error, forceStoryQuery, career, debut, location.pathname, location.search]);

  const refreshClub = useCallback(async () => {
    const current = ++generation.current;
    const result = await clubApi.get({ allowCached: false });
    if (alive.current && current === generation.current) setClub(result);
  }, []);
  const value = useMemo(() => club ? { club, refreshClub } : null, [club, refreshClub]);
  const created = (saved: ClubSettings) => {
    if (!alive.current) return;
    generation.current += 1;
    setDebut(false); setClub(saved); setError(''); setLoading(false); setEntry('play');
    // First-time players always start at their team; a stale deep link must not jump into a purchase.
    navigate('/cardgame?tab=play', { replace: true });
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  if (club?.created && value && entry === 'play') {
    return <HockeyClubContext.Provider value={value}><Outlet /></HockeyClubContext.Provider>;
  }

  if (!loading && !error && club && entry === 'career') {
    return <CareerBridge initial={club} uid={storyUidFromTelegram()} done={created} />;
  }

  if (!loading && !error && club && entry === 'story') {
    return (
      <HockeyStory
        uid={storyUidFromTelegram()}
        initialClub={club}
        onSkipToEditor={() => setEntry('editor')}
        onMissionStart={(confirmedClub) => {
          setClub(confirmedClub);
          setEntry('play');
        }}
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
