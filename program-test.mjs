// Static-host tests use only an in-memory feed. No production account or spreadsheet writes.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
const elements=new Map()
function $(id){
 if(id==='clubUpcoming')return null
 if(!elements.has(id))elements.set(id,{querySelector:()=>({}),addEventListener(){}})
 return elements.get(id)
}
const fixed=Date.parse('2026-12-18T19:30:00Z')
const state={
 Date:class extends Date {static now(){return fixed}},
 document:{addEventListener(){}},$: $,setInterval(){},URL,AbortSignal,films:[],window:{},duration:String,
 dateText:String,esc:s=>String(s).replaceAll('<','&lt;'),fmt:String
}
const source=['club.js','program.js'].map(n=>readFileSync('public/'+n,'utf8')).join('\n')
const app=runInNewContext(source+'\nclubAgenda',state)
const headers=['Дата','Время','Клуб','Название','Год','Минуты','Описание','Постер','Анонс','Публикация','Статус','Код']
const row=['19.12.2026','16:00:00','Киноклуб','Фильм, часть 2','2010','185','Зал "А"\nВход свободный','javascript:bad','javascript:bad','','Готово','screen1']
const change=(i,v)=>row.map((x,j)=>i===j?v:x)
const csv=rows=>rows.map(r=>r.map(x=>'"'+x.replaceAll('"','""')+'"').join(',')).join('\r\n')
function feed(rows){
 state.fetch=async url=>({ok:true,text:async()=>csv(url.endsWith('L1')?rows.slice(0,1):rows)})
}
assert.equal(app.today(),'2026-12-19')
feed([['Дата','Название фильма/книги']])
await app.refresh()
assert.equal(app.connected(),false)
feed([headers,row,row,change(0,'31.02.2027'),change(1,'26:11'),change(9,'20.12.2026'),change(10,'Черновик'),change(10,'Отмена'),change(11,'__proto__')])
await app.refresh()
assert.equal(app.connected(),true)
assert.equal(app.upcoming().length,1)
const meeting=app.upcoming()[0]
assert.equal(meeting.time,'16:00')
assert.equal(meeting.description,row[6])
assert.equal(meeting.title,row[3])
assert.equal(meeting.link,'')
assert.equal(meeting.poster,'')
assert.equal(new Date(meeting.start).toISOString(),'2026-12-19T11:00:00.000Z')
assert.equal(meeting.end-meeting.start,185*60000)
app.update(true,['screen1'],{screen1:1})
assert.match($('notices').innerHTML,/Сегодня/)
feed([headers,change(10,'Отмена')])
await app.refresh()
assert.equal(app.upcoming().length,0)
console.log('Programme tests passed')
