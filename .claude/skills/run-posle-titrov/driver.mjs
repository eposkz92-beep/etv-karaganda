#!/usr/bin/env node
// Drive the Киноклуб eTV static site in headless Chromium.
// Usage (from repo root):
//   node .claude/skills/run-posle-titrov/driver.mjs smoke            # canned tour + screenshots
//   node .claude/skills/run-posle-titrov/driver.mjs repl < cmds.txt  # one command per line (see HELP)
// Options: --dist (serve dist-etv/ after `node publish.mjs`), --demo (serve members.demo.js
// as /members.js, for the Firebase emulator), --width N, --out DIR, --port N.
import {createServer} from 'node:http'
import {createReadStream, existsSync, mkdirSync, statSync} from 'node:fs'
import {extname, join, resolve} from 'node:path'
import {createInterface} from 'node:readline'
import {createRequire} from 'node:module'
import {execSync} from 'node:child_process'

// playwright is not a project dependency; ESM `import` ignores NODE_PATH, so resolve it
// from the project, then NODE_PATH, then the global npm root.
const require=createRequire(import.meta.url)
const {chromium}=(()=>{
 for(const dir of [process.cwd(),...(process.env.NODE_PATH||'').split(':').filter(Boolean),()=>execSync('npm root -g').toString().trim()]){
  try{return require(require.resolve('playwright',{paths:[typeof dir==='function'?dir():dir]}))}catch{}
 }
 console.error('playwright not found: npm i -g playwright (or use the preinstalled one)');process.exit(2)
})()

const argv=process.argv.slice(2)
const opt=(k,d)=>{const i=argv.indexOf('--'+k);return i<0?d:argv[i+1]}
const flag=k=>argv.includes('--'+k)
const mode=argv.find(a=>!a.startsWith('--')&&!/^\d+$/.test(a)&&a!==opt('out'))||'smoke'
const root=resolve(flag('dist')?'dist-etv':'public')
const out=resolve(opt('out','/tmp/kinoclub-shots'))
let width=+opt('width',1280)
if(!existsSync(join(root,'index.html'))){console.error('No index.html in '+root+' (run from repo root; --dist needs `node publish.mjs`)');process.exit(2)}
mkdirSync(out,{recursive:true})

const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.ico':'image/x-icon','.ttf':'font/ttf','.mp3':'audio/mpeg'}
const server=createServer((req,res)=>{
 let p=decodeURIComponent(new URL(req.url,'http://x').pathname)
 if(p.endsWith('/'))p+='index.html'
 let file=join(root,p)
 if(flag('demo')&&p==='/members.js')file=resolve('members.demo.js')
 if(!file.startsWith(root)&&!file.endsWith('members.demo.js')||!existsSync(file)||statSync(file).isDirectory()){res.writeHead(404);return res.end('not found')}
 res.writeHead(200,{'content-type':types[extname(file)]||'application/octet-stream','cache-control':'no-cache'})
 createReadStream(file).pipe(res)
})
await new Promise(r=>server.listen(+opt('port',0),'127.0.0.1',r))
const base='http://127.0.0.1:'+server.address().port+'/'
console.log('serving '+root+' at '+base)

const browser=await chromium.launch()
const ctx=await browser.newContext({viewport:{width,height:900},deviceScaleFactor:1,reducedMotion:'reduce'})
// The container has no route to TMDB/Spotify/Google; fail those fast instead of hanging.
await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/,r=>r.abort())
const page=await ctx.newPage()
page.setDefaultTimeout(15000)
const errors=[]
page.on('pageerror',e=>errors.push('pageerror: '+e.message))
page.on('console',m=>{if(m.type()==='error'&&!/^Failed to load resource/.test(m.text()))errors.push('console: '+m.text().slice(0,200))})
// Network failures are listed separately: blocked external hosts are expected noise, local 404s are not.
const net=[]
page.on('requestfailed',r=>net.push('blocked '+r.url().slice(0,120)))
page.on('response',r=>{if(r.status()>=400)net.push(r.status()+' '+r.url().slice(0,120))})
let n=0
async function shot(name,full){
 const f=join(out,String(++n).padStart(2,'0')+'-'+(name||'shot')+'.png')
 await page.screenshot({path:f,fullPage:!!full});console.log('screenshot '+f);return f
}
async function go(hash){await page.goto(base+'#'+hash.replace(/^#/,''));await page.waitForSelector('#'+hash.replace(/^#/,'')+':not([hidden])')}

const HELP=`commands:
 nav <hash>            open base#hash and wait for #hash to be visible (home films stats photos profile = <main>; contacts = footer section, page scrolls)
 goto <path>           open base+path (e.g. show.html)
 click <selector>      fill <selector> <text>   press <key>   select <selector> <value>
 wait <selector>       wait for a selector     sleep <ms>
 width <px>            resize viewport (height 900)
 text <selector>       print innerText (first 400 chars)
 eval <js>             evaluate expression in page, print JSON
 shot [name] [full]    screenshot to ${out}
 verify <email>        --demo: confirm a sign-up's e-mail through the Auth emulator (:9197)
 errors                print page/console errors, then failed/blocked requests
 quit
{rand} in any line is replaced by a per-run number (unique e-mails for --demo sign-ups)`
const rand=String(Date.now()).slice(-8)
async function run(line){
 line=line.replaceAll('{rand}',rand)
 const [cmd,...rest]=line.trim().split(/\s+/);const arg=rest.join(' ')
 if(!cmd||cmd.startsWith('#'))return
 switch(cmd){
  case 'nav':return go(arg||'home')
  case 'goto':return page.goto(base+arg)
  case 'click':return page.click(arg)
  case 'fill':return page.fill(rest[0],rest.slice(1).join(' '))
  case 'press':return page.keyboard.press(arg)
  case 'select':return page.selectOption(rest[0],rest.slice(1).join(' '))
  case 'wait':return page.waitForSelector(arg)
  case 'sleep':return page.waitForTimeout(+arg)
  case 'width':width=+arg;return page.setViewportSize({width,height:900})
  case 'text':return console.log((await page.innerText(arg)).slice(0,400))
  case 'eval':return console.log(JSON.stringify(await page.evaluate(arg)))
  case 'shot':return shot(rest[0],rest[1]==='full')
  case 'errors':return console.log((errors.length?errors.join('\n'):'no errors')+(net.length?'\nnetwork:\n '+[...new Set(net)].join('\n '):''))
  case 'verify':{ // --demo only: confirm the e-mail of a sign-up through the Auth emulator
   const emu='http://127.0.0.1:9197',email=arg
   for(let i=0;i<40;i++){
    const codes=(await (await fetch(emu+'/emulator/v1/projects/demo-kinoclub/oobCodes')).json()).oobCodes||[]
    const code=codes.filter(c=>c.email===email).at(-1)
    if(code){const r=await fetch(emu+'/identitytoolkit.googleapis.com/v1/accounts:update?key=demo-key',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({oobCode:code.oobCode})});return console.log('verified '+email+' '+r.status)}
    await new Promise(r=>setTimeout(r,250))
   }
   throw Error('no verification code for '+email+' (is the Auth emulator on :9197 and --demo set?)')
  }
  case 'help':return console.log(HELP)
  case 'quit':throw 'quit'
  default:console.log('unknown command: '+cmd+'\n'+HELP)
 }
}

const smoke=`nav home
wait #featured .film
shot home
nav films
wait #cards .film
fill #query Интерстеллар
sleep 400
text #result
click #cards .film
wait #detail[open]
shot film-detail
press Escape
nav stats
wait #charts .bars button
shot stats
click #charts .bars button
wait #films:not([hidden]) #cards .film
shot stats-drill
nav photos
wait #albumFeed > *
shot photos
nav contacts
shot contacts
nav profile
sleep 1500
text #memberUI
errors`

let code=0
try{
 if(mode==='smoke'){for(const l of smoke.split('\n')){console.log('> '+l);await run(l)}}
 else if(mode==='repl'){
  console.log('ready (type help)')
  for await(const l of createInterface({input:process.stdin})){
   try{await run(l)}catch(e){if(e==='quit')break;console.log('ERR '+String(e.message||e).split('\n')[0])}
   console.log('ok')
  }
 } else {console.log(HELP);code=2}
}catch(e){if(e!=='quit'){console.error('FAILED: '+(e.message||e));await shot('failure').catch(()=>{});code=1}}
await browser.close();server.close();process.exit(code)
