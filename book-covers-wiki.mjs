// Third pass: takes the cover from the book's Wikipedia article (ru, then en
// by the original title from book-originals.json) and stores "w:<path>",
// the file path on upload.wikimedia.org. Only books still at 0 are looked up.
// Run: node book-covers-wiki.mjs
import fs from 'node:fs'
import {norm} from './openlibrary.mjs'

const file='public/book-covers.js',prefix='const bookCovers='
const text=fs.readFileSync(file,'utf8'),start=text.indexOf(prefix)+prefix.length,end=text.indexOf('\n',start)
const covers=JSON.parse(text.slice(start,end))
const originals=JSON.parse(fs.readFileSync('book-originals.json','utf8'))
const src=fs.readFileSync('public/data.js','utf8')
const films=JSON.parse(src.slice(src.indexOf('['),src.lastIndexOf('];const events')+1))
const journal=JSON.parse(fs.readFileSync('public/journal.json','utf8'))
const books=new Map(),key=(t,a)=>norm(t)+'|'+norm(a).slice(0,6)
for(const f of films)if(f.book)books.set(key(f.title,f.dir),[f.title,f.dir])
for(const [,club,title,dir] of journal.rows)if(/Книжный|Философский/.test(club))books.set(key(title,dir),[title,dir])
const agent={'User-Agent':'Karaganda-eTV/1.0 (https://kinoclub-etv.web.app/#contacts)'}
const surname=a=>String(a).split(/[,(]/)[0].trim().split(/\s+/).at(-1)
const first=t=>t.split(/[;:(]/)[0].replace(/[«»"]/g,'').trim()

async function wiki(lang,title,author){
 const api=new URL('https://'+lang+'.wikipedia.org/w/api.php')
 const q={action:'query',format:'json',generator:'search',gsrsearch:first(title)+' '+surname(author),gsrlimit:'5',
  prop:'pageimages|extracts',pilicense:'any',piprop:'original',exintro:'1',explaintext:'1',exchars:'400'}
 for(const [k,v] of Object.entries(q))api.searchParams.set(k,v)
 let res
 for(let i=0;i<5;i++){
  res=await fetch(api,{headers:agent,signal:AbortSignal.timeout(15000)})
  if(res.status!==429)break
  await new Promise(r=>setTimeout(r,5000*(i+1)))
 }
 if(!res.ok)throw Error(lang+' wikipedia '+res.status)
 const pages=Object.values((await res.json()).query?.pages||{}).sort((a,b)=>a.index-b.index)
 const name=norm(first(title)),who=norm(surname(author)).slice(0,5)
 for(const p of pages){
  const m=p.original?.source?.match(/^https:\/\/upload\.wikimedia\.org\/wikipedia\/([\w/%().,'!-]+\.(?:jpe?g|png))(?:\?|$)/i)
  // The article must be about this book: its title starts with the book's
  // title and the opening paragraph names the author.
  if(m&&norm(p.title).startsWith(name)&&norm(p.extract).includes(who))return {path:m[1],page:p.title}
 }
}
let found=0,missing=[]
for(const [k,[title,dir]] of books){
 if(covers[k]!==0)continue
 let hit=await wiki('ru',title,dir)
 if(!hit&&originals[title])hit=await wiki('en',originals[title][0],originals[title][1])
 if(hit){covers[k]='w:'+hit.path;found++}else missing.push(title+' — '+dir)
 console.log(hit?'✓':'·',title,'—',dir,hit?'→ '+hit.page+' https://upload.wikimedia.org/wikipedia/'+hit.path:'')
 await new Promise(r=>setTimeout(r,1500))
}
fs.writeFileSync(file,text.slice(0,start)+JSON.stringify(covers)+text.slice(end))
console.log('Найдено в Википедии:',found+'. Не найдено:',missing.length)
if(missing.length)console.log(missing.join('\n'))
