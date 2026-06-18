# Troubleshooting

Quick reference for the errors you're most likely to hit. The two most common —
`Failed to fetch` and `EADDRINUSE` — are opposites: one means the server is
**down**, the other means it's **already up**.

---

## "Could not load from Jira: Failed to fetch"

**Meaning:** the browser couldn't reach the **local Node server** at
`127.0.0.1:8730`. This is *not* a Jira problem — the request never left your
machine.

**Cause:** the `node server.js` process isn't running (you closed its window, it
crashed, or it was never started).

**Fix:** start the server and leave its window open:

```bash
cd "Jira_Defect_Filters"
node server.js          # or double-click run.bat
```

Then reload the browser tab and click **↻ Load from Jira**.

> Distinguish from a real Jira error: those show as **`Jira 401: …`**,
> **`Jira 400: …`**, etc. — the server is up, but Jira rejected the request.

---

## "EADDRINUSE: address already in use 127.0.0.1:8730"

**Meaning:** a server is **already running** on port 8730. You tried to start a
second one. This is harmless.

**Fix:** you don't need a new server — just use the browser at
`http://127.0.0.1:8730` and click **Load from Jira**.

**If you want to restart it cleanly** (e.g. after changing `server.js`), find and
stop the existing one by PID:

```bash
netstat -ano | findstr :8730      # last column is the PID, e.g. 8824
taskkill /PID 8824 /F             # use the PID you saw
node server.js                    # now it's free
```

> Do **not** use `taskkill /IM node.exe /F` — that kills *every* Node process on
> the machine, not just this server.

---

## "Jira 401 Unauthorized" / "Jira 403 Forbidden"

**Meaning:** the server reached Jira, but authentication/permission failed.

**Fix:**
- Check `JIRA_TOKEN` in your `.env`. Personal Access Tokens expire — regenerate
  in Jira → Profile → Personal Access Tokens.
- Confirm you're on the corporate network / VPN.
- 403 specifically can also mean your account lacks permission on a project in the
  JQL, or (for bulk edit) lacks edit/transition rights on those tickets.

---

## "Jira 400" on search

**Meaning:** the JQL is invalid.

**Fix:** check the JQL box. Quote multi-word values, e.g.
`priority in ("P1 Blocker","P2 Critical")`. Click **Reset to default** to restore
a known-good query.

---

## Loading is very slow or times out

**Cause:** the query returns too many issues. A full multi-year bug history can
be tens of thousands of rows (a couple of minutes); 12 months is much faster.

**Fix:** narrow the JQL with a date range, e.g. `created >= -90d`, or keep the
default `created >= -52w`. If you genuinely need everything, just wait — the
server pages through it and the UI warns if anything was truncated.

---

## "⚠ Loaded N of M — counts are INCOMPLETE"

**Meaning:** the result hit the server's safety cap (60,000) — extremely unlikely
in practice.

**Fix:** narrow the JQL (add a date range). Counts shown are *not* the full
picture until this warning is gone.

---

## Bulk edit: some defects show "✗ SKIPPED" for a status change

**Not an error.** Status changes use Jira **workflow transitions**, which are only
valid from a ticket's *current* status. A ticket already in the target status (or
in a state with no path to it) is skipped and listed. Move those tickets through
the intermediate states first, or pick a transition the dropdown shows as
available for all of them.

---

## Bulk edit: "Field 'X' cannot be set, it is not on the appropriate screen"

**Meaning:** Jira's screen config for that project/issue type doesn't expose the
field for editing.

**Fix:** this is a Jira admin/screen-configuration matter, not the tool. The field
must be on the Edit screen for the project. Raise with your Jira admin.

---

## Bulk edit button doesn't appear

**Cause:** bulk edit only shows when (a) the **live backend** is running (not when
you opened the `.html` file directly or imported a CSV), and (b) the data has an
**Issue Key** column.

**Fix:** load via **↻ Load from Jira** through `node server.js`.

---

## Do I need Python?

**No.** This tool is built entirely on **Node.js** using only built-in modules.
There is no Python dependency and no `npm install`. Any recent Node.js works.

---

## Nothing opens / wrong file opens

The correct file is **`jira_defect_dashboard.html`**. Always reach the dashboard
via the server URL `http://127.0.0.1:8730`, not by opening the HTML file directly
(the file-open mode has no live Jira connection — it only supports CSV/JSON
import).
