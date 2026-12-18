import html
import json
import re
import time
import traceback
import unicodedata
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

DIRECTORY = "https://stipendiumhungaricum.hu/studyfinder/"
FILE = Path("data/universities.json")
INTERVAL = 3 * 3600


def scheduled(*jobs):
    while True:
        start = time.monotonic()
        for job in jobs:
            print(datetime.now(timezone.utc).isoformat(), job.__name__, flush=True)
            try:
                job()
            except Exception:
                traceback.print_exc()
        delay = max(60, INTERVAL - (time.monotonic() - start))
        print("Next cycle in", round(delay), "seconds", flush=True)
        time.sleep(delay)


def clean(value):
    return " ".join(html.unescape(re.sub("<[^>]*>", " ", value)).split())


def parse_directory(source):
    found = {}
    for section in re.findall(r"(?is)<tbody\b[^>]*>(.*?)</tbody>", source):
        title = re.search(r"<span>([^<]+)</span>", section)
        if not title:
            continue
        name = clean(title[1])
        people = found.setdefault(name, [])
        for row in re.findall(r"(?is)<tr\b[^>]*>(.*?)</tr>",section):
            cells = re.findall(r"(?is)<td\b[^>]*>(.*?)</td>",row)
            if len(cells) != 3:
                continue
            emails = re.findall(r'(?i)href="mailto:([^"?]+)',cells[1])
            phones = re.findall(r'(?i)href="tel:([^"]+)',cells[2])
            people.append(dict(name=clean(cells[0]), email=emails or [clean(cells[1])],
                               phone=phones or [clean(cells[2])]))
    return found


# Alternate names checked against the institution and coordinator email domains.
ALIASES = {
    "Dennis Gabor University of Applied Sciences": "Dennis Gabor University",
    "Hungarian University of Agriculture and Life Science": "Hungarian University of Agriculture and Life Sciences",
    "Ludovika University of Public Service": "University of Public Service",
    "University of Veterinary Medicine": "University of Veterinary Medicine Budapest",
}


def key(name):
    return "".join(c for c in unicodedata.normalize("NFD",ALIASES.get(name,name).casefold())
                   if not unicodedata.combining(c))


def refresh_universities():
    with urllib.request.urlopen(DIRECTORY,timeout=40) as response:
        people = parse_directory(response.read().decode())
    old = json.loads(FILE.read_text(encoding="utf-8")) if FILE.exists() else {}
    if not people or len(people)<0.8*len(old.get("institutions",{})) or not any(people.values()):
        raise ValueError("Incomplete university directory")
    data = dict(source=DIRECTORY+"#institutional_stipendium_hungaricum_coordinators",
                checked_at=datetime.now(timezone.utc).isoformat(),
                institutions={key(n):dict(name=n,contacts=c) for n,c in people.items()})
    tmp = FILE.with_suffix(".tmp")
    tmp.write_text(json.dumps(data,ensure_ascii=False),encoding="utf-8")
    tmp.replace(FILE)
    print(len(people),"institutions,",sum(map(len,people.values())),"coordinator entries",flush=True)


def directory(folder):
    path = folder / FILE.name
    data = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {"institutions":{}}
    institutions = data["institutions"]
    study = folder / "study.json"
    if study.exists():
        for row in json.loads(study.read_text(encoding="utf-8")):
            name = row["institution"]
            entry = institutions.setdefault(key(name),dict(name=name,contacts=[]))
            entry["catalogue_name"] = name
            entry.setdefault("programmes",[]).append(row["program_url"])
            for field in ("city","study_language","field","level"):
                values=entry.setdefault(field,[])
                if row.get(field) and row[field] not in values:
                    values.append(row[field])
            for section in row.get("sections",[]):
                if section["title"]=="Programme overview":
                    for label,url in section["links"]:
                        if label.startswith("Study in Hungary"):
                            entry["profile"]=url
    data["institutions"]=sorted(institutions.values(),key=lambda i:i["name"])
    return data
