const archive=films.slice(),signature=r=>JSON.stringify([r[1],r[2],r[3],r[4]]),original=new Map(),byTitle=new Map();
for(let f of archive){
 const row=[f.date,f.club,...f.source];
 original.set(JSON.stringify(row),f);
 byTitle.set(signature(row),f)
}
function mergeJournal(data){
 if(!data?.rows?.length)return;
 const list=data.rows.map(r=>{
  const [date,club,title,dir,year]=r,code=JSON.stringify(r),base=original.get(code)||byTitle.get(signature(r));
  const y=year.match(/^(1\d{3}|20\d{2})/);
  if(base)return {...base,date,originalSample:original.has(code)&&!!base.originalSample,dir:dir.startsWith(base.dir)&&dir.length>base.dir.length?dir:base.dir};
  return {date,club,title,dir,year:y?+y[1]:null,book:['Книжный клуб','Философский клуб'].includes(club),genres:[],countries:[],poster:'',...data.extras?.[code]}
 });
 films.splice(0,films.length,...list);
}
function journalUI(data){
 events.splice(0,events.length,...films.map(f=>[f.date,f.club]));
 const digits=n=>String(n).replace(/\B(?=(\d{3})+(?!\d))/g,' ');
 const last=films.at(-1).date.split('-').reverse().join('.');
 const stats=[new Set(films.map(f=>f.date)).size,films.filter(f=>!f.book&&f.club!=='ТВ-клуб').length,new Set(films.map(f=>f.club)).size];
 document.querySelectorAll('.teaser strong').forEach((el,i)=>el.textContent=digits(stats[i]));
 document.querySelector('#stats small').textContent='Архив eTV · 09.02.2013 — '+last;
 document.querySelector('#films small').textContent='Караганда · 2013 — '+last.slice(-4);
 document.querySelector('.teaser div:nth-child(2)').innerHTML='<strong>'+digits(stats[0])+'</strong>Дни встреч';
 const time=data?new Date(data.checked).toLocaleString('ru',{timeZone:'Asia/Almaty',dateStyle:'short',timeStyle:'short'}):'';
 document.querySelector('#checked').textContent=time?'Сверено с журналом '+time+' · Караганда':'Сохранённая версия журнала · '+last;
}
async function loadJournal(){
 let data;
 try{const res=await fetch('./journal.json',{cache:'no-store',signal:AbortSignal.timeout(6500)});if(res.ok){data=await res.json();mergeJournal(data);try{localStorage.setItem('etv-karaganda:journal:v1',JSON.stringify(data))}catch{}}else throw Error()}
 catch{try{data=JSON.parse(localStorage.getItem('etv-karaganda:journal:v1'));mergeJournal(data)}catch{}}
 journalUI(data);
 const app=document.createElement('script');app.src='app.js';document.body.append(app);
 setInterval(async()=>{try{const res=await fetch('./status.json',{cache:'no-store'});if(res.ok&&(await res.json()).checked!==data?.checked)document.getElementById('refresh').hidden=false}catch{}},900000)
}
loadJournal()
