// ASA visual layer: brand icons, material art and progress visuals. Product build only, loaded last.
Object.assign(paths,{
  puck:'M3 9c0-1.7 4-3 9-3s9 1.3 9 3v5c0 1.7-4 3-9 3s-9-1.3-9-3V9Zm0 0c0 1.7 4 3 9 3s9-1.3 9-3',
  skate:'M5 3h5v6l6 2.5c2 .8 3 2 3 3.8V16H5V3Zm-2 17h16.5a1.5 1.5 0 0 0 1.5-1.5M5 7h3',
  moon:'M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z',
  stick:'M4 2l7.5 15H19a2 2 0 0 1 0 4h-8.6a2 2 0 0 1-1.8-1.2L2.2 3',
  cup:paths.trophy
});
const designMaterialIcons=['skate','target','bolt','video','moon','fire'];
const designTaskCovers={physics:2,mind:5,body:4};
const designMaterialCards=materialCards;
materialCards=function(query='',saved=false){
  const q=query.trim().toLocaleLowerCase('ru');
  const list=materials.map((x,i)=>({x,i})).filter(({x,i})=>(!saved||s.saved.includes(i))&&x.join(' ').toLocaleLowerCase('ru').includes(q));
  if(!list.length)return designMaterialCards(query,saved);
  return list.map(({x,i})=>`<button class="card search-card" data-action="material" data-value="${i}"><span class="search-img" aria-hidden="true" style="--cover:var(--cover-${i})"><span class="cover-icon">${icon(designMaterialIcons[i]||'book',18)}</span></span><span class="search-copy"><span class="search-tag">${esc(x[1])}</span><h3>${esc(x[0])}</h3><small>${icon('clock',13)} ${esc(x[2])}</small><span class="material-status">${s.saved.includes(i)?icon('book',13)+' В сохранённом':'Скоро в библиотеке'}</span></span></button>`).join('');
};
function designRing(value,max){
  const r=22,c=+(2*Math.PI*r).toFixed(2),p=Math.max(0,Math.min(1,value/max));
  return `<span class="progress-ring" role="img" aria-label="Выполнено ${value} из ${max}"><svg viewBox="0 0 52 52" width="60" height="60"><circle class="ring-bg" cx="26" cy="26" r="${r}"/><circle class="ring-fg" cx="26" cy="26" r="${r}" stroke-dasharray="${c}" stroke-dashoffset="${(c*(1-p)).toFixed(2)}"/></svg><b>${Math.round(p*100)}%</b></span>`;
}
const designMetricIcons={'Выполнено заданий':'check','Общий опыт':'bolt','Дней подряд':'fire','Закрыто этапов':'trophy'};
function designDecorate(){
  const root=$('#app');if(!root)return;
  const hero=root.querySelector('.dashboard .hero'),cover=designTaskCovers[s.taskType];
  if(hero&&cover!=null)hero.style.setProperty('--hero-art',`var(--cover-${cover})`);
  const xp=root.querySelector('.dashboard-heading>.pill');
  if(xp&&!xp.classList.contains('xp-badge')){xp.classList.add('xp-badge');xp.insertAdjacentHTML('afterbegin',icon('bolt',14));}
  const welcomeButton=root.querySelector('.welcome-hero .primary');
  if(welcomeButton&&!root.querySelector('.hero-chips'))welcomeButton.insertAdjacentHTML('beforebegin',`<div class="hero-chips">${[['calendar','4 недели'],['target','16 заданий'],['clock','Свой темп']].map(([ic,t])=>`<span>${icon(ic,14)}${t}</span>`).join('')}</div>`);
  if(['8','10'].includes(current)){
    const summary=root.querySelector('.route-summary>svg:first-child');
    if(summary)summary.outerHTML=designRing(routeCount(),16);
  }
  const banner=root.querySelector('.profile-banner');
  if(banner&&!root.querySelector('.profile-stats')){
    banner.insertAdjacentHTML('afterend',`<div class="profile-stats">${[['bolt',s.xp.toLocaleString('ru-RU'),'XP'],['fire',s.streak,'дней подряд'],['check',Object.keys(s.completed).length,'заданий']].map(([ic,v,l])=>`<div>${icon(ic,18)}<b>${esc(v)}</b><span>${l}</span></div>`).join('')}</div>`);
  }
  root.querySelectorAll('.metric').forEach(metric=>{
    const label=metric.querySelector('span')?.textContent,ic=designMetricIcons[label];
    if(ic&&!metric.querySelector('.metric-icon'))metric.insertAdjacentHTML('afterbegin',`<i class="metric-icon">${icon(ic,18)}</i>`);
  });
  root.querySelectorAll('svg').forEach(svg=>{svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');});
}
const designRender=render;
render=function(){designRender();designDecorate();};
const designAction=handleAction;
handleAction=async function(action,value,element){
  await designAction(action,value,element);
  if(action!=='material'&&action!=='video')return;
  const sheet=$('#modal-root .sheet'),i=action==='material'?Number(value):0;
  if(sheet&&!sheet.querySelector('.sheet-cover'))sheet.querySelector('.eyebrow')?.insertAdjacentHTML('beforebegin',`<div class="sheet-cover" style="--cover:var(--cover-${i})" aria-hidden="true"><span>${icon(designMaterialIcons[i]||'play',24)}</span></div>`);
};
render();
