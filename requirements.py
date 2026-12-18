"""Index public entry requirements, retaining source excerpts for verification."""
import re

NAMES = {
    "IELTS": r"IELTS(?: Academic)?|IELT S|IETLS",
    "IELTS Indicator": "IELTS Indicator",
    "TOEFL iBT": r"TOEFL[ (–-]+iBT(?: internet-based)?\)?|Internet[- ]based TOEFL",
    "TOEFL iBT Home Edition": "TOEFL iBT Home Edition",
    "TOEFL ITP": r"TOEFL (?:ITP|IPT)|Institutional TOEFL",
    "TOEFL PBT": r"TOEFL (?:ITP/)?PBT|paper-based (?:Institutional )?TOEFL",
    "TOEFL CBT": "TOEFL CBT",
    "TOEFL": r"TOEFL(?![ (–-]+(?:iBT|ITP|IPT|PBT|CBT))",
    "Duolingo English Test": r"Duolingo(?: English Test| online exam)?",
    "BME language test": "BME language test",
    "Attestation of Language Proficiency": "Attestation of Language Proficiency",
    "Cambridge English": r"Cambridge(?: English(?: Scale)?| ESOL)?",
    "Cambridge FCE": r"FCE|Cambridge (?:English )?(?:First(?: Certificate)?|B2 First|FC)",
    "Cambridge CAE": r"CAE|Cambridge (?:English )?Advanced",
    "Cambridge CPE": "CPE|Cambridge Proficiency",
    "Cambridge PET": "PET|Cambridge Preliminary",
    "PTE Academic": r"PTE Academic|Pearson(?: PTE(?: Academic)?| Academic| Test of English)?",
    "LanguageCert": r"LanguageCert(?: International ESOL| ESOL)?",
    "Trinity ISE": r"Trinity (?:ISE|Integrated Skills in English)|ISE",
    "Oxford Test of English": "Oxford Test of English|OTE|OTEA",
    "Oxford Placement Test": "Oxford (?:Online )?Placement Test",
    "Michigan English Test": "Michigan English Test",
    "Goethe-Zertifikat": "Goethe[- ](?:Zertifikat|Certificate)",
    "DSH": "DSH1?",
    "TestDaF": "TestDaF",
    "MOI": "MOI|medium of instruction certificate",
}
for name in "ECL TOEIC telc RPDT Euroexam ESOL BEC WAEC CELI CILS PLIDA AIL DSD DELE CELU SIELE DELF DALF TCF ECCE ECPE ÖSD".split():
    NAMES[name] = name
PATTERNS = {name:re.compile(r"\b(?:"+pattern+r")\b",re.I) for name,pattern in NAMES.items()}
LEVELS = ("A1","A2","B1","B2","C1","C2")
MARK = re.compile(r"^[\s:()–-]*(?:academic\s+)?(?:(?:minimum|min\.?|at least|overall|band|score|of|level|from|CEFR)[\s:.–-]+)*([ABC][12]|\d{1,3}(?:[.,]\d+)?)(?![\w]|[.,]\d|\s*[-–/]\s*\d)",re.I)
AVERAGE = re.compile(r"(?:grade point average(?:\s*\((?:C?GPA)\))?(?: for the BSc study program which is)?|weighted average|(?:cumulative|overall) (?:GPA|academic average))\s+(?:of\s+)?(?:at least\s+)?(\d{1,3}(?:[.,]\d+)?)\s*%",re.I)


NO_CERTIFICATE = re.compile(
    r"\b(?:"
    r"(?:having a |a )?(?:English )?language (?:exam )?certificate (?:is )?"
    r"(?:recommended but )?(?:not (?:a )?(?:compulsory|mandatory|required|necessary|obligatory)(?: requirement)?|optional)"
    r"|no (?:English )?language certificate (?:is )?required"
    r"|English language exams are preferred \(but not required\) and any certificate is accepted"
    r"|language exam not required\), exam certificate \(if available\) must be presented at application"
    r"|(?:IELTS|TOE FL IBT)[^;]{0,55}or equivalent, certificate not required\)"
    r")(?=\s*(?:[.;,]|ENTRY REQUIREMENTS:|$))", re.I)


def certificate_exemption(text):
    for match in NO_CERTIFICATE.finditer(text):
        context = re.split(r"[.;]", text[:match.start()])[-1]
        if re.search(r"\b(if|when|unless|provided that|native speakers?|exempt|for applicants)\b",context,re.I):
            continue
        if re.match(r",\s*(?:if|when|unless|provided|except|for)\b",text[match.end():],re.I):
            continue
        return match[0]
    return ""


def index_requirements(row):
    text = " ".join(s["text"] for s in row.get("sections",[])
                    if s["title"] in ("Minimum requirements","Entry requirements",
                                     "Selection and entrance examination process","Who can apply",
                                     "Language requirements","Entry qualification","Other requirements"))
    row["no_certificate_evidence"] = certificate_exemption(text)
    exams = {}
    for name,pattern in PATTERNS.items():
        hits = []
        for m in pattern.finditer(text):
            after = text[m.end():m.end()+90]
            before = text[max(0,m.start()-40):m.start()]
            if re.match(r"^(?: tests?| certificates?| results?)? (?:are |is |will be )?not (?:accepted|recognised|valid)",after,re.I):
                continue
            if re.search(r"\b(?:no|except|excluding|do not accept|does not accept|cannot accept)\s*$",before,re.I):
                continue
            if name=="TOEFL" and re.search(r"(?:institutional|internet-based|paper-based)\s+$",before,re.I):
                continue
            match = MARK.match(re.sub(r"^\s*\(PTE\)", "", after, flags=re.I))
            score = match[1].upper().replace(",",".") if match else ""
            if score and score not in LEVELS:
                if not 0 < float(score) <= (9 if name.startswith("IELTS") else 120 if name.startswith("TOEFL iBT") else 990):
                    score = ""
            hits.append((score,m[0]+after[:55]))
        if hits:
            values = {v for v,_ in hits if v}
            score = next(iter(values)) if len(values)==1 else ""
            exams[name] = dict(score=score,quote=next(q for v,q in hits if v==score or not score))
    for key,name in [("min_ielts","IELTS"),("min_toefl_ibt","TOEFL iBT")]:
        if row.get(key):
            exams[name] = dict(score=row[key],quote=row.get(key+"_evidence",""))
    row["exams"] = exams
    avg = AVERAGE.search(text)
    if avg and 0 < float(avg[1].replace(",",".")) <= 100:
        row["average_pct"] = float(avg[1].replace(",","."))
        row["average_quote"] = avg[0]
