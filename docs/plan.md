# Plan: building the Accountable MVP

This plan turns `docs/spec.md` into work. The spec decides what to build. This plan decides the order and how we prove it works. Where the two disagree, the spec wins. Requirement IDs (R-, S-, Q-) and concern numbers refer to the spec.

Until the owner says otherwise, the work follows the assumptions written under the spec's concerns.

## 1. Files that change

Nothing has been built yet, so almost every file is new. The layout follows spec 3.1.

### Files that already exist

| File | Change |
|---|---|
| `docs/STATUS.md` | Updated at the end of every phase. In phase 9 it gains how to install Node and uv on each OS, the commands to run, and how to reset the data (Concern 5). |
| `AGENTS.md` | Point "the look" at `.claude/skills/brand` instead of the missing `docs/BRAND.md` (Concern 1). Done. |
| `.gitignore` | Already ignores `*.db`, `node_modules/` and Playwright output. Add `data/` only if anything other than the database ends up there. |
| `README.md` | Not touched. It's the course's own guide. |

### Root

| File | Purpose |
|---|---|
| `package.json` | Workspaces `frontend` and `e2e`. Scripts `dev`, `test` and `seed`, plus `test:unit`, `test:api` and `test:e2e` so each level can run on its own. |
| `package-lock.json` | Locked npm dependencies. |
| `pyproject.toml`, `uv.lock` | Backend dependencies and pytest settings. Python 3.12. |
| `.python-version` | `3.12`, so uv picks the right Python. |

### Backend (`backend/`)

| File | Purpose |
|---|---|
| `accountable/__init__.py` | Package marker. |
| `accountable/main.py` | FastAPI app, routers under `/api`, the one error shape `{detail, fields}`, and handlers for 404, 409 and 422. |
| `accountable/db.py` | Engine (from `ACCOUNTABLE_DB`, default `data/accountable.db`), `PRAGMA foreign_keys=ON` on each connection, the five tables and their indexes, and creating and seeding the database when the file is new. |
| `accountable/schemas.py` | Pydantic models for every request and response: trimming, blank names, `EmailStr`, value ≥ 0, probability 0–100, and exactly one of contact or deal on an activity. |
| `accountable/rules.py` | Stage order, default probabilities, create and move logic, renumbering, the furthest stage reached, late, overdue and upcoming. It also holds `today()`, the only place the date comes from (see Risk 6). |
| `accountable/queries.py` | Shared reads: timelines (activities and stage changes merged, newest first), delete-impact counts, and column totals. |
| `accountable/routers/organizations.py` | Organization CRUD, and the detail view with contacts, deals, timeline and delete impact. |
| `accountable/routers/contacts.py` | Contact CRUD, `?status=`, 409 for a duplicate email, and the detail view. |
| `accountable/routers/deals.py` | Deal CRUD, the `POST /deals/{id}/move` endpoint, and the detail view. |
| `accountable/routers/activities.py` | Activity create, edit, delete and done. |
| `accountable/routers/pipeline.py` | `GET /pipeline`: the columns, cards and totals. |
| `accountable/routers/dashboard.py` | `GET /dashboard`: every dashboard figure in one response. |
| `accountable/routers/meta.py` | `GET /meta`: stages, probabilities, statuses and today's date. |
| `accountable/seed.py` | Sample data from fixed lists and a fixed random seed, with dates relative to today. Runs with `python -m accountable.seed`. |
| `tests/conftest.py` | A fresh temporary database and a `TestClient` for each test, a fixed "today", and small builders for records. |
| `tests/test_*.py` | One file per area. See Proof. |

### Frontend (`frontend/`)

| File or folder | Purpose |
|---|---|
| `package.json`, `tsconfig*.json`, `vite.config.ts`, `index.html` | Vite and React with TypeScript. `/api` is proxied to the backend (port 8000, or 8100 under e2e). Vitest uses jsdom. |
| `src/main.tsx`, `src/App.tsx` | Fonts from `@fontsource`, the TanStack Query client, the routes (in `App.tsx`) and the toast provider. The Dashboard is loaded lazily (risk 10). |
| `src/styles/tokens.css`, `base.css` | Color, type, radius and shadow tokens from spec 4.2 and 4.3. Focus ring and base elements. |
| `src/api/client.ts` | The `fetch` wrapper. It turns the error shape into field errors and "couldn't reach Accountable" messages. |
| `src/api/hooks.ts`, `src/api/types.ts` | Query and mutation hooks for every resource in one file, and the API's types (spec 3.6). |
| `src/lib/format.ts` | Money in USD, compact money for axes, percentages, dates, the local date and website links. |
| `src/lib/axis.ts`, `funnel.ts`, `stages.ts`, `keyboard.ts` | Count-axis ticks, funnel band shapes, stage labels and colors, and arrow-key movement on the board. |
| `src/lib/schemas.ts` | Zod schemas that mirror the backend rules. |
| `src/lib/pipeline.ts` | Pure functions: move a card in the cached board and recalculate column and open totals. |
| `src/components/Layout.tsx` | The Midnight sidebar, nav, overdue reminder card and page header (spec 4.4). |
| `src/components/DataTable.tsx` | TanStack Table with search, sort, row count, Add, and Edit and Delete per row (spec 4.6). |
| `src/components/` (others) | `Dialog`, `ConfirmDelete`, `Field`, `Badges` (with `StageDot`), `EmptyState`, `Toasts`, `Timeline`, `Record` (record page pieces), `Status` (loading and load errors), `activity.tsx` (activity forms) and `forms.tsx` (organization, contact and deal forms). Buttons are CSS classes and money is `lib/format.ts`, so neither needs a component. |
| `src/pages/Dashboard.tsx` | Headline figures, revenue line, pipeline by stage, funnel SVG, won and lost bars, follow-ups, recent activity (spec 4.5). |
| `src/pages/OrganizationsPage.tsx`, `OrganizationPage.tsx`, and the same for contacts and deals | List pages and record pages (spec 4.7). |
| `src/pages/PipelinePage.tsx` | Header summary, board, columns and cards with dnd-kit, and the "Move to…" menu (spec 4.8). |
| `src/**/*.test.ts(x)` | Vitest tests beside the code. See Proof. |

### End-to-end (`e2e/`)

| File | Purpose |
|---|---|
| `package.json` | `@playwright/test`. |
| `playwright.config.ts` | `channel: "chrome"`. `webServer` starts the backend on 8100 with a temporary `ACCOUNTABLE_DB` that's seeded fresh, and Vite on 5273. One worker, because the tests share one database. |
| `fixtures.ts` | Offers `reseed` and `emptyDatabase`, which each spec file calls before its tests, and fails a test if anything reaches the browser console. |
| `tests/*.spec.ts` | One file per success criterion. See Proof. |

## 2. Order of work

Each phase ends with something that runs and its tests passing. The phases build on each other, so they go in this order. Update `docs/STATUS.md` at the end of each phase.

### Phase 0: settle the concerns

Before writing code, go through the 14 concerns at the top of the spec with the owner. The ones that change the work:
- 5: is two commands acceptable, or does it have to be literally one?
- 2 and 14: the darker text shades and the dashed outline.
- 1: fixing `AGENTS.md`.

Anything not settled is built as the spec assumes.

**Done when:** each concern is either accepted or changed in the spec.

### Phase 1: scaffolding

- Set up the root `package.json` with workspaces, `pyproject.toml` with uv, Vite with React and TypeScript, Vitest, pytest and Playwright.
- Wire up `npm run dev`, `npm test` and `npm run seed`. A first version of `npm run seed` only creates an empty database.
- The backend answers `GET /api/meta`. The frontend shows a placeholder page that reads it through the proxy.
- Write one trivial test at each level, so `npm test` runs all three and fails when any one fails.

**Done when:** `npm install` followed by `npm run dev` opens the placeholder page, and `npm test` passes on a fresh checkout. Ideally this is also checked on Windows, or at least the scripts contain nothing shell-specific.

### Phase 2: backend data and rules

- `db.py`: the five tables, foreign keys, cascades and indexes, and creating the database when the file is new.
- `rules.py`: probability defaults, the hand-set rule, create at the top of a column, move and renumber in one transaction, Won and Lost setting the close date, stage history, the furthest stage reached, and late, overdue and upcoming against `today()`.
- `schemas.py`: every validation rule.

**Done when:** the pytest tests for rules, validation and deletes pass (Proof, unit tests).

### Phase 3: backend API and sample data

- All routers, with the error shape and status codes from spec 3.5.
- Timelines and delete-impact counts.
- `GET /pipeline` and `GET /dashboard`. Write the dashboard figures test-first, against a small data set worked out by hand.
- `seed.py` to spec 5, run when the database is new and by `npm run seed`.

**Done when:** the API and seed tests pass, and every endpoint answers sensibly against the sample data in FastAPI's `/docs` page.

### Phase 4: frontend foundation

- Tokens, bundled fonts, the frame with the Midnight sidebar, routes for every page (placeholders for now), and the API client with its hooks.
- Shared components: `Button`, `Badge`, `Money`, `Field`, `Dialog`, `ConfirmDelete`, `Toast`, `EmptyState`, `DataTable`.
- Formatting helpers and Zod schemas.

**Done when:** the frame matches the mockup's sidebar, the formatting and schema tests pass, and focus is visible on every control.

### Phase 5: tables and forms

- Organizations, Contacts (with the status filter) and Deals lists, with add and edit dialogs and delete dialogs that state the counts.
- Field errors from both Zod and the server, failed saves that keep the form open, and toasts.
- The Late badge in the Deals table.

**Done when:** e2e tests for criteria 2 and 3 (the table part) pass, and the screens have been checked by eye.

### Phase 6: record pages, timelines and activities

- Organization, contact and deal pages: details, linked records, and timelines merged and newest first.
- Log, edit and delete an activity, and mark a follow-up done or not done.
- Changing a deal's stage from its page.

**Done when:** e2e tests for criteria 3 and 5 (the timeline part) pass.

### Phase 7: pipeline

- The header summary, the six columns and their cards, laid out as in spec 4.8.
- dnd-kit with sorting inside a column and moving across columns, with a placeholder where the card will land.
- Optimistic moves that roll back with a message when the save fails. Totals recalculate from the cache at once.
- Keyboard moves and the "Move to…" menu.
- Add deal in a column.

**Done when:** the pipeline unit tests and the criterion 4 e2e tests pass, including the keyboard path and a reload after every kind of move.

### Phase 8: dashboard

- Headline figures, the revenue line with its tooltip, pipeline by stage, the tapering funnel as SVG, won and lost bars, follow-ups with checkbox and Undo, recent activity, and the sidebar reminder.
- Follow the dataviz skill for the charts.
- Below 1280px, the rail moves under the main column.

**Done when:** the criterion 1, 5 and 6 e2e tests pass. Every dashboard figure matches what the backend test worked out, and the page matches `docs/mockups/d-chosen.html` by eye.

### Phase 9: quality and handover

- Empty states everywhere: run once against an empty database.
- A contrast check of the tokens.
- Timing checks, console checks, and a keyboard-only run through every screen.
- Instructions for each OS in `docs/STATUS.md`.
- Then the manual pass of criterion 9: someone uses every section and action in a real browser, the way a salesperson would. Fix anything they find, add a test for it, and repeat.

**Done when:** `npm test` passes, the manual pass finds nothing new, and `docs/STATUS.md` says the MVP is built.

## 3. Risks

| # | Risk | What we do about it |
|---|---|---|
| 1 | **Drag and drop across columns with a free order** is the hardest part. dnd-kit needs several sortable containers, an optimistic cache update, a rollback, and a server order that agrees with the screen after a reload. | Keep the move logic in pure functions (`lib/pipeline.ts` and `rules.py`), each tested on its own. The server returns both columns' new order, and the cache takes it as the truth. Build the pipeline before the dashboard, so it gets the most time. |
| 2 | **Drag tests are flaky in Playwright.** dnd-kit's pointer sensor wants real pointer moves with steps and a small distance before it starts. | Drive drags with `mouse.move` in several steps and wait for the placeholder. Test the keyboard path as well, which is steadier. Assert after a reload, not on animation states. |
| 3 | **The tapering funnel isn't a stock chart.** Recharts' funnel doesn't draw the continuous trapezoids and spout that the spec describes, and the stack asks us not to hand-roll what a library does well. | Draw it as a small SVG component with the geometry in a pure function that's unit tested. It's a shape, not a charting engine, so this stays within the stack's rule. Recharts is used for the line and bar charts. |
| 4 | **"One command" on Windows.** `uv sync` before each start, `concurrently`, PowerShell 5 without `&&`, and paths in npm scripts all behave differently across systems. | Use only `concurrently` and cross-platform npm script syntax. Run `uv sync` without network access if the lock is already installed. Keep the scripts free of shell-specific syntax. Test on Windows if a machine is available, or else note it as untested in `docs/STATUS.md`. |
| 5 | **Offline use.** Anything fetched at run time breaks with no internet. | Bundle fonts with `@fontsource`. No CDN links. Check in phase 9 with the network turned off. |
| 6 | **Tests that depend on today's date.** Late deals, overdue follow-ups and month-by-month charts change with the date, so tests could pass in December and fail in January. | All dates come from `rules.today()`. pytest fixes it with a fixture. The e2e server reads an optional `ACCOUNTABLE_TODAY` setting, which only tests use. This is a small addition to the spec, to be noted there. |
| 7 | **Dashboard figures that look right but aren't.** Criterion 6 needs exact figures: win rate, revenue by close month, and the funnel by furthest stage. | Work the figures out by hand for a small data set first, write them as a pytest test, and build the endpoint to pass it. The frontend only formats them. |
| 8 | **SQLite foreign keys are off by default.** Without the pragma, deletes would quietly break R-13 to R-15. | Turn on the pragma in a connection event in `db.py`. A test checks that it's on and that each delete rule holds. |
| 9 | **Library versions on React 19 and Node 26.** Recharts, dnd-kit and Radix have had peer-dependency gaps on new React versions. | Install and check them in phase 1. Pin versions that work. Prefer `@dnd-kit/core` with `@dnd-kit/sortable`, which the spec already chose. |
| 10 | **Speed under a second** could slip with Recharts on first load, or with a dashboard query run once per month. | Do one dashboard request with grouped queries, not a loop. Load Recharts only on the dashboard. An e2e test times each screen. |
| 11 | **No migrations** (Concern 13). A schema change during the build wipes local data. | Acceptable during the MVP. `npm run seed` rebuilds the database. Say so in `docs/STATUS.md`. |
| 12 | **Scope creep from the mockups.** They show details the spec leaves out, such as a global search. | The spec text wins (Concern 14). Anything new goes to the owner first. |
| 13 | **Passing tests aren't the finish line.** Criterion 9 asks for a person to use the app by eye. | Phase 9 includes the manual pass as a step of its own, with time to fix what it finds. |

## 4. Proof

`npm test` runs every level below, and fails if any test fails. The tests use their own temporary database, so running them never changes the real data.

### Unit tests: backend (pytest)

Each test gets a fresh temporary database and a fixed "today".

| File | Proves |
|---|---|
| `test_validation.py` | Blank and space-only names are refused for organization, contact and deal. A malformed email is refused. A negative value is refused. A probability below 0 or above 100 is refused. An activity needs exactly one of contact or deal. Each error comes back as 422 with the field named. |
| `test_contacts_email.py` | A duplicate email is refused with 409, regardless of case and surrounding spaces. Editing a contact while keeping its own email works. |
| `test_deal_rules.py` | A new deal takes its stage's probability and goes to the top of its column. A stage change sets the new default. A probability set by hand is kept until the stage changes. Won and Lost set the close date to today. Moving back to an open stage keeps the close date. The organization is required on create (Concern 7). |
| `test_move.py` | A move within a column reorders it. A move across columns inserts at the index. Both columns are renumbered `0..n-1` with no gaps or repeats. Out-of-range indexes are clamped. The order survives a fresh read. |
| `test_stage_history.py` | Create records a change from nothing. Every move between stages and every stage edit records "Moved from X to Y". A move within a column records nothing. The furthest stage reached ignores Lost and remembers Negotiation for a deal later lost. |
| `test_delete_rules.py` | R-13: deleting an organization keeps its contacts and deals, now with no organization. R-14: deleting a contact keeps its deals with no main contact, and deletes its activities. R-15: deleting a deal deletes its activities and stage history. The foreign-key pragma is on. The delete-impact counts are correct. |
| `test_status_flags.py` | Late is true only for open stages with a past close date. Overdue and upcoming follow the 14-day window. Done follow-ups are neither. |
| `test_timelines.py` | The organization timeline merges activities on its contacts and deals with its deals' stage changes, newest first. The contact timeline includes activities on the deals it's the main contact of (R-16). The deal timeline includes its stage changes. |
| `test_pipeline_api.py` | Six columns in order, with correct counts, values and expected revenue, and open totals that leave out Won and Lost. |
| `test_dashboard.py` | Against a small known data set: open pipeline, expected revenue, won this month, win rate, revenue won per month for 12 months including the current month, won and lost counts per month, funnel values by furthest stage, follow-ups ordered with overdue first, and recent activity limited to 12 and newest first. After a deal is marked Won or a follow-up is added, the figures change. |
| `test_api_shape.py` | 201, 204, 404, 409 and 422 as in spec 3.5. The error shape is always `{detail, fields}`. Money is in cents. |
| `test_seed.py` | 15 organizations in six or more industries, 40 contacts with the status mix, 30 deals with at least 3 in each open stage, and won and lost deals spread over 12 months. 3 deals are late, about 6 follow-ups are overdue and 6 upcoming. 80 activities. The same output twice in a row. A new database is seeded when it starts. |

### Unit tests: frontend (Vitest and Testing Library)

| File | Proves |
|---|---|
| `lib/format.test.ts` | `$48,200`, compact `$1.2M` for axes, `40%`, `Mar 12, 2026`, zero and large values. |
| `lib/schemas.test.ts` | The Zod rules match the backend: blank names, email shape, value ≥ 0, probability 0–100. |
| `lib/pipeline.test.ts` | Moving a card in the cached board puts it at the right index, updates column counts, values, expected revenue and open totals, and is undone exactly on rollback. |
| `lib/funnel.test.ts` | Trapezoid widths follow the values. No band is narrower than 44px. Won ends in a spout. A zero stage still draws. |
| `components/DataTable.test.tsx` | Search matches any visible text column. Clicking a heading sorts, and clicking again reverses. The row count updates. Edit and Delete are buttons with labels. Enter on a row opens it. |
| `components/forms.test.tsx` | An error shows under the field when it's left and on Save. Server field errors land on the right field. A failed save keeps what was typed. |
| `components/ConfirmDelete.test.tsx` | The dialog names the record and states the linked counts, using each of the three wordings. |
| `components/EmptyState.test.tsx` | The empty state shows its line and its button. That each empty screen uses it with a button is checked end to end, in `quality.spec.ts`. |
| `components/Layout.test.tsx` | Nav marks the current section. The reminder card shows the overdue count and hides at zero. |

### End-to-end tests (Playwright, installed Chrome)

The tests start their own backend and frontend, on ports 8100 and 5273, against a temporary database seeded fresh with a fixed "today". Every test also fails if anything reaches the browser console (Q-5).

| File | Success criterion | Proves |
|---|---|---|
| `start.spec.ts` | 1 | Opening the root shows the dashboard with sample data. Each of the five sections shows records. |
| `organizations.spec.ts` | 2 | Add, search, sort, edit and delete, each checked after a reload. A blank name is refused next to the field. The delete dialog states the counts, and afterwards its contacts and deals still exist with no organization. |
| `contacts.spec.ts` | 2, 3 | The same table actions. A duplicate email is refused next to the field. The status filter works together with search. Deleting a contact keeps its deals with no main contact. |
| `deals.spec.ts` | 2, 4 | The same table actions. A negative value or probability over 100 is refused. Late deals show the badge. |
| `records.spec.ts` | 3 | Each record page shows its linked records. The organization page's timeline combines activities on its contacts and deals. |
| `activities.spec.ts` | 5 | Log an activity with a follow-up on a contact and on a deal. It appears newest first, and on the main contact's timeline too. Edit and delete it. Mark it done from the timeline. |
| `pipeline.spec.ts` | 4 | Drag a card to another column: its stage and probability change in the Deals table. Drag within a column, reload, and the order is kept. Drag to Won: the close date is today and the dashboard's figures change. Column and board totals change before the server answers. Add a deal in a column, and it starts at that stage. A failed save rolls back with a message, using a blocked route. |
| `dashboard.spec.ts` | 5, 6 | Displayed figures match `GET /api/dashboard`. Ticking a follow-up removes it, and Undo brings it back. A new follow-up appears. Stage changes appear in recent activity. Charts render. |
| `keyboard.spec.ts` | 8 | Add a record with the keyboard only. Move a card with Space and the arrow keys. Use "Move to…". Focus is visible at each step. |
| `quality.spec.ts` | 8 | Each screen shows its content within one second. A failed save, with the backend stopped or the route blocked, keeps the form and shows a message. Empty states show against an empty database. |
| `reset.spec.ts` | 2 | After changes, running the seed brings back the sample data counts. |

### Beyond the tests

- **Manual pass** (criterion 9): someone uses every section and action in Chrome, checking each screen by eye against the brand and `docs/mockups/d-chosen.html`, with DevTools open to catch console errors. What they find becomes a test, then a fix.
- **Offline check:** run the app with the network off, and confirm the fonts and every screen still load.
- **Restart check:** stop and start `npm run dev`, and confirm earlier changes are still there.
- **Contrast check:** measure every text and background pair in the tokens against WCAG AA (Q-2).
