# generateur_scolaire

Run `docker compose up -d` and open http://localhost:8080. Stop with
`docker compose down`. This is a local preview server.

Edit the four UTF-8 CSV files in data/ with their existing headers. Use
matching university IDs and country names, one unique program ID per
requirements variant, and one country/field pair per mapping. Separate
other certificate names with semicolons. Use Not specified for missing
values except blank IELTS and TOEFL iBT scores. Record each official
URL and the actual verification date (YYYY-MM-DD). Country_Fields uses
the corresponding Countries row for provenance.

The Study programmes tab uses public listings from https://studyfinder.tpf.hu/
and any manual university records. The Eligibility by country tab uses the
separate full-degree matrix. Its rows do not identify a host institution.
Do not join the two lists by name alone.

The study service reads all index pages, checks the advertised total, then
updates data/study.json in batches of 50 detail pages. The first run takes
several minutes. Watch progress with `docker compose logs -f study`.
Existing detail dates remain visible if individual pages cannot be read.
The next refresh starts 24 hours after completion. Reload the browser to
see changes. JSON snapshots are local and excluded from Git.

The /study endpoint adds explicit IELTS and TOEFL iBT minima from the
requirements text. Ambiguous phrases may be missed. The official page
remains the reference for exemptions and individual component scores.
Run offline parser tests with `python -B -m unittest test_finder`.

Run `docker compose restart finder` to rebuild SQLite from the files,
then reload the browser. Check `docker compose logs finder` for invalid
rows. All imported data is visible to visitors. Keep review notes private.

The collector refreshes data/official.json at startup and every 24 hours
while Docker runs. Reload the page to see updates. The official Apply
full-degree workbook supplies BA, MA and PHD rows and exact sending options.
Other levels and ambiguous field mappings are logged in needs_review.
Run `docker compose logs collector` to check imports.

Optional paid partner extraction uses a new private OpenAI key in
`.env` as `FINDER_OPENAI_KEY=...`. Keep this file local. Run
`docker compose up -d --force-recreate collector` after changing it.
One partner is checked per UTC day, with at most one API request for
changed text. Empty the value and recreate the collector to disable it.
