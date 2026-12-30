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
| `npm test` | Runs every test: frontend unit tests (Vitest), backend tests (pytest), then end-to-end tests in Chrome (Playwright). It runs all three even when one fails, prints a summary, and exits with an error if any test failed. The end-to-end tests start their own copy of the app on ports 8100 and 5273, with their own database, so they never change your data. They need Google Chrome installed. |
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
- **Tests:** 50 Vitest, 93 pytest and 46 Playwright, all passing with `npm test`.
- **Checked beyond the tests:**
  - every screen by eye, with screenshots at 1440px and 1180px wide;
  - no console errors on any screen;
  - no network requests outside the computer, with the fonts bundled;
  - data still there after stopping and restarting `npm run dev`;
  - every text and control color pair measured against WCAG AA;
  - the Dashboard and Pipeline compared with `docs/mockups/d-chosen.png` in Chrome, on fresh sample data dated the same day as the mockup. Three fixes came out of it:
    - the revenue line is now straight between points, as in the mockup, so it no longer shoots up in sharp peaks;
    - the "Deals won and lost" axis stops at the highest count instead of running to 4;
    - the sample data lists Won and Lost deals newest first.

    The remaining differences are expected. The charts look sparser than in the mockup because the sample data has 12 closed deals, as the intent asks, where the mockup had 79. Long pipeline columns scroll on their own, as the spec says.

## Review findings (2026-12-30)

A review of the `mvp` branch against `docs/REVIEW.md` found these. All are fixed, each with a test unless noted, and `npm test` passes.

### Important

- [x] **I-1.** On the pipeline, dropping a card with Enter saves the move and also opens the deal page (`PipelinePage.tsx`). *Fixed:* Space alone drops; Enter does nothing while a card is moving (`keyboard.spec.ts`).
- [x] **I-2.** A failed "Log activity" save shows no message: the server's error names `deal_id`/`contact_id`, which aren't fields on the form (`activity.tsx`, `forms.tsx`). *Fixed:* a message for a field the form doesn't have goes at its foot and in a toast, and next to "On" in the activity dialog (`forms.test.tsx`).
- [x] **I-3.** The "moved to Won" toast appears before the server answers, so a failed move shows it next to the error (`PipelinePage.tsx`). *Fixed:* the toast waits for the server (`pipeline.spec.ts`).
- [x] **I-4.** Editing a deal's stage keeps a typed probability and close date, but spec 3.4 says it does the same as a move: the stage's default probability, and today's date for Won or Lost (`rules.update_deal`). *Fixed in the code, as the spec says:* the server ignores both, and the form shows the stage's values and locks them until saved (`test_deal_rules.py`, `deals.spec.ts`).
- [x] **I-5.** Q-3 is only partly done: the Funnel, Follow-ups and Recent activity panels have no add button, the three charts have no empty state, and the organization timeline has no add action. S-10 ("every column has an Add button") contradicts spec 4.8 (open columns only). *Fixed:* every empty panel and timeline has a button (`quality.spec.ts`). The spec now says Won and Lost have no Add button, and their empty columns invite a drop.
- [x] **I-6.** A number sent in a text field gives a 500 instead of a 422 (`schemas.py`). *Fixed* (`test_errors.py`).
- [x] **I-7.** A website saved without `https://` makes a broken link to `/organizations/acme.com` (`OrganizationPage.tsx`). *Fixed:* a bare domain links to `https://`, and any other scheme shows as text (`format.test.ts`, `organizations.spec.ts`).

### Smaller

- [x] **N-1.** The "Deals won and lost" axis has uneven last ticks when the top count is 5, 7, 10, 13… (`Dashboard.tsx`). *Fixed:* ticks are evenly spaced, 0, 4, 8, 12, 16 for 13 (`axis.test.ts`).
- [x] **N-2.** Undo on a follow-up fails silently when the save fails (`Dashboard.tsx`). *Fixed:* it says so. No test: it only adds a toast.
- [x] **N-3.** Two moves at once can leave two deals at the same position: the column is read before the transaction starts (`db.py`, `rules.py`). *Fixed:* every transaction starts with `BEGIN IMMEDIATE` (`test_errors.py` runs 8 moves at once).
- [x] **N-4.** A value or id too big for SQLite gives a 500 (`schemas.py`, routers). *Fixed:* values are capped at $10 trillion and ids at 2^53 − 1; an id in the address that can't exist is a 404 (`test_errors.py`).
- [x] **N-5.** Expected revenue rounds halves to even, and column totals can be a cent off the sum of their cards (`rules.py`, `pipeline.py`). *Fixed:* halves round up, and totals are the sum of their cards, in the backend and the board (`test_errors.py`, `pipeline.test.ts`).
- [x] **N-6.** A failed move restores a snapshot from before it, briefly undoing any move made since (`hooks.ts`). *Fixed:* only the failed card goes back, with its own probability (`pipeline.test.ts`).
- [x] **N-7.** Until `/meta` loads, "today" falls back to the UTC date (`PipelinePage.tsx`, `forms.tsx`, `activity.tsx`). *Fixed* (`format.test.ts`).
- [x] **N-8.** The API doesn't check the Host header, so DNS rebinding could in theory read the data. *Fixed:* only `localhost` and `127.0.0.1` are answered (`test_errors.py`).
- [x] **N-9.** Unknown API paths and methods don't use the one error shape (`{detail, fields}`). *Fixed* (`test_errors.py`).
- [x] **N-10.** Recharts isn't loaded only on the dashboard (plan, risk 10). *Fixed:* the Dashboard is its own chunk, checked with a build.
- [x] **N-11.** The move response's column order is ignored (plan, risk 1). *Fixed:* the server's order is applied when no other move is pending.
- [x] **N-12.** No end-to-end test sorts contacts or searches deals (spec 6). *Fixed* (`contacts.spec.ts`, `deals.spec.ts`).
- [x] **N-13.** The deals table search skips the value, probability, expected and close date columns (S-2). *Fixed:* search matches those columns as shown.
- [x] **N-14.** `AGENTS.md` points to `docs/BRAND.md`, which doesn't exist (Concern 1). *Fixed:* `AGENTS.md` points to the brand skill, and spec Concern 1 is settled.
- [x] **N-15.** The code has a few things the spec doesn't mention, and its file layout differs from the plan's. *Settled in the docs:* the additions are listed in spec 2.4, and the plan's file layout and test table match the code.

## Second review findings (2026-12-30)

A second review of the `mvp` branch against `docs/REVIEW.md` (bugs, security, spec and plan) found these. All are fixed, each with a test unless noted, and `npm test` passes.

### Important

- [x] **I-8.** Two pipeline moves at once lose the first move's callbacks: TanStack Query runs per-call `mutate()` handlers only for the latest call. The first move's toast never appears, a failed first move isn't put back or reported, and the pending-move counter stays above zero, so the server's column order is never applied again (`hooks.ts` `useMoveDeal`). *Fixed:* each move waits on its own promise (`mutateAsync`) (`pipeline.spec.ts`, which fails without the fix).
- [x] **I-9.** Ticking two dashboard follow-ups quickly does the same: the first one's "Marked done" toast is lost, and if its save fails, it comes back with no message (S-13) (`Dashboard.tsx` `FollowUps`). *Fixed:* each tick waits on its own promise, and a failure puts back only its own follow-up. The same change in `DealPage.tsx` for stage changes (`activities.spec.ts`, which fails without the fix).
- [x] **I-10.** A deal added straight at Won or Lost gets a close date 30 days ahead, because the add form always sends today + 30. It is left out of "Won this month" and the revenue chart (spec 3.4) (`forms.tsx`). *Fixed:* the add form suggests today for Won or Lost, and the date follows the stage until it's typed over (`deals.spec.ts`).

### Smaller

- [x] **N-16.** Editing a deal's stage to another open stage keeps a typed close date, but spec 3.4 says a stage change ignores it and locks the field (`rules.update_deal`, `forms.tsx`). *Fixed:* the server ignores it, and the form locks it on any stage change (`test_deal_rules.py`, `deals.spec.ts`).
- [x] **N-17.** The inline "Log activity" form shows errors only on Save, not when a field is left (spec 3.6) (`activity.tsx`). *Fixed* (`activities.spec.ts`).
- [x] **N-18.** Money fields accept commas anywhere: "1,2,3" is saved as $123 (`lib/schemas.ts`). *Fixed:* commas only between groups of three digits (`schemas.test.ts`).
- [x] **N-19.** Short money amounts round up to "$1000K" instead of "$1M", and "$1000" instead of "$1K" (`format.ts` `compactMoney`). *Fixed* (`format.test.ts`).
- [x] **N-20.** Text fields have no length limit: a 5 MB name is saved (`schemas.py`). *Fixed:* 10,000 characters at most, with a message (`test_validation.py`).
- [x] **N-21.** Win rate rounds halves to even: 12.5% shows as 12% (`routers/dashboard.py`). *Fixed* (`test_dashboard.py`).
- [x] **N-22.** `BEGIN IMMEDIATE` (`db.py`) is raw SQL, which `TECH_STACK.md` rules out, and the spec doesn't mention it. *Settled in the docs:* spec 3.3 names it and the PRAGMA as the only raw SQL, since Core has no construct for either.
- [x] **N-23.** "Add deal" on the contact page and "Clear search" on an empty search aren't listed in spec 2.4. *Settled in the docs.*
- [x] **N-24.** `.mcp.json` runs `@playwright/mcp@latest`, which isn't pinned to a version. *Fixed:* pinned to 0.0.88.
- [x] **N-25.** The plan says `activities.spec` logs an activity with a follow-up on a deal; it logs one without. *Fixed* (`activities.spec.ts`).

## Next

- **The manual pass (criterion 9).** Someone uses every section and action in Chrome the way a salesperson would, checking each screen by eye with the console open. Anything they find becomes a test, then a fix.
- **Windows and Linux.** The scripts avoid shell-specific syntax, but they've only been run on a Mac so far.
- **Open concerns.** The concerns at the top of `docs/spec.md` were built as the spec assumes them. Concern 1 is settled.
