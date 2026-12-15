import {cpSync, readFileSync, writeFileSync, rmSync} from 'node:fs'

// Only the generated directory is deployed. Keep public usable without a build.
const version=Date.now()
const output='dist-etv'
rmSync(output,{recursive:true,force:true})
cpSync('public',output,{recursive:true})
function transform(name,edit){
 const path=output+'/'+name
 writeFileSync(path,edit(readFileSync(path,'utf8')))
}
for(const name of ['index.html','show.html']){
 transform(name,html=>html.replace(/((?:href|src)="[\w.-]+\.(?:js|css|ico|svg|png))"/g,'$1?v='+version+'"')
  .replace('</head>',name==='index.html'?'<script defer src="release.js?v='+version+'"></script></head>':'</head>'))
}
for(const name of ['journal.js','app.js']){
 transform(name,js=>js.replace(/\.src='(app\.js|gallery\.js|members\.js|show\.html)'/g,".src='$1?v="+version+"'"))
}
writeFileSync(output+'/version.json',JSON.stringify({version}))
