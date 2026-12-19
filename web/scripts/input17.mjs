import fs from 'node:fs'
import {build} from 'esbuild'
const b=await build({stdin:{contents:"export * from './src/desk/engine';export {marketWins} from './src/lib/markets'",resolveDir:process.cwd()},bundle:true,write:false,format:'esm'})
const {candidates,marketWins,groups}=await import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].contents).toString('base64'))
const data=JSON.parse(fs.readFileSync(process.argv[2]||'rows.json')).flatMap(x=>{
 const picks=candidates(x.pre,x.at)
 if(!picks.length)return []
 return [{...x,picks:picks.map(l=>({...l,y:+marketWins(l.market,...x.ft)}))}]
})
fs.writeFileSync('inputs17.json',JSON.stringify(data))
console.log(data.length)
