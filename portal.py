"""Public Stipendium Hungaricum Apply records and university home pages."""
import json, re, html
from pathlib import Path
from urllib.parse import urlsplit, urljoin
from urllib.request import build_opener, HTTPRedirectHandler, Request
from urllib.robotparser import RobotFileParser
from datetime import datetime, timezone
from universities import scheduled

DATA = Path(__file__).parent / "data"
SOURCE = "https://apply.stipendiumhungaricum.hu/"
HEADINGS = {"Study location","Academic field","Type","Area of study","Nominal duration",
            "Study language","Awards","Course code","Accreditation","Entry qualification",
            "Language requirements","Other requirements","More information","Overview",
            "Programme structure","Career opportunities","Studies commence","Territory requirements"}


def snapshot(folder=DATA):
    data=json.loads((folder/"portal.json").read_text(encoding="utf-8"))
    for kind,prefix in [("courses","courses/course/"),("institutions","institutions/institution/")]:
        if not data[kind] or len({r["url"] for r in data[kind]})!=len(data[kind]):
            raise ValueError("Missing or repeated Apply records")
        if any(not r["url"].startswith(SOURCE+prefix) for r in data[kind]):
            raise ValueError("Incorrect source")
    return data


def programmes(data):
    result=[]
    for item in data["courses"]:
        groups={"Programme overview":[]}
        current="Programme overview"
        for line in item["text"].splitlines()[1:]:
            if line in HEADINGS:
                current=line
                groups.setdefault(line,[])
            else:
                groups[current].append(line)
        def value(key,default=""):
            return (groups.get(key) or [default])[0]
        level=item["type"].split(",")[0]
        if level.startswith("Bachelor"): level="Bachelor"
        if level.startswith("Master"): level="Master"
        if level=="Doctoral (PhD)": level="PhD"
        status=next((x for x in ("Application period has ended","Not available for applying at the moment")
                     if x in item["text"]),"Check application status")
        sections=[dict(title=k,text="\n".join(v),pairs=[],links=[]) for k,v in groups.items() if v]
        result.append(dict(program_name=item["name"],institution=item["university"],
                           city=value("Study location",item["city"]).removeprefix("Hungary, "),
                           study_language=value("Study language",item["language"]),
                           field=value("Area of study"),level=level,duration=value("Nominal duration"),
                           sections=sections,checked_on=data["checked_on"],program_url=item["url"],
                           badges=["Summer School programme"] if level=="Short Course" else [],
                           mode=item["type"].split(",")[1].strip(),status=status))
    return result


def website(entry):
    if entry["name"]=="Ludovika University of Public Service":
        return "https://en.uni-nke.hu/"
    host=entry["text"].splitlines()[3].split("/")[0].removeprefix("www.")
    for url in entry["web"]:
        parsed=urlsplit(url)
        if parsed.scheme in ("https","http") and parsed.hostname and parsed.hostname.removeprefix("www.")==host:
            return url


def directory(folder):
    data=snapshot(folder)
    courses=programmes(data)
    file=folder/"campus-links.json"
    extra=json.loads(file.read_text(encoding="utf-8")) if file.exists() else {}
    entries=[]
    for item in data["institutions"]:
        name=item["name"]
        rows=[r for r in courses if r["institution"]==name]
        entry=dict(name=name,url=item["url"],profile=website(item),text=item["text"],
                   city=[item["city"]],programmes=[r["program_url"] for r in rows],
                   campus=extra.get(item["url"],{}))
        if rows:
            entry["catalogue_name"]=name
        for k in ("study_language","field","level"):
            entry[k]=sorted({r[k] for r in rows if r[k]})
        entries.append(entry)
    return dict(institutions=entries,checked_at=data["checked_on"],source=SOURCE+"institutions")


class UniversityRedirect(HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,headers,newurl):
        source=urlsplit(req.full_url).hostname.removeprefix("www.")
        target=urlsplit(newurl)
        if target.scheme!="https" or not target.hostname or target.hostname.removeprefix("www.")!=source:
            return None
        return super().redirect_request(req,fp,code,msg,headers,newurl)


def refresh_links():
    opener=build_opener(UniversityRedirect)
    def read(url):
        req=Request(url,headers={"User-Agent":"LocalScholarshipFinder/1.0"})
        with opener.open(req,timeout=10) as response:
            return response.read(2000000).decode("utf-8","replace")
    path=DATA/"campus-links.json"
    records=json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    successes=0
    for entry in snapshot()["institutions"]:
        url=website(entry)
        if not url:
            continue
        url=url.replace("http://","https://",1)
        try:
            robots=RobotFileParser()
            try:
                robots.parse(read(urljoin(url,"/robots.txt")).splitlines())
            except Exception as error:
                if getattr(error,"code",None)!=404: raise
                robots.parse([])
            if not robots.can_fetch("LocalScholarshipFinder",url): continue
            page=read(url)
            found={}
            for href,label in re.findall(r'''(?is)<a\b[^>]*?\shref=["']([^"']+)["'][^>]*>(.*?)</a>''',page):
                label=" ".join(html.unescape(re.sub(r"<[^>]*>"," ",label)).split())
                dest=urljoin(url,html.unescape(href))
                if urlsplit(dest).scheme!="https" or not urlsplit(dest).hostname: continue
                if urlsplit(dest).hostname.removeprefix("www.")!=urlsplit(url).hostname.removeprefix("www."): continue
                if len(label)<=65 and re.search(r"admission|accommodation|housing|dormitor|scholarship|tuition|international student|how to apply|contact",label,re.I):
                    found[label]=dest
            if found:
                records[entry["url"]]=dict(checked_at=datetime.now(timezone.utc).isoformat(),links=found)
                tmp=path.with_suffix(".tmp")
                tmp.write_text(json.dumps(records,ensure_ascii=False),encoding="utf-8")
                tmp.replace(path)
                successes+=1
        except (OSError,ValueError) as error:
            print(entry["name"],type(error).__name__,getattr(error,"code",""),flush=True)
    print("University sites with relevant links:",successes,flush=True)


if __name__=="__main__":
    scheduled(refresh_links)
