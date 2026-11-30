#!/usr/bin/env node
// orch-lint - check an orchestration work dir (docs/orchestration.md): briefs, reports, defect lists, ledger. Harness-agnostic.
//
//   node tools/orch-lint.mjs <workdir>
// briefs/*.md: WARN over 60 lines, FAIL over 80; WARN a build or fix brief with no KNOWN FAULTS block; WARN no Report section.
// reports/*.md: first non-empty line must hold STATUS DONE|BLOCKED|PARTIAL (FAIL); WARN over 25 lines, FAIL over 40.
// defects/*.md: each numbered line is "n. [S1|S2|S3] where - what - proof - fix" (WARN when it has fewer than 3 " - " parts).
// stop/NN-role.txt: reports/NN-role.md must exist with first line STATUS PARTIAL (FAIL; a stopped worker leaves a PARTIAL report).
// LEDGER.md: columns WI, role, agentId, status, peak must exist (FAIL); rows with the same cell count (WARN); a DONE row with no peak (WARN).
// A brief with no report yet is listed as open (not an error). Prints at most 30 lines. Exit 1 on any FAIL.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from './sim-test/lib/args.mjs';

const A = parseArgs(process.argv.slice(2), { tool: 'orch-lint', file: import.meta.url, usage: 'node tools/orch-lint.mjs <workdir>' });
const dir = A.pos[0];
if (!dir || !fs.existsSync(dir)) { console.error('orch-lint: work dir not found: ' + dir); process.exit(2); }
const out = []; let fails = 0, warns = 0;
const add = (lvl, msg) => { out.push(`${lvl} ${msg}`); if (lvl === 'FAIL') fails++; else warns++; };
const ls = (sub) => { const p = path.join(dir, sub); return fs.existsSync(p) ? fs.readdirSync(p).filter((f) => f.endsWith('.md')).sort() : []; };
const read = (p) => fs.readFileSync(p, 'utf8');
const lines = (t) => t.replace(/\n+$/, '').split('\n');

const open = [];
for (const f of ls('briefs')) {
  const t = read(path.join(dir, 'briefs', f)), n = lines(t).length;
  if (n > 80) add('FAIL', `briefs/${f}: ${n} lines (max 60)`); else if (n > 60) add('WARN', `briefs/${f}: ${n} lines (max 60)`);
  if (/(build|fix)/i.test(f) && !/KNOWN FAULTS/.test(t)) add('WARN', `briefs/${f}: no KNOWN FAULTS block`);
  if (!/^#+\s*Report/mi.test(t)) add('WARN', `briefs/${f}: no Report section`);
  if (!fs.existsSync(path.join(dir, 'reports', f))) open.push(f.replace(/\.md$/, ''));
}
for (const f of ls('reports')) {
  const L = lines(read(path.join(dir, 'reports', f))), first = L.find((x) => x.trim()) || '';
  if (!/STATUS\s*:?\s*(DONE|BLOCKED|PARTIAL)/i.test(first)) add('FAIL', `reports/${f}: first line has no STATUS DONE|BLOCKED|PARTIAL`);
  if (L.length > 40) add('FAIL', `reports/${f}: ${L.length} lines (max 25)`); else if (L.length > 25) add('WARN', `reports/${f}: ${L.length} lines (max 25)`);
}
const stopDir = path.join(dir, 'stop');
for (const f of fs.existsSync(stopDir) ? fs.readdirSync(stopDir).filter((x) => x.endsWith('.txt')).sort() : []) {
  const rp = path.join(dir, 'reports', f.replace(/\.txt$/, '.md'));
  if (!fs.existsSync(rp)) { add('FAIL', `stop/${f}: no reports/${path.basename(rp)} (a stopped worker writes a STATUS PARTIAL report)`); continue; }
  const first = lines(read(rp)).find((x) => x.trim()) || '';
  if (!/STATUS\s*:?\s*PARTIAL/i.test(first)) add('FAIL', `stop/${f}: reports/${path.basename(rp)} first line is not STATUS PARTIAL`);
}
for (const f of ls('defects')) {
  let bad = 0, num = 0;
  for (const l of lines(read(path.join(dir, 'defects', f)))) {
    if (!/^\d+\./.test(l)) continue;
    num++;
    if (!/^\d+\.\s*\[S[123]\]/.test(l) || (l.split(' - ').length < 3)) bad++;
  }
  if (bad) add('WARN', `defects/${f}: ${bad} of ${num} lines not in "n. [S1|S2|S3] where - what - proof - fix" form`);
}
const lg = path.join(dir, 'LEDGER.md');
if (fs.existsSync(lg)) {
  const rows = lines(read(lg)).filter((l) => l.trim().startsWith('|') && !/^\|[\s|:-]+$/.test(l)).map((l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim()));
  if (rows.length) {
    const head = rows[0].map((h) => h.toLowerCase());
    for (const col of ['wi', 'role', 'agentid', 'status', 'peak']) if (!head.some((h) => h.startsWith(col))) add('FAIL', `LEDGER.md: no column "${col}"`);
    const si = head.findIndex((h) => h.startsWith('status')), pi = head.findIndex((h) => h.startsWith('peak'));
    rows.slice(1).forEach((r, i) => {
      if (r.length !== head.length) add('WARN', `LEDGER.md row ${i + 1}: ${r.length} cells, header has ${head.length}`);
      else if (si >= 0 && pi >= 0 && /^DONE/i.test(r[si]) && !r[pi]) add('WARN', `LEDGER.md row ${i + 1} (${r[1]}): DONE with no peak context`);
    });
  } else add('WARN', 'LEDGER.md: no table rows');
} else add('WARN', 'no LEDGER.md');

console.log(`orch-lint ${dir}: ${fails} FAIL, ${warns} WARN; briefs without a report yet: ${open.length ? open.join(', ') : 'none'}`);
for (const l of out.slice(0, 28)) console.log(l);
if (out.length > 28) console.log(`... ${out.length - 28} more`);
process.exit(fails ? 1 : 0);
