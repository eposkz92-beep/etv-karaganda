// Native artwork grids, measured from the club's Dec 2026 Instagram publications.
export const isInstagram=style=>style==='igPair'||style==='igSingle'
export const defaultAddress='Адрес: ул. Ермекова, 28 (Колледж им.Кунаева)'
const names=['Киноклуб\neTV','Книжный\nклуб','«Twin Peaks»\nArt-House club','Аниме\nклуб','Horror\nклуб','ТВ-клуб','Мульт\nклуб','Философский\nклуб','Ностальжи\nклуб']
const nativeBadges=[0,1,2,4,7]
const fileURL=url=>typeof url==='string'&&url.startsWith('blob:')?url:''
const when=e=>{
 const d=new Date(e.date+'T12:00:00Z')
 if(!Number.isFinite(+d))return ['День','Дата',e.time]
 const weekday=d.toLocaleString('ru',{weekday:'long',timeZone:'UTC'})
 return [weekday[0].toUpperCase()+weekday.slice(1),d.toLocaleString('ru',{day:'numeric',month:'long',timeZone:'UTC'}),e.time]
}
function paintType(ctx,value,x,y,size,width,weight=700,color='white',align='left',family='ETVExo'){
 ctx.font=weight+' '+size+'px '+family+', Arial, sans-serif'
 ctx.fillStyle=color;ctx.textAlign=align;ctx.fillText(String(value),x,y,width)
}
function lines(ctx,value,x,y,width,size,small,align='left'){
 const words=value.trim().split(/\s+/)
 ctx.font='700 '+size+'px ETVExo'
 if(words.length===1||ctx.measureText(value).width<=width*1.1){
  paintType(ctx,value,x,y,size,width,700,'white',align);return
 }
 // Find the most even two-line split instead of truncating long film titles.
 ctx.font='700 '+small+'px ETVExo'
 let split=1,best=Infinity
 for(let j=1;j<words.length;j++){
  const span=Math.max(ctx.measureText(words.slice(0,j).join(' ')).width,ctx.measureText(words.slice(j).join(' ')).width)
  if(span<best){split=j;best=span}
 }
 const fit=Math.min(small,Math.max(small*.78,small*width/best))
 paintType(ctx,words.slice(0,split).join(' '),x,y-fit*.88,fit,width,700,'white',align)
 paintType(ctx,words.slice(split).join(' '),x,y+fit*.25,fit,width,700,'white',align)
}
function background(){
 const off=document.createElement('canvas')
 off.width=1200;off.height=944
 const c=off.getContext('2d')
 function facet(path,x,y,u,v,...colors){
  const g=c.createLinearGradient(x,y,u,v)
  colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s))
  c.fillStyle=g;c.fill(new Path2D(path))
 }
 facet('M0 0H1200V944H0Z',0,0,0,900,'#212f51','#414675','#45265d')
 facet('M0 0H114V167Q2 176 0 265Z',0,0,87,170,'#152e52','#2a4168')
 facet('M114 0H198V200H114Z',114,0,198,0,'#433f78','#56597e')
 facet('M198 0H348V120H198Z',198,0,348,110,'#3a7994','#6b737c')
 facet('M0 252Q0 190 69 172L300 0H600V624L0 745Z',40,36,451,620,'#715450','#535b6c','#4c4372')
 facet('M348 0H600V196L466 133Z',345,0,480,179,'#373955','#575b6f')
 facet('M456 0H600V196L476 139Q456 132 456 103Z',600,0,485,134,'#505576','#847982','#756975')
 facet('M600 0H1200V185L953 377L600 196Z',634,178,1171,0,'#262743','#445062','#24505b','#2b4753')
 facet('M1200 188L1011 318V775H1200Z',1044,266,1190,495,'#383068','#492960','#343869')
 c.filter='blur(3px)'
 facet('M-15 672L410 393L721 594L422 828L-15 855Z',75,604,492,472,'#235069','#2e777d','#7c8480')
 facet('M410 420L648 535L520 787L349 680Z',365,558,637,567,'#428899','#817e70')
 facet('M-8 673L118 591L594 808L440 917H0Z',257,594,216,841,'#42777c','#274965','#334362')
 facet('M117 622L416 604L597 690L422 826Z',245,745,534,600,'#32576c','#337780','#676c75')
 facet('M417 826L236 736V942H417Z',272,720,389,833,'#584361','#342752')
 facet('M426 826L652 637V944H422Z',480,794,510,915,'#354c70','#36285b')
 facet('M535 530L1014 190Q1034 210 1029 245V800L579 935L575 817L743 698Z',653,493,1004,677,'#814c2d','#554456','#60513e','#5e355a')
 facet('M908 209L1087 374L1019 771L898 708Z',834,367,1065,460,'#383265','#54345d','#482e69')
 facet('M609 705L798 560V944H609Z',650,570,745,744,'#334b6a','#3c3b73')
 facet('M793 669L1017 771H1040V905H793Z',804,827,983,765,'#49413c','#2a676e','#364d65')
 facet('M1040 765L1210 650V942H1040Z',1042,796,1183,859,'#57385e','#32466d')
 c.filter='none'
 return off
}
let geometry
function drawBadge(ctx,logo,index,x,y,w,h){
 ctx.save()
 ctx.fillStyle='#030305';ctx.fillRect(x,y,w,h)
 if(logo)ctx.drawImage(logo,x,y,w,h)
 else{
  const a=w/42
  ctx.translate(x+(w-32*a)/2,y+(h-32*a)/2);ctx.scale(a,a)
  ctx.strokeStyle='white';ctx.lineWidth=2;ctx.stroke(new Path2D(clubInfo[index][3]))
 }
 ctx.restore()
}
function pair(ctx,events,pics,logos,bg,config,progress,cover){
 if(!geometry)geometry=background()
 if(bg)cover(bg,0,0,1200,944)
 else ctx.drawImage(geometry,0,0)
 const scale=config.scale/100
 for(let i=0;i<2;i++){
  const left=!i,x=left?49:646,w=left?365:364,h=left?491:489
  const e=events[i],color=left?'#bd302e':'#003ea6',textX=left?31:634
  ctx.fillStyle=color;ctx.fillRect(x,26,259,54);ctx.fillRect(left?26:625,267,195,319)
  ctx.fillStyle='#191922';ctx.fillRect(x,76,w,h)
  if(!e){paintType(ctx,'+ Вторая встреча',x+22,330,32,w-44);continue}
  const [,date,time]=when(e)
  paintType(ctx,date+', '+time,x+12,62,28,234)
  ctx.save();ctx.beginPath();ctx.rect(x,76,w,h);ctx.clip()
  if(pics[i])cover(pics[i],x,76,w,h,1+.035*progress,e.px,e.py)
  else paintType(ctx,'Выберите постер',x+24,329,29,w-48,400,'#ddd')
  ctx.restore()
  const fmt=(v,n)=>v!==''&&v!=null&&Number.isFinite(+String(v).replace(',','.'))?Number(String(v).replace(',','.')).toFixed(n):'—'
  const ratingX=left?432:1030
  const useRT=e.igRating==='rt'||(!left&&!e.igRating&&e.rt!==''&&e.rt!=null)
  if(useRT){
   paintType(ctx,'Rotten',ratingX,277,29,145,800,'white','left','Arial')
   paintType(ctx,'Tomatoes',ratingX,307,29,145,800,'white','left','Arial')
   paintType(ctx,e.rt!==''&&e.rt!=null?fmt(e.rt,0)+'%':'—',ratingX,381,48,150,300,e.igInk||'#f6b1ce')
  }else{
   const tint=e.igInk||'#a3e0ff'
   paintType(ctx,'KinoPoisk',ratingX,286,29,145,800,'white','left','Arial')
   paintType(ctx,fmt(e.kp,1),ratingX,366,62,151,300,tint)
   paintType(ctx,'IMDb:',ratingX,431,29,146,800,'white','left','Arial')
   paintType(ctx,fmt(e.imdb,2),ratingX,508,55,151,300,tint)
  }
  lines(ctx,e.title,textX,(left?656:651)-Math.min(16,e.lift||0),554,54*scale,38*scale)
  paintType(ctx,[e.country,e.genre,e.year].filter(Boolean).join(', '),textX,left?701:697,29,546,400)
  drawBadge(ctx,logos[i],e.index,left?49:643,left?743:736,left?110:113,left?147:154)
  const nx=left?186:789
  ctx.fillStyle='white';ctx.fillRect(nx+2,left?744:747,26,9)
  const label=e.igClub||names[e.index]
  const [a,...b]=label.split(/\n|\s*\/\s*/)
  paintType(ctx,a,nx,812,39,390,300)
  paintType(ctx,b.join(' '),nx,853,39,390,300)
 }
 ctx.fillStyle='black';ctx.fillRect(0,890,1200,54)
 ctx.save();ctx.letterSpacing='2px'
 paintType(ctx,config.igAddress||'АДРЕС: ЕРМЕКОВА, 28 (КОЛЛЕДЖ ИМ.КУНАЕВА)',600,926,21,1150,700,'#fff','center','Arial')
 ctx.restore()
}
function single(ctx,e,pic,logo,config,progress,cover){
 const index=e.index,book=index===1||index===7
 const anchor=e.igPosition||({4:'right',1:'below',2:'below',7:'below'}[index]||'beside')
 const right=anchor==='right',beside=anchor==='beside'
 const address=e.igStrip==='yes'||(!e.igStrip&&book),height=index===1?928:848
 ctx.fillStyle='#23232b';ctx.fillRect(0,0,704,height)
 if(pic)cover(pic,0,0,704,height,1+.035*progress,e.px,e.py)
 const x=right?528:20
 drawBadge(ctx,logo,index,x,book?21:27,141,right?198:index===1?215:189)
 const ink=e.igTone||(index===1||index===2?'black':'white')
 const color=ink==='black'?'#08090d':'#fff'
 const [weekday,date,time]=when(e)
 ctx.save()
 ctx.shadowColor=ink==='black'?'#ffffffbe':'#000a';ctx.shadowBlur=6;ctx.shadowOffsetY=2
 const top=beside?60:right?269:index===1?278:261
 ;[weekday,date,time].forEach((s,i)=>paintType(ctx,s,beside?176:right?664:20,top+i*(right?36:40),right?30:34,beside?350:275,700,color,right?'right':'left'))
 ctx.restore()
 if(e.igAward){
  ctx.save()
  const ax=right?146:561
  ctx.translate(ax,86)
  ctx.fillStyle='#baa344';ctx.beginPath();ctx.ellipse(0,0,134,73,0,0,Math.PI*2);ctx.fill()
  ctx.strokeStyle='#fff';ctx.lineWidth=6;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-91,22);ctx.quadraticCurveTo(-40,-28,96,1);ctx.stroke()
  for(let k=0;k<8;k++){
   const x=-62+18*k,y=-4+Math.pow(k-4,2)*.68
   for(const sign of [-1,1]){
    ctx.save();ctx.translate(x,y);ctx.rotate(sign*.77);ctx.fillStyle='#fff';ctx.beginPath();ctx.ellipse(20,0,22,4,0,0,Math.PI*2);ctx.fill();ctx.restore()
   }
  }
  ctx.restore()
 }
 if(e.igTitle!=='hide'){
  const y=height-(address?128:77)-height*(Number(e.lift)||0)/100
  const scale=config.scale/100
  ctx.save();ctx.shadowColor='#000c';ctx.shadowBlur=13;ctx.shadowOffsetY=5
  const size=e.title.length<=6?116:e.title.length<=16?72:56
  lines(ctx,e.title,352,y,658,scale*size,scale*46,'center')
  if(e.igAuthor)paintType(ctx,e.igAuthor,352,y-119,51,630,700,'#fff','center')
  ctx.restore()
 }
 if(address){
  ctx.fillStyle='#000d';ctx.fillRect(0,height-54,704,54)
  paintType(ctx,config.igSingleAddress||defaultAddress,352,height-18,26,668,700,'white','center')
 }
}
export async function instagram(canvas,config,items,image,cover){
 const paired=config.style==='igPair'
 const rows=items.slice(0,paired?2:1).map(e=>({...e,title:e.igDisplayTitle?.trim()||e.title}))
 const [pics,logos,bg]=await Promise.all([
  Promise.all(rows.map(e=>image(!paired&&(fileURL(e.still)||e.igImage&&/^https:\/\/image\.tmdb\.org\/t\/p\/w1280\/[\w-]+\.jpg$/.test(e.igImage)&&e.igImage)||e.upload||e.poster))),
  Promise.all(rows.map(e=>image(fileURL(e.badge)||fileURL(config.logo)||(nativeBadges.includes(e.index)?'club-badge-'+e.index+'.png':'')))),
  image(fileURL(config.back)),
  ...[300,400,700].map(w=>document.fonts.load(w+' 40px ETVExo','Афиша').catch(()=>{}))
 ])
 if(!paired&&!pics[0])pics[0]=await image(rows[0].upload||rows[0].poster)
 return (progress=0)=>{
  const [w,h]=paired?[1200,944]:[704,rows[0].index===1?928:848]
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  const ctx=canvas.getContext('2d')
  ctx.save()
  if(paired)pair(ctx,rows,pics,logos,bg,config,progress,cover)
  else single(ctx,rows[0],pics[0],logos[0],config,progress,cover)
  ctx.restore()
 }
}
