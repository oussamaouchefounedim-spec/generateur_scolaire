import re, json, time, html, http.client
from pathlib import Path
from datetime import date

HOST = "studyfinder.tpf.hu"
BASE = "https://" + HOST
FILE = Path("data/study.json")
conn = http.client.HTTPSConnection(HOST, timeout=25)


def get(path):
    for attempt in range(3):
        time.sleep(.35)
        try:
            conn.request("GET", path, headers={"User-Agent":"LocalScholarshipFinder/1.0"})
            response = conn.getresponse()
            body = response.read()
            if response.status == 200:
                return re.sub(r"(?is)<(script|svg|style)\b.*?</\1>", "", body.decode())
            print(response.status, path, flush=True)
            if response.status in (403,429):
                raise ValueError("Access limited")
            if response.status < 500:
                return ""
        except (OSError,http.client.HTTPException):
            conn.close()
        time.sleep(3*(attempt+1))
    raise ValueError("Source unavailable")


def clean(s):
    return " ".join(html.unescape(re.sub("<[^>]+>", " ", s)).split()).replace(" (opens in a new tab)","")


def parse(page):
    for card in re.findall(r"(?s)<article\b.*?</article>",page):
        url,title = re.search(r'(?s)<a href="(https://studyfinder.tpf.hu/programmes/\d+/[\w%-]+)"[^>]*>(.*?)</a>',card).groups()
        values = {clean(k):clean(v) for k,v in re.findall(r"(?s)<dt[^>]*>(.*?)</dt>\s*<dd[^>]*>(.*?)</dd>",card)}
        yield dict(program_url=url,program_name=clean(title),institution=clean(re.search(r"(?s)<p\b.*?</p>",card)[0]),
                   level=values.get("Level",""),city=values.get("Location",""),study_language=values.get("Language",""),
                   duration=values.get("Duration",""),badges=[clean(t) for t in re.findall(r'(?s)<li class="badge.*?</li>',card)],
                   checked_on=date.today().isoformat())


def detail(page):
    parts = re.split(r"(?s)<h[23]\b[^>]*>(.*?)</h[23]>",page)
    sections = []
    for title,body in zip(parts[1::2],parts[2::2]):
        if clean(title)=="On this page":
            continue
        body = body.split("</main>")[0]
        pairs = [[clean(k),clean(v)] for k,v in re.findall(r"(?s)<dt[^>]*>(.*?)</dt>\s*<dd[^>]*>(.*?)</dd>",body)]
        links = [[clean(label),html.unescape(url)] for url,label in re.findall(r'(?s)<a\b[^>]*href="((?:https?://|mailto:)[^"]+)"[^>]*>(.*?)</a>',body)]
        sections.append(dict(title=clean(title),pairs=pairs,links=links,text=clean(re.sub(r"(?s)<dl\b.*?</dl>","",body))))
    if not any(k=="Institution" for s in sections for k,v in s["pairs"]):
        return {}
    return dict(sections=sections,field=next((v for s in sections for k,v in s["pairs"] if k=="Study field"),""),
                detail_date=date.today().isoformat())


def save(rows):
    tmp = FILE.with_suffix(".tmp")
    tmp.write_text(json.dumps(rows,ensure_ascii=False),encoding="utf-8")
    tmp.replace(FILE)


def refresh():
    old = {r["program_url"]:r for r in json.loads(FILE.read_text(encoding="utf-8"))} if FILE.exists() else {}
    first = get("/")
    count = int(re.search(r"([0-9,]+) programmes",clean(first))[1].replace(",",""))
    pages = max(map(int,re.findall(r'\?page=(\d+)',first)))
    rows = {}
    for n in range(1,pages+1):
        for r in parse(first if n==1 else get("/?page="+str(n))):
            url = r["program_url"]
            rows[url] = {**old.get(url,{}),**r}
    print("Index",len(rows),count,flush=True)
    if len(rows)!=count or count < len(old)*.7:
        raise ValueError("Index incomplete")
    records = list(rows.values())
    save(records)
    for i,r in enumerate(sorted(records,key=lambda x:x.get("detail_date",""))):
        if r.get("detail_date")==date.today().isoformat():
            continue
        r.update(detail(get(r["program_url"][len(BASE):])))
        if i%50==0:
            print(i+1,r.get("field"),flush=True)
            save(records)
    save(records)
    print("Details",sum("sections" in r for r in records),flush=True)


if __name__=="__main__":
    while True:
        try:
            refresh()
        except Exception:
            import traceback
            traceback.print_exc()
        time.sleep(86400)
