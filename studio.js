import {painter,download,raster,pdf,video} from './poster-render.js'
const escapeHtml=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const button=(key,text)=>'<button type="button" data-do="'+key+'">'+text+'</button>'
function blank(){
 const now=new Date(clubAgenda.today()+'T12:00Z')
 now.setUTCDate(now.getUTCDate()+(6-now.getUTCDay()+7)%7)
 return {id:'e'+crypto.randomUUID(),date:now.toISOString().slice(0,10),time:'16:00',index:0,title:'',year:'',min:'',poster:'',description:'',link:'',kp:'',imdb:'',lift:0,px:50,py:50}
}
function fromEvent(e){
 return {...blank(),...e,poster:allowedPoster(e.poster)}
}
function allowedPoster(src){
 return /^(?:(?:posters|gallery)\/[\w.-]+\.webp|https:\/\/image\.tmdb\.org\/t\/p\/[\w./-]+)$/.test(src)?src:''
}
function post(items){
 return items.map(e=>[(e.date?dateText(e.date):'Укажите дату')+' в '+e.time+' · '+e.club,'«'+e.title+'»'+(e.year?' ('+e.year+')':''),e.description].filter(Boolean).join('\n')).join('\n\n')+
  '\n\nКараганда, ул. Ермекова, 28. Бывший колледж Кунаева, от входа налево по коридору.\nВход свободный, запись не нужна. Можно принести что-нибудь к чаю. После встречи остаёмся на обсуждение!\n\n#Караганда #КиноклубeTV '+[...new Set(items.map(e=>'#'+e.club.replace(/[ -]/g,'')))].join(' ')
}
function toSheet(items){
 const text=v=>String(v??'').replace(/[\n\r\t]+/g,' ').trim().replace(/^[=+@-]/,"'$&")
 return items.map(e=>[e.date.split('-').reverse().join('.'),e.time,e.club,e.title,e.year,e.min,e.description,e.poster,e.link,'','Готово',e.id].map(text).join('\t')).join('\n')
}
export function studio(box,api){
 const $s=id=>box.querySelector('#'+id)
 const esc=escapeHtml
 let items=[blank()],active=0,serial=0,customText=false
 let config={heading:'Киноклуб eTV   /   Караганда',footer:'УЛ. ЕРМЕКОВА, 28    •    ВХОД СВОБОДНЫЙ',color:'#ffca62',style:'cinema',format:0,scale:100}
 const drafts=new Map(api.drafts.map(d=>[d.uid,d.text]))
 const uploads=[]
 box.setAttribute('aria-label','Управление клубом')
 box.innerHTML='<div class="studioBar"><h2>Управление клубом</h2>'+button('close','Закрыть ×')+'</div>'+
 '<div class="studioActions">'+button('editor','Афиша и публикация')+button('plans','Статистика и программа')+(api.owner?button('roles','Администраторы'):'')+'</div>'+
 '<div id="studioMsg" role="status"></div><div id="staffPage" hidden></div><div id="studioWork">'+
 '<div><div class="studioActions"><select id="saved" aria-label="Черновики"></select>'+button('load','Загрузить')+button('delete','Удалить')+button('new','Новая афиша')+'</div>'+
 '<div id="pieces" class="studioActions"></div><div class="studioActions">'+button('add','+ Встреча')+button('drop','Убрать')+button('earlier','← Раньше')+button('later','Позже →')+'</div>'+
 '<div id="eventForm"></div><details open id="tmPanel"><summary>Поиск в TMDB</summary><p>Введите название выше и выберите фильм из результатов. Для ТВ-клуба ищем сериалы.</p>'+button('search','Найти в TMDB')+'<div id="tmResults" aria-live="polite"></div></details>'+
 '<details open><summary>Оформление</summary><div id="styleForm"></div><p>Личные файлы остаются на компьютере и не сохраняются в общем черновике.</p></details>'+
 '<details><summary>Текст для Instagram и ВК</summary><textarea id="postCopy" rows="9" aria-label="Текст публикации"></textarea>'+button('refresh','Составить заново')+button('copy','Скопировать текст')+'</details>'+
 '<details open><summary>Публикация в Google Sheets</summary><p>Скопируйте строки и вставьте в столбец A листа «Афиша». Для изменения встречи замените исходную строку, сохранив её код. «Готово» публикует событие, «Отмена» убирает его. Черновики видят только администраторы.</p>'+
 '<div class="studioActions">'+button('save','В черновики')+button('sheet','Скопировать строки')+'<a class="all" href="'+clubAgenda.sheet+'/edit#gid=261213" target="_blank" rel="noopener">Открыть таблицу ↗</a>'+button('reload','Проверить афишу')+'</div></details></div>'+
 '<div class="printPreview"><canvas aria-label="Предпросмотр афиши"></canvas><div class="studioActions">'+['PNG','JPG','PDF','Видео 6 с'].map((x,i)=>button('out'+i,x)).join('')+'</div><p id="printSize"></p></div></div>'
 const canvas=box.querySelector('canvas'),art=painter(canvas)
 const say=s=>$s('studioMsg').textContent=s
 const current=()=>items[active]
 const ready=()=>items.map(e=>({...e,club:clubInfo[e.index][0],poster:allowedPoster(e.poster),title:e.title.trim()||'Название встречи'}))
 const id=()=>items[0].id
 const field=(key,label,type='text',value=current()[key],args='')=>'<label>'+label+'<input type="'+type+'" data-field="'+key+'" value="'+esc(value)+'" '+args+'></label>'
 const select=(key,label,choices,value)=>'<label>'+label+'<select data-field="'+key+'">'+choices.map(([v,l])=>'<option value="'+v+'" '+(v==value?'selected':'')+'>'+esc(l)+'</option>').join('')+'</select></label>'
 const file=(key,label)=>'<label>'+label+'<input type="file" data-file="'+key+'" accept="image/jpeg,image/png,image/webp"></label>'
 const render=async()=>{
  const ticket=++serial
  const rows=ready()
  if(!customText)$s('postCopy').value=post(rows)
  await document.fonts.ready
  const draw=await art.prepare({...config},rows)
  if(ticket!==serial||!box.isConnected)return
  draw()
  $s('printSize').textContent=canvas.width+' × '+canvas.height+' · '+(items.length>3?'Программа месяца':'Предпросмотр')+' · видео без звука'
  return draw
 }
 const options=()=>{
  $s('saved').innerHTML=[...drafts].map(([k,v])=>{
   try{return '<option value="'+esc(k)+'">'+esc(JSON.parse(v).items[0].title||'Без названия')+'</option>'}catch{return ''}
  }).join('')||'<option value="">Нет черновиков</option>'
 }
 function edit(){
  const e=current()
  $s('staffPage').hidden=true;$s('studioWork').hidden=false
  $s('pieces').innerHTML=items.map((x,i)=>'<button data-pick="'+i+'" aria-pressed="'+(active===i)+'">'+(i+1)+' · '+esc(x.title.slice(0,22)||'Встреча')+'</button>').join('')
  $s('eventForm').innerHTML='<label>Название фильма, книги или события<input data-field="title" list="workOptions" autocomplete="off" maxlength="200" value="'+esc(e.title)+'" placeholder="Начните вводить название"></label><datalist id="workOptions"></datalist>'+
   '<div class="editPair">'+select('index','Направление',clubInfo.map(([n],i)=>[i,n]),e.index)+field('date','Дата','date')+field('time','Начало','time')+field('min','Встреча, мин','number',e.min,'min="1" max="1440"')+
   field('year','Год выпуска')+field('link','Ссылка на анонс','url')+field('kp','Кинопоиск')+field('imdb','IMDb')+'</div>'+
   '<label>Описание<textarea data-field="description" rows="3" maxlength="700">'+esc(e.description)+'</textarea></label>'+
   field('poster','Постер из архива или URL image.tmdb.org')+file('upload','Свой постер')+
   '<div class="editPair">'+field('px','Кадр по горизонтали','range')+field('py','По вертикали','range')+field('lift','Поднять заголовок','range',e.lift,'max="30"')+button('clear','Убрать свой постер')+'</div>'
  $s('styleForm').innerHTML='<div class="editPair">'+select('style','Шаблон',[['cinema','Киноплакат'],['classic','Классический'],['month','Программа месяца']],config.style)+
  select('format','Размер',[[0,'Публикация 4:5'],[1,'Stories / Reels 9:16'],[2,'Проектор 16:9']],config.format)+field('heading','Заголовок','text',config.heading)+field('footer','Подпись','text',config.footer)+field('color','Акцент','color',config.color)+field('scale','Размер названия','range',config.scale,'min="50" max="125"')+file('logo','Логотип')+file('back','Фон')+'</div>'+button('resetArt','Вернуть фон и эмблему')
  invalidateSearch()
  options();render()
 }
 function applyFilm(f){
  Object.assign(current(),{title:f.title,year:f.year||'',description:f.summary||'',poster:allowedPoster(f.poster),kp:f.kp||'',imdb:f.imdb||'',upload:''})
  edit()
 }
 let matches=[]
 box.addEventListener('input',e=>{
  const el=e.target,k=el.dataset.field
  if(el.id==='postCopy')customText=true
  if(!k)return
  const event=current(),style=!!el.closest('#styleForm')
  const data=style?config:event
  data[k]=['index','format','px','py','lift','scale'].includes(k)?+el.value:el.value
  if(k==='index'||k==='title')invalidateSearch()
  if(k==='index'){
   event.time=[1,7].includes(event.index)?'14:00':'16:00'
   box.querySelector('[data-field=time]').value=event.time
  }
  if(k==='title'){
   const q=clean(el.value)
   matches=q?films.filter(f=>clean(f.title).includes(q)).slice(-24):[]
   $s('workOptions').innerHTML=matches.map(f=>'<option value="'+esc(f.title)+'">'+esc(f.year||f.dir)+'</option>').join('')
   $s('pieces').children[active].textContent=(active+1)+' · '+(el.value.slice(0,22)||'Встреча')
  }
  render()
 })
 box.addEventListener('change',e=>{
  const el=e.target,k=el.dataset.file
  if(el.dataset.field==='title'){
   const exact=matches.filter(f=>f.title===el.value)
   if(exact.length===1&&!current().poster&&!current().description){
    const f=exact[0]
    Object.assign(current(),{year:f.year||'',description:f.summary||'',poster:allowedPoster(f.poster),kp:f.kp||'',imdb:f.imdb||''})
    for(const name of ['year','description','poster','kp','imdb'])box.querySelector('[data-field='+name+']').value=current()[name]
    render()
   }
  }
  if(!k||!el.files.length)return
  const file=el.files[0]
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>12e6)return say('Нужен JPG, PNG или WebP до 12 МБ.')
  const src=URL.createObjectURL(file);uploads.push(src)
  ;(k==='upload'?current():config)[k]=src;render()
 })
 box.addEventListener('dispose',()=>{uploads.forEach(u=>URL.revokeObjectURL(u));serial++})
 async function roles(){
  const [candidates,admins]=await Promise.all([api.candidates(),api.admins()])
  const ids=new Set(admins.map(x=>x.uid))
  const people=new Map(candidates.map(x=>[x.id,x.name]))
  for(const uid of ids)if(!people.has(uid))people.set(uid,'Закрытый профиль')
  $s('staffPage').innerHTML='<h3>Администраторы</h3><p>Вы — главный администратор. Редакторы могут создавать афиши и менять общие черновики. Доступ к таблице выдаётся отдельно.</p>'+
   [...people].filter(([uid])=>/^[a-zA-Z0-9_-]{1,128}$/.test(uid)).map(([uid,name])=>'<div class="staffRow"><span>'+esc(name)+'<br><code>'+uid+'</code></span><button data-grant="'+uid+'" data-state="'+(!ids.has(uid))+'">'+(ids.has(uid)?'Снять права':'Назначить')+'</button></div>').join('')
 }
 let results=[],requestNo=0
 function invalidateSearch(){
  requestNo++;results=[];$s('tmResults').replaceChildren()
 }
 async function tmdb(){
  const q=current().title.trim()
  if(!q){box.querySelector('[data-field=title]').focus();return say('Введите название для поиска.')}
  invalidateSearch()
  const ticket=requestNo
  const panel=$s('tmResults')
  panel.textContent='Ищем в TMDB…'
  try{
   const res=await api.search(q,current().index===5?'tv':'movie')
   if(ticket!==requestNo||!box.isConnected)return
   if(!res.ok){
    panel.textContent=({401:'Войдите в кабинет повторно.',403:'Поиск доступен только администраторам клуба.',429:'Слишком много запросов. Повторите через минуту.',400:'Проверьте название фильма.'})[res.status]||'Поиск временно недоступен. Попробуйте позже.'
    return
   }
   const data=await res.json()
   if(ticket!==requestNo||!box.isConnected)return
   results=data.results
   panel.innerHTML=results.map((x,i)=>'<button type="button" data-movie="'+i+'">'+(allowedPoster(x.poster)?'<img loading="lazy" width="44" height="66" alt="" src="'+esc(x.poster)+'">':'')+'<span>'+esc(x.title)+(x.year?' · '+esc(x.year):'')+'</span></button>').join('')||'Совпадений нет. Попробуйте оригинальное название.'
  }catch{
   if(ticket===requestNo)panel.textContent='Нет связи с поиском. Попробуйте ещё раз.'
  }
 }
 function valid(){
  if(items.some(e=>!e.title.trim()||!e.date||!e.time||e.min&&(+e.min<=0||+e.min>1440)))throw Error('Проверьте название, дату, время и длительность встреч.')
 }
 async function run(b){
  const d=b.dataset,cmd=d.do
  say('')
  if('pick' in d){active=+d.pick;edit();return}
  if('movie' in d){applyFilm(results[+d.movie]);say('Данные из TMDB добавлены в афишу.');return}
  if(d.grant){
   if(confirm(b.textContent+' для '+b.previousElementSibling.innerText+'?')){
    await api.grant(d.grant,d.state==='true');await roles()
   }
   return
  }
  if(d.session){
   const e=clubAgenda.events().find(x=>x.id===d.session)
   if(e){items=[fromEvent(e)];active=0;customText=false;edit()}
   return
  }
  if(!cmd)return
  if(cmd==='close')return box.close()
  if(cmd==='editor')return edit()
  if(cmd==='plans'||cmd==='roles'){
   $s('studioWork').hidden=true;$s('staffPage').hidden=false
   if(cmd==='roles')return roles()
   const events=clubAgenda.events()
   $s('staffPage').innerHTML='<h3>Программа · заявки и итоги</h3><p>Видны только общие числа. Подтверждения собираются через афишу после встречи. Личные отметки в каталоге приватны.</p>'+
    (events.map(e=>'<div class="staffRow"><span>'+dateText(e.date)+' · '+e.time+' · '+esc(e.title)+'</span><b>Планы · '+esc(api.totals()[e.id]??'—')+' / Подтвердили · '+esc(api.confirmed()[e.id]??'—')+'</b><button data-session="'+e.id+'">В редактор</button></div>').join('')||'В таблице пока нет опубликованных встреч.')
   return
  }
  if(cmd==='add'){
   if(items.length>=12)return say('В одну афишу помещается до 12 встреч.')
   const next=blank()
   if(current().date)next.date=new Date(Date.parse(current().date+'T12:00Z')+86400000).toISOString().slice(0,10)
   items.push(next);active=items.length-1
  }
  if(cmd==='drop'&&items.length>1){items.splice(active,1);active=Math.max(0,active-1)}
  if(cmd==='earlier'||cmd==='later'){
   const j=active+(cmd==='earlier'?-1:1)
   if(items[j]){[items[active],items[j]]=[items[j],items[active]];active=j}
  }
  if(cmd==='new'){items=[blank()];active=0;customText=false}
  if(cmd==='clear')current().upload=''
  if(cmd==='resetArt'){config.logo='';config.back=''}
  if(cmd==='refresh'){customText=false;return render()}
  if(cmd==='copy'||cmd==='sheet'){
   valid()
   await navigator.clipboard.writeText(cmd==='sheet'?toSheet(ready()):$s('postCopy').value)
   return say(cmd==='sheet'?'Скопировано. Вставьте строки в лист «Афиша» с колонки A.':'Текст скопирован.')
  }
  if(cmd==='reload'){await clubAgenda.refresh();return say(clubAgenda.connected()?'В программе встреч · '+clubAgenda.upcoming().length:'Лист «Афиша» недоступен. Проверьте подключение и права таблицы.')}
  if(cmd==='search')return tmdb()
  if(cmd==='save'){
   valid()
   const value={config:{...config,logo:'',back:''},items:items.map(e=>({...e,upload:''})),copy:customText?$s('postCopy').value:''}
   await api.save(id(),value)
   drafts.set(id(),JSON.stringify(value));options();$s('saved').value=id()
   return say('Черновик сохранён. Для публикации перенесите строки в таблицу.')
  }
  if(cmd==='load'||cmd==='delete'){
   const key=$s('saved').value
   if(!drafts.has(key))return
   if(cmd==='delete'){
    if(confirm('Удалить общий черновик?')){await api.remove(key);drafts.delete(key);options()}
    return
   }
   const v=JSON.parse(drafts.get(key))
   if(!Array.isArray(v.items)||!v.items.length||v.items.length>12||v.items.some(x=>!clubInfo[x.index]||!Number.isInteger(x.index)||!/^[\w-]{1,60}$/.test(x.id)))return say('Не удалось открыть черновик.')
   config={...v.config,logo:'',back:''};items=v.items.map(fromEvent);active=0;customText=!!v.copy;$s('postCopy').value=v.copy
  }
  if(cmd.startsWith('out')){
   valid()
   const draw=await render()
   if(!draw)return
   const n=+cmd.slice(3)
   say(n===3?'Записываем видео. Оставьте вкладку открытой на 6 секунд.':'Подготовка файла…')
   box.querySelector('#studioWork').inert=true
   try{
    const blob=n===3?await video(canvas,draw):n===2?await pdf(canvas):await raster(canvas,n?'image/jpeg':'image/png')
    const ext=blob.type.split('/')[1].split(';')[0].replace('jpeg','jpg')
    download(blob,'eTV-'+items[0].date+'.'+ext);say('Файл подготовлен · '+ext.toUpperCase())
   }finally{$s('studioWork').inert=false}
   return
  }
  edit()
 }
 box.addEventListener('click',async e=>{
  const b=e.target.closest('button')
  if(!b)return
  b.disabled=true
  try{await run(b)}catch(err){say(err.message?.startsWith('Проверьте')?err.message:'Операцию выполнить не удалось. Проверьте доступ и данные.')}
  finally{b.disabled=false}
 })
 edit()
}
