import {build} from 'esbuild'
import fs from 'node:fs'
const file='src/desk/fit.json'
async function lib(){
 const b=await build({stdin:{contents:"export * from './src/desk/engine';export * from './src/desk/calibrate';export {marketWins} from './src/lib/markets'",resolveDir:process.cwd()},bundle:true,write:false,format:'esm'})
 return import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].contents).toString('base64'))
}
const f=await lib(),a=JSON.parse(fs.readFileSync('rows.json')).filter(x=>f.candidates(x.pre,x.at).length)
const dev=a.filter(x=>x.day<'2026-12-08'),test=a.filter(x=>x.day>='2026-12-08')
const examples=dev.flatMap(r=>Object.values(f.groups).flatMap(ks=>{
 const d=f.design(r.pre,ks,r.at)
 return d?[{d,day:r.day,y:ks.findIndex(k=>f.marketWins(k,...r.ft))}]:[]
}))
function train(rows,alpha,scale){
 const weights=Array(31).fill(0)
 for(let i=0;i<45;i++){
 const grad=weights.map(w=>-w*.18)
 for(const {d,y} of rows){
 const ps=f.predict(d,{weights,alpha,scale:1})
 d.xs.forEach((x,j)=>x.forEach((v,l)=>grad[l]+=v*(Number(j===y)-ps[j])/rows.length))
 }
 weights.forEach((w,j)=>weights[j]=w+.4*grad[j])
 }
 return {alpha,weights,scale}
}
const tried=[]
for(const alpha of [.5,.7,.85,1])for(const scale of [.25,.5,1]){
 const cfg=train(examples.filter(x=>x.day<'2026-11-28'),alpha,scale)
 const val=examples.filter(x=>x.day>='2026-11-28')
 const loss=val.reduce((s,x)=>s-Math.log(f.predict(x.d,cfg)[x.y]),0)/val.length
 tried.push({alpha,scale,loss})
}
const win=tried.sort((x,y)=>x.loss-y.loss)[0]
const final=train(examples,win.alpha,win.scale)
fs.writeFileSync(file,JSON.stringify(final))
const g=await lib()
let audit=[]
function score(data){
 let n=data.length
 return {n,hits:data.filter(x=>x.hit).length,pct:100*data.filter(x=>x.hit).length/n,brier:data.reduce((s,x)=>s+(x.p-Number(x.hit))**2,0)/n,net:data.reduce((s,x)=>s+(x.hit?x.price:0)-1,0)}
}
const summary={win,train:dev.length,test:test.length}
for(const [name,keys] of Object.entries({'Tek':null,...f.groups})){
 const rows=test.flatMap(x=>{
 const picks=[false,true].map(v=>g.candidates(x.pre,x.at,v).filter(l=>!keys||keys.includes(l.market)).sort((a,b)=>b.p-a.p)[0])
 if(!picks.every(Boolean))return []
 const pair=picks.map(l=>({...l,hit:f.marketWins(l.market,...x.ft)}))
 audit.push([x.day,name,x.pre.id,x.pre.league,picks[0].fixture,x.ft.join('-'),...pair.flatMap(l=>[l.label,l.price,l.p,Number(l.hit)])])
 return [pair]
 })
 if(name==="Tek"){const same=rows.filter(([x,y])=>y.rev15&&x.market===y.market);summary.ortak=[score(same.map(r=>r[0])),score(same.map(r=>r[1]))];summary.active=rows.filter(r=>r[1].rev15).length}
 summary[name]=[score(rows.map(r=>r[0])),score(rows.map(r=>r[1])),rows.filter(r=>!r[0].hit&&r[1].hit).length,rows.filter(r=>r[0].hit&&!r[1].hit).length]
}
for(const mode of ['tek','karma']){
 const totals=[false,true].map(v=>{
 const out=[]
 for(const day of new Set(test.map(x=>x.day))){
 const time=Date.parse(day+'T18:00:00+03:00'),matches=test.filter(x=>x.day===day&&x.at<=time).map(x=>x.pre)
 const slips=g.generate({date:day,matches},time,mode,mode==='tek'?1:4,undefined,v).slips
 for(const s of slips)out.push({...s,hit:s.legs.every(l=>f.marketWins(l.market,...test.find(x=>x.pre.id===l.id).ft))})
 }
 return score(out)
 })
 summary[mode]=totals
}
fs.writeFileSync('metrics15.json',JSON.stringify(summary,null,2));console.log(win,dev.length,test.length)
for(const [k,v] of Object.entries(summary))if(Array.isArray(v))console.log(k,v.slice(0,2).map(x=>[x.n,x.hits,x.pct.toFixed(2),x.brier.toFixed(4),x.net.toFixed(2)]),v.slice(2))
fs.writeFileSync('audit15.csv','\ufeff'+[['Gün','Grup','Kimlik','Lig','Maç','Skor','REV14 seçim','Oran','Tahmin','İsabet','REV15 seçim','Oran','Tahmin','İsabet'],...audit].map(r=>r.map(x=>'"'+(typeof x==='number'?String(+x.toFixed(6)).replace('.',','):String(x).replace(/"/g,'""'))+'"').join(';')).join('\r\n'))
