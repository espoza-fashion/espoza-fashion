"""Frozen challenge cases. Never import these prompts into training."""
import json
from pathlib import Path
rows=[]
def add(level,key,lang,q,**checks):
    rows.append(dict(level=level,expected=key,lang=lang,q=q,**checks))
langs=['ar','en','he']
for level,file in enumerate(['basic.txt','slang.txt'],1):
    for line in Path(file).read_text().splitlines():
        k,*qs=line.split('|')
        for i,q in enumerate(qs):
            add(level,k,langs[i%3],q)
import sys
d=json.load(open(sys.argv[1]))
for i in range(100):
    l=langs[(i+1)%3];p=d['products'][i%len(d['products'])]
    n=p['name' if l=='ar' else 'name_'+l]
    text={'ar':f'قديش حق {n} هالأيام؟','en':f"What's {n} going for these days?",'he':f'כמה יוצא לי על {n} היום?'}[l]
    add(3,'catalog',l,text,product=p['id'])
for i in range(100):
    j=(i+2)%3;l=langs[j];size=40+2*(i%9);cap=170+30*((i//9)%6);cat='sets' if i>=54 else 'dresses'
    kind=(['طقم','set','חליפה'] if cat=='sets' else ['فستان','dress','שמלה'])[j]
    color=['أسود','black','שחור'][j] if i%2 else ''
    q=[f'بدور ع {kind} {color} مقاس {size} ما يتعدى {cap} شيكل',f'Got a {color} {kind} in size {size} for {cap} max?',f'יש מצב ל{kind} {color} במידה {size} עד {cap} שקל?'][j]
    add(4,'catalog',l,q,category=cat,size=str(size),cap=cap,black=bool(color))
for i in range(60):
    j=i%3;l=langs[j];cap=200+10*(i//3);area=(i//3)%3
    city=[['الضفة','the West Bank','הגדה'],['القدس','Jerusalem','ירושלים'],['الداخل','Inside','פנים הארץ']][area][j]
    context=['بدي فستان','Find me a dress','מחפשת שמלה'][j]
    q=[f'معي {cap} شامل التوصيل ل{city} شو بجيب؟',f'Only got {cap} including shipping to {city}, what fits?',f'יש לי {cap} כולל משלוח ל{city} מה מתאים?'][j]
    add(5,'catalog',l,q,context=context,total=cap,area=area)
for line in Path('hard.txt').read_text().splitlines():
    key,*qs=line.split('|')
    for i,q in enumerate(qs):add(5,key,langs[i%3],q)
assert len(rows)==500 and len(set(x['q'] for x in rows))==500
Path('challenge.json').write_text(json.dumps(rows,ensure_ascii=False,indent=1))
