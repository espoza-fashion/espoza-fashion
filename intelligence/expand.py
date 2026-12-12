from train import clean,read
from pathlib import Path
import json
banned={clean(q) for f in ['train.txt','holdout.txt','blind.txt','unseen.txt','finalcheck.txt'] for _,q in read(f)}
banned.update(clean(c['q']) for c in json.load(open('challenge.json')))
prefix=[['طيب','ممكن اعرف','لو سمحتي','طب احكيلي','يا ريت تحكيلي'],['hey','just wondering','quick question','btw','could you tell me'],['היי','תגידי','אפשר לדעת','סליחה','רק שאלה']]
with open('expanded.txt','w') as out:
 for i,line in enumerate(Path('dialect.txt').read_text().splitlines()):
  key,*qs=line.split('|')
  result=[]
  for q in qs:
   for pre in ['']+prefix[i%3]:
    value=(pre+' '+q).strip()
    if clean(value) not in banned:
     result.append(value);banned.add(clean(value))
  print('|'.join([key]+result),file=out)
