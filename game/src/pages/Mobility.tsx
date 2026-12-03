import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { CheckCircle2, ExternalLink, Video, X } from 'lucide-react';
import { api, type MobilityResult } from '../api/client';
import FunctionToolHeader from '../components/FunctionToolHeader';
import { StateTabs, StateTrend, stateDate, type StateView } from '../components/AthleteStateUI';
import { useWorkspaceScroll } from '../health/useWorkspaceScroll';
import './mobility.css';

const tests = [
  {key:'ankle_score',video:'ankle',label:'Голеностоп'},
  {key:'thoracic_left',video:'thoracic',label:'Грудной отдел · слева'},
  {key:'thoracic_right',video:'thoracic',label:'Грудной отдел · справа'},
  {key:'shoulder_score',video:'shoulder',label:'Плечи'},
  {key:'hip_left',video:'hip',label:'Бедро · слева'},
  {key:'hip_right',video:'hip',label:'Бедро · справа'},
  {key:'forward_flexion',video:'flexion',label:'Наклон вперёд'},
];
const scoresText = ['Боль / невозможно','Ограничено','Свободно','Полная амплитуда'];
const movements = [
  { key: 'ankle', label: 'Голеностоп' },
  { key: 'thoracic', label: 'Грудной отдел' },
  { key: 'shoulder', label: 'Плечи' },
  { key: 'hip', label: 'Бёдра' },
  { key: 'flexion', label: 'Наклон вперёд' },
];
const blank=()=>Object.fromEntries(tests.map(test=>[test.key,'']));
function VideoInstruction({videoKey,label,available,checking}:{videoKey:string;label:string;available?:boolean;checking:boolean}) {
  const [url,setUrl]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const [expanded,setExpanded]=useState(false);
  const request=useRef<AbortController|null>(null),objectUrl=useRef('');
  useEffect(()=>()=>{request.current?.abort();if(objectUrl.current)URL.revokeObjectURL(objectUrl.current);},[]);
  async function load(){
    if(request.current)return;
    const controller=new AbortController();request.current=controller;setBusy(true);setError('');
    try{
      const next=await api.mobilityVideoUrl(videoKey,controller.signal);
      if(controller.signal.aborted){URL.revokeObjectURL(next);return;}
      if(objectUrl.current)URL.revokeObjectURL(objectUrl.current);
      objectUrl.current=next;setUrl(next);setExpanded(true);
    }catch(e){if(!controller.signal.aborted)setError((e as Error).message);}
    finally{if(!controller.signal.aborted){request.current=null;setBusy(false);}}
  }
  return <div className="mobility-video">
    <div className="mobility-video-actions">
      {available===false&&!url?<span className="mobility-video-status">Видео пока не добавлено</span>:checking&&!url?<span className="mobility-video-status" role="status">Проверяем видео...</span>:<button type="button" className="health-outline" disabled={busy} aria-expanded={expanded} aria-controls={`mobility-video-${videoKey}`} onClick={()=>url&&!error?setExpanded(v=>!v):void load()}>
        {expanded&&!error?<X size={16}/>:<Video size={16}/>}{busy?'Загружаем видео...':error?'Повторить загрузку видео':expanded?'Скрыть видео':'Видео-инструкция'}
      </button>}
      {url&&<a href={url} target="_blank" rel="noopener noreferrer" title={`Открыть видео: ${label}`} aria-label={`Открыть видео: ${label}`}><ExternalLink size={17}/></a>}
    </div>
    <div id={`mobility-video-${videoKey}`} hidden={!expanded}>
      {url&&expanded&&<video src={url} controls playsInline preload="metadata" aria-label={`Видео-инструкция: ${label}`} onError={()=>setError('Видео не воспроизводится. Открой его отдельно или повтори загрузку.')}/>}
    </div>
    {error&&<p role="alert">{error}</p>}
  </div>;
}

export default function Mobility(){
  const navigate=useNavigate(),{state}=useLocation();
  const returnTo=state?.returnTo==='/routine'?'/routine':'/functions/body';
  const [view,setView]=useState<StateView>('entry'),[scores,setScores]=useState(blank);
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[result,setResult]=useState<MobilityResult|null>(null);
  const workspace = useWorkspaceScroll(view, result !== null);
  const [history,setHistory]=useState<Awaited<ReturnType<typeof api.mobilityHistory>>>([]);
  const [historyError,setHistoryError]=useState(''),[loading,setLoading]=useState(true),[retry,setRetry]=useState(0);
  const [videos,setVideos]=useState<Record<string,boolean>>({}),[videoError,setVideoError]=useState('');
  const [checkingVideos,setCheckingVideos]=useState(true);
  const lock=useRef(false);
  useEffect(()=>{let alive=true;setLoading(true);setHistoryError('');
    api.mobilityHistory().then(rows=>{if(alive)setHistory(rows);}).catch(e=>{if(alive)setHistoryError(e.message);}).finally(()=>{if(alive)setLoading(false);});
    setCheckingVideos(true);
    api.mobilityVideos().then(rows=>{if(alive){setVideos(rows);setVideoError('');}}).catch(e=>{if(alive)setVideoError(e.message);}).finally(()=>{if(alive)setCheckingVideos(false);});
    return()=>{alive=false;};
  },[retry]);
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(lock.current||result||!event.currentTarget.reportValidity())return;
    lock.current=true;setBusy(true);setError('');
    try{setResult(await api.saveMobility(Object.fromEntries(Object.entries(scores).map(([key,value])=>[key,Number(value)]))));setRetry(n=>n+1);window.dispatchEvent(new Event('asa:player-changed'));}
    catch(e){setError((e as Error).message);}finally{lock.current=false;setBusy(false);}
  }
  return <div ref={workspace} className="sport-page health-page function-measurement athlete-state-page mobility-page asa-hut hf hf-tool" data-kind="mobility">
    <FunctionToolHeader id="mobility" compact backTo={returnTo}/><StateTabs view={view} onChange={setView} disabled={busy}/>
    {view==='entry'&&<section className="sport-section">{result?<>
      <div className="state-saved-heading"><CheckCircle2 size={28}/><h2 role="status">Тест сохранён</h2></div>
      <div className="measure-score"><strong>{result.score_100}<small>/ 100</small></strong><p>{result.category}</p><small>{result.total} из 21 балла</small></div>
      {result.asymmetry&&<p className="state-result-flags">Разница между сторонами — 2 балла или больше. Обсуди результаты со специалистом.</p>}
      <dl className="mobility-breakdown">{tests.map(test=><div key={test.key}><dt>{test.label}</dt><dd><progress max={3} value={Number(scores[test.key])}/><b>{scores[test.key]} / 3</b></dd></div>)}</dl>
      <button className="state-primary" onClick={()=>setView('dynamics')}>Посмотреть динамику</button>
      <button className="state-return" onClick={()=>{setResult(null);setScores(blank());}}>Повторить тест</button>
    </>:<form className="health-form" onSubmit={submit}>
      <div className="state-section-heading"><h2>Оценка подвижности</h2><span>{Object.values(scores).filter(v=>v!=='').length} / 7</span></div>
      {videoError&&<div className="state-error" role="alert"><p>Не удалось проверить список видео: {videoError}</p><button type="button" disabled={checkingVideos} onClick={()=>setRetry(n=>n+1)}>Повторить загрузку</button></div>}
      <fieldset disabled={busy} className="mobility-tests" aria-label="Оценки подвижности">{movements.map(movement=><div className="mobility-test" key={movement.key}>
        <h3>{movement.label}</h3>
        <div className="mobility-scores">{tests.filter(test=>test.video===movement.key).map(test=><label className="state-field" key={test.key}>
          <span>{test.key.endsWith('_left')?'Слева':test.key.endsWith('_right')?'Справа':'Оценка'}</span>
          <select name={test.key} aria-label={test.label} required value={scores[test.key]} onChange={e=>{setScores(s=>({...s,[test.key]:e.target.value}));setError('');}}><option value="">Выбери оценку</option>{scoresText.map((text,n)=><option value={n} key={n}>{n} · {text}</option>)}</select>
        </label>)}</div>
        <VideoInstruction videoKey={movement.key} label={movement.label} available={videos[movement.key]} checking={checkingVideos}/>
      </div>)}</fieldset>
      {error&&<p role="alert" className="state-error">{error}</p>}
      <div className="health-actions"><button className="state-primary" disabled={busy}>{busy?'Сохраняем...':'Получить результат'}</button></div>
      <details className="health-guide"><summary>О тесте</summary><p>Оцени каждое движение от 0 до 3. Это дневник подвижности, а не диагностика. При боли остановись; не увеличивай амплитуду ради результата.</p></details>
    </form>}</section>}
    {view!=='entry'&&<section className="sport-section"><div className="state-section-heading"><h2>{view==='dynamics'?'Динамика мобильности':'История тестов'}</h2><span>Последние {history.length}</span></div>
      {loading?<p role="status">Загружаем тесты...</p>:historyError?<div className="state-error" role="alert"><p>{historyError}</p><button onClick={()=>setRetry(n=>n+1)}>Повторить загрузку</button></div>:view==='dynamics'?<StateTrend series={[{label:'Мобильность',unit:'/ 100',points:[...history].reverse().map(row=>({day:row.date,value:row.score_100}))}]}/>:history.length?<div className="health-records">{history.map((row,i)=><article className="health-record" key={row.date+i}><header><time>{stateDate(row.date)}</time><b>{row.score_100} / 100</b></header><p>{row.category}</p></article>)}</div>:<div className="state-empty"><h2>Пока нет тестов</h2></div>}
    </section>}
    <button className="state-return" onClick={()=>navigate(returnTo)}>{returnTo==='/routine'?'Вернуться к рутине':'Тело и сила'}</button>
  </div>;
}
