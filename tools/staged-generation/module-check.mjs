#!/usr/bin/env node
// module-check - the Stage 4 gate (briefs/stage4-module.md), also the --commit check of the stage4 unit.
//
//   node tools/staged-generation/module-check.mjs <bundle id | dir> [--part NN]
//
//   exists      modules/<Bundle>.json (with --part: at least one modules/mod-NN-*.json)
//   validate    validators/validate.mjs over those module files and the lesson files in scope
//   refs        every lessons[].lessonRef resolves to a lesson file; every lesson file in scope is listed
//   dp (TODO)   a lesson whose OUTLINE.md section has a `Decision problem:` line but no decision-problem@1 item yet:
//               prints the one-line run for it (briefs/decision-problem.md). Never a FAIL: it is its own run.
// Exit 1 on any FAIL, 2 on usage.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { KIT_ROOT, bundleFromArg, defaultBundle } from '../sim-test/lib/bundle.mjs';

const args = process.argv.slice(2);
const pi = args.indexOf('--part');
const part = pi >= 0 ? args[pi + 1] : null;
const pos = args.filter((a, i) => !a.startsWith('--') && !(pi >= 0 && i === pi + 1));
const B = pos[0] ? bundleFromArg(pos[0]) : defaultBundle();
if (!B || (pi >= 0 && !/^\d+$/.test(part || ''))) { console.error('usage: node tools/staged-generation/module-check.mjs <bundle> [--part NN]'); process.exit(2); }
const id = path.basename(B);
let fails = 0;
const FAIL = (s) => { fails++; console.log(`  FAIL ${s}`); };
const ls = (d, f) => { try { return fs.readdirSync(path.join(B, d)).filter(f).sort(); } catch { return []; } };

const mods = part ? ls('modules', (f) => f.startsWith(`mod-${part}-`) && f.endsWith('.json')) : ls('modules', (f) => f === `${id}.json`);
const lessons = ls('lessons', (f) => f.endsWith('.json') && (!part || f.startsWith(`les-${part}-`)));
if (!mods.length) FAIL(`exists: no ${part ? `modules/mod-${part}-*.json` : `modules/${id}.json`}`);

const files = [...mods.map((f) => path.join(B, 'modules', f)), ...lessons.map((f) => path.join(B, 'lessons', f))];
if (files.length) {
  const r = spawnSync(process.execPath, [path.join(KIT_ROOT, 'validators/validate.mjs'), ...files], { encoding: 'utf8' });
  if (r.status !== 0) {
    const bad = (r.stdout || '').split('\n').filter((l) => /^(FAIL|\s+- )/.test(l)).slice(0, 12);
    FAIL(`validate: ${bad.length ? `\n${bad.join('\n')}` : (r.stderr || '').trim().split('\n').pop()}`);
  }
}

const listed = new Set();
for (const f of mods) {
  let m;
  try { m = JSON.parse(fs.readFileSync(path.join(B, 'modules', f), 'utf8')); } catch (e) { FAIL(`refs: modules/${f} is not JSON (${e.message})`); continue; }
  for (const l of Array.isArray(m.lessons) ? m.lessons : []) {
    const ref = String(l?.lessonRef || '');
    if (!ref) continue; // validate reports it
    if (!fs.existsSync(path.join(B, ref))) FAIL(`refs: modules/${f} lessonRef ${ref} has no file`);
    listed.add(path.basename(ref));
  }
}
if (mods.length) for (const f of lessons) if (!listed.has(f)) FAIL(`refs: lessons/${f} is in no module's lessons list`);

// Decision problems planned in the outline (Stage 1b) but not built yet.
const outlines = [path.join(B, 'OUTLINE.md'), ...ls('parts', () => true).map((d) => path.join(B, 'parts', d, 'OUTLINE.md'))].filter((f) => fs.existsSync(f));
for (const f of outlines) {
  let cur = null;
  for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
    const h = line.match(/^##\s+(L\d{2}(?:-\d{2})*)\b/);
    if (h) { cur = h[1]; continue; }
    if (!cur || !/Decision problem:/i.test(line)) continue;
    const lf = path.join(B, 'lessons', `les-${cur.slice(1).toLowerCase()}.json`);
    if (part && !path.basename(lf).startsWith(`les-${part}-`)) continue;
    let built = false;
    try {
      for (const b of JSON.parse(fs.readFileSync(lf, 'utf8')).blocks || []) {
        try { if (/^decision-problem@/.test(String(JSON.parse(fs.readFileSync(path.join(B, b.blockRef || ''), 'utf8')).type))) built = true; } catch { /* refs/validate report it */ }
      }
    } catch { continue; }
    if (!built) console.log(`  TODO dp: ${cur} plans a decision problem, none built. Run: Read briefs/decision-problem.md. Bundle ${id}, lesson ${cur}, outline line: ${line.trim().slice(0, 120)}`);
  }
}

console.log(fails ? `FAIL: module-check ${id}${part ? ` part ${part}` : ''}: ${fails} problem(s)` : `PASS: module-check ${id}${part ? ` part ${part}` : ''}: ${mods.length} module(s), ${lessons.length} lesson(s)`);
process.exit(fails ? 1 : 0);
