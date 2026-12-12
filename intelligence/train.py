"""Build a portable cosine nearest-centroid classifier from reviewed text only."""
from pathlib import Path
import json, re, sys, unicodedata
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.neighbors import NearestCentroid
from sklearn.preprocessing import normalize

def clean(q):
    q = re.sub('[ً-ٟـ֑-ׇ]', '', unicodedata.normalize('NFKC', q).lower())
    return ' '.join(re.sub(r'[^a-z0-9א-תء-ي]+',' ',q.translate(str.maketrans('أإآىة','ااايه'))).split())

def read(path):
    for line in Path(path).read_text().splitlines():
        label,*texts=line.split('|')
        for q in texts:
            yield label, q

def fit():
    colloquial=list(read('colloquial.txt'))
    training=list(read('train.txt'))+list(read('expanded.txt'))+colloquial
    approved={}
    if len(sys.argv)>1:
        approved=json.loads(Path(sys.argv[1]).read_text())
        for label,q in approved['examples']:
            assert label in dict(training) and not re.search(r'@|\d{5}',q)
            training.append((label,q))
    assert not {clean(q) for _,q in training} & {clean(q) for path in ['holdout.txt','blind.txt','unseen.txt','finalcheck.txt','colloquial-holdout.txt','colloquial-fresh.txt'] for _,q in read(path)}
    # Do not ship the raw review/training queue to browsers.
    approved={k:v for k,v in approved.items() if k in ('enabled','facts','occasions')}
    challenge={clean(x['q']) for x in json.loads(Path('challenge.json').read_text())}
    assert not {clean(q) for _,q in training} & challenge
    # Weight the original seed set so repeated informal prefixes do not dominate.
    weighted=training+list(read('train.txt'))*15+colloquial*3
    guide={}
    samples=[]
    lines=iter(Path('guide.txt').read_text().splitlines())
    for header in lines:
        topic,route=header.split('|')
        guide[topic]={'route':route}
        for lang in ['ar','en','he']:
            text,*examples=next(lines).split('|')
            guide[topic][lang]=text
            samples.extend((topic+'_'+lang,q) for q in examples)
    samples.extend(read('colloquial-guide.txt'))
    assert not {clean(q) for _,q in samples} & challenge
    assert not {clean(q) for _,q in samples} & {clean(q) for path in ['holdout.txt','blind.txt','unseen.txt','finalcheck.txt','colloquial-holdout.txt','colloquial-fresh.txt'] for _,q in read(path)}
    html=Path('../index.html').read_text()
    policies={}
    for lang,block,pay in zip(['ar','en','he'],re.findall(r'policyItems:(\[.*?\n\])',html,re.S),re.findall(r'paymentPolicyText:\s*"([^"]+)"',html)):
        policies[lang]={n:b for n,_,b in json.loads(block)}
        policies[lang]['08']=pay
    assert len(policies)==3
    references=[(label,q) for path in ['train.txt','dialect.txt'] for label,q in read(path)
                if (label,q) in training]
    data=dict(references=references,**classifier(weighted),guide=dict(**classifier(samples),topics=guide,count=len(samples)),policies=policies,count=len(training),approved=approved)
    Path('model.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')))
def classifier(weighted):
    labels,questions=zip(*weighted)
    vector=TfidfVectorizer(analyzer='char_wb',ngram_range=(2,4),lowercase=False)
    X=vector.fit_transform(map(clean,questions))
    clf=NearestCentroid().fit(X.toarray(),labels)
    weights=normalize(clf.centroids_)
    vocab={}
    for j,term in enumerate(vector.get_feature_names_out()):
        vocab[term]=[round(vector.idf_[j],5),*[v for i in np.flatnonzero(weights[:,j]) for v in (int(i),round(weights[i,j],6))]]
    return dict(labels=clf.classes_.tolist(),vocab=vocab)

if __name__=='__main__':
    fit()
