==============================================================================
  JIRA DEFECT ANALYTICS  -  Quick Start
  Strictly Confidential  -  Internal Use Only
==============================================================================

WHAT IT DOES
------------
An interactive dashboard for analysing Jira defects (Bugs):
  - How many defects per month, by team, project, issue type, OE Release,
    labels, priority, status, etc.
  - Cross-tabs (e.g. Month x Project), drill-down lists, CSV export.
  - Bulk edit selected defects (labels / priority / status / fix version /
    OE Release / assigned team / product area / assignee) straight back into
    Jira  -  for scrum masters.

Data is pulled LIVE from Jira on demand. Nothing leaves your machine; the
Jira token stays on the local server and is never sent to the browser.


HOW TO START
------------
1. Double-click  run.bat
   (or open a terminal here and run:  node server.js )

2. Your browser opens at  http://127.0.0.1:8730
   Leave the black terminal/command window OPEN  -  closing it stops the tool.

3. Click  "Load from Jira".  First load = last 12 months, about 20 seconds.


HOW TO USE
----------
- TABS:
    Overview   - defects per month, broken down by any field (stacked chart)
    Breakdown  - count by any field; sortable; export to CSV
    Cross-tab  - matrix of any two fields, e.g. Month x Project
    Details    - the actual defect list; search; clickable Jira links

- FILTER:    left sidebar = month range + per-field checkboxes.
             Or click any bar / row to filter by it. Everything updates live.

- CHANGE WHAT LOADS:  edit the JQL box at the top, then "Load from Jira".
    Default:  project in (PROJ1, PROJ2) AND issuetype = Bug
              AND created >= -52w ORDER BY created DESC
              (PROJ1/PROJ2 come from JIRA_PROJECT_KEYS in your .env)
    Full history:  delete the  "AND created >= -52w"  part.

- EXPORT:    every table has a  "Export (CSV)"  button.

- REFRESH:   click  "Refresh from Jira"  to re-pull the latest data.


BULK EDIT  (scrum master)
-------------------------
1. Go to the Details tab.
2. Tick the defects you want (or "Select all matching").
3. Click  "Bulk edit selected".
4. Choose the field (Labels / Priority / Status / Fix Version / OE Release /
   Assigned Team / Product Area /
   Assignee) and the value. Labels & versions support Add / Remove / Replace.
5. Confirm. You get a per-defect success/skip report.

   WARNING: this writes to LIVE Jira immediately. Only use if you are
   authorised to change these tickets. Every change is recorded locally in
   bulk_edit_audit.log (date, field, value, ticket, result).


CONFIGURATION
-------------
Copy  .env.example  to  .env  and fill in your values. The tool reads a local
.env in this folder. Nothing is hard-coded.

Keys:  JIRA_BASE_URL, JIRA_TOKEN, JIRA_PROJECT_KEYS,
       OE_RELEASE_FIELD_ID, ASSIGNED_TEAM_FIELD_ID, PRODUCT_AREA_FIELD_ID,
       DASHBOARD_PORT (optional, default 8730)

Find custom-field ids by calling  GET /rest/api/2/field  on your Jira and
searching the JSON for the field name (id looks like customfield_NNNNN).


COMMON PROBLEMS  (full list in TROUBLESHOOTING.md)
--------------------------------------------------
"Failed to fetch"
    The local server is not running. Start it (run.bat / node server.js).

"EADDRINUSE: address already in use 127.0.0.1:8730"
    A server is ALREADY running  -  you do not need a second one.
    Just use the browser at http://127.0.0.1:8730.
    To stop the old one:   netstat -ano | findstr :8730     (note the PID)
                           taskkill /PID <that-number> /F

"Jira 401 / 403"
    Token problem. Check JIRA_TOKEN in the .env (and that you're on VPN).

Loading is slow / times out
    You pulled too much. Add a date range to the JQL, e.g.  created >= -90d.

This tool uses Node.js only  -  you do NOT need Python.


REQUIREMENTS
------------
- Node.js (any recent version; tested on v24). No "npm install" needed.
- Network access to the Jira server (VPN if required).

==============================================================================
