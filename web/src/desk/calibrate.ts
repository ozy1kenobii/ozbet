import type {Match,MarketKey,TeamStats} from '../lib/types'
import fit from './fit.json'
const bound=(x:number)=>Number.isFinite(x)?Math.min(1,Math.max(-1,x)):0
function form(t:TeamStats,venue=false){
 const letters=(venue?t.venue_form:t.form)||[]
 return letters.reduce((a,l,i)=>a+(l==='W'?1:l==='L'?-1:0)*Math.pow(.84,i),0)/5
}
export function design(m:Match,ks:MarketKey[],at:number){
 const price=ks.map(k=>m.odds?.[k]||0),sum=price.reduce((s,v)=>s+1/v,0)
 const md=ks.map(k=>m.model?.probs?.[k]??NaN),fair=price.map(v=>1/v/sum)
 if(price.some(v=>v<=1||!Number.isFinite(v))||md.some(v=>!(v>0&&v<1))||Math.abs(md.reduce((a,b)=>a+b,0)-1)>.015||sum<.99||sum>1.5)return null
 const hist=(m.odds_history||[]).filter(h=>Date.parse(h.t)<=at&&ks.every(k=>Number(h[k])>1)).sort((a,b)=>Date.parse(a.t)-Date.parse(b.t))
 const s=Date.parse(m.provenance?.stats?.t||'')<=at?m.stats:null,h=s?.home,a=s?.away
 const power= (t:TeamStats)=> (t.gf_avg??1.3)-(t.ga_avg??1.3)
 const total=(t:TeamStats)=>(t.gf_avg??1.3)+(t.ga_avg??1.3)
 const venue=(t:TeamStats)=>(t.venue_gf_avg??1.3)-(t.venue_ga_avg??1.3)
 const rest=(t:TeamStats)=>Math.max(0,Math.min(14,(Date.parse(m.kickoff)-Date.parse((t as TeamStats&{last_match_date?:string}).last_match_date||''))/86400000))
 const xs=ks.map((k,i)=>{
 const f=fair[i],d=md[i]-f,three=ks.length===3,draw=k==='X',side=k==='1'?1:k==='2'?-1:0
 const dir=three?0:(i?1:-1),kg=k.startsWith('BTTS'),over=kg?0:dir,yes=kg?-dir:0
 const opening=hist[0],move=opening?Math.log(opening[k]!/price[i]):0
 const old=hist[hist.length-2]
 const gap=(m.model!.lambda_home-m.model!.lambda_away)
 const exp=m.model!.lambda_home+m.model!.lambda_away
 const list=[(f-1/ks.length)*2,d*5,d*5*(three?1:0),d*5*(kg?1:0),d*5*(m.model?.data_quality==='medium'?1:0),
 (sum-1.2)*(f-.5)*10,side,Number(draw),over,yes,over*Number(k.endsWith('1.5')),over*Number(k.endsWith('3.5')),
 move*4,old?Math.log(old[k]!/price[i])*5:0,side*gap/2,draw?Math.abs(gap)/2:0,over*(exp-2.6),yes*(exp-2.6),yes*Math.abs(gap)/2]
 if(h&&a)list.push(side*(form(h)-form(a)),side*(form(h,true)-form(a,true)),side*(power(h)-power(a))/3,
 side*(venue(h)-venue(a))/3,side*(rest(h)-rest(a))/7,over*(total(h)+total(a)-5.2)/3,
 over*((h.o25_pct??.5)+(a.o25_pct??.5)-1),yes*((h.btts_pct??.5)+(a.btts_pct??.5)-1),
 yes*((h.clean_sheets_venue??0)+(a.clean_sheets_venue??0))/10,side*((h.xg_avg??1.3)-(a.xg_avg??1.3)),
 side*((a.xga_avg??1.3)-(h.xga_avg??1.3)),draw?Math.abs(form(h)-form(a)):0)
 while(list.length<31)list.push(0)
 return list.map(bound)
 })
 return {xs,md,fair}
}
type Fit={weights:number[];alpha:number;scale:number}
export function predict(des:NonNullable<ReturnType<typeof design>>,cfg:Fit=fit){
 const z=des.xs.map((x,i)=>{
 const base=des.fair[i]*cfg.alpha+des.md[i]*(1-cfg.alpha)
 const shift=bound(x.reduce((s,v,j)=>s+v*(cfg.weights[j]||0),0))
 return base*Math.exp(shift*cfg.scale)
 })
 const sum=z.reduce((s,v)=>s+v,0)
 return z.map(v=>v/sum)
}
