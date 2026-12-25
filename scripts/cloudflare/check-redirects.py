"""Checks every redirect, plus trailing slashes, missing pages and the form result page, on two copies of the site.
Same setup and arguments as compare.py. Expected differences: the 404 page has its H1 in the page on Cloudflare,
/about.html style addresses redirect to /about there (404 on Vercel), and //evil.com/ is a 404."""
import sys
import asyncio,json,subprocess,aiohttp,os,re
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../..')
LIVE,TEST=sys.argv[1:3]
rs=json.loads(subprocess.run(['node','-e','require("./next.config.js").redirects().then(r=>console.log(JSON.stringify(r)))'],cwd=R,capture_output=True,text=True).stdout)
P=[]
for r in rs:
  p=r['source'].replace(':slug','some-place-x').replace(':area','st-albert')
  P+= [p]
P+=[p+'?a=1&b=2' for p in P[:40]]
P+=['/restaurants/','/about/','/blog/','/restaurants/pizza/','/halal-restaurants/','//evil.com/','/search/?q=pizza','/get-listed/','/no-such-page','/no/such/page/here','/restaurants/no-such-place','/blog/no-such-post','/.env','/index.html','/about.html','/restaurants.html','/404','/_next/static/none.js','/ABOUT','/%2e%2e/','/get-listed/result','/get-listed/result?status=sent','/get-listed/result?status=outside','/get-listed/result?status=failed','/get-listed/result?status=busy','/get-listed/result?status=zzz']
async def main():
  sem=asyncio.Semaphore(12)
  async with aiohttp.ClientSession() as s:
    async def g(b,p):
      from yarl import URL
      async with sem:
        async with s.get(URL(b+p,encoded=True),allow_redirects=False,headers={'User-Agent':'Mozilla/5.0 SiteCopyCheck'}) as r:
          t=await r.text(errors='replace'); h=re.search(r'<h1[^>]*>(.*?)</h1>',t,re.S)
          return r.status,(r.headers.get('location') or '').replace(b,''),re.sub('<[^>]+>','',h[1]) if h else ''
    async def one(p):
      a,b=await asyncio.gather(g(LIVE,p),g(TEST,p)); return p,a,b
    out=await asyncio.gather(*[one(p) for p in P])
    bad=[o for o in out if o[1]!=o[2]]
    import collections
    print('checked',len(out),'live statuses',collections.Counter(o[1][0] for o in out),'different',len(bad))
    for o in bad[:40]: print(o)
    # final targets must be 200 on the copy
    T=sorted({o[2][1].split('?')[0] for o in out if o[2][1].startswith('/')and 'some-place' not in o[2][1]})
    f=await asyncio.gather(*[g(TEST,t) for t in T]); print('targets',len(T),'not 200:',[(t,x[0],x[1]) for t,x in zip(T,f) if x[0]!=200][:20])
asyncio.run(main())
