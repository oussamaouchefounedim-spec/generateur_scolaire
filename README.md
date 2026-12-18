# Hungary Study Finder

Run `docker compose up -d --build` with the local snapshot present, then
open http://localhost:8080/#universities. Stop with `docker compose down`.

The application reads data/portal.json captured from the public Apply
institution directory and https://apply.stipendiumhungaricum.hu/courses/find#mxt7xhxc.
The two test records are excluded. Search results can depend on the
visitor and date. Listing a programme does not mean applications are open.
The snapshot stays local and is excluded from Git. A new clone needs
that file before it can serve the data.

The snapshot contains source, checked_on, institutions, courses and excluded.
Profiles include the Apply URL, name, city, text and website links. Courses
include their URL, name, university, city, type, language and source text.
Only replace the snapshot with a verified new export. The portal refuses
direct automated access. There is no automatic refresh of Apply records.

The collector checks the linked official university websites on startup
and every three hours while Docker runs. Public same-site navigation
links are saved in data/campus-links.json with per-site timestamps.
Blocked and unreachable sites retain their last successful links.
Use `docker compose logs collector` to check the latest run.

Legacy Study Finder, partner and country imports are inactive. Their
snapshots are not served. Language filters use the published entry
requirements and may miss ambiguous wording. Verify with the institution.

Run local tests with `python -B -m unittest test_finder`.
