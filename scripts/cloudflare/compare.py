"""Compares every sitemap page of two copies of the site: status, title, metas, canonical, H1, headings, schema, links,
photos, alt texts and visible text. Reads only. Setup: python3 -m venv /tmp/v && /tmp/v/bin/pip install aiohttp lxml
  /tmp/v/bin/python scripts/cloudflare/compare.py https://wheretoyeg.ca https://wheretoyeg-test.onepointsolutions-alberta.workers.dev
Sponsor ads and daily picks change at midnight, Edmonton time, so build and compare on the same day. Wait 3 minutes
after a deploy: some Cloudflare servers still hand out the version before it. Details land in compare-diff.json."""
import asyncio,re,json,sys,os,html,hashlib,urllib.parse as U
import aiohttp
from lxml import html as L
LIVE,TEST=sys.argv[1:3]; SITE='https://wheretoyeg.ca'
sem={LIVE:asyncio.Semaphore(12),TEST:asyncio.Semaphore(20)}
UA={'User-Agent':'Mozilla/5.0 (Macintosh) SiteCopyCheck/1.0'}
async def get(s,base,path,**k):
  for i in range(4):
    try:
      async with sem[base]:
        async with s.get(U.urljoin(base,'/')[:-1]+path if path!='/' else base+'/',allow_redirects=False,headers=UA,**k) as r:
          b=await r.read()
          if r.status in(429,500,502,503,504) and i<3: await asyncio.sleep(2+3*i); continue
          return r.status,dict((a.lower(),c) for a,c in r.headers.items()),b.decode('utf8','replace')
    except Exception as e:
      if i==3: print('ERR',base[8:20],path,repr(e)[:150],flush=True); return 0,{},str(e)
      await asyncio.sleep(2+2*i)
sp=lambda t:re.sub(r'\s+',' ',t).strip()
def img(u):
  m=re.match(r'.*/_next/image\?url=([^&]+)',u); return U.unquote(m[1]) if m else u
def ex(t):
  d=L.fromstring(t); o={}
  o['title']=[sp(x.text_content()) for x in d.xpath('//title[not(ancestor::svg)]')]
  o['meta']=sorted((m.get('name') or m.get('property') or m.get('http-equiv') or 'charset',m.get('content') or m.get('charset') or '') for m in d.xpath('//meta') if m.get('name')!='next-size-adjust')
  o['canonical']=[x.get('href') for x in d.xpath('//link[@rel="canonical"]')]
  o['alternate']=sorted((x.get('hreflang') or x.get('type') or '')+x.get('href') for x in d.xpath('//link[@rel="alternate" or @rel="icon" or @rel="manifest" or @rel="apple-touch-icon"]'))
  o['h1']=[sp(x.text_content()) for x in d.xpath('//h1')]
  o['heads']=[x.tag+sp(x.text_content()) for x in d.xpath('//h2|//h3')]
  s=[]
  for x in d.xpath('//script[@type="application/ld+json"]'):
    s.append(json.dumps(json.loads(x.text_content()),sort_keys=True))
  o['schema']=sorted(s)
  o['links']=[(x.get('href'),x.get('rel') or '',x.get('target') or '') for x in d.xpath('//a[@href]')]
  o['alts']=[x.get('alt') for x in d.xpath('//img')]
  o['imgs']=[img(x.get('src') or '') for x in d.xpath('//img')]
  o['lang']=d.get('lang')
  for x in d.xpath('//script|//style|//template|//noscript'): x.drop_tree()
  o['text']=sp(' '.join(d.xpath('//body//text()')))
  return o
async def main():
  t=aiohttp.ClientTimeout(total=90)
  async with aiohttp.ClientSession(timeout=t,connector=aiohttp.TCPConnector(limit=40)) as s:
    sm={}
    for b in(LIVE,TEST): sm[b]=(await get(s,b,'/sitemap.xml'))
    locs={b:re.findall(r'<loc>([^<]+)',sm[b][2]) for b in sm}
    print('sitemap',{b:(sm[b][0],len(locs[b])) for b in sm},'same urls',locs[LIVE]==locs[TEST],'same body',sm[LIVE][2]==sm[TEST][2])
    if sm[LIVE][2]!=sm[TEST][2]:
      a,b=set(locs[LIVE]),set(locs[TEST]); print(' only live',list(a-b)[:10],'only test',list(b-a)[:10])
    paths=[html.unescape(u).replace(SITE,'') or '/' for u in locs[LIVE]]
    res={};n=0
    async def one(p):
      nonlocal n
      a,b=await asyncio.gather(get(s,LIVE,p),get(s,TEST,p)); d={}
      if a[0]!=200 or b[0]!=200: d['status']=(a[0],b[0])
      else:
        try:
          x,y=ex(a[2]),ex(b[2])
          for k in x:
            if x[k]!=y[k]: d[k]=(x[k],y[k])
        except Exception as e: d['parse']=(repr(e),'')
      if d: res[p]=d
      n+=1
      if n%1000==0: print(n,'done',len(res),'with differences',flush=True)
    q=list(reversed(sorted(set(paths))))
    async def w():
      while q: await one(q.pop())
    await asyncio.gather(*[w() for _ in range(14)])
    json.dump(res,open('compare-diff.json','w'))
    import collections
    print('PAGES',len(paths),'different',len(res),collections.Counter(k for d in res.values() for k in d))
asyncio.run(main())
