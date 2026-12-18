"""Read public programme directories on the universities' own domains."""
import concurrent.futures, hashlib, time, sys
from html.parser import HTMLParser
from urllib.error import HTTPError
from urllib.parse import urldefrag
from portal import (DATA, snapshot, website, re, urlsplit, urljoin, json, build_opener,
                    UniversityRedirect, RobotFileParser, Request, datetime, timezone)

CACHE=DATA/'campus-cache'
AGENT='LocalScholarshipFinder'
SITES=[website(x).replace('http://','https://') for x in snapshot()['institutions']]
NAMES=[x['name'] for x in snapshot()['institutions']]


class Page(HTMLParser):
    def __init__(self,url):
        super().__init__()
        self.url=url
        self.a=None
        self.hidden=False
        self.links=[]
        self.words=[]
        self.head=''
        self.headings=[]

    def handle_starttag(self,tag,attrs):
        if tag in ('script','style'): self.hidden=True
        if self.hidden:return
        if tag=='a':
            self.a=dict(attrs).get('href')
            self.label=[]
        if tag in ('h1','h2','h3','title'): self.head=tag
        if tag in ('br','li','div','tr','p','h1','h2','h3','section','article','td'):self.words.append('\n')

    def handle_endtag(self,tag):
        if tag in ('script','style'): self.hidden=False
        if tag==self.head:self.head=''
        if tag=='a' and self.a:
            name=' '.join(' '.join(self.label).split())
            dest=urldefrag(urljoin(self.url,self.a.strip()))[0]
            if name and dest.startswith(('http://','https://')) and (name,dest) not in self.links:
                self.links.append((name,dest))
            self.a=None

    def handle_data(self,data):
        if self.hidden:return
        self.words.append(data)
        if self.a:self.label.append(data)
        if self.head and data.strip():self.headings.append([self.head,data.strip()])


def path(url):
    return CACHE/(hashlib.sha256(url.encode()).hexdigest()+'.json')


def cached(url):
    return json.loads(path(url).read_text(encoding='utf8'))


def get(url,ttl=10800):
    CACHE.mkdir(exist_ok=True)
    if path(url).exists() and time.time()-path(url).stat().st_mtime<ttl:return cached(url)
    opener=build_opener(UniversityRedirect)
    def read(address):
        with opener.open(Request(address,headers={'User-Agent':AGENT+'/1.0'}),timeout=14) as r:
            return r.url,r.read(5000000).decode(r.headers.get_content_charset() or 'utf8','replace')
    rules=RobotFileParser()
    try: rules.parse(read(urljoin(url,'/robots.txt'))[1].splitlines())
    except HTTPError as exc:
        if exc.code!=404:raise
        rules.parse([])
    if not rules.can_fetch(AGENT,url):raise PermissionError('robots')
    final,body=read(url)
    p=Page(final)
    p.feed(body)
    doc=dict(url=final,checked=datetime.now(timezone.utc).isoformat(),links=p.links,headings=p.headings,
             text='\n'.join(' '.join(line.split()) for line in ''.join(p.words).splitlines() if line.strip()))
    if not doc['text']: raise ValueError('empty')
    tmp=path(url).with_suffix('.tmp')
    tmp.write_text(json.dumps(doc,ensure_ascii=False),encoding='utf8')
    tmp.replace(path(url))
    return doc


def gather(urls):
    def job(url):
        try: return len(get(url)['links'])
        except Exception as e: return str(e)[:95]
    with concurrent.futures.ThreadPoolExecutor(5) as pool:
        for i,result in enumerate(pool.map(job,urls)):print(i,result,flush=True)


if __name__=='__main__':gather(SITES)
