#!/usr/bin/env node
// Software factory CLI: the single writer for docs/factory/board.json and
// docs/factory/activity.jsonl. No dependencies (Node >= 18).
//
//   node scripts/factory.mjs add --title "..." [--desc "..."] [--accept "a; b"] [--phase P1] [--depends T-001,T-002]
//   node scripts/factory.mjs move <id> <status> [--owner developer] [--note "..."]
//   node scripts/factory.mjs note <id> "text" [--by tester]
//   node scripts/factory.mjs list [--status testing]
//   node scripts/factory.mjs show <id>
//   node scripts/factory.mjs serve [--port 4400]      live dashboard
//   node scripts/factory.mjs hook                     (stdin: Claude Code hook JSON)

import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'docs', 'factory');
const BOARD = path.join(DIR, 'board.json');
const ACTIVITY = path.join(DIR, 'activity.jsonl');
const LOCK = path.join(DIR, '.lock');

export const STATUSES = ['backlog', 'in_progress', 'testing', 'rework', 'blocked', 'done'];

// ---------- storage ----------

function sleep(ms) { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); }

function withLock(fn) {
  fs.mkdirSync(DIR, { recursive: true });
  for (let i = 0; ; i++) {
    try { fs.mkdirSync(LOCK); break; } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      // stale lock (> 10 s) from a crashed process
      try { if (Date.now() - fs.statSync(LOCK).mtimeMs > 10_000) fs.rmdirSync(LOCK); } catch {}
      if (i > 200) throw new Error('factory: could not acquire lock');
      sleep(25);
    }
  }
  try { return fn(); } finally { try { fs.rmdirSync(LOCK); } catch {} }
}

function readBoard() {
  try { return JSON.parse(fs.readFileSync(BOARD, 'utf8')); }
  catch { return { project: 'next-gen-banking-experience', nextId: 1, tasks: [] }; }
}

function writeBoard(board) {
  board.updatedAt = new Date().toISOString();
  const tmp = BOARD + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(board, null, 2) + '\n');
  fs.renameSync(tmp, BOARD);
}

function appendActivity(evt) {
  fs.mkdirSync(DIR, { recursive: true });
  fs.appendFileSync(ACTIVITY, JSON.stringify({ ts: new Date().toISOString(), ...evt }) + '\n');
}

function readActivity(limit = 200) {
  let lines = [];
  try { lines = fs.readFileSync(ACTIVITY, 'utf8').trim().split('\n').filter(Boolean); } catch {}
  return lines.slice(-limit).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
}

// ---------- args ----------

function parseArgs(argv) {
  const pos = []; const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) { const k = a.slice(2); const v = argv[i + 1]?.startsWith('--') || argv[i + 1] === undefined ? true : argv[++i]; opts[k] = v; }
    else pos.push(a);
  }
  return { pos, opts };
}

const actor = (opts) => (typeof opts.by === 'string' && opts.by) || process.env.FACTORY_ACTOR || 'orchestrator';
const truncate = (s, n) => (s && s.length > n ? s.slice(0, n - 1) + '…' : s);

function findTask(board, id) {
  const t = board.tasks.find((x) => x.id === id);
  if (!t) { console.error(`factory: no task ${id}`); process.exit(1); }
  return t;
}

// ---------- commands ----------

function cmdAdd(opts) {
  if (!opts.title || opts.title === true) { console.error('factory add: --title is required'); process.exit(1); }
  const task = withLock(() => {
    const board = readBoard();
    const id = `T-${String(board.nextId++).padStart(3, '0')}`;
    const now = new Date().toISOString();
    const t = {
      id, title: opts.title, description: opts.desc === true ? '' : opts.desc || '',
      acceptance: typeof opts.accept === 'string' ? opts.accept.split(';').map((s) => s.trim()).filter(Boolean) : [],
      phase: typeof opts.phase === 'string' ? opts.phase : null,
      dependsOn: typeof opts.depends === 'string' ? opts.depends.split(',').map((s) => s.trim()) : [],
      status: 'backlog', owner: null, attempts: 0, createdAt: now, updatedAt: now,
      history: [{ ts: now, by: actor(opts), status: 'backlog', note: 'created' }],
    };
    board.tasks.push(t); writeBoard(board);
    appendActivity({ agent: actor(opts), kind: 'task', task: id, msg: `created: ${t.title}` });
    return t;
  });
  console.log(task.id);
}

function cmdMove(pos, opts) {
  const [id, status] = pos;
  if (!STATUSES.includes(status)) { console.error(`factory move: status must be one of ${STATUSES.join(', ')}`); process.exit(1); }
  withLock(() => {
    const board = readBoard(); const t = findTask(board, id);
    const now = new Date().toISOString();
    if (status === 'in_progress' && t.status !== 'in_progress') t.attempts += 1;
    t.status = status; t.updatedAt = now;
    if (typeof opts.owner === 'string') t.owner = opts.owner;
    const note = typeof opts.note === 'string' ? opts.note : '';
    t.history.push({ ts: now, by: actor(opts), status, note });
    writeBoard(board);
    appendActivity({ agent: actor(opts), kind: 'task', task: id, msg: `→ ${status}${note ? ': ' + truncate(note, 300) : ''}` });
  });
  console.log(`${id} → ${status}`);
}

function cmdNote(pos, opts) {
  const [id, ...rest] = pos; const text = rest.join(' ');
  withLock(() => {
    const board = readBoard(); const t = findTask(board, id);
    const now = new Date().toISOString();
    t.history.push({ ts: now, by: actor(opts), status: t.status, note: text }); t.updatedAt = now;
    writeBoard(board);
    appendActivity({ agent: actor(opts), kind: 'note', task: id, msg: truncate(text, 300) });
  });
}

function cmdList(opts) {
  const board = readBoard();
  const rows = board.tasks.filter((t) => !opts.status || t.status === opts.status);
  for (const t of rows) console.log(`${t.id}  ${t.status.padEnd(11)} ${(t.owner || '-').padEnd(10)} ${t.title}`);
  if (!rows.length) console.log('(no tasks)');
}

function cmdShow(pos) { console.log(JSON.stringify(findTask(readBoard(), pos[0]), null, 2)); }

// Hook entry point: records agent activity. Must never fail the tool call.
function cmdHook() {
  let raw = '';
  try { raw = fs.readFileSync(0, 'utf8'); } catch {}
  try {
    const h = JSON.parse(raw || '{}');
    const agent = h.agent_type || 'main';
    const ev = h.hook_event_name;
    const ti = h.tool_input || {};
    let msg = null; let kind = 'tool';
    if (ev === 'SubagentStart') { kind = 'agent-start'; msg = `${h.agent_type} started`; }
    else if (ev === 'SubagentStop') { kind = 'agent-stop'; msg = `${h.agent_type} finished: ${truncate((h.last_assistant_message || '').replace(/\s+/g, ' '), 240)}`; }
    else if (ev === 'PostToolUse') {
      if (h.tool_name === 'Bash') {
        if (/scripts\/factory\.mjs/.test(ti.command || '')) return; // already logged by the CLI
        msg = `$ ${truncate((ti.command || '').replace(/\s+/g, ' '), 160)}`;
      } else if (ti.file_path) {
        msg = `${h.tool_name} ${path.relative(ROOT, ti.file_path) || ti.file_path}`;
      } else if (h.tool_name === 'Agent') {
        msg = `delegated to ${ti.subagent_type || 'agent'}: ${truncate(ti.description || '', 120)}`;
      }
    }
    if (msg) appendActivity({ agent, agentId: h.agent_id, kind, msg });
  } catch {}
}

function cmdServe(opts) {
  const port = Number(opts.port) || 4400;
  const send = (res, code, type, body) => { res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }); res.end(body); };
  http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/' || url.pathname === '/index.html') return send(res, 200, 'text/html; charset=utf-8', fs.readFileSync(path.join(DIR, 'index.html')));
    if (url.pathname === '/api/board') return send(res, 200, 'application/json', JSON.stringify(readBoard()));
    if (url.pathname === '/api/activity') return send(res, 200, 'application/json', JSON.stringify(readActivity(Number(url.searchParams.get('limit')) || 200)));
    send(res, 404, 'text/plain', 'not found');
  }).listen(port, '127.0.0.1', () => console.log(`Factory dashboard: http://localhost:${port}`));
}

// ---------- main ----------

const { pos, opts } = parseArgs(process.argv.slice(2));
const cmd = pos.shift();
switch (cmd) {
  case 'add': cmdAdd(opts); break;
  case 'move': cmdMove(pos, opts); break;
  case 'note': cmdNote(pos, opts); break;
  case 'list': cmdList(opts); break;
  case 'show': cmdShow(pos); break;
  case 'serve': cmdServe(opts); break;
  case 'hook': cmdHook(); break;
  default:
    console.log('usage: factory.mjs add|move|note|list|show|serve|hook  (see header of scripts/factory.mjs)');
    process.exit(cmd ? 1 : 0);
}
