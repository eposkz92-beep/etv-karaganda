// Fourth pass for Russian editions: FantLab (api.fantlab.ru, no key). Stores
// "f:<edition id>", the edition cover on fantlab.ru. Only books at 0.
// Run: node book-covers-fantlab.mjs
import fs from 'node:fs'
import {norm} from './openlibrary.mjs'

const file='public/book-covers.js',prefix='const bookCovers='
const text=fs.readFileSync(file,'utf8'),start=text.indexOf(prefix)+prefix.length,end=text.indexOf('\n',start)
const covers=JSON.parse(text.slice(start,end))
const src=fs.readFileSync('public/data.js','utf8')
const films=JSON.parse(src.slice(src.indexOf('['),src.lastIndexOf('];const events')+1))
const journal=JSON.parse(fs.readFileSync('public/journal.json','utf8'))
const books=new Map(),key=(t,a)=>norm(t)+'|'+norm(a).slice(0,6)
for(const f of films)if(f.book)books.set(key(f.title,f.dir),[f.title,f.dir])
for(const [,club,title,dir] of journal.rows)if(/Книжный|Философский/.test(club))books.set(key(title,dir),[title,dir])
// Typos in the journal that would hide the book from the search.
const fixes={'Георграф глобус пропил':'Географ глобус пропил'}
const surname=a=>String(a).split(/[,(]/)[0].trim().split(/\s+/).at(-1)
const first=t=>t.split(/[;:(]/)[0].replace(/[«»"]/g,'').trim()

async function fantlab(title,author){
 const url=new URL('https://api.fantlab.ru/search-works')
 url.searchParams.set('q',first(title)+' '+surname(author))
 url.searchParams.set('page','1')
 const res=await fetch(url,{signal:AbortSignal.timeout(15000)})
 if(!res.ok)throw Error('FantLab '+res.status)
 const name=norm(first(title)),who=norm(surname(author)).slice(0,5)
 for(const w of (await res.json()).matches||[]){
  const ed=w.pic_edition_id||w.pic_edition_id_auto
  if(Number.isSafeInteger(ed)&&ed>0&&norm(w.fullname||w.rusname).startsWith(name)&&norm(w.all_autor_rusname).includes(who))
   return {ed,title:String(w.fullname).trim(),work:w.work_id||w.doc}
 }
}
let found=0,missing=[]
for(const [k,[title,dir]] of books){
 if(covers[k]!==0)continue
 const hit=await fantlab(fixes[title]||title,dir).catch(e=>{console.error(title,e.message)})
 if(hit){covers[k]='f:'+hit.ed;found++}else missing.push(title+' — '+dir)
 console.log(hit?'✓':'·',title,'—',dir,hit?'→ '+hit.title+' https://fantlab.ru/work'+hit.work:'')
 await new Promise(r=>setTimeout(r,800))
}
fs.writeFileSync(file,text.slice(0,start)+JSON.stringify(covers)+text.slice(end))
console.log('Найдено на FantLab:',found+'. Не найдено:',missing.length)
if(missing.length)console.log(missing.join('\n'))
