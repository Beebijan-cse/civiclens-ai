# CivicLens verification report

## Current migration

The React + TypeScript user interface remains in place. The API is being migrated from Express and TypeScript to Django REST Framework; legacy implementation checks below describe the earlier backend and do not verify the migrated code.

| Check | Result | Evidence |
|---|---|---|
| Django API behavior | Not run in this environment | `backend/civiclens/tests.py` covers health and stats responses, priority ordering, filters, detail lookup, status and department changes, audit history, empty submissions, invalid image bytes, and a mocked successful submission. |
| Django migrations | Not run in this environment | Initial schema migration is in `backend/civiclens/migrations/0001_initial.py`. |
| Frontend TypeScript check | Not run in this environment | Run `npm run lint` after installing Node dependencies. |
| Frontend production build | Not run in this environment | Run `npm run build` after installing Node dependencies. |
| Live Gemini submission | Not run in this environment | Requires installed Python dependencies and a valid server-side `GEMINI_API_KEY`. |

Python's standard-library syntax compilation passed for `backend/` and `manage.py`, `package.json` parses, and `git diff --check` passed. Django and Gemini dependencies are not installed; the package index could not resolve from this environment. The checkout also has no installed Node dependencies, so no pass claims are made for checks that could not run.

## Commands to verify locally

```bash
pip install -r requirements.txt
python manage.py migrate
python manage.py test backend.civiclens
npm install
npm run lint
npm run build
```

For a live submission test, start Django with `python manage.py runserver 127.0.0.1:8000`, start Vite in a second terminal with `npm run dev`, configure `GEMINI_API_KEY` in the server environment, then submit a report through `/report`.
