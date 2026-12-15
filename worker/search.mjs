const origin='https://kinoclub-etv.web.app'
const project='cinema-awards-quiz'
const accessURL='https://firestore.googleapis.com/v1/projects/'+project+'/databases/(default)/documents/etvStudio?pageSize=1&mask.fieldPaths=at'
const headers={
 'Access-Control-Allow-Origin':origin,
 'Access-Control-Allow-Methods':'POST, OPTIONS',
 'Access-Control-Allow-Headers':'authorization, content-type',
 'Cache-Control':'no-store',
 'X-Content-Type-Options':'nosniff',
 'Vary':'Origin'
}
const reply=(status,data)=>Response.json(data,{status,headers})

// This preliminary check rejects non-Firebase credentials. Only Firestore can
// authorize the request. It verifies the signed ID token and applies clubStaff().
function identity(auth){
 if(!auth||auth.length>8192||!/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/.test(auth))return
 try{
  const part=auth.split('.')[1].replaceAll('-','+').replaceAll('_','/')
  const claims=JSON.parse(atob(part))
  if(claims.iss==='https://securetoken.google.com/'+project&&claims.aud===project&&
   claims.email_verified===true&&claims.exp>Date.now()/1000&&typeof claims.sub==='string'&&claims.sub.length<=128)return claims.sub
 }catch{}
}
async function parseBody(request){
 if(!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type')||''))return
 const size=Number(request.headers.get('Content-Length'))
 if(size>2048||!request.body)return
 const reader=request.body.getReader(),bytes=new Uint8Array(2048)
 let length=0
 while(true){
  const {value,done}=await reader.read()
  if(done)break
  if(length+value.length>bytes.length){await reader.cancel();return}
  bytes.set(value,length);length+=value.length
 }
 const {query,type,tmdbId}=JSON.parse(new TextDecoder().decode(bytes.subarray(0,length)))
 if(!['movie','tv'].includes(type))return
 if(tmdbId!==undefined){
  if(Number.isSafeInteger(tmdbId)&&tmdbId>0&&tmdbId<1e9)return {tmdbId,type}
  return
 }
 if(typeof query!=='string'||!query.trim()||query.length>200)return
 return {query:query.trim(),type}
}
const timeout=ms=>({redirect:'error',cache:'no-store',signal:AbortSignal.timeout(ms)})
const headersWD={'User-Agent':'Karaganda-eTV/1.0 (https://kinoclub-etv.web.app/#contacts)'}
const validId=s=>typeof s==='string'&&/^[1-9]\d{0,9}$/.test(s)
const posterPath=s=>typeof s==='string'&&/^\/[\w-]+\.jpg$/.test(s)
const score=s=>{
 const n=Number(s)
 return n>0&&n<=10?Math.round(n*10)/10:null
}
async function kinopoiskId(wiki,imdb){
 if(/^Q[1-9]\d{0,11}$/.test(wiki)){
  try{
   const r=await fetch('https://www.wikidata.org/w/rest.php/wikibase/v1/entities/items/'+wiki+'/statements?property=P2603',{...timeout(2700),headers:headersWD})
   if(r.ok){
    const rows=(await r.json()).P2603||[]
    const ids=new Set(rows.filter(x=>x.rank!=='deprecated').map(x=>x.value?.content).filter(validId))
    if(ids.size===1)return [...ids][0]
   }
  }catch{}
 }
 if(!imdb)return
 const url=new URL('https://query.wikidata.org/sparql')
 url.searchParams.set('format','json')
 url.searchParams.set('query','SELECT DISTINCT ?kp WHERE { ?film wdt:P345 "'+imdb+'" ; wdt:P2603 ?kp } LIMIT 2')
 const r=await fetch(url,{...timeout(2600),headers:headersWD})
 if(!r.ok)return
 const rows=(await r.json()).results.bindings
 if(rows.length===1&&validId(rows[0].kp?.value))return rows[0].kp.value
}
async function ratings(ids,type){
 const imdbId=/^tt\d{5,12}$/.test(ids.imdb_id)?ids.imdb_id:null
 const kpId=await kinopoiskId(ids.wikidata_id,imdbId).catch(()=>null)
 let kp=null,imdb=null
 if(kpId){
  try{
   const r=await fetch('https://rating.kinopoisk.ru/'+kpId+'.xml',timeout(3000))
   if(r.ok){
    const xml=await r.text()
    kp=score(xml.match(/<kp_rating\b[^>]*>([\d.]+)<\/kp_rating>/)?.[1])
    imdb=score(xml.match(/<imdb_rating\b[^>]*>([\d.]+)<\/imdb_rating>/)?.[1])
   }
  }catch{}
 }
 if(!imdb&&imdbId){
  try{
   const r=await fetch('https://v3-cinemeta.strem.io/meta/'+(type==='tv'?'series':'movie')+'/'+imdbId+'.json',timeout(2300))
   if(r.ok){
    const meta=(await r.json()).meta
    if(meta?.imdb_id===imdbId)imdb=score(meta.imdbRating)
   }
  }catch{}
 }
 return {kp,imdb,imdbId}
}
async function movieDetails(body,key){
 const url=new URL('https://api.themoviedb.org/3/'+body.type+'/'+body.tmdbId)
 // Do not filter by display language: include original artwork as well as translations.
 url.searchParams.set('append_to_response','external_ids,images')
 url.searchParams.set('api_key',key)
 const r=await fetch(url,timeout(5200))
 if(!r.ok)return reply(r.status===429?429:502,{error:'provider'})
 const data=await r.json()
 if(data.id!==body.tmdbId)return reply(502,{error:'provider'})
 const ids=data.external_ids||{}
 const posters=[...(data.images?.posters||[])].filter(p=>posterPath(p.file_path))
 const rank=p=>p.iso_639_1==='ru'?0:p.iso_639_1===data.original_language?1:p.iso_639_1==='en'?2:p.iso_639_1==null?3:4
 posters.sort((a,b)=>rank(a)-rank(b))
 const paths=[...new Set(posters.map(p=>p.file_path))]
 if(posterPath(data.poster_path)&&!paths.includes(data.poster_path))paths.unshift(data.poster_path)
 const runtime=body.type==='tv'?data.episode_run_time?.[0]||data.last_episode_to_air?.runtime:data.runtime
 const stills=(data.images?.backdrops||[]).filter(x=>x.iso_639_1==null&&posterPath(x.file_path)).slice(0,24).map(x=>x.file_path)
 const countries=(data.production_countries||[]).map(v=>v.iso_3166_1).filter(x=>/^[A-Z]{2}$/.test(x)).slice(0,6)
 const genre=data.genres?.[0]?.id||null
 return reply(200,{stills,countries,genre,runtime:Number.isInteger(runtime)&&runtime>0?runtime:null,posters:paths.slice(0,100),...await ratings(ids,body.type)})
}
export default {
 async fetch(request,env){
  if(request.headers.get('Origin')!==origin)return new Response(null,{status:403})
  if(new URL(request.url).pathname!=='/search')return reply(404,{error:'not_found'})
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers})
  if(request.method!=='POST')return reply(405,{error:'method'})
  const authorization=request.headers.get('Authorization')
  const uid=identity(authorization)
  if(!uid)return reply(401,{error:'login'})
  const body=await parseBody(request).catch(()=>null)
  if(!body)return reply(400,{error:'invalid_search'})
  try{
   const check=await fetch(accessURL,{headers:{Authorization:authorization},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(6500)})
   await check.body?.cancel()
   if(check.status===401||check.status===403)return reply(check.status,{error:'forbidden'})
   if(check.status!==200)return reply(503,{error:'auth_unavailable'})
   const {success}=await env.SEARCH_LIMIT.limit({key:uid})
   if(!success)return reply(429,{error:'rate_limit'})
   if(!env.TMDB_API_KEY)return reply(503,{error:'not_configured'})
   if(body.tmdbId)return await movieDetails(body,env.TMDB_API_KEY)
   const url=new URL('https://api.themoviedb.org/3/search/'+body.type)
   url.searchParams.set('query',body.query)
   url.searchParams.set('language','ru-RU')
   url.searchParams.set('api_key',env.TMDB_API_KEY)
   const result=await fetch(url,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000)})
   if(!result.ok)return reply(result.status===429?429:502,{error:'provider'})
   const data=await result.json()
   const results=data.results.slice(0,10).map(m=>({
    tmdbId:m.id,type:body.type,title:String(m.title||m.name||'').slice(0,200),
    year:String(m.release_date||m.first_air_date||'').slice(0,4),
    poster:/^\/[\w-]+\.jpg$/.test(m.poster_path)?'https://image.tmdb.org/t/p/w500'+m.poster_path:'',
    summary:String(m.overview||'').slice(0,700)
   }))
   return reply(200,{results})
  }catch{return reply(503,{error:'unavailable'})}
 }
}
