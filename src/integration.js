const baseHandleAction=handleAction,baseRender=render,baseMorning=morning,basePricing=pricing;
morning=function(){return baseMorning().replace('Старт дня','Старт дня')};
pricing=function(){let html=basePricing();if(s.lifetimePlaces===0)html=html.replace(/<button class="option[^]*?data-value="2"[^]*?<\/button>/g,m=>m.includes('Навсегда')?'':m);return html};
// Restore questionnaire substep on its own back button and keep text drafts when choices change.
function captureDrafts(){if(current==='7'){s.checkDraft=$('#improved')?.value||s.checkDraft||'';s.coachDraft=$('#coach-question')?.value||s.coachDraft||'';s.painDraft=$('#pain-detail')?.value||s.painDraft||''}if(current==='settings'){s.profileDraft={name:$('#profile-name')?.value,nickname:$('#nickname')?.value,parent:$('#parent-contact')?.value}}}
render=function(){enhanceState();baseRender();if(current==='7'){$('#coach-question').value=s.coachDraft||'';if($('#pain-detail'))$('#pain-detail').value=s.painDraft||''}if(current==='settings'&&s.profileDraft){$('#profile-name').value=s.profileDraft.name||s.name;$('#nickname').value=s.profileDraft.nickname||s.nickname;$('#parent-contact').value=s.profileDraft.parent||s.parent}if(current==='profile')$('#app').innerHTML=$('#app').innerHTML.replace('Юниор I',levelNames[levelIndex()]);if(qaRunning)renderRunner();else{$('.nav-heading').innerHTML='<span>ЭКРАНЫ ПРИЛОЖЕНИЯ</span><span>23</span>';if(current==='4')$('#inspect-links').insertAdjacentHTML('beforeend',`<div class="section-title"><h3>Тип задания для показа</h3></div><div class="chip-group">${[['hockey','Хоккей'],['physics','Физика'],['mind','Голова'],['body','Тело']].map(([v,t])=>workButton(t,'task-type',v,'chip')).join('')}</div>`)}updateStudioTabs();};
handleAction=async function(a,v,el){
 if(a==='studio-tab'){studioTab(v);return}
 if(a==='qa-start'){startQA(v);return}
 if(a==='qa-open'){let set=qaMain.some(x=>x.key===v)?'full':qaErrors.some(x=>x.key===v)?'errors':'custom';if(set==='custom'){let found=demoSets.find(x=>x.id==='custom');if(!found){found={id:'custom',name:'Отдельный сценарий',keys:[v]};demoSets.push(found)}else found.keys=[v]}startQA(set,demoSets.find(x=>x.id===set).keys.indexOf(v));return}
 if(a==='qa-select'){qaSelected=v;$('#qa-list-items').innerHTML=qaListItems();$('#qa-detail').innerHTML=qaDetail(qaCatalog.find(x=>x.key===v));return}
 if(a==='qa-filter'){qaFilter=v;renderTestingHub();return}
 if(a==='qa-index'){qaIndex=Number(v);seedQA(qaItem());return}
 if(a==='qa-replay'){seedQA(qaItem());return}
 if(a==='qa-prev'||a==='qa-next'){let keys=demoSets.find(x=>x.id===qaSet).keys;if(a==='qa-next'&&qaIndex===keys.length-1){studioTab('testing');return}qaIndex=Math.max(0,Math.min(keys.length-1,qaIndex+(a==='qa-next'?1:-1)));seedQA(qaItem());return}
 if(a==='qa-mark'){let [key,status]=v.split('|');updateQARecord(key,{status});qaRunning?renderRunner():renderTestingHub();return}
 if(a==='qa-export'){exportQA();return}
 if(a==='qa-clear'){$('#hub').insertAdjacentHTML('afterbegin',`<div class="qa-reset-bar">Сбросить только отметки и заметки тестирования? ${workButton('Сбросить','qa-clear-confirm','','tiny')}${workButton('Отмена','qa-clear-cancel','','tiny')}</div>`);return}
 if(a==='qa-clear-confirm'){qaProgress={};saveQA();renderTestingHub();return}if(a==='qa-clear-cancel'){$('.qa-reset-bar')?.remove();return}
 if(a==='admin-tab'){adminTab=v;renderAdmin();return}
 if(a==='admin-edit'){adminEdit=!adminEdit;renderAdmin();return}
 if(a==='admin-seed-signal'){upsertSignal('pain','Демо: боль отмечена 3 раза за 30 дней');renderAdmin();return}
 if(a==='signal-status'){let sig=s.signals[Number(v)];sig.status=sig.status==='new'?'working':'closed';persist();renderAdmin();return}
 if(a==='admin-save-task'){if(adminRole!=='admin')return;let label=$('#edit-title').value.trim(),action=$('#edit-action').value.trim(),focus=$('#edit-focus').value.trim();if(!label||!action||!focus){$('#admin-error').textContent='Заполни название, действие и фокус внимания.';return}let type=$('#edit-type').value;s.customTask={label,action,focus,type,duration:$('#edit-duration').value.trim()||'6 мин',control:$('#edit-control').checked,tag:{hockey:'ХОККЕЙ',physics:'ФИЗИКА',mind:'ГОЛОВА',body:'ТЕЛО'}[type]};s.taskType=type;addEvent('Карточка задания изменена в локальной админке');renderAdmin();$('#admin-error').style.color='#258565';$('#admin-error').textContent='Карточка сохранена. Можно открыть в приложении.';return}
 if(a==='admin-preview'){studioTab('app');state='normal';navigate('4');return}
 if(a==='admin-export'){downloadText(JSON.stringify(s.events,null,2),'asa-local-events.json','application/json');return}
 if(a==='back'&&current==='1'&&s.formStep>0){s.formStep--;persist();render();return}
 if(a==='task-type'){s.taskType=v;s.customTask=null;persist();render();return}
 if(a==='week'){let n=Number(v);if(el?.dataset.ready!=='true'&&!entryWeek(n)){toast(`Выполни ещё ${Math.max(0,3-doneCount(n-1))} задания недели ${n-1}`);return}}
 if(a==='task'){let [,d]=v.split(',').map(Number);s.taskType=d===1?'physics':'hockey';s.customTask=null;}
 if(a==='baseline-open'){baselineMode=true;navigate('test');return}
 if(a==='go'&&v==='test')baselineMode=false;
 if(a==='checkpoint-choice'||a==='toggle')captureDrafts();
 if(a==='save-profile')s.profileDraft=null;
 if(a==='complete'&&currentTask().type==='mind'){let text=$('#mind-result')?.value.trim();if(!text){$('#mind-error').textContent='Напиши одно наблюдение после практики.';return}s.mindDraft=text}
 if(a==='complete'){let wasDone=completed();await baseHandleAction(a,v,el);if(!wasDone)addEvent('Задание выполнено: '+currentTask().label,10);return}
 if(a==='demo-proof'){pendingFile={demo:true};if(state==='upload-error'){$('#upload-preview').innerHTML=`<div class="banner warn">Видео не загрузилось. XP начислим только после успешной отправки.</div>${actionBtn('Отправить ещё раз','demo-proof-retry','secondary wide')}`;return}$('#upload-preview').innerHTML=`<div class="attachment">${icon('check',22)}<p style="margin:8px 0">${currentTask().type==='body'?'Демонстрационное фото':'Демонстрационный ролик · 12 секунд'}</p><small>Это симуляция подтверждения, не реальный файл.</small></div>${actionBtn('Подтвердить · +20 XP','confirm-video')}`;return}
 if(a==='demo-proof-retry'){state='normal';await handleAction('demo-proof','');return}
 if(a==='confirm-video'){let confirmed=s.confirmed[taskKey()];await baseHandleAction(a,v,el);if(!confirmed&&s.confirmed[taskKey()])addEvent('Подтверждение задания',20);return}
 if(a==='save-morning'){const already=!!s.awards['morning:'+todayKey()];await baseHandleAction(a,v,el);if(!already)addEvent('Старт дня заполнен',5);let signal=evaluateSignals();if(signal){if(signal==='fatigue'){s.lightReason='fatigue';navigate('21')}else navigate('18')}return}
 if(a==='save-checkpoint'){
   let pain=$('#pain-detail')?.value.trim()||'',improved=$('#improved').value.trim(),q=$('#coach-question').value.trim();if(!improved||checkpointBody==='Есть боль'&&!pain){$('#form-error').textContent='Заполни результат недели и описание боли.';return}
   let key=s.stageId+':'+checkpointWeek,existing=s.checkpoints.findIndex(x=>x.key===key),previous=s.checkpoints.filter(x=>x.key!==key).at(-1),entry={key,week:checkpointWeek,body:checkpointBody,improved,pain,q,date:Date.now()};if(existing>=0)s.checkpoints[existing]=entry;else s.checkpoints.push(entry);
   const earned=award('checkpoint:'+key,30);if(earned)addEvent('Чекпоинт недели '+checkpointWeek,30);s.checkDraft='';s.coachDraft='';s.painDraft='';
   let painSignal=checkpointBody==='Есть боль'&&(previous?.body==='Есть боль'||s.answers[6]==='Да'),fatigue=checkpointBody==='Устаю'&&previous?.body==='Устаю';if(painSignal)upsertSignal('pain','Боль в двух чекпоинтах или ограничение из анкеты');if(fatigue){upsertSignal('fatigue','Усталость два чекпоинта подряд');s.lightReason='fatigue'}persist();baselineMode=false;navigate(painSignal?'18':fatigue?'21':checkpointWeek===4?'test':'8');return
 }
 if(a==='quiz'){if(s.quizAnswers[taskKey()]!==undefined)return;let wasDone=completed();await baseHandleAction(a,v,el);s.quizAnswers[taskKey()]=Number(v);if(!wasDone){s.videoCount++;addEvent(Number(v)===1?'Верный ответ на разбор':'Разбор завершён: неверный ответ',Number(v)===1?10:0)}if(s.videoCount>=5){s.offerEligible=true;offerType='iq'}persist();return}
 if(a==='task'){await baseHandleAction(a,v,el);if(s.day===3&&s.quizAnswers[taskKey()]!==undefined){quizAnswer=s.quizAnswers[taskKey()];render()}return}
 if(a==='save-test'){
   let n=Number($('#test-result').value);if(!(n>=.1&&n<=30)){$('#form-error').textContent='Введи результат от 0,1 до 30 секунд.';return}
   if(baselineMode){s.baseline=n;s.startTestDone=true;baselineMode=false;persist();addEvent('Стартовый тест сохранён');navigate('4');return}
   s.testResult=n;const idx=s.history.findIndex(x=>x.id===s.stageId),record={id:s.stageId,route:s.route,zone:routeZone(),before:s.baseline,after:n,completed:routeCount(),confirmed:proofCount(),date:new Date().toISOString().slice(0,10)};let beforeLevel=levelIndex();if(idx<0)s.history.push(record);else s.history[idx]=record;s.stageClosed=true;
   if(award('stage:'+s.stageId,200))addEvent('Этап завершён: '+s.route,200);if(n>=s.baseline&&routeCount()>=12){s.lightReason='no-growth';upsertSignal('fatigue','12+ заданий выполнено, тест не улучшился')}
   if(levelIndex()>beforeLevel){s.levelEntries[levelNames[levelIndex()]]=true;persist();navigate('9');showLevelCelebration()}else{persist();navigate('9')}return
 }
 if(a==='share-achievement'){s.chat.push(`🏆 ${s.route}: ${Number(s.baseline).toFixed(2).replace('.',',')} → ${Number(s.testResult||2.18).toFixed(2).replace('.',',')} с. ${routeCount()} из 16, подтверждено ${proofCount()}.`);persist();navigate('13');toast('Ачивка добавлена в локальный чат');return}
 if(a==='share-level'){s.chat.push('🏆 Новый уровень: '+levelNames[levelIndex()]+'. Завершено этапов: '+s.history.length);persist();navigate('13');return}
 if(a==='start-next'){
   if(!s.paid){navigate('3');return}await baseHandleAction(a,v,el);s.stageNumber++;s.stageId='stage-'+Date.now();s.completed=Object.fromEntries(Object.entries(s.completed).filter(([k])=>!k.startsWith(s.route+':')));s.confirmed=Object.fromEntries(Object.entries(s.confirmed).filter(([k])=>!k.startsWith(s.route+':')));s.awards=Object.fromEntries(Object.entries(s.awards).filter(([k])=>!k.includes(s.route+':')));s.stageClosed=false;s.startTestDone=false;s.taskType=nextRoute===1?'physics':nextRoute===2?'body':'hockey';s.customTask=null;persist();baselineMode=true;navigate('test');return
 }
 if(a==='zone'){let history=s.history.filter(x=>x.zone===v);modal(`<h2>${esc(v)}</h2>${history.length?history.map(h=>`<div class="card"><h3>${esc(h.route)}</h3><p>${Number(h.before).toFixed(2)} → ${Number(h.after).toFixed(2)} с</p><small class="muted">${h.completed} заданий · ${h.confirmed} подтверждений</small></div>`).join(''):'<p>В этой зоне пока нет завершённых этапов.</p>'}${goBtn('К маршруту','8')}`);return}
 if(a==='hide-offer'){s.hiddenOffers[offerType]=Date.now()+14*86400000;persist();render();toast('Эта карточка скрыта на 14 дней');return}
 if(a==='dismiss-signal'){s.signalDismiss=s.signalDismiss||{};let item=s.signalDismiss[s.signalType]||{count:0};s.signalDismiss[s.signalType]={count:item.count+1,until:Date.now()+7*86400000};persist();navigate('4');return}
 if(a==='dismiss-light'){s.lightDismiss=Date.now()+30*86400000;persist();navigate('4');return}
 if(a==='consult'){let c=signalCopy(s.signalType||'pain');modal(`<div class="eyebrow">${c.service.toUpperCase()}</div><h2>Помощь рядом</h2><p>После оплаты консультации специалист получает заявку и связывается с игроком в течение суток.</p><div class="banner">Цена не утверждена. Для созвона можно показать состояние после создания заявки без оплаты.</div>${actionBtn('Показать демо-заявку','demo-request','primary wide',s.signalType||'pain')}${actionBtn('Вернуться','close-modal','dismiss')}`);return}
 if(a==='demo-request'){let c=signalCopy(v);s.requests.push({service:c.service,date:Date.now(),status:'demo'});addEvent('Демо-заявка: '+c.service);modal(`<div class="success-icon">${icon('check',28)}</div><h2>Заявка создана<br>в демо-режиме</h2><p>Так выглядит подтверждение: специалист напишет в течение суток.</p><div class="banner">Реальная заявка не отправлена. Деньги не списаны.</div>${actionBtn('Вернуться в Club','request-close')}`);return}
 if(a==='request-close'){navigate('4');return}
 if(a==='product-request'&&v==='light'){modal(`<div class="eyebrow">СТАРТ LIGHT · ПЕРЕДАЧА ПРОФИЛЯ</div><h2>Начинаем<br>не с нуля</h2><ul class="check-list"><li>${icon('check',17)}Анкета: роль, возраст, амплуа и цель</li><li>${icon('check',17)}${s.history.length} этапов с тестами</li><li>${icon('check',17)}История выполнения и состояния</li></ul><div class="card"><b>24 900 ₽ · 30 дней</b><p style="font-size:11px;margin:8px 0 0">Предварительная цена. Далее от 15 900 ₽/мес.</p></div>${actionBtn('Показать подключение Light','light-demo-connect')}<p class="privacy-note">Симуляция без оплаты и передачи персональных данных.</p>`);return}
 if(a==='light-demo-connect'){s.lightConnected=true;addEvent('Симуляция подключения Light');modal(`<div class="success-icon">${icon('check',28)}</div><h2>Старт Light<br>подключён в демо</h2><p>Следующий шаг в рабочей версии — открыть ASA Performance и начать диагностику со специалистом.</p><div class="banner">Внешний аккаунт не создан, профиль никому не передан.</div>${actionBtn('Вернуться в Club','request-close')}`);return}
 if(a==='rest'){s.restProtected=true;persist();toast('Игровой день отмечен · серия сохранена, XP не изменён');return}
 if(a==='reset-confirm'){await baseHandleAction(a,v,el);enhanceState();persist();render();return}
 if(a==='start-trial'){await baseHandleAction(a,v,el);s.history=[];s.stageNumber=1;s.stageId='trial-'+Date.now();s.startTestDone=false;s.baseline=2.31;s.stageClosed=false;s.quizAnswers={};s.events=[];persist();render();return}
 if(a==='pay-success'){await baseHandleAction(a,v,el);addEvent('Демо-оплата подписки');return}
 if(a==='go'&&v==='19'){s.completed[taskKey()]=true;s.offerEligible=true;s.offerHidden=0;}
 await baseHandleAction(a,v,el);
};
document.addEventListener('input',e=>{if(e.target.id==='qa-search'){qaQuery=e.target.value;$('#qa-list-items').innerHTML=qaListItems()}if(e.target.dataset.qaNote)updateQARecord(e.target.dataset.qaNote,{note:e.target.value});if(e.target.id==='mind-result')s.mindDraft=e.target.value});
document.addEventListener('change',e=>{if(e.target.dataset.qaCheck){let key=e.target.dataset.qaCheck,i=Number(e.target.dataset.checkIndex),checks=qaRecord(key).checks.filter(x=>x!==i);if(e.target.checked)checks.push(i);updateQARecord(key,{checks})}if(e.target.id==='admin-role'){adminRole=e.target.value;if(adminRole==='manager'&&['signals','questions'].includes(adminTab))adminTab='overview';renderAdmin()}});
document.addEventListener('keydown',e=>{if(!qaRunning||!e.altKey||['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName))return;if(e.key==='ArrowRight'){e.preventDefault();handleAction('qa-next','')}if(e.key==='ArrowLeft'){e.preventDefault();handleAction('qa-prev','')}});
