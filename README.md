# Jira Defect Analytics

Interactive dashboard for analysing defects from Jira — Bugs by default, but any
mix of issue types (Story, Task, Epic, Test…) — counts by **month, team, project,
issue type, OE Release, labels, priority, status, assigned team, product area, root cause** and
any other field, with headline numbers, plain-English takeaways, a compare
heat-map, drill-down, CSV export, and **bulk editing** straight back into Jira.

Designed for everyone who looks at defects — scrum masters, BAs and product
owners — not just testers: pick what you want on a friendly welcome screen (no JQL
needed), click any bar to filter, and share via CSV or Print/PDF.

It pulls data **live from Jira** through a tiny local Node.js backend, so what you
see in Jira is reflected here on demand. No data leaves your machine; the Jira
token stays server-side and is never exposed to the browser.

> The backend uses only Node.js **built-in modules** — there is **no `npm install`**
> and no third-party dependency. (It was built on Node rather than Python because
> the original target machine's Application Control policy blocked the local
> `python.exe`; Node was allowed. Any recent Node works.)

---

## Tech stack

Deliberately minimal — **zero dependencies, no build step, no install beyond Node.js**.

| Layer | Technology |
|-------|-----------|
| **Backend** (`server.js`) | **Node.js**, using only built-in modules (`http`, `https`, `fs`, `path`, `url`, `child_process`). No third-party packages, no `npm install`, no `package.json` required. Serves the dashboard and proxies the Jira API so the token stays server-side. |
| **Frontend** (`jira_defect_dashboard.html`) | Single-file **HTML + CSS + vanilla JavaScript**. No frameworks (React/Vue/jQuery), no CDN libraries, no bundler. Charts (stacked monthly columns, resolution-progress lines, ranked bars, heat-mapped compare table) are hand-rolled inline SVG/CSS with hover tooltips; light and dark themes; the CSV/date parsers are plain JavaScript. |
| **Data source** | **Jira REST API v2** (`/rest/api/2/search`, `/field`, `/issue/{key}`, `/issue/{key}/transitions`, `/issue/{key}/comment`) over Bearer-token auth. Falls back to **CSV/JSON file import** when run without the backend. |
| **Config** | A plain **`.env`** file (custom lightweight parser) — Jira URL, token, and custom-field IDs. |
| **Launcher** | **`run.bat`** (Windows) — double-click to start `node server.js`. |

**Why so bare-bones:** the target machine's Application Control policy blocks `python.exe`, but Node.js is allowed. Sticking to Node built-ins with no install step means it runs on locked-down corporate machines, and colleagues only need Node.js itself — nothing else.

---

## Quick start

```bash
git clone https://github.com/saikalluri3300/Jira_Defect_Analytics.git
cd Jira_Defect_Analytics
cp .env.example .env        # then edit .env with your Jira host, token, field ids
node server.js              # or double-click run.bat
```

Open `http://127.0.0.1:8730`. On the welcome screen choose projects, issue types
and how far back to look, then click **Load from Jira**. Press **↻ Refresh from
Jira** any time to re-pull the latest (your filters are kept).

---

## How to use it (step by step)

1. **Configure** — copy `.env.example` to `.env` and fill in your values (see
   *Configuration* below).
2. **Start the server** — double-click `run.bat`, or run `node server.js`. Leave
   that window open; closing it stops the dashboard.
   - If you see `EADDRINUSE`, a server is **already running** — skip to step 3.
3. **Open the dashboard** — it opens automatically, or browse to
   `http://127.0.0.1:8730`.
4. **Choose what to load** (welcome screen) — no JQL required:
   - **Projects** — tick one or both.
   - **Issue types** — tick any combination: Bug, Story, Task, Sub-Task, Epic,
     Test, Bundle, Portfolio Epic. **Bugs only** and **Select all** are one click.
     “Select all” applies no issue-type restriction, so it also includes types
     not listed (e.g. Impediment).
   - **How far back** — 4 weeks … 2 years, or all time (slow; a warning appears
     when the choice is large).
   - The generated JQL is previewed live. Need something unusual? Open
     **Advanced: write my own JQL** (Ctrl+Enter loads).
   Then click **↻ Load from Jira**. A progress window shows elapsed time and has a
   **Cancel** button; large loads can take a few minutes.
5. **Analyse** — use the four tabs:
   - **Overview** — headline cards (total, still open, latest complete month vs
     previous, average per month, average age of open), **Key takeaways** in plain
     English, monthly chart (split by any field, with a table view), resolution
     progress by month created, and top contributors.
   - **Breakdown** — count by Project / Team / Priority / Status / OE Release /
     Labels / Assigned Team / Product Area / Root Cause / etc.
   - **Compare** — heat-map of any two fields (e.g. Team × Priority); click a
     cell to jump to those defects.
   - **Defect list** — the actual tickets: sortable, searchable, paged, with
     coloured priority/status, age, and Jira links.
6. **Filter** — left panel (period + per-field checkboxes, each with a search box,
   plus a “Find a filter” box), the **3 / 6 / 12 mo / All** buttons, the
   **Open / Closed** switch, or just click any bar/row. Active filters appear as
   removable chips; every tab updates live.
   **Pick the graph that suits you** — every chart has a **View as** menu, and
   the choice is remembered in your browser:

   | Where | Options |
   |-------|---------|
   | Overview › monthly chart | Stacked columns · 100% share · Lines · Stacked area · Table |
   | Overview › created vs closed | Lines · Side-by-side columns · Table |
   | Overview › by project / team / status / priority | Bars · Columns · Donut · Table (each panel is independent) |
   | Breakdown | Bars · Columns · Donut (chart above the full table) · Table only |
   | Compare | Heat-map · Stacked bars · 100% stacked bars |

   Clicking a bar, slice or segment filters the dashboard, whichever view you use.
   Donuts and stacked views show the 6–7 largest values in distinct colours and
   fold the rest into grey “Other”; the same value keeps the same colour as filters change.
7. **Change what's loaded** — click **⚙ Change search** (top right of the
   dashboard, or the link under the summary line). You return to the welcome
   screen with your previous choices intact — tick different issue types,
   projects or dates and load again. **← Back to my dashboard** returns without
   reloading.
8. **Export / share** — each table has a **⬇ Export (CSV)** button; **🖨 Print**
   gives a clean PDF-ready page. The ☀/◐ button in the header switches
   light/dark; **? Help** explains how to read the dashboard.
9. **Bulk edit** — in **Defect list**, tick defects, click **✎ Bulk edit
   selected**, choose a field, confirm. See *Bulk edit* below.
10. **Refresh** — after editing, click **↻ Refresh from Jira**.

> Stuck? See [TROUBLESHOOTING.md](TROUBLESHOOTING.md).

---

## Configuration

All configuration is via a `.env` file in the project root (copy `.env.example`).
Nothing is hard-coded — the tool works against any Jira Server / Data Center
instance.

| Key | Purpose |
|-----|---------|
| `JIRA_BASE_URL` | your Jira base URL, e.g. `https://your-jira-host` |
| `JIRA_TOKEN` | a Personal Access Token (Bearer auth) |
| `JIRA_PROJECT_KEYS` | `KEY1:Name\|KEY2:Name` — used to build the default JQL |
| `OE_RELEASE_FIELD_ID` | custom field id for OE Release (e.g. `customfield_xxxxx`) |
| `ASSIGNED_TEAM_FIELD_ID` | optional — custom field id for Assigned Team |
| `PRODUCT_AREA_FIELD_ID` | optional — custom field id for Product Area |
| `ROOT_CAUSE_FIELD_ID` | optional — custom field id for Root Cause; if blank, the server finds the field by its name ("Root Cause") |
| `DASHBOARD_PORT` | optional, defaults to `8730` |
| `JIRA_CA_FILE` | optional — path to your company CA `.pem` to enforce TLS verification |

**Finding your custom-field ids:** call `GET /rest/api/2/field` on your Jira
instance and search the JSON for the field name; the `id` looks like
`customfield_NNNNN`. Set the relevant ones in `.env`.

> The backend also falls back to an `.env` in a sibling `../Defect_Creation_Bot/`
> folder if no local `.env` exists — useful only if you happen to have that tool.
> For a standalone checkout, just use a local `.env`.

---

## Default query

```
project in (PROJ1, PROJ2) AND issuetype = Bug AND created >= -52w ORDER BY created DESC
```

(`PROJ1, PROJ2` come from `JIRA_PROJECT_KEYS`.) This is what the welcome screen
produces with its defaults: both projects, **Bug** only, **last 12 months** — a
fast load. Change the tick-boxes to search other issue types or dates, e.g.
Bug + Story gives `issuetype in (Bug, Story)`. For anything the options can't
express, use **Advanced: write my own JQL** (Ctrl+Enter to run). Examples:

```sql
project = PROJ1 AND labels = my-team AND created >= -90d
issuetype = Bug AND priority in ("P1 Blocker","P2 Critical") AND status != Done
```

---

## How it works

- `server.js` — serves the dashboard and proxies `POST /rest/api/2/search`
  (paginated). It resolves custom-field ids to friendly names (so the OE Release
  field shows as **OE Release**) and flattens Jira objects to plain values.
  Endpoints: `/api/config`, `/api/search?jql=…`, `/api/transitions` (read-only),
  `/api/bulk-edit` (writes).
- `jira_defect_dashboard.html` — the UI. On load it calls `/api/config`; if a
  backend is present it shows the live JQL panel, otherwise it falls back to
  manual CSV/JSON file drop (works as a standalone file with no server).

---

## Tabs

- **Overview** — headline cards, key takeaways, stacked monthly chart, resolution
  progress by month created, and ranked top lists (project, team, status, priority).
  Click any row to filter.
- **Breakdown** — count by any field; sortable, exportable.
- **Compare** — heat-mapped matrix of any two fields (e.g. Team × Priority), with
  a swap button; click a cell to see those defects.
- **Defect list** — the matching defects: sortable, searchable, paged, clickable
  Jira links, and checkboxes for bulk edit. Includes a **Root Cause** column
  (also in the CSV export).

**Root Cause.** Available as a sidebar filter, a Breakdown / Compare / monthly-chart
dimension (e.g. Root Cause × Team) and a Defect-list column. The server locates the
field by its name ("Root Cause") on first load — set `ROOT_CAUSE_FIELD_ID` only if
your Jira names it differently. It is read-only in the dashboard (not a bulk-edit
field).

**Definitions.** *Open* = no resolution set yet; *Closed* = a resolution exists
(Fixed, Won't Fix, Duplicate, Descoped…). The **resolution progress** chart is by
month *created* — “of the defects raised in each month, how many are closed
now” — because only defects created in the loaded period are fetched. The
“latest month” card uses the last *complete* month, so a half-finished month
doesn't look like a collapse.

---

## Bulk edit

The **Defect list** tab has a checkbox per defect. Select any number (or “Select all
matching” to grab the whole filtered set), then **✎ Bulk edit selected**. Choose
the field at edit time:

| Field | Behaviour |
|-------|-----------|
| **Labels** | Add / Remove (preserves other labels) or Replace all. Comma-separated. |
| **Priority** | Pick from the priorities seen in the data; set on all selected. |
| **Status** | Workflow **transition**. The dropdown shows transitions valid for the selection; defects where the target isn’t reachable from their current status are **skipped and listed** (not failed silently). |
| **Fix Version/s** | Add / Remove / Replace. Version must already exist in the project. |
| **OE Release** | Sets the configured OE Release custom field. |
| **Assigned Team** | Single-select; pick an existing value or type one (blank = clear). |
| **Product Area** | Single-select; pick an existing value or type one (blank = clear). |
| **Assignee** | Jira username (blank = unassign). |
| **Add comment** | Posts the same comment to every selected defect (one per issue). Free-form multi-line text. |

Every run shows a per-defect ✓/✗ result and is appended to **`bulk_edit_audit.log`**
(local, git-ignored) with timestamp, field, value, key, and outcome.

**Safety:**
- Writes go to **live Jira** under the token in `.env` — there is no separate
  login, so the editor inherits that token’s permissions. Only run the server if
  you’re authorised to change these tickets.
- Every apply requires an explicit confirmation showing the exact change and count.
- Bulk edit only appears when the **live backend** is running (not in file-import
  mode) and the data has an Issue Key column.
- After editing, click **↻ Refresh from Jira** to see updated values.

---

## Notes

- **Large queries.** Jira refuses to page past 10,000 results (“Search limit
  exceeded”). The backend works around this by continuing in date windows and
  de-duplicating by issue key, so queries matching more than 10,000 issues still
  load. A hard safety cap of 60,000 issues applies; if it is hit, a banner says
  how many were loaded out of the total. Prefer a shorter period for speed.
- Multi-value fields (Labels, Components, Team): a defect with several values is
  counted once per value, so those totals can exceed the defect count. The
  Breakdown tab flags this.
- Without the backend (opening the `.html` directly), only manual file import is
  available — use Jira's **Export → Excel CSV** and drop the file in.

---

## Security

- **No credentials are committed.** `.env` (and any `*.log`) are git-ignored.
  Configure your own via `.env.example`.
- All data is fetched and processed locally; nothing is sent anywhere except your
  own Jira instance.
- Custom-field ids and project keys are environment-specific and read from `.env`,
  not hard-coded.
- **Run it on your own machine, with your own token.** The server listens on
  `127.0.0.1` only and uses the single token from `.env` for every request —
  there is no login screen. Anyone who can open `http://127.0.0.1:8730` on the
  same computer (for example another user on a shared server or VDI) acts with
  that token, including bulk-edit rights. So: each person runs their own copy
  with their own Personal Access Token, and don't host it on a shared machine.
- **Browser-based attacks are blocked.** The server rejects requests whose `Host`
  or `Origin` isn't `127.0.0.1`/`localhost` on the dashboard port (stops DNS
  rebinding and cross-site requests from other web pages), accepts only
  JSON `POST`s, validates every issue key / field / operation, caps request size
  (2 MB) and bulk edits (2,000 issues per run), and sends no-framing/no-sniff
  headers.
- **TLS to Jira.** By default the certificate check is relaxed so that internal
  corporate CAs work out of the box. To enforce verification, set
  `JIRA_CA_FILE=C:\path\to\your-company-ca.pem` in `.env`.
- **Audit trail.** Every bulk edit writes a "batch start", one line per issue and
  a "batch end" to `bulk_edit_audit.log`, stamped with the **server** time (so it
  can't be altered from the browser) and the caller's address. A run that is
  interrupted still leaves its start record behind.
- **CSV exports** prefix cells that start with `= + - @` with an apostrophe so a
  summary such as `=HYPERLINK(...)` can't run as a formula when opened in Excel.

---

## Printing and accessibility

- **Print** (toolbar button, or Ctrl+P) hides the filter panel and controls and
  always prints in light colours — even if you are in dark mode — with charts
  scaled to the page. Choose *Landscape* for the widest charts.
- **Keyboard:** Tab/Shift+Tab to move; ←/→ switches tabs; Enter/Space activates
  cards, takeaways and column headings; Esc closes dialogs (focus returns to
  where you were). Every chart has a *Table* view in its **View as** menu as a
  screen-reader-friendly alternative.
- **Dark mode** (◐ button) is remembered per browser. The layout works down to
  phone width (tabs scroll sideways).
- Known limit: the heat-map cells in **Compare** are mouse-only; use the
  **Bars** or **Table** view there for keyboard use.

---

## Project files

| File | Purpose |
|------|---------|
| `server.js` | Local Node backend: serves the dashboard, proxies Jira, bulk edit |
| `jira_defect_dashboard.html` | The whole UI (single file, no dependencies) |
| `run.bat` | Windows double-click launcher |
| `.env.example` | Config template — copy to `.env` (never commit `.env`) |
| `README.md` | This document (technical overview) |
| `TEAM_SETUP_AND_USAGE_GUIDE.txt` | Step-by-step install and usage guide to hand to colleagues |
| `TROUBLESHOOTING.md` | Common errors and fixes |
| `SKILLS.md`, `.claude/commands/` | Optional Claude Code shortcuts (`/dashboard`, `/search`) |
| `bulk_edit_audit.log` | Created at run time; local record of bulk edits (git-ignored) |
