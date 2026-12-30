# Spec: the Accountable MVP

This spec turns `docs/intent.md` into requirements and a design that can be built. The intent decides *what* and *why*; this document decides *how*. Where the two disagree, the intent wins and this spec should be fixed. Look and feel follow the brand skill (`.claude/skills/brand`), and the stack follows `docs/TECH_STACK.md`. The chosen visual direction is `docs/mockups/d-chosen.html` (screenshot beside it). It combines the frame and dashboard of Mockup B, the pipeline board of Mockup C, and a funnel that tapers. Section 4 describes it. Where the mockup and this text differ, this text wins.

## Concerns

These need a decision or awareness before building. Each one says what this spec assumes until someone decides otherwise.

1. **`docs/BRAND.md` no longer exists.** The brand now lives only in the brand skill (`.claude/skills/brand/SKILL.md`). *Settled:* the skill is the source of truth, and `AGENTS.md` points to it.
2. **The brand's alert and information colors fail contrast with white text.** Raspberry `#EF476F` on white text measures 3.6:1 and Cerulean `#118AB2` 4.0:1, both below the 4.5:1 that the intent's "readable contrast" needs for normal text. Sea Green and Marigold are 1.9:1 and 1.6:1 on white, as the brand already warns. *Assumed:* the brand colors are used as given for fills, large text and chart marks, and darker text shades are added for small text (see *Color tokens*). All of them pass 4.5:1.
3. **Six pipeline stages, five brand accents.** The brand orders its accents for three to five items side by side, and Raspberry also means "alert". *Assumed:* stage colors follow meaning rather than the brand's order. Won is Sea Green and Lost is a muted slate. Raspberry is kept for late deals, overdue follow-ups and deleting, so it always means "look at this".
4. **"No internet connection" rules out loading fonts from Google Fonts at run time.** *Assumed:* the three typefaces are bundled with the app through the `@fontsource` npm packages, so they come from Google Fonts at install time only.
5. **"One documented command" needs installs first.** A fresh checkout needs Node, uv and the npm packages before `npm run dev` can work, and that isn't something a non-technical person can be expected to know. *Assumed:* the documented line is `npm install` followed by `npm run dev`, and `npm run dev` runs `uv sync` itself. Node 24+ and uv must be installed once beforehand, and `docs/STATUS.md` explains how on each OS. If "one command" is meant literally, a `npm start` that does both is the fallback; note that `&&` doesn't work in Windows PowerShell 5.
6. **Sample data gets older.** It is spread over "the past 12 months" counted from the day it is seeded. A month later, the dashboard's last month is empty and the late deals are later still. *Assumed:* that's acceptable, and `npm run seed` brings it back to today.
7. **A deal's organization is required when it's created, but deleting the organization leaves the deal without one.** *Assumed:* the organization is required on the add form. On the edit form it can be changed but not cleared, unless the deal already has none, in which case it may stay empty.
8. **The funnel needs to know how far each deal got.** "How much value reaches each stage" can't be answered from the current stage alone, because a Lost deal may have reached Negotiation first. *Assumed:* every stage change is stored, and a deal counts as having reached every stage up to the furthest one it was ever in. The sample data includes this history.
9. **Stage-change entries in timelines aren't ordinary activities.** The intent's activity types are note, call and email. *Assumed:* stage changes are kept in their own table. They show in deal and organization timelines and in recent activity, and they can't be edited or deleted. They go when their deal is deleted.
10. **What counts as "coming up".** *Assumed:* the dashboard shows every overdue follow-up, plus the ones due in the next 14 days. Follow-ups later than that show only in their timeline.
11. **"Today" and time zones.** *Assumed:* "today" is the local date of the computer it runs on. The backend and the browser are on the same machine, so they agree.
12. **"Under a second" is checked against the sample data only.** All the data is loaded into each table and searched and sorted in the browser, which is fast at this size but won't scale to thousands of records. That suits a single-user MVP. Paging on the server belongs to the later, multi-user intent.
13. **No migrations.** The database is created from the table definitions when the file is new. *Assumed:* a schema change during the MVP is handled with `npm run seed`, which deletes the data. Alembic arrives with Supabase.
14. **Two things in the chosen mockups were left out or bent.** Mockup B had a search box in the page header that searched everything. Search across all records isn't in the intent, so it's left out. Each table keeps its own search (S-2). Mockup C's Won and Lost columns have a dashed outline, and the brand says panels have no outline. *Assumed:* that's a deliberate exception, so closed stages look different from open ones at a glance. The outline is decoration only (1.3:1 against the page): each column's dot and name identify the stage.

## 1. Scope

**In:** the five sections (Dashboard, Organizations, Contacts, Deals, Pipeline), the four record types, activities and follow-ups, stage history, sample data, the three npm commands, and the tests.

**Out** (as in the intent): sign-in and several users, dark mode, phone layouts, AI, integrations, other currencies, reports beyond the dashboard, tags and custom fields, editable stages, import and export.

## 2. Requirements

IDs are for traceability. "Must" is required for the MVP.

### 2.1 Records and rules

| ID | Requirement |
|---|---|
| R-1 | Organization: name (required), website, industry, notes. |
| R-2 | Contact: name (required), email, phone, job title, organization (optional), status: `lead`, `qualified` or `customer` (required, default `lead`). |
| R-3 | Deal: name (required), organization (required on create, see Concern 7), main contact (optional), stage, value in USD (required, ≥ 0), probability 0–100 (whole percent), close date (optional, the add form suggests 30 days from today). |
| R-4 | Activity: type (`note`, `call`, `email`), exactly one of contact or deal, description (required), occurred at (date and time, default now), follow-up date (optional), done (default no). |
| R-5 | Each stage has a default probability: New 5, Qualified 20, Proposal 40, Negotiation 70, Won 100, Lost 0. A new deal takes its stage's default. |
| R-6 | When a deal's stage changes, its probability becomes the new stage's default. A probability set by hand is kept until the next stage change. Moving within a column changes nothing but the order. |
| R-7 | When a deal moves to Won or Lost, its close date becomes today. It can still be edited afterwards. Moving it back to an open stage leaves the close date as it is. |
| R-8 | Every stage change, from any screen, records an entry "Moved from {old} to {new}" with its date and time. |
| R-9 | A deal is **late** when its stage is open (New to Negotiation) and its close date is before today. |
| R-10 | A follow-up is **overdue** when it isn't done and its date is before today, and **upcoming** when it isn't done and its date is from today to 14 days ahead. |
| R-11 | Expected revenue of a deal = value × probability ÷ 100. "Open pipeline" means deals in New to Negotiation. |
| R-12 | Contact emails are compared without regard to case and surrounding spaces. No two contacts share one. |
| R-13 | Deleting an organization keeps its contacts and deals, which are left with no organization. |
| R-14 | Deleting a contact keeps the deals it's the main contact of, which are left with no main contact. It deletes the activities logged on the contact. |
| R-15 | Deleting a deal deletes its activities and its stage history. |
| R-16 | An activity on a deal also shows on the timeline of the deal's *current* main contact. |

### 2.2 Screens and actions

| ID | Requirement |
|---|---|
| S-1 | A left sidebar (see 4.4) links to the five sections. The app opens on the Dashboard. Every page has its own URL, so refresh and the back button work. |
| S-2 | Each of the Organizations, Contacts and Deals tables has a search box that matches any visible text column, headings that sort when clicked (again to reverse), an Add button, and Edit and Delete on each row. Clicking a row opens the record. |
| S-3 | Contacts can be filtered by status: All, Lead, Qualified, Customer. The filter and search work together. |
| S-4 | The Deals table shows name, organization, main contact, stage, value, probability, expected revenue and close date. Late deals carry a "Late" badge. |
| S-5 | Organization page: details, its contacts, its deals, and one timeline combining activities on its contacts and deals with its deals' stage changes. |
| S-6 | Contact page: details, a link to its organization, its deals as main contact, and a timeline of its activities plus activities on those deals. |
| S-7 | Deal page: details (with the Late badge when late), links to organization and main contact, and a timeline of its activities and stage changes. The stage can be changed here too. |
| S-8 | Timelines are newest first. From a contact or deal page you can log an activity. Each activity in a timeline can be edited, deleted and, if it has a follow-up, marked done or not done. |
| S-9 | Pipeline: six columns, New to Lost. Each column shows its deal count, total value and expected revenue. The board header shows total value and expected revenue of open deals. Figures update the moment a card moves. |
| S-10 | A card shows deal name, organization, value, probability, close date and the main contact's initials, and a Late badge when late. Cards can be dragged to any position in any column and stay there after a refresh. Every open column (New to Negotiation) has an Add button that creates a deal at that stage, placed at the top. Won and Lost have none: a deal gets there by being closed (4.8). |
| S-11 | The Dashboard has: headline figures, a line chart, a bar chart, a funnel, follow-ups (overdue and upcoming, each with a checkbox that marks it done) and recent activity. See 4.5. |
| S-12 | Deleting anything asks first, in a dialog that names the record and says what happens to linked records, with numbers (for example "Its 3 contacts and 2 deals will be kept, with no organization."). |
| S-13 | Form errors show under their field in plain words. A save that fails (server error, app not running) keeps the form open with what was typed and shows a message saying so. Nothing fails silently. |

### 2.3 Quality

| ID | Requirement |
|---|---|
| Q-1 | With the sample data, each screen shows its content and responds to actions in under a second on a normal laptop. |
| Q-2 | Everything works from the keyboard, the pipeline included, with a visible focus ring. Text meets WCAG AA contrast (4.5:1, or 3:1 for large text and UI shapes). |
| Q-3 | Empty tables, timelines, columns and dashboard panels show a short line and a button to add the first record. Empty Won and Lost columns invite a drop instead, as they have no Add button (S-10). |
| Q-4 | Data survives a refresh and a restart. `npm run seed` replaces it with fresh sample data. |
| Q-5 | No errors in the browser console during normal use. |
| Q-6 | Runs on Mac, Linux and Windows, offline. |

### 2.4 Small additions

Built along the way and kept, because each makes an action above easier without adding scope:

- A "Page not found" screen for unknown addresses, with a link to the Dashboard.
- On an organization page, "Add contact" and "Add deal" on its linked lists (filled in with the organization), and "Log activity" on its empty timeline.
- On a contact page, "Add deal" on its "Deals as main contact" list (filled in with the contact and their organization).
- A "Clear search" button on a table whose search finds nothing.
- An "Open deal" item in each card's "Move to…" menu.
- The Contacts status filter is kept in the address (`?status=`), and each filter shows its count.
- Deleting an activity asks first, saying "This can't be undone."
- A website saved without `https://` links to `https://` plus what was typed. One with any other scheme is shown as plain text, not a link.
- `npm run typecheck` type-checks the frontend.

## 3. Technical design

### 3.1 Layout of the repo

```
package.json            root scripts; workspaces: ["frontend", "e2e"]
pyproject.toml, uv.lock backend dependencies (root, per TECH_STACK)
backend/
  accountable/
    main.py             FastAPI app, routers, error handlers
    db.py               engine, metadata, tables, create-if-new
    schemas.py          Pydantic models for requests and responses
    rules.py            stage defaults, move logic, late/overdue, today()
    queries.py          shared reads: list rows, timelines, follow-ups
    errors.py           the one error shape and plain-word messages
    routers/            organizations, contacts, deals, activities, pipeline, dashboard
    seed.py             sample data; `python -m accountable.seed`
  tests/                pytest
frontend/
  src/
    api/                fetch client and TanStack Query hooks
    components/         shared UI (DataTable, Dialog, Field, Badge, Money, Timeline…)
    pages/              Dashboard, Organizations, Contacts, Deals, Pipeline, record pages
    styles/             tokens.css, base.css
  vite.config.ts        /api proxied to the backend
e2e/                    Playwright tests and config (their database is in e2e/.tmp/)
data/                   accountable.db (git-ignored)
```

### 3.2 Libraries

Popular, well-supported choices, as the stack asks.

| Need | Library |
|---|---|
| API | FastAPI, Pydantic v2, Uvicorn |
| Database | SQLAlchemy Core 2 on SQLite (`sqlite3` built in) |
| Email check | `email-validator` (through Pydantic `EmailStr`) |
| Routing | React Router |
| Server data and caching | TanStack Query |
| Tables | TanStack Table (search, sort) |
| Charts | Recharts |
| Drag and drop | dnd-kit (`@dnd-kit/core`, `@dnd-kit/sortable`), which has keyboard support built in |
| Forms | React Hook Form with Zod |
| Dialogs, menus, toasts | Radix UI primitives (accessible, unstyled) |
| Icons | lucide-react |
| Fonts | `@fontsource/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource/jetbrains-mono` |
| Dates | date-fns |
| Running both servers | concurrently |
| Tests | Vitest + Testing Library, pytest + FastAPI TestClient, Playwright Test |

Styling is plain CSS with custom properties: `tokens.css`, `base.css` and `app.css`. No CSS framework is needed for this amount of UI.

### 3.3 Data model

All ids are integers. Times are stored in ISO 8601, local time. Money is stored in whole cents as an integer, so there's no rounding drift.

**organizations**: `id`, `name` (not null), `website`, `industry`, `notes`, `created_at`, `updated_at`

**contacts**: `id`, `name` (not null), `email` (unique when not null, stored lower-cased and trimmed), `phone`, `job_title`, `organization_id` → organizations (`ON DELETE SET NULL`), `status` (`lead|qualified|customer`), `created_at`, `updated_at`

**deals**: `id`, `name` (not null), `organization_id` → organizations (`SET NULL`), `main_contact_id` → contacts (`SET NULL`), `stage` (`new|qualified|proposal|negotiation|won|lost`), `position` (integer, order within its column), `value_cents` (≥ 0), `probability` (0–100), `close_date` (date), `created_at`, `updated_at`

**activities**: `id`, `type` (`note|call|email`), `contact_id` → contacts (`CASCADE`), `deal_id` → deals (`CASCADE`), check: exactly one of the two is set, `description` (not null), `occurred_at`, `follow_up_date` (date), `done` (bool, default false), `created_at`, `updated_at`

**stage_changes**: `id`, `deal_id` → deals (`CASCADE`), `from_stage` (null for the creation), `to_stage`, `changed_at`

SQLite foreign keys are switched on for every connection (`PRAGMA foreign_keys=ON`), so the database applies R-13 to R-15 on its own. Every write transaction starts with `BEGIN IMMEDIATE`, so two moves at once can't read a column before the other has renumbered it. These two statements are the only raw SQL: SQLAlchemy Core has no construct for either. Indexes on every foreign key, on `(stage, position)` and on `follow_up_date`.

The database file is `data/accountable.db` by default, or whatever `ACCOUNTABLE_DB` names. Tests point it at a temporary file. When the file is new, the tables are created and the sample data loaded.

### 3.4 Business logic (backend, `rules.py`)

- **Create deal:** probability = stage default unless given, position = top of its column (all others in the column move down one), and a `stage_changes` row with `from_stage` null.
- **Move deal** (`POST /api/deals/{id}/move` with `stage` and `index`): in one transaction, remove the deal from its column, insert it at `index` in the target column, and renumber both columns `0..n-1`. If the stage changed: set the stage default probability, set close date to today for Won or Lost, and add a `stage_changes` row. The response is the updated deal and the new order of both columns.
- **Edit deal** with a new stage (from the form or the deal page) does the same as a move to the top of the new column. A probability or close date sent with the new stage is ignored, so the form shows the values the stage brings and locks those two fields until it is saved. Editing the probability by hand without changing stage just saves it.
- **Create deal at Won or Lost** with no close date sets it to today, as a move there would. The add form suggests a close date 30 days ahead for an open stage and today for Won or Lost, and follows the stage until the date is typed over.
- **Furthest stage reached** = the highest of the current stage and every `to_stage` in its history, in the order New < Qualified < Proposal < Negotiation < Won. Lost doesn't count as a stage reached.
- **Late** and **overdue** are worked out when they're read, never stored.

### 3.5 API

JSON under `/api`. Errors use one shape: `{"detail": "...", "fields": {"email": "Another contact already uses this email."}}`.

| Method and path | Purpose |
|---|---|
| `GET/POST /organizations`, `GET/PATCH/DELETE /organizations/{id}` | The `GET` of one adds `contacts`, `deals`, `timeline` and `delete_impact` (counts). |
| `GET/POST /contacts`, `GET/PATCH/DELETE /contacts/{id}` | List accepts `?status=`. Each row includes its organization's name. The `GET` of one adds `deals`, `timeline` and `delete_impact`. |
| `GET/POST /deals`, `GET/PATCH/DELETE /deals/{id}` | Rows include organization and contact names, `expected_revenue_cents` and `late`. The `GET` of one adds `timeline` and `delete_impact`. |
| `POST /deals/{id}/move` | Body `{stage, index}`. See 3.4. |
| `GET /pipeline` | The six columns in order, with cards and each column's count, value and expected revenue, plus open totals. |
| `POST /activities`, `PATCH/DELETE /activities/{id}` | `PATCH` also sets `done`. |
| `GET /dashboard` | Everything the dashboard shows, in one request (see 4.5). |
| `GET /meta` | Stages with their default probabilities, statuses, today's date, and the number of overdue follow-ups with the oldest date (for the sidebar reminder). |

Timeline items carry a `kind` (`activity` or `stage_change`) so the frontend draws them differently. Status codes: 201 for create, 204 for delete, 404 for unknown ids (including an id in the address that isn't a number or is too large to exist), 422 for validation (with `fields`), and 409 for a duplicate email (also with `fields`). Unknown addresses (404) and methods (405) use the same shape, with empty `fields`. Numbers are capped where a browser can still hold them exactly: ids at 2^53 − 1, and a deal's value at $10 trillion. Text fields take at most 10,000 characters. The API only answers requests addressed to `localhost` or `127.0.0.1`.

Validation lives in Pydantic on the backend, which is the authority, and the same rules are repeated in Zod on the frontend for instant feedback. Text is trimmed, and a name made only of spaces counts as blank. A money amount may use commas only between groups of three digits ("48,200", not "1,2,3").

### 3.6 Frontend behavior

- **Data:** TanStack Query caches each list. After any change, every cached query is marked stale, because most changes show on several screens (lists, record pages, pipeline, dashboard, the sidebar reminder). Only what is on screen is fetched again.
- **Pipeline moves are optimistic:** the card and all the totals move at once in the cache, then the server call runs. When it answers, its column order is taken as the truth. If it fails, that card goes back (other moves made meanwhile stay) and a message says the move wasn't saved. The "moved to Won" message waits for the server.
- **Keyboard on the pipeline:** Tab to a card, Space to pick it up, arrow keys to move it within and across columns, Space to drop, Escape to cancel, with screen-reader announcements from dnd-kit. Enter on a card opens the deal, but does nothing while the card is being moved. Each card also has a "Move to…" menu as a simpler route.
- **Tables:** search and sort happen in the browser (Concern 12). Rows can be reached with Tab. Enter opens the record. Edit and Delete are real buttons.
- **Forms:** add and edit happen in a dialog over the current page. Focus goes to the first field and returns to the button that opened it. Errors appear when a field is left and when Save is pressed. Server field errors are shown in the same place.
- **Messages:** short toasts for success ("Deal saved") and failure ("Couldn't save the deal. Check that Accountable is still running, then try again."). Failure toasts stay until dismissed.

### 3.7 Commands

| Command | Does |
|---|---|
| `npm run dev` | `uv sync`, then runs the backend (Uvicorn, port 8000) and Vite (port 5173) together with `concurrently`, and prints the address to open. |
| `npm test` | Vitest, then `uv run pytest`, then `playwright test`. Fails if any of them fails. |
| `npm run seed` | Deletes and recreates the database with fresh sample data. Asks no questions. |

The e2e tests start their own backend and frontend on ports 8100 and 5273 against a temporary database, using Playwright's `webServer` option and `channel: "chrome"`.

"Today" comes from one function, `rules.today()`, which is the computer's date unless `ACCOUNTABLE_TODAY=YYYY-MM-DD` is set. Only the tests set it, so their late deals, overdue follow-ups and monthly figures are the same on any day. `npm run seed` drops and recreates the tables in place, so it works while the app is running.

## 4. Visual design

### 4.1 Principles

Calm, dense and clear, like a good financial tool. A Midnight sidebar frames the app; inside it, Midnight ink on a pale sea-mist page, white rounded panels without outlines, color used for meaning (stage, status, alert) rather than decoration. Numbers are set in JetBrains Mono so columns line up. No gradients, no single-edge borders, no top rules.

### 4.2 Color tokens

| Token | Value | Use |
|---|---|---|
| `--page` | `#F0F4F5` | page background |
| `--panel` | `#FFFFFF` | panels, cards, dialogs |
| `--ink` | `#073B4C` Midnight | text, icons |
| `--ink-muted` | `#4A6872` | secondary text, axis labels (5.4:1 on page) |
| `--line` | `#E1E9EB` | table row dividers, chart grid |
| `--sea-green` | `#06D6A0` | primary buttons (Midnight text), Won, customer status fill |
| `--sea-green-text` | `#047857` | Sea Green as small text on light (5.5:1) |
| `--marigold` | `#FFC145` | Proposal, lead status fill, secondary chart series |
| `--marigold-text` | `#8A5A00` | Marigold as small text (5.9:1) |
| `--coral` | `#F78C6B` | Negotiation, third chart series |
| `--coral-text` | `#B03A1E` | Coral as small text (6.1:1) |
| `--cerulean` | `#118AB2` | Qualified, info, focus ring, links on fills ≥ 18px |
| `--cerulean-text` | `#0E7596` | links and small info text (5.3:1) |
| `--raspberry` | `#EF476F` | late, overdue, delete: fills and icons |
| `--raspberry-text` | `#C8264F` | alert text, delete buttons with white text (5.5:1) |
| `--sea-mist` | `#CDD8DB` | New stage, neutral chips |
| `--slate` | `#5B7A85` | Lost stage |

Light tints (the color at about 15% on white) are used behind badges, with the `-text` shade as the label. Each pair passes 4.5:1. Cerulean's tint is a little lighter (`#E4F3F8`) for that reason.

Form fields are controls, not panels, so they have a 1px `#78919A` outline (3.3:1), which WCAG asks of a control's edge.

**Stages:** New `--sea-mist`, Qualified `--cerulean`, Proposal `--marigold`, Negotiation `--coral`, Won `--sea-green`, Lost `--slate`. On cards and column heads this shows as a colored dot and chip, never a colored edge.

**Statuses:** Lead marigold, Qualified cerulean, Customer sea green.

### 4.3 Type

| Role | Font | Size and weight |
|---|---|---|
| Page title | Instrument Sans | 28px / 600 |
| Section and panel title | Instrument Sans | 17px / 600 |
| Body, table cells, forms | Instrument Sans | 14px / 400 |
| Small labels, badges | Instrument Sans | 12px / 500 |
| Headline figures | JetBrains Mono | 32px / 500 |
| Money, percentages, dates in tables and cards | JetBrains Mono | 13px / 400, tabular |
| Tagline under the wordmark, empty-state lines | Instrument Serif | 18px italic |

### 4.4 Layout and shared pieces

- **Frame:** a fixed Midnight (`--ink`) sidebar, 232px wide and full height. It holds:
  - the Accountable wordmark in white, with a small Sea Green mark;
  - the tagline "Sales, kept in order" in Instrument Serif, in Sea Mist;
  - the five sections with icons, in Sea Mist (8.3:1). The current section is a Sea Green rounded rectangle (10px radius) with Midnight text (6.4:1);
  - at the bottom, a small reminder card on a faint Sea Mist tint (8% opacity): "2 follow-ups overdue", with the date of the oldest. It's hidden when nothing is overdue, and clicking it opens the Dashboard.
  
  The content area sits on the page background with 24–28px padding. It holds a page header (title and, on the Dashboard, today's date on the left; main actions on the right) above the page's panels. Designed for 1280–1920px wide.
- **Panels and cards:** white, 12px radius (cards 10px), 20–24px padding, a very soft shadow (`0 1px 2px rgba(7,59,76,.06)`) to lift them off the page with no outline.
- **Buttons:** primary Sea Green with Midnight text; secondary white with Midnight text; delete Raspberry text shade with white text. 36px high, 8px radius.
- **Focus:** a 2px Cerulean ring with 2px offset on everything focusable.
- **Badges:** pill, tint background, `-text` label. "Late" and "Overdue" use Raspberry with a clock icon, so color isn't the only signal.
- **Money:** always with its currency: `$48,200` in tables and cards, with "(USD)" in column headings and figure labels, and compact `$1.2M` only on chart axes. Percentages as `40%`. Dates as `Mar 12, 2026`.
- **Empty states:** a small line icon, one line in Instrument Serif ("No deals in Proposal yet."), and the Add button.
- **Copy:** short labels in plain business English. "Add deal", "Log activity", "Mark done", "Delete contact?". No exclamation marks.

### 4.5 Dashboard

Two columns: a main column that flexes, and a 372px rail on the right, with 20px gaps. Below 1280px the rail moves under the main column. Header actions: "Log activity" (secondary) and "Add deal" (primary).

**Main column, top to bottom:**

1. **Headline figures:** one white panel holding four figures side by side, separated by space only (no dividers): Open pipeline (USD), Expected revenue (USD), Won this month (USD, with the number of deals), Win rate over the last 12 months (won ÷ won and lost, by close date). Each has a small label, the figure in JetBrains Mono 28px, and one muted line under it.
2. **Revenue won** (full width of the column): revenue won per month for the last 12 months, by close date. A Sea Green line with white dots over a flat Sea Green tint at 12% (a solid fill, no gradient), with the latest value labeled at the end of the line. Hovering shows a white tooltip with month, revenue and number of deals.
3. Two panels side by side:
   - **Pipeline by stage:** one horizontal stacked bar of open value by stage in the stage colors, with a list below of each stage's count, value and expected revenue. Clicking a stage opens the Pipeline.
   - **Funnel:** a funnel drawn top down. It's five stacked trapezoids, New to Won, centered on one axis, each in its stage color with a 4px gap between. Each trapezoid's top edge is as wide as its stage's value, and its bottom edge as wide as the next stage's value, so the shape narrows continuously. Won ends in a short spout. A narrow stage is never drawn under 44px wide, so it stays visible. Labels sit to the right of each band: the stage name (600), the value in full in JetBrains Mono, and the share of New. The value is the total value of the deals created in the last 12 months that reached that stage (Concern 8). Drawn as SVG.
4. **Deals won and lost** (full width of the column): a bar chart per month for 12 months, won in Sea Green and lost in slate, side by side, with a legend top right.

**Rail, top to bottom:**

1. **Follow-ups:** the panel head shows "N overdue" as a Raspberry badge and "N upcoming" as a neutral chip. Overdue items come first, then upcoming ones by date. Each row: a checkbox (labelled "Mark done" for screen readers), the type icon, the description (cut off with an ellipsis if long), the linked contact or deal with its kind, and on the right the date, with an "Overdue" badge above it when overdue. Ticking the checkbox takes the row off the list straight away, with an Undo in the toast.
2. **Recent activity:** the last 12 activities and stage changes, newest first, each linking to its record. Stage changes are one quieter line with two stage dots.

Charts follow the dataviz skill when built: no 3D, light grid, direct labels where they fit, the same stage colors everywhere.

### 4.6 Tables

One shared `DataTable`: a toolbar (search box with a search icon, filter chips for Contacts, the count of rows shown, Add button on the right) above a white panel holding the table. Headings show a sort arrow when sorted. Rows are 44px, divided by `--line`, highlighted on hover and focus. Edit and Delete sit at the right of each row as icon buttons with labels for screen readers.

### 4.7 Record pages

A header panel with the name, key facts as chips (stage, status, value, Late), and Edit and Delete. Below, two columns: on the left (5 of 12) details and linked records as compact lists; on the right (7 of 12) the timeline, with "Log activity" at its top on contact and deal pages: type chooser (Note, Call, Email), description, date and time, optional follow-up date.

Timeline items: a type icon in a small tinted circle on a thin vertical line, the description, the date, and the record it came from when it differs from the page (for example "on deal Website rebuild"). Stage changes are one quieter line with two stage dots: "Moved from Proposal to Negotiation". A follow-up shows its date with a Done checkbox, and is Raspberry when overdue.

### 4.8 Pipeline

**Header**, in one row:
- the title on the left;
- a white summary panel in the middle, with:
  - a thin stacked bar of open value by stage;
  - below it, each open stage's dot, name and compact value;
  - on the right, the open totals: value and expected revenue, both USD;
- "Add deal" on the right.

**Board:** six columns side by side:
- New to Negotiation share the width equally, with a minimum of 176px each. Won and Lost are fixed at 184px.
- The four open columns are rounded areas (14px radius) slightly darker than the page (`#E6EDEF`). Won and Lost have no fill and a 2px dashed Sea Mist outline instead (Concern 14), so closed deals look set apart.
- Each column head shows the stage dot, name and count, then the total value and, for open stages, the expected revenue.
- Open columns end with a "+ Add deal" button on a translucent white background.
- Columns scroll on their own when long. When the window is too narrow for the minimum widths, the board scrolls sideways.

**Cards** (white, 10px radius, soft shadow; no shadow in Won and Lost), top to bottom:
1. the deal name (600) and the organization (muted);
2. the value in mono on the left, the probability on the right;
3. a small round avatar with the main contact's initials (empty when there's none), then the close date. The date turns Raspberry when the deal is late;
4. the Late badge on its own line, when late.

While dragging, the card lifts with a stronger shadow, and a dashed Cerulean placeholder shows where it will land.

## 5. Sample data

`seed.py` builds the data from fixed lists and a fixed random seed, so every reset gives the same records with dates relative to today:

- 15 organizations across at least six industries (software, manufacturing, retail, healthcare, logistics, professional services), with believable names, websites and notes. None of them is a real company.
- 40 contacts: about 15 leads, 10 qualified, 15 customers, almost all at an organization and 3 without one. Unique emails on the organization's domain.
- 30 deals between $3,000 and $250,000: at least 3 in each open stage, about 8 won and 4 lost with close dates spread over the past 12 months, open deals closing over the next 4 months, and 3 open deals late. Each has a plausible stage history leading to its current stage, and a few Lost ones reached Negotiation first.
- 80 activities spread over the past 12 months, mixing notes, calls and emails on contacts and deals: about 6 follow-ups overdue, 6 due in the next 14 days, and a dozen already done.

## 6. Testing

| Level | Covers |
|---|---|
| pytest | Validation rules; probability defaults and the hand-set rule; Won and Lost setting the close date; move and reorder, including renumbering; stage history; delete rules R-13 to R-15; late and overdue; the dashboard figures against a small known data set; seed counts and spread. Each test uses a fresh temporary database. |
| Vitest | Money, date and percent formatting; Zod schemas; table search and sort; pipeline total recalculation after an optimistic move; empty states. |
| Playwright | One path per success criterion: start and land on the dashboard; add, search, sort, edit and delete in each table and check the result after a reload; delete dialogs say the right thing; contact status filter; drag a card across columns and within a column and reload; drag to Won and check probability, close date and dashboard; log an activity with a follow-up and mark it done from the dashboard; keyboard-only add and move; each screen visible within one second; no console errors on any screen. |

The manual pass in success criterion 9 is still needed after all of this passes.

## 7. Traceability to the success criteria

| Criterion | Covered by |
|---|---|
| 1 Start and land on the dashboard with data | 3.7, 5, S-1 |
| 2 Tables, persistence, delete, validation, reset | S-2, S-12, S-13, R-12 to R-15, Q-4 |
| 3 Status filter, linked records, combined timeline | S-3, S-5 to S-7 |
| 4 Pipeline drag, probability, close date, order, totals, late | R-5 to R-9, S-9, S-10, 3.4 |
| 5 Activities, timelines, follow-ups | R-8, R-10, R-16, S-8, S-11 |
| 6 Dashboard figures match | 4.5, pytest dashboard tests |
| 7 Brand and a stunning dashboard | 4, 4.5, `docs/mockups/d-chosen.html` |
| 8 Speed, keyboard, empty states, no silent failures | Q-1 to Q-3, S-13 |
| 9 Used end to end by a person | 6 (manual pass) |
