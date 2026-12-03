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
`http://127.0.0.1:8730`.

**If you want to restart it cleanly** (e.g. after editing `.env` or `server.js`),
find and stop the existing one by PID:

```bash
netstat -ano | findstr :8730      # last column is the PID, e.g. 8824
taskkill /PID 8824 /F             # use the PID you saw
node server.js                    # now it's free
```

> Do **not** use `taskkill /IM node.exe /F` — that kills *every* Node process on
> the machine, not just this server.

---

## "Jira did not accept the access token" / "Jira 401" / "Jira 403"

**Meaning:** the server reached Jira, but authentication/permission failed.

**Fix:**
- Check `JIRA_TOKEN` in your `.env`. Personal Access Tokens expire — regenerate
  in Jira → Profile → Personal Access Tokens, update `.env`, then **restart the
  server** (`.env` is read at start-up).
- Confirm you're on the corporate network / VPN.
- 403 can also mean your account lacks permission on a project in the search,
  or (for bulk edit) lacks edit/transition rights on those tickets.

---

## "Forbidden" / the page loads but nothing works

The server only accepts requests addressed to `127.0.0.1` or `localhost` on the
dashboard port (a protection against malicious web pages). Open it exactly as
`http://127.0.0.1:8730`. If you changed `DASHBOARD_PORT`, use that port. Opening
through another host name, a tunnel or a reverse proxy is blocked on purpose.

---

## "Jira 400" on search

**Meaning:** the JQL is invalid (only possible via *Advanced: write my own JQL*).

**Fix:** quote multi-word values, e.g. `priority in ("P1 Blocker","P2 Critical")`,
or click **Reset to defaults** on the welcome screen and use the tick-boxes.

---

## "No issues matched your search"

The search was valid but returned nothing. Tick more issue types or projects, or
widen the time range (**⚙ Change search**).

---

## Loading is very slow or times out

**Cause:** the search returns a lot of issues. Tens of thousands of rows can take
a minute or more (Jira is the slow part); 12 months is much faster.

**Fix:** pick a shorter time range on the welcome screen. Searches over Jira's
10,000-result limit are fetched automatically in several steps — just wait.

---

## "⚠ Loaded N of M — counts are INCOMPLETE"

**Meaning:** the result hit the server's safety cap (60,000 issues).

**Fix:** narrow the search (shorter time range, fewer projects/issue types).
Counts are *not* the full picture until this warning is gone.

---

## Bulk edit: some issues show "✗ SKIPPED" for a status change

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

## Bulk edit button doesn't appear / "too many issues"

**Cause:** bulk edit only shows when (a) the **live backend** is running (not when
you opened the `.html` file directly or imported a CSV), and (b) the data has an
**Issue Key** column. A single run is limited to 2,000 issues.

**Fix:** load via **↻ Load from Jira** through `node server.js`; for more than
2,000 issues, edit in batches.

---

## Do I need Python?

**No.** This tool is built entirely on **Node.js** using only built-in modules.
There is no Python dependency and no `npm install`. Any recent Node.js works.

---

## Nothing opens / wrong file opens

Always reach the dashboard via the server URL `http://127.0.0.1:8730`, not by
opening `jira_defect_dashboard.html` directly (the file-open mode has no live Jira
connection — it only supports CSV/JSON import).
