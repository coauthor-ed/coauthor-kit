#!/usr/bin/env node
// Test for orch-lint.mjs and gates.mjs. Temp dirs only.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const run = (f, args) => spawnSync('node', [path.join(here, f), ...args], { encoding: 'utf8' });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'orch-'));
const w = (rel, text) => { const p = path.join(tmp, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); };
let n = 0; const ok = (name) => { n++; console.log('ok  ' + name); };

// orch-lint: a good dir
w('briefs/01-builder-build.md', '# Brief\n\n## Known faults\nKNOWN FAULTS\n1 x\n\n## Report\nSTATUS\n');
w('reports/01-builder-build.md', 'STATUS DONE\nfiles: a\n');
w('defects/01-verifier-round1.md', '1. [S2] page 3 - text unclear - dump.txt:4 - reword\n');
w('LEDGER.md', '| WI | role | agentId | status | peak K |\n|---|---|---|---|---|\n| 1 | builder | a1 | DONE | 120 |\n');
let r = run('orch-lint.mjs', [tmp]);
assert.equal(r.status, 0, r.stdout); assert.match(r.stdout, /0 FAIL, 0 WARN/); ok('good dir passes');

// bad: report without STATUS, long brief, bad defect line, ledger DONE without peak
w('reports/02-x.md', 'all done\n');
w('briefs/02-x-build.md', Array(70).fill('line').join('\n') + '\n');
w('defects/02-v-round1.md', '1. no severity here\n');
w('LEDGER.md', '| WI | role | agentId | status | peak K |\n|---|---|---|---|---|\n| 1 | builder | a1 | DONE | |\n');
r = run('orch-lint.mjs', [tmp]);
assert.equal(r.status, 1); assert.match(r.stdout, /reports\/02-x\.md: first line has no STATUS/); assert.match(r.stdout, /70 lines|71 lines/);
assert.match(r.stdout, /not in "n\. \[S1/); assert.match(r.stdout, /DONE with no peak/); assert.match(r.stdout, /no KNOWN FAULTS/); ok('bad dir flags 1 FAIL kind + warnings');

// stop file: no report FAIL, DONE report FAIL, PARTIAL report OK
const sd = fs.mkdtempSync(path.join(os.tmpdir(), 'orch-stop-'));
const ws = (rel, text) => { const p = path.join(sd, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); };
ws('LEDGER.md', '| WI | role | agentId | status | peak K |\n|---|---|---|---|---|\n| 1 | builder | a1 | PARTIAL | 120 |\n');
ws('briefs/01-builder-build.md', '# Brief\nKNOWN FAULTS\n## Report\n');
ws('stop/01-builder-build.txt', 'stop\n');
r = run('orch-lint.mjs', [sd]);
assert.equal(r.status, 1, r.stdout); assert.match(r.stdout, /stop\/01-builder-build\.txt: no reports\/01-builder-build\.md/); ok('stop file without a report fails');
ws('reports/01-builder-build.md', 'STATUS DONE\n');
r = run('orch-lint.mjs', [sd]);
assert.equal(r.status, 1, r.stdout); assert.match(r.stdout, /first line is not STATUS PARTIAL/); ok('stop file with a DONE report fails');
ws('reports/01-builder-build.md', 'STATUS PARTIAL\ndone: a; next: b\n');
r = run('orch-lint.mjs', [sd]);
assert.equal(r.status, 0, r.stdout); assert.match(r.stdout, /0 FAIL, 0 WARN/); ok('stop file with a PARTIAL report passes');
fs.rmSync(sd, { recursive: true, force: true });

// gates: fake config, baseline then a new failure
const cfg = path.join(tmp, 'cfg.json');
const gate = (name, code) => ({ name, cmd: ['node', '-e', code], timeout: 20 });
fs.writeFileSync(cfg, JSON.stringify({ gates: [gate('a', 'console.log("WARN one")'), gate('b', 'console.log("fine")'), gate('c', 'console.log("X: PASS fail=0 warn=2")')] }));
const gd = path.join(tmp, 'g'); 
r = run('gates.mjs', [gd, '--config', cfg, '--baseline']);
assert.equal(r.status, 0, r.stdout); assert.match(r.stdout, /baseline written/); ok('baseline written');
r = run('gates.mjs', [gd, '--config', cfg]);
assert.equal(r.status, 0, r.stdout); assert.match(r.stdout, /NEW fail 0, warn 0/); assert.match(r.stdout, /warn 2 \| new fail 0 new warn 0/); ok('same as baseline: no new');
fs.writeFileSync(cfg, JSON.stringify({ gates: [gate('a', 'console.log("WARN one");console.log("FAIL two")'), gate('b', 'process.exit(3)'), gate('c', 'console.log("fail=0 warn=2")')] }));
r = run('gates.mjs', [gd, '--config', cfg]);
assert.equal(r.status, 1, r.stdout); assert.match(r.stdout, /FAIL a: fail 1 warn 1 \| new fail 1/); assert.match(r.stdout, /FAIL b: fail 1/); assert.match(r.stdout, /NEW fail 2/); ok('new failures counted, exit 1');
assert.ok(fs.existsSync(path.join(gd, 'gates-last', 'a.txt'))); ok('output kept per gate');
// a {word} inside a node -e argument is not a placeholder (P-AG-03 finding)
fs.writeFileSync(cfg, JSON.stringify({ gates: [gate('o', 'const {spawnSync}={spawnSync:1};console.log("ok")'), { name: 'needs', cmd: ['node', '-e', '0', '{lessonPath}'] }] }));
r = run('gates.mjs', [path.join(tmp, 'g2'), '--config', cfg, '--baseline']);
assert.equal(r.status, 0, r.stdout); assert.match(r.stdout, /PASS o:/); assert.match(r.stdout, /SKIP needs: needs \{lessonPath\}/); ok('inline braces kept, known placeholder without --lesson is skipped');
// scope-guard: snapshot, edit inside scope (ok), outside scope (flagged), drop a key from a json (flagged)
const sg = path.join(tmp, 'sg'); fs.mkdirSync(path.join(sg, 'lessons'), { recursive: true }); fs.mkdirSync(path.join(sg, 'q'), { recursive: true });
fs.writeFileSync(path.join(sg, 'manifest.json'), JSON.stringify({ title: 'x', cast: [1], lessons: [] }));
fs.writeFileSync(path.join(sg, 'lessons', 'a.json'), JSON.stringify({ id: 'a' }));
const snap = path.join(tmp, 'snap.json');
r = run('scope-guard.mjs', ['snapshot', sg, '--out', snap]); assert.equal(r.status, 0);
fs.writeFileSync(path.join(sg, 'lessons', 'a.json'), JSON.stringify({ id: 'a', blocks: [] })); fs.writeFileSync(path.join(sg, 'q', 'new.json'), '{}');
r = run('scope-guard.mjs', ['check', sg, '--snap', snap, '--allow', 'lessons/**,q/**']); assert.equal(r.status, 0, r.stdout); assert.match(r.stdout, /clean/); ok('scope-guard: in-scope edits are clean');
fs.writeFileSync(path.join(sg, 'manifest.json'), JSON.stringify({ lessons: [1] }));
r = run('scope-guard.mjs', ['check', sg, '--snap', snap, '--allow', 'lessons/**,q/**']); assert.equal(r.status, 1);
assert.match(r.stdout, /CHANGED  manifest\.json/); assert.match(r.stdout, /DROPPED KEYS manifest\.json: title, cast/); ok('scope-guard: outside edit and dropped keys flagged');
r = run('scope-guard.mjs', ['check', sg, '--snap', snap, '--allow', 'lessons/**,q/**,manifest.json']); assert.equal(r.status, 1); assert.match(r.stdout, /DROPPED KEYS/); ok('scope-guard: dropped keys flagged even when the file is allowed');
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`test-orch: ${n} checks passed`);
