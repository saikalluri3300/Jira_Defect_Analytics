# Skills / Slash Commands

> **Origin & initial ideas**
>
> - **The problem I set out to solve.** Every time the team needed to understand our
>   Jira defects — how many this month, by team, project, priority, OE Release — we
>   were exporting from Jira into Excel and rebuilding pivot tables by hand, every
>   single time. It was slow, repetitive, and error-prone.
> - **The core idea.** A single dashboard that pulls the data **live from Jira** and
>   does all the slicing (charts, breakdowns, cross-tabs, drill-down, CSV export)
>   instantly — so nobody has to touch Excel again for routine defect reporting.
> - **Make it useful for scrum masters too.** Beyond reporting, let them **bulk-edit**
>   tickets (labels, priority, status, fix version, OE Release, assigned team,
>   product area, assignee, and comments) straight back into Jira, instead of opening
>   issues one by one.
> - **Key design decision — zero-dependency Node.** The target machines block
>   `python.exe` under Application Control, but Node.js is permitted. So I built it on
>   Node using only built-in modules — no `npm install`, no external libraries,
>   nothing to get blocked or go stale. It runs with a double-click and needs no
>   admin rights.
> - **Keep it local and safe.** Everything runs on the user's own machine against
>   their own Jira token; nothing is hosted, and no data leaves the machine except to
>   our own Jira. A local proxy holds the token so it never reaches the browser.
> - **Built with Claude Code.** I described what I needed in plain English and
>   directed/tested it against our real Jira data, rather than hand-writing it.
> - **Where it grew.** It started as read-only reporting for Bugs, then gained bulk
>   edit, more filters (Assignee, Reporter, Test Type), bulk commenting, and adaptive
>   wording so it works for any issue type (Stories, Bugs, etc.), not just defects.

This project ships two **Claude Code slash commands** (a.k.a. "skills") that live in
`.claude/commands/`. They're convenience shortcuts for the two things you do most
often with this tool: **start the dashboard** and **run a live JQL search**.

They only work inside **Claude Code** (the CLI/IDE assistant) — type them at the
Claude Code prompt as `/dashboard` or `/search …`. They are *not* buttons in the web
dashboard itself.

---

## Available skills

| Command | What it does | Defined in |
|---------|--------------|-----------|
| `/dashboard` | Starts the local Node server (`node server.js`) and opens the dashboard on `http://127.0.0.1:8730`. | `.claude/commands/dashboard.md` |
| `/search <jql>` | Runs a JQL query through the live Jira proxy and summarises the result count and first few issues. Requires the server to be running. | `.claude/commands/search.md` |

---

### `/dashboard` — Start the dashboard

Starts the zero-dependency Node backend and serves the dashboard.

- Runs `node server.js` from the project root.
- Opens `http://127.0.0.1:8730` in your browser.
- Reuses `Defect_Creation_Bot/.env` for Jira auth **only if** no local `.env` exists
  (a local `.env` in this folder takes priority).
- Leave the process running; stopping it stops the dashboard.

**Usage**
```
/dashboard
```

> If you get `EADDRINUSE: 8730`, the server is already running — just open the
> browser at `http://127.0.0.1:8730`. See `TROUBLESHOOTING.md`.

---

### `/search <jql>` — Search Jira

Runs a JQL query against the live Jira proxy (`/api/search`) and reports the result
count plus the first few issue keys/summaries. **The server must already be running**
(start it with `/dashboard`).

**Usage**
```
/search <jql>
```

**Example**
```
/search project = AALDI AND status = Open AND labels = FinRepE2E
```

Under the hood it URL-encodes the JQL and calls
`http://127.0.0.1:8730/api/search?jql=<encoded>`, then summarises the response.

---

## How these skills work

Each skill is a plain Markdown file in `.claude/commands/`. The filename (minus
`.md`) becomes the command name — so `dashboard.md` → `/dashboard`. The file body is
the instruction Claude Code follows when you invoke it.

- `$ARGUMENTS` in a command file is replaced with whatever you type after the command
  (that's how `/search` receives its JQL).
- Fenced code blocks (e.g. the ```` ```bash ```` block in `dashboard.md`) are the
  concrete commands to run.

---

## Adding a new skill

1. Create a new file in `.claude/commands/`, e.g. `refresh.md`.
2. The filename becomes the command (`/refresh`).
3. Write, in plain English, what Claude should do; use `$ARGUMENTS` for any input.

**Example — a `/count-by` skill** (`.claude/commands/count-by.md`):
```markdown
# Count by field

Run the default JQL and report how many issues fall under each value of a field.
The server must be running (see /dashboard).

Take the field name from the arguments, call the live search, then group and count
the records by that field and show the top values.

Field: $ARGUMENTS
```

Invoke with, for example: `/count-by Assigned Team`.

---

## Notes

- These skills assume the local server is reachable at `127.0.0.1:8730` — change the
  port in `.env` (`DASHBOARD_PORT`) and update the command files if you move it.
- They're for **local, on-network use** (VPN + valid Jira token in `.env`). Nothing
  is sent anywhere except your own Jira instance.
- The commands are checked into `.claude/commands/`, so anyone who opens this project
  in Claude Code gets them automatically.
