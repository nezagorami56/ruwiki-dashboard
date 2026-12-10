export const escapeHTML=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const fmt=value=>typeof value==='number'&&Number.isFinite(value)?value.toLocaleString('ru-RU',{maximumFractionDigits:2}):'—';
export const shift=(day,n)=>new Date(Date.parse(day+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
export function lastWeek(day){const weekday=new Date(day+'T12:00:00Z').getUTCDay()||7;const end=shift(day,-weekday);return [shift(end,-6),end];}
export function sortRows(rows,index,desc){return [...rows].sort((a,b)=>{if(a[index]==null)return b[index]==null?0:1;if(b[index]==null)return -1;const v=typeof a[index]==='number'&&typeof b[index]==='number'?a[index]-b[index]:String(a[index]).localeCompare(String(b[index]),'ru');return desc?-v:v;});}
export function buildReport(r){
 const date=s=>s.split('-').reverse().join('.'),before=shift(r.date_from,-1),end=r.social?.rows?.find(x=>x[0]===r.date_to),base=r.social?.rows?.find(x=>x[0]===before);
 const n=r.current?.ad,prev=r.previous?.ad;
 const text=['Лена, привет!','','Итоги за '+date(r.date_from)+' — '+date(r.date_to),'','Посещаемость:',fmt(n)+' пользователей из рекламы без роботов. За предыдущий равный период — '+fmt(prev)+(prev>0?'; изменение '+fmt((n/prev-1)*100)+'%.':'.'),'', 'Подписчики:'];
 for(const [label,i] of [['MAX',3],['ТГ',1],['ВК',2]])text.push('• '+label+' — '+(typeof end?.[i]==='number'?fmt(end[i])+(typeof base?.[i]==='number'?' ('+(end[i]-base[i]>0?'+':'')+fmt(end[i]-base[i])+')':' (нет базы для сравнения)'):'нет подтверждённого замера на '+date(r.date_to)));
 text.push(...(r.editorial||[]),'','Источники и периоды:','Метрика: рекламные посетители без роботов, последний значимый кросс-девайс, целый агрегат за период; точность 100%.','Подписчики: фактические замеры '+date(r.date_to)+' в сравнении с '+date(before)+'.');
 const stamps=(r.social?.archived_measurements||[]).filter(x=>(x.date===r.date_to||x.date===before)&&['telegram','vk','max'].includes(x.channel)).map(x=>x.channel+' '+x.measured_at);
 const fresh=(r.social?.current_measurements||[]).map(x=>x.channel+' '+x.measured_at);
 text.push('Время исходных замеров подписчиков: '+([...stamps,...fresh].join('; ')||'не получено')+'.','Пересчитано: '+new Intl.DateTimeFormat('ru-RU',{dateStyle:'short',timeStyle:'medium',timeZone:'Europe/Moscow'}).format(new Date(r.checked_at))+' МСК.');
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow'}).format(new Date());if(r.date_to>=today)text.push('Текущий день не завершён; данные предварительные.');
 const complete=Number.isFinite(n)&&Number.isFinite(prev)&&end&&base&&[1,2,3].every(i=>Number.isFinite(end[i])&&Number.isFinite(base[i]));
 const heads=new Set(['Посещаемость:','Подписчики:','OLV:','Smart TV:','Медийная реклама:','Радио:','Источники и периоды:']);
 return {text:text.join('\n'),html:text.map((line,i)=>'<p>'+(heads.has(line)||i===2?'<strong>'+escapeHTML(line)+'</strong>':escapeHTML(line)||'<br>')+'</p>').join(''),complete};
}
