# Status

The MVP is built, and every automated test passes. One step is left before it's called done: someone has to use it end to end in a real browser (success criterion 9).

## How to run it

### Install once

You need two tools. Both are free.

- **Node.js 24 or later**: download it from nodejs.org.
  - **Mac:** `brew install node` also works.
  - **Windows:** `winget install OpenJS.NodeJS.LTS` also works.
  - **Linux:** use your package manager or nodejs.org.
- **uv**, which installs Python 3.12 and the backend's packages by itself. See docs.astral.sh/uv.
  - **Mac:** `brew install uv`.
  - **Windows:** `winget install astral-sh.uv`.
  - **Linux:** `curl -LsSf https://astral.sh/uv/install.sh | sh`.

Then, in this folder, run once:

```
npm install
```

### Start it

```
npm run dev
```

Open http://localhost:5173. Accountable opens on the dashboard. The first time it starts, it fills itself with sample data. After the first install it works without an internet connection. To stop it, press Ctrl+C.

### Other commands

| Command | Does |
|---|---|
| `npm run seed` | Deletes all data and loads fresh sample data, with dates relative to today. It asks no questions. It works while the app is running: refresh the browser afterwards. |
| `npm test` | Runs every test: frontend unit tests (Vitest), backend tests (pytest), then end-to-end tests in Chrome (Playwright). The end-to-end tests start their own copy of the app on ports 8100 and 5273, with their own database, so they never change your data. They need Google Chrome installed. |
| `npm run test:unit`, `npm run test:api`, `npm run test:e2e` | Run one level of tests. |
| `npm run typecheck` | Type-checks the frontend. |

The data is in `data/accountable.db`. To use another file, set `ACCOUNTABLE_DB`. The tables have no migrations (spec Concern 13): if they change, run `npm run seed`, which deletes the data.

## Done

- `docs/intent.md`: scope, rules and success criteria settled with the owner.
- `docs/spec.md`: requirements and design for the MVP, with open concerns at the top.
- `docs/mockups/`: four mockups of the Dashboard and Pipeline. `d-chosen.html` is the chosen direction: B's frame and dashboard, C's pipeline board, and a tapering funnel.
- `docs/plan.md`: the files that change, the order of work, risks, and the tests that prove it.
- **The MVP, built from the spec:**
  - **Backend:** FastAPI and SQLAlchemy Core on SQLite, in `backend/accountable/`.
  - **Frontend:** React and Vite, in `frontend/`.
  - **Sample data:** 15 organizations, 40 contacts, 30 deals and 80 activities.
  - **All five sections work:**
    - the dashboard;
    - tables with search, sort, add, edit and delete;
    - record pages with timelines;
    - activities and follow-ups;
    - the pipeline board, where cards can be dragged by mouse or moved with the keyboard, plus a "Move to…" menu on each card.
- **Tests:** 40 Vitest, 74 pytest and 35 Playwright, all passing with `npm test`.
- **Checked beyond the tests:**
  - every screen by eye, with screenshots at 1440px and 1180px wide;
  - no console errors on any screen;
  - no network requests outside the computer, with the fonts bundled;
  - data still there after stopping and restarting `npm run dev`;
  - every text and control color pair measured against WCAG AA.

## Next

- **The manual pass (criterion 9).** Someone uses every section and action in Chrome the way a salesperson would, checking each screen by eye with the console open. Anything they find becomes a test, then a fix.
- **Windows and Linux.** The scripts avoid shell-specific syntax, but they've only been run on a Mac so far.
- **Open concerns.** The concerns at the top of `docs/spec.md` were built as the spec assumes them. Concern 1 is still open: `AGENTS.md` points to `docs/BRAND.md`, which doesn't exist; the brand is in `.claude/skills/brand`.
