#!/usr/bin/env node
// Self-test for tools/bank-app-check.mjs on tools/staged-generation/test-fixtures/bank-app/courses/fx-bank (real browser, ports 10630-10639).
//   node tools/test-bank-app-check.mjs        -> last line: TEST-BANK-APP-CHECK: PASS n/n | FAIL ...
// Cases: (1) fixture passes, 4 items scored full, shelf ok, <= 6 shots; (2) a copy with a broken answer key fails naming that item;
// (3) a copy with one ai-draft item fails naming it. Temp copies are removed.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runAppCheck } from './bank-app-check.mjs';

const FX = path.join(path.dirname(fileURLToPath(import.meta.url)), 'staged-generation/test-fixtures/bank-app/courses/fx-bank');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bank-app-check-'));
const run = (bundle) => runAppCheck({ bundle, ports: '10630-10639', browsers: 'chromium', quiet: true });
const fails = [];
let total = 0;
const check = (ok, msg) => { total++; if (!ok) fails.push(msg); };
const copy = (name, edit) => {
  const d = path.join(tmp, name, 'fx-bank');
  fs.cpSync(FX, d, { recursive: true, filter: (s) => !s.includes(path.sep + 'build') });
  const f = path.join(d, 'questions/bank/q-bank-001.json');
  const j = JSON.parse(fs.readFileSync(f, 'utf8'));
  edit(j);
  fs.writeFileSync(f, JSON.stringify(j, null, 2));
  return d;
};
try {
  const a = await run(FX);
  check(a.pass, `case1 expected PASS: ${a.line}`);
  check(a.score.length === 4 && a.score.every((r) => r.score >= 0.999), 'case1 expected 4 items scored full');
  check(a.shelf?.wizard?.bank?.count === 4, 'case1 shelf count');
  check(fs.readdirSync(path.join(FX, 'build/app-check')).filter((f) => f.endsWith('.jpg')).length <= 6, 'case1 more than 6 shots');
  fs.rmSync(path.join(FX, 'build'), { recursive: true, force: true });

  const b = await run(copy('broken', (j) => { j.correctOptionId = 'zz'; }));
  check(!b.pass && b.failures.some((m) => m.includes('q-bank-001')), `case2 expected FAIL naming q-bank-001: ${b.line}`);

  const c = await run(copy('draft', (j) => { j.authoring.status = 'ai-draft'; }));
  check(!c.pass && c.failures.some((m) => m.includes('q-bank-001') && /draft/.test(m)), `case3 expected FAIL naming q-bank-001 draft: ${c.line}`);
} catch (e) {
  check(false, 'exception: ' + e.message);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
for (const f of fails) console.log('FAIL ' + f);
console.log(fails.length ? `TEST-BANK-APP-CHECK: FAIL ${fails.length}/${total}` : `TEST-BANK-APP-CHECK: PASS ${total}/${total}`);
process.exit(fails.length ? 1 : 0);
