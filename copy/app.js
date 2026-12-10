'use strict';
let reportText='';
const copyButton=document.getElementById('copy');
const status=document.getElementById('status');
function escapeHtml(value){return value.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function reportToHtml(text){return '<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#222">'+text.split('\n\n').map((part,index)=>{const lines=part.split('\n');const heading=index===1||lines[0].endsWith(':');return '<p style="margin:0 0 20px">'+lines.map((line,i)=>heading&&i===0?'<strong>'+escapeHtml(line)+'</strong>':escapeHtml(line)).join('<br>')+'</p>';}).join('')+'</div>';}
function renderReport(text){document.getElementById('report').innerHTML=reportToHtml(text);}
function legacyRichCopy(text,html){const temp=document.createElement('textarea');temp.value=text;temp.setAttribute('readonly','');temp.style.cssText='position:fixed;left:-9999px;top:0';const onCopy=event=>{if(event.clipboardData){event.clipboardData.setData('text/plain',text);event.clipboardData.setData('text/html',html);event.preventDefault();}};document.body.append(temp);temp.select();document.addEventListener('copy',onCopy);let copied=false;try{copied=document.execCommand('copy');}catch(_){}finally{document.removeEventListener('copy',onCopy);temp.remove();}return copied;}
async function copyReport(){if(!reportText)return;const html=reportToHtml(reportText);let copied=false,rich=false;try{if(window.isSecureContext&&navigator.clipboard&&typeof ClipboardItem!=='undefined'&&navigator.clipboard.write){await navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([html],{type:'text/html'}),'text/plain':new Blob([reportText],{type:'text/plain'})})]);copied=rich=true;}}catch(_){}if(!copied){copied=legacyRichCopy(reportText,html);rich=copied;}if(!copied){try{if(window.isSecureContext&&navigator.clipboard&&navigator.clipboard.writeText){await navigator.clipboard.writeText(reportText);copied=true;}}catch(_){}}if(copied){document.getElementById('fallback').hidden=true;copyButton.textContent='Скопировано';status.textContent=rich?'Отчёт скопирован с форматированием':'Отчёт скопирован без форматирования';setTimeout(()=>{copyButton.textContent='Скопировать отчёт';},3000);}else{const manual=document.getElementById('manual');document.getElementById('fallback').hidden=false;manual.value=reportText;manual.focus();manual.select();status.textContent='Нужно скопировать вручную';}}
copyButton.addEventListener('click',copyReport);
async function loadReport(){
 const hash=location.hash;
 if(hash.startsWith('#report=')){
  if(hash.length>120000)throw Error('size');
  const data=JSON.parse(decodeURIComponent(hash.slice(8)));
  if(data.version!==1||typeof data.text!=='string'||data.text.length>30000||typeof data.period!=='string'||typeof data.prepared_at!=='string')throw Error('invalid');
  status.textContent='Выбранный отчёт из DataLens · с форматированием';
  return data;
 }
 throw Error('report_missing');
}
loadReport().then(data=>{if(typeof data.text!=='string'||!data.text.trim())throw Error('empty');reportText=data.text;document.getElementById('period').textContent=data.period;document.getElementById('prepared').textContent=data.prepared_at;renderReport(reportText);copyButton.disabled=false;}).catch(error=>{document.getElementById('period').textContent=error.message==='report_missing'?'Откройте нужный отчёт из DataLens':'Не удалось прочитать отчёт';status.textContent=error.message==='report_missing'?'На этой странице отчёты не хранятся. В DataLens выберите даты, обновите отчёт и нажмите ссылку копирования.':'Вернитесь в DataLens и откройте ссылку отчёта заново.';});
