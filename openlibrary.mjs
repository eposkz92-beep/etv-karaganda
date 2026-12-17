// Book covers from Open Library (no key needed). Used by sync.mjs for new
// journal rows and by book-covers.mjs for the archive in public/data.js.
const agent={'User-Agent':'Karaganda-eTV/1.0 (https://kinoclub-etv.web.app/#contacts)'}
export const norm=s=>String(s||'').toLowerCase().replaceAll('ё','е').replace(/[^\p{L}\p{N}]/gu,'')
// Same key as bookCover() in public/book-covers.js. The author is cut to
// a prefix because the journal sometimes truncates or extends the name.
export const coverKey=(title,author)=>norm(title)+'|'+norm(author).slice(0,6)

const abc={а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ж:'zh',з:'z',и:'i',й:'i',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'h',ц:'ts',ч:'ch',ш:'sh',щ:'sh',ъ:'',ы:'y',ь:'',э:'e',ю:'yu',я:'ya'}
// Rough spelling that lets Гессе meet Hesse and Оруэлл meet Orwell.
const latin=w=>[...w.normalize('NFD').replace(/\p{M}/gu,'')].map(c=>abc[c]??c).join('')
 .replace(/kh/g,'h').replace(/[wv]/g,'v').replace(/[gh]/g,'g').replace(/[yj]/g,'i').replace(/(.)\1/g,'$1').replace(/ck|q|c(?=[aou])/g,'k')
const words=s=>String(s||'').toLowerCase().replaceAll('ё','е').split(/[^\p{L}]+/u).filter(w=>w.length>=3)
function distance(a,b){
 let row=[...Array(b.length+1).keys()]
 for(let i=1;i<=a.length;i++){
  let prev=row[0]++
  for(let j=1;j<=b.length;j++){const t=row[j];row[j]=Math.min(row[j]+1,row[j-1]+1,prev+(a[i-1]===b[j-1]?0:1));prev=t}
 }
 return row[b.length]
}
// Russian names in the journal are often cut short or misspelt
// (Достоев, Лондок), and Open Library may list the author in Latin script.
function sameAuthor(names,author){
 const ours=words(author).map(latin)
 const theirs=(names||[]).flatMap(words).map(latin)
 if(!theirs.length)return false
 return theirs.some(w=>ours.some(o=>w.slice(0,5)===o.slice(0,5)||distance(w,o)<=Math.max(1,Math.floor(Math.min(w.length,o.length)/4))))
}
const sameTitle=(a,b)=>{
 const x=norm(a),y=norm(b)
 return !!x&&(x===y||(y.length>5&&x.includes(y)))
}
const lucene=s=>s.replace(/[+\-&|!(){}[\]^"~*?:\\/«»]/g,' ').replace(/\s+/g,' ').trim()
async function search(title,lang,signal){
 const url=new URL('https://openlibrary.org/search.json')
 url.searchParams.set('q','title:('+lucene(title)+')'+(lang?' language:'+lang:''))
 url.searchParams.set('fields','key,title,author_name,cover_i,editions,editions.title,editions.cover_i,editions.language')
 url.searchParams.set('limit','10')
 const res=await fetch(url,{headers:agent,signal:signal||AbortSignal.timeout(15000)})
 if(!res.ok)throw Error('openlibrary '+res.status)
 return (await res.json()).docs||[]
}
// Returns {cover, work, title, authors} or null. Prefers the cover of a
// Russian edition. The title is checked against the work and the edition
// that matched the query, because a Russian edition sits under the original title.
export async function findCover(title,author,signal){
 if(!lucene(title))return null
 for(const lang of ['rus','']){
  for(const d of await search(title,lang,signal)){
   const eds=d.editions?.docs||[]
   // Search also matches alternative titles that the result does not show.
   // Then the author alone must agree, and on the surname.
   const titled=sameTitle(d.title,title)||eds.some(e=>sameTitle(e.title,title))
   if(!sameAuthor(d.author_name,titled?author:words(author).at(-1)))continue
   const ed=eds.find(e=>e.cover_i>0&&e.language?.includes('rus'))
   const cover=ed?.cover_i||d.cover_i
   if(Number.isSafeInteger(cover)&&cover>0)return {cover,work:d.key,title:d.title,authors:(d.author_name||[]).slice(0,2)}
  }
 }
 return null
}
