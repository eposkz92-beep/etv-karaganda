import {isInstagram,defaultAddress} from './instagram-render.js'
const categoriesRu={10762:'детский',10763:'новости',10764:'реалити',10766:'мелодрама',10767:'ток-шоу',10768:'политика',28:'боевик',12:'приключения',16:'мультфильм',35:'комедия',80:'криминал',99:'документальный',18:'драма',10751:'семейный',14:'фэнтези',36:'история',27:'ужасы',10402:'музыка',9648:'детектив',10749:'мелодрама',878:'фантастика',10770:'телефильм',53:'триллер',10752:'военный',37:'вестерн',10759:'приключения',10765:'фантастика'}
let stillIndex
async function olderArtwork(e,info){
 if(info.stills?.length)return
 try{
  stillIndex??=fetch('club-stills.json',{credentials:'omit'}).then(res=>res.json())
  const entry=(await stillIndex)[(e.mediaType==='tv'?'t':'m')+e.tmdbId]
  if(!entry)return
  const [art,places,genre]=entry
  info.stills=['/'+art+'.jpg']
  if(!info.countries?.length)info.countries=places.match(/[A-Z]{2}/g)||[]
  info.genre||=genre
 }catch{stillIndex=null}
}
const regions=new Intl.DisplayNames(['ru'],{type:'region'})
const templates=[['cinema','Киноплакат'],['igSingle','Instagram · Одиночная'],['igPair','Instagram · Два фильма'],['classic','Классический'],['month','Программа месяца']]
import {painter,download,raster,pdf,video} from './poster-render.js'
const escapeHtml=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const button=(key,text)=>'<button type="button" data-do="'+key+'">'+text+'</button>'
function blank(){
 const now=new Date(clubAgenda.today()+'T12:00Z')
 now.setUTCDate(now.getUTCDate()+(6-now.getUTCDay()+7)%7)
 return {id:'e'+crypto.randomUUID(),date:now.toISOString().slice(0,10),time:'16:00',index:0,title:'',year:'',min:'',runtime:'',poster:'',description:'',link:'',kp:'',imdb:'',lift:0,px:50,py:50}
}
function fromEvent(e){
 return {...blank(),...e,poster:allowedPoster(e.poster),badge:'',still:'',upload:''}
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
 return items.map(e=>[e.date.split('-').reverse().join('.'),e.time,e.club,e.title,e.year,e.min||(Number(e.runtime)>0?Math.min(1440,+e.runtime+30):''),e.description,e.poster,e.link,'','Готово',e.id].map(text).join('\t')).join('\n')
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
 '<div id="templatePick"></div><div id="pieces" class="studioActions"></div><div class="studioActions">'+button('add','+ Встреча')+button('drop','Убрать')+button('earlier','← Раньше')+button('later','Позже →')+'</div>'+
 '<div id="eventForm"></div>'+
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
  const display=config.style==='igSingle'?[rows[active]]:rows
  if(config.style==='igSingle'&&!display[0].igImage&&!display[0].usePoster&&!display[0].upload){
   const path=backdrops.get(current())?.[0]
   if(path)display[0].igImage='https://image.tmdb.org/t/p/w1280'+path
  }
  if(!customText)$s('postCopy').value=post(rows)
  await document.fonts.ready
  const draw=await art.prepare({...config},display)
  if(ticket!==serial||!box.isConnected)return
  draw()
  $s('printSize').textContent=canvas.width+' × '+canvas.height+' · '+(config.style==='igSingle'?'Одиночная · '+(active+1):config.style==='igPair'?'Пара · первые две встречи':items.length>3?'Программа месяца':'Предпросмотр')+' · видео без звука'
  return draw
 }
 const options=()=>{
  $s('saved').innerHTML=[...drafts].map(([k,v])=>{
   try{return '<option value="'+esc(k)+'">'+esc(JSON.parse(v).items[0].title||'Без названия')+'</option>'}catch{return ''}
  }).join('')||'<option value="">Нет черновиков</option>'
 }
 const backdrops=new WeakMap()
 function layoutFields(){
  const e=current(),one=config.style==='igSingle',pair=config.style==='igPair'
  const ratio=select('format','Размер',[[0,'Публикация 4:5'],[1,'Stories / Reels 9:16'],[2,'Проектор 16:9']],config.format)
  const size=field('scale','Размер названия','range',config.scale,'min="50" max="125"')
  const custom=one||pair
  $s('styleForm').innerHTML=custom?'<div class="editPair">'+size+
   (one?field('igSingleAddress','Подпись внизу','text',config.igSingleAddress||defaultAddress):field('igAddress','Адрес на полосе','text',config.igAddress||'АДРЕС: ЕРМЕКОВА, 28 (КОЛЛЕДЖ ИМ.КУНАЕВА)')+file('back','Фон для пары'))+
   '</div>'+button('resetArt','Сбросить личные изображения'):
   '<div class="editPair">'+ratio+field('heading','Заголовок','text',config.heading)+field('footer','Подпись','text',config.footer)+field('color','Акцент','color',config.color)+size+file('logo','Логотип')+file('back','Фон')+'</div>'+button('resetArt','Вернуть фон и эмблему')
  const opts=$s('igSettings')
  opts.hidden=!custom
  if(!custom){opts.replaceChildren();return}
  const choose=(key,label,options)=>select(key,label,options,e[key]||'')
  opts.innerHTML='<p>'+(one?'В кадре выбранная встреча. Для другого фильма переключите вкладку выше.':'Слева первая встреча, справа вторая. Порядок меняется стрелками.')+'</p>'+field('igDisplayTitle','Название на афише (если отличается)')+'<div class="editPair">'+(pair?
   field('country','Страны')+field('genre','Жанр')+
   choose('igRating','Оценки',[['','Автоматически'],['scores','Кинопоиск и IMDb'],['rt','Rotten Tomatoes']])+
   field('rt','Rotten Tomatoes, %','number',e.rt,'min="0" max="100"')+
   choose('igInk','Цвет оценок',[['','Автоматически'],['#a3e0ff','Голубой'],['#f6b1ce','Розовый']])+field('igClub','Название клуба · / для переноса'):
   choose('igPosition','Эмблема и дата',[['','По клубу'],['beside','Дата рядом'],['below','Слева сверху'],['right','Справа сверху']])+
   choose('igTone','Цвет даты',[['','По клубу'],['white','Белый'],['black','Чёрный']])+
   choose('igStrip','Полоса с адресом',[['','По клубу'],['yes','Показывать'],['no','Скрыть']])+
   choose('igTitle','Название',[['','Показывать'],['hide','Уже на обложке']])+
   field('igAuthor','Дополнительная строка')+choose('igAward','Знак фестиваля',[['','Без знака'],['palm','Пальмовая ветвь']])+
   file('still','Свой кадр'))+file('badge','Своя эмблема клуба')+'</div><div id="frameChoices"></div>'
  frameChoices()
 }
 function frameChoices(){
  const box=$s('frameChoices')
  if(!box||config.style!=='igSingle')return
  const e=current(),pics=backdrops.get(e)||[]
  const auto=!e.igImage&&!e.usePoster&&!e.upload&&pics.length>0
  box.innerHTML=(pics.length?'<details><summary>Выбрать кадр из TMDB · '+pics.length+'</summary><div class="coverOptions stills">'+pics.map((path,i)=>'<button type="button" aria-label="Кадр '+(i+1)+'" data-frame="'+i+'" aria-pressed="'+(!e.still&&(auto&&i===0||e.igImage?.endsWith(path))?'true':'false')+'"><img alt="" loading="lazy" src="https://image.tmdb.org/t/p/w300'+path+'"></button>').join('')+'</div></details>':'')+
   (e.still||e.igImage||auto?button('usePoster','Вернуть постер'):'')
 }
 function edit(){
  const e=current()
  $s('templatePick').innerHTML=select('style','Шаблон',templates,config.style)
  $s('staffPage').hidden=true;$s('studioWork').hidden=false
  $s('pieces').innerHTML=items.map((x,i)=>'<button data-pick="'+i+'" aria-pressed="'+(active===i)+'">'+(i+1)+' · '+esc(x.title.slice(0,22)||'Встреча')+'</button>').join('')
  $s('eventForm').innerHTML='<label>Название фильма, книги или события<input data-field="title" aria-controls="titleHints" autocomplete="off" maxlength="200" value="'+esc(e.title)+'" placeholder="Начните вводить название"></label><div id="titleHints" hidden><div id="tmResults" aria-live="polite"></div><div id="localResults"></div></div>'+
   '<div class="editPair">'+select('index','Направление',clubInfo.map(([n],i)=>[i,n]),e.index)+field('date','Дата','date')+field('time','Начало','time')+field('min','Встреча с обсуждением, мин','number',e.min,'min="1" max="1440" placeholder="'+meetingHint(e)+'"')+
   field('runtime',e.mediaType==='tv'?'Эпизод, мин':'Хронометраж, мин','number',e.runtime,'min="1" max="1440"')+
   field('year','Год выпуска')+field('kp','Кинопоиск')+field('imdb','IMDb')+'</div><div id="metaState" role="status"></div><div id="posterChoices"></div>'+
   '<div id="igSettings" hidden></div><label>Описание<textarea data-field="description" rows="3" maxlength="700">'+esc(e.description)+'</textarea></label>'+
   field('link','Ссылка на анонс','url')+field('poster','Постер из архива или URL image.tmdb.org')+file('upload','Свой постер')+
   '<div class="editPair">'+field('px','Кадр по горизонтали','range')+field('py','По вертикали','range')+field('lift','Поднять заголовок','range',e.lift,'max="30"')+button('clear','Убрать свой постер')+'</div>'
  layoutFields()
  invalidateSearch()
  showMetadata();options();render()
 }
 const lookups=new Map(),artwork=new WeakMap(),missing=new WeakSet()
 const meetingHint=e=>+e.runtime>0?Math.min(1440,+e.runtime+30)+' (с обсуждением)':'Минуты'
 function showMetadata(){
  const event=current(),posters=artwork.get(event)||[]
  box.querySelector('[data-field=min]').placeholder=meetingHint(event)
  const pending=lookups.has(event)
  const gaps=[!event.kp&&'Кинопоиск',!event.imdb&&'IMDb',!event.runtime&&'хронометраж'].filter(Boolean)
  $s('metaState').textContent=pending?'Загружаем хронометраж, оценки и постеры…':
   missing.has(event)?'Не все данные загрузились. Можно повторить запрос.':
   artwork.has(event)&&gaps.length?'Нет данных · '+gaps.join(', ')+'. Можно заполнить вручную.':''
  const panel=$s('posterChoices')
  if(pending||!event.tmdbId){panel.replaceChildren();return}
  if(!posters.length){
   panel.innerHTML=artwork.has(event)?'Других постеров нет.':button('artwork','Загрузить постеры TMDB')
   return
  }
  const visible=panel.querySelector('details')?.open
  panel.innerHTML='<details '+(visible?'open':'')+'><summary>Выбрать другой постер · '+posters.length+'</summary><div class="coverOptions">'+posters.map((path,i)=>{
   const selected=!event.upload&&event.poster.endsWith(path)
   return '<button type="button" aria-pressed="'+selected+'" data-cover="'+i+'" aria-label="Постер '+(i+1)+'"><img loading="lazy" decoding="async" alt="" src="https://image.tmdb.org/t/p/w185'+path+'"></button>'
  }).join('')+'</div></details>'
 }
 function pickPoster(i){
  const e=current(),path=artwork.get(e)?.[i]
  if(!path)return
  e.poster='https://image.tmdb.org/t/p/w500'+path
  e.upload='';e.px=e.py=50
  if(config.style==='igSingle'){e.usePoster=true;e.still=e.igImage='';frameChoices()}
  for(const key of ['poster','px','py'])box.querySelector('[data-field='+key+']').value=e[key]
  box.querySelector('[data-file=upload]').value=''
  for(const option of box.querySelectorAll('[data-cover]'))option.setAttribute('aria-pressed',String(+option.dataset.cover===i))
  say('Постер заменён.');render()
 }
 async function fetchMetadata(e,refreshRatings){
  lookups.get(e)?.abort()
  const controller=new AbortController()
  lookups.set(e,controller);missing.delete(e);showMetadata()
  const before={runtime:e.runtime,kp:e.kp,imdb:e.imdb}
  try{
   const res=await api.search(e.tmdbId,e.mediaType,controller.signal)
   if(!res.ok)throw Error('details')
   const info=await res.json()
   await olderArtwork(e,info)
   if(lookups.get(e)!==controller||!box.isConnected)return
   artwork.set(e,info.posters.filter(path=>/^\/[\w-]+\.jpg$/.test(path)))
   backdrops.set(e,(info.stills||[]).filter(path=>/^\/[\w-]+\.jpg$/.test(path)))
   if(config.style==='igSingle'&&!e.usePoster&&!e.igImage&&!e.upload&&backdrops.get(e).length)e.igImage='https://image.tmdb.org/t/p/w1280'+backdrops.get(e)[0]
   if(!e.country)e.country=(info.countries||[]).map(code=>code==='US'?'США':regions.of(code)).join(', ')
   if(!e.genre)e.genre=categoriesRu[info.genre]||''
   if(current()===e){
    for(const key of ['country','genre']){
     const el=box.querySelector('[data-field='+key+']')
     if(el)el.value=e[key]
    }
    frameChoices()
   }
   const known=info.imdbId&&films.find(f=>f.imdbId===info.imdbId)
   if(e.rt==null||e.rt===''){
    e.rt=known?.rt??''
    const field=current()===e&&box.querySelector('[data-field=rt]')
    if(field)field.value=e.rt
   }
   for(const key of ['runtime','kp','imdb']){
    const value=info[key]||known?.[key==='runtime'?'min':key]
    if(!value||before[key]!==e[key]||(!refreshRatings&&e[key]))continue
    e[key]=key==='runtime'?value:Number(value).toFixed(1)
    if(current()===e)box.querySelector('[data-field='+key+']').value=e[key]
   }
   if(!e.poster&&artwork.get(e).length){
    e.poster='https://image.tmdb.org/t/p/w500'+artwork.get(e)[0]
    if(current()===e)box.querySelector('[data-field=poster]').value=e.poster
   }
   render()
  }catch{if(!controller.signal.aborted)missing.add(e)}
  finally{
   if(lookups.get(e)===controller){
    lookups.delete(e)
    if(current()===e&&box.isConnected)showMetadata()
   }
  }
 }
 function applyFilm(f){
  const e=current(),tmdbId=Number(f.tmdbId||f.tm)||null
  const mediaType=f.type==='tv'||f.tv||f.club==='ТВ-клуб'?'tv':'movie'
  const local=tmdbId&&films.find(x=>x.tm===tmdbId&&(x.tv||x.club==='ТВ-клуб'?'tv':'movie')===mediaType)
  lookups.get(e)?.abort();lookups.delete(e);artwork.delete(e);missing.delete(e)
  backdrops.delete(e)
  Object.assign(e,{igDisplayTitle:'',usePoster:false,country:(f.countries||local?.countries||[]).join(', '),genre:(f.genres||local?.genres||[])[0]||'',rt:f.rt??local?.rt??'',still:'',igImage:'',tmdbId,mediaType,title:f.title,year:f.year||'',description:f.summary||'',poster:allowedPoster(f.poster),runtime:f.min||local?.min||'',kp:f.kp||local?.kp||'',imdb:f.imdb||local?.imdb||'',upload:'',px:50,py:50})
  edit()
  if(tmdbId&&!f.book)fetchMetadata(e,true)
 }
 let matches=[],timer,controller
 box.addEventListener('input',e=>{
  const el=e.target,k=el.dataset.field
  if(el.id==='postCopy')customText=true
  if(!k)return
  const event=current(),style=!!el.closest('#styleForm,#templatePick')
  const data=style?config:event
  data[k]=['index','format','px','py','lift','scale'].includes(k)?+el.value:el.value
  if(k==='style'||k==='index')layoutFields()
  if(k==='poster')showMetadata()
  if(k==='runtime')box.querySelector('[data-field=min]').placeholder=meetingHint(event)
  if(k==='title'&&event.tmdbId){
   lookups.get(event)?.abort();lookups.delete(event);artwork.delete(event);missing.delete(event)
   event.tmdbId=null;backdrops.delete(event);frameChoices();showMetadata()
  }
  if(k==='index'||k==='title')suggest(e.isComposing)
  if(k==='index'){
   event.time=[1,7].includes(event.index)?'14:00':'16:00'
   box.querySelector('[data-field=time]').value=event.time
  }
  if(k==='title'){
   $s('pieces').children[active].textContent=(active+1)+' · '+(el.value.slice(0,22)||'Встреча')
  }
  render()
 })
 box.addEventListener('change',e=>{
  const el=e.target,k=el.dataset.file
  if(!k||!el.files.length)return
  const file=el.files[0]
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>12e6)return say('Нужен JPG, PNG или WebP до 12 МБ.')
  const src=URL.createObjectURL(file);uploads.push(src)
  ;(['upload','badge','still'].includes(k)?current():config)[k]=src
  if(k==='upload'){
   if(config.style==='igSingle'){current().still=current().igImage='';current().usePoster=true}
   showMetadata()
  }
  frameChoices();render()
 })
 box.addEventListener('dispose',()=>{invalidateSearch();for(const c of lookups.values())c.abort();lookups.clear();uploads.forEach(u=>URL.revokeObjectURL(u));serial++})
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
  requestNo++
  clearTimeout(timer)
  controller?.abort()
  results=[];matches=[]
  $s('titleHints').hidden=true
  $s('tmResults').replaceChildren()
  $s('localResults').replaceChildren()
 }
 function suggest(composing=false){
  invalidateSearch()
  const {title,index}=current(),q=title.trim()
  if(!q||composing)return
  const book=index===1||index===7,needle=clean(q)
  matches=needle?[...new Map(films.filter(f=>!!f.book===book&&clean(f.title).includes(needle)).map(f=>[f.key,f])).values()].slice(-8):[]
  if(matches.length)$s('localResults').innerHTML='<small>Архив клуба</small>'+matches.map((f,i)=>'<button type="button" data-local="'+i+'">'+esc([f.title,f.year,f.dir].filter(Boolean).join(' · '))+'</button>').join('')
  $s('titleHints').hidden=book&&!matches.length
  if(book)return
  const type=index===5?'tv':'movie'
  const ticket=requestNo
  $s('tmResults').textContent=type==='tv'?'Сериалы TMDB…':'Фильмы TMDB…'
  timer=setTimeout(()=>tmdb(q,type,ticket),400)
 }
 box.addEventListener('compositionend',e=>{if(e.target.dataset.field==='title')suggest()})
 box.addEventListener('keydown',e=>{
  if(e.target.dataset.field!=='title'||$s('titleHints').hidden||e.isComposing)return
  if(e.key==='Escape'){e.preventDefault();invalidateSearch()}
  if(e.key==='ArrowDown'){e.preventDefault();$s('titleHints').querySelector('button')?.focus()}
 })
 async function tmdb(q,type,ticket){
  if(ticket!==requestNo||!box.isConnected)return
  controller=new AbortController()
  const panel=$s('tmResults')
  panel.textContent='Ищем в TMDB…'
  try{
   const res=await api.search(q,type,controller.signal)
   if(ticket!==requestNo||!box.isConnected)return
   if(!res.ok){
    panel.textContent=({401:'Войдите в кабинет повторно.',403:'Поиск доступен только администраторам клуба.',429:'Слишком много запросов. Повторите через минуту.',400:'Проверьте название фильма.'})[res.status]||'Поиск временно недоступен. Попробуйте позже.'
    return
   }
   const data=await res.json()
   if(ticket!==requestNo||!box.isConnected)return
   results=data.results
   panel.innerHTML=results.length?'<small>TMDB</small>'+results.map((x,i)=>'<button type="button" data-movie="'+i+'">'+(allowedPoster(x.poster)?'<img loading="lazy" width="44" height="66" alt="" src="'+esc(x.poster)+'">':'')+'<span>'+esc(x.title)+(x.year?' · '+esc(x.year):'')+'</span></button>').join(''):'В TMDB совпадений нет. Попробуйте оригинальное название.'
  }catch{
   if(ticket===requestNo)panel.textContent='Нет связи с поиском. Попробуйте ещё раз.'
  }
 }
 function valid(){
  if(items.some(e=>e.runtime&&(+e.runtime<=0||+e.runtime>1440)))throw Error('Проверьте хронометраж.')
  if(items.some(e=>!e.title.trim()||!e.date||!e.time||e.min&&(+e.min<=0||+e.min>1440)))throw Error('Проверьте название, дату, время и длительность встреч.')
 }
 async function run(b){
  const d=b.dataset,cmd=d.do
  say('')
  if('pick' in d){active=+d.pick;edit();return}
  if('frame' in d){
   const e=current(),path=backdrops.get(e)?.[+d.frame]
   if(!path)return
   e.igImage='https://image.tmdb.org/t/p/w1280'+path;e.still='';e.usePoster=false
   frameChoices();render();return
  }
  if(cmd==='usePoster'){current().usePoster=true;current().igImage=current().still='';layoutFields();render();return}
  if('cover' in d)return pickPoster(+d.cover)
  if(cmd==='artwork')return fetchMetadata(current(),false)
  if('local' in d){applyFilm(matches[+d.local]);say('Данные из архива добавлены в афишу.');return}
  if('movie' in d){applyFilm(results[+d.movie]);say('Данные добавлены в афишу.');return}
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
  if((cmd.startsWith('out')||cmd==='save'||cmd==='sheet')&&items.some(e=>lookups.has(e)))return say('Дождитесь загрузки данных фильма.')
  if(cmd==='close')return box.close()
  if(cmd==='editor')return edit()
  if(cmd==='plans'||cmd==='roles'){
   invalidateSearch()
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
  if(cmd==='resetArt'){config.logo='';config.back='';current().usePoster=false;current().badge=current().still=current().igImage=''}
  if(cmd==='refresh'){customText=false;return render()}
  if(cmd==='copy'||cmd==='sheet'){
   valid()
   await navigator.clipboard.writeText(cmd==='sheet'?toSheet(ready()):$s('postCopy').value)
   return say(cmd==='sheet'?'Скопировано. Вставьте строки в лист «Афиша» с колонки A.':'Текст скопирован.')
  }
  if(cmd==='reload'){await clubAgenda.refresh();return say(clubAgenda.connected()?'В программе встреч · '+clubAgenda.upcoming().length:'Лист «Афиша» недоступен. Проверьте подключение и права таблицы.')}
  if(cmd==='save'){
   valid()
   const value={config:{...config,logo:'',back:''},items:items.map(e=>{
    const frame=config.style==='igSingle'&&!e.usePoster&&!e.upload&&backdrops.get(e)?.[0]
    return {...e,igImage:e.igImage||(frame?'https://image.tmdb.org/t/p/w1280'+frame:''),upload:'',still:'',badge:''}
   }),copy:customText?$s('postCopy').value:''}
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
   if(config.style==='igPair'&&items.length<2)return say('Добавьте вторую встречу для парной афиши.')
   if(isInstagram(config.style)){
    const output=config.style==='igPair'?items.slice(0,2):[current()]
    if(output.some(e=>!e.title.trim()||!e.date||!e.time))return say('Проверьте название, дату и время.')
   }else valid()
   const draw=await render()
   if(!draw)return
   const n=+cmd.slice(3)
   say(n===3?'Записываем видео. Оставьте вкладку открытой на 6 секунд.':'Подготовка файла…')
   box.querySelector('#studioWork').inert=true
   try{
    const blob=n===3?await video(canvas,draw):n===2?await pdf(canvas):await raster(canvas,n?'image/jpeg':'image/png')
    const ext=blob.type.split('/')[1].split(';')[0].replace('jpeg','jpg')
    download(blob,'eTV-'+(config.style==='igSingle'?current():items[0]).date+'.'+ext);say('Файл подготовлен · '+ext.toUpperCase())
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
