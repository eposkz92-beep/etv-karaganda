// Second pass for books that Open Library does not have: looks them up in
// Google Books and stores "g:<volume id>" in public/book-covers.js.
// Google allows keyless requests only from ordinary home connections; set
// GOOGLE_BOOKS_KEY to use an API key instead.
// Run: node book-covers-google.mjs
import fs from 'node:fs'
import {norm} from './openlibrary.mjs'

const file='public/book-covers.js',prefix='const bookCovers='
const text=fs.readFileSync(file,'utf8'),start=text.indexOf(prefix)+prefix.length,end=text.indexOf('\n',start)
const covers=JSON.parse(text.slice(start,end))
const src=fs.readFileSync('public/data.js','utf8')
const films=JSON.parse(src.slice(src.indexOf('['),src.lastIndexOf('];const events')+1))
const journal=JSON.parse(fs.readFileSync('public/journal.json','utf8'))
const books=new Map()
const key=(t,a)=>norm(t)+'|'+norm(a).slice(0,6)
for(const f of films)if(f.book)books.set(key(f.title,f.dir),[f.title,f.dir])
for(const [,club,title,dir] of journal.rows)if(/Книжный|Философский/.test(club))books.set(key(title,dir),[title,dir])

const surname=a=>String(a).split(/[,(]/)[0].trim().split(/\s+/).at(-1)
// Collections like "Живой товар; Огни; …" are searched by their first title.
const first=t=>t.split(/[;:]/)[0].replace(/[«»"]/g,'').trim()
async function google(title,author){
 const url=new URL('https://www.googleapis.com/books/v1/volumes')
 url.searchParams.set('q','intitle:"'+first(title)+'" inauthor:'+surname(author).slice(0,6))
 url.searchParams.set('printType','books')
 url.searchParams.set('maxResults','10')
 url.searchParams.set('fields','items(id,volumeInfo(title,authors,language,imageLinks/thumbnail))')
 if(process.env.GOOGLE_BOOKS_KEY)url.searchParams.set('key',process.env.GOOGLE_BOOKS_KEY)
 const res=await fetch(url,{signal:AbortSignal.timeout(15000)})
 if(!res.ok)throw Error('Google Books '+res.status+' '+(await res.text()).slice(0,200))
 const ours=norm(surname(author)).slice(0,5)
 const items=((await res.json()).items||[]).filter(i=>{
  const v=i.volumeInfo
  return /^[\w-]{6,20}$/.test(i.id)&&v.imageLinks?.thumbnail&&norm(v.title).includes(norm(first(title)).slice(0,20))&&
   (v.authors||[]).some(a=>norm(a).includes(ours))
 })
 return items.find(i=>i.volumeInfo.language==='ru')||items[0]
}
let found=0,missing=[]
for(const [k,[title,dir]] of books){
 if(covers[k]!==0)continue
 const hit=await google(title,dir)
 if(hit){covers[k]='g:'+hit.id;found++}else missing.push(title+' — '+dir)
 console.log(hit?'✓':'·',title,'—',dir,hit?'→ '+hit.volumeInfo.title+' / '+(hit.volumeInfo.authors||[]).join(', ')+' https://books.google.com/books?id='+hit.id:'')
 await new Promise(r=>setTimeout(r,500))
}
fs.writeFileSync(file,text.slice(0,start)+JSON.stringify(covers)+text.slice(end))
console.log('Найдено в Google Books:',found+'. Не найдено:',missing.length)
if(missing.length)console.log(missing.join('\n'))
