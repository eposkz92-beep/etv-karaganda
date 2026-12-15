import {studio} from './studio.js'
import {initializeApp} from 'firebase/app'
import {getAuth,GoogleAuthProvider,signInWithPopup,createUserWithEmailAndPassword,signInWithEmailAndPassword,sendEmailVerification,sendPasswordResetEmail,signOut,onAuthStateChanged,connectAuthEmulator,deleteUser} from 'firebase/auth'
import {getFirestore,onSnapshot,connectFirestoreEmulator,doc,getDoc,getDocs,collection,query,where,limit,setDoc,updateDoc,deleteDoc,deleteField,serverTimestamp,writeBatch,runTransaction} from 'firebase/firestore'

const ui=$('memberUI'),dialogEl=$('detail'),link=$('profileLink')
const tabs={mine:'Мой профиль',library:'Коллекция',community:'Сообщество'}
const community={people:'Участники',friends:'Друзья',requests:'Заявки',top:'Рейтинг клуба'}
const access={public:'Все посетители',members:'Только участники',friends:'Только друзья',private:'Только я'}
const labels={time:'С известной длительностью',views:'Просмотрено',wish:'Хочу посмотреть',books:'Прочитано',readLater:'Хочу прочитать',favorite:'Любимые',score:'Мои оценки',visits:'Посещения'}
const gear='<svg viewBox="0 0 24 24" width="23" height="23" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linejoin="round" aria-hidden="true"><path d="M9.5 3.8 10 2h4l.5 1.8 2 .95 1.9-.65 2.8 3-1 1.85.7 1.95L23 12l-1 3.6-2 .25-1.4 1.8.35 2.05-3.5 1.85-1.55-1.4h-3.8l-1.55 1.4-3.5-1.85.35-2.05-1.4-1.8-2-.25L1 12l2.1-1.1.7-1.95-1-1.85 2.8-3 1.9.65Z"/><circle cx="12" cy="12" r="3.6"/></svg>'
let recent=[],previousTab='mine'
let auth,db,user,profile,people=[],links=[],visits=new Set(),current='mine',list='views',filter='',mode='login',ready=false,busy=false,active=-1,epoch=0,opened=false
const names=new Map(),works=new Map(),eventKeys=new Map(),keys=new Map()
const D=(path)=>doc(db,path),P=(id=user.uid)=>D('etvProfiles/'+id),profilePath=()=> 'etvProfiles/'+user.uid
const num=n=>n.toLocaleString('ru',{maximumFractionDigits:1})
const loading='<p role="status">Загрузка…</p>'
const action=(id,label,v='',cls='')=>'<button type="button" class="mcBtn '+cls+'" '+((id==='tab'||(id==='list'&&current==='library'))&&!person?'aria-pressed="'+(cls==='on')+'" ':'')+'data-cmd="'+id+'" data-v="'+esc(v)+'">'+label+'</button>'
const optionsFor=(map,selected)=>Object.entries(map).map(([v,label])=>'<option value="'+esc(v)+'" '+(v===String(selected)?'selected':'')+'>'+esc(label)+'</option>').join('')
const chip=(n,s,field)=>'<button type="button" data-cmd="list" data-v="'+field+'"><strong>'+esc(n)+'</strong><span>'+s+'</span></button>'
const txt=(t)=>'<p class="hint">'+t+'</p>'
const openProfile=()=>{dialogEl.close();if(!auth&&link.href.startsWith('https://kinoclub-etv.web.app/'))location.assign(link.href);else navigate('profile')}
const readList=async(path,...constraints)=>(await getDocs(query(collection(db,path),...constraints))).docs.map(d=>({...d.data(),uid:d.id}))
const ownList=path=>readList(path,where('author','==',user.uid))
function warn(message){
 if(!dialogEl.open&&location.hash!=='#profile'){
  const toast=document.createElement('div');toast.className='markNotice';toast.role='alert';document.body.append(toast);toast.textContent=message;setTimeout(()=>toast.remove(),5000);return
 }
 const root=dialogEl.open?dialogEl:ui
 let box=root.querySelector('.mcMessage')
 if(!box){box=document.createElement('p');box.className='mcMessage';box.role='alert';root.prepend(box)}
 box.textContent=message;box.scrollIntoView({block:'nearest'})
}
function failure(e){if(DEMO)console.error("ERROR",e.message,e.stack?.slice(0,260));
 const messages={'auth/user-disabled':'Доступ к аккаунту отключён.','auth/invalid-email':'Проверьте адрес почты.','auth/too-many-requests':'Слишком много попыток. Повторите позднее.','auth/network-request-failed':'Не удалось связаться с Firebase. Проверьте подключение.','auth/popup-closed-by-user':'Окно входа закрыто.','auth/popup-blocked':'Разрешите всплывающие окна для входа через Google.','auth/unauthorized-domain':'Адрес сайта ещё не подключён к авторизации.','auth/operation-not-allowed':'Этот способ входа ещё не включён в Firebase.','auth/configuration-not-found':'Авторизация ещё не подключена.','auth/requires-recent-login':'Выйдите и войдите заново, затем повторите.','permission-denied':'Недостаточно прав. Проверьте подтверждение почты и повторите позднее.','auth/weak-password':'Выберите более длинный пароль.'}
 warn(messages[e?.code]||(e?.code?.startsWith('auth/')?'Не удалось войти. Проверьте данные или восстановите пароль.':'Не удалось сохранить или загрузить данные. Повторите попытку.'))
}
async function digest(value){
 const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)))
 return 'w'+Array.from(bytes.slice(0,12),x=>x.toString(16).padStart(2,'0')).join('')
}
async function indexArchive(){
 await Promise.all(films.map(async f=>{
  let key=String(f.key)
  if(!f.year&&!f.id)key=[f.club,f.title,f.dir,f.date].join('|')
  const [k,e]=await Promise.all([digest(key),digest(f.date+'|'+f.club+'|'+key)])
  keys.set(f.idx,k);eventKeys.set(f.idx,e)
 }))
 for(const f of films)works.set(keys.get(f.idx),f)
}
function profileLabel(text){
 link.textContent=text
 link.removeAttribute('aria-label')
 link.removeAttribute('aria-busy')
}
async function init(){
 await indexArchive()
 if(!DEMO&&location.hostname!=='kinoclub-etv.web.app'){profileLabel('Войти');link.href='https://kinoclub-etv.web.app/#profile';ui.innerHTML='<h1>Кабинет</h1><a class="btn" href="'+link.href+'">Войти на основном сайте</a>';return}
 const cfg=DEMO?{apiKey:'demo-key',projectId:'demo-kinoclub',appId:'demo',authDomain:'localhost'}:{...await (await fetch('/__/firebase/init.json')).json(),appId:'1:959394594848:web:257cd8b8a53a6d67917c45'}
 const app=initializeApp(cfg)
 auth=getAuth(app);db=getFirestore(app);auth.languageCode='ru'
 if(DEMO){connectAuthEmulator(auth,'http://127.0.0.1:9197',{disableWarnings:true});connectFirestoreEmulator(db,'127.0.0.1',8197)}
 onAuthStateChanged(auth,account=>session(account).catch(loadError))
}
function loadError(e){
 ui.innerHTML='<h2>Не удалось открыть кабинет</h2>'+action('retry','Повторить')+action('logout','Выйти')
 failure(e)
}
let libraryPage=1,preferences=null
const historyRef=()=>D(profilePath()+'/preferences/recent')
function historyKeys(doc){
 const ids=doc.data()?.order
 return typeof ids==='string'?ids.match(/w[0-9a-f]{24}/g)||[]:[]
}
const preferenceRef=()=>D(profilePath()+'/preferences/views')
const sections=['catalog','photos','stats','library']
function decodeView(value){
 try{const x=JSON.parse(value);return x&&typeof x==='object'&&!Array.isArray(x)?x:{}}catch{return {}}
}
function rememberLibrary(){
 if(profile&&preferences)preferences.write('library',{current:current==='settings'?previousTab:current,list,filter,libraryPage})
}
function restoreLibrary(state,initial){
 if(state.filter&&['views','wish'].includes(state.list)&&films.some(f=>f.book&&f.club===state.filter))state={...state,list:state.list==='views'?'books':'readLater'}
 if(initial)current=typeof state.current==='string'&&(Object.hasOwn(tabs,state.current)||Object.hasOwn(community,state.current))?state.current:'mine'
 list=typeof state.list==='string'&&Object.hasOwn(labels,state.list)?state.list:'views'
 filter=films.some(f=>f.club===state.filter)?state.filter:''
 libraryPage=Number.isSafeInteger(state.libraryPage)&&state.libraryPage>0?state.libraryPage:1
 if(!initial&&current==='library'&&!person&&location.hash==='#profile'&&$('personal'))library()
}
function startPreferences(snapshot){
 const ref=preferenceRef(),prefix='etv:pending:'+user.uid+':'
 const values=snapshot.data()||{},dirty={},sending={}
 let timer,unsubscribe,closed=false
 // Persist only writes not yet acknowledged, including a search followed by an immediate close.
 for(const key of sections){
  try{
   const pending=localStorage.getItem(prefix+key)
   if(pending)values[key]=dirty[key]=pending
  }catch{}
 }
 function flush(){
  clearTimeout(timer)
  const patch={}
  for(const [key,value] of Object.entries(dirty))if(sending[key]!==value)patch[key]=sending[key]=value
  if(!Object.keys(patch).length)return
  setDoc(ref,patch,{merge:true}).then(()=>{
   for(const [key,value] of Object.entries(patch)){
    if(sending[key]===value)delete sending[key]
    if(dirty[key]===value)delete dirty[key]
    try{if(localStorage.getItem(prefix+key)===value)localStorage.removeItem(prefix+key)}catch{}
   }
  }).catch(()=>{
   for(const key of Object.keys(patch))delete sending[key]
   if(!closed)warn('Фильтры не синхронизированы. Проверьте подключение и обновите страницу.')
  })
 }
 const store={
  read:key=>decodeView(values[key]),
  write(key,data){
   if(closed)return
   const value=JSON.stringify(data)
   if(values[key]===value)return
   values[key]=dirty[key]=value
   try{localStorage.setItem(prefix+key,value)}catch{}
   clearTimeout(timer)
   if(key==='catalog'||key==='photos')timer=setTimeout(flush,400)
   else flush()
  },
  close(erase=false){
   if(closed)return
   closed=true;unsubscribe();clearTimeout(timer)
   window.removeEventListener('pagehide',flush)
   document.removeEventListener('visibilitychange',hidden)
   if(!erase)flush()
   else for(const key of sections)try{localStorage.removeItem(prefix+key)}catch{}
  }
 }
 function hidden(){if(document.hidden)flush()}
 window.addEventListener('pagehide',flush)
 document.addEventListener('visibilitychange',hidden)
 preferences=store
 useViews(store)
 restoreLibrary(store.read('library'),true)
 unsubscribe=onSnapshot(ref,snap=>{
  if(closed||snap.metadata.hasPendingWrites||snap.metadata.fromCache)return
  const remote=snap.data()||{}
  for(const key of sections){
   if(dirty[key]||values[key]===remote[key])continue
   values[key]=remote[key]
   if(key==='library')restoreLibrary(store.read(key),false)
   else applyView(key)
  }
 },()=>{if(!closed)warn('Не удалось обновить фильтры. Перезагрузите страницу.')})
 flush()
}
let wantsAgenda=false,owner=false,staff=false,planIds=[],numbers={},responses={},confirmed={},watchers=[],staffStop
function clearProgramme(){
 for(const close of watchers)close()
 watchers=[];numbers={};planIds=[];responses={};confirmed={}
}
function syncProgram(){
 clubAgenda.update(!!profile&&ready,planIds,numbers,responses)
}
function watchProgram(events){
 clearProgramme()
 if(!db)return
 const seq=epoch
 if(profile&&ready)watchers.push(onSnapshot(collection(db,profilePath()+'/plans'),snap=>{
  if(seq!==epoch)return
  planIds=snap.docs.map(d=>d.id)
  syncProgram()
 }))
 if(profile&&ready)watchers.push(onSnapshot(collection(db,profilePath()+'/responses'),snap=>{
  if(seq!==epoch)return
  responses=Object.fromEntries(snap.docs.map(d=>[d.id,d.data().score]))
  syncProgram()
 }))
 for(const e of events.filter(e=>e.end>Date.now()||staff)){
  if(staff)watchers.push(onSnapshot(D('etvConfirmed/'+e.id),snap=>{
   if(seq===epoch)confirmed[e.id]=snap.data()?.n||0
  }))
  watchers.push(onSnapshot(D('etvPlanCounts/'+e.id),snap=>{
   if(seq!==epoch)return
   numbers[e.id]=snap.data()?.n||0
   syncProgram()
  }))
 }
 syncProgram()
}
async function togglePlan(event,remove){
 if(!profile||(!remove&&event.end<=Date.now()))return
 const plan=D(profilePath()+'/plans/'+event.id),count=D('etvPlanCounts/'+event.id)
 await runTransaction(db,async tx=>{
  const [p,c]=await Promise.all([tx.get(plan),tx.get(count)])
  if(remove!==p.exists())return
  if(remove)tx.delete(plan)
  else tx.set(plan,{at:serverTimestamp()})
  tx.set(count,{n:(c.data()?.n||0)+(remove?-1:1)})
 })
}
async function respond(event,score){
 if(!profile||event.end>Date.now())return
 const ref=D(profilePath()+'/responses/'+event.id),total=D('etvConfirmed/'+event.id)
 await runTransaction(db,async tx=>{
  const [record,count]=await Promise.all([tx.get(ref),tx.get(total)])
  if(record.exists()!==(score===null))return
  if(score===null)tx.delete(ref)
  else tx.set(ref,{at:serverTimestamp(),score})
  tx.set(total,{n:(count.data()?.n||0)+(score===null?-1:1)})
 })
}
async function transfer(key,i){
 const seq=epoch
 if(!profile||!Object.hasOwn(responses,key))return
 const score=responses[key]
 if(!attended(i))await change('visit',i,i)
 if(seq===epoch&&score&&!marks(i)?.score)await change('rate',score,i)
 if(seq===epoch)syncProgram()
}
function stopStudio(){
 if($('studio')){$('studio').dispatchEvent(new Event('dispose'));$('studio').remove()}
}
function staffLink(){
 ui.querySelector('[data-cmd="studio"]')?.remove()
 if(staff)ui.querySelector('.tabs')?.insertAdjacentHTML('beforeend',action('studio','Управление клубом'))
 else stopStudio()
}
async function staffAccess(seq){
 const token=await user.getIdTokenResult()
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode((user.email||'').toLowerCase()))
 if(seq!==epoch)return
 owner=token.signInProvider==='google.com'&&Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')==='d56ce5a222b77ee0935ac8205c583fce0fd16d1f1ac15e6e001100342becfb3d'
 staffStop=onSnapshot(D('etvStaff/'+user.uid),snap=>{
  if(seq!==epoch)return
  staff=owner||snap.exists()
  staffLink()
  if(staff)watchProgram(clubAgenda.events())
 })
}
async function openStudio(){
 if(!staff||!profile)return
 const seq=epoch
 const drafts=await readList('etvStudio',limit(100))
 if(!staff||seq!==epoch)return
 stopStudio()
 const box=document.createElement('dialog')
 box.id='studio';document.body.append(box)
 box.onclose=()=>{if(box.isConnected)stopStudio()}
 box.showModal()
 studio(box,{owner,drafts,
  async search(query,type,signal){
   if(!staff||seq!==epoch)throw Error('session')
   const token=await user.getIdToken()
   if(!staff||seq!==epoch)throw Error('session')
   return fetch('https://kinoclub-etv-tmdb.etv-github.workers.dev/search',{
    method:'POST',mode:'cors',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',redirect:'error',
    headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
    body:JSON.stringify(typeof query==='number'?{tmdbId:query,type}:{query,type}),signal:AbortSignal.any([signal,AbortSignal.timeout(23000)])
   })
  },
  totals:()=>numbers,confirmed:()=>confirmed,
  save:(key,value)=>setDoc(D('etvStudio/'+key),{text:JSON.stringify(value),at:serverTimestamp()}),
  remove:key=>deleteDoc(D('etvStudio/'+key)),
  admins:()=>readList('etvStaff'),
  grant:(uid,yes)=>yes?setDoc(D('etvStaff/'+uid),{since:serverTimestamp()}):deleteDoc(D('etvStaff/'+uid)),
  candidates:async()=>{await loadPeople();return people.filter(p=>p.uid!==user.uid).map(p=>({id:p.uid,name:p.nick}))}
 })
}
async function session(account){
 staffStop?.();owner=false;staff=false;stopStudio();clearProgramme()
 clubAgenda.update(false,[],{})
 if(preferences){preferences.close();preferences=null;useViews(null)}
 const seq=++epoch;if(!account)mode='login';person=null;user=account;profile=null;recent=[];people=[];links=[];visits=new Set();names.clear();ready=false;current='mine';list='views';filter='';libraryPage=1;opened=false
 syncPosters();ui.innerHTML=loading;profileLabel(user?'Кабинет':'Войти')
 if(dialogEl.open&&dialogEl.querySelector('#actions,#visitDates'))dialogEl.close()
 let old=new Set()
 if(user?.emailVerified){
  const d=await getDoc(P())
  if(seq!==epoch)return
  profile=d.exists()?d.data():null
  if(profile){
   const [rows,settings,history]=await Promise.all([readList(profilePath()+'/visits'),getDoc(preferenceRef()),getDoc(historyRef())])
   if(seq!==epoch)return
   recent=historyKeys(history);visits=new Set(rows.map(x=>x.uid));startPreferences(settings)
   old=new Set(rows.filter(x=>x.when?.toMillis?.()<Date.UTC(2026,11,17)).map(x=>x.uid)) // one-time backfill for visits marked before attendance implied watching
  }
 }
 ready=true;watchProgram(clubAgenda.events())
 if(profile)staffAccess(seq).catch(()=>{})
 syncPosters();if(!profile||location.hash==='#profile')page()
 if(profile&&wantsAgenda){wantsAgenda=false;if(location.hash==='#profile')navigate('agenda')}
 if(profile&&pending!=null&&location.hash==='#profile'){const i=pending;pending=null;details(i);$('actions')?.scrollIntoView()}
 const flag='etv:viewsFromVisits:'+user?.uid
 if(user&&!localStorage.getItem(flag))(async()=>{
  const seen=new Set()
  // newest meeting of each film decides its place in recent history
 for(const f of films.filter(f=>old.has(eventKeys.get(f.idx))&&!f.book).sort((a,b)=>b.date.localeCompare(a.date)).filter(f=>!seen.has(keys.get(f.idx))&&seen.add(keys.get(f.idx))).reverse()){
   const k=keys.get(f.idx)
   if(seq!==epoch)return
   if(!profile.shelf[k]?.views)await change('toggle','views',f.idx)
  }
  if(seq===epoch)localStorage.setItem(flag,'1')
 })().catch(()=>{})
}
function authForm(){
 const reg=mode==='new',reset=mode==='reset'
 return '<section class="authCard"><small>Киноклуб eTV · Караганда</small><h1>'+(reg?'Регистрация':reset?'Новый пароль':'Личный кабинет')+'</h1>'+txt(reset?'Укажите адрес, на который отправить ссылку.':'Оценивайте фильмы и книги, отмечайте встречи и собирайте свою коллекцию.')+
 (!reset?action('google','<b>G</b> Продолжить с Google','','googleBtn')+'<div class="divider">или по почте</div>':'')+
 '<form data-form="auth"><label>Электронная почта<input type="email" spellcheck="false" required name="email" autocomplete="email" placeholder="name@example.com"></label>'+
 (reset?'':'<label>Пароль<input type="password" name="password" required autocomplete="'+(reg?'new':'current')+'-password" '+(reg?'minlength="12" placeholder="Не менее 12 символов"':'')+'></label>')+
 '<button class="btn">'+(reg?'Зарегистрироваться':reset?'Получить ссылку':'Войти')+'</button></form><div class="mcRow">'+action('mode',reg||reset?'Ко входу':'Создать аккаунт',reg||reset?'login':'new','textBtn')+(!reg&&!reset?action('mode','Забыли пароль?','reset','textBtn'):'')+'</div>'+
 txt('Почта используется для входа и восстановления доступа. Публичный профиль создаётся отдельно. Сеанс действует в этой вкладке.')+action('community','Открытые профили','','textBtn')+'</section>'
}
function editor(){
 const p=profile||{nick:'',access:'public'}
 return '<section class="authCard"><h2>'+(profile?'Настройки профиля':'Создайте профиль')+'</h2><form data-form="profile"><label>Псевдоним<input name="nick" spellcheck="false" required minlength="2" maxlength="32" value="'+esc(p.nick)+'" placeholder="Например, Киноман" autocomplete="off"></label><label>Кто видит профиль и списки<select name="access">'+optionsFor(access,p.access)+'</select></label>'+
 txt('По умолчанию всем видны псевдоним, ваши оценки, списки и число просмотров. Почта и посещения доступны только вам. Отзывы, комментарии и лайки видны участникам при любой настройке. Не указывайте в них личные данные.')+
 '<button class="btn">Сохранить профиль</button></form><div class="mcRow">'+action('logout','Выйти')+action('export','Скачать данные')+action('erase','Удалить аккаунт','','danger')+'</div>'+txt('Поиск и фильтры синхронизируются между устройствами и видны только вам. Данные аккаунта хранятся в Firebase до удаления. Для удаления потребуется недавний вход. Открытые данные могут быть скопированы другими людьми. После закрытия профиля новая видимость применяется при следующей загрузке другими участниками.')+'</section>'
}
function page(){
 if(!ready||!auth)return;person=null
 if(!user){ui.innerHTML=authForm();if(wantsAgenda)ui.querySelector('h1').insertAdjacentHTML('afterend',txt('После входа вернём вас к афише. Чтобы просто прийти на встречу, регистрация не нужна.'));if(pending!=null)ui.querySelector('h1').insertAdjacentHTML('afterend',txt('После входа откроется «'+esc(films[pending].title)+'». Выберите отметку в карточке.'));return}
 if(!user.emailVerified){ui.innerHTML='<section class="authCard"><h2>Подтвердите почту</h2>'+txt('Откройте ссылку в письме, затем вернитесь в эту вкладку.')+action('verified','Я подтвердил почту','','on')+action('resend','Повторить отправку')+action('logout','Выйти')+action('erase','Отменить регистрацию','','danger')+'</section>';return}
 if(!profile){ui.innerHTML=editor();return}
 const socialTab=Object.hasOwn(community,current)
 const nav=Object.entries(tabs).map(([k,v])=>action('tab',v,k,current===k||(k==='community'&&socialTab)?'on':'')).join('')
 ui.innerHTML='<div class="who"><h1>'+esc(profile.nick)+'</h1><button type="button" class="settingsKey" data-cmd="tab" data-v="settings" title="Настройки" aria-label="Настройки" aria-pressed="'+(current==='settings')+'">'+gear+'</button></div><div class="mcRow tabs" role="group" aria-label="Личный кабинет">'+nav+'</div><div id="personal"></div>'
 staffLink()
 const panel=$('personal')
 if(current==='settings')panel.innerHTML=editor()
 else if(current==='mine'){
  panel.innerHTML=overview(profile,true)
  const slot=$('forYou')
  if(slot){
   const render=()=>{
    if(!slot.isConnected||!profile)return
    const rows=suggestions().slice(0,6)
    const ids=rows.map(x=>x.f.idx).join(',')
    if(slot.dataset.rows===ids)return
    slot.dataset.rows=ids
    slot.innerHTML=rows.length?'<h2>Рекомендации</h2>'+txt('По любимым работам, высоким оценкам и совпадениям вкусов с участниками.')+grid(rows):txt('Добавьте любимые работы или поставьте оценку от 4 звёзд, чтобы получить рекомендации.')
   }
   render()
   if(!opened&&shelf(profile).some(x=>x.score>=8))loadPeople().then(render).catch(()=>{})
  }
 }
 else if(current==='library')library()
 else{
  if(!socialTab)current='people'
  panel.innerHTML='<div class="mcRow listChoices" role="group" aria-label="Сообщество">'+Object.entries(community).map(([k,v])=>action('tab',v,k,current===k?'on':'')).join('')+'</div><div id="socialBody">'+loading+'</div>'
  social($('socialBody'),current).catch(failure)
 }
}
function shelf(p){return Object.entries(p.shelf).filter(([k])=>works.has(k)).map(([k,m])=>({...m,k,f:works.get(k)}))}
function entries(p,field,club=''){
 const byClub=club?new Map(films.filter(f=>f.club===club).map(f=>[keys.get(f.idx),f])):works
 return shelf(p).map(x=>({...x,f:byClub.get(x.k)})).filter(x=>x.f&&matchesList(x,field))
}
function matchesList(x,field){
 return field==='books'?x.views&&x.f.book:field==='views'?x.views&&!x.f.book:field==='wish'?x.wish&&!x.f.book:field==='readLater'?x.wish&&x.f.book:field==='time'?x.views&&!x.f.book&&x.f.min:field==='seen'?x.views:x[field]
}
function personalMeta({score,views,f}){
 return (views>1?txt((f.book?'Прочтений':'Просмотров')+' · '+views):'')+(score?'<div class="starsText" title="Оценка '+num(score/2)+' из 5">★ '+num(score/2)+'</div>':'')
}
function grid(rows,dated=false){
 return rows.length?'<div class="grid">'+rows.map((row,i)=>'<div class="shelfItem">'+card(row.f,i,1,!dated,!person)+'<div class="personalMeta">'+personalMeta(row)+'</div></div>').join('')+'</div>':txt('Здесь пока нет записей. Выберите фильм или книгу в каталоге.')
}
function updateLibraryCard(k,cmd){
 if(current!=='library'||list==='visits')return false
 if(cmd==='visit')return true
 const entry=entries(profile,list,filter).find(row=>row.k===k)
 if(!entry)return false
 const card=$('personal')?.querySelector('.filmOpen[data-num="'+entry.f.idx+'"]')
 if(!card)return false
 const meta=card.closest('.film').nextElementSibling
 const content=personalMeta(entry)
 if(meta.innerHTML!==content)meta.innerHTML=content
 return true
}
function most(arr){const counter=new Map();for(const x of arr.filter(Boolean))counter.set(x,(counter.get(x)||0)+1);return [...counter].sort((a,b)=>b[1]-a[1])[0]?.[0]||'—'}
function overview(p,self){
 const all=shelf(p),seen=all.filter(x=>x.views),scored=all.filter(x=>x.score).sort((a,b)=>b.score-a.score),watched=seen.filter(x=>!x.f.book)
 const withTime=watched.filter(x=>x.f.min),hours=withTime.reduce((n,x)=>n+x.f.min*x.views,0)/60
 const days=new Set(visitedEvents().map(f=>f.date)).size
 const average=scored.length?num(scored.reduce((n,x)=>n+x.score,0)/2/scored.length):'—'
 const stats=[chip(watched.length,'Просмотрено','views'),chip(seen.length-watched.length,'Прочитано','books'),chip(num(hours),'Часов кино','time'),chip(average,'Средняя из 5','score')]
 if(self)stats.push(chip(days,'Дней в клубе','visits'))
 const goals=[['Первый кадр',watched.length,1],['Киноман',watched.length,100],['Легенда клуба',watched.length,500],['Критик',scored.length,100],['Книголюб',seen.length-watched.length,25],['Кинопутешественник',new Set(watched.flatMap(x=>x.f.countries)).size,30],['Выживший',watched.filter(x=>x.f.club==='Хоррор-клуб').length,30]]
 if(!all.length&&(!self||!visits.size))return self?
  '<section class="welcome"><h2>С чего начнём?</h2><p>Выберите фильм или книгу в каталоге. Галочка отмечает просмотренное или прочитанное, закладка сохраняет на потом, а сердце добавляет в любимые.</p><a href="#films" class="btn">Открыть каталог</a></section>':txt('В коллекции пока нет работ.')
 const pending=all.filter(x=>x.wish||x.favorite).slice(0,6)
 const latest=self?recent.map(k=>all.find(x=>x.k===k&&x.views&&!x.f.book)).filter(Boolean).slice(0,6):[]
 const clubs=uniq(films.map(f=>f.club)).map(c=>{
  const total=new Set(films.filter(f=>f.club===c).map(f=>keys.get(f.idx)))
  return {c,total:total.size,count:seen.filter(x=>total.has(x.k)).length}
 }).filter(row=>row.count).sort((a,b)=>b.count-a.count)
 const chart=clubs.map(({c,total,count})=>'<button type="button" data-cmd="clubList" data-v="'+esc(c)+'"><span>'+esc(c)+'</span><b>'+count+' из '+total+'</b><i><i style="--share:'+count/total+'"></i></i></button>').join('')
 const genres=most(watched.flatMap(x=>x.f.genres)),director=most(watched.map(x=>x.f.dir))
 const tastes=[genres!=='—'?genres:'',director!=='—'?director:''].filter(Boolean).join(' · ')
 const ratings=Array.from({length:5},(_,i)=>scored.filter(x=>Math.ceil(x.score/2)===i+1).length)
 const histogram=ratings.map((n,i)=>'<span><b>'+n+'</b><i style="--share:'+n/Math.max(...ratings,1)+'"></i><small>'+num(i+0.5)+'–'+(i+1)+'</small></span>').join('')
 const shelfLinks=self?'':'<div class="mcRow">'+Object.entries(labels).filter(([k])=>k!=='visits'&&k!=='time').map(([k,v])=>action('list',k==='score'?'Оценки':v,k)).join('')+'</div>'
 return (seen.length||scored.length||(self&&visits.size)?'<div class="numbers">'+stats.join('')+'</div>':'')+shelfLinks+
  (latest.length?'<section class="recentWorks"><h2>Недавно просмотрено</h2>'+grid(latest)+(latest.length>2?action('list','Все просмотренные','views','textBtn'):'')+'</section>':!seen.length&&pending.length?'<section><h2>В коллекции</h2>'+grid(pending)+'</section>':'')+
  (self?'<section id="forYou"></section>':'')+
  (clubs.length||scored.length?'<div class="profileCharts">'+
   (clubs.length?'<section><h2>По клубам</h2><div class="breakdown">'+chart+'</div>'+(tastes?txt('Чаще всего · '+esc(tastes)):'')+'</section>':'')+
   (scored.length?'<section><h2>Распределение оценок</h2><button type="button" data-cmd="list" data-v="score" class="ratingPlot" title="Открыть список оценок">'+histogram+'</button>'+txt('Всего оценок · '+scored.length+'. Нажмите на график, чтобы открыть список.')+'</section>':'')+'</div>':'')+
  (withTime.length?txt('Часы кино учитывают повторы и только работы с известной длительностью ('+withTime.length+').'):'')+
  (seen.length||scored.length?'<details class="awards"><summary>Достижения · '+goals.filter(([,v,g])=>v>=g).length+' из '+goals.length+'</summary><div class="badges">'+goals.map(([label,v,goal])=>'<span class="'+(v>=goal?'earned':'')+'">'+(v>=goal?'★ ':'')+label+' · '+Math.min(goal,v)+'/'+goal+'</span>').join('')+'</div></details>':'')+
  (!self&&scored.length?'<h2>Высшие оценки</h2>'+grid(scored.slice(0,6)):'')
}
// Only the active page creates poster elements or requests images.
function pagedCollection(box,rows,render,own=false){
 const size=24,total=Math.max(1,Math.ceil(rows.length/size))
 const startPage=own?Math.min(libraryPage,total):1
 const host=document.createElement('div')
 box.append(host)
 if(total>1){
  const choose=Array.from({length:total},(_,i)=>'<option value="'+(i+1)+'">'+(i+1)+' / '+total+'</option>').join('')
  host.innerHTML='<div class="mcRow pager"><button type="button" class="mcBtn" data-step="-1" aria-label="Предыдущая страница">←</button><select id="collectionPage" aria-label="Страница">'+choose+'</select><button type="button" class="mcBtn" data-step="1" aria-label="Следующая страница">→</button><span role="status"></span></div>'
 }
 const output=document.createElement('div')
 host.append(output)
 if(total>1)host.insertAdjacentHTML('beforeend','<div class="mcRow pager"><button type="button" class="mcBtn" data-step="-1">← Назад</button><button type="button" class="mcBtn" data-step="1">Далее →</button></div>')
 const select=host.querySelector('select'),buttons=host.querySelectorAll('[data-step]')
 function draw(n,changed=false){
  const offset=(n-1)*size
  if(own&&libraryPage!==n){libraryPage=n;if(changed)rememberLibrary()}
  if(select){
   select.value=String(n)
   for(const button of buttons)button.disabled=button.dataset.step==='-1'?n===1:n===total
   host.querySelector('[role=status]').textContent=(offset+1)+'–'+Math.min(n*size,rows.length)+' из '+rows.length
  }
  output.innerHTML=render(rows.slice(offset,offset+size))
 }
 if(select){
  select.onchange=()=>draw(+select.value,true)
  for(const button of buttons)button.onclick=()=>{
   draw(+select.value+Number(button.dataset.step),true)
   if(button.parentElement===host.lastElementChild){
    select.focus({preventScroll:true});host.firstElementChild.scrollIntoView({block:'start'})
   }
  }
 }
 draw(startPage)
}
function library(){
 const box=$('personal')
 const books=['books','readLater'].includes(list),movies=['views','wish','time'].includes(list)
 const clubs=uniq(films.filter(f=>books?f.book:movies?!f.book:true).map(f=>f.club))
 if(!clubs.includes(filter))filter=''
 box.innerHTML='<div class="mcRow listChoices" role="group" aria-label="Коллекция">'+Object.entries(labels).filter(([k])=>k!=='time'||list==='time').map(([k,v])=>action('list',v,k,list===k?'on':'')).join('')+'<select aria-label="Направление" id="inClub"><option value="">Все клубы</option>'+optionsFor(Object.fromEntries(clubs.map(x=>[x,x])),filter)+'</select></div>'
 const data=list==='visits'?visitedEvents().map(f=>({...marks(f.idx),f})):entries(profile,list,filter)
 const rows=data.filter(x=>!filter||x.f.club===filter).sort((a,b)=>b.f.date.localeCompare(a.f.date))
 if(!rows.length)box.insertAdjacentHTML('beforeend','<div class="collectionEmpty">'+txt(filter?'В этом клубе пока нет подходящих записей.':({wish:'Сохраните фильм на потом кнопкой с закладкой.',readLater:'Выберите закладку на обложке книги, которую хотите прочитать.',favorite:'Нажмите на сердце, чтобы добавить любимый фильм или книгу.',score:'Оцените фильм или книгу в карточке.',visits:'Откройте карточку и отметьте дату встречи, на которой вы были.',views:'Отметьте просмотренный фильм галочкой на постере.',books:'Отметьте прочитанную книгу галочкой на обложке.'})[list])+'<a href="#films" class="btn">В каталог</a></div>')
 else pagedCollection(box,rows,part=>grid(part,list==='visits'),true)
 $('inClub').onchange=e=>{filter=e.target.value;libraryPage=1;rememberLibrary();library();$('inClub').focus({preventScroll:true})}
}

async function loadPeople(){
 const seq=epoch,uid=user?.uid
 const [all,to,from]=await Promise.all([readList('etvProfiles',profile?where('access','in',['public','members']):where('access','==','public'),limit(100)),...(profile?['sender','receiver'].map(field=>readList('etvLinks',where(field,'==',uid))):[[],[]])])
 const allLinks=[...to,...from].map(l=>({...l,other:l.sender===uid?l.receiver:l.sender}))
 await Promise.all(allLinks.filter(l=>l.state==='friends'&&!all.some(p=>p.uid===l.other)).slice(0,100).map(async l=>{
  try{const snap=await getDoc(P(l.other));if(snap.exists())all.push({...snap.data(),uid:snap.id})}catch{}
 }))
 if(seq!==epoch)return
 links=allLinks;people=all;names.clear()
 for(const p of people)names.set(p.uid,p.nick)
 if(profile)names.set(uid,profile.nick)
 opened=true
}
function match(p){
 const common=shelf(p).filter(x=>x.score&&profile?.shelf[x.k]?.score)
 if(!common.length)return 'Нет общих оценок'
 const distance=common.reduce((n,x)=>n+Math.abs(x.score-profile.shelf[x.k].score),0)
 return Math.round(100*(1-distance/(9*common.length)))+'% совпадения · общих оценок: '+common.length
}
function relation(id){
 if(!profile||id===user.uid)return ''
 const r=links.find(x=>x.other===id)
 if(!r)return action('invite','Добавить в друзья',id)
 return (r.state==='pending'?'<span class="requestKind">'+(r.receiver===user.uid?'Входящая заявка':'Заявка отправлена')+'</span>':'')+(r.state==='pending'&&r.receiver===user.uid?action('accept','Принять',r.uid,'on'):'')+action('unlink',r.state==='friends'?'Удалить из друзей':r.sender===user.uid?'Отменить заявку':'Отклонить',r.uid)
}
function personRow(id){
 const p=people.find(x=>x.uid===id)
 return '<div class="person"><div>'+(p?action('person',esc(p.nick),id,'textBtn'):'Закрытый профиль')+(p&&profile?txt(match(p)):'')+'</div><div class="mcRow">'+relation(id)+'</div></div>'
}
function clubScores(){
 const table=new Map()
 for(const p of people.filter(x=>['public','members'].includes(x.access)))for(const x of shelf(p))if(x.score){
  let v=table.get(x.k)||{f:x.f,sum:0,n:0};v.sum+=x.score/2;v.n++;table.set(x.k,v)
 }
 return [...table].map(([k,v])=>({...v,k,average:v.sum/v.n})).sort((a,b)=>b.average-a.average||b.n-a.n)
}
function suggestions(){
 const liked=shelf(profile).filter(x=>x.favorite||x.score>=8)
 const points=new Map()
 function add(k,n){points.set(k,(points.get(k)||0)+n)}
 const authors=new Map(),genres=new Map()
 for(const {f} of liked){
  if(f.dir)authors.set(f.dir,(authors.get(f.dir)||0)+4)
  for(const g of f.genres)genres.set(g,(genres.get(g)||0)+1)
 }
 for(const [k,f] of works){
  const weight=f.genres.reduce((n,g)=>n+(genres.get(g)||0),authors.get(f.dir)||0)
  if(weight)add(k,weight)
 }
 for(const p of people.filter(p=>p.uid!==user.uid)){
  const items=shelf(p)
  const similar=items.filter(x=>x.score>=8&&profile.shelf[x.k]?.score>=8).length
  if(similar)for(const x of items)if(x.score>=8)add(x.k,similar*3)
 }
 return [...points].filter(([k,n])=>n>0&&!profile.shelf[k]?.views&&!profile.shelf[k]?.score&&!profile.shelf[k]?.favorite).sort((a,b)=>b[1]-a[1]).slice(0,18).map(([k])=>({f:works.get(k)}))
}
async function social(panel,which){
 await loadPeople()
 if(!panel.isConnected)return
 const pendingCount=links.filter(x=>x.state==='pending'&&x.receiver===user?.uid).length
 const requestTab=ui.querySelector('[data-v="requests"]')
 if(requestTab)requestTab.textContent=pendingCount?'Заявки · '+pendingCount:'Заявки'
 if(which==='top'){
  const scores=clubScores()
  panel.innerHTML='<h2>Рейтинг клуба</h2>'+txt('Учитываются оценки открытых профилей и профилей для участников в текущей выборке до 100 человек. Один голос от участника на произведение.')+(scores.length?'':txt('Оценок пока нет.'))
  if(scores.length)pagedCollection(panel,scores,part=>part.map(x=>action('work','★ '+num(x.average)+' · '+esc(x.f.title)+' · голосов: '+x.n,x.f.idx,'visitItem')).join(''))
 }else{
  const ids=which==='people'?people.map(x=>x.uid).filter(x=>x!==user?.uid):links.filter(x=>x.state===(which==='requests'?'pending':'friends')).map(x=>x.other)
  const empty={people:'Пока нет доступных профилей.',friends:'Найдите знакомых в разделе «Участники» и отправьте заявку.',requests:'Новых и отправленных заявок нет.'}
  panel.innerHTML='<h2>'+community[which]+'</h2>'+(!profile?action('mode','Ко входу','login'):'')+(ids.length?uniq(ids).map(personRow).join(''):txt(empty[which]))
 }
}
let person=null
function displayPerson(id,field,club=''){
 person=people.find(x=>x.uid===id);if(!person)return
 const box=$('personal')
 box.innerHTML=(field?action('person','К профилю',id):action('back','Вернуться'))+'<h2>'+esc(person.nick)+'</h2>'+(profile?txt(match(person)):'')+'<div class="mcRow">'+relation(id)+'</div>'+(field?'<h2>'+(field==='seen'?'Просмотрено и прочитано':field==='score'?'Оценки':labels[field])+(club?' · '+esc(club):'')+'</h2>':overview(person,false))
 if(field)pagedCollection(box,entries(person,field,club),grid)
 box.scrollIntoView({block:'start'})
}
function postPerson(id){return esc(names.get(id)||'Участник клуба')}
async function discussion(k){
 const box=$('thread');if(!box)return
 const [posts,likes]=await Promise.all(['etvPosts','etvLikes'].map(c=>readList(c,where('work','==',k),limit(150))))
 if(!box.isConnected||!profile)return
 const reviews=posts.filter(d=>!d.parent).sort((a,b)=>b.at.seconds-a.at.seconds)
 const mine=reviews.find(x=>x.author===user.uid)
 function form(parent,text=''){
  return '<form data-form="post" data-parent="'+esc(parent)+'"><textarea aria-label="'+(parent?'Комментарий':'Отзыв')+'" placeholder="'+(parent?'Ваш комментарий':'Что запомнилось?')+'" maxlength="'+(parent?500:1500)+'" required>'+esc(text)+'</textarea><button class="mcBtn on">'+(text?'Изменить':parent?'Ответить':'Опубликовать')+'</button></form>'
 }
 function line(p){return '<div class="post"><b>'+postPerson(p.author)+'</b><p>'+esc(p.text)+'</p>'+(p.author===user.uid?action('removePost','Удалить',p.uid,'textBtn'):'')+'</div>'}
 box.innerHTML='<h3>Отзывы участников</h3>'+txt('Отзывы, комментарии и лайки видят все участники. Один отзыв на произведение и один редактируемый ответ на отзыв.')+form('',mine?.text)+reviews.map(r=>{
  const count=likes.filter(v=>v.post===r.uid),liked=count.some(x=>x.author===user.uid),comments=posts.filter(p=>p.parent===r.uid)
  return '<article>'+line(r)+action(liked?'unlike':'like','♥ '+count.length,r.uid,liked?'on':'')+'<details><summary>Комментарии · '+comments.length+'</summary>'+comments.map(line).join('')+form(r.uid,comments.find(p=>p.author===user.uid)?.text)+'</details></article>'
 }).join('')
}
function item(i,thread){
 active=i
 const f=films[i],k=keys.get(i)
 dialogEl.querySelector('#actions')?.remove()
 const root=document.createElement('section');root.id='actions'
 dialogEl.append(root)
 if(!profile||!k){root.innerHTML=action('auth',user?'Завершить настройку профиля':'Войти, чтобы оценить и сохранить','','on');return}
 const m=profile.shelf[k]||{score:0,wish:false,views:0,favorite:false}
 const star=Array.from({length:10},(_,i)=>'<button type="button" class="half '+(i<m.score?'gold':'')+'" title="'+num((i+1)/2)+' из 5" aria-label="'+num((i+1)/2)+' из 5" aria-pressed="'+(m.score===i+1)+'" data-cmd="rate" data-v="'+(i+1)+'"><span aria-hidden="true">★</span></button>').join('')
 const eventsForWork=films.filter(x=>keys.get(x.idx)===k)
 root.innerHTML='<h3>Моя оценка</h3><div class="mcRow"><div class="starBar" role="group" aria-label="Оценка от половины до пяти звёзд">'+star+'</div></div><div class="mcRow scoreStep">'+action('adjust','−',-1)+'<output>'+(m.score?num(m.score/2)+' из 5':'Без оценки')+'</output>'+action('adjust','+',1)+(m.score?action('rate','Сбросить',0,'textBtn'):'')+'</div><div id="clubScore"></div><div class="mcRow">'+
  action('toggle',f.book?'Прочитано':'Просмотрено','views',m.views?'on':'')+action('toggle','♥ Любимые','favorite',m.favorite?'on':'')+action('toggle',planLabel(f,m),'wish',m.wish?'on':'')+'</div>'+
  (m.views?'<div class="mcRow">'+action('repeat','−',-1)+'<span>'+(f.book?'Прочтений':'Просмотров')+' · '+m.views+'</span>'+action('repeat','+',1)+'</div>':'')+
  '<h3>Я был на встрече</h3>'+txt('Эти отметки видите только вы.')+'<div class="mcRow">'+eventsForWork.map(x=>action('visit',(visits.has(eventKeys.get(x.idx))?'✓ ':'')+dateText(x.date)+(eventsForWork.length>1?' · '+esc(x.club):''),x.idx,visits.has(eventKeys.get(x.idx))?'on':'')).join('')+'</div><section id="thread">'+loading+'</section>'
 for(const button of root.querySelectorAll('[data-cmd=adjust],[data-cmd=repeat]')){
  const rating=button.dataset.cmd==='adjust',up=+button.dataset.v>0
  button.setAttribute('aria-label',rating?(up?'Повысить':'Понизить')+' оценку на 0,5':(up?'Увеличить':'Уменьшить')+' число '+(f.book?'прочтений':'просмотров'))
  if(rating)button.setAttribute('aria-disabled',String(up?m.score===10:!m.score))
 }
 root.querySelector('.scoreStep').insertAdjacentHTML('afterend','<small class="stepHint">Шаг оценки — 0,5 звезды</small>')
 root.querySelectorAll('[data-cmd=toggle],[data-cmd=visit]').forEach(b=>b.setAttribute('aria-pressed',b.classList.contains('on')))
 if(thread)$('thread').replaceWith(thread)
 ;(async()=>{if(!opened)await loadPeople();if(!root.isConnected)return
  const avg=clubScores().find(x=>x.k===k);$('clubScore').innerHTML=avg?txt('Клуб · ★ '+num(avg.average)+' из 5 · голосов: '+avg.n):''
  if(!thread)await discussion(k)
 })().catch(failure)
}
const marks=i=>profile?.shelf[keys.get(i)]
const attended=i=>visits.has(eventKeys.get(i))
const ticketIds=button=>button.dataset.events.split(',').map(Number)
function syncAttendance(){
 for(const button of document.querySelectorAll('[data-events]')){
  const pressed=ticketIds(button).some(attended)
  if(button.getAttribute('aria-pressed')!==String(pressed))button.setAttribute('aria-pressed',pressed)
 }
 for(const button of document.querySelectorAll('#visitDates [data-cmd=visit]')){
  const pressed=attended(+button.dataset.v)
  button.classList.toggle('on',pressed)
  button.setAttribute('aria-pressed',pressed)
 }
}
function chooseVisit(button){
 const index=+button.dataset.index
 if(!profile){pending=index;openProfile();return}
 const ids=ticketIds(button)
 if(ids.length===1){saveMark(button,'visit',String(index),index);return}
 const dates=ids.sort((a,b)=>films[b].date.localeCompare(films[a].date)).map(i=>{
  const f=films[i]
  return action('visit',dateText(f.date)+' · '+esc(f.club),i,'visitItem')
 })
 dialog('<section id="visitDates"><h2>'+esc(films[index].title)+'</h2>'+txt('Отметьте встречи, которые вы посещали. Эти даты видите только вы.')+dates.join('')+'<button type="button" class="btn" data-site="close">Готово</button></section>')
 syncAttendance()
}
const visitedEvents=()=>films.filter(f=>attended(f.idx))
const counters={views:'Просмотрено',visits:'Посещения',wish:'В планах',score:'Оценено',favorite:'Любимые',books:'Прочитано'}
function syncTotals(){
 const box=$('myTotals')
 if(!box)return
 box.hidden=!profile||!ready
 if(box.hidden){box.replaceChildren();return}
 if(!box.childElementCount){
  box.innerHTML='<div class="totalHeading">Мои итоги <span>За всё время</span></div><div class="totalGrid" aria-live="polite">'+
   Object.entries(counters).map(([key,label])=>'<button data-total="'+key+'" title="'+labels[key]+'"><strong></strong><span>'+label+'</span></button>').join('')+'</div>'
 }
 const rows=shelf(profile)
 for(const button of box.querySelectorAll('[data-total]')){
  const key=button.dataset.total
  const count=key==='visits'?visitedEvents().length:rows.filter(row=>matchesList(row,key)).length
  const value=button.querySelector('strong'),next=fmt(count)
  if(value.textContent===next)continue
  const changed=value.textContent!==''
  value.textContent=next
  if(changed&&allowMotion()&&!$('films').hidden)value.animate([{transform:'translateY(3px)',opacity:.5},{transform:'none',opacity:1}],{duration:200})
 }
}
function syncPosters(animate=false){
 syncTotals()
 syncAttendance()
 for(const b of document.querySelectorAll('[data-mark]')){
  const row=marks(+b.dataset.index)
  if(b.dataset.mark==='wish'){
   const f=films[+b.dataset.index],label=planLabel(f,row)+' · '+f.title
   if(b.title!==label){b.title=label;b.setAttribute('aria-label',label)}
  }
  const pressed=!!row?.[b.dataset.mark]
  if(b.getAttribute('aria-pressed')===String(pressed))continue
  b.setAttribute('aria-pressed',pressed)
  b.classList.toggle('saved',pressed&&animate&&!b.closest('[hidden]'))
 }
}
document.addEventListener('animationend',event=>{
 if(event.animationName==='markSaved')event.target.closest('[data-mark]')?.classList.remove('saved')
})
function matchingControl(scope,old){
 if(!scope||!old?.dataset.cmd)return
 return Array.from(scope.querySelectorAll('[data-cmd]')).find(b=>b.dataset.cmd===old.dataset.cmd&&b.dataset.v===old.dataset.v)
}
async function change(cmd,v,index=active,animate=false){
 const k=keys.get(index),seq=epoch
 if(!k||!profile)return
 if(cmd==='visit'){
  const e=eventKeys.get(+v),ref=D(profilePath()+'/visits/'+e)
  if(visits.has(e)){await deleteDoc(ref);if(seq===epoch)visits.delete(e)}else{await setDoc(ref,{when:serverTimestamp()});if(seq===epoch)visits.add(e)}
  if(seq===epoch&&visits.has(e)&&!films[index].book&&!profile.shelf[k]?.views)await change('toggle','views',index)
 }else{
  const m={score:0,views:0,wish:false,favorite:false,...profile.shelf[k]}
  if(cmd==='rate')m.score=Number(v)
  if(cmd==='adjust'){
   const score=m.score+Number(v)
   if(score<0||score>10)return
   m.score=score
  }
  if(cmd==='toggle'&&v==='views'&&m.views>1&&!confirm('Снять отметку и сбросить повторы ('+m.views+')?'))return
  if(cmd==='toggle'){if(v==='views')m.views=m.views?0:1;else m[v]=!m[v]}
  if(cmd==='repeat')m.views=Math.max(0,Math.min(999,m.views+Number(v)))
  const prev=profile.shelf[k]?.views||0
  if(m.views>prev)m.wish=false
  const keep=Object.values(m).some(Boolean)
  const patch={['shelf.'+k]:keep?m:deleteField(),last:k,changed:serverTimestamp()}
  if(!films[index].book&&m.views!==prev&&(m.views>prev||!m.views)){
   const ref=historyRef(),owner=P()
   const order=await runTransaction(db,async tx=>{
    const next=historyKeys(await tx.get(ref)).filter(id=>id!==k)
    if(m.views)next.unshift(k)
    const latest=next.slice(0,30)
    tx.update(owner,patch)
    tx.set(ref,{order:latest.join('')})
    return latest
   })
   if(seq===epoch)recent=order
  }else await updateDoc(P(),patch)
  if(seq!==epoch)return
  if(keep)profile.shelf[k]=m;else delete profile.shelf[k]
  const mine=people.find(p=>p.uid===user.uid);if(mine)mine.shelf=profile.shelf
 }
 if(seq!==epoch)return
 if(cmd==='visit'){syncAttendance();syncTotals()}
 else syncPosters(animate&&allowMotion())
 if(dialogEl.open&&dialogEl.querySelector('#actions')&&keys.get(active)===k){
  const focus=document.activeElement,top=dialogEl.scrollTop
  const inPanel=$('actions')?.contains(focus)
  item(active,document.querySelector('#thread textarea')?$('thread'):null)
  dialogEl.scrollTop=top
  if(inPanel){
   const replacement=focus.isConnected?focus:matchingControl($('actions'),focus)
   const fallback=focus.dataset.cmd==='repeat'?'[data-v="views"]':'[data-cmd="adjust"][data-v="1"]'
   ;(replacement||$('actions').querySelector(fallback))?.focus({preventScroll:true})
  }
 }
 if(location.hash==='#profile'&&!person&&['mine','library','discover','top'].includes(current)){
  if(cmd==='visit'&&current==='mine'&&$('personal').querySelector('.numbers')){
   const value=$('personal').querySelector('.numbers [data-v=visits] strong')
   if(value)value.textContent=new Set(visitedEvents().map(f=>f.date)).size
   return
  }
  if(updateLibraryCard(k,cmd))return
  const focused=document.activeElement?.closest('[data-mark],.ticket')
  const pos=focused?Array.from($('personal').querySelectorAll('[data-mark]')).indexOf(focused):-1
  page()
  if(focused){
   const panel=$('personal'),marks=panel.querySelectorAll('[data-mark]')
   const same=panel.querySelector('[data-index="'+focused.dataset.index+'"][data-mark="'+focused.dataset.mark+'"]')
   ;(same||marks[Math.min(pos,marks.length-1)]||panel.querySelector('.listChoices .on')||ui.querySelector('.tabs .on'))?.focus({preventScroll:true})
  }
 }
}

async function accountData(){
 const peopleRefs=['sender','receiver'].map(k=>readList('etvLinks',where(k,'==',user.uid)))
 const [posts,likes,myVisits,outgoing,incoming,plans,answers]=await Promise.all([ownList('etvPosts'),ownList('etvLikes'),readList(profilePath()+'/visits'),...peopleRefs,readList(profilePath()+'/plans'),readList(profilePath()+'/responses')])
 return {profile,recent,posts,likes,plans,answers,visits:myVisits,links:[...outgoing,...incoming]}
}
async function manage(cmd){
 if(cmd==='erase'){
  if(!confirm('Удалить профиль, оценки, посещения, заявки, отзывы, лайки и аккаунт? Это действие нельзя отменить.'))return
  const token=await user.getIdTokenResult()
  if(Date.now()-Date.parse(token.authTime)>180000)return warn('Для удаления выйдите и войдите ещё раз.')
 }
 if(!user.emailVerified){if(cmd==='erase')await deleteUser(user);return}
 const d=await accountData()
 if(cmd==='export'){
  const data={...d,filters:preferences?Object.fromEntries(sections.map(k=>[k,preferences.read(k)])):{},titles:shelf(profile||{shelf:{}}).map(x=>[x.k,x.f.title]),meetings:films.filter(f=>visits.has(eventKeys.get(f.idx))).map(f=>[f.date,f.title])}
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
  const anchor=document.createElement('a');anchor.href=url;anchor.download='etv-profile.json';anchor.click();setTimeout(()=>URL.revokeObjectURL(url),4000);return
 }
 for(const event of d.answers)await respond({id:event.uid},null)
 for(const event of d.plans)await togglePlan({id:event.uid},true)
 if(staff&&!owner)await deleteDoc(D('etvStaff/'+user.uid))
 preferences?.close(true)
 const refs=[historyRef(),...d.posts.map(x=>D('etvPosts/'+x.uid)),...d.likes.map(x=>D('etvLikes/'+x.uid)),...d.visits.map(x=>D(profilePath()+'/visits/'+x.uid)),...d.links.map(x=>D('etvLinks/'+x.uid)),preferenceRef(),P()]
 for(let i=0;i<refs.length;i+=200){const batch=writeBatch(db);refs.slice(i,i+200).forEach(ref=>batch.delete(ref));await batch.commit()}
 profile=null;try{await deleteUser(user)}catch(e){await session(auth.currentUser);throw e}
}
async function command(cmd,v){
 if(cmd==='studio')return openStudio()
 if(cmd==='auth'){openProfile();return}
 if(cmd==='retry'){await session(auth.currentUser).catch(loadError);return}
 if(cmd==='mode'){mode=v;person=null;page();return}
 if(cmd==='logout'){pending=null;mode='login';person=null;preferences?.close();await signOut(auth);return}
 if(cmd==='google'){await signInWithPopup(auth,new GoogleAuthProvider());return}
 if(cmd==='verified'){await user.reload();await user.getIdToken(true);await session(user);if(!user.emailVerified)warn('Подтверждение пока не получено.');return}
 if(cmd==='resend'){await sendEmailVerification(user);warn('Проверочное письмо отправлено.');return}
 if(cmd==='community'){ui.innerHTML='<section id="personal"></section>';await social($('personal'),'people');return}
 if(cmd==='person'){displayPerson(v);return}
 if(cmd==='back'){person=null;return profile?page():command('community')}
 if(cmd==='clubList'){
  if(person)return displayPerson(person.uid,'seen',v)
  current='library';list=films.some(f=>f.club===v&&f.book)?'books':'views';filter=v;libraryPage=1;rememberLibrary();page();$('personal').scrollIntoView();return
 }
 if(cmd==='list'&&person){displayPerson(person.uid,v);return}
 if(user&&(cmd==='erase'||cmd==='export'))return manage(cmd)
 if(!profile)return
 if(cmd==='tab'||cmd==='list'){
  if(current!=='settings')previousTab=current
  person=null
  current=cmd==='tab'?(v==='community'?'people':v):'library'
  if(cmd==='list'){list=v;filter='';libraryPage=1}
  rememberLibrary();page()
  if(cmd==='list')$('personal').scrollIntoView()
  if(current==='mine'&&allowMotion())$('personal').classList.add('chartIntro')
  return
 }
 if(cmd==='work'){details(+v);return}
 if(cmd==='invite'||cmd==='accept'||cmd==='unlink'){
  if(cmd==='invite')await setDoc(D('etvLinks/'+user.uid+':'+v),{sender:user.uid,receiver:v,state:'pending'})
  if(cmd==='accept')await updateDoc(D('etvLinks/'+v),{state:'friends'})
  if(cmd==='unlink')await deleteDoc(D('etvLinks/'+v))
  person=null;current=cmd==='invite'?'requests':cmd==='accept'?'friends':current;rememberLibrary();page();return
 }

 if(cmd==='removePost'||cmd==='like'||cmd==='unlike'){
  const k=keys.get(active)
  if(cmd==='removePost'){if(!confirm('Удалить публикацию? Ответы и лайки других участников остаются у их авторов и могут снова появиться при повторной публикации.'))return;await deleteDoc(D('etvPosts/'+v))}
  else{
   const ref=D('etvLikes/'+v+':'+user.uid)
   if(cmd==='unlike')await deleteDoc(ref);else await setDoc(ref,{post:v,author:user.uid,work:k})
  }
  await discussion(k)
 }
}
async function submit(form){
 const d=Object.fromEntries(new FormData(form));const kind=form.dataset.form
 if(kind==='auth'){
  if(mode==='reset'){await sendPasswordResetEmail(auth,d.email.trim());warn('Если адрес зарегистрирован, на него придёт письмо.');return}
  if(mode==='new'){const cred=await createUserWithEmailAndPassword(auth,d.email.trim(),d.password);await sendEmailVerification(cred.user);return}
  await signInWithEmailAndPassword(auth,d.email.trim(),d.password);return
 }
 if(kind==='profile'){
  const nick=d.nick.trim()
  if(!/^[a-zA-Zа-яА-ЯёЁӘәҒғҚқҢңӨөҰұҮүҺһІі0-9 _.-]{2,32}$/.test(nick))return warn('Псевдоним от 2 до 32 символов. Подойдут буквы, цифры, пробел, точка, дефис и подчёркивание.')
  const config={nick,access:d.access,changed:serverTimestamp()}
  if(profile&&'avatar' in profile)config.avatar=deleteField()
  if(profile)await updateDoc(P(),config);else await setDoc(P(),{...config,last:'',shelf:{}})
  current='mine';person=null;rememberLibrary();await session(user);return
 }
 if(kind==='post'){
  const k=keys.get(active),parent=form.dataset.parent,post=(parent||k)+':'+user.uid,text=form.querySelector('textarea').value.trim()
  if(!text)return warn('Введите текст.')
  await setDoc(D('etvPosts/'+post),{parent,author:user.uid,at:serverTimestamp(),text,work:k})
  if(form.isConnected)await discussion(k)
 }
}
async function run(el,fn){
 if(busy)return
 busy=true;if(el)el.disabled=true
 try{await fn()}catch(e){failure(e)}finally{busy=false;if(el)el.disabled=false}
}
let pending=null,queue=Promise.resolve()
function saveMark(b,cmd,value,index){
 const seq=epoch,animate=allowMotion()
 b.setAttribute('aria-busy','true')
 queue=queue.then(()=>seq===epoch&&change(cmd,value,index,animate)).catch(failure).finally(()=>b.removeAttribute('aria-busy'))
}
document.addEventListener('click',e=>{
 const total=e.target.closest('[data-total]')
 if(total&&profile){
  person=null;current='library';list=total.dataset.total;filter='';libraryPage=1
  rememberLibrary();openProfile();return
 }
 const ticket=e.target.closest('[data-events]')
 if(ticket){chooseVisit(ticket);return}
 const b=e.target.closest('[data-mark]')
 if(b){
  const index=+b.dataset.index,field=b.dataset.mark
  if(!profile){pending=index;openProfile();return}
  saveMark(b,'toggle',field,index)
  return
 }
 const target=e.target.closest('[data-cmd]')
 if(target&&['toggle','visit','repeat','rate','adjust'].includes(target.dataset.cmd)){
  if(target.getAttribute('aria-disabled')==='true')return
  saveMark(target,target.dataset.cmd,target.dataset.v,target.dataset.cmd==='visit'?+target.dataset.v:active);return
 }
 if(target)run(target,async()=>{
  const {cmd}=target.dataset
  await command(cmd,target.dataset.v)
  if(dialogEl.open||target.isConnected||document.activeElement!==document.body)return
  const next=matchingControl(ui,target)||(cmd==='clubList'?$('inClub'):null)||ui.querySelector('.tabs .on, h1, h2')
  if(next){if(next.matches('h1,h2'))next.tabIndex=-1;next.focus({preventScroll:true})}
 })
})
document.addEventListener('submit',e=>{
 if(!e.target.matches('[data-form]'))return
 e.preventDefault();run(e.submitter,()=>submit(e.target))
})
window.etvAccount={page,item,marks,attended,openForProgram(){wantsAgenda=true;openProfile()},watchProgram,togglePlan,respond,transfer}
init().catch(()=>{profileLabel('Кабинет');ui.innerHTML='<h2>Кабинет временно недоступен</h2>'+txt('Проверьте подключение и обновите страницу. Каталог доступен без входа.')})
