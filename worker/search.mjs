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
 const {query,type}=JSON.parse(new TextDecoder().decode(bytes.subarray(0,length)))
 if(!['movie','tv'].includes(type)||typeof query!=='string'||!query.trim()||query.length>200)return
 return {query:query.trim(),type}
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
   const url=new URL('https://api.themoviedb.org/3/search/'+body.type)
   url.searchParams.set('query',body.query)
   url.searchParams.set('language','ru-RU')
   url.searchParams.set('api_key',env.TMDB_API_KEY)
   const result=await fetch(url,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000)})
   if(!result.ok)return reply(result.status===429?429:502,{error:'provider'})
   const data=await result.json()
   const results=data.results.slice(0,10).map(m=>({
    title:String(m.title||m.name||'').slice(0,200),
    year:String(m.release_date||m.first_air_date||'').slice(0,4),
    poster:/^\/[\w-]+\.jpg$/.test(m.poster_path)?'https://image.tmdb.org/t/p/w500'+m.poster_path:'',
    summary:String(m.overview||'').slice(0,700)
   }))
   return reply(200,{results})
  }catch{return reply(503,{error:'unavailable'})}
 }
}
