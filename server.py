import csv
import json
import sqlite3
import os
import re
import gzip
from functools import lru_cache
from requirements import index_requirements
from portal import directory, snapshot, programmes
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from datetime import date
from urllib.parse import urlsplit
from decimal import Decimal

ROOT = Path(__file__).resolve().parent
SCHEMA = dict(line.split() for line in """Universities university_id,name,city,website,has_dormitory,dormitory_how_to_apply,avg_rent_huf,rent_source_url,contact_email,source_url,checked_on
Programs program_id,university_id,program_name,level,field,study_language,duration_semesters,start_date,prev_degree_required,accepted_prev_fields,min_ielts,min_toefl_ibt,other_language_certs,language_notes,min_gpa,entrance_exam,exam_details,interview,special_documents,extra_conditions,uncovered_fees,program_url,checked_on
Countries country,sending_org_name,org_type,org_website,org_email,org_phone,org_address,country_page_url,checked_on
Country_Fields country,field""".splitlines())
UNKNOWN = "Not specified"
FIELDS = "Computer Science|Engineering|Medicine|Business & Economics|Law|Agriculture|Natural Sciences|Arts & Design|Education|Social Sciences|Humanities|Architecture|Health Sciences|Other".split("|")
OPTIONS = {"level": ["Bachelor","Master","PhD"], "field": FIELDS,
           "entrance_exam": ["Yes","No"], "interview": ["Yes","No"]}
KEYS = dict(Universities="university_id", Programs="program_id",
            Countries="country", Country_Fields="country,field")
SCORES = ("min_ielts", "min_toefl_ibt")


def database(folder):
    db = sqlite3.connect(":memory:", check_same_thread=False)
    db.row_factory = sqlite3.Row
    for table, header in SCHEMA.items():
        db.execute(f"CREATE TABLE {table} ({header.replace(',', ' TEXT,')} TEXT, PRIMARY KEY ({KEYS[table]}))")
        with (folder / (table + ".csv")).open(encoding="utf-8-sig", newline="") as file:
            rows = csv.DictReader(file)
            if rows.fieldnames != header.split(","):
                raise ValueError(f"{table}: incorrect header")
            for row in rows:
                if None in row or None in row.values():
                    raise ValueError(f"{table}:{rows.line_num} incorrect column count")
                for key, raw in row.items():
                    value = raw.strip()
                    if key in SCORES and value == UNKNOWN:
                        value = ""
                    row[key] = value or ("" if key in SCORES else UNKNOWN)
                    if row[key] in ("", UNKNOWN):
                        if key in KEYS[table].split(",") or key.endswith("_id") or key in ("checked_on","source_url","country_page_url","program_url"):
                            raise ValueError(f"{table}:{rows.line_num} missing {key}")
                        continue
                    if key in OPTIONS and value not in OPTIONS[key]:
                        raise ValueError(f"Invalid {key}: {value}")
                    if key == "checked_on" and date.fromisoformat(value).isoformat() != value:
                        raise ValueError(value)
                    if key.endswith("_url") or key == "website":
                        url = urlsplit(value)
                        if url.scheme not in ("http","https") or not url.hostname:
                            raise ValueError(value)
                    if key in (*SCORES, "duration_semesters","avg_rent_huf","min_gpa"):
                        number = Decimal(value)
                        if not number.is_finite() or number < 0:
                            raise ValueError(value)
                db.execute(f"INSERT INTO {table} VALUES ({','.join('?' for _ in row)})", tuple(row.values()))
    for child, parent, key in [("Programs","Universities","university_id"),("Country_Fields","Countries","country")]:
        if db.execute(f"SELECT {key} FROM {child} EXCEPT SELECT {key} FROM {parent}").fetchone():
            raise ValueError(f"Unmatched {key} in {child}")
    return db


def catalog(db):
    result = {name: [dict(row) for row in db.execute(f"SELECT * FROM {name} ORDER BY 1")]
              for name in SCHEMA}
    path = ROOT / "data/official.json"
    if path.exists():
        official = json.loads(path.read_text(encoding="utf-8"))
        result["Programs"].extend(official["Programs"])
        manual = {c["country"] for c in result["Countries"]}
        result["Countries"].extend({k:v for k,v in c.items() if k!="digest"}
                                   for c in official["Countries"] if c["country"] not in manual)
    return json.dumps(dict(result, fields=FIELDS, levels=OPTIONS["level"])).encode()


TESTS = {
    "min_ielts": r"\bIELTS(?:\s+Academic)?\b",
    "min_toefl_ibt": r"\bTOEFL[ (–-]+iBT\b(?: internet-based)?\)?",
}
PREFIX = r"(?:minimum|min\.?|at least|no less than)\s+(?:overall\s+)?"
SCORE = r"(?:band\s*)?(?:score\s*)?(?:of\s*)?(?:[:=]\s*)?(\d{1,3}(?:[.,]\d+)?)\b(?!\s*(?:[-–—]|to\b|/\d))"


def minima(record):
    text = " ".join(s["text"] for s in record.get("sections",[])
                    if s["title"] in ("Minimum requirements","Entry requirements"))
    for key,test in TESTS.items():
        if len(re.findall(test,text,re.I)) != 1:
            continue
        pattern = (rf"(?:{PREFIX}{test}|{test}\s*[:–-]?\s*(?:band\s*:?\s*)?{PREFIX})\s*:?\s*{SCORE}")
        match = re.search(pattern,text,re.I)
        if match:
            value = match[1].replace(",",".")
            if 0 < float(value) <= (9 if key=="min_ielts" else 120):
                record[key] = value
                record[key+"_evidence"] = match[0]


@lru_cache(maxsize=1)
def study_payload(version):
    rows = programmes(snapshot(ROOT / "data"))
    for row in rows:
        minima(row)
        index_requirements(row)
    return gzip.compress(json.dumps(rows,ensure_ascii=False).encode(),compresslevel=2)


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args):
        super().__init__(*args, directory=str(ROOT / "public"))

    def do_GET(self):
        if self.path == "/study":
            path = ROOT / "data/portal.json"
            payload = study_payload(path.stat().st_mtime_ns) if path.exists() else gzip.compress(b"[]")
            if "gzip" not in self.headers.get("Accept-Encoding",""):
                payload = gzip.decompress(payload)
        elif self.path == "/universities":
            payload=json.dumps(directory(ROOT / "data")).encode()
        elif self.path == "/catalog":
            payload = json.dumps({k:[] for k in SCHEMA}).encode()
        else:
            return super().do_GET()
        self.send_response(200)
        if self.path == "/study" and "gzip" in self.headers.get("Accept-Encoding",""):
            self.send_header("Content-Encoding","gzip")
            self.send_header("Vary","Accept-Encoding")
        self.send_header("Content-Type","application/json")
        self.send_header("Content-Length",str(len(payload)))
        self.send_header("Cache-Control","no-store")
        self.end_headers()
        self.wfile.write(payload)


if __name__ == "__main__":
    ThreadingHTTPServer((os.getenv("HOST","127.0.0.1"),8080), Handler).serve_forever()
