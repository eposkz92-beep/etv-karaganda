import {build} from 'esbuild'
const demo=process.argv.includes('--demo')
await build({entryPoints:['members.js'],bundle:true,platform:'browser',target:'es2020',format:'iife',minify:!demo,define:{DEMO:JSON.stringify(demo)},outfile:demo?'members.demo.js':'public/members.js'})
