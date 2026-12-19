import fs from 'node:fs'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
const b=await build({entryPoints:['src/desk/record17.ts'],bundle:true,write:false,format:'esm'})
const {record17,history17}=await import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].contents).toString('base64'))
let blob=''
global.location={protocol:'https:'}
global.localStorage={getItem:()=>blob,setItem:(k,v)=>blob=v}
const r=JSON.parse(fs.readFileSync(process.argv[2]||'rows.json')).find(x=>x.pre.league&&x.pre.code&&x.pre.model.data_quality==='high'&&x.pre.kickoff.slice(0,10)===x.day&&new Date(x.at+10800000).toISOString().slice(0,10)===x.day)
const day={date:r.day,generated_at:new Date(r.at).toISOString(),matches:[r.pre]}
record17(day,r.at)
assert.equal(history17().length,1)
const first=blob
record17(day,r.at+1);assert.equal(blob,first)
const end=Date.parse(r.pre.kickoff)+10800000
r.pre.status='finished';r.pre.result={ft:r.ft}
record17(day,end);assert.equal(typeof history17()[0].hit,'number')
const stored=blob
r.pre.result.ft=null;record17(day,end);assert.equal(blob,stored)
console.log('4 forward checks passed')
