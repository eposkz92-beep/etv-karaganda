import assert from 'node:assert/strict'
import {test} from 'node:test'
import worker from './search.mjs'

const origin='https://kinoclub-etv.web.app'
const token=claims=>'Bearer test.'+Buffer.from(JSON.stringify({
 iss:'https://securetoken.google.com/cinema-awards-quiz',aud:'cinema-awards-quiz',
 email_verified:true,exp:Date.now()/1000+60,sub:'user',...claims
})).toString('base64url')+'.test'
const run=({method='POST',headers={},url='/search',body={query:'Название',type:'movie'},success=true}={})=>worker.fetch(new Request('https://example.test'+url,{
 method,headers:{origin,authorization:token(),'content-type':'application/json',...headers},
 body:method==='POST'?JSON.stringify(body):undefined
}),{TMDB_API_KEY:'placeholder',SEARCH_LIMIT:{limit:async()=>({success})}})

test('Only search POST from the club site is accepted',async t=>{
 const fetch=t.mock.method(globalThis,'fetch',async()=>{throw Error('Unexpected fetch')})
 const options=await run({method:'OPTIONS'})
 assert.equal(options.status,204)
 assert.equal(options.headers.get('Access-Control-Allow-Origin'),origin)
 assert.equal((await run({headers:{origin:'https://example.test'}})).status,403)
 assert.equal((await run({method:'GET'})).status,405)
 assert.equal((await run({url:'/other'})).status,404)
 for(const authorization of ['',token({email_verified:false}),token({exp:1}),token({aud:'wrong'}),'Bearer invalid']){
  assert.equal((await run({headers:{authorization}})).status,401)
 }
 for(const body of [null,{}, {type:'other',query:'test'},{type:'movie',query:' '},{type:'tv',query:'a'.repeat(3000)}]){
  assert.equal((await run({body})).status,400)
 }
 assert.equal(fetch.mock.callCount(),0)
})
test('Denied, unavailable and revoked permissions fail closed',async t=>{
 let code=403
 const check=t.mock.method(globalThis,'fetch',async(url,opts)=>{
  assert.equal(new URL(url).hostname,'firestore.googleapis.com')
  assert.equal(opts.cache,'no-store')
  return new Response('private',{status:code})
 })
 for(code of [401,403,404,500,200]){
  const result=await run({success:false})
  assert.equal(result.status,code===200?429:code===401||code===403?code:503)
  assert.doesNotMatch(await result.text(),/private/)
 }
 assert.equal(check.mock.callCount(),5)
})
test('Only sanitized metadata is returned for both films and TV',async t=>{
 let allowed=true,type='movie',provider=200
 const auth=token()
 t.mock.method(globalThis,'fetch',async(raw,opt)=>{
  const url=new URL(raw)
  if(url.hostname==='firestore.googleapis.com'){
   assert.ok(url.pathname.endsWith('/documents/etvStudio'))
   assert.equal(opt.headers.Authorization,auth)
   return new Response('private',{status:allowed?200:403})
  }
  assert.equal(url.hostname,'api.themoviedb.org')
  assert.equal(url.pathname,'/3/search/'+type)
  assert.equal(url.searchParams.get('api_key'),'placeholder')
  assert.equal(url.searchParams.get('query'),'Кино & фильм')
  assert.equal(opt.headers,undefined)
  if(provider!==200)return new Response('placeholder',{status:provider})
  return Response.json({results:Array(12).fill({name:'Кино',first_air_date:'2020-01-02',poster_path:'/img.jpg',overview:'Описание',other:'private'})})
 })
 const search=()=>run({headers:{authorization:auth},body:{type,query:'Кино & фильм'}})
 for(type of ['movie','tv']){
  const r=await search()
  assert.equal(r.status,200)
  assert.equal(r.headers.get('Cache-Control'),'no-store')
  const {results}=await r.json()
  assert.equal(results.length,10)
  assert.deepEqual(results[0],{title:'Кино',year:'2020',poster:'https://image.tmdb.org/t/p/w500/img.jpg',summary:'Описание'})
 }
 provider=401
 const r=await search()
 assert.equal(r.status,502)
 assert.doesNotMatch(await r.text(),/placeholder/)
 allowed=false
 assert.equal((await search()).status,403)
})
