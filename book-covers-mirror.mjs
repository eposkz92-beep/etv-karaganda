// Copies every external cover from public/book-covers.js to
// public/posters/books and switches the entry to "p:<file>", so the site
// does not depend on Open Library, archive.org, Google Books, Wikipedia or
// FantLab being reachable for visitors. Needs sharp: npm i --no-save sharp
// Run: node book-covers-mirror.mjs
import fs from 'node:fs'
import sharp from 'sharp'

const file='public/book-covers.js',prefix='const bookCovers='
const text=fs.readFileSync(file,'utf8'),start=text.indexOf(prefix)+prefix.length,end=text.indexOf('\n',start)
const covers=JSON.parse(text.slice(start,end))
const agent={'User-Agent':'Karaganda-eTV/1.0 (https://kinoclub-etv.web.app/#contacts)'}
function source(id){
 if(id>0)return ['ol-'+id,'https://covers.openlibrary.org/b/id/'+id+'-L.jpg']
 if(/^g:[\w-]+$/.test(id))return ['g-'+id.slice(2),'https://books.google.com/books/content?id='+id.slice(2)+'&printsec=frontcover&img=1&zoom=1']
 if(/^f:\d+$/.test(id))return ['f-'+id.slice(2),'https://fantlab.ru/images/editions/big/'+id.slice(2)]
 if(/^w:/.test(id))return ['w-'+decodeURIComponent(id.split('/').at(-1)).replace(/\.\w+$/,'').replace(/[^\w-]/g,'').slice(-40),'https://upload.wikimedia.org/wikipedia/'+id.slice(2)]
}
fs.mkdirSync('public/posters/books',{recursive:true})
const done=new Map(),failed=[]
for(const [key,id] of Object.entries(covers)){
 const src=source(id)
 if(!src)continue
 const [name,url]=src
 if(!done.has(url)){
  try{
   const res=await fetch(url,{headers:agent,redirect:'follow',signal:AbortSignal.timeout(60000)})
   if(!res.ok)throw Error('HTTP '+res.status)
   const img=sharp(Buffer.from(await res.arrayBuffer()))
   const meta=await img.metadata()
   if(meta.width<60)throw Error('placeholder '+meta.width+'px')
   await img.resize({width:400,withoutEnlargement:true}).webp({quality:80}).toFile('public/posters/books/'+name+'.webp')
   done.set(url,'p:'+name+'.webp')
   console.log('✓',key)
  }catch(e){failed.push(key+' '+url+' '+e.message);continue}
  await new Promise(r=>setTimeout(r,300))
 }
 covers[key]=done.get(url)
}
fs.writeFileSync(file,text.slice(0,start)+JSON.stringify(covers)+text.slice(end))
console.log('Скопировано:',done.size,'Ошибок:',failed.length)
if(failed.length){console.log(failed.join('\n'));process.exitCode=1}
