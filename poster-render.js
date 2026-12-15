import {instagram,isInstagram} from './instagram-render.js'
// Render at export resolution. All text, files and images stay in the browser.
export const formats=[[1080,1350],[1080,1920],[1920,1080]]
export function painter(canvas){
 const ctx=canvas.getContext('2d'),assets=new Map()
 const image=url=>{
  if(!url)return Promise.resolve(null)
  if(!assets.has(url))assets.set(url,new Promise(resolve=>{
   const i=new Image();i.crossOrigin='anonymous'
   i.onload=()=>resolve(i);i.onerror=()=>resolve(null);/* tmdb CDN omits Vary: Origin, so a cached plain <img> response breaks later CORS loads; '?cors' gives a separate cache key */i.src=url.startsWith('https://image.tmdb.org/')?url+'?cors':url
  }))
  return assets.get(url)
 }
 function cover(pic,x,y,w,h,scale=1,px=50,py=50){
  const k=Math.max(w/pic.width,h/pic.height)*scale
  ctx.drawImage(pic,x+(w-pic.width*k)*px/100,y+(h-pic.height*k)*py/100,pic.width*k,pic.height*k)
 }
 function text(s,x,y,max,size,color='#fff',face='Man',weight=700){
  if(!s)return
  ctx.fillStyle=color;ctx.font=weight+' '+size+'px '+face
  ctx.fillText(String(s),x,y,max)
 }
 function headline(title,x,y,w,size){
  ctx.font='700 '+size+'px Os'
  const words=title.split(' ')
  let split=words.length-1
  while(split>1&&ctx.measureText(words.slice(0,split).join(' ')).width>w)split--
  if(ctx.measureText(title).width>w&&words.length>1){
   text(words.slice(0,split).join(' '),x,y-size*1.13,w,size,'white','Os')
   text(words.slice(split).join(' '),x,y,w,size,'white','Os')
  }else text(title,x,y,w,size,'white','Os')
 }
 async function prepare(config,items){
  if(isInstagram(config.style))return instagram(canvas,config,items,image,cover)
  const [W,H]=formats[config.format]
  const [pics,logo,bg]=await Promise.all([
   Promise.all(items.map(e=>image(e.upload||e.poster))),image(config.logo||'mark.svg'),image(config.back)
  ])
  return (progress=0)=>{
   if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
   const pad=Math.round(W*.046),wide=W>H,style=config.style,accent=config.color
   ctx.fillStyle='#0b0d12';ctx.fillRect(0,0,W,H)
   if(bg||pics[0]){
    ctx.globalAlpha=bg ? .46 : .18;cover(bg||pics[0],0,0,W,H,1.06+.06*progress);ctx.globalAlpha=1
   }
   const logoSize=Math.min(W,H)*.078
   if(logo)ctx.drawImage(logo,pad,H*.044,logoSize,logoSize)
   if(progress>0){ctx.fillStyle=accent;ctx.fillRect(pad,H*.975,(W-pad*2)*progress,4)}
   text(config.heading,pad+logoSize*1.24,H*.096,W*.75,wide?56:51,accent,'Os')
   const n=items.length,month=n>3||style==='month',cols=month?(wide?2:1):n
   const top=H*.153,base=H*.88,gap=Math.round(W*.014),numRows=Math.ceil(n/cols)
   const w=(W-2*pad-(cols-1)*gap)/cols,h=(base-top-(numRows-1)*gap)/numRows
   items.forEach((e,i)=>{
    const x=pad+(i%cols)*(w+gap),y=top+Math.floor(i/cols)*(h+gap)
    const tone=clubInfo[e.index]?.[1]||accent
    const when=new Date(e.date+'T12:00').toLocaleDateString('ru',{weekday:'short',day:'numeric',month:'short'}).replaceAll('.','').toUpperCase()+'   '+e.time
    const pic=pics[i]
    ctx.save();ctx.beginPath();ctx.roundRect(x,y,w,h,Math.min(18,h*.1));ctx.clip()
    ctx.fillStyle='#161820';ctx.fillRect(x,y,w,h)
    if(month){
     const thumb=Math.min(w*.24,h*.88)
     if(pic)cover(pic,x,y,thumb,h,1+progress*.07,e.px,e.py)
     else{
      const k=Math.min(thumb,h)*.56
      ctx.save();ctx.translate(x+(thumb-k)/2,y+(h-k)/2);ctx.scale(k/32,k/32);ctx.strokeStyle=tone;ctx.lineWidth=1.8;ctx.stroke(new Path2D(clubInfo[e.index][3]));ctx.restore()
     }
     ctx.fillStyle=tone;ctx.fillRect(x+thumb,y,6,h)
     const size=Math.min(h*.22,wide?36:45),left=x+thumb+24,width=w-thumb-45
     text(when+'    /    '+e.club,left,y+h*.34,width,size*.74,tone)
     text(e.title,left,y+h*.72,width,size,'white','Os')
    }else{
     const classic=style==='classic',edge=Math.min(w*.065,42),width=w-2*edge
     const ih=classic?h*.68:h
     if(pic)cover(pic,x,y,w,ih,1+progress*.085,e.px,e.py)
     else{
      const g=ctx.createLinearGradient(x,y,x+w,y+h);g.addColorStop(0,tone+'9c');g.addColorStop(1,'#0c0c12')
      ctx.fillStyle=g;ctx.fillRect(x,y,w,ih)
      text(e.title.slice(0,1),x+edge,y+ih*.66,width,Math.min(w*.68,h*.5),tone,'Os')
     }
     const grad=ctx.createLinearGradient(x,y,x,y+h)
     for(const [p,c] of [[0,'#06080bf2'],[.28,'#00000008'],[.52,'#080a1008'],[.81,'#07090fe0'],[1,'#07090ffd']])grad.addColorStop(p,c)
     ctx.fillStyle=grad;ctx.fillRect(x,y,w,h)
     ctx.fillStyle=tone;ctx.fillRect(x,y,w*(.65+.35*progress),7)
     const font=Math.min(w*.087,wide?47:56)
     const icon=Math.min(58,w*.13)
     ctx.save();ctx.translate(x+edge,y+edge);ctx.scale(icon/32,icon/32);ctx.strokeStyle=tone;ctx.lineWidth=1.8;ctx.stroke(new Path2D(clubInfo[e.index][3]));ctx.restore()
     text(e.club,x+edge+icon*1.25,y+edge+icon*.78,width-icon*1.25,font*.68,tone)
     text(when,x+edge,y+edge+icon+font*1.35,width,font,'#fff','Os')
     const yTitle=y+h*(.88-(e.lift||0)/100)
     headline(e.title,x+edge,yTitle,width,Math.min(w*.133,h*.093)*config.scale/100)
     text([e.year,e.runtime?e.runtime+' мин'+(e.mediaType==='tv'?' / серия':''):'',e.kp?'КП '+e.kp:'',e.imdb?'IMDb '+e.imdb:''].filter(Boolean).join('    ·    '),x+edge,y+h*.956,width,font*.62,tone)
    }
    ctx.restore()
   })
   text(config.footer,pad,H*.945,W-2*pad,wide?34:30,accent)
  }
 }
 return {prepare}
}
export function download(blob,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
export function raster(canvas,mime){
 return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('Не удалось сохранить изображение')),mime,.95))
}
export async function pdf(canvas){
 const jpeg=await raster(canvas,'image/jpeg'),w=canvas.width,h=canvas.height
 const chunks=[],offset=[0];let length=0
 const push=s=>{const part=typeof s==='string'?new TextEncoder().encode(s):s;chunks.push(part);length+=part.byteLength}
 const obj=(id,s)=>{offset.push(length);push(id+' 0 obj\n'+s+'\nendobj\n')}
 push('%PDF-1.4\n')
 obj(1,'<< /Type /Catalog /Pages 2 0 R >>')
 obj(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>')
 obj(3,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+w+' '+h+'] /Resources << /XObject << /Im 4 0 R >> >> /Contents 5 0 R >>')
 offset.push(length);push('4 0 obj\n<< /Type /XObject /Subtype /Image /Filter /DCTDecode /ColorSpace /DeviceRGB /BitsPerComponent 8 /Width '+w+' /Height '+h+' /Length '+jpeg.size+' >>\nstream\n')
 push(new Uint8Array(await jpeg.arrayBuffer()));push('\nendstream\nendobj\n')
 const content='q '+w+' 0 0 '+h+' 0 0 cm /Im Do Q\n'
 obj(5,'<< /Length '+content.length+' >>\nstream\n'+content+'endstream')
 const table=length
 push('xref\n0 6\n0000000000 65535 f\r\n'+offset.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n\r\n').join('')+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+table+'\n%%EOF\n')
 return new Blob(chunks,{type:'application/pdf'})
}
export async function video(canvas,draw){
 if(!window.MediaRecorder||!canvas.captureStream)throw Error('Для видео откройте редактор в актуальном Chrome.')
 const mimeType=['video/mp4;codecs=avc1.42002a','video/mp4','video/webm;codecs=vp9','video/webm'].find(m=>MediaRecorder.isTypeSupported(m))
 if(!mimeType)throw Error('Браузер не поддерживает запись видео.')
 const stream=canvas.captureStream(25)
 try{
  const rec=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:7000000}),parts=[]
  const result=new Promise((resolve,reject)=>{
   rec.ondataavailable=e=>parts.push(e.data);rec.onerror=reject
   rec.onstop=()=>resolve(new Blob(parts,{type:mimeType}))
  })
  rec.start()
  const start=performance.now()
  await new Promise(done=>{
   function frame(t){
    const elapsed=Math.min(1,(t-start)/6000)
    draw((1-Math.cos(Math.PI*elapsed))/2)
    if(elapsed<1&&canvas.isConnected)requestAnimationFrame(frame);else done()
   }
   requestAnimationFrame(frame)
  })
  rec.stop()
  const blob=await result
  if(!blob.size)throw Error('Запись видео не удалась.')
  return blob
 }finally{stream.getTracks().forEach(t=>t.stop());draw()}
}
