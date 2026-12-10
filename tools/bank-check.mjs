#!/usr/bin/env node
// bank-check - ONE check for a batch of bank questions (P-083): validate (with its mw-lint and thinking-lint rules) on the
// question files and their explanation slides, then bank-lint --ids. Prints only what needs action (FAIL / WARN lines, each
// with its id) and one summary line, so a writer or verifier runs it once per batch, not once per file or tool.
// Every agent step re-sends the whole context, so one call with a short answer is the cheap way to check.
//
//   node tools/bank-check.mjs --bundle <b> --ids a,b,...          the batch (B2 step 6, B2-verify step 4)
//   node tools/bank-check.mjs --bundle <b> --ids a,b --full       also writes the tools' whole output to build/scratch/<b>/bank-check.txt
//   node tools/bank-check.mjs --bundle <b>                        every question in questions/bank/ (no --ids: bank-lint's whole-bank rules too)
// Exit 1 on any FAIL. Last line: BANK-CHECK: PASS|FAIL ids=N fail=F warn=W[; act on: <ids>]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from './sim-test/lib/args.mjs';
import { bundleFromArg, defaultBundle } from './sim-test/lib/bundle.mjs';
import { noEngineAllowed, noEngineRefusal, ENGINE_EXPORT } from './staged-generation/lib/noEngine.mjs';

const A = parseArgs(process.argv.slice(2), { tool: 'bank-check', file: import.meta.url, usage: 'node tools/bank-check.mjs --bundle <b> [--ids a,b,...] [--full] [--no-engine "<why>" (operator: needs KIT_ALLOW_NO_ENGINE)]', val: ['bundle', 'ids', 'no-engine'], bool: ['full'] });
// P-087: --no-engine only with the operator's KIT_ALLOW_NO_ENGINE in the environment
if (A.has('no-engine') && !noEngineAllowed()) { console.log(noEngineRefusal('bank-check')); console.log('BANK-CHECK: FAIL ids=0 fail=1 warn=0; act on: engine'); process.exit(1); }
const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const B = A.val('bundle') ? bundleFromArg(A.val('bundle')) : defaultBundle();
const bundleArg = A.val('bundle') || path.basename(B);
const qdir = path.join(B, 'questions', 'bank');
const edir = path.join(B, 'explanations', 'bank');
const all = fs.existsSync(qdir) ? fs.readdirSync(qdir).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, '')).sort() : [];
const IDS = A.val('ids') ? String(A.val('ids')).split(',').map((x) => x.trim()).filter(Boolean) : all;
const rel = (f) => path.relative(process.cwd(), f).split(path.sep).join('/');

const missing = IDS.filter((id) => !fs.existsSync(path.join(qdir, `${id}.json`)));
const qfiles = IDS.filter((id) => !missing.includes(id)).map((id) => path.join(qdir, `${id}.json`));
// a question's slides: the files its explanationSlide names, plus explanations/bank/*<id>-* (the naming every brief uses)
const slides = new Set();
for (const f of qfiles) {
  const id = path.basename(f, '.json');
  let j = null;
  try { j = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { /* validate reports it */ }
  const refs = JSON.stringify(j?.explanationSlide || {}).match(/explanations\/bank\/[^"]+?\.json/g) || [];
  for (const r of refs) if (fs.existsSync(path.join(B, r))) slides.add(path.join(B, r));
  if (fs.existsSync(edir)) for (const s of fs.readdirSync(edir)) if (s.endsWith('.json') && s.includes(`${id}-`)) slides.add(path.join(edir, s));
}

const run = (args) => spawnSync(process.execPath, args, { cwd: process.cwd(), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const full = [];
const out = [];
let fail = 0, warn = 0;
const bad = new Set(missing);
for (const id of missing) { out.push(`FAIL missing: ${id} (no ${rel(path.join(qdir, `${id}.json`))})`); fail++; }
const idOf = (s) => { const m = /(q-[\w-]+?)(?:\.json|-s\d+|\b)/.exec(s); return m ? m[1] : null; };

// 1. validate: keep FAIL blocks and warn lines; the engine-core notes once
const files = [...qfiles, ...[...slides].sort()];
if (files.length) {
  const v = run([path.join(KIT, 'validators', 'validate.mjs'), ...files]);
  const text = `${v.stdout || ''}${v.stderr || ''}`;
  full.push(`$ validate ${files.length} file(s)\n${text}`);
  let cur = null;
  const notes = new Set();
  for (const line of text.split('\n')) {
    const head = /^(ok|FAIL)\s+(\S+)/.exec(line);
    if (head) { cur = head[2]; if (head[1] === 'FAIL') { fail++; const id = idOf(cur); if (id) bad.add(id); out.push(`FAIL validate ${rel(cur)}`); } continue; }
    const e = /^\s+- (.*)$/.exec(line);
    if (e) { out.push(`  - ${e[1]}`); continue; }
    const w = /^\s+warn: (.*)$/.exec(line);
    if (w) {
      if (/(engine|core) .*not found|core rules skipped/i.test(w[1])) { notes.add(w[1].replace(/^[\w-]+: /, '')); continue; }
      warn++; const id = idOf(cur || ''); if (id) bad.add(id); out.push(`WARN validate ${path.basename(cur || '')}: ${w[1]}`);
    }
  }
  if (v.status !== 0 && fail === 0) {
    let parseFails = 0;
    for (const f of files) {
      try { JSON.parse(fs.readFileSync(f, 'utf8')); } catch (err) {
        parseFails++; fail++;
        const id = idOf(f); if (id) bad.add(id);
        out.push(`FAIL validate ${rel(f)}: invalid JSON (${err.message})`);
      }
    }
    if (!parseFails) {
      fail++;
      out.push(`FAIL validate crashed (exit ${v.status}): ${text.trim().split('\n').slice(-2).join(' ')}`);
    }
  }
  // P-084: a batch with math-workspace items needs the engine math core; its rules (model-not-full, mistakes) are FAIL rules
  const hasMw = qfiles.some((f) => { try { return JSON.stringify(JSON.parse(fs.readFileSync(f, 'utf8'))).includes('math-workspace'); } catch { return false; } });
  for (const n of notes) {
    if (hasMw && !A.has('no-engine')) { fail++; out.push(`FAIL engine: ${n}. the maths rules did not run. Stop and report this line; never pass --no-engine. Fix: ${ENGINE_EXPORT} and run again`); }
    else out.push(`note: ${n}`);
  }
}

// 2. bank-lint: FAIL / WARN lines as they are (each names its ids); drop its "checked" and PASS lines
const bl = run([path.join(KIT, 'validators', 'bank-lint.mjs'), '--bundle', bundleArg, ...(A.val('ids') ? ['--ids', qfiles.map((f) => path.basename(f, '.json')).join(',') || '-'] : [])]);
const bltext = `${bl.stdout || ''}${bl.stderr || ''}`;
full.push(`$ bank-lint\n${bltext}`);
let blFail = 0, blWarn = 0;
for (const line of bltext.split('\n')) {
  const s = /^BANK-LINT: \S+ fail=(\d+) warn=(\d+)/.exec(line);
  if (s) { blFail = Number(s[1]); blWarn = Number(s[2]); continue; }
  if (/^(FAIL|WARN) /.test(line)) { out.push(line.length > 600 ? `${line.slice(0, 600)} ...` : line); for (const id of IDS) if (line.includes(id)) bad.add(id); }
}
if (bl.status !== 0 && !/^BANK-LINT:/m.test(bltext)) { fail++; out.push(`FAIL bank-lint did not run: ${bltext.trim().split('\n').slice(-2).join(' ')}`); }
fail += blFail; warn += blWarn;

if (A.has('full')) {
  const f = path.join(process.cwd(), 'build', 'scratch', path.basename(B), 'bank-check.txt');
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, full.join('\n'));
  out.push(`full output: ${rel(f)}`);
}
for (const l of out) console.log(l);
const fix = IDS.filter((id) => bad.has(id));
console.log(`BANK-CHECK: ${fail ? 'FAIL' : 'PASS'} ids=${IDS.length} fail=${fail} warn=${warn}${fix.length ? `; act on: ${fix.join(',')}` : ''}`);
process.exit(fail ? 1 : 0);
