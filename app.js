import {buildReport, escapeHTML as esc, fmt, shift, lastWeek, sortRows} from './core.mjs';
const SERVER='https://nezagorami56-metrikamydata2026-4656.twc1.net', API=SERVER+'/dashboard/portal';
const DL='https://datalens.ru/0c45ibebekkej-ruviki-plan-fakt-polzovateley-iz-reklamy';
const pages=[['pulse','Пульс РУВИКИ','Главные показатели и сравнение с предыдущим равным периодом.'],['plan','План-факт','Рекламная аудитория и темп выполнения месячного плана.'],['dynamics','Динамика','Трафик по дням. Пропуски источника видны отдельно от нулевых значений.'],['balances','Балансы','Текущие остатки рекламных кабинетов на момент запроса.'],['structure','Структура','Топ-40 страниц входа по визитам из рекламы.'],['social','Соцсети','Подписчики ТГ, ВК и MAX: фактические ежедневные замеры.'],['lena','Отчёт Лене','Отчёт за выбранный период с копированием форматированного текста.'],['placements','Площадки Директа','Топ-100 площадок по выбранному показателю.']];
const $=s=>document.querySelector(s), today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow'}).format(new Date());
const stamp=s=>new Intl.DateTimeFormat('ru-RU',{dateStyle:'short',timeStyle:'medium',timeZone:'Europe/Moscow'}).format(new Date(s))+' МСК';
const authKey='ruwiki_portal_session', flowKey='ruwiki_portal_login';
let auth=null,page=new URLSearchParams(location.search).get('tab')||'pulse', generation=0, current=null, sortIndex=1, descending=true;
try{auth=JSON.parse(sessionStorage.getItem(authKey));if(auth?.expires<Date.now())auth=null;}catch{}
const message=(text,error=false)=>{$('#message').textContent=text;$('#message').className=error?'error':'';};
const card=(label,value,detail='')=>`<div class="card"><div class="label">${esc(label)}</div><div class="value">${fmt(value)}</div><div class="detail">${esc(detail)}</div></div>`;
function blank(text='Выберите даты и нажмите «Обновить».'){ $('#content').innerHTML=`<div class="empty"><h2>${auth?'Готово к расчёту':'Войдите, чтобы увидеть данные'}</h2><p>${esc(auth?text:'Вход проходит через существующий защищённый сервер РУВИКИ. Рекламные кабинеты и отчёты доступны только после авторизации.')}</p></div>`; }
function showAuth(){ $('#login').textContent=auth?'Выйти':'Войти'; }
const b64=bytes=>btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
async function signIn(){
  const verifier=b64(crypto.getRandomValues(new Uint8Array(48))),state=b64(crypto.getRandomValues(new Uint8Array(32)));
  const challenge=b64(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
  sessionStorage.setItem(flowKey,JSON.stringify({verifier,state,page,from:$('#from').value,to:$('#to').value}));
  location.assign(API+'/authorize?'+new URLSearchParams({challenge,state}));
}
async function request(path, options={}){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),30000);
  try{
    const response=await fetch(API+path,{...options,credentials:'omit',cache:'no-store',signal:controller.signal,headers:{...(auth?{Authorization:'Bearer '+auth.token}:{}),...(options.body?{'Content-Type':'application/json'}:{}),...options.headers}});
    const result=await response.json();
    if(response.status===401){auth=null;sessionStorage.removeItem(authKey);showAuth();}
    if(!response.ok)throw Error(result.error||'Сервер временно недоступен.');
    return result;
  }catch(e){if(e.name==='AbortError')throw Error('Сервер не ответил за 30 секунд. Повторите запрос.');if(e instanceof TypeError)throw Error('Не удалось связаться с сервером. Проверьте соединение и повторите.');throw e;}finally{clearTimeout(timer);}
}
async function acceptLogin(){
  const hash=new URLSearchParams(location.hash.slice(1)); if(!hash.has('code'))return;
  history.replaceState(null,'',location.pathname+location.search);
  let flow;try{flow=JSON.parse(sessionStorage.getItem(flowKey));}catch{}
  sessionStorage.removeItem(flowKey);
  if(!flow||flow.state!==hash.get('state'))throw Error('Не совпала проверка входа. Нажмите «Войти» ещё раз.');
  const result=await request('/token',{method:'POST',body:JSON.stringify({code:hash.get('code'),verifier:flow.verifier})});
  auth={token:result.access_token,expires:Date.now()+result.expires_in*1000};sessionStorage.setItem(authKey,JSON.stringify(auth));
  selectPage(flow.page);$('#from').value=flow.from;$('#to').value=flow.to;showAuth();blank();message('Вход выполнен. Выберите период и обновите показатели.');
}
function selectPage(key){
  page=pages.some(p=>p[0]===key)?key:'pulse';generation++;current=null;$('#refresh').disabled=false;sortIndex=1;descending=true;
  const p=pages.find(x=>x[0]===page);$('#title').textContent=p[1];$('#subtitle').textContent=p[2];
  history.replaceState(null,'',location.pathname+'?tab='+page);
  for(const b of document.querySelectorAll('#nav button')){b.classList.toggle('active',b.dataset.page===page);b.setAttribute('aria-current',b.dataset.page===page?'page':'false');}
  const t=today(), week=lastWeek(t);$('#from').value=page==='social'?shift(t,-29):page==='lena'?week[0]:t.slice(0,7)+'-01';$('#to').value=page==='lena'?week[1]:t;
  $('#from').max=t;$('#to').max=t;$('#method').value='api';$('#method-label').hidden=!['plan','dynamics','structure'].includes(page);
  $('#from-label').hidden=$('#to-label').hidden=page==='balances';$('#last-week').hidden=page==='balances';
  $('#stamp').textContent='Новый расчёт ещё не выполнен.';message('');blank();
}
function table(result){
  const placement=page==='placements', all=sortRows(result.rows||[],sortIndex,descending), rows=placement?all.slice(0,100):all;
  let html=`<div class="table-meta"><span>${placement?'Показано '+rows.length+' из '+all.length+' площадок':'Строк: '+rows.length}</span><span>Нажмите на заголовок для сортировки</span></div><div class="table-wrap" tabindex="0"><table><thead><tr>`;
  html+=(result.headers||[]).map((h,i)=>`<th aria-sort="${i===sortIndex?(descending?'descending':'ascending'):'none'}"><button data-sort="${i}">${esc(h)} ${i===sortIndex?(descending?'↓':'↑'):''}</button></th>`).join('');
  html+='</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map((c,i)=>'<td>'+esc(typeof c==='number'?fmt(c):c??'—')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
  if(!rows.length)html+='<p class="source-note">За выбранный период источник вернул пустой отчёт.</p>';
  return html;
}
function progress(value,start,end){
  const same=start.slice(0,7)===end.slice(0,7)&&start.endsWith('-01'),days=new Date(Number(end.slice(0,4)),Number(end.slice(5,7)),0).getDate(),elapsed=Number(end.slice(8)),plan=current.monthly_plan;
  if(!same)return '<p class="source-note">План сравнивается с периодом от первого дня одного месяца. Для выбранного произвольного периода показан только факт.</p>';
  const expected=elapsed/days*100,actual=value/plan*100;
  return `<div class="progress"><div style="width:${Math.min(100,actual)}%"></div><i style="left:${Math.min(99.5,expected)}%"></i></div><div class="legend"><span>Факт: <b>${fmt(actual)}%</b> от ${fmt(plan)}</span><span>К ${esc(end.split('-').reverse().join('.'))} должно быть <b>${fmt(expected)}%</b></span></div><p class="detail">Ожидаемый темп: ${elapsed} из ${days} календарных дней. Осталось до плана: ${fmt(Math.max(0,plan-value))}. План ${fmt(plan)} в месяц — последнее согласованное значение.</p>`;
}
function render(){
  if(!current)return;
  let html='';const r=current;
  if(page==='plan')html=`<div class="panel hero"><div class="detail">РЕКЛАМНЫЕ ПОЛЬЗОВАТЕЛИ ЗА ПЕРИОД</div><div class="value">${fmt(r.rows?.[0]?.[0])}</div>${progress(r.rows?.[0]?.[0],r.date_from,r.date_to)}</div>`;
  else if(page==='pulse'){
    html='<div class="grid">'+[['ad','Из рекламы'],['organic','Из поиска'],['total','Все посетители']].map(([key,label])=>card(label,r.current[key],`Предыдущий равный период: ${fmt(r.previous[key])}${r.previous[key]>0?' · '+fmt((r.current[key]/r.previous[key]-1)*100)+'%':''}`)).join('')+'</div><div class="panel"><h2>Реклама: выполнение плана</h2>'+progress(r.current.ad,r.date_from,r.date_to)+'</div><p class="source-note">Уникальные посетители каждого источника посчитаны отдельно. Их сумма не равна общей аудитории.</p>';
  }else if(page==='social'){
    const last=r.rows?.at(-1),first=r.rows?.[0];html='<div class="grid">'+[['ТГ',1],['ВК',2],['MAX',3]].map(([name,i])=>card(name,last?.[i],`На ${r.date_to}${typeof last?.[i]==='number'&&typeof first?.[i]==='number'?' · изменение с '+r.date_from+': '+(last[i]-first[i]>0?'+':'')+fmt(last[i]-first[i]):' · нет базы для изменения'}`)).join('')+'</div>'+table(r);
  }else if(page==='lena'){
    const report=buildReport(r);html=`<div class="table-meta"><span>${report.complete?'Отчёт сформирован':'Отчёт неполный: отсутствующие замеры отмечены'}</span><button id="copy-report" ${report.complete?'':'disabled'}>Скопировать отчёт</button></div><div class="panel report" id="report">${report.html}</div>`;
  }else html=(page==='dynamics'&&Number.isFinite(r.period_users)?'<p class="source-note">Уникальных за весь период: <b>'+fmt(r.period_users)+'</b>. Сумма дней не равна этому итогу.</p>':'')+table(r);
  $('#content').innerHTML=html+'<p class="source-note">'+esc(r.methodology||'')+'</p>'+(r.warnings||[]).map(w=>'<p class="warning">'+esc(w)+'</p>').join('');
  for(const b of document.querySelectorAll('[data-sort]'))b.onclick=()=>{const n=Number(b.dataset.sort);descending=n===sortIndex?!descending:n!==0;sortIndex=n;render();};
  if($('#copy-report'))$('#copy-report').onclick=copyReport;
}
async function copyReport(){
  const r=buildReport(current);
  try{await navigator.clipboard.write([new ClipboardItem({'text/plain':new Blob([r.text],{type:'text/plain'}),'text/html':new Blob([r.html],{type:'text/html'})})]);message('Отчёт скопирован с выделениями и переносами строк.');}
  catch{const range=document.createRange();range.selectNodeContents($('#report'));const selection=getSelection();selection.removeAllRanges();selection.addRange(range);message('Браузер не разрешил запись в буфер. Текст выделен: нажмите ⌘C или Ctrl+C.');}
}
async function refresh(){
  if(!auth){message('Сначала нажмите «Войти».');return;}
  const method=$('#method-label').hidden?'api':$('#method').value;
  if(method==='datalens'||method==='browser'){
    current=null;blank(method==='browser'?'Этот способ выполняется в выделенном Яндекс Браузере. Сайт не запускает локального агента автоматически. Используйте браузерный замер в DataLens.':'Нативное подключение работает внутри DataLens. Откройте исходный дашборд или выберите API Метрики здесь.');message('Источник не заменён автоматически. Ссылка на DataLens находится в меню.');return;
  }
  const start=page==='balances'?today():$('#from').value,end=page==='balances'?today():$('#to').value;
  if(!start||!end||start>end||end>today()||(Date.parse(end)-Date.parse(start))/86400000>=93){message('Выберите период до 93 дней включительно, не позже сегодняшнего дня.',true);return;}
  const run=++generation,body={page,method,from:start,to:end,request_id:crypto.randomUUID()};current=null;$('#refresh').disabled=true;blank('Получаем свежие данные за выбранные даты…');message('Идёт новый расчёт. Можно переключить вкладку — этот результат не подменит её данные.');$('#stamp').textContent='Результат нового запроса ещё не получен.';
  try{
    let result=await request('/refresh',{method:'POST',body:JSON.stringify(body)}),attempts=0;
    while(result.status==='loading'&&run===generation){
      if(++attempts>180)throw Error('Расчёт длится дольше 6 минут. Повторите позже.');
      await new Promise(resolve=>setTimeout(resolve,2000));if(run!==generation)return;
      result=await request('/refresh?'+new URLSearchParams(body));
      if(attempts%10===0)message('Источник ещё собирает данные. Прошло около '+attempts*2+' секунд.');
    }
    if(run!==generation)return;
    if(result.status==='error')throw Error(result.error);
    if(!['ready','partial'].includes(result.status)||!result.checked_at||result.request_id!==body.request_id||result.page!==body.page||result.method!==body.method||result.date_from!==start||result.date_to!==end)throw Error('Ответ не соответствует выбранным параметрам. Данные не показаны.');
    current=result;render();$('#stamp').textContent=`Период: ${start} — ${end} · Получено ${stamp(result.checked_at)}`;message(result.status==='partial'?'Получены частичные данные. Недоступные значения отмечены; они не заменены нулями.':'Данные обновлены.');
  }catch(e){if(run===generation){message(e.message,true);blank('Новый результат не получен. Проверьте сообщение выше.');}}
  finally{if(run===generation)$('#refresh').disabled=false;}
}
$('#nav').innerHTML=pages.map((p,i)=>`<button data-page="${p[0]}"><span>${String(i+1).padStart(2,'0')}</span>${p[1]}</button>`).join('');
for(const b of document.querySelectorAll('#nav button'))b.onclick=()=>selectPage(b.dataset.page);
$('#refresh').onclick=refresh;$('#last-week').onclick=()=>{[$('#from').value,$('#to').value]=lastWeek(today());invalidate();};
function invalidate(){generation++;current=null;$('#refresh').disabled=false;blank();message('Параметры изменены. Нажмите «Обновить».');$('#stamp').textContent='Для новых параметров расчёт ещё не выполнен.';}
for(const el of [$('#from'),$('#to'),$('#method')])el.onchange=invalidate;
$('#login').onclick=async()=>{if(!auth){await signIn();return;}try{await request('/session',{method:'POST'});}catch{}auth=null;sessionStorage.removeItem(authKey);generation++;current=null;showAuth();blank();message('Вы вышли из дашборда.');};
selectPage(page);showAuth();try{await acceptLogin();if(auth){await request('/session');showAuth();}}catch(e){message(e.message,true);}showAuth();
