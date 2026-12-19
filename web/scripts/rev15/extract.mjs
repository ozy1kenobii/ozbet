import fs from 'node:fs'
const dir=process.env.OZBET_DATA_DIR||'../data'
const rows=[],seen=new Set()
for(const f of fs.readdirSync(dir).filter(x=>/^2026-\d\d-\d\d.json$/.test(x)&&x<'2026-12-19.json').sort()){
 const day=JSON.parse(fs.readFileSync(dir+'/'+f))
 const ids=new Map()
 for(const m of day.matches)for(const k of [m.id,m.code])ids.set(k,(ids.get(k)||0)+1)
 for(const m of day.matches){
 const t=m.provenance,ko=Date.parse(m.kickoff),at=Math.max(...['model','fixture','odds'].map(k=>Date.parse(t?.[k]?.t)))
 if(m.mbs!==1||!m.code||!m.model||m.status!=='finished'||!m.result?.ft||m.result.ft.length!==2||!m.result.ft.every(x=>Number.isInteger(x)&&x>=0)||!(at<ko)||ids.get(m.id)>1||ids.get(m.code)>1||seen.has(m.code)||seen.has(m.id)||m.kickoff.slice(0,10)!==day.date)continue
 seen.add(m.id);seen.add(m.code)
 const stats=Date.parse(t.stats?.t)<=at?m.stats:null
 const pre={id:m.id,code:m.code,home:m.home,away:m.away,league:m.league,mbs:m.mbs,flags:m.flags,identity_conflict:m.identity_conflict,score_conflict:m.score_conflict,provenance:t,kickoff:m.kickoff,model:{data_quality:m.model.data_quality,source:m.model.source,lambda_home:m.model.lambda_home,lambda_away:m.model.lambda_away,probs:m.model.probs},odds:m.odds,stats,odds_history:m.odds_history?.filter(x=>Date.parse(x.t)<=at),status:'scheduled',result:null}
 rows.push({day:day.date,at,pre,ft:m.result.ft})
 }}
fs.writeFileSync('rows.json',JSON.stringify(rows));console.log(rows.length)
