#!/usr/bin/env node
// flow-lint - checks on lesson forks, detours and compression (thinking layer, docs/thinking-layer.md). Read only.
//
//   node validators/flow-lint.mjs <lesson.json> [...]     lessons (their bundle is the folder above lessons/)
//   node validators/flow-lint.mjs --bundle <id|dir>       every lesson of a bundle, plus orphan detours
// Exit 1 on any FAIL. Last line: FLOW-LINT: <PASS|FAIL> fail=<n> warn=<n>
//
// FAIL:
//   fork-on          fork.on is not option|value|correct|confidence|mistake|idea|misconception|choice|held
//   fork-unless      fork.unless is set and is not "retired" (P-086: no detour once the learner retired the idea)
//   fork-default     a graded fork (not "choice") with no "default" key in paths (null is fine: stay on the spine)
//   fork-rejoin      fork.rejoin is not retry|next
//   fork-key         on "correct" with a key other than true|false|default (it can never match)
//   fork-count       more than 2 graded forks in one lesson ("choice" chips are not counted)
//   detour-missing   a fork path (or challenge) file that does not exist
//   detour-shape     not type detour@1, kind not refute|whatif|deepen|remedy, or blocks not 1..4
//   detour-fork      a fork inside a detour (detours never nest)
//   detour-orphan    a file in detours/ that no fork reaches (bundle mode)
//   core-compress    a slide marked both core and compressible
//   compress-shape   compressible with no challenge, or challenge not a question file
//   check-missing    module.entryCheck question file or compress lesson file not found
//   check-compress   an entryCheck.compress id that is not a spine entry (id or blockRef) marked compressible with a challenge, or is core
// WARN:
//   check-count      entryCheck with other than 3 questions (3 is the norm)
//   whatif-many      more than 1 spine "what if" (a choice fork with no default) is fine; WARN when a lesson has 2 choice forks
//                    and no graded fork (the optional help is never a prompt)
//   fork-promise     a forked entry's question has option / feedback text that promises the detour (next slide, side trip, coming up ...):
//                    half the learners are the control arm and never see it
//   retry-unheld     fork.rejoin retry on a type that does not hold its key during a retry (held: mcq-single@2, statement-judgment,
//                    sequence-order, match-categorize, numeric-value, math-workspace; engine showsAnswerKey / holdsExplanation)
//   option-unknown   a fork "option" key that is not an option id of the slide's question (when it can be read)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PROMISE = /\b(next slides?|side trip|coming up|in a moment we|let us look at this next)\b/i;
export const SIGNALS = ['option', 'value', 'correct', 'confidence', 'mistake', 'idea', 'misconception', 'choice', 'held'];
export const KINDS = ['refute', 'whatif', 'deepen', 'remedy'];
export const MAX_FORKS = 2;
export const MAX_DETOUR_BLOCKS = 4;

const readJ = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const jsonRef = (r) => (r.endsWith('.json') ? r : `${r}.json`);
const norm = (r) => String(r || '').replace(/^\//, '');

/** Shape rules of one detour@1 object (shared by lintLesson and validate.mjs). ref names it in messages. Returns [{rule, msg}], all FAIL. */
export function lintDetour(d, bundleDir, ref = 'detour') {
  const out = [];
  if (d?.type !== 'detour@1') out.push({ rule: 'detour-shape', msg: `${ref} type is "${d?.type}", not detour@1` });
  if (!KINDS.includes(d?.kind)) out.push({ rule: 'detour-shape', msg: `${ref} kind "${d?.kind}" is not ${KINDS.join('|')}` });
  const bl = Array.isArray(d?.blocks) ? d.blocks : [];
  if (bl.length < 1 || bl.length > MAX_DETOUR_BLOCKS) out.push({ rule: 'detour-shape', msg: `${ref} has ${bl.length} blocks (need 1..${MAX_DETOUR_BLOCKS})` });
  for (const db of bl) {
    if (db && typeof db === 'object' && db.fork) out.push({ rule: 'detour-fork', msg: `${ref} has a fork inside a detour` });
    if (db && typeof db === 'object' && db.blockRef) {
      const inner = readJ(path.join(bundleDir, jsonRef(norm(db.blockRef))));
      if (inner?.fork) out.push({ rule: 'detour-fork', msg: `${ref} block ${db.blockRef} has a fork inside a detour` });
    }
  }
  return out;
}

/** Lint one lesson object. bundleDir resolves bundle-relative refs. Returns [{level, rule, msg}]. */
export function lintLesson(lesson, bundleDir, name = 'lesson') {
  const out = [];
  const add = (level, rule, msg) => out.push({ level, rule, msg: `${name}: ${msg}` });
  const blocks = Array.isArray(lesson?.blocks) ? lesson.blocks : [];
  const reached = new Set();
  let forks = 0, graded = 0, choice = 0;
  blocks.forEach((b, i) => {
    if (!b || typeof b !== 'object') return;
    const id = b.id || b.blockRef || `#${i}`;
    if (b.core === true && b.compressible === true) add('FAIL', 'core-compress', `${id} is core and compressible`);
    if (b.compressible === true) {
      if (!b.challenge) add('FAIL', 'compress-shape', `${id} is compressible but has no challenge`);
      else {
        const q = readJ(path.join(bundleDir, jsonRef(norm(b.challenge))));
        if (!q) add('FAIL', 'detour-missing', `${id} challenge file not found: ${b.challenge}`);
        else if (/^(content-block|poe-|detour)/.test(String(q.type || ''))) {
          add('FAIL', 'compress-shape', `${id} challenge is a ${q.type}, not a question`);
        }
      }
    }
    const f = b.fork;
    if (!f) return;
    forks++;
    if (!SIGNALS.includes(f.on)) add('FAIL', 'fork-on', `${id} fork.on "${f.on}" is not one of ${SIGNALS.join('|')}`);
    if (f.unless !== undefined && f.unless !== 'retired') add('FAIL', 'fork-unless', `${id} fork.unless "${f.unless}" is not "retired"`);
    if (f.rejoin != null && !['retry', 'next'].includes(f.rejoin)) add('FAIL', 'fork-rejoin', `${id} fork.rejoin "${f.rejoin}" is not retry|next`);
    const paths = f.paths && typeof f.paths === 'object' ? f.paths : {};
    if (f.on === 'choice') choice++; else graded++;
    if (f.on !== 'choice' && !Object.prototype.hasOwnProperty.call(paths, 'default')) add('FAIL', 'fork-default', `${id} fork has no "default" path (use null to stay on the spine)`);
    if (f.on === 'correct') for (const k of Object.keys(paths)) if (k !== 'default' && k !== 'true' && k !== 'false') add('FAIL', 'fork-key', `${id} fork on "correct" has key "${k}" (only "true", "false" or default can match)`);
    if (f.on === 'confidence') for (const k of Object.keys(paths)) if (k !== 'default' && !/^[a-z0-9-]+$/.test(k)) add('WARN', 'fork-key', `${id} fork key "${k}" looks unusual`);
    if (b.blockRef) {
      const fq = readJ(path.join(bundleDir, jsonRef(norm(b.blockRef))));
      if (fq) {
        if (f.rejoin === 'retry' && !/^(mcq-single@2|statement-judgment@|sequence-order@|match-categorize@|numeric-value@|math-workspace@)/.test(String(fq.type || ''))) add('WARN', 'retry-unheld', `${id} rejoins by retry but ${fq.type} may show the key during a retry (held types: mcq-single@2, statement-judgment, sequence-order, match-categorize, numeric-value, math-workspace)`);
        const hit = [];
        const scan = (v, where, depth) => {
          if (!v || typeof v !== 'object' || depth > 6) return;
          if (Array.isArray(v)) { v.forEach((x, i) => scan(x, `${where}[${i}]`, depth + 1)); return; }
          for (const [k, x] of Object.entries(v)) {
            if (k === 'feedback' && x && PROMISE.test(JSON.stringify(x))) hit.push(`${where}.feedback`);
            else scan(x, `${where}.${k}`, depth + 1);
          }
        };
        scan(fq.options, 'options', 0); scan(fq.items, 'items', 0);
        if (hit.length) add('WARN', 'fork-promise', `${id} question feedback promises the detour (${hit.slice(0, 2).join(', ')}): the control arm never sees it`);
      }
    }
    if (f.on === 'option' && b.blockRef) {
      const q = readJ(path.join(bundleDir, jsonRef(norm(b.blockRef))));
      const ids = new Set((Array.isArray(q?.options) ? q.options : []).map((o) => o?.id).filter(Boolean));
      if (ids.size) for (const k of Object.keys(paths)) if (k !== 'default' && !ids.has(k)) add('WARN', 'option-unknown', `${id} fork key "${k}" is not an option id of ${b.blockRef}`);
    }
    for (const [k, ref] of Object.entries(paths)) {
      if (!ref) continue;
      const file = path.join(bundleDir, jsonRef(norm(ref)));
      reached.add(path.resolve(file));
      const d = readJ(file);
      if (!d) { add('FAIL', 'detour-missing', `${id} path "${k}" file not found: ${ref}`); continue; }
      for (const x of lintDetour(d, bundleDir, ref)) add('FAIL', x.rule, x.msg);
    }
  });
  if (graded > MAX_FORKS) add('FAIL', 'fork-count', `${graded} graded forks (max ${MAX_FORKS}; learner chips do not count)`);
  if (choice >= 2 && !graded) add('WARN', 'whatif-many', 'only optional "What if" chips: nothing in the spine makes the learner try one');
  lintLesson.lastReached = reached;
  return out;
}

/** Lint a module's entryCheck (Q-135a S3): question files exist; compress ids name compressible, non-core spine entries. */
export function lintModule(mod, bundleDir, name = 'module') {
  const out = [];
  const add = (level, rule, msg) => out.push({ level, rule, msg: `${name}: ${msg}` });
  const ec = mod && mod.entryCheck;
  if (!ec || typeof ec !== 'object') return out;
  const qs = Array.isArray(ec.questions) ? ec.questions : [];
  if (qs.length !== 3) add('WARN', 'check-count', `entryCheck has ${qs.length} questions (3 is the norm)`);
  for (const q of qs) if (!readJ(path.join(bundleDir, jsonRef(norm(q))))) add('FAIL', 'check-missing', `entryCheck question not found: ${q}`);
  for (const [lref, ids] of Object.entries(ec.compress && typeof ec.compress === 'object' ? ec.compress : {})) {
    const lesson = readJ(path.join(bundleDir, jsonRef(norm(lref))));
    if (!lesson) { add('FAIL', 'check-missing', `entryCheck.compress lesson not found: ${lref}`); continue; }
    const spine = Array.isArray(lesson.blocks) ? lesson.blocks : [];
    for (const id of Array.isArray(ids) ? ids : []) {
      const e = spine.find((b) => b && typeof b === 'object' && (b.id ?? b.blockRef) === id);
      if (!e) add('FAIL', 'check-compress', `${lref}: "${id}" is not a spine entry`);
      else if (e.core === true) add('FAIL', 'check-compress', `${lref}: "${id}" is core and cannot compress`);
      else if (e.compressible !== true || !e.challenge) add('FAIL', 'check-compress', `${lref}: "${id}" is not marked compressible with a challenge`);
    }
  }
  return out;
}

/** Lint every lesson of a bundle dir, then orphan detours. */
export function lintBundle(bundleDir) {
  const out = [];
  const reached = new Set();
  const dir = path.join(bundleDir, 'lessons');
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json') && f !== 'manifest.json').sort() : [];
  for (const f of files) {
    const j = readJ(path.join(dir, f));
    if (!j || !Array.isArray(j.blocks)) continue;
    out.push(...lintLesson(j, bundleDir, f));
    for (const r of lintLesson.lastReached || []) reached.add(r);
  }
  const md = path.join(bundleDir, 'modules');
  if (fs.existsSync(md)) {
    for (const f of fs.readdirSync(md).filter((x) => x.endsWith('.json')).sort()) {
      const m = readJ(path.join(md, f));
      if (m) out.push(...lintModule(m, bundleDir, f));
    }
  }
  const dd = path.join(bundleDir, 'detours');
  if (fs.existsSync(dd)) {
    for (const f of fs.readdirSync(dd).filter((x) => x.endsWith('.json'))) {
      if (!reached.has(path.resolve(path.join(dd, f)))) out.push({ level: 'FAIL', rule: 'detour-orphan', msg: `detours/${f} is not reached by any fork` });
    }
  }
  return out;
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  const args = process.argv.slice(2);
  let results = [];
  const bi = args.indexOf('--bundle');
  if (bi !== -1) {
    const v = args[bi + 1];
    let dir = v && fs.existsSync(v) ? path.resolve(v) : null;
    if (!dir) { const { bundleFromArg } = await import('../tools/sim-test/lib/bundle.mjs'); dir = bundleFromArg(v); }
    results = lintBundle(dir);
  } else {
    const files = args.filter((a) => !a.startsWith('--'));
    if (!files.length) { console.error('Usage: node validators/flow-lint.mjs <lesson.json>... | --bundle <id|dir>'); process.exit(2); }
    for (const f of files) {
      const j = readJ(f);
      if (!j) { results.push({ level: 'FAIL', rule: 'read', msg: `${f}: not readable JSON` }); continue; }
      results.push(...lintLesson(j, path.dirname(path.dirname(path.resolve(f))), path.basename(f)));
    }
  }
  for (const r of results) console.log(`${r.level} ${r.rule}: ${r.msg}`);
  const fail = results.filter((r) => r.level === 'FAIL').length;
  const warn = results.filter((r) => r.level === 'WARN').length;
  console.log(`FLOW-LINT: ${fail ? 'FAIL' : 'PASS'} fail=${fail} warn=${warn}`);
  process.exit(fail ? 1 : 0);
}
