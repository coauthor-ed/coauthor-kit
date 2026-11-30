#!/usr/bin/env node
/**
 * recover - A2: put a stopped run back in a clean state (docs/sprints/wip/a2-pause-resume-design-2026-11-23.md sec 6).
 *
 *   node tools/staged-generation/recover.mjs --bundle <id> [--bank] [--check] [--dry-run] [--repo <dir>]
 *
 *   1. rolls back every gone step (lease over and files quiet; a parked step: files quiet)
 *   2. releases old owned scenes (design note Status building|sanity|verifying, no open step) quiet for leaseMin minutes
 *   3. five checks, one line each: OK, REPAIRED, LEFT ALONE or PROBLEM
 *   --check     steps 1-2 only say what they would do; the checks still make the safe repairs
 *   --dry-run   changes nothing at all
 *   --bank      accepted for symmetry with orchestrate (the journal is per bundle: both tracks are recovered)
 * Exit 0 when no line is PROBLEM.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resumeStatus, OWNED, resolveBundleId, isCheckout } from './next.mjs';
import { readLedger, appendEvent, scratchOf } from './lib/ledger.mjs';
import { openKeys, isGone, lastChange, rollback, settings, readJournal, committedFiles, shaOf, isShared, entriesOverlap, tidy } from './lib/txn.mjs';
import { readPause, pausePath, parseResetTime } from './lib/pause.mjs';
import { isVerified, readVerifyLedger } from './lib/bankVerify.mjs';

const MIN = 60000;
const pad = (n) => String(n).padStart(2, '0');
const hhmm = (ms) => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const stage3Key = (k) => /^stage3/.test(k.unit);
const forcedBy = (force, label) => Array.isArray(force) && (force.length === 0 || force.some((f) => label.includes(f)));

// ---------------------------------------------------------------- step 1

function rollbackGone(repoDir, bundleId, o, out) {
  const set = settings(repoDir, bundleId);
  for (const k of openKeys(repoDir, bundleId)) {
    k.lastChange = lastChange(repoDir, k.scope);
    const forced = stage3Key(k) && forcedBy(o.force, `${k.unit} ${k.key}`);
    if (!forced && !isGone(k, { now: o.now, ...set })) { out.live.push(k); continue; }
    const why = forced ? 'the owner said no agent is alive' : k.abandoned ? 'parked, files quiet' : 'lease over, files quiet';
    if (o.check || o.dryRun) { out.lines.push(`WOULD ROLL BACK ${k.unit} ${k.key} (${why})`); out.wouldRollBack.push(k); continue; }
    const r = rollback(repoDir, bundleId, k.unit, [k.key], { text: why, now: o.now });
    out.rolledBack.push({ unit: k.unit, key: k.key, restored: r.restored, removed: r.removed.length });
    out.lines.push(`ROLLED BACK ${k.unit} ${k.key} (${why}): ${r.restored} file(s) restored, ${r.removed.length} removed`);
  }
}

// ---------------------------------------------------------------- step 2

function designNotes(bundleDir) {
  const sims = path.join(bundleDir, 'simulations');
  if (!fs.existsSync(sims)) return [];
  const out = [];
  for (const l of fs.readdirSync(sims, { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== 'shared')) {
    for (const f of fs.readdirSync(path.join(sims, l.name)).filter((x) => x.endsWith('.design.md'))) {
      out.push({ label: `${l.name}/${f.replace(/\.design\.md$/, '')}`, file: path.join(sims, l.name, f) });
    }
  }
  return out;
}

function ownedNotes(repoDir, bundleId) {
  return designNotes(path.join(repoDir, 'courses', bundleId)).map((n) => {
    const text = fs.readFileSync(n.file, 'utf8');
    const status = ((/^Status:[ \t]*([\w-]+)/mi.exec(text) || [])[1] || 'building').toLowerCase();
    return { ...n, text, status, rel: path.relative(repoDir, n.file).split(path.sep).join('/'), mtime: fs.statSync(n.file).mtimeMs };
  }).filter((n) => OWNED.includes(n.status));
}

function releaseNote(repoDir, bundleId, n) {
  const r = resumeStatus(n.text, n.status);
  const next = r === 'fresh' ? 'build-pending' : r;
  const out = /^Status:.*$/m.test(n.text) ? n.text.replace(/^Status:.*$/m, `Status: ${next}`) : `Status: ${next}\n${n.text}`;
  fs.writeFileSync(n.file, out);
  appendEvent(repoDir, bundleId, { unit: n.label, kind: 'release', text: `${n.status} -> ${next} (recover)` });
  return next;
}

function releaseLegacy(repoDir, bundleId, o, out) {
  const { leaseMin } = settings(repoDir, bundleId);
  const openScopes = out.live.concat(out.wouldRollBack).flatMap((k) => k.scope);
  for (const n of ownedNotes(repoDir, bundleId)) {
    if (openScopes.some((e) => entriesOverlap(e, n.rel))) continue;
    const forced = forcedBy(o.force, n.label);
    if (!forced && o.now - n.mtime < leaseMin * MIN) { out.stillOwned.push(n); continue; }
    if (o.check || o.dryRun) { out.lines.push(`WOULD RELEASE ${n.label} (${n.status}, no open step, quiet since ${hhmm(n.mtime)})`); out.wouldRelease.push(n); continue; }
    const next = releaseNote(repoDir, bundleId, n);
    out.released.push({ scene: n.label, from: n.status, to: next });
    out.lines.push(`RELEASED ${n.label}: ${n.status} -> ${next} (no open step, quiet since ${hhmm(n.mtime)})`);
  }
}

// ---------------------------------------------------------------- step 3: the five checks

function check1(o, out, leaseMin) {
  if (out.stillOwned.length) {
    return ['LEFT ALONE', `${out.stillOwned.length} scene(s) owned by a run still changing: ${out.stillOwned.map((n) => `${n.label} (last change ${hhmm(n.mtime)}; run continue after ${hhmm(n.mtime + leaseMin * MIN)})`).join(', ')}`];
  }
  if (out.wouldRelease.length) return ['LEFT ALONE', `${out.wouldRelease.length} owned scene(s) would be released: ${out.wouldRelease.map((n) => n.label).join(', ')}`];
  return ['OK', 'no scene is owned by a run that has stopped'];
}

function check2(o, out) {
  const all = out.live.concat(out.wouldRollBack);
  if (!all.length) return ['OK', 'every step that began has finished or was rolled back'];
  const live = out.live.map((k) => `${k.unit} ${k.key} (last change ${k.lastChange ? hhmm(k.lastChange) : 'none'})`);
  const would = out.wouldRollBack.map((k) => `${k.unit} ${k.key} (would be rolled back)`);
  return ['LEFT ALONE', `${all.length} step(s) still open, still running elsewhere: ${live.concat(would).join(', ')}`];
}

function contentFiles(dir, base, out = []) {
  let ents = [];
  try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const d of ents) {
    const rel = `${base}/${d.name}`;
    if (d.isDirectory()) { if (d.name !== 'source') contentFiles(path.join(dir, d.name), rel, out); } else if (d.isFile() && !isShared(rel) && !/(^|\/)FIGURES\.md$/.test(rel)) out.push(rel);
  }
  return out;
}

function check3(repoDir, bundleId, out) {
  const j = readJournal(repoDir, bundleId);
  if (!j.length) return ['OK', 'no step journal yet: nothing to compare'];
  const start = Date.parse(j[0].t);
  const done = committedFiles(repoDir, bundleId);
  const openScope = out.live.concat(out.wouldRollBack).flatMap((k) => k.scope);
  const later = [], stray = [];
  for (const rel of contentFiles(path.join(repoDir, 'courses', bundleId), `courses/${bundleId}`)) {
    if (fs.statSync(path.join(repoDir, rel)).mtimeMs <= start) continue;
    if (openScope.some((e) => entriesOverlap(e, rel))) continue;
    if (done[rel]) { if (shaOf(repoDir, rel) !== done[rel].sha1) later.push(rel); continue; }
    stray.push(rel);
  }
  if (!later.length && !stray.length) return ['OK', 'every changed content file belongs to a finished or running step'];
  const newest = (a, b) => fs.statSync(path.join(repoDir, b)).mtimeMs - fs.statSync(path.join(repoDir, a)).mtimeMs;
  later.sort(newest); stray.sort(newest);
  const few = (xs) => `${xs.slice(0, 8).join(', ')}${xs.length > 8 ? `, and ${xs.length - 8} more` : ''}`;
  const parts = [];
  if (later.length) parts.push(`${later.length} file(s) edited after their step finished, kept: ${few(later)}`);
  if (stray.length) parts.push(`${stray.length} file(s) not written by any step: kept (a teacher edit, or a step that wrote outside its scope): ${few(stray)}`);
  return ['LEFT ALONE', parts.join('; ')];
}

const JOURNAL_KIND = { begin: 'begin', commit: 'ok', rollback: 'rollback' };

function ledgerGaps(repoDir, bundleId) {
  const led = readLedger(repoDir, bundleId);
  const count = (unit, kind) => led.filter((e) => e.unit === unit && e.kind === kind).length;
  const want = new Map();
  for (const l of readJournal(repoDir, bundleId)) {
    const kind = JOURNAL_KIND[l.op];
    if (!kind || !l.unit) continue;
    const k = `${l.unit}\n${kind}`;
    want.set(k, [...(want.get(k) || []), l]);
  }
  const gaps = [];
  for (const [k, ls] of want) {
    const [unit, kind] = k.split('\n');
    for (const l of ls.slice(count(unit, kind))) gaps.push({ unit, kind, l });
  }
  return gaps;
}

function pauseGap(repoDir, bundleId) {
  const last = readLedger(repoDir, bundleId).filter((e) => e.kind === 'limit' || e.kind === 'resume').pop();
  const p = readPause(repoDir, bundleId);
  if (last && last.kind === 'limit' && !p) return { write: { since: last.t, reason: last.text, resetAt: parseResetTime(last.text, Date.parse(last.t)), unit: last.unit, harness: last.harness || null } };
  if ((!last || last.kind === 'resume') && p) return { remove: true };
  return null;
}

function parkedMissing(repoDir, bundleId) {
  let map = {};
  try { map = JSON.parse(fs.readFileSync(path.join(scratchOf(repoDir, bundleId), 'orchestrate-parked.json'), 'utf8')); } catch { return []; }
  const b = path.join(repoDir, 'courses', bundleId);
  const plan = (() => { try { return fs.readFileSync(path.join(b, 'BANK-PLAN.md'), 'utf8'); } catch { return ''; } })();
  return Object.keys(map).filter((key) => {
    if (key === 'b1:plan' || key === 'b3:assemble') return false;
    const bank = /^(b2|b2-verify):(.+)$/.exec(key);
    if (bank) return !bank[2].split(/,|\.\./).every((id) => fs.existsSync(path.join(b, 'questions', 'bank', `${id}.json`)) || plan.includes(id));
    const [les, scene] = key.split('/');
    return !['stub.md', 'design.md', 'js'].some((x) => fs.existsSync(path.join(b, 'simulations', les || '', `${scene}.${x}`)));
  });
}

function handoutsDone(repoDir, bundleId) {
  const f = path.join(scratchOf(repoDir, bundleId), 'orchestrate-handouts.json');
  let map = {};
  try { map = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return { f, map, done: [] }; }
  const b = path.join(repoDir, 'courses', bundleId);
  const led = readVerifyLedger(b);
  const isDone = (h) => (h.stage === 'b2' ? h.keys.length > 0 && h.keys.every((id) => fs.existsSync(path.join(b, 'questions', 'bank', `${id}.json`)))
    : h.stage === 'b2-verify' ? h.keys.length > 0 && h.keys.every((id) => isVerified(b, id, led))
      : h.stage === 'b3' ? fs.existsSync(path.join(b, 'banks')) && fs.readdirSync(path.join(b, 'banks')).some((x) => x.endsWith('.json')) : false);
  return { f, map, done: Object.keys(map).filter((u) => isDone(map[u])) };
}

function check4(repoDir, bundleId, o) {
  const write = !o.dryRun;
  const fixed = [], left = [];
  const gaps = ledgerGaps(repoDir, bundleId);
  if (gaps.length) {
    fixed.push(`${gaps.length} missing ledger event(s) ${write ? 'appended' : 'to append'}`);
    if (write) for (const g of gaps) appendEvent(repoDir, bundleId, { unit: g.unit, kind: g.kind, harness: g.l.harness, text: `from the step journal (${g.l.t}), added by recover` });
  }
  const pg = pauseGap(repoDir, bundleId);
  if (pg) {
    fixed.push(pg.remove ? `paused.json ${write ? 'removed' : 'to remove'} (the last ledger event is a resume)` : `paused.json ${write ? 'rewritten' : 'to rewrite'} from the last limit event`);
    if (write && pg.remove) fs.rmSync(pausePath(repoDir, bundleId), { force: true });
    if (write && pg.write) { fs.mkdirSync(path.dirname(pausePath(repoDir, bundleId)), { recursive: true }); fs.writeFileSync(pausePath(repoDir, bundleId), `${JSON.stringify(pg.write, null, 1)}\n`); }
  }
  const h = handoutsDone(repoDir, bundleId);
  if (h.done.length) {
    fixed.push(`${h.done.length} finished bank handout(s) ${write ? 'dropped' : 'to drop'}`);
    if (write) {
      for (const u of h.done) { appendEvent(repoDir, bundleId, { unit: u, kind: 'done', text: `${h.map[u].stage} finished; seen by recover` }); delete h.map[u]; }
      fs.writeFileSync(h.f, `${JSON.stringify(h.map, null, 1)}\n`);
    }
  }
  const tidied = tidy(repoDir, bundleId, { now: o.now, dryRun: !write });
  if (tidied.length) fixed.push(`${tidied.length} old snapshot or discarded folder(s) ${write ? 'deleted' : 'to delete'}`);
  const pm = parkedMissing(repoDir, bundleId);
  if (pm.length) left.push(`parked key(s) naming no scene or question: ${pm.join(', ')}`);
  if (left.length) return ['LEFT ALONE', [...left, ...fixed].join('; ')];
  if (fixed.length) return [write ? 'REPAIRED' : 'LEFT ALONE', fixed.join('; ')];
  return ['OK', 'the ledger matches the step journal, the pause and the handouts'];
}

function check5(repoDir, bundleId) {
  const files = Object.keys(committedFiles(repoDir, bundleId)).filter((p) => p.endsWith('.json') && fs.existsSync(path.join(repoDir, p)));
  if (!files.length) return ['OK', 'no finished step wrote JSON files yet'];
  const v = path.join(repoDir, 'validators', 'validate.mjs');
  if (!fs.existsSync(v)) return ['OK', `${files.length} JSON file(s) of finished steps; no validators/validate.mjs to run`];
  const bad = [];
  for (let i = 0; i < files.length; i += 100) {
    const r = spawnSync(process.execPath, [v, ...files.slice(i, i + 100)], { cwd: repoDir, encoding: 'utf8' });
    if (r.status !== 0) bad.push(...`${r.stdout || ''}\n${r.stderr || ''}`.split('\n').filter((l) => /fail|error/i.test(l)).slice(0, 5));
  }
  if (!bad.length) return ['OK', `validate.mjs passes on the ${files.length} JSON file(s) of finished steps`];
  return ['PROBLEM', `validate.mjs fails on JSON of finished steps (not fixed by recover): ${bad.slice(0, 5).join(' | ')}`];
}

// ---------------------------------------------------------------- API

// light = steps 1-2 only (orchestrate before each dispatch). bankOnly = a bank run: step 1 only (rolls back gone bank steps),
// never step 2, so a bank run cannot touch the scene track's design notes (P-113). force = scene key substrings that count as gone at once ([] = every scene).
export function recover(repoDir, bundleId, { check = false, dryRun = false, light = false, bankOnly = false, force = null, now = Date.now() } = {}) {
  const o = { check, dryRun, force, now };
  const out = { lines: [], problems: 0, rolledBack: [], released: [], live: [], wouldRollBack: [], wouldRelease: [], stillOwned: [] };
  rollbackGone(repoDir, bundleId, o, out);
  if (!bankOnly) releaseLegacy(repoDir, bundleId, o, out);
  if (light) return out;
  const { leaseMin } = settings(repoDir, bundleId);
  const checks = [
    ['owned scenes', check1(o, out, leaseMin)],
    ['open steps', check2(o, out)],
    ['changed files', check3(repoDir, bundleId, out)],
    ['ledger', check4(repoDir, bundleId, o)],
    ['validate', check5(repoDir, bundleId)],
  ];
  checks.forEach(([name, [st, text]], i) => { out.lines.push(`${i + 1}. ${st} ${name}: ${text}`); if (st === 'PROBLEM') out.problems += 1; });
  return out;
}

// ---------------------------------------------------------------- CLI

function main() {
  const argv = process.argv.slice(2);
  const val = (n) => { const i = argv.indexOf(n); return i < 0 ? null : argv[i + 1]; };
  const has = (n) => argv.includes(n);
  const USAGE = 'node tools/staged-generation/recover.mjs --bundle <id> [--bank] [--check] [--dry-run] [--repo <dir>]';
  if (has('--help') || has('-h')) { console.log(`usage: ${USAGE}`); return 0; }
  const repoDir = path.resolve(val('--repo') || process.cwd());
  if (!isCheckout(repoDir)) { console.error(`${repoDir} doesn't look like a content-repo-template checkout (missing AGENTS.md or courses/).`); return 2; }
  const bundleId = resolveBundleId(repoDir, val('--bundle'));
  if (!bundleId) { console.error(`--bundle <id> is required (or the only bundle)\nusage: ${USAGE}`); return 2; }
  const r = recover(repoDir, bundleId, { check: has('--check'), dryRun: has('--dry-run') });
  console.log(r.lines.join('\n'));
  if (has('--dry-run')) console.log('dry run: nothing written.');
  return r.problems ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main();
