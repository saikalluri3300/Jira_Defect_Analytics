#!/usr/bin/env node
/*
 * Jira Defect Analytics — local backend (Node.js, zero dependencies).
 *
 * Serves the dashboard HTML and proxies the Jira REST API so the browser never
 * sees the token and is not blocked by CORS. Reuses the SAME credentials as the
 * Defect_Creation_Bot (.env: JIRA_BASE_URL, JIRA_TOKEN) — by default it reads the
 * bot's .env if this folder doesn't have its own.
 *
 * Run:
 *     node server.js            // opens http://127.0.0.1:8730 in your browser
 *
 * Uses only Node built-ins (http, https, fs, path, url, child_process) so it
 * works on locked-down machines where Python / npm install are blocked.
 */
'use strict';
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');
const { exec } = require('child_process');

const HERE = __dirname;

/* ---------------- .env loader (local first, then Defect_Creation_Bot) ---------------- */
function loadEnv(file) {
  const env = {};
  try {
    const txt = fs.readFileSync(file, 'utf8');
    for (let line of txt.split(/\r?\n/)) {
      line = line.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq < 0) continue;
      let key = line.slice(0, eq).trim();
      let val = line.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      env[key] = val;
    }
  } catch (e) { /* file may not exist */ }
  return env;
}

const LOCAL_ENV = path.join(HERE, '.env');
const BOT_ENV = path.normalize(path.join(HERE, '..', 'Defect_Creation_Bot', '.env'));
const ENV = fs.existsSync(LOCAL_ENV) ? loadEnv(LOCAL_ENV) : loadEnv(BOT_ENV);

const JIRA_BASE_URL = (ENV.JIRA_BASE_URL || '').replace(/\/+$/, '');
const JIRA_TOKEN = ENV.JIRA_TOKEN || '';
// Custom-field ids are environment-specific — set them in .env (see .env.example).
// The placeholders below are only structural defaults; real ids come from .env.
const OE_RELEASE_FIELD_ID = ENV.OE_RELEASE_FIELD_ID || 'customfield_00000';
const ASSIGNED_TEAM_FIELD_ID = ENV.ASSIGNED_TEAM_FIELD_ID || 'customfield_00001';
const PRODUCT_AREA_FIELD_ID = ENV.PRODUCT_AREA_FIELD_ID || 'customfield_00002';
const PORT = parseInt(ENV.DASHBOARD_PORT || '8730', 10);

// Parse "KEY1:Name|KEY2:Name" into a clean project-key list for the default JQL.
const PROJECT_KEYS = (ENV.JIRA_PROJECT_KEYS || '')
  .split('|').map(p => p.split(':')[0].trim()).filter(Boolean);

// Default to a rolling 12-month window so the first load is fast and is exactly
// the data needed for per-month analysis. Remove the `created >= -52w` clause in
// the UI to pull the full history (all ~26k bugs, ~2 min).
const DEFAULT_JQL =
  (PROJECT_KEYS.length ? `project in (${PROJECT_KEYS.join(', ')}) AND ` : '') +
  'issuetype = Bug AND created >= -52w ORDER BY created DESC';

const FIELDS = [
  'summary', 'project', 'issuetype', 'priority', 'status', 'resolution',
  'labels', 'components', 'fixVersions', 'versions', 'created', 'resolutiondate',
  'assignee', 'reporter', OE_RELEASE_FIELD_ID,
  ASSIGNED_TEAM_FIELD_ID, PRODUCT_AREA_FIELD_ID,
];

const FRIENDLY = {
  summary: 'Summary', project: 'Project', issuetype: 'Issue Type',
  priority: 'Priority', status: 'Status', resolution: 'Resolution',
  labels: 'Labels', components: 'Components', fixVersions: 'Fix Version/s',
  versions: 'Affects Version/s', created: 'Created', resolutiondate: 'Resolved',
  assignee: 'Assignee', reporter: 'Reporter',
  [ASSIGNED_TEAM_FIELD_ID]: 'Assigned Team',
  [PRODUCT_AREA_FIELD_ID]: 'Product Area',
};

/* ---------------- HTTPS helper (Jira Server/DC, self-signed cert) ---------------- */
function jiraRequest(method, apiPath, body) {
  return new Promise((resolve, reject) => {
    const u = new URL(JIRA_BASE_URL + apiPath);
    const data = body ? Buffer.from(JSON.stringify(body)) : null;
    const opts = {
      method,
      hostname: u.hostname,
      port: u.port || 443,
      path: u.pathname + u.search,
      headers: {
        Authorization: `Bearer ${JIRA_TOKEN}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      rejectUnauthorized: false, // matches the bot's verify=False for the internal cert
      timeout: 60000,
    };
    if (data) opts.headers['Content-Length'] = data.length;
    const req = https.request(opts, (res) => {
      let chunks = '';
      res.setEncoding('utf8');
      res.on('data', (c) => (chunks += c));
      res.on('end', () => {
        if (res.statusCode >= 400) {
          reject(new Error(`Jira ${res.statusCode}: ${chunks.slice(0, 400)}`));
        } else if (!chunks.trim()) {
          resolve({}); // 204 No Content — PUT / transition success
        } else {
          try { resolve(JSON.parse(chunks)); }
          catch (e) { reject(new Error('Bad JSON from Jira: ' + e.message)); }
        }
      });
    });
    req.on('error', reject);
    req.on('timeout', () => req.destroy(new Error('Jira request timed out')));
    if (data) req.write(data);
    req.end();
  });
}

/* ---------------- field id -> display name (e.g. customfield_xxxxx -> OE Release) ---------------- */
let _fieldNames = null;
async function fieldNameMap() {
  if (_fieldNames) return _fieldNames;
  _fieldNames = {};
  try {
    const fields = await jiraRequest('GET', '/rest/api/2/field');
    for (const f of fields) _fieldNames[f.id] = f.name || f.id;
  } catch (e) {
    console.log('  (could not load field names: ' + e.message + ')');
  }
  return _fieldNames;
}

/* ---------------- normalize one issue into {Friendly Field: value|[values]} ---------------- */
function scalar(v) {
  if (v && typeof v === 'object') {
    return v.name || v.value || v.displayName || v.key || '';
  }
  return v;
}
function val(v) {
  if (v == null) return '';
  if (Array.isArray(v)) return v.map(scalar).filter((x) => x != null);
  return scalar(v);
}
function normalize(issue, names) {
  const f = issue.fields || {};
  const out = { 'Issue Key': issue.key || '' };
  for (const fid in f) {
    const raw = f[fid];
    if (raw == null || (Array.isArray(raw) && raw.length === 0) || raw === '') continue;
    const label = FRIENDLY[fid] || names[fid] || fid;
    // Project: show "Full Name (KEY)", e.g. "ITMP Australia ... (AALDI)".
    out[label] = fid === 'project'
      ? (raw.name && raw.key ? `${raw.name} (${raw.key})` : (raw.key || raw.name || val(raw)))
      : val(raw);
  }
  return out;
}

/* ---------------- paginated search ----------------
 * maxTotal is a guard against runaway pulls. It is set high enough to cover the
 * full bug history; if a query genuinely exceeds it we report `truncated` so the
 * UI can warn the user that counts are incomplete (never truncate silently). */
async function search(jql, maxTotal = 60000) {
  const names = await fieldNameMap();
  const issues = [];
  // Large page size minimizes sequential round-trips. Jira Server caps this at
  // jira.search.views.default.max (commonly 1000); it returns fewer if capped.
  let start = 0; const page = 1000; let total = 0;
  for (;;) {
    const data = await jiraRequest('POST', '/rest/api/2/search', {
      jql, startAt: start, maxResults: page, fields: FIELDS,
    });
    const batch = data.issues || [];
    issues.push(...batch);
    total = data.total || 0;
    start += batch.length;
    if (!batch.length || start >= total || start >= maxTotal) break;
  }
  return {
    records: issues.map((i) => normalize(i, names)),
    total, // the true grand total reported by Jira
    returned: issues.length,
    truncated: issues.length < total,
  };
}

/* ---------------- write helpers (bulk edit) ----------------
 * Field payload shapes mirror the Defect_Creation_Bot:
 *   priority  -> {name}            assignee -> {name} (null to unassign)
 *   labels    -> array of strings  fixVersions / OE Release -> array of {name}
 * Labels and fixVersions support add/remove via Jira's `update` verb so other
 * existing values are preserved; `replace` overwrites the whole field. */
const PRIORITY_FIELD = 'priority';

function splitValues(value) {
  if (Array.isArray(value)) return value.map((v) => String(v).trim()).filter(Boolean);
  return String(value || '').split(/[\n,]+/).map((v) => v.trim()).filter(Boolean);
}

// Returns {kind:'put', body} for field edits, or {kind:'transition', target} for status.
function buildEdit(field, op, value) {
  switch (field) {
    case 'labels': {
      const vals = splitValues(value);
      if (op === 'replace') return { kind: 'put', body: { fields: { labels: vals } } };
      const ops = vals.map((v) => (op === 'remove' ? { remove: v } : { add: v }));
      return { kind: 'put', body: { update: { labels: ops } } };
    }
    case 'priority':
      return { kind: 'put', body: { fields: { priority: { name: String(value).trim() } } } };
    case 'assignee': {
      const name = String(value || '').trim();
      return { kind: 'put', body: { fields: { assignee: name ? { name } : null } } };
    }
    case 'fixVersions': {
      const vals = splitValues(value);
      if (op === 'replace') {
        return { kind: 'put', body: { fields: { fixVersions: vals.map((name) => ({ name })) } } };
      }
      const ops = vals.map((name) => (op === 'remove' ? { remove: { name } } : { add: { name } }));
      return { kind: 'put', body: { update: { fixVersions: ops } } };
    }
    case 'oeRelease': {
      const vals = splitValues(value); // OE Release custom field is an array of {name}
      return { kind: 'put', body: { fields: { [OE_RELEASE_FIELD_ID]: vals.map((name) => ({ name })) } } };
    }
    case 'assignedTeam': {
      // single-select option field -> {value}; blank clears it
      const v = String(value || '').trim();
      return { kind: 'put', body: { fields: { [ASSIGNED_TEAM_FIELD_ID]: v ? { value: v } : null } } };
    }
    case 'productArea': {
      const v = String(value || '').trim();
      return { kind: 'put', body: { fields: { [PRODUCT_AREA_FIELD_ID]: v ? { value: v } : null } } };
    }
    case 'status':
      return { kind: 'transition', target: String(value).trim() };
    default:
      throw new Error('Unsupported field: ' + field);
  }
}

// Apply a status change by finding a transition matching the target (by transition
// name or destination status name, case-insensitive). Returns the chosen transition.
async function applyTransition(key, target) {
  const data = await jiraRequest('GET', `/rest/api/2/issue/${encodeURIComponent(key)}/transitions`);
  const t = (target || '').toLowerCase();
  const match = (data.transitions || []).find(
    (tr) => tr.name.toLowerCase() === t || (tr.to && tr.to.name && tr.to.name.toLowerCase() === t)
  );
  if (!match) {
    const avail = (data.transitions || []).map((tr) => `${tr.name}→${tr.to ? tr.to.name : '?'}`).join(', ');
    throw new Error(`no transition to "${target}" from current status (available: ${avail || 'none'})`);
  }
  await jiraRequest('POST', `/rest/api/2/issue/${encodeURIComponent(key)}/transitions`,
    { transition: { id: match.id } });
  return match.to ? match.to.name : match.name;
}

// Append one line per attempted edit to a local audit log (never leaves the machine).
function auditLog(entries) {
  const file = path.join(HERE, 'bulk_edit_audit.log');
  const lines = entries.map((e) => JSON.stringify(e)).join('\n') + '\n';
  try { fs.appendFileSync(file, lines); } catch (_) { /* best effort */ }
}

async function bulkEdit({ keys, field, op, value, stamp }) {
  const results = [];
  for (const key of keys) {
    try {
      const edit = buildEdit(field, op, value);
      let detail;
      if (edit.kind === 'transition') {
        detail = await applyTransition(key, edit.target);
        detail = `status → ${detail}`;
      } else {
        await jiraRequest('PUT', `/rest/api/2/issue/${encodeURIComponent(key)}`, edit.body);
        detail = 'updated';
      }
      results.push({ key, ok: true, detail });
    } catch (e) {
      results.push({ key, ok: false, error: e.message });
    }
  }
  auditLog(results.map((r) => ({
    at: stamp || '', field, op: op || '', value, key: r.key,
    ok: r.ok, detail: r.detail || r.error || '',
  })));
  return results;
}

/* ---------------- HTTP server ---------------- */
function readBody(req) {
  return new Promise((resolve, reject) => {
    let s = '';
    req.setEncoding('utf8');
    req.on('data', (c) => { s += c; if (s.length > 5e6) req.destroy(); });
    req.on('end', () => { try { resolve(s ? JSON.parse(s) : {}); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
}

function send(res, code, body, ctype = 'application/json') {
  const data = Buffer.isBuffer(body) ? body : Buffer.from(body);
  res.writeHead(code, { 'Content-Type': ctype, 'Content-Length': data.length });
  res.end(data);
}

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, `http://127.0.0.1:${PORT}`);
  try {
    if (u.pathname === '/' || u.pathname === '/index.html') {
      const html = fs.readFileSync(path.join(HERE, 'jira_defect_dashboard.html'));
      return send(res, 200, html, 'text/html; charset=utf-8');
    }
    if (u.pathname === '/api/config') {
      return send(res, 200, JSON.stringify({
        baseUrl: JIRA_BASE_URL,
        defaultJql: DEFAULT_JQL,
        projects: PROJECT_KEYS,
        connected: Boolean(JIRA_BASE_URL && JIRA_TOKEN),
      }));
    }
    if (u.pathname === '/api/search') {
      const jql = u.searchParams.get('jql') || DEFAULT_JQL;
      const t0 = Date.now();
      try {
        const { records, total, returned, truncated } = await search(jql);
        return send(res, 200, JSON.stringify({
          records, total, returned, truncated,
          elapsed: ((Date.now() - t0) / 1000).toFixed(1), jql,
        }));
      } catch (e) {
        return send(res, 502, JSON.stringify({ error: e.message }));
      }
    }
    // Common transitions across the selected issues (for the Status dropdown).
    if (u.pathname === '/api/transitions' && req.method === 'POST') {
      try {
        const { keys = [] } = await readBody(req);
        const sample = keys.slice(0, 25); // sample to keep it fast
        const counts = {};
        for (const key of sample) {
          const data = await jiraRequest('GET',
            `/rest/api/2/issue/${encodeURIComponent(key)}/transitions`);
          for (const tr of data.transitions || []) {
            const name = tr.to ? tr.to.name : tr.name;
            counts[name] = (counts[name] || 0) + 1;
          }
        }
        const transitions = Object.entries(counts)
          .map(([name, n]) => ({ name, available: n, of: sample.length }))
          .sort((a, b) => b.available - a.available);
        return send(res, 200, JSON.stringify({ transitions, sampled: sample.length }));
      } catch (e) {
        return send(res, 502, JSON.stringify({ error: e.message }));
      }
    }
    if (u.pathname === '/api/bulk-edit' && req.method === 'POST') {
      try {
        const body = await readBody(req);
        const { keys = [], field, op, value } = body;
        if (!keys.length) throw new Error('No issues selected');
        if (!field) throw new Error('No field specified');
        const results = await bulkEdit({ keys, field, op, value, stamp: body.stamp });
        const ok = results.filter((r) => r.ok).length;
        return send(res, 200, JSON.stringify({
          results, ok, failed: results.length - ok, total: results.length,
        }));
      } catch (e) {
        return send(res, 400, JSON.stringify({ error: e.message }));
      }
    }
    return send(res, 404, JSON.stringify({ error: 'not found' }));
  } catch (e) {
    return send(res, 500, JSON.stringify({ error: e.message }));
  }
});

function openBrowser(url) {
  const cmd = process.platform === 'win32' ? `start "" "${url}"`
    : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`;
  exec(cmd, () => {});
}

const url = `http://127.0.0.1:${PORT}/`;
if (!(JIRA_BASE_URL && JIRA_TOKEN)) {
  console.log('!! JIRA_BASE_URL / JIRA_TOKEN not found.');
  console.log('   Looked in: ' + LOCAL_ENV);
  console.log('          and: ' + BOT_ENV);
  console.log('   Add them to a .env, then re-run.');
}
server.listen(PORT, '127.0.0.1', () => {
  console.log(`Jira Defect Analytics running at ${url}`);
  console.log(`  Jira:        ${JIRA_BASE_URL || '(not set)'}`);
  console.log(`  Default JQL: ${DEFAULT_JQL}`);
  console.log('  Press Ctrl+C to stop.');
  setTimeout(() => openBrowser(url), 800);
});
