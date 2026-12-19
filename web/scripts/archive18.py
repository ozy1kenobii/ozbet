"""python scripts/archive18.py RAW_DIR OUTPUT_DIR (from web/)"""
from pathlib import Path
import csv,json,sys,datetime,collections,math,re,unicodedata,hashlib
raw,out=map(Path,sys.argv[1:3])
leagues=dict(zip('en.1 de.1 es.1 it.1 fr.1 tr.1 en.2 de.2 it.2 fr.2 es.2 nl.1 pt.1 be.1 tr.2'.split(),'ENG1 GER1 ESP1 ITA1 FRA1 TR1 ENG2 GER2 ITA2 FRA2 ESP2 NED1 POR1 BEL1 TR2'.split()))
def valid(ft):return isinstance(ft,list) and len(ft)==2 and all(type(v)==int and 0<=v<30 for v in ft)
def norm(s):
 s=unicodedata.normalize('NFKD',s.lower().replace('ı','i').replace('ß','ss')).encode('ascii','ignore').decode()
 return re.sub('[^a-z0-9]','',re.sub(r'\b(fc|afc|sc|cf|as|ac|sk|jk|fk|ssc|ss|vfb|vfl|sv|calcio|club|tsg)\b','',s))
seen={};sources=[];files={}
for path in sorted(raw.glob('*.json')):
 season,code=path.stem.split('_')
 lg=leagues[code]
 url='https://raw.githubusercontent.com/openfootball/football.json/master/'+season+'/'+code+'.json'
 data=json.loads(path.read_text('utf-8-sig'))['matches']
 n=0
 for m in data:
  if m.get("score")==[0,0]:m["score"]={"ft":[0,0]}
  if not isinstance(m.get("score"),dict) or "et" in m["score"] or "p" in m["score"]:continue
  ft=(m.get('score') or {}).get('ft');ht=(m.get('score') or {}).get('ht')
  if not valid(ft) or m['date']>='2026-11-01':continue
  date=m['date'];datetime.date.fromisoformat(date)
  h,a=m['team1'],m['team2']
  if not norm(h) or not norm(a) or norm(h)==norm(a):continue
  if not valid(ht) or any(i>j for i,j in zip(ht,ft)):ht=['','']
  key=(date,lg,norm(h),norm(a))
  if key in seen:
   assert list(seen[key][4:6])==ft
   continue
  seen[key]=(date,lg,h,a,*ft,*ht,season,url);n+=1
 sources.append([url,len(data),n,hashlib.sha256(path.read_bytes()).hexdigest()])
rows=sorted(seen.values())
def write(name,head,lines):
 with open(out/('OZBET_REV18_'+name+'.csv'),'w',encoding='utf-8-sig',newline='') as f:
  w=csv.writer(f,delimiter=';');w.writerow(head.split('|'));w.writerows(lines)
write('Arsiv','Tarih|Lig|Ev|Konuk|Ev gol|Konuk gol|İY ev|İY konuk|Sezon|Kaynak',rows)
write('Kaynaklar','OpenFootball URL|Kaynak satır|Alınan|SHA256',sources)
print(len(rows),len(sources),collections.Counter(x[1] for x in rows))
if __name__=='__main__' and '--names' in sys.argv:
 for lg in leagues.values():
  teams={x[i] for x in rows if x[1]==lg and x[0]>'2025-06' for i in [2,3]}
  oz={x['pre'][i]['name'] for x in json.load(open('inputs17.json')) if x['pre']['league']==lg and x['day']>='2026-12-08' for i in ['home','away']}
  print(lg,sorted(x for x in oz if norm(x) not in map(norm,teams)),sorted(x for x in teams if norm(x) not in map(norm,oz)))
 sys.exit()
import random
by=collections.defaultdict(list);lgrows=collections.defaultdict(list)
def avg(a):return sum(a)/len(a)
def info(lg,key):
 a=by[lg,key][-20:]
 if len(a)<6:return None
 w=[.94**i for i in reversed(range(len(a)))]
 def mean(j):return sum(x[j]*v for x,v in zip(a,w))/sum(w)
 venues=[]
 for home in (True,False):
  b=[x for x in a if x[2]==home]
  venues.append([(sum(x[i] for x in b)+6*mean(i))/(len(b)+6) for i in range(2)])
 ht=[x[4] for x in a if x[4] is not None]
 return dict(n=len(a),date=a[-1][3],home=venues[0],away=venues[1],first=avg(ht) if len(ht)>=5 else None,hn=len(ht),cs=avg([int(x[1]==0) for x in a]),pts=sum(3 if x[0]>x[1] else int(x[0]==x[1]) for x in a[-5:]))
def probs(h,a):
 u=(h['home'][0]+a['away'][1])/2;v=(h['home'][1]+a['away'][0])/2
 mass=[0,0,0]
 for i in range(16):
  for j in range(16):mass[0 if i>j else 1 if i==j else 2]+=math.exp(-u-v)*u**i*v**j/math.factorial(i)/math.factorial(j)
 return [x/sum(mass) for x in mass]
test=[]
import itertools
for date,group in itertools.groupby(rows,key=lambda x:x[0]):
 part=list(group)
 for _,lg,h,a,x,y,u,v,*_ in part:
  H,A=info(lg,norm(h)),info(lg,norm(a))
  if date<'2024-07-01' or not H or not A:continue
  p=probs(H,A);z=0 if x>y else 1 if x==y else 2
  hist=lgrows[lg][-380:]
  if len(hist)<50:continue
  baseline=[hist.count(i)/len(hist) for i in range(3)]
  def score(p):return [int(p.index(max(p))==z),sum((p[i]-int(i==z))**2 for i in range(3))]
  test.append([date,lg,h,a,x,y,*p,*score(p),*score(baseline)])
 for _,lg,h,a,x,y,u,v,*_ in part:
  lgrows[lg].append(0 if x>y else 1 if x==y else 2)
  for key,g,k,b in [(norm(h),x,y,True),(norm(a),y,x,False)]:by[lg,key].append((g,k,b,date,int(u+v>0) if u!='' else None))
write('Skor_Testi','Gün|Lig|Ev|Konuk|Ev gol|Konuk gol|P1|PX|P2|İsabet|Brier|Lig isabet|Lig Brier',test)
summary=dict(count=len(rows),first=rows[0][0],last=rows[-1][0],leagues=len(lgrows),files=len(sources),ht=sum(x[6]!='' for x in rows),n=len(test),values=[avg([x[i] for x in test]) for i in [-4,-3,-2,-1]],teams={l+'-'+k:info(l,k) for l,k in by if info(l,k)})
print({k:v for k,v in summary.items() if k!='teams'})
json.dump(summary,open('src/desk/open18.json','w'),separators=(',',':'))
