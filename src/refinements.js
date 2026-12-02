// Presentation navigation keeps the active player's state available in the demo admin.
const priorStudioTab=studioTab,priorLeaveRunner=leaveRunner,priorAdmin=renderAdmin;
studioTab=function(mode){if(mode==='admin'&&qaRunning){closeModal();studioMode='admin';$('.workspace').hidden=true;$('#hub').hidden=false;updateStudioTabs();renderAdmin();return}priorStudioTab(mode)};
leaveRunner=function(){priorLeaveRunner();history.replaceState(null,'','#'+current)};
renderAdmin=function(){priorAdmin();if(qaRunning)$('#hub').insertAdjacentHTML('afterbegin',`<div class="qa-reset-bar"><span>Данные шага: <b>${esc(qaItem().name)}</b></span>${workButton('Вернуться к показу','qa-return','','tiny')}</div>`)};
const priorHub=renderTestingHub;
renderTestingHub=function(){let custom=demoSets.findIndex(x=>x.id==='custom'),item=custom>=0?demoSets.splice(custom,1)[0]:null;priorHub();if(item)demoSets.splice(custom,0,item)};
const priorSeed=seedQA;
seedQA=function(item){baselineMode=false;priorSeed(item);if(!['1','2'].includes(item.screen)){s.stageNumber=3;if(!s.stageClosed)s.history=seedHistory().slice(0,2);else{s.stageId='history-3';}persist();render();if(item.state==='payment-error')handleAction('checkout','');if(item.seed==='level-up')showLevelCelebration()}};
const priorAction=handleAction;
handleAction=async function(a,v,el){
 if(a==='qa-return'){studioMode='testing';$('#hub').hidden=true;$('.workspace').hidden=false;updateStudioTabs();render();return}
 if(a==='admin-preview'&&qaRunning){studioMode='testing';$('#hub').hidden=true;$('.workspace').hidden=false;state='normal';navigate('4');return}
 if(a==='video'){const t=currentTask();modal(`<div class="eyebrow">УРОК · ${esc(t.duration)}</div><h2>${esc(t.label)}</h2><div class="video-demo"><span class="demo-label">Демо-превью</span><button class="play" data-action="play-demo" aria-label="Воспроизвести демо">${icon('play',22)}</button><span class="timeline"><i></i></span></div><p>Здесь будет видео ASA. В ТЗ ссылка на сам урок не приложена.</p><div class="card"><b>Что сделать</b><p>${esc(t.action)}</p><b>На что смотреть</b><p>${esc(t.focus)}</p></div>${actionBtn('К заданию','close-modal')}`,'video');return}
 if(a==='offer-type'){s.lastCommercial=0;s.activeOffer=null;s.hiddenOffers[v]=0}
 if(a==='go'&&v==='10')nextRoute=s.testResult>=s.baseline?1:0;
 await priorAction(a,v,el);
};
const priorValidate=validateVideo;
validateVideo=function(file){if(currentTask().type!=='body')return priorValidate(file);pendingFile=null;const out=$('#upload-preview');if(!file)return;if(!file.type.startsWith('image/')||file.size>20*1024*1024){out.innerHTML='<p class="error-text">Выбери изображение до 20 МБ.</p>';return}if(videoUrl)URL.revokeObjectURL(videoUrl);videoUrl=URL.createObjectURL(file);pendingFile=file;out.innerHTML=`<img src="${videoUrl}" alt="Выбранное подтверждение" style="max-height:180px;max-width:100%;border-radius:12px"><p class="privacy-note">${esc(file.name)} · локальный предпросмотр</p>${actionBtn('Подтвердить фото · +20 XP','confirm-video')}`};
const priorModal=openModal;
openModal=function(id){priorModal(id);if(id==='5'&&currentTask().type==='body'){$('#modal-root .sheet > p')?.replaceChildren(document.createTextNode('Добавь фотографию выполненного действия. За подтверждение начисляется 20 XP.'));const note=$('#modal-root .privacy-note');if(note)note.textContent='Фото показывается локально и не отправляется на сервер. Лимит: 20 МБ.';$('#modal-root .banner').textContent='Фото необязательно. Задание засчитается и без подтверждения.'}};
const priorSignals=evaluateSignals;
evaluateSignals=function(){let type=priorSignals();if(type==='fatigue'&&s.lightDismiss>Date.now())return null;const d=s.signalDismiss?.[type];return d&&(d.until>Date.now()||d.count>=3)?null:type};
nextStage=function(){const rec=s.testResult>=s.baseline?1:0;return page(`${pill('ПРОДОЛЖАЕМ РАСТИ','blue')}<h1 style="margin-top:18px">Какой следующий<br>шаг сделаем?</h1><p class="subtitle">${rec?'Усилим слабую зону из анкеты.':'Продолжим развивать то, что уже получается.'}<br>Новый этап входит в подписку.</p><div class="options">${routes.map((t,i)=>`<button class="option ${nextRoute===i?'selected':''}" data-action="next-route" data-value="${i}"><div>${i===rec?pill('Рекомендуем','blue')+'<div class="gap"></div>':''}<b>${t}</b><small>${['Хоккей · следующий уровень','Физика · слабая зона из анкеты','Тело · под фазу сезона'][i]}</small></div><span class="radio">${nextRoute===i?icon('check',12):''}</span></button>`).join('')}</div>${actionBtn('Начать этап','start-next')}<p class="button-note">4 недели · 15 минут в день</p>`)};views['10']=nextStage;
offerCard=function(){if(s.hiddenOffers[offerType]>Date.now()||s.offerHidden>Date.now())return '';if(s.lastCommercial&&Date.now()-s.lastCommercial<7*86400000&&s.activeOffer!==offerType)return '';if(s.activeOffer!==offerType){s.lastCommercial=Date.now();s.activeOffer=offerType;persist()}return oldOfferCard()};
pricing=basePricing;views['3']=pricing;
const priorRender=render;
render=function(){priorRender();if(current==='3'&&s.lifetimePlaces===0){$('#app [data-action="plan"][data-value="2"]')?.remove();if(s.plan===2){s.plan=1;$('#app [data-action="plan"][data-value="1"]')?.classList.add('selected');persist()}}};
document.addEventListener('submit',e=>{if(e.target.id==='admin-task-editor')e.preventDefault()});
