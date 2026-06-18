# Jira Defect Analytics

Interactive dashboard for analysing defects (Bugs) from Jira — counts by **month,
team, project, issue type, OE Release, labels, priority, status, assigned team,
product area** and any other field, with cross-tabs, drill-down, CSV export, and
**bulk editing** straight back into Jira.

It pulls data **live from Jira** through a tiny local Node.js backend, so what you
see in Jira is reflected here on demand. No data leaves your machine; the Jira
token stays server-side and is never exposed to the browser.

> The backend uses only Node.js **built-in modules** — there is **no `npm install`**
> and no third-party dependency. (It was built on Node rather than Python because
> the original target machine's Application Control policy blocked the local
> `python.exe`; Node was allowed. Any recent Node works.)

---

## Quick start

```bash
git clone https://github.com/saikalluri777/Jira-Defect-Analytics.git
cd Jira-Defect-Analytics
cp .env.example .env        # then edit .env with your Jira host, token, field ids
node server.js              # or double-click run.bat
```

Your browser opens at `http://127.0.0.1:8730`. Click **Load from Jira** (or edit
the JQL first). Press **↻ Refresh from Jira** any time to re-pull the latest.

---

## How to use it (step by step)

1. **Configure** — copy `.env.example` to `.env` and fill in your values (see
   *Configuration* below).
2. **Start the server** — double-click `run.bat`, or run `node server.js`. Leave
   that window open; closing it stops the dashboard.
   - If you see `EADDRINUSE`, a server is **already running** — skip to step 3.
3. **Open the dashboard** — it opens automatically, or browse to
   `http://127.0.0.1:8730`.
4. **Load data** — click **↻ Load from Jira**. The default pulls the last 12
   months. Edit the JQL box first to change the scope.
5. **Analyse** — use the four tabs:
   - **Overview** — defects per month, broken down by any field.
   - **Breakdown** — count by Project / Team / Priority / Status / OE Release /
     Labels / Assigned Team / Product Area / etc.
   - **Cross-tab** — a matrix of any two fields (e.g. Month × Project).
   - **Details** — the actual defect list, searchable, with Jira links.
6. **Filter** — left sidebar (month range + per-field checkboxes, each with a
   search box), or click any bar/row to filter by it. Every tab updates live.
7. **Export** — each table has a **⬇ Export (CSV)** button.
8. **Bulk edit** — in **Details**, tick defects, click **✎ Bulk edit selected**,
   choose a field, confirm. See *Bulk edit* below.
9. **Refresh** — after editing, click **↻ Refresh from Jira**.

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
| `DASHBOARD_PORT` | optional, defaults to `8730` |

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

(`PROJ1, PROJ2` come from `JIRA_PROJECT_KEYS`.) Defaults to the **last 12 months**
for a fast load. To pull the full history, delete the `AND created >= -52w` clause
in the JQL box. Override anytime (Ctrl+Enter to run). Examples:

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

- **Overview** — stacked monthly chart + top breakdowns (project, team, status, priority).
- **Breakdown** — count by any field; sortable, exportable.
- **Cross-tab** — heat-mapped matrix of any two fields (e.g. Month × Project).
- **Details** — the matching defects, searchable, with clickable Jira links, and
  checkboxes for bulk edit.

---

## Bulk edit

The **Details** tab has a checkbox per defect. Select any number (or “Select all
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

## Team mapping

“Team (from labels)” is derived from **labels**. By default each label is its own
team. Paste a `label=Team` mapping in the sidebar to group labels into real teams:

```
my-label=My Team
other-label=Another Team
```

(This is distinct from the **Assigned Team** custom field, which comes straight
from Jira.)

---

## Notes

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
