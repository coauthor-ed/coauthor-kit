#!/usr/bin/env node
// gates - one command for the checks of a lesson, judged against a baseline (docs/orchestration.md rule 2). Harness-agnostic.
//
//   node tools/gates.mjs <workdir> --bundle <id|dir> --lesson <L07> [--config <file>] [--baseline] [--only <name>]
// Config (default tools/gates.default.json, or <workdir>/gates.json when it exists): { "gates": [ { "name", "cmd": ["node", "..."], "timeout": 300 } ] }.
// Placeholders in cmd: {bundle} as given, {bundleDir} resolved absolute, {lesson} (L07), {lessonFile} (les-07.json), {lessonPath} (<bundleDir>/lessons/les-07.json).
// Each gate: PASS, WARN or FAIL by exit code and by FAIL / WARN lines in its output; full output in <workdir>/gates-last/<name>.txt.
// --baseline records the counts in <workdir>/baseline.json (run it once, before any edit). Later runs print NEW fail / warn per gate (above the baseline)
// and exit 1 when any gate has a NEW fail. Prints at most 30 lines.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from './sim-test/lib/args.mjs';
import { bundleFromArg } from './sim-test/lib/bundle.mjs';

const A = parseArgs(process.argv.slice(2), { tool: 'gates', file: import.meta.url, usage: 'node tools/gates.mjs <workdir> --bundle <id|dir> --lesson <L07> [--config <file>] [--baseline] [--only <name>]', val: ['bundle', 'lesson', 'config', 'only'], bool: ['baseline'] });
const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = A.pos[0];
if (!dir) { console.error('gates: need a work dir'); process.exit(2); }
fs.mkdirSync(dir, { recursive: true });
const bundle = A.val('bundle'), lesson = A.val('lesson');
const bundleDir = bundle ? (path.isAbsolute(bundle) ? bundle : bundleFromArg(bundle)) : '';
const num = lesson ? String(lesson).replace(/\D/g, '').padStart(2, '0') : '';
const sub = { bundle: bundle || '', bundleDir, lesson: lesson || '', lessonFile: num ? `les-${num}.json` : '', lessonPath: num ? path.join(bundleDir, 'lessons', `les-${num}.json`) : '', work: path.resolve(dir) };
const cfgPath = A.val('config') || (fs.existsSync(path.join(dir, 'gates.json')) ? path.join(dir, 'gates.json') : path.join(KIT, 'tools', 'gates.default.json'));
let gates = JSON.parse(fs.readFileSync(cfgPath, 'utf8')).gates || [];
if (A.val('only')) gates = gates.filter((g) => g.name === A.val('only'));
// only the known placeholders are filled; any other {word} (a JS object in a node -e argument) is left alone
const fill = (s) => s.replace(/\{(bundle|bundleDir|lesson|lessonFile|lessonPath|work)\}/g, (m, k) => sub[k]);
fs.mkdirSync(path.join(dir, 'gates-last'), { recursive: true });
const basePath = path.join(dir, 'baseline.json');
const base = fs.existsSync(basePath) && !A.has('baseline') ? JSON.parse(fs.readFileSync(basePath, 'utf8')) : {};
const res = {}; let newFail = 0, newWarn = 0;
const rows = [];
for (const g of gates) {
  const cmd = g.cmd.map(fill);
  const uses = [...new Set((g.cmd.join(' ').match(/\{(bundle|bundleDir|lesson|lessonFile|lessonPath|work)\}/g) || []))];
  const missing = uses.filter((u) => !sub[u.slice(1, -1)]);
  if (missing.length) { rows.push(`SKIP ${g.name}: needs ${missing.join(' ')} (pass --bundle / --lesson)`); continue; }
  const r = spawnSync(cmd[0], cmd.slice(1), { cwd: KIT, encoding: 'utf8', timeout: (g.timeout || 300) * 1000, maxBuffer: 64 * 1024 * 1024 });
  const text = (r.stdout || '') + (r.stderr || '');
  fs.writeFileSync(path.join(dir, 'gates-last', `${g.name}.txt`), text);
  // a tool's own summary (fail=N warn=N) wins over counting the words; a non-zero exit with no FAIL text counts as one fail
  const sf = text.match(/\bfail=(\d+)/i), sw = text.match(/\bwarn=(\d+)/i);
  const fails = sf ? +sf[1] : (text.match(/\bFAIL\b/g) || []).length + (r.status ? (/\bFAIL\b/.test(text) ? 0 : 1) : 0);
  const warns = sw ? +sw[1] : (text.match(/\bWARN\b/g) || []).length;
  res[g.name] = { fails, warns };
  const b = base[g.name] || { fails: 0, warns: 0 };
  const nf = Math.max(0, fails - b.fails), nw = Math.max(0, warns - b.warns);
  newFail += nf; newWarn += nw;
  rows.push(`${fails ? 'FAIL' : warns ? 'WARN' : 'PASS'} ${g.name}: fail ${fails} warn ${warns}${A.has('baseline') ? '' : ` | new fail ${nf} new warn ${nw}`}`);
}
if (A.has('baseline')) { fs.writeFileSync(basePath, JSON.stringify(res, null, 1)); rows.push(`baseline written: ${basePath}`); }
else rows.push(`NEW fail ${newFail}, warn ${newWarn}${Object.keys(base).length ? '' : ' (no baseline.json: run --baseline before editing)'}`);
for (const l of rows.slice(0, 30)) console.log(l);
process.exit(!A.has('baseline') && newFail ? 1 : 0);
