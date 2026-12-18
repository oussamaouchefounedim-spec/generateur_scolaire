import json
from pathlib import Path

from server import catalog, database


root = Path(__file__).resolve().parent
public = root / "public"

db = database(root / "data")
(public / "catalog.json").write_bytes(catalog(db))
(public / "study.json").write_text("[]", encoding="utf-8")
(public / "universities.json").write_text(
    json.dumps({"institutions": [], "checked_at": "", "source": ""}),
    encoding="utf-8",
)
(public / ".nojekyll").write_text("", encoding="utf-8")
