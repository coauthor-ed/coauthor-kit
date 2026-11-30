// txn - A2 pause/resume transactions (docs/sprints/wip/a2-pause-resume-design-2026-11-23.md sec 3 and 5).
// A unit's write scope is snapshotted at begin; commit keeps the files, rollback puts the snapshot back.
// State lives in build/scratch/<bundle>/txn/: journal.ndjson (append only) + one dir per unit (manifest, snap/, discarded/, after.json).
// Scope entry: repo-relative file, dir with trailing '/', or a glob with '*' (last path segment only).
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { appendEvent, scratchOf } from './ledger.mjs';

const MIN = 60000;
const iso = (ms) => new Date(ms).toISOString();
const sha1 = (buf) => createHash('sha1').update(buf).digest('hex');
const fileSha = (abs) => sha1(fs.readFileSync(abs));
const posixRel = (from, p) => path.relative(from, p).split(path.sep).join('/');

// Shared files (sec 1): several units write them at once, so they are never snapshotted or restored.
const SHARED = new Set(['GENERATION-LOG.md', 'BANK-VERIFY.md', 'glossary.json']);
export const isShared = (p) => SHARED.has(path.posix.basename(p.replace(/\/$/, ''))) || /^build\//.test(p);

export const txnDir = (repoDir, bundleId) => path.join(scratchOf(repoDir, bundleId), 'txn');
const journalPath = (repoDir, bundleId) => path.join(txnDir(repoDir, bundleId), 'journal.ndjson');
export const unitDirName = (id) => `${id.replace(/[^\w.-]/g, '_')}-${sha1(id).slice(0, 6)}`;
export const unitDir = (repoDir, bundleId, id) => path.join(txnDir(repoDir, bundleId), unitDirName(id));

// ---------------------------------------------------------------- settings

export function settings(repoDir, bundleId, env = process.env) {
  let r = {};
  try { r = JSON.parse(fs.readFileSync(path.join(repoDir, 'courses', bundleId, 'bundle.json'), 'utf8')).resume || {}; } catch { r = {}; }
  const num = (v, d) => (v !== undefined && v !== null && v !== '' && Number.isFinite(Number(v)) ? Number(v) : d);
  return { leaseMin: num(env.KIT_RESUME_LEASE_MIN, num(r.leaseMin, 60)), quietMin: num(env.KIT_RESUME_QUIET_MIN, num(r.quietMin, 15)) };
}

// ---------------------------------------------------------------- scope

export const entryKind = (e) => (e.endsWith('/') ? 'dir' : e.includes('*') ? 'glob' : 'file');
const esc = (s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
const globRe = (g) => new RegExp(`^${g.split('*').map(esc).join('[^/]*')}$`);

function walk(repoDir, relDir, out, dirsOut = null) {
  const abs = path.join(repoDir, relDir);
  let ents = [];
  try { ents = fs.readdirSync(abs, { withFileTypes: true }); } catch { return out; }
  if (dirsOut) dirsOut.push(relDir.replace(/\/$/, ''));
  for (const d of ents) {
    const rel = `${relDir.replace(/\/$/, '')}/${d.name}`;
    if (d.isDirectory()) walk(repoDir, `${rel}/`, out, dirsOut);
    else if (d.isFile() && !isShared(rel)) out.push(rel);
  }
  return out;
}

// The files that exist now for one scope entry (repo-relative, posix).
export function expandEntry(repoDir, e) {
  const k = entryKind(e);
  if (k === 'dir') return walk(repoDir, e, []).sort();
  if (k === 'file') { try { return fs.statSync(path.join(repoDir, e)).isFile() ? [e] : []; } catch { return []; } }
  const dir = path.posix.dirname(e);
  const re = globRe(e);
  let names = [];
  try { names = fs.readdirSync(path.join(repoDir, dir), { withFileTypes: true }).filter((d) => d.isFile()).map((d) => `${dir}/${d.name}`); } catch { names = []; }
  return names.filter((p) => re.test(p) && !isShared(p)).sort();
}
export const scopeFiles = (repoDir, entries) => [...new Set(entries.flatMap((e) => expandEntry(repoDir, e)))].sort();

// Latest mtime (ms) over a scope: its files, and for dir entries every dir inside (a delete moves a dir's mtime). 0 = nothing there.
export function lastChange(repoDir, entries) {
  let t = 0;
  const see = (rel) => { try { t = Math.max(t, fs.statSync(path.join(repoDir, rel)).mtimeMs); } catch { /* gone */ } };
  for (const e of entries) {
    if (entryKind(e) === 'dir') { const ds = []; walk(repoDir, e, [], ds).forEach(see); ds.forEach(see); } else expandEntry(repoDir, e).forEach(see);
  }
  return t;
}

// Do two scope entries share a file? Path-prefix aware for dirs; a glob is compared by its dir and literal prefix.
export function entriesOverlap(a, b) {
  const ka = entryKind(a), kb = entryKind(b);
  if (kb === 'dir' && ka !== 'dir') return entriesOverlap(b, a);
  if (ka === 'dir') {
    if (kb === 'dir') return a.startsWith(b) || b.startsWith(a);
    // a glob matches files directly in its own dir: it overlaps a dir that holds (or is) that dir
    return (kb === 'glob' ? `${path.posix.dirname(b)}/` : b).startsWith(a);
  }
  if (ka === 'file' && kb === 'file') return a === b;
  if (ka === 'glob' && kb === 'file') return globRe(a).test(b);
  if (ka === 'file' && kb === 'glob') return globRe(b).test(a);
  if (path.posix.dirname(a) !== path.posix.dirname(b)) return false;
  const la = path.posix.basename(a).split('*')[0], lb = path.posix.basename(b).split('*')[0];
  return la.startsWith(lb) || lb.startsWith(la);
}
export const scopesOverlap = (xs, ys) => xs.some((x) => ys.some((y) => entriesOverlap(x, y)));

// The key -> entries map of a unit (writeScope, shared files dropped). No writeScope: one key '*' with an empty scope.
export function unitScope(unit) {
  const ws = unit.writeScope && Object.keys(unit.writeScope).length ? unit.writeScope : { '*': [] };
  return Object.fromEntries(Object.entries(ws).map(([k, es]) => [k, (es || []).filter((e) => !isShared(e))]));
}

// ---------------------------------------------------------------- journal

export function readJournal(repoDir, bundleId) {
  const f = journalPath(repoDir, bundleId);
  if (!fs.existsSync(f)) return [];
  return fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
}
function appendJournal(repoDir, bundleId, rec, now = Date.now()) {
  fs.mkdirSync(txnDir(repoDir, bundleId), { recursive: true });
  const line = { t: iso(now), ...rec };
  fs.appendFileSync(journalPath(repoDir, bundleId), `${JSON.stringify(line)}\n`);
  return line;
}

function foldBegin(u, l) {
  const open = [...u.keys.values()].filter((k) => k.open);
  if (open.length) {
    for (const k of open) Object.assign(k, { t: l.t, leaseUntil: l.leaseUntil, run: l.run || null, harness: l.harness || null, attempt: l.attempt || k.attempt + 1 });
    return;
  }
  u.keys = new Map((l.keys || ['*']).map((key) => [key, { key, open: true, abandoned: false, begunAt: l.t, t: l.t, leaseUntil: l.leaseUntil, run: l.run || null, harness: l.harness || null, attempt: l.attempt || 1 }]));
  u.instance += 1;
}
function foldClose(u, l) {
  const ks = l.keys || [...u.keys.keys()];
  for (const key of ks) {
    const k = u.keys.get(key);
    if (!k || !k.open) continue;
    if (l.op === 'abandon') Object.assign(k, { abandoned: true, abandonedAt: l.t });
    else Object.assign(k, { open: false, closedBy: l.op, closedAt: l.t });
  }
}
// unit id -> { unit, instance, keys: Map key -> {open, abandoned, begunAt, t, leaseUntil, run, harness, attempt, closedBy?} }
export function foldJournal(lines) {
  const units = new Map();
  for (const l of lines) {
    if (!l.unit || l.op === 'resume') continue;
    if (!units.has(l.unit)) units.set(l.unit, { unit: l.unit, instance: 0, keys: new Map() });
    const u = units.get(l.unit);
    if (l.op === 'begin') foldBegin(u, l);
    else if (['commit', 'rollback', 'release', 'abandon'].includes(l.op)) foldClose(u, l);
  }
  return units;
}

export function readManifest(repoDir, bundleId, id) {
  try { return JSON.parse(fs.readFileSync(path.join(unitDir(repoDir, bundleId, id), 'manifest.json'), 'utf8')); } catch { return null; }
}

// Every open key of the bundle: {unit, key, scope, stage, begunAt, t, leaseUntil, run, harness, attempt, abandoned, repo}.
export function openKeys(repoDir, bundleId) {
  const out = [];
  for (const u of foldJournal(readJournal(repoDir, bundleId)).values()) {
    const m = readManifest(repoDir, bundleId, u.unit);
    for (const k of u.keys.values()) {
      if (k.open) out.push({ ...k, unit: u.unit, stage: m ? m.stage : null, scope: m && m.keys[k.key] ? m.keys[k.key] : [], repo: repoDir, hasManifest: !!m });
    }
  }
  return out;
}

// Gone = lease expired AND scope quiet for quietMin; abandoned = quiet only. Quiet counts from the later of the last change and the last begin.
export function isGone(k, { now = Date.now(), leaseMin = 60, quietMin = 15 } = {}) {
  const started = Date.parse(k.t);
  const last = Math.max(k.lastChange !== undefined ? k.lastChange : lastChange(k.repo, k.scope || []), started);
  const quiet = quietMin <= 0 || now - last >= quietMin * MIN;   // 0 = no quiet wait (file mtimes can lead Date.now by under 1 ms)
  if (k.abandoned) return quiet;
  const leaseEnd = Math.min(Date.parse(k.leaseUntil) || Infinity, started + leaseMin * MIN);
  return now >= leaseEnd && quiet;
}

// Open keys (any unit, this one included) whose scope shares a file with the unit's write scope.
export function overlapping(repoDir, bundleId, unit, open = null) {
  const mine = Object.values(unitScope(unit)).flat();
  return (open || openKeys(repoDir, bundleId)).filter((k) => scopesOverlap(mine, k.scope));
}

// ---------------------------------------------------------------- begin

function copyKeepTime(src, dst) {
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
  const st = fs.statSync(src);
  fs.utimesSync(dst, st.atime, st.mtime);
}

function ancestors(rel) {
  const out = [];
  for (let d = path.posix.dirname(rel); d && d !== '.' && d !== '/'; d = path.posix.dirname(d)) out.push(d);
  return out;
}

function snapshot(repoDir, dir, keys) {
  const files = {}, dirs = {}, existing = new Set();
  for (const e of Object.values(keys).flat()) {
    const found = expandEntry(repoDir, e);
    if (entryKind(e) === 'file') { if (!found.length) files[e] = { existed: false }; } else dirs[e] = found;
    if (entryKind(e) === 'dir') { const ds = []; walk(repoDir, e, [], ds); ds.forEach((d) => existing.add(d)); }
    for (const a of ancestors(e.replace(/\/$/, '/x'))) if (fs.existsSync(path.join(repoDir, a))) existing.add(a);
    for (const p of found) {
      const abs = path.join(repoDir, p);
      files[p] = { existed: true, sha1: fileSha(abs), mtime: fs.statSync(abs).mtimeMs };
      copyKeepTime(abs, path.join(dir, 'snap', p));
    }
  }
  return { files, dirs, existingDirs: [...existing].sort() };
}

// Per key: checks[].cmd, else unit.check, else null (= validate.mjs over the JSON files in scope, worked out at check time).
const checksOf = (unit, keys) => Object.fromEntries(Object.keys(keys).map((k) => [k, ((unit.checks || []).find((c) => c.key === k) || {}).cmd || unit.check || null]));

// Snapshot the unit's scope and journal `begin`. A second begin of an open unit keeps the snapshot, bumps attempt, renews the lease.
export function begin(repoDir, bundleId, unit, { run = null, harness = null, now = Date.now() } = {}) {
  const id = unit.id;
  const { leaseMin } = settings(repoDir, bundleId);
  const leaseUntil = iso(now + leaseMin * MIN);
  const st = foldJournal(readJournal(repoDir, bundleId)).get(id);
  const open = st ? [...st.keys.values()].filter((k) => k.open) : [];
  if (open.length) {
    const attempt = Math.max(...open.map((k) => k.attempt)) + 1;
    appendJournal(repoDir, bundleId, { op: 'begin', unit: id, keys: open.map((k) => k.key), run, harness, attempt, leaseUntil }, now);
    appendEvent(repoDir, bundleId, { unit: id, kind: 'begin', harness, text: `attempt ${attempt}, snapshot kept${run ? `, run ${run}` : ''}` });
    return { unit: id, attempt, fresh: false, keys: open.map((k) => k.key) };
  }
  const dir = unitDir(repoDir, bundleId, id);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const keys = unitScope(unit);
  const snap = snapshot(repoDir, dir, keys);
  const manifest = { unit: id, stage: unit.stage ?? null, keys, checks: checksOf(unit, keys), ...snap, begunAt: iso(now) };
  fs.writeFileSync(path.join(dir, 'manifest.json'), `${JSON.stringify(manifest, null, 1)}\n`);
  appendJournal(repoDir, bundleId, { op: 'begin', unit: id, keys: Object.keys(keys), run, harness, attempt: 1, leaseUntil }, now);
  appendEvent(repoDir, bundleId, { unit: id, kind: 'begin', harness, text: `snapshot of ${Object.keys(snap.files).length} file(s)${run ? `, run ${run}` : ''}` });
  return { unit: id, attempt: 1, fresh: true, keys: Object.keys(keys) };
}

// ---------------------------------------------------------------- close

function pickKeys(repoDir, bundleId, unitId, keys) {
  const st = foldJournal(readJournal(repoDir, bundleId)).get(unitId);
  const open = st ? [...st.keys.values()].filter((k) => k.open).map((k) => k.key) : [];
  return keys ? keys.filter((k) => open.includes(k)) : open;
}

// Begin-time files of one entry (file kind: the file if it existed).
const beginFiles = (m, e) => (entryKind(e) === 'file' ? (m.files[e] && m.files[e].existed ? [e] : []) : (m.dirs[e] || []));

function dropSnap(dir, m, entries) {
  for (const e of entries) for (const p of beginFiles(m, e)) fs.rmSync(path.join(dir, 'snap', p), { force: true });
}
function tidyUnit(repoDir, bundleId, unitId) {
  if (pickKeys(repoDir, bundleId, unitId, null).length) return;
  fs.rmSync(path.join(unitDir(repoDir, bundleId, unitId), 'snap'), { recursive: true, force: true });
}

function moveToDiscarded(repoDir, dir, p, remove) {
  const abs = path.join(repoDir, p);
  copyKeepTime(abs, path.join(dir, 'discarded', p));
  if (remove) fs.rmSync(abs, { force: true });
}

function removeEmptyDirs(repoDir, m, removed) {
  const keep = new Set(m.existingDirs || []);
  const cand = [...new Set(removed.flatMap(ancestors))].filter((d) => !keep.has(d)).sort((a, b) => b.length - a.length);
  for (const d of cand) {
    const abs = path.join(repoDir, d);
    try { if (fs.readdirSync(abs).length === 0) fs.rmdirSync(abs); } catch { /* not there or not empty */ }
  }
}

function rollbackEntries(repoDir, dir, m, entries) {
  let restored = 0;
  const removed = [];
  for (const e of entries) {
    const was = new Set(beginFiles(m, e));
    for (const p of was) {
      const abs = path.join(repoDir, p);
      if (fs.existsSync(abs) && fileSha(abs) === m.files[p].sha1) continue;
      if (fs.existsSync(abs)) moveToDiscarded(repoDir, dir, p, false);
      copyKeepTime(path.join(dir, 'snap', p), abs);
      restored += 1;
    }
    for (const p of expandEntry(repoDir, e)) if (!was.has(p)) { moveToDiscarded(repoDir, dir, p, true); removed.push(p); }
  }
  removeEmptyDirs(repoDir, m, removed);
  return { restored, removed };
}

// Put the scope of each key back as it was at begin (what is replaced goes to discarded/ first). keys null = every open key.
export function rollback(repoDir, bundleId, unitId, keys = null, { harness = null, text = '', now = Date.now() } = {}) {
  const ks = pickKeys(repoDir, bundleId, unitId, keys);
  const m = readManifest(repoDir, bundleId, unitId);
  if (!ks.length) return { unit: unitId, keys: [], restored: 0, removed: [] };
  const dir = unitDir(repoDir, bundleId, unitId);
  const res = m ? rollbackEntries(repoDir, dir, m, ks.flatMap((k) => m.keys[k] || [])) : { restored: 0, removed: [] };
  appendJournal(repoDir, bundleId, { op: 'rollback', unit: unitId, keys: ks, ...(text ? { text } : {}) }, now);
  appendEvent(repoDir, bundleId, { unit: unitId, kind: 'rollback', harness, text: `${ks.join(' ')}: ${res.restored} restored, ${res.removed.length} removed${text ? `; ${text}` : ''}` });
  if (m) dropSnap(dir, m, ks.flatMap((k) => m.keys[k] || []));
  tidyUnit(repoDir, bundleId, unitId);
  return { unit: unitId, keys: ks, ...res };
}

// Keep the files of each key: after.json gets their sha1, snap/ goes.
export function commit(repoDir, bundleId, unitId, keys = null, { harness = null, text = '', now = Date.now() } = {}) {
  const ks = pickKeys(repoDir, bundleId, unitId, keys);
  if (!ks.length) return { unit: unitId, keys: [] };
  const dir = unitDir(repoDir, bundleId, unitId);
  const m = readManifest(repoDir, bundleId, unitId);
  const afterFile = path.join(dir, 'after.json');
  let after = {};
  try { after = JSON.parse(fs.readFileSync(afterFile, 'utf8')); } catch { after = {}; }
  for (const k of ks) after[k] = Object.fromEntries(scopeFiles(repoDir, (m && m.keys[k]) || []).map((p) => [p, fileSha(path.join(repoDir, p))]));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(afterFile, `${JSON.stringify(after, null, 1)}\n`);
  appendJournal(repoDir, bundleId, { op: 'commit', unit: unitId, keys: ks, ...(text ? { text } : {}) }, now);
  appendEvent(repoDir, bundleId, { unit: unitId, kind: 'ok', harness, text: `committed ${ks.join(' ')}${text ? `; ${text}` : ''}` });
  if (m) dropSnap(dir, m, ks.flatMap((k) => m.keys[k] || []));
  tidyUnit(repoDir, bundleId, unitId);
  return { unit: unitId, keys: ks };
}

function closeOp(op, kind, repoDir, bundleId, unitId, keys, { harness = null, text = '', now = Date.now() } = {}) {
  const ks = pickKeys(repoDir, bundleId, unitId, keys);
  if (!ks.length) return { unit: unitId, keys: [] };
  appendJournal(repoDir, bundleId, { op, unit: unitId, keys: ks, ...(text ? { text } : {}) }, now);
  appendEvent(repoDir, bundleId, { unit: unitId, kind, harness, text: `${ks.join(' ')}${text ? `: ${text}` : ''}` });
  if (op === 'release') tidyUnit(repoDir, bundleId, unitId);
  return { unit: unitId, keys: ks };
}
// Lead parked or gave up: recover rolls the keys back once their files are quiet.
export const abandon = (repoDir, bundleId, unitId, keys = null, opts = {}) => closeOp('abandon', 'abandon', repoDir, bundleId, unitId, keys, opts);
// Owner tool closed the keys: no restore ever.
export const release = (repoDir, bundleId, unitId, keys = null, opts = {}) => closeOp('release', 'release', repoDir, bundleId, unitId, keys, opts);
// Journal-only `resume` line (continue cleared a pause).
export const journalResume = (repoDir, bundleId, text = '', now = Date.now()) => appendJournal(repoDir, bundleId, { op: 'resume', unit: null, ...(text ? { text } : {}) }, now);

// ---------------------------------------------------------------- checks

function validateCmd(repoDir, entries) {
  const files = scopeFiles(repoDir, entries).filter((p) => p.endsWith('.json'));
  return files.length ? `node validators/validate.mjs ${files.join(' ')}` : null;
}
export function checkCommand(repoDir, m, key) {
  return (m.checks && m.checks[key]) || validateCmd(repoDir, m.keys[key] || []);
}

// Run each open key's stored check in repoDir: [{key, ok, cmd, text}]. No check and no JSON in scope = ok.
export function runChecks(repoDir, bundleId, unitId, keys = null) {
  const m = readManifest(repoDir, bundleId, unitId);
  return pickKeys(repoDir, bundleId, unitId, keys).map((key) => {
    const cmd = m ? checkCommand(repoDir, m, key) : null;
    if (!cmd) return { key, ok: true, cmd: null, text: 'no check' };
    const r = spawnSync('sh', ['-c', cmd], { cwd: repoDir, encoding: 'utf8' });
    const out = `${r.stdout || ''}\n${r.stderr || ''}`.split('\n').map((l) => l.trim()).filter(Boolean);
    return { key, ok: r.status === 0, cmd, text: (out[out.length - 1] || '').slice(0, 200) };
  });
}

// ---------------------------------------------------------------- housekeeping

// Safe repairs: snap/ of units with no open key, discarded/ older than `days`. Returns what was (or would be) deleted.
export function tidy(repoDir, bundleId, { now = Date.now(), days = 7, dryRun = false } = {}) {
  const out = [];
  const units = foldJournal(readJournal(repoDir, bundleId));
  for (const u of units.values()) {
    const dir = unitDir(repoDir, bundleId, u.unit);
    const open = [...u.keys.values()].some((k) => k.open);
    const snap = path.join(dir, 'snap'), disc = path.join(dir, 'discarded');
    if (!open && fs.existsSync(snap)) { out.push(posixRel(repoDir, snap)); if (!dryRun) fs.rmSync(snap, { recursive: true, force: true }); }
    if (fs.existsSync(disc) && now - fs.statSync(disc).mtimeMs > days * 24 * 60 * MIN) { out.push(posixRel(repoDir, disc)); if (!dryRun) fs.rmSync(disc, { recursive: true, force: true }); }
  }
  return out;
}

// Committed sha1 per file (latest commit wins): path -> {unit, key, sha1}.
export function committedFiles(repoDir, bundleId) {
  const out = {};
  for (const u of foldJournal(readJournal(repoDir, bundleId)).values()) {
    let after = {};
    try { after = JSON.parse(fs.readFileSync(path.join(unitDir(repoDir, bundleId, u.unit), 'after.json'), 'utf8')); } catch { continue; }
    for (const [key, files] of Object.entries(after)) for (const [p, s] of Object.entries(files)) out[p] = { unit: u.unit, key, sha1: s };
  }
  return out;
}
export const shaOf = (repoDir, rel) => { try { return fileSha(path.join(repoDir, rel)); } catch { return null; } };
