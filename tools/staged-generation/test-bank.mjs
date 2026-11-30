#!/usr/bin/env node
// test-bank - checks for the bank track's park keys and B2-verify gate (next.mjs --bank, orchestrate.mjs --bank, blind-solve.mjs --bank),
// blind-solve's labels, map, grading of every objective type and mark gates (_src, --hand), validators/bank-lint.mjs, the
// indented intent line under a Question list entry, and orchestrate's own ledger events and BANK QUALITY lines; on synthetic
// bundles in a temp dir. Q-121: the practice tag (plan line, bank entry), maths bank-lint rules, blind-solve maths types.
// P-020: olympiad tier, sd accepted tokens, fraction answers, lint false hits, after-lesson skips, cites, approve --bank.
//   node tools/staged-generation/test-bank.mjs        PASS/FAIL per check; exit 1 on any FAIL
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BLIND = path.resolve(HERE, '..', 'blind-solve.mjs');
const LINT = path.resolve(HERE, '..', '..', 'validators', 'bank-lint.mjs');
let fails = 0, n = 0;
const t = (name, ok, extra = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `\n      ${String(extra).slice(0, 600)}`}`); };

const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'test-bank-'));
const B = path.join(repo, 'courses', 'bk');
const run = (tool, ...a) => spawnSync(process.execPath, [tool, ...a], { encoding: 'utf8', cwd: repo });
const orch = (...a) => run(path.join(HERE, 'orchestrate.mjs'), '--repo', repo, '--bundle', 'bk', ...a);
const auto = (...a) => orch('--harness', 'claude-code', '--bank', '--auto', '--bank-batch-size', '2', '--no-bundled-docs', ...a);
const units = () => JSON.parse(run(path.join(HERE, 'next.mjs'), '--repo', repo, '--bundle', 'bk', '--bank', '--units', '--bank-batch-size', '2').stdout);
const blind = (...a) => run(BLIND, ...a, '--bundle', B, '--bank');
const q = (id, key) => fs.writeFileSync(path.join(B, 'questions', 'bank', `${id}.json`), JSON.stringify({ id, type: 'numeric-value@1', stem: { en: 'Take g = 10 m/s^2. PE of 2 kg at 3 m, in J?' }, expectedValue: key, tolerance: 0.5, unit: 'J' }));
const first = (r) => r.stdout.split('\n')[0];
// P-087: --no-engine is the operator's override (KIT_ALLOW_NO_ENGINE); these tests run as the operator unless a case drops it
process.env.KIT_ALLOW_NO_ENGINE = 'test-bank fixtures';
try {
  fs.writeFileSync(path.join(repo, 'AGENTS.md'), 'x\n');
  fs.mkdirSync(path.join(B, 'questions', 'bank'), { recursive: true });
  fs.writeFileSync(path.join(B, 'FIGURES.md'), 'none\n');
  fs.mkdirSync(path.join(B, 'source'), { recursive: true });
  fs.writeFileSync(path.join(B, 'source', 'source.txt'), `${'line\n'.repeat(11)}Potential energy PE = mgh, where m is mass, g is gravity and h is height.\n${'line\n'.repeat(5)}`);
  fs.writeFileSync(path.join(B, 'GENERATION-LOG.md'), '## Stage B1 - Bank plan\nModel: test\n\n## Stage B2 - q\nModel: test\n');
  fs.writeFileSync(path.join(B, 'BANK-PLAN.md'), '## Question list\n' + ['q1 a', 'q2 a', 'q3 b', 'q4 b'].map((x) => `- ${x.split(' ')[0]} - numeric-value@1 - ${x.split(' ')[1]} - easy\n`).join(''));

  let u = units();
  t('B2 unit ids are question ranges', JSON.stringify(u.units.map((x) => x.id)) === '["b2:q1..q2","b2:q3..q4"]', JSON.stringify(u.units.map((x) => x.id)));
  t('B2 units carry one check per question id', u.units[0].checks.map((c) => c.key).join() === 'q1,q2', JSON.stringify(u.units[0].checks));
  t('B2 per-id checks run bank-lint --ids', /^node validators\/validate\.mjs \S+q1\.json && node validators\/bank-lint\.mjs --bundle bk --ids q1$/.test(u.units[0].checks[0].cmd), u.units[0].checks[0].cmd);

  let r = orch('--park', 'b2:q3..q4', 'check failed twice');
  t('--park takes a B2 batch id and stores one key per question', r.status === 0 && /b2:q3, b2:q4/.test(r.stdout), r.stdout + r.stderr);
  r = orch('--park', 'b2:q9', 'x');
  t('--park refuses an id not in the plan', r.status === 2, r.stdout + r.stderr);
  q('q1', 60); q('q2', 58.8);
  u = units();
  t('written questions get a B2-verify unit; parked ones are blocked, not offered', u.units.map((x) => x.id).join() === 'b2-verify:q1..q2' && u.blocked.map((x) => x.unit).join() === 'b2:q3,b2:q4', JSON.stringify(u).slice(0, 600));
  r = auto('--only', 'b3');
  t('--only b3 stops while B2-verify has work', /^ORCH-STATUS: STOPPED .*b2-verify not finished/.test(first(r)), first(r));
  r = auto();
  t('auto text prints the bank park command', /--bank --park <unit id>/.test(r.stdout) && !/--park <lesson>\/<scene>/.test(r.stdout), r.stdout.slice(-1500));
  t('auto status command carries --bank', /--bundle bk --bank --status/.test(r.stdout), '');
  t('auto final summary asks for the BANK QUALITY lines', /copy the BANK QUALITY lines from the final COMPLETE output/.test(r.stdout), r.stdout.slice(-1200));
  r = auto('--only', 'b2-verify');
  t('--only b2-verify: verify units, no build-pass wording, log step: units log themselves', /Stage: B2-verify/.test(r.stdout) && !/ONLY the build pass/.test(r.stdout) && /Bank units log their own section with node tools\/log\.mjs add/.test(r.stdout), r.stdout.slice(0, 1500));

  fs.mkdirSync(path.join(repo, 'build'), { recursive: true });
  fs.writeFileSync(path.join(repo, 'build', 'a.json'), JSON.stringify({ q1: 60, q2: 60, _src: { q1: 'source.txt:12 PE = mgh', q2: 'source.txt:12 PE = mgh' } }));
  r = blind('grade', '--ids', 'q1,q2', '--answers', `@${path.join(repo, 'build', 'a.json')}`);
  t('blind-solve grade --bank finds the wrong key', r.status === 1 && /MISMATCH q2/.test(r.stdout), r.stdout + r.stderr);
  r = blind('mark', '--ids', 'q1,q2');
  t('mark refuses a question without a passing grade, marks the other', r.status === 1 && /marked q1 PASS/.test(r.stdout) && /q2: no passing grade/.test(r.stdout), r.stdout + r.stderr);
  q('q2', 60);
  blind('grade', '--ids', 'q2', '--answers', `@${path.join(repo, 'build', 'a.json')}`);
  r = blind('mark', '--ids', 'q2', '--fixed', 'q2: key used g 9.8; plan says 10');
  t('mark --fixed records FIXED with a note that holds ";"', r.status === 0 && /- q2 FIXED \S+ \S+ key used g 9.8; plan says 10/.test(fs.readFileSync(path.join(B, 'BANK-VERIFY.md'), 'utf8')), r.stdout + r.stderr);
  r = auto();
  t('only parked questions left: COMPLETE, B3 not offered', /^ORCH-STATUS: COMPLETE .*2 parked/.test(first(r)) && /B3 is not offered while a question is parked/.test(r.stdout), r.stdout);
  t('COMPLETE prints BANK QUALITY with the verify fixed count', /BANK QUALITY\nverify covers 2\/2\nverify: fixed 1 of 2 question/.test(r.stdout), r.stdout.slice(-600));
  const ev = fs.readFileSync(path.join(repo, 'build', 'scratch', 'bk', 'orchestrate-ledger.ndjson'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  t('orchestrate writes its own handout and done events', ev.some((e) => e.kind === 'handout' && /b2-verify:q1\.\.q2/.test(e.text)) && ev.some((e) => e.kind === 'done' && e.unit === 'b2-verify:q1..q2'), JSON.stringify(ev).slice(0, 800));
  t('a unit still pending is not handed out twice', ev.filter((e) => e.kind === 'handout' && /b2-verify:q1\.\.q2/.test(e.text)).length === 1, JSON.stringify(ev.filter((e) => e.kind === 'handout')));
  r = run(path.join(HERE, 'next.mjs'), '--repo', repo, '--bundle', 'bk', '--bank');
  t('next.mjs --bank names the parked questions', /B3 is not offered while bank questions are parked \(2\)/.test(r.stdout), r.stdout + r.stderr);
  r = orch('--bank', '--status');
  t('--bank --status shows written, verified and parked counts', /b2 +write +done +2\/4/.test(r.stdout) && /b2-verify check +done +2\/4/.test(r.stdout) && /parked \(2\)/.test(r.stdout), r.stdout);

  r = orch('--unpark', 'b2:q3..q4');
  q('q3', 60); q('q4', 60);
  u = units();
  t('after unpark + write, only the new batch is verified', u.units.map((x) => x.id).join() === 'b2-verify:q3..q4', JSON.stringify(u.units.map((x) => x.id)));
  fs.writeFileSync(path.join(repo, 'build', 'b.json'), JSON.stringify({ q3: 60, q4: 60, _src: { q3: 'source.txt:12 PE = mgh', q4: 'source.txt:12 PE = mgh' } }));
  blind('grade', '--ids', 'q3,q4', '--answers', `@${path.join(repo, 'build', 'b.json')}`);
  blind('mark', '--ids', 'q3,q4');
  u = units();
  t('every question written and verified: B3 is offered', u.stage === 'b3' && u.units.map((x) => x.id).join() === 'b3:assemble', JSON.stringify(u).slice(0, 300));
  t('the B3 check runs bank-lint on the whole bank', /&& node validators\/bank-lint\.mjs --bundle bk$/.test(u.units[0].check || ''), u.units[0].check);
  q('q1', 61);
  u = units();
  t('an edit after the mark makes the question unverified again', u.stage === 'b2-verify' && u.units[0].id === 'b2-verify:q1', JSON.stringify(u.units.map((x) => x.id)));
  r = blind('verified', '--ids', 'q1');
  t('blind-solve verified fails on an edited question', r.status === 1 && /edited after its mark/.test(r.stdout), r.stdout);
  q('q1', 60);
  r = orch('--park', 'b3:assemble', 'filter 1301');
  t('b3:assemble parks; COMPLETE with it parked', r.status === 0 && /^ORCH-STATUS: COMPLETE/.test(first(auto())), r.stdout + r.stderr);
  orch('--unpark', 'b3:assemble');
  t('unpark b3:assemble offers B3 again', /^ORCH-STATUS: CONTINUE/.test(first(auto())) && /Stage: B3/.test(auto().stdout), '');
} finally {
  fs.rmSync(repo, { recursive: true, force: true });
}

// ---- blind-solve labels and types, mark gates, bank-lint, intent lines (second synthetic bundle) ----
const repo2 = fs.mkdtempSync(path.join(os.tmpdir(), 'test-bank2-'));
const B2 = path.join(repo2, 'courses', 'bk2');
const QB = path.join(B2, 'questions', 'bank');
const run2 = (tool, ...a) => spawnSync(process.execPath, [tool, ...a], { encoding: 'utf8', cwd: repo2 });
const blind2 = (...a) => run2(BLIND, ...a, '--bundle', B2, '--bank');
const lint = (...a) => run2(LINT, '--bundle', B2, ...a);
const put = (j) => fs.writeFileSync(path.join(QB, `${j.id}.json`), JSON.stringify(j));
const txt = (en) => ({ en });
const map2 = (id) => JSON.parse(fs.readFileSync(path.join(repo2, 'build', 'scratch', 'bk2', `blind-map-${id}.json`), 'utf8')).items;
const L = 'ABCDEFGH';
try {
  fs.writeFileSync(path.join(repo2, 'AGENTS.md'), 'x\n');
  fs.mkdirSync(QB, { recursive: true });
  fs.writeFileSync(path.join(B2, 'FIGURES.md'), 'none\n');
  fs.mkdirSync(path.join(B2, 'source'), { recursive: true });
  { const L = Array.from({ length: 110 }, () => 'x'); L[39] = 'The eyes of a potato are buds that sprout.'; L[51] = 'First the cutting is planted, then roots form, then shoots grow.'; L[59] = 'Statements about tubers and buds are judged true or false here.'; L[69] = 'Tubers and bulbs are stems; roots store food in carrots.'; L[79] = 'Buds on the tuber grow because each eye is a bud.'; L[94] = 'The bagging table lists seed counts for each row.';
    for (let k = 1; k <= 4; k++) L[99 + k] = `the chapter says seed count ${k} in the bagging table, row ${k}, column three`;
    fs.writeFileSync(path.join(B2, 'source', 'source.txt'), `${L.join('\n')}\n`); fs.writeFileSync(path.join(B2, 'source', 'chapter.txt'), `${L.join('\n')}\n`); }
  fs.writeFileSync(path.join(B2, 'GENERATION-LOG.md'), '## Stage B1 - Bank plan\nModel: test\n\n## Stage B2 - q\nModel: test\n');
  const plan = ['| Topic | mcq-single@2 | sequence-order@1 | Total |', '|---|---|---|---|', '| t1 | 2 | 1 | 3 |', '| **Total** | **2** | **1** | **3** |', '', '## Question list',
    '- m1 - mcq-single@2 - t1 - easy', '  intent: why a potato eye sprouts (plan the question, not its answer)', '- m2 - mcq-single@2 - t1 - easy', '- s1 - sequence-order@1 - t1 - easy', '- ar1 - assertion-reason@1 - t1 - medium'];
  fs.writeFileSync(path.join(B2, 'BANK-PLAN.md'), `${plan.join('\n')}\n`);
  let r = run2(path.join(HERE, 'next.mjs'), '--repo', repo2, '--bundle', 'bk2', '--bank', '--units', '--bank-batch-size', '15');
  t('an indented "intent:" line under a Question list entry is allowed', r.status === 0 && /b2:m1\.\.ar1/.test(r.stdout), r.stdout.slice(0, 400) + r.stderr);

  put({ id: 'm1', type: 'mcq-single@2', stem: txt('Why does a potato eye sprout?'), options: [{ id: 'right-bud', text: txt('It holds a bud.'), isCorrect: true }, { id: 'wrong-water', text: txt('It stores water.') }, { id: 'wrong-seed', text: txt('It holds seeds.') }, { id: 'wrong-pollen', text: txt('It takes in pollen.') }], correctOptionId: 'right-bud' });
  put({ id: 's1', type: 'sequence-order@1', stem: txt('Order the steps.'), items: [{ id: 'step-one', text: txt('Cut') }, { id: 'step-two', text: txt('Strip') }, { id: 'step-three', text: txt('Plant') }, { id: 'step-four', text: txt('Water') }], correctOrder: ['step-one', 'step-two', 'step-three', 'step-four'] });
  put({ id: 'sj1', type: 'statement-judgment@1', statements: [{ id: 'st-true', text: txt('Clones are identical.'), isTrue: true }, { id: 'st-false', text: txt('Layering cuts the twig first.'), isTrue: false }, { id: 'st-true2', text: txt('Grafts keep the scion.'), isTrue: true }] });
  put({ id: 'mc1', type: 'match-categorize@1', stem: txt('Sort.'), categories: [{ id: 'cat-cut', label: txt('Cutting') }, { id: 'cat-graft', label: txt('Grafting') }], chips: [{ id: 'chip-a', text: txt('Cane in soil'), correctCategoryId: 'cat-cut' }, { id: 'chip-b', text: txt('Scion in slit'), correctCategoryId: 'cat-graft' }, { id: 'chip-c', text: txt('Rose stem in pot'), correctCategoryId: 'cat-cut' }] });
  put({ id: 'ar1', type: 'assertion-reason@1', assertion: txt('A'), reason: txt('R'), correctOptionId: 'b' });
  put({ id: 'sd1', type: 'semantic-descriptive@1', prompt: txt('Explain.'), rubric: [{ id: 'r1', label: txt('x'), accepted: ['y'] }], level3: [{ text: txt('Plants grow '), rubricId: null }, { text: txt('roots'), rubricId: 'r1' }] });
  put({ id: 'cs1', type: 'comprehension-set@1', passage: txt('Table.'), items: [{ id: 'i1', weight: 1, question: { id: 'cs1-i1', type: 'numeric-value@1', stem: txt('How many?'), expectedValue: 4, tolerance: 0, unit: '' } }] });
  const all = 'm1,s1,sj1,mc1,ar1,sd1,cs1';
  r = blind2('show', '--ids', all);
  const leaked = ['right-bud', 'wrong-water', 'step-one', 'st-true', 'chip-a', 'cat-cut'].filter((x) => r.stdout.includes(x));
  t('show prints labels, never option, item, statement, chip or category ids', r.status === 0 && !leaked.length && /\n {2}A\) /.test(r.stdout), `leaked: ${leaked.join(',')}\n${r.stdout.slice(0, 600)}`);
  t('show treats a sequence-order items[] as one question, not a comprehension set', /\ns1 {2}\[sequence-order@1\]/.test(r.stdout) && !/\bs1#/.test(r.stdout), r.stdout.slice(0, 900));
  t('show lists the descriptive question as check by hand', /check by hand.*sd1 \(semantic-descriptive@1\)/.test(r.stdout), r.stdout.slice(-300));
  const mm = map2('m1')['m1'].labels, sm = map2('s1')['s1'].labels, jm = map2('sj1')['sj1'].labels, cm = map2('mc1')['mc1'];
  t('seeded shuffle: the key is not always the first label', mm.indexOf('right-bud') !== 0 || sm.indexOf('step-one') !== 0, JSON.stringify([mm, sm]));
  const right = {
    m1: L[mm.indexOf('right-bud')],
    s1: ['step-one', 'step-two', 'step-three', 'step-four'].map((x) => L[sm.indexOf(x)]).join(''),
    sj1: jm.map((x) => (x === 'st-false' ? 'F' : 'T')).join(''),
    mc1: cm.labels.map((c, i) => `${L[i]}${cm.cats.indexOf(c === 'chip-b' ? 'cat-graft' : 'cat-cut') + 1}`).join(' '),
    ar1: 'b', 'cs1#i1': 4,
  };
  const ansF = path.join(repo2, 'build', 'ans.json');
  const wr = (o) => fs.writeFileSync(ansF, JSON.stringify(o));
  wr({ ...right, m1: 'right-bud', sj1: right.sj1.replace(/./, (c) => (c === 'T' ? 'F' : 'T')) });
  r = blind2('grade', '--ids', all, '--answers', `@${ansF}`);
  t('grade: an option id is not an answer, a wrong statement judgment is a mismatch, mismatch lines name no ids', r.status === 1 && /MISMATCH m1/.test(r.stdout) && /MISMATCH sj1/.test(r.stdout) && !/right-bud|st-true/.test(r.stdout.replace(/you answered right-bud/, '')), r.stdout);
  wr(right);
  r = blind2('grade', '--ids', all, '--answers', `@${ansF}`);
  t('grade: mcq label, sequence, statements, match, assertion-reason and set item all agree', r.status === 0 && /PASS - 6\/6 agree/.test(r.stdout) && /no _src for/.test(r.stdout), r.stdout);
  r = blind2('mark', '--ids', 'm1');
  t('mark refuses a graded question without _src', r.status === 1 && /m1: no _src for m1/.test(r.stdout), r.stdout);
  wr({ ...right, _src: { m1: 'source.txt:40 eyes are buds', s1: 'source.txt:52 cutting is planted, then roots form', sj1: 'source.txt:60-64 tubers and buds judged', mc1: 'source.txt:70 tubers and bulbs are stems', ar1: 'source.txt:80 each eye is a bud', cs1: 'source.txt:95 bagging table seed counts' } });
  blind2('grade', '--ids', all, '--answers', `@${ansF}`);
  r = blind2('mark', '--ids', 'm1,s1,sj1,mc1,ar1');
  t('mark accepts graded questions with _src and logs the source', r.status === 0 && /- m1 PASS \S+ \S+ src: m1 source.txt:40/.test(fs.readFileSync(path.join(B2, 'BANK-VERIFY.md'), 'utf8')), r.stdout + r.stderr);
  r = blind2('mark', '--ids', 'sd1');
  t('mark refuses a hand-checked question without --hand', r.status === 1 && /sd1: .*--hand note too short/.test(r.stdout), r.stdout);
  r = blind2('mark', '--ids', 'sd1', '--hand', 'sd1: rubric accepted words match the model answer, source line 90');
  t('mark accepts a hand-checked question with --hand and records it', /hand: rubric accepted words/.test(fs.readFileSync(path.join(B2, 'BANK-VERIFY.md'), 'utf8')), r.stdout + r.stderr);
  put({ id: 'm1', type: 'mcq-single@2', stem: txt('Why does a potato eye sprout?'), options: [{ id: 'right-bud', text: txt('It holds a bud.'), isCorrect: true }, { id: 'wrong-new', text: txt('It stores water.') }, { id: 'wrong-seed', text: txt('It holds seeds.') }, { id: 'wrong-pollen', text: txt('It takes in pollen.') }], correctOptionId: 'right-bud' });
  r = blind2('grade', '--ids', 'm1', '--answers', `@${ansF}`);
  t('grade refuses a stale map (options changed since show)', r.status === 1 && /STALE m1/.test(r.stdout), r.stdout);

  // a long multi-item source citation survives in the ledger note; 10+ marks with 0 fixed is a WARN in --status
  put({ id: 'cs2', type: 'comprehension-set@1', passage: txt('Table.'), items: [1, 2, 3, 4].map((k) => ({ id: `i${k}`, weight: 1, question: { id: `cs2-i${k}`, type: 'numeric-value@1', stem: txt('How many?'), expectedValue: k, tolerance: 0, unit: 'seeds' } })) });
  const long = (k) => `source/chapter.txt:${100 + k} the chapter says seed count ${k} in the bagging table, row ${k}, column three`;
  blind2('show', '--ids', 'cs2');
  wr({ 'cs2#i1': 1, 'cs2#i2': 2, 'cs2#i3': 3, 'cs2#i4': 4, _src: Object.fromEntries([1, 2, 3, 4].map((k) => [`cs2#i${k}`, long(k)])) });
  blind2('grade', '--ids', 'cs2', '--answers', `@${ansF}`);
  r = blind2('mark', '--ids', 'cs2');
  t('a 4-item set keeps every source citation in BANK-VERIFY.md', r.status === 0 && /#i4 source\/chapter\.txt:104 the chapter says seed count 4 in the bagging table, row 4, column three\n/.test(fs.readFileSync(path.join(B2, 'BANK-VERIFY.md'), 'utf8')), r.stdout + fs.readFileSync(path.join(B2, 'BANK-VERIFY.md'), 'utf8').slice(-700));
  const vf = path.join(B2, 'BANK-VERIFY.md');
  fs.appendFileSync(vf, Array.from({ length: 10 }, (_, k) => `- x${k} PASS 000000000000 2026-11-17T00:00:00.000Z\n`).join(''));
  fs.mkdirSync(path.join(B2, 'banks'), { recursive: true });
  fs.writeFileSync(path.join(B2, 'banks', 'bank-bk2.json'), '{}');
  r = run2(path.join(HERE, 'orchestrate.mjs'), '--repo', repo2, '--bundle', 'bk2', '--bank', '--status');
  r = run2(path.join(HERE, 'next.mjs'), '--repo', repo2, '--bundle', 'bk2', '--bank');
  t('a bank index without a "## Stage B3" log section is an error, not done', /no "## Stage B3" section/.test(r.stdout + r.stderr), r.stdout + r.stderr);
  fs.appendFileSync(path.join(B2, 'GENERATION-LOG.md'), '\n## Stage B3 - Bank assemble\nModel: test\n');
  r = run2(path.join(HERE, 'orchestrate.mjs'), '--repo', repo2, '--bundle', 'bk2', '--bank', '--status');
  t('--status on a finished bank: WARN verify fixed 0 and the bank-lint summary', /WARN verify fixed 0 of 1\d questions/.test(r.stdout) && /^BANK-LINT: /m.test(r.stdout), r.stdout);
  fs.rmSync(path.join(B2, 'banks'), { recursive: true });

  // bank-lint
  r = lint('--ids', 'sd1,cs1,m1');
  t('bank-lint --ids: FAIL level3 eyebrow, level3 blank and unit ""', r.status === 1 && /FAIL level3-eyebrow: 1: sd1/.test(r.stdout) && /FAIL level3-blank: 1: sd1/.test(r.stdout) && /FAIL numeric-unit: 1: cs1#i1/.test(r.stdout) && /\(per-file rules only\)/.test(r.stdout), r.stdout);
  for (const k of [2, 3, 4]) put({ id: `ar${k}`, type: 'assertion-reason@1', assertion: txt('A'), reason: txt('R'), correctOptionId: 'a' });
  put({ id: 'ar1', type: 'assertion-reason@1', assertion: txt('Fruit set is shown in Table 11.3.'), reason: txt('R'), correctOptionId: 'a' });
  put({ id: 'n1', type: 'numeric-value@1', stem: txt('Of 120 cuttings, 102 root. Find the percentage that rooted, as a percentage.'), expectedValue: 85, tolerance: 0, unit: '%' });
  r = lint();
  t('bank-lint: WARN ar-key-skew, textbook-ref, stem-echo, plan-matrix; summary line', /WARN ar-key-skew: 4\/4 keyed "a"/.test(r.stdout) && /WARN textbook-ref: 1: ar1 \(Table 11.3\)/.test(r.stdout) && /WARN stem-echo: 1: n1 \(percentage\)/.test(r.stdout) && /WARN plan-matrix: .*mcq-single@2 2\/2|WARN plan-matrix: .*assertion-reason@1 0\/1/.test(r.stdout) && /^BANK-LINT: FAIL fail=\d+ warn=\d+ \(/m.test(r.stdout), r.stdout);
  t('bank-lint skips rules without input, with a note', /note: chapter-ids skipped: no lessons/.test(r.stdout), r.stdout);
} finally {
  fs.rmSync(repo2, { recursive: true, force: true });
}
// ---- Q-121: practice tag (plan line, bank entry, validator), maths bank-lint rules, blind-solve maths types ----
const repo3 = fs.mkdtempSync(path.join(os.tmpdir(), 'test-bank3-'));
const B3 = path.join(repo3, 'courses', 'mx');
const QB3 = path.join(B3, 'questions', 'bank');
const run3 = (tool, ...a) => spawnSync(process.execPath, [tool, ...a], { encoding: 'utf8', cwd: repo3 });
const put3 = (j) => fs.writeFileSync(path.join(QB3, `${j.id}.json`), JSON.stringify({ difficulty: 'easy', topicId: 't1', ...j }));
const lint3 = (...a) => run3(LINT, '--bundle', B3, ...a);
const blind3 = (...a) => run3(BLIND, ...a, '--bundle', B3, '--bank');
const VALIDATE = path.resolve(HERE, '..', '..', 'validators', 'validate.mjs');
try {
  const nx = await import(path.join(HERE, 'next.mjs'));
  const pl = nx.parseQuestionList('## Question list\n- a1 - mcq-single@2 - t1 - easy\n- a2 - numeric-value@1 - t1 - hard - test\n- a4 - mcq-single@2 - t1 - easy - dayly\n');
  t('parseQuestionList: a line without a tag still parses; a 5th field is the practice tag', pl.length === 3 && pl[0].practice === null && pl[1].practice === 'test' && pl[2].practice === 'dayly' && nx.parseQuestionList('## Question list\n- a3 - numeric-value@1 - t1 - medium \u2014 weekly\n')[0]?.practice === 'weekly', JSON.stringify(pl));
  t('practiceOf defaults: daily for easy/medium, weekly for hard/olympiad; a tag wins', nx.practiceOf(pl[0]) === 'daily' && nx.practiceOf({ difficulty: 'hard' }) === 'weekly' && nx.practiceOf({ difficulty: 'olympiad' }) === 'weekly' && nx.practiceOf(pl[1]) === 'test', '');
  t('badPracticeTags names a mistyped tag', nx.badPracticeTags(pl).map((q) => q.id).join() === 'a4', '');

  fs.writeFileSync(path.join(repo3, 'AGENTS.md'), 'x\n');
  fs.mkdirSync(QB3, { recursive: true });
  fs.writeFileSync(path.join(B3, 'FIGURES.md'), 'none\n');
  fs.writeFileSync(path.join(B3, 'GENERATION-LOG.md'), '## Stage B1 - Bank plan\nModel: test\n\n## Stage B2 - q\nModel: test\n');
  fs.writeFileSync(path.join(B3, 'manifest.json'), JSON.stringify({ bundleId: 'mx', subject: 'mathematics', lessons: [] }));
  const planLines = ['- f1 - numeric-value@1 - t1 - easy', '- f2 - numeric-value@1 - t1 - easy', '- f3 - numeric-value@1 - t1 - easy', '- f4 - equation-input@1 - t1 - easy', '- w1 - mcq-single@2 - t1 - easy - daily', '- w2 - mcq-single@2 - t1 - easy - weekly',
    '- w3 - numeric-value@1 - t1 - medium', '- w4 - numeric-value@1 - t1 - easy', '- w5 - numeric-value@1 - t1 - easy', '- w6 - numeric-value@1 - t1 - hard - daily', '- w7 - mcq-single@2 - t1 - easy', '- ok1 - numeric-value@1 - t1 - easy - dayly'];
  fs.writeFileSync(path.join(B3, 'BANK-PLAN.md'), `Subject: Mathematics\n\n## Question list\n${planLines.join('\n')}\n`);
  let r = run3(path.join(HERE, 'next.mjs'), '--repo', repo3, '--bundle', 'mx', '--bank', '--units', '--bank-batch-size', '20');
  t('next.mjs --bank stops on a mistyped practice tag and names it', /practice tag must be daily, weekly or test: ok1 \\?"dayly/.test(r.stdout + r.stderr), (r.stdout + r.stderr).slice(0, 500));

  put3({ id: 'f1', type: 'numeric-value@1', stem: txt('A die is rolled. Find the probability of a prime. Give a decimal or fraction.'), expectedValue: 0.5, tolerance: 0.01 });
  put3({ id: 'f2', type: 'numeric-value@1', stem: txt('Find the mean of 1, 2 and 4.'), expectedValue: 2.33 });
  put3({ id: 'f3', type: 'numeric-value@1', stem: txt('How many sides has a hexagon?'), expectedValue: 6, tolerance: 0 });
  put3({ id: 'f4', type: 'equation-input@1', stem: txt('Expand $(x+1)^2$.'), expected: 'x^2+2x+1' });
  put3({ id: 'w1', type: 'mcq-single@2', stem: txt('Which is a rational number?'), options: [{ id: 'a', text: txt('The number that is formed by dividing two integers.'), isCorrect: true }, { id: 'b', text: txt('$\\sqrt{2}$') }, { id: 'c', text: txt('$\\pi$') }, { id: 'd', text: txt('$\\frac{22}{7}$ but only as an estimate') }], correctOptionId: 'a' });
  put3({ id: 'w2', type: 'mcq-single@2', stem: txt('Which is a rational number?'), options: [{ id: 'a', text: txt('The number that is formed by dividing two integers.'), isCorrect: true }, { id: 'b', text: txt('$\\sqrt{2}$') }], correctOptionId: 'a' });
  put3({ id: 'w3', type: 'numeric-value@1', stem: txt('The point $P$ lies on the line $y = 2x$ and on the line $x + y = 6$ in the plane drawn here. Find the sum of its coordinates once you have worked out both values carefully.'), expectedValue: 6, tolerance: 0 });
  put3({ id: 'w4', type: 'numeric-value@1', stem: txt('The area of a circle of radius $2\\sqrt{3}$ is $k\\pi$. Find the value of $k$.'), expectedValue: 12, tolerance: 0 });
  put3({ id: 'w5', type: 'numeric-value@1', stem: txt('The point $P(k, 8)$ is on the circle $x^2 + y^2 = 100$ with $k > 0$. Find the value of $k$.'), expectedValue: 6, tolerance: 0 });
  put3({ id: 'w6', difficulty: 'hard', type: 'numeric-value@1', stem: txt('Area of a square of side 4 cm, in cm^2?'), expectedValue: 16, tolerance: 0, explanationSlide: { blocks: [] } });
  put3({ id: 'w7', type: 'mcq-single@2', stem: txt('Which is $\\sqrt{12}$ in simplest form?'), options: [{ id: 'a', text: txt('$2\\sqrt{3}$'), isCorrect: true }, { id: 'b', text: txt('$3\\sqrt{2}$') }, { id: 'c', text: txt('$4\\sqrt{3}$') }, { id: 'd', text: txt('$6$') }], correctOptionId: 'a' });
  put3({ id: 'n1', type: 'numeric-value@1', stem: txt('Find the value of $(a + b)^2$ when $a = 1$ and $b = 2$.'), expectedValue: 9, tolerance: 0 });
  put3({ id: 'n2', type: 'numeric-value@1', stem: txt('At $x = 2$, find $x^3 + 10$.'), expectedValue: 18, tolerance: 0 });
  put3({ id: 'ok1', type: 'numeric-value@1', stem: txt('How many faces has a cube?'), expectedValue: 6, tolerance: 0 });
  r = lint3('--ids', 'f1,f2,f3,f4');
  t('bank-lint FAIL numeric-fraction, numeric-tol0, equation-input; an integer with tol 0 passes', r.status === 1 && /FAIL numeric-fraction: 1: f1 \(decimal or fraction\)/.test(r.stdout) && /FAIL numeric-tol0: 1: f2/.test(r.stdout) && /FAIL equation-input: 1: f4/.test(r.stdout) && !/FAIL [^\n]*f3/.test(r.stdout), r.stdout);
  r = lint3();
  t('bank-lint WARN daily-option-long on a daily mcq, not on a weekly one; a single $expr$ option is short', /WARN daily-option-long: 1: w1 \(1 option/.test(r.stdout) && !/daily-option-long[^\n]*w2/.test(r.stdout) && !/daily-option-long[^\n]*w7/.test(r.stdout), r.stdout);
  t('bank-lint WARN daily-stem-long on an untagged medium maths stem over 25 words', /WARN daily-stem-long: 1: w3 \(\d+ words\)/.test(r.stdout), r.stdout);
  t('bank-lint WARN encoded-answer: sum of coordinates and k in a pi form, not a plain coordinate k', /WARN encoded-answer: 2: w3 \(sum of coordinates\), w4 \(k in a pi\/surd form\)/.test(r.stdout) && !/encoded-answer[^\n]*(w5|n1|n2)/.test(r.stdout), r.stdout);
  t('bank-lint WARN unwrapped-math (cm^2 outside $) and hard-daily; FAIL practice-tag on a mistyped plan tag', /WARN unwrapped-math: 1: w6 \(cm\^2/.test(r.stdout) && /WARN hard-daily: 1: w6/.test(r.stdout) && /FAIL practice-tag: 1: ok1 \(plan line "dayly"\)/.test(r.stdout), r.stdout);
  t('bank-lint plan-matrix reads tagged plan lines (no table: skipped with a note, no parse loss)', /note: plan-matrix skipped: no table/.test(r.stdout), r.stdout);

  // bank entry tag: validator enum, B3 copy check
  fs.mkdirSync(path.join(B3, 'banks'), { recursive: true });
  const bankF = path.join(B3, 'banks', 'bank-mx.json');
  const entry = (id, extra) => ({ ref: `questions/bank/${id}.json`, type: 'mcq-single@2', topicId: 't1', difficulty: 'easy', weight: 1, estimatedTimeSec: 40, ...extra });
  fs.writeFileSync(bankF, JSON.stringify({ id: 'bank-mx', type: 'question-bank@1', subject: 'mathematics', title: txt('x'), questions: [entry('w1'), entry('w2', { practice: 'daily' }), entry('w7', { practice: 'often' })], authoring: { status: 'ai-draft' } }));
  r = run3(VALIDATE, bankF);
  t('validate.mjs: a bank entry practice outside daily|weekly|test fails; daily passes', r.status !== 0 && /w7\.json" has invalid practice: "often"/.test(r.stdout + r.stderr) && !/w1\.json" has invalid practice/.test(r.stdout + r.stderr), (r.stdout + r.stderr).slice(0, 600));
  r = lint3();
  t('bank-lint WARN practice-plan when the entry tag differs from the plan line or is missing; FAIL practice-tag on the entry', /WARN practice-plan: 2: w1 \(plan daily, entry \(none\)\), w2 \(plan weekly, entry daily\)/.test(r.stdout) && /FAIL practice-tag: 2: .*w7 \(bank entry "often"\)/.test(r.stdout), r.stdout);
  r = run3(VALIDATE, path.join(QB3, 'f4.json'));
  t('validate.mjs: equation-input@1 is refused (use math-workspace@1 expression)', r.status !== 0 && /equation-input@1 is deprecated - convert to math-workspace@1/.test(r.stdout + r.stderr), (r.stdout + r.stderr).slice(0, 400));
  fs.rmSync(path.join(B3, 'banks'), { recursive: true });

  // blind-solve: plot-function (built-in evaluator) and math-workspace (engine math core when found)
  put3({ id: 'p1', type: 'plot-function@1', stem: txt('Plot $y = 2x + 1$.'), targetFunction: '2*x + 1', xDomain: [-2, 3], yDomain: [-5, 8] });
  put3({ id: 'p2', type: 'plot-function@1', stem: txt('Plot it.'), targetFunction: 'gamma(x)', xDomain: [0, 3], yDomain: [0, 8] });
  put3({ id: 'p3', type: 'plot-function@1', stem: txt('Plot it.'), targetFunction: 'x/2x', xDomain: [1, 3], yDomain: [0, 8] });
  put3({ id: 'mw1', type: 'math-workspace@1', stem: txt('Factorise $x^2 - 5x + 6$.'), vars: ['x'], parts: [{ id: 'p1', shape: 'expression', answer: '(x-2)(x-3)', form: ['factored'] }, { id: 'p2', shape: 'solution-set', answer: ['2', '3'] }, { id: 'p3', shape: 'two-sided', lhs: 'x', rhs: 'x' }] });
  put3({ id: 'mw2', type: 'math-workspace@1', stem: txt('Simplify $\\sqrt{12}$.'), parts: [{ id: 'p1', shape: 'expression', answer: '\\sqrt{12}', form: ['simplestSurd'] }] });
  r = blind3('show', '--ids', 'p1,p2,p3,mw1,mw2');
  const engine = !/math core not found|failed to load/.test(r.stdout);
  t('blind-solve show: plot-function gradable; an unreadable targetFunction and a two-sided part go to check by hand', /p1 {2}\[plot-function@1\]/.test(r.stdout) && /check by hand.*p2 \(plot-function@1\)/.test(r.stdout) && /check by hand.*p3 \(plot-function@1\)/.test(r.stdout) && /mw1#p3 \(math-workspace@1 two-sided/.test(r.stdout) && !/2\*x \+ 1|\(x-2\)\(x-3\)/.test(r.stdout), r.stdout);
  const ans3 = path.join(repo3, 'build', 'ans.json');
  fs.mkdirSync(path.dirname(ans3), { recursive: true });
  fs.writeFileSync(ans3, JSON.stringify({ p1: '(0,1) (1,3) (2,5)', 'mw1#p1': '(x-3)(x-2)', 'mw1#p2': '3, 2', 'mw2#p1': '2\\sqrt{3}' }));
  r = blind3('grade', '--ids', 'p1,mw1', '--answers', `@${ans3}`);
  t(`blind-solve grade: plot points and math-workspace expression + roots agree (engine ${engine ? 'found' : 'not found: hand'})`, r.status === 0 && (engine ? /PASS - 3\/3 agree/ : /PASS - 1\/1 agree/).test(r.stdout), r.stdout);
  fs.writeFileSync(ans3, JSON.stringify({ p1: '2x - 1', 'mw1#p1': 'x^2-5x+6', 'mw1#p2': '2' }));
  r = blind3('grade', '--ids', 'p1,mw1', '--answers', `@${ans3}`);
  t('blind-solve grade: a wrong plot function, an unfactored expression and a missing root are mismatches', r.status === 1 && /MISMATCH p1/.test(r.stdout) && (!engine || (/MISMATCH mw1#p1: .*not in factored form/.test(r.stdout) && /MISMATCH mw1#p2/.test(r.stdout))), r.stdout);
  if (engine) {
    fs.writeFileSync(ans3, JSON.stringify({ 'mw2#p1': '2\\sqrt{3}' }));
    r = blind3('grade', '--ids', 'mw2', '--answers', `@${ans3}`);
    t('blind-solve grade: a key that fails its own form rule is KEY-FORM', r.status === 1 && /KEY-FORM mw2#p1: the key \\sqrt\{12\} is not in simplestSurd form/.test(r.stdout), r.stdout);
  }
  r = blind3('show', '--ids', 'mw1', '--no-engine');
  t('blind-solve --no-engine: math-workspace parts go to check by hand with the reason', /mw1#p1 \(math-workspace@1 expression: math core off \(--no-engine\)\)/.test(r.stdout), r.stdout);
} finally {
  fs.rmSync(repo3, { recursive: true, force: true });
}
// ---- mw-lint (Q-124): math-workspace rules, on files in a temp dir; core rules only when the engine is found ----
const MWL = path.resolve(HERE, '..', '..', 'validators', 'mw-lint.mjs');
const VAL = path.resolve(HERE, '..', '..', 'validators', 'validate.mjs');
const repo4 = fs.mkdtempSync(path.join(os.tmpdir(), 'test-mwlint-'));
try {
  const mw = (id, over = {}, parts) => ({ id, type: 'math-workspace@1', stem: txt('Solve.'), authoring: { status: 'ai-draft' }, parts, ...over });
  const why = { en: 'because' };
  const chain = (extra = {}) => ({ id: 'p1', shape: 'step-chain', start: 'x^2-5x+6=0', goal: { latex: 'x=2\\lor x=3' }, modelSolution: ['(x-2)(x-3)=0', 'x=2\\lor x=3'], ...extra });
  const put4 = (j) => { const f = path.join(repo4, `${j.id}.json`); fs.writeFileSync(f, JSON.stringify(j)); return f; };
  const lint = (j, ...a) => spawnSync(process.execPath, [MWL, put4(j), ...a], { encoding: 'utf8' });
  // The fixtures below test one rule family each; the moves-* and mistake-id-missing WARNs (added later) are not their business.
  const rules = (r) => [...r.stdout.matchAll(/^(?:FAIL|WARN) (\S+) /gm)].map((m) => m[1]).filter((x) => !/^(moves-missing|moves-thin|mistake-id-missing)$/.test(x));
  const summary = (r) => r.stdout.trim().split('\n').pop();
  let r = lint(mw('ok1', { topic: 'logarithms' }, [chain({ prefill: 1, mistakes: [{ latex: 'x=3', why }] })]));
  const engine4 = !/math core not found|failed to load/.test(r.stdout);
  t('mw-lint: a clean item passes, summary line is MW-LINT: PASS fail=0 warn=0', r.status === 0 && /^MW-LINT: PASS fail=0 /.test(summary(r)) && rules(r).length === 0, r.stdout);
  r = lint(mw('t1', { topic: 'zoology' }, [{ id: 'p1', shape: 'expression', answer: 'x' }]), '--no-engine');
  t('mw-lint: an unknown keypad topic FAILs (structural rule, no engine needed)', r.status === 1 && rules(r).join() === 'topic-unknown' && /^MW-LINT: FAIL fail=1 /.test(summary(r)) && /topic-unknown 1/.test(summary(r)), r.stdout);
  r = lint(mw('e1', { type: 'equation-input@1' }, []));
  t('mw-lint: equation-input@1 FAILs', r.status === 1 && rules(r).join() === 'equation-input', r.stdout);
  r = lint(mw('pf1', {}, [chain({ prefill: 2 }), chain({ id: 'p2', prefill: -1 }), chain({ id: 'p3', given: ['a', 'b'] })]), '--no-engine');
  t('mw-lint: prefill >= chain length, a negative prefill and given as long as the chain FAIL', r.status === 1 && rules(r).join() === 'prefill-range,prefill-range,given-range', r.stdout);
  r = lint(mw('pf2', {}, [{ id: 'p1', shape: 'expression', answer: 'x', prefill: 1 }, chain({ id: 'p2', prefill: 1, given: ['(x-2)(x-3)=0'] })]), '--no-engine');
  t('mw-lint: prefill on a non step-chain part and given with prefill WARN', r.status === 0 && rules(r).join() === 'prefill-shape,prefill-shape', r.stdout);
  r = lint(mw('ms1', {}, [{ id: 'p1', shape: 'slots', slots: [{ id: 'a', answer: '5' }], mistakes: [{ latex: '4', value: '4', why }, { value: '4' }, { value: '4', why, slot: 'zz' }, { value: '4', why, side: 'lhs' }, 'x'] }, { id: 'p2', shape: 'interval', answer: '(1,2)', mistakes: [{ latex: 'x', why }] }]), '--no-engine');
  t('mw-lint: mistake shape errors (both fields, no why, bad slot, side off two-sided, not an object, interval) FAIL', r.status === 1 && rules(r).join() === 'mistake-shape,mistake-shape,mistake-shape,mistake-shape,mistake-shape,mistake-shape', r.stdout);
  r = lint(mw('nc1', {}, [chain()]), '--no-engine');
  t('mw-lint --no-engine: core rules are skipped with a note, not failed', r.status === 0 && /^note: math core off/m.test(r.stdout), r.stdout);
  if (engine4) {
    r = lint(mw('k1', {}, [{ id: 'p1', shape: 'expression', answer: 'x^2-5x+6', form: ['factored'] }, chain({ id: 'p2', goal: { form: 'factored' }, modelSolution: ['x^2-5x+6'] })]));
    t('mw-lint: a key that fails its own form rule FAILs (expression answer, step-chain last model line)', r.status === 1 && rules(r).filter((x) => x !== 'model-not-full').join() === 'key-form,key-form', r.stdout);
    r = lint(mw('ml1', {}, [chain({ start: 'S=4+8+\\ldots+256', modelSolution: ['2S=8+16+\\ldots+512', 'S=508'], goal: { latex: 'S=508' } })]));
    t('mw-lint: model-not-full FAILs a modelSolution the plugin scorer marks wrong (unparsable \\ldots); a sound chain passes', r.status === 1 && /FAIL model-not-full ml1: p1: modelSolution does not score full/.test(r.stdout) && !/model-not-full/.test(lint(mw('ml2', {}, [chain()])).stdout), r.stdout);
    r = lint(mw('ml3', {}, [chain({ start: 't_6=2+7(6-1)', goal: { latex: 't_6=37' }, modelSolution: ['t_6=2+7\\times5', 't_6=37'] })]));
    t('mw-lint: a subscripted goal (t_6=37) reached by the model scores full', !/model-not-full/.test(r.stdout), r.stdout);
    r = lint(mw('k2', {}, [{ id: 'p1', shape: 'expression', answer: '(x-2)(x-3)', form: ['factored'] }]));
    t('mw-lint: a key that meets its form rule passes', r.status === 0, r.stdout);
    r = lint(mw('m1', {}, [{ id: 'p1', shape: 'expression', answer: 'x^2-5x+6', mistakes: [{ latex: 'x^2-5x+6', why }, { latex: '(x-2)(x-3)', why }, { latex: 'x=3', why }, { latex: '\\frac{', why }, { latex: 'x^2-5x+7', why }] }]));
    t('mw-lint: a mistake equal to the answer (even in another form), a relation on an expression part and an unreadable one FAIL; a real slip passes', r.status === 1 && rules(r).join() === 'mistake-is-answer,mistake-is-answer,mistake-dup,mistake-unmatchable,mistake-unmatchable' && /mistakes\[3\]/.test(r.stdout) && !/^(?:FAIL|WARN) (?!mistake-id-missing)\S+ m1: p1: mistakes\[4\]/m.test(r.stdout), r.stdout);
    r = lint(mw('m2', {}, [chain({ mistakes: [{ latex: 'x=3\\lor x=2', why }, { latex: '(x-3)(x-2)=0', why }, { latex: 'x=3', why }, { latex: 'x=-3\\lor x=-2', why }] })]));
    t('mw-lint: chain mistakes: the goal reordered FAILs; a mid-chain line equal to the goal set WARNs (model + dup); a one-root slip passes', r.status === 1 && /FAIL mistake-is-answer .*mistakes\[0\]/.test(r.stdout) && /WARN mistake-is-model .*mistakes\[1\]/.test(r.stdout) && /WARN mistake-dup .*mistakes\[1\]/.test(r.stdout) && !/^(?:FAIL|WARN) (?!mistake-id-missing)\S+ m2: p1: mistakes\[[23]\]/m.test(r.stdout), r.stdout);
    r = lint(mw('g1', {}, [chain({ given: ['x=7'] }), chain({ id: 'p2', given: ['(x-2)(x-3)=0'] })]));
    t('mw-lint: given that is not a valid chain from start FAILs; a valid one passes', r.status === 1 && rules(r).join() === 'given-chain' && /p1: given line 1/.test(r.stdout), r.stdout);
    const bad = mw('v1', { topic: 'zoology' }, [{ id: 'p1', shape: 'expression', answer: 'x^2-4', form: ['factored'], mistakes: [{ latex: 'x^2-4', why }] }]);
    const vf = put4(bad);
    r = spawnSync(process.execPath, [VAL, vf], { encoding: 'utf8' });
    t('validate.mjs runs the mw-lint rules on a math-workspace question file', r.status === 1 && /mw-lint topic-unknown/.test(r.stdout) && /mw-lint key-form/.test(r.stdout) && /mw-lint mistake-is-answer/.test(r.stdout), r.stdout);
    r = spawnSync(process.execPath, [VAL, put4(mw('v2', {}, [chain({ mistakes: [{ latex: 'x=3', why }] })]))], { encoding: 'utf8' });
    t('validate.mjs: a clean math-workspace question is still ok', r.status === 0 && /^ok /.test(r.stdout), r.stdout);
  } else console.log('note: engine math core not found: mw-lint core-rule checks skipped');
} finally {
  fs.rmSync(repo4, { recursive: true, force: true });
}
// ---- P-017: bank-lint structure / key-pattern / vocabulary / lesson rules, _src and --hand checks, next.mjs gates ----
const repo5 = fs.mkdtempSync(path.join(os.tmpdir(), 'test-bank5-'));
const G = path.join(repo5, 'courses', 'gz');
const QG = path.join(G, 'questions', 'bank');
const w5 = (rel, x) => { const f = path.join(G, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof x === 'string' ? x : JSON.stringify(x)); return f; };
const putG = (j) => w5(`questions/bank/${j.id}.json`, { difficulty: 'easy', topicId: 'tz', ...j });
const lint5 = (bundle, ...a) => spawnSync(process.execPath, [LINT, '--bundle', bundle, ...a], { encoding: 'utf8', cwd: repo5 });
const has = (out, rule, re) => new RegExp(`^(?:FAIL|WARN) ${rule}: [^\\n]*${re}`, 'm').test(out);
const mcq = (id, extra = {}) => putG({ id, type: 'mcq-single@2', stem: txt(`Plain question ${id} about sound in air.`), options: ['a', 'b', 'c'].map((k) => ({ id: k, text: txt(`choice ${k} ${id}`) })), correctOptionId: 'a', ...extra });
try {
  fs.writeFileSync(path.join(repo5, 'AGENTS.md'), 'x\n');
  w5('manifest.json', { bundleId: 'gz', subject: 'science', lessons: ['lessons/les-01.json', 'lessons/les-02.json', 'lessons/les-03.json'] });
  w5('glossary.json', { terms: [{ id: 'vibration', term: 'vibration', match: ['vibrations'] }, { id: 'echo', term: 'echo', match: ['echoes'] }] });
  w5('source/source.txt', 'Sound is made by vibration.\nA vibration is a to-and-fro motion of a body.\nA hall-reverberation lasts a few seconds.\nThe echo returns after reflection from a wall.\nSound needs a medium such as air.\n');
  w5('blocks/L01/b1.json', { type: 'content-block@1', body: txt('Sound is made by vibration. Every vibration moves the air.') });
  w5('blocks/L02/b1.json', { type: 'content-block@1', body: txt('An echo is reflected sound. You hear an echo after a short gap.') });
  w5('blocks/L03/b1.json', { type: 'content-block@1', body: txt('Sound travels through a medium.') });
  w5('questions/L01/q-l01-s01.json', { id: 'q-l01-s01', type: 'match-categorize@1', stem: txt('Sort each source.'), categories: [{ id: 'c1', label: txt('Vibrates') }, { id: 'c2', label: txt('Does not') }], chips: ['guitar string', 'drum skin', 'tuning fork', 'flute air', 'stone'].map((x, i) => ({ id: `k${i}`, text: txt(x), correctCategoryId: i < 4 ? 'c1' : 'c2' })) });
  w5('questions/L02/q-l02-s01.json', { id: 'q-l02-s01', type: 'mcq-single@2', stem: txt('Ravi claps near a tall cliff and hears the clap again a moment later. What is this?'), options: [{ id: 'a', text: txt('an echo') }, { id: 'b', text: txt('a vibration') }, { id: 'c', text: txt('a medium') }], correctOptionId: 'a' });
  for (const [k, l] of [[1, 'L01'], [2, 'L02'], [3, 'L03']]) w5(`lessons/les-0${k}.json`, { id: `les-0${k}`, chapterId: 'ch-sound', blocks: [{ blockRef: `blocks/${l}/b1.json` }, ...(k < 3 ? [{ blockRef: `questions/${l}/q-l0${k}-s01.json` }] : [])] });
  fs.writeFileSync(path.join(G, 'gen.py'), 'print(1)\n');

  mcq('b01', { stem: txt('What do you hear when sound comes back from a wall: an echo?') });
  mcq('b02', { options: [{ id: 'opt-correct', text: txt('one') }, { id: 'b', text: txt('two') }, { id: 'c', text: txt('three') }], correctOptionId: 'opt-correct' });
  putG({ id: 'b03', type: 'mcq-single@2', stem: txt('Pick one.'), options: [{ id: 'a', text: txt('yes') }, { id: 'b', text: txt('no') }], correctOptionId: 'a' });
  putG({ id: 'b04', type: 'match-categorize@1', stem: txt('Sort these.'), categories: [{ id: 'c1', label: txt('Solid') }, { id: 'c2', label: txt('Gas') }], chips: [{ id: 'k1', text: txt('rock'), correctCategoryId: 'c1' }, { id: 'k2', text: txt('air'), correctCategoryId: 'c2' }, { id: 'k3', text: txt('iron'), correctCategoryId: 'c1' }] });
  putG({ id: 'b05', type: 'match-categorize@1', stem: txt('Which of these sources vibrate?'), categories: [{ id: 'c1', label: txt('Vibrates') }, { id: 'c2', label: txt('Does not') }], chips: ['guitar string (plucked)', 'drum skin', 'tuning fork', 'stone', 'flute air'].map((x, i) => ({ id: `k${i}`, text: txt(x), correctCategoryId: i === 3 ? 'c2' : 'c1' })) });
  for (const id of ['b06', 'b07']) putG({ id, type: 'statement-judgment@1', statements: [{ id: 's1', text: txt(`Sound needs a medium (${id}).`), isTrue: false }, { id: 's2', text: txt(`Light needs no medium (${id}).`), isTrue: true }] });
  for (const id of ['b08', 'b09', 'b10', 'b11']) putG({ id, type: 'assertion-reason@1', assertion: txt(`Assertion ${id}.`), reason: txt(`Reason ${id}.`), correctOptionId: 'a' });
  putG({ id: 'b12', type: 'numeric-value@1', stem: txt('A fork makes 340 waves each second. What is its frequency?'), expectedValue: 340, tolerance: 0, unit: 'Hz' });
  putG({ id: 'b13', type: 'numeric-value@1', stem: txt('A hall holds $10,000$ people in 400 rows. How many per row?'), expectedValue: 25, tolerance: 0 });
  putG({ id: 'b14', type: 'comprehension-set@1', passage: txt('Sound moves at 1500 metres each second in sea water and slower in air.'), items: [{ id: 'i1', question: { id: 'b14-i1', type: 'numeric-value@1', stem: txt('How fast does sound move in sea water, in metres each second?'), expectedValue: 1500, tolerance: 0 } }] });
  putG({ id: 'b15', type: 'semantic-descriptive@1', stem: txt('Explain an echo.'), prompt: txt('Explain an echo.'), rubric: [{ id: 'r1', text: txt('reflection') }] });
  putG({ id: 'b16', type: 'semantic-descriptive@1', prompt: txt('Explain a vibration.'), rubric: [{ id: 'r1', text: txt('to and fro') }], level3: 'write it' });
  mcq('b17', { explanation: txt('Explanation will be provided.') });
  mcq('b18', { stem: txt('A ticket costs $5 for one show.') });
  w5('explanations/bank/exp-b19.json', { type: 'content-block@1', body: txt('The old worked answer.') });
  const old = new Date(Date.now() - 3600e3); fs.utimesSync(path.join(G, 'explanations/bank/exp-b19.json'), old, old);
  mcq('b19', { markdownRef: 'missing.md', explanationSlide: { blocks: [{ blockRef: 'explanations/bank/exp-b19.json' }] } });
  mcq('b20', { foo: 1, stem: txt('Points that are collinear lie on one line; is the reverberation consistent?') });
  mcq('b21', { stem: txt('Ravi claps near a tall cliff and hears the clap again a moment later. What is this?') });
  mcq('b22');
  const ids = ['b01', 'b02', 'b03', 'b04', 'b05', 'b06', 'b07', 'b08', 'b09', 'b10', 'b11', 'b12', 'b13', 'b14', 'b15', 'b16', 'b17', 'b18', 'b19', 'b20', 'b21', 'b22'];
  w5('BANK-PLAN.md', `Subject: Science\n\n## Question list\n${[...ids, 'b99'].map((id) => `- ${id} - mcq-single@2 - ${id < 'b12' ? 'ta' : 'tb'} - easy`).join('\n')}\n`);
  const ent = (id, after, extra = {}) => ({ ref: `questions/bank/${id}.json`, type: JSON.parse(fs.readFileSync(path.join(QG, `${id}.json`), 'utf8')).type, topicId: 'tz', difficulty: 'easy', weight: 1, estimatedTimeSec: 40, ...(after ? { afterLesson: after } : {}), ...extra });
  const entries5 = ids.map((id, i) => ent(id, id === 'b22' ? null : id === 'b21' ? 'lessons/les-09.json' : i < 16 ? 'lessons/les-01.json' : 'lessons/les-02.json', id === 'b03' ? { difficulty: 'hard' } : {}));
  entries5.push({ ref: 'questions/bank/b98.json', type: 'mcq-single@2', topicId: 'tz', difficulty: 'easy', afterLesson: 'lessons/les-01.json' });
  w5('banks/bank-gz.json', { id: 'bank-gz', type: 'question-bank@1', chapterId: 'ch-other', questions: entries5 });

  const out = lint5(G).stdout;
  const fz = [['plugin-schema', 'b15 \\(key "stem"'], ['level3-shape', 'b16'], ['placeholder', 'b17'], ['dollar', 'b18 \\(unpaired'], ['dangling-ref', 'b19 \\(markdownRef missing.md'], ['sd-level3', 'b15'], ['match-chips', 'b04 \\(3 chips'], ['mcq-options', 'b03'],
    ['index-file', 'b03 \\(difficulty entry hard file easy'], ['index-file', 'b98'], ['stray-file', 'gen.py'], ['planned-missing', 'b99'], ['after-lesson', 'b21 \\(afterLesson lessons/les-09.json'], ['after-lesson', 'without afterLesson \\(b22'],
    ['lesson-spread', 'les-03 0'], ['lesson-spread', 'over 40%'], ['chapter-id', 'ch-other'], ['ar-one-key', 'keyed "a"'], ['sj-one-pattern', 'FT'], ['sj-two-statements', 'only 2']];
  for (const [rule, re] of fz) t(`bank-lint FAIL ${rule} (${re.replace(/\\/g, '')})`, has(out, rule, re) && new RegExp(`^FAIL ${rule}:`, 'm').test(out), out);
  const wz = [['unknown-key', 'b20'], ['lesson-thin', 'les-02'], ['plan-quantity', 'topics'], ['after-lesson-early', 'b01 \\(les-01, but "echo" first in les-02'], ['lesson-overlap', 'b05 \\(\\d same chips as L01/q-l01-s01'], ['lesson-overlap', 'b21 .*? as L02/q-l02-s01'],
    ['option-id', 'b02 \\("opt-correct"'], ['mcq-key-skew', 'option 1'], ['numeric-given', 'b12 \\(expectedValue 340'], ['comp-key-in-passage', 'b14#i1'], ['numeric-share', 'no worked example'], ['slide-stale', 'b19'], ['math-comma', 'b13'], ['off-source-unit', 'Hz'],
    ['off-source-word', 'collinear'], ['off-source-word', 'consistent']];
  for (const [rule, re] of wz) t(`bank-lint WARN ${rule} (${re.replace(/\\/g, '')})`, has(out, rule, re) && new RegExp(`^WARN ${rule}:`, 'm').test(out), out);
  t('bank-lint: a hyphenated source word (hall-reverberation) covers the bare word; clean items stay quiet', !/reverberation/.test(out) && !/lesson-overlap[^\n]*b22/.test(out) && !/after-lesson-early[^\n]*b22/.test(out), out);

  // maths caps on a maths bundle
  const GM = path.join(repo5, 'courses', 'gm');
  fs.mkdirSync(path.join(GM, 'questions', 'bank'), { recursive: true });
  fs.writeFileSync(path.join(GM, 'manifest.json'), JSON.stringify({ bundleId: 'gm', subject: 'mathematics', lessons: [] }));
  fs.writeFileSync(path.join(GM, 'BANK-PLAN.md'), `Subject: Mathematics\n\n## Question list\n${Array.from({ length: 10 }, (_, k) => `- m${k + 1} - numeric-value@1 - t - easy`).join('\n')}\n`);
  for (let k = 1; k <= 10; k++) fs.writeFileSync(path.join(GM, 'questions', 'bank', `m${k}.json`), JSON.stringify({ id: `m${k}`, type: 'numeric-value@1', difficulty: 'easy', topicId: 't', stem: txt(`Add ${k} and 20.`), expectedValue: k + 20, tolerance: 0 }));
  t('bank-lint FAIL maths-caps (numeric over 45%)', /^FAIL maths-caps: [^\n]*numeric 100%/m.test(lint5(GM).stdout), lint5(GM).stdout);

  // _src and --hand checks
  const bv = await import(path.join(HERE, 'lib', 'bankVerify.mjs'));
  t('checkSrc: a quote of the line holds', bv.checkSrc(G, repo5, 'source/source.txt:4 The echo returns after reflection from a wall') === null, bv.checkSrc(G, repo5, 'source/source.txt:4 The echo returns after reflection from a wall'));
  t('checkSrc: a missing file, a line past the end, words not on the line, the item\'s own number are refused',
    /no such file/.test(bv.checkSrc(G, repo5, 'source/none.txt:1 sound') || '') && /past the end/.test(bv.checkSrc(G, repo5, 'source/source.txt:90 sound') || '') && /words are not on/.test(bv.checkSrc(G, repo5, 'source/source.txt:1 photosynthesis needs chlorophyll sunlight') || '') && /own number/.test(bv.checkSrc(G, repo5, 'source/source.txt:4 echo returns after reflection 340 times', 'A fork makes 340 waves') || ''), '');
  t('handNoteProblem: "verified" and a short note refused; a real note passes', bv.handNoteProblem('verified by hand') && bv.handNoteProblem('ok') && bv.handNoteProblem('rubric point r1 matches source/source.txt:4 echo line') === null, '');

  // next.mjs: an index without a B3 log section; unplanned files before B3
  let r = spawnSync(process.execPath, [path.join(HERE, 'next.mjs'), '--repo', repo5, '--bundle', 'gz', '--bank'], { encoding: 'utf8', cwd: repo5 });
  t('next.mjs: a bank index without a "## Stage B3" log is an error', /no "## Stage B3" section/.test(r.stdout + r.stderr), r.stdout + r.stderr);
  const GN = path.join(repo5, 'courses', 'gn');
  fs.mkdirSync(path.join(GN, 'questions', 'bank'), { recursive: true });
  fs.writeFileSync(path.join(GN, 'FIGURES.md'), 'none\n');
  fs.writeFileSync(path.join(GN, 'BANK-PLAN.md'), '## Question list\n- n1 - numeric-value@1 - t - easy\n');
  r = spawnSync(process.execPath, [path.join(HERE, 'next.mjs'), '--repo', repo5, '--bundle', 'gn', '--bank'], { encoding: 'utf8', cwd: repo5 });
  t('next.mjs: a plan without a "## Stage B1" log is an error before B2', /no "## Stage B1" section/.test(r.stdout + r.stderr), r.stdout + r.stderr);

  // validate.mjs: a lesson question used from another lesson's folder is not an orphan
  w5('lessons/les-02.json', { id: 'les-02', chapterId: 'ch-sound', blocks: [{ blockRef: 'blocks/L02/b1.json' }, { blockRef: 'questions/L01/q-l01-s01.json' }] });
  w5('lessons/les-01.json', { id: 'les-01', lessonId: 'les-01', type: 'lesson', title: txt('One'), chapterId: 'ch-sound', blocks: [{ blockRef: 'blocks/L01/b1.json' }] });
  w5('questions/L01/q-l01-s02.json', { id: 'q-l01-s02', type: 'mcq-single@2', stem: txt('Unused?'), options: [{ id: 'a', text: txt('x') }, { id: 'b', text: txt('y') }, { id: 'c', text: txt('z') }], correctOptionId: 'a' });
  r = spawnSync(process.execPath, [VALIDATE, path.join(G, 'lessons', 'les-01.json')], { encoding: 'utf8', cwd: repo5 });
  t('validate.mjs: a lesson question another lesson uses is not flagged unreferenced; an unused one still is', !/q-l01-s01\.json exists but isn't referenced/.test(r.stdout) && /q-l01-s02\.json exists but isn't referenced/.test(r.stdout), r.stdout);
} finally {
  fs.rmSync(repo5, { recursive: true, force: true });
}

// ---- P-020: olympiad tier, sd accepted tokens, fraction answers, lint false hits, after-lesson skips, blind-solve cites,
// graph text, whole-bank verified, --hand on gradable items, approve --bank ----
const repo6 = fs.mkdtempSync(path.join(os.tmpdir(), 'test-bank6-'));
const mk6 = (bundle) => {
  const D = path.join(repo6, 'courses', bundle);
  const w = (rel, x) => { const f = path.join(D, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof x === 'string' ? x : JSON.stringify(x, null, 2)); return f; };
  return { D, w };
};
const lint6 = (D, ...a) => spawnSync(process.execPath, [LINT, '--bundle', D, ...a], { encoding: 'utf8', cwd: repo6 }).stdout;
const line6 = (out, kind, rule) => (out.match(new RegExp(`^${kind} ${rule}: [^\\n]*`, 'm')) || [''])[0];
const nmcq = (id, extra = {}) => ({ id, type: 'mcq-single@2', topicId: 't1', difficulty: 'easy', stem: txt(`Question ${id}: which one is right?`), options: ['a', 'b', 'c'].map((k) => ({ id: k, text: txt(`choice ${k}`) })), correctOptionId: 'a', ...extra });
// a bundle with lessons: subject, olympiad count, tag
const olyBundle = (name, subject, nOly, tag = 'test', extra = {}) => {
  const { D, w } = mk6(name);
  w('manifest.json', { bundleId: name, subject, grade: 9, lessons: ['lessons/les-01.json', 'lessons/les-02.json'], ...(extra.manifest || {}) });
  for (const k of [1, 2]) { w(`lessons/les-0${k}.json`, { id: `les-0${k}`, chapterId: 'ch1', blocks: [{ blockRef: `blocks/L0${k}/b1.json` }] }); w(`blocks/L0${k}/b1.json`, { type: 'content-block@1', body: txt('Plain words about the idea.') }); }
  const ids = Array.from({ length: 10 }, (_, i) => `o${String(i + 1).padStart(2, '0')}`);
  ids.forEach((id, i) => w(`questions/bank/${id}.json`, nmcq(id, i < nOly ? { difficulty: 'olympiad' } : {})));
  w('banks/bank.json', { id: `bank-${name}`, type: 'question-bank@1', subject: extra.indexSubject || subject, grade: extra.indexGrade ?? 9, chapterId: 'ch1', questions: ids.map((id, i) => ({ ref: `questions/bank/${id}.json`, type: 'mcq-single@2', topicId: 't1', difficulty: i < nOly ? 'olympiad' : 'easy', afterLesson: i % 2 ? 'lessons/les-02.json' : 'lessons/les-01.json', ...(i < nOly && tag ? { practice: tag } : {}) })) });
  return D;
};
try {
  let out = lint6(olyBundle('sci4', 'science', 4));
  t('bank-lint WARN olympiad-count: a science bank with lessons and 4 olympiad items', /4 olympiad item\(s\) in the bank index: a science bank with lessons carries exactly 5/.test(line6(out, 'WARN', 'olympiad-count')), out);
  out = lint6(olyBundle('mat5', 'mathematics', 5));
  t('bank-lint: a maths bank with exactly 5 olympiad items tagged test has no olympiad WARN', !/olympiad-(count|tag)/.test(out), out);
  out = lint6(olyBundle('sst1', 'social-science', 1));
  t('bank-lint WARN olympiad-count: any olympiad item in a social-science bank', /1 olympiad item\(s\) in a social-science bank: the olympiad tier is maths and science only \(o01\)/.test(line6(out, 'WARN', 'olympiad-count')), out);
  out = lint6(olyBundle('sst0', 'social-science', 0));
  t('bank-lint: a social-science bank with no olympiad items has no olympiad WARN', !/olympiad-count/.test(out), out);
  out = lint6(olyBundle('bio5w', 'biology', 5, 'weekly'));
  t('bank-lint WARN olympiad-tag: an olympiad item tagged weekly; an untagged one says weekly default', /^WARN olympiad-tag: 5: o01 \(tag weekly/m.test(out) && /(none: weekly)/.test(lint6(olyBundle('phy5n', 'physics', 5, null))), out);
  // B1: plan lines only (no files, no index)
  { const { D, w } = mk6('plan0'); w('manifest.json', { bundleId: 'plan0', subject: 'mathematics', lessons: ['lessons/les-01.json'] }); w('lessons/les-01.json', { id: 'les-01', blocks: [] });
    w('BANK-PLAN.md', `## Question list\n${Array.from({ length: 8 }, (_, i) => `- p${i + 1} - mcq-single@2 - t1 - ${i < 5 ? 'olympiad - test' : 'easy - daily'}`).join('\n')}\n`);
    out = lint6(D); t('bank-lint olympiad-count reads the plan before any file exists (B1 check): 5 planned, no WARN', !/olympiad-count/.test(out), out);
    w('BANK-PLAN.md', '## Question list\n- p1 - mcq-single@2 - t1 - easy - daily\n');
    out = lint6(D); t('bank-lint olympiad-count on a plan with none: WARN names the Question list', /0 olympiad item\(s\) in the Question list/.test(out), out); }
  // no lessons: tier is opt-in
  { const { D, w } = mk6('nol'); w('manifest.json', { bundleId: 'nol', subject: 'science' }); w('questions/bank/n1.json', nmcq('n1'));
    out = lint6(D); t('bank-lint: a science bank without lessons has no olympiad-count WARN', !/olympiad-count/.test(out), out); }
  // bank-subject
  out = lint6(olyBundle('subj', 'social-science', 0, 'test', { indexSubject: 'economics', indexGrade: 11 }));
  t('bank-lint WARN bank-subject: index subject and grade differ from manifest.json', /^WARN bank-subject: 1: bank\.json \(subject index economics, manifest social-science; grade index 11, manifest 9\)/m.test(out), out);

  // per-item rules in one bundle
  const { D: P, w: wp } = mk6('items');
  wp('manifest.json', { bundleId: 'items', subject: 'mathematics' });
  const sd = (id, accs) => wp(`questions/bank/${id}.json`, { id, type: 'semantic-descriptive@1', topicId: 't1', difficulty: 'medium', prompt: txt('Explain why the two sets differ.'),
    rubric: accs.map((acc, k) => ({ id: `r${k + 1}`, label: txt('A point'), level1: txt('Think.'), clue: txt('Look again.'), level2Template: txt('So ___.'), accepted: acc })),
    level3: accs.map((_, k) => ({ eyebrow: txt('Step'), text: txt('So ___.'), rubricId: `r${k + 1}` })) });
  sd('s1', [['n', '1', 'no']]);
  sd('s2', [['the two sets are not always equal', 'both']]);
  sd('s3', [['a member in C but not in A', 'take x in C only']]);
  const num = (id, extra) => wp(`questions/bank/${id}.json`, { id, type: 'numeric-value@1', topicId: 't1', difficulty: 'easy', stem: txt('Find a.'), tolerance: 0, ...extra });
  num('f1', { expectedValue: 0.5555555555555556, answerForm: 'fraction', stem: txt('Give $a$ as a fraction.') });
  num('f2', { expectedValue: 0.556, answerForm: 'fraction' });
  num('f3', { expectedValue: 0.75, answerForm: 'fraction' });
  num('f4', { expectedValue: 0.556 });
  wp('questions/bank/c1.json', nmcq('c1', { stem: txt('Ravi pays $x$ rupees for 1,000 bricks.'), options: [{ id: 'a', text: txt('$2x$') }, { id: 'b', text: txt('$x + 1$') }, { id: 'c', text: txt('$x$') }] }));
  wp('questions/bank/c2.json', nmcq('c2', { stem: txt('A shop sells $10,000$ pens.') }));
  const sjq = (id, n) => wp(`questions/bank/${id}.json`, { id, type: 'statement-judgment@1', topicId: 't1', difficulty: 'easy', statements: Array.from({ length: n }, (_, k) => ({ id: `s${k}`, text: txt(`Statement ${k} of ${id}.`), isTrue: (k + id.length) % 2 === 0 })) });
  sjq('j1', 2); sjq('j22', 2); sjq('j333', 2); sjq('j4444', 3);
  wp('questions/bank/w1.json', nmcq('w1', { stem: txt('Meena buys groundnut and sugarcane at the mandi, then takes a rickshaw. Which one is right?') }));
  wp('source/source.txt', 'Sets and members. A plain chapter line.\n');
  out = lint6(P);
  t('bank-lint FAIL sd-accepted-generic: every accepted entry is one generic token', /^FAIL sd-accepted-generic: 1: s1:r1 \(accepted "n" "1" "no"/m.test(out), out);
  t('bank-lint WARN sd-accepted-token: a generic token next to a real phrase; distinctive phrases pass', /^WARN sd-accepted-token: 1: s2:r1 \("both"/m.test(out) && !/s3:r1/.test(out), out);
  t('bank-lint numeric-tol0 with answerForm fraction: full-precision 5/9 and exact 0.75 pass, rounded 0.556 fails, plain field 0.556 fails', /^FAIL numeric-tol0: 2: f2 \(expectedValue 0\.556: not a\/b at full precision/m.test(out) && /f4 \(expectedValue 0\.556\)/.test(line6(out, 'FAIL', 'numeric-tol0')) && !/f1|f3/.test(line6(out, 'FAIL', 'numeric-tol0')), out);
  t('bank-lint: numeric-fraction is skipped with answerForm fraction', !/numeric-fraction/.test(out), out);
  t('bank-lint math-comma is per field: 1,000 between maths in stem and options is quiet; $10,000$ still warns', /^WARN math-comma: 1: c2 /m.test(out), out);
  t('bank-lint FAIL sj-two-statements at over 70% (3 of 4)', /^FAIL sj-two-statements: 1: 3\/4 /m.test(out), out);
  t('bank-lint off-source-word: everyday Indian words (groundnut, sugarcane, rickshaw) are common', !/groundnut|sugarcane|rickshaw/.test(line6(out, 'WARN', 'off-source-word')), out);
  sjq('j4444', 3); sjq('j55555', 3);
  out = lint6(P);
  t('bank-lint: sj-two-statements quiet at 3 of 5 (60%)', !/sj-two-statements/.test(out), out);

  // bank-terms: olympiad items not checked; general-English sense phrases cut
  { const { D, w } = mk6('terms');
    w('manifest.json', { bundleId: 'terms', subject: 'science', lessons: ['lessons/les-01.json', 'lessons/les-02.json'] });
    w('glossary.json', { terms: [{ id: 'fundamental', term: 'fundamental' }, { id: 'frequency', term: 'frequency' }, { id: 'echo', term: 'echo' }] });
    w('lessons/les-01.json', { id: 'les-01', blocks: [{ blockRef: 'blocks/L01/b1.json' }] }); w('blocks/L01/b1.json', { type: 'content-block@1', body: txt('Sound is a vibration.') });
    w('lessons/les-02.json', { id: 'les-02', blocks: [{ blockRef: 'blocks/L02/b1.json' }] }); w('blocks/L02/b1.json', { type: 'content-block@1', body: txt('The fundamental is the lowest frequency. An echo is reflected sound.') });
    w('questions/bank/t1.json', nmcq('t1', { stem: txt('Recall the fundamental condition: more collision frequency means what?') }));
    w('questions/bank/t2.json', nmcq('t2', { difficulty: 'olympiad', stem: txt('A clap makes an echo off a cliff. Which one is right?') }));
    w('questions/bank/t3.json', nmcq('t3', { stem: txt('A clap makes an echo off a cliff. Which one is right?') }));
    w('banks/bank.json', { id: 'bank-terms', type: 'question-bank@1', subject: 'science', questions: ['t1', 't2', 't3'].map((id) => ({ ref: `questions/bank/${id}.json`, type: 'mcq-single@2', topicId: 't1', difficulty: id === 't2' ? 'olympiad' : 'easy', afterLesson: 'lessons/les-01.json' })) });
    const r = spawnSync(process.execPath, [path.resolve(HERE, '..', 'bank-afterlesson.mjs'), '--bundle', D], { encoding: 'utf8', cwd: repo6 });
    t('bank-afterlesson: an olympiad item is "not checked (olympiad)", counted in the summary', /^t2 {2}not checked \(olympiad\) afterLesson les-01/m.test(r.stdout) && /1 with a term first used after their afterLesson; 1 olympiad not checked/.test(r.stdout), r.stdout);
    t('bank-afterlesson: "fundamental condition" and "collision frequency" are general English; a real late term still flags', !/^t1 .*EARLY/m.test(r.stdout) && /^t3 .*EARLY \(echo first in les-02\)/m.test(r.stdout), r.stdout);
    out = lint6(D);
    t('bank-lint after-lesson-early skips the olympiad item', /after-lesson-early: 1: t3 /.test(out) && !/after-lesson-early[^\n]*t2/.test(out), out); }

  // blind-solve: cites, graph text, whole-bank verified, --hand on a gradable item
  { const { D, w } = mk6('bs');
    fs.mkdirSync(path.join(repo6, 'validators'), { recursive: true });
    w('source/source.txt', `Table 1: rainfall in mm by city\nCity | Rain\nMumbai | 106\nPune | 40\nThe rule v = f x lambda links speed and wavelength.\n${'filler line of text\n'.repeat(5)}`);
    w('blocks/L02/b4.md', 'Each step of 10 dB on the scale means ten times the intensity of the sound.\n');
    w('questions/bank/g1.json', nmcq('g1', { stem: txt('Which equation has this line?'), graph: { functions: [{ expression: '2*x - 1', label: 'line' }], points: [{ x: 0, y: -1, label: 'P' }, { x: 2, y: 3, label: 'Q' }], xDomain: [-2, 4], yDomain: [-4, 6] }, options: [{ id: 'a', text: txt('$y = 2x - 1$') }, { id: 'b', text: txt('$y = x - 1$') }, { id: 'c', text: txt('$y = 2x + 1$') }] }));
    w('questions/bank/k1.json', { id: 'k1', type: 'numeric-value@1', topicId: 't1', difficulty: 'easy', stem: txt('A farmer counts 30 legs on hens and goats, 12 heads. How many goats?'), expectedValue: 3, tolerance: 0 });
    w('banks/bank.json', { id: 'bank-bs', type: 'question-bank@1', questions: ['g1', 'k1'].map((id) => ({ ref: `questions/bank/${id}.json`, type: 'x', topicId: 't1', difficulty: 'easy' })) });
    const bv6 = await import(path.join(HERE, 'lib', 'bankVerify.mjs'));
    t('checkSrc: a lesson block line of the bundle holds', bv6.checkSrc(D, repo6, 'blocks/L02/b4.md:1 Each step of 10 dB on the scale means ten times the intensity') === null, bv6.checkSrc(D, repo6, 'blocks/L02/b4.md:1 Each step of 10 dB on the scale means ten times the intensity'));
    t('checkSrc: a bank question is never its own source', /cannot be its own source/.test(bv6.checkSrc(D, repo6, 'questions/bank/g1.json:3 Which equation has this line') || ''), '');
    t('checkSrc: a table cell with its heading holds; a wrong heading or a cell not on the line is refused',
      bv6.checkSrc(D, repo6, 'source/source.txt:3 106 (heading: rainfall in mm, Mumbai)') === null && /heading words are not within 40 lines/.test(bv6.checkSrc(D, repo6, 'source/source.txt:3 106 (heading: snowfall depth Delhi)') || '') && /table cell "77" is not on/.test(bv6.checkSrc(D, repo6, 'source/source.txt:3 77 (heading: rainfall)') || ''), bv6.checkSrc(D, repo6, 'source/source.txt:3 106 (heading: rainfall in mm, Mumbai)'));
    t('checkSrc: a short formula quoted exactly holds; a bare number without a heading is still too short', bv6.checkSrc(D, repo6, 'source/source.txt:5 v = f x lambda') === null && /too short|symbols/.test(bv6.checkSrc(D, repo6, 'source/source.txt:3 106') || ''), bv6.checkSrc(D, repo6, 'source/source.txt:5 v = f x lambda'));
    const bs = (...a) => spawnSync(process.execPath, [BLIND, ...a, '--bundle', D, '--bank'], { encoding: 'utf8', cwd: repo6 });
    let r = bs('show', '--ids', 'g1,k1');
    t('blind-solve show draws an mcq graph as text: points and curve label, never the expression', /graph \(as drawn\): x -2 to 4, y -4 to 6/.test(r.stdout) && /curve line \(\*\)/.test(r.stdout) && /point P at \(0, -1\)/.test(r.stdout) && /\n {2}[ *|+o-]*\*[ *|+o-]*\n/.test(r.stdout) && !/2\*x - 1/.test(r.stdout), r.stdout);
    const lbl = r.stdout.match(/^ {2}([A-C])\) \$y = 2x - 1\$/m)?.[1];
    fs.mkdirSync(path.join(repo6, 'build'), { recursive: true });
    fs.writeFileSync(path.join(repo6, 'build', 'a6.json'), JSON.stringify({ g1: lbl, k1: 3, _src: { g1: 'source/source.txt:5 v = f x lambda' } }));
    r = bs('grade', '--ids', 'g1,k1', '--answers', `@${path.join(repo6, 'build', 'a6.json')}`);
    r = bs('mark', '--ids', 'k1', '--hand', 'k1: verified');
    t('mark: a gradable key without _src and a boilerplate --hand note is refused', r.status === 1 && /k1: no _src for k1 .*--hand note (too short|boilerplate)/.test(r.stdout), r.stdout + r.stderr);
    r = bs('mark', '--ids', 'g1,k1', '--hand', 'k1: key 3 re-solved by hand: 2h + 4g = 30 and h + g = 12 give g = 3; no chapter line states it');
    t('mark: --hand stands in for the _src of a pure-arithmetic key; recorded in the ledger', r.status === 0 && /- k1 PASS \S+ \S+ hand: key 3 re-solved/.test(fs.readFileSync(path.join(D, 'BANK-VERIFY.md'), 'utf8')), r.stdout + r.stderr);
    r = bs('verified');
    t('blind-solve verified with no --ids checks the whole bank (the index entries)', r.status === 0 && /PASS - 2 verified/.test(r.stdout), r.stdout + r.stderr); }

  // approve --bank: index + its bank questions + their explanation slides, never a lesson question it lists
  { const { D, w } = mk6('ap');
    w('manifest.json', { bundleId: 'ap', subject: 'science', lessons: ['lessons/les-01.json'] });
    w('lessons/les-01.json', { id: 'les-01', blocks: [{ blockRef: 'questions/L01/q-l01-s01.json' }] });
    w('questions/L01/q-l01-s01.json', nmcq('q-l01-s01', { authoring: { status: 'ai-draft' } }));
    w('questions/bank/a1.json', nmcq('a1', { difficulty: 'hard', authoring: { status: 'ai-draft' }, explanationSlide: { blocks: [{ blockRef: 'explanations/bank/exp-a1.json' }] } }));
    w('explanations/bank/exp-a1.json', { type: 'content-block@1', body: txt('Step one.'), authoring: { status: 'ai-draft' } });
    w('questions/bank/a2.json', nmcq('a2', { authoring: { status: 'ai-draft' } }));
    w('banks/bank-ap.json', { id: 'bank-ap', type: 'question-bank@1', authoring: { status: 'ai-draft' }, questions: [{ ref: 'questions/bank/a1.json' }, { ref: 'questions/bank/a2.json' }, { ref: 'questions/L01/q-l01-s01.json' }] });
    const AP = path.resolve(HERE, '..', 'operator', 'approve.mjs');
    // this fixture is not a closed bank: scope mechanics only, so the P-113 guard is overridden
    let r = spawnSync(process.execPath, [AP, '--bundle', D, '--bank', 'bank-ap', '--force-no-close'], { encoding: 'utf8', cwd: repo6 });
    t('approve --bank (dry run): index, both bank questions and the explanation slide; not the lesson question', /4 to change/.test(r.stdout) && /banks\/bank-ap\.json/.test(r.stdout) && /questions\/bank\/a1\.json/.test(r.stdout) && /explanations\/bank\/exp-a1\.json/.test(r.stdout) && !/q-l01-s01/.test(r.stdout), r.stdout + r.stderr);
    r = spawnSync(process.execPath, [AP, '--bundle', D, '--bank', 'bank-ap', '--yes', '--by', 'tester', '--force-no-close'], { encoding: 'utf8', cwd: repo6 });
    const st = (rel) => JSON.parse(fs.readFileSync(path.join(D, rel), 'utf8')).authoring?.status;
    t('approve --bank --yes stamps them human-approved; the lesson question stays ai-draft', st('questions/bank/a2.json') === 'human-approved' && st('explanations/bank/exp-a1.json') === 'human-approved' && st('banks/bank-ap.json') === 'human-approved' && st('questions/L01/q-l01-s01.json') === 'ai-draft', r.stdout + r.stderr); }
} finally {
  fs.rmSync(repo6, { recursive: true, force: true });
}

// P-080: stages B4 (spot check) and B5 (bank-close.mjs), REOPEN, parking b4:check, --approve-by absent and present
const repo7 = fs.mkdtempSync(path.join(os.tmpdir(), 'test-bank7-'));
try {
  const D = path.join(repo7, 'courses', 'fx');
  fs.cpSync(path.resolve(HERE, 'test-fixtures', 'bank-app', 'courses', 'fx-bank'), D, { recursive: true });
  fs.rmSync(path.join(D, 'bundle.json'));
  fs.writeFileSync(path.join(repo7, 'AGENTS.md'), 'x\n');
  const draft = (f) => { const j = JSON.parse(fs.readFileSync(f, 'utf8')); j.authoring = { status: 'ai-draft', flags: [] }; fs.writeFileSync(f, JSON.stringify(j, null, 2)); };
  const QD = path.join(D, 'questions', 'bank');
  // 12 numeric items over three lessons of one chapter, 4 each (bank-lint lesson-spread, chapter-id); BANK-NOTES sets olympiad 0
  const L1 = JSON.parse(fs.readFileSync(path.join(D, 'lessons', 'les-01.json'), 'utf8'));
  const lessons7 = [1, 2, 3].map((k) => `lessons/les-0${k}.json`);
  lessons7.forEach((rel, k) => fs.writeFileSync(path.join(D, rel), JSON.stringify({ ...L1, id: `les-0${k + 1}`, lessonId: `les-0${k + 1}`, chapterId: 'fx-bank-ch1', blocks: [] }, null, 2)));
  const QT = JSON.parse(fs.readFileSync(path.join(QD, 'q-bank-003.json'), 'utf8'));
  for (const f of fs.readdirSync(QD)) fs.rmSync(path.join(QD, f));
  const BF = path.join(D, 'banks', 'bank-fx-bank.json');
  const bj = JSON.parse(fs.readFileSync(BF, 'utf8'));
  const E0 = bj.questions.find((x) => /numeric/.test(x.type));
  bj.questions = [];
  for (let k = 1; k <= 12; k++) {
    const id = `q-bank-${String(k).padStart(3, '0')}`;
    fs.writeFileSync(path.join(QD, `${id}.json`), JSON.stringify({ ...QT, id, stem: { en: `A box holds ${k + 2} rows of ${k + 4} tiles. How many tiles are in the box?` }, expectedValue: (k + 2) * (k + 4), authoring: { status: 'ai-draft', flags: [] } }, null, 2));
    bj.questions.push({ ...E0, ref: `questions/bank/${id}.json`, topicId: `t${(k - 1) % 3}`, afterLesson: lessons7[(k - 1) % 3] });
  }
  bj.subject = 'general'; // not maths: the maths type caps do not apply to this all-numeric fixture
  fs.writeFileSync(BF, JSON.stringify(bj, null, 2));
  fs.writeFileSync(path.join(D, 'BANK-NOTES.md'), '# Bank notes: fx\n- Size: 12\n- Olympiad: 0\n\n## Notes\nTest fixture.\n');

  fs.writeFileSync(path.join(D, 'manifest.json'), JSON.stringify({ bundleId: 'fx', title: { en: 'Fx' }, modules: ['modules/fx-bank.json'], lessons: lessons7, tests: [], extra: 1 }, null, 2) + '\n');
  const ids = fs.readdirSync(QD).map((f) => f.replace(/\.json$/, '')).sort();
  draft(BF);
  fs.writeFileSync(path.join(D, 'FIGURES.md'), 'none\n');
  const bankJ = JSON.parse(fs.readFileSync(BF, 'utf8'));
  fs.writeFileSync(path.join(D, 'BANK-PLAN.md'), '## Bank notes\n- Size: 12\n- Olympiad: 0\n\n## Question list\n' + bankJ.questions.map((e) => `- ${path.basename(e.ref, '.json')} - ${e.type} - ${e.topicId} - ${e.difficulty}\n`).join(''));
  fs.writeFileSync(path.join(D, 'GENERATION-LOG.md'), '## Stage B1 - Bank plan\nModel: test\n\n## Stage B2 - q\nModel: test\n\n## Stage B3 - Bank assemble\nModel: test\n');
  const { appendMark } = await import('./lib/bankVerify.mjs');
  for (const id of ids) appendMark(D, id, 'PASS', 'src: test');
  const run7 = (tool, ...a) => spawnSync(process.execPath, [tool, ...a], { encoding: 'utf8', cwd: repo7 });
  const next7 = (...a) => run7(path.join(HERE, 'next.mjs'), '--repo', repo7, '--bundle', 'fx', '--bank', ...a);
  const units7 = () => JSON.parse(next7('--units').stdout);
  const orch7 = (...a) => run7(path.join(HERE, 'orchestrate.mjs'), '--repo', repo7, '--bundle', 'fx', '--bank', ...a);
  const CLOSE = path.join(HERE, 'bank-close.mjs');
  let r = next7();
  t('B3 logged, bank not closed: stage B4', /Stage: B4\. Bundle: fx/.test(r.stdout), r.stdout + r.stderr);
  let u = units7();
  t('B4 offers one unit b4:check', u.units.map((x) => x.id).join() === 'b4:check', JSON.stringify(u).slice(0, 400));
  r = orch7('--park', 'b4:check', 'spot check failed twice');
  u = units7();
  t('--park b4:check: no unit offered, b4:check blocked', u.units.length === 0 && u.blocked.some((x) => x.unit === 'b4:check'), JSON.stringify(u).slice(0, 400));
  orch7('--unpark', 'b4:check');
  r = run7(BLIND, 'reopen', '--bundle', D, '--bank', '--ids', ids[0], '--why', 'short');
  t('reopen refuses a short --why', r.status === 2, r.stdout + r.stderr);
  r = run7(BLIND, 'reopen', '--bundle', D, '--bank', '--ids', ids[0], '--why', 'key 14 is wrong, source says 16');
  u = units7();
  t('reopen: the item and its topic go back to B2-verify', r.status === 0 && u.units.length > 0 && u.units.every((x) => /^b2-verify:/.test(x.id)), r.stdout + JSON.stringify(u).slice(0, 400));
  // P-113 step 5: a bank run's recover pass never releases a scene-track design note (Status building -> build-pending)
  {
    const dn = path.join(D, 'simulations', 'L01', 'Stale.design.md');
    fs.mkdirSync(path.dirname(dn), { recursive: true });
    fs.writeFileSync(dn, 'Status: building\n\n# Stale scene\n');
    const old = new Date(Date.now() - 3 * 3600 * 1000); fs.utimesSync(dn, old, old);
    const before = fs.readFileSync(dn, 'utf8');
    r = orch7('--harness', 'claude-code', '--auto');
    t('bank --auto prompt says COMPLETE is not the end: print the NEXT bank-close line, never approve.mjs on a bank', /COMPLETE is not the end: also print the NEXT \(required\) bank-close line/.test(r.stdout) && /never run approve\.mjs on a bank/.test(r.stdout), r.stdout.slice(-900));
    t('bank dispatch leaves a stale Status: building design note unchanged', fs.readFileSync(dn, 'utf8') === before && !/RELEASED/.test(r.stdout), r.stdout.slice(0, 400));
    const { recover } = await import('./recover.mjs');
    const rb = recover(repo7, 'fx', { light: true, bankOnly: true });
    t('recover bankOnly: nothing released, note unchanged', rb.released.length === 0 && fs.readFileSync(dn, 'utf8') === before, JSON.stringify(rb.lines));
    const rl = recover(repo7, 'fx', { light: true });
    t('recover without bankOnly (control): the same stale note is released', rl.released.length === 1 && /Status: build-pending/.test(fs.readFileSync(dn, 'utf8')), JSON.stringify(rl.lines));
    fs.rmSync(path.join(D, 'simulations'), { recursive: true, force: true });
  }
  for (const id of ids) appendMark(D, id, 'PASS', 'src: re-verified');
  fs.appendFileSync(path.join(D, 'GENERATION-LOG.md'), '\n## Stage B4 - Bank spot check\nModel: test\n');
  r = next7();
  u = units7();
  t('B4 logged: stage B5 prints the bank-close command; no agent unit', /bank-close\.mjs/.test(r.stdout) && u.units.length === 0 && u.blocked.some((x) => x.unit === 'b5:close'), r.stdout + JSON.stringify(u).slice(0, 400));
  r = orch7('--status');
  t('--status shows b4 done and b5 ready', /^b4 +check +done/m.test(r.stdout) && /^b5 +close +ready: /m.test(r.stdout), r.stdout);
  // P-113: COMPLETE names bank-close first; approve.mjs refuses an unclosed bank; --status flags approved-but-unclosed
  {
    const AP7 = path.resolve(HERE, '..', 'operator', 'approve.mjs');
    const UN7 = path.resolve(HERE, '..', 'operator', 'unapprove.mjs');
    const stAll = () => ['banks/bank-fx-bank.json', `questions/bank/${ids[0]}.json`].map((x) => JSON.parse(fs.readFileSync(path.join(D, x), 'utf8')).authoring?.status).join();
    r = orch7('--harness', 'claude-code', '--auto');
    const lines7 = r.stdout.split('\n');
    const nextAt = lines7.findIndex((l) => /^NEXT \(required\): node tools\/staged-generation\/bank-close\.mjs --bundle fx --approve-by "<who>"  \(never approve\.mjs --all on a bank\)$/.test(l));
    const firstProse = lines7.slice(1).find((l) => l.trim() && !/^\(/.test(l));
    t('COMPLETE: first line stays ORCH-STATUS: COMPLETE', /^ORCH-STATUS: COMPLETE/.test(lines7[0]), lines7[0]);
    t('COMPLETE prints the NEXT (required) bank-close line as the first prose line', nextAt > 0 && firstProse === lines7[nextAt], r.stdout.slice(0, 700));
    r = run7(AP7, '--bundle', D, '--all', '--yes');
    t('approve --all on an unregistered bank: refused, exit 1, nothing approved', r.status === 1 && /Bank bank-fx-bank is not closed .*Run: node tools\/staged-generation\/bank-close\.mjs --bundle fx --approve-by "<who>"/.test(r.stderr) && stAll() === 'ai-draft,ai-draft', r.stdout + r.stderr + stAll());
    r = run7(AP7, '--bundle', D, '--bank', 'bank-fx-bank', '--yes');
    t('approve --bank on an unregistered bank: refused, exit 1', r.status === 1 && /is not closed/.test(r.stderr) && stAll() === 'ai-draft,ai-draft', r.stdout + r.stderr);
    r = run7(AP7, '--bundle', D, '--lesson', 'L01');
    t('approve --lesson is not guarded (dry run)', r.status === 0 || !/is not closed/.test(r.stderr), r.stdout + r.stderr);
    r = run7(AP7, '--bundle', D, '--all', '--yes', '--force-no-close');
    t('approve --all --force-no-close: allowed, warns, logs a REV line', r.status === 0 && /force-no-close/.test(r.stdout) && stAll() === 'human-approved,human-approved' && /force-no-close: bank approved without bank-close/.test(fs.readFileSync(path.join(D, 'GENERATION-LOG.md'), 'utf8')), r.stdout + r.stderr + stAll());
    r = orch7('--status');
    t('--status flags APPROVED-BUT-UNCLOSED on the hand-approved, unregistered bank', /^APPROVED-BUT-UNCLOSED bank-fx-bank \(not listed in manifest\.json banks\)/m.test(r.stdout), r.stdout);
    const NX = await import('./next.mjs');
    const sl = NX.bankStatusLine('fx', { stage: 'b5', bundleDir: D });
    t('next.mjs bank status line flags APPROVED-BUT-UNCLOSED with the bank-close command', /APPROVED-BUT-UNCLOSED bank-fx-bank .*bank-close\.mjs --bundle fx --approve-by/.test(sl), sl);
    r = run7(UN7, '--bundle', D, '--all', '--yes');
    t('unapprove --all is never guarded; back to ai-draft', r.status === 0 && stAll() === 'ai-draft,ai-draft', r.stdout + r.stderr);
    r = orch7('--status');
    t('--status: no flag once nothing is approved', !/APPROVED-BUT-UNCLOSED/.test(r.stdout), r.stdout);
  }
  r = run7(CLOSE, '--bundle', D, '--pick');
  t('--pick lists every bank id when the bank is small', r.stdout.trim().split(',').length === ids.length && new Set(r.stdout.trim().split(',')).size === ids.length, r.stdout + r.stderr);
  r = run7(CLOSE, '--bundle', D, '--no-app-check');
  const st7 = (rel) => JSON.parse(fs.readFileSync(path.join(D, rel), 'utf8')).authoring?.status;
  t('bank-close without --approve-by: gates pass, READY TO APPROVE, nothing approved or registered', r.status === 0 && /^BANK-CLOSE: READY TO APPROVE/m.test(r.stdout) && st7(`questions/bank/${ids[0]}.json`) === 'ai-draft' && !('banks' in JSON.parse(fs.readFileSync(path.join(D, 'manifest.json'), 'utf8'))), r.stdout + r.stderr);
  r = spawnSync(process.execPath, [CLOSE, '--bundle', D, '--no-app-check'], { encoding: 'utf8', cwd: repo7, env: { ...process.env, COAUTHOR_ENGINE: 'none' } });
  t('engine absent + no math-workspace item: bank-close gate 3 still PASSes', r.status === 0 && /^PASS gate 3 validate: .*no math-workspace items/m.test(r.stdout), r.stdout + r.stderr);
  r = run7(CLOSE, '--bundle', D, '--no-app-check', '--approve-by', 'tester');
  const man = JSON.parse(fs.readFileSync(path.join(D, 'manifest.json'), 'utf8'));
  t('bank-close --approve-by: approves, registers banks after tests (other keys and order kept), logs B5', r.status === 0 && /^BANK-CLOSE: CLOSED/m.test(r.stdout) && st7(`questions/bank/${ids[0]}.json`) === 'human-approved' && st7('banks/bank-fx-bank.json') === 'human-approved' && Object.keys(man).join() === 'bundleId,title,modules,lessons,tests,banks,extra' && man.banks.join() === 'banks/bank-fx-bank.json' && /## Stage B5 - Bank close/.test(fs.readFileSync(path.join(D, 'GENERATION-LOG.md'), 'utf8')), r.stdout + r.stderr + JSON.stringify(man));
  const glog7 = fs.readFileSync(path.join(D, 'GENERATION-LOG.md'), 'utf8');
  t('B5 log section carries the app-check line (here: skipped, with the reason), each gate\'s first run, and an explicit first-pass-failures value', /^App check: skipped \(--no-app-check\)\./m.test(glog7) && /^Gates first run: .*3 validate pass/m.test(glog7) && /first-pass failures \(units whose check failed or needed a re-run\): (none|\{)/.test(glog7), glog7.slice(-900));
  const runJ = JSON.parse(fs.readFileSync(path.join(D, 'build', 'bank-run.json'), 'utf8'));
  t('bank-run.json keeps the first-run gate record and the close result', runJ.close?.result === 'closed' && runJ.close.firstRun && runJ.usd === 'operator: /cost', JSON.stringify(runJ).slice(0, 400));
  r = next7();
  t('after B5 the bank is done', /done|nothing left|complete/i.test(r.stdout), r.stdout + r.stderr);
  {
    const AP7 = path.resolve(HERE, '..', 'operator', 'approve.mjs');
    const UN7 = path.resolve(HERE, '..', 'operator', 'unapprove.mjs');
    r = run7(AP7, '--bundle', D, '--all');
    t('approve --all after bank-close (registered, B5 logged): allowed', r.status === 0 && !/is not closed/.test(r.stderr), r.stdout + r.stderr);
    // a bank registered before B5 existed: registered, no B5 section, no bank-run.json -> never blocked
    const logF = path.join(D, 'GENERATION-LOG.md'), runF = path.join(D, 'build', 'bank-run.json');
    const log0 = fs.readFileSync(logF, 'utf8'), run0 = fs.readFileSync(runF, 'utf8');
    fs.writeFileSync(logF, log0.replace(/\n## Stage B5[\s\S]*$/, '\n'));
    fs.rmSync(runF);
    run7(UN7, '--bundle', D, '--all', '--yes');
    r = run7(AP7, '--bundle', D, '--all');
    t('approve --all on a registered pre-B5 bank (no B5 section, no bank-run.json): allowed', r.status === 0 && !/is not closed/.test(r.stderr), r.stdout + r.stderr);
    // registered, but a bank run reached B4 and B5 never ran: blocked
    fs.mkdirSync(path.dirname(runF), { recursive: true });
    fs.writeFileSync(runF, JSON.stringify({ bundle: 'fx', perUnit: [{ unit: 'b4:check', stage: 'b4', firstPass: 'pass' }] }));
    r = run7(AP7, '--bundle', D, '--all', '--yes');
    t('approve --all on a registered bank whose run reached B4 but has no B5 section: refused', r.status === 1 && /is not closed \(no "## Stage B5" section/.test(r.stderr), r.stdout + r.stderr);
    fs.writeFileSync(logF, log0); fs.writeFileSync(runF, run0);
  }
  // a broken key un-verifies the item: gate 1 fails
  const f0 = path.join(QD, `${ids[2]}.json`);
  const j0 = JSON.parse(fs.readFileSync(f0, 'utf8')); j0.expectedValue = 15; fs.writeFileSync(f0, JSON.stringify(j0, null, 2));
  r = run7(CLOSE, '--bundle', D, '--no-app-check');
  t('bank-close: an edited item fails gate 1 (verify) and exits 1', r.status === 1 && /^FAIL gate 1 verify/m.test(r.stdout) && /^BANK-CLOSE: FAIL/m.test(r.stdout), r.stdout + r.stderr);
} finally {
  fs.rmSync(repo7, { recursive: true, force: true });
}

// restamp --meta-only (P-081)
{
  const repo8 = fs.mkdtempSync(path.join(os.tmpdir(), 'test-bank8-'));
  try {
    const D8 = path.join(repo8, 'courses', 'mo');
    fs.mkdirSync(path.join(D8, 'questions', 'bank'), { recursive: true });
    const qf = path.join(D8, 'questions', 'bank', 'a.json');
    const base = { id: 'a', type: 'numeric-value@1', topic: 'x', stem: { en: 'Add 2 and 3.' }, expectedValue: 5, tolerance: 0, hints: [{ en: 'Add 2 and 3' }], authoring: { status: 'ai-draft' } };
    const put8 = (j) => fs.writeFileSync(qf, JSON.stringify(j));
    const bv8 = await import(path.join(HERE, 'lib', 'bankVerify.mjs'));
    const rs = (...a) => spawnSync(process.execPath, [BLIND, 'restamp', '--bundle', D8, '--bank', '--ids', 'a', ...a], { encoding: 'utf8', cwd: repo8 });
    fs.writeFileSync(path.join(D8, 'manifest.json'), JSON.stringify({ bundleId: 'mo', subject: 'mathematics', lessons: [] }));
    fs.writeFileSync(path.join(D8, 'BANK-PLAN.md'), 'Subject: Mathematics\n');
    put8(base);
    bv8.appendMark(D8, 'a', 'PASS', 'hand: key 5 checked: 2 + 3 = 5, pure arithmetic');
    put8({ ...base, topic: 'algebra', hints: [{ en: 'Count 2 then 3 more' }], estimatedTimeSec: 30 });
    let r8 = rs();
    t('restamp (plain): an edited file stays skipped', /a:skipped/.test(r8.stdout) && !bv8.isVerified(D8, 'a'), r8.stdout);
    r8 = rs('--meta-only', 'x');
    t('restamp --meta-only: a reason under 15 characters is refused', r8.status === 1 && /refused: --meta-only needs a reason/.test(r8.stdout), r8.stdout);
    r8 = rs('--meta-only', 'topic renamed to a keypad topic; hint reworded, same numbers');
    t('restamp --meta-only: topic, estimatedTimeSec and hint wording changed -> restamped, verified again, ledger says meta-only', r8.status === 0 && /a:restamped/.test(r8.stdout) && bv8.isVerified(D8, 'a') && /meta-only: topic renamed/.test(fs.readFileSync(path.join(D8, 'BANK-VERIFY.md'), 'utf8')), r8.stdout);
    put8({ ...JSON.parse(fs.readFileSync(qf, 'utf8')), hints: [{ en: 'Add 2 and 4' }] });
    r8 = rs('--meta-only', 'hint reworded, honestly the same numbers');
    t('restamp --meta-only: a hint that changes a number is refused', r8.status === 1 && /numbers in the hints changed/.test(r8.stdout) && !bv8.isVerified(D8, 'a'), r8.stdout);
    put8({ ...JSON.parse(fs.readFileSync(qf, 'utf8')), hints: [{ en: 'Count 2 then 3 more' }], expectedValue: 6 });
    r8 = rs('--meta-only', 'topic only, honestly nothing else changed');
    t('restamp --meta-only: a changed key is refused (run show/grade/mark)', r8.status === 1 && /outside the meta list/.test(r8.stdout), r8.stdout);
    fs.rmSync(path.join(repo8, 'build'), { recursive: true, force: true });
    r8 = rs('--meta-only', 'topic only, honestly nothing else changed');
    t('restamp --meta-only: no snapshot (marked before P-081) asks for --baseline; a baseline that is not the verified file is refused', /no snapshot of the verified file/.test(r8.stdout) && /not the file the ledger verified/.test(rs('--meta-only', 'topic only, honestly nothing else changed', '--baseline', qf).stdout), r8.stdout);
  } finally { fs.rmSync(repo8, { recursive: true, force: true }); }
}

// P-083: rule coverage, family bundles, bank-check, identical spawn prompts + --claim
{
  const rc = spawnSync(process.execPath, [path.join(HERE, 'bank-rule-check.mjs')], { encoding: 'utf8' });
  t('bank-rule-check: every FOLD/KIT bank rule reaches its stage bundle (each family) or a tool', rc.status === 0 && /BANK-RULES: PASS/.test(rc.stdout), rc.stdout);
  const fam = await import('./lib/bankFamily.mjs');
  t('bankFamily: maths -> bank2-maths, English -> bank1-english, other -> bank2; verify one bundle', fam.bankDocsName('B2', fam.familyOfSubject('Mathematics')) === 'bank2-maths' && fam.bankDocsName('B1', fam.familyOfSubject('english')) === 'bank1-english' && fam.bankDocsName('B2', fam.familyOfSubject('biology')) === 'bank2' && fam.bankDocsName('B2-verify', 'maths') === 'bank2-verify', '');
  t('typeDocLines: a maths batch with assertion-reason gets its SKILL section on demand; mcq gets nothing', fam.typeDocLines(['assertion-reason@1', 'mcq-single@2'], 'maths').length === 1 && !fam.typeDocLines(['mcq-single@2'], 'maths').length, JSON.stringify(fam.typeDocLines(['assertion-reason@1'], 'maths')));
  t('typeExamples: one cat of every batch type example that exists (+ the slide example for hard), each file present', (() => { const c = fam.typeExamples(['statement-judgment@1', 'math-workspace@1'], true); return /^cat /.test(c) && c.split(' ').slice(1).every((f) => fs.existsSync(path.resolve(HERE, '..', '..', f))) && /statement-judgment/.test(c) && /explanation-slide/.test(c); })(), fam.typeExamples(['statement-judgment@1'], true));
  const repo9 = fs.mkdtempSync(path.join(os.tmpdir(), 'test-bank-claim-'));
  const B9 = path.join(repo9, 'courses', 'bk');
  const o9 = (...a) => spawnSync(process.execPath, [path.join(HERE, 'orchestrate.mjs'), '--repo', repo9, '--bundle', 'bk', ...a], { encoding: 'utf8', cwd: repo9 });
  try {
    fs.writeFileSync(path.join(repo9, 'AGENTS.md'), 'x\n');
    fs.mkdirSync(path.join(B9, 'questions', 'bank'), { recursive: true });
    fs.writeFileSync(path.join(B9, 'GENERATION-LOG.md'), '## Stage B1 - Bank plan\nModel: test\n');
    fs.writeFileSync(path.join(B9, 'FIGURES.md'), 'none\n');
    fs.writeFileSync(path.join(B9, 'BANK-PLAN.md'), '## Question list\n' + ['q1 a', 'q2 a', 'q3 b', 'q4 b'].map((x) => `- ${x.split(' ')[0]} - numeric-value@1 - ${x.split(' ')[1]} - easy\n`).join(''));
    const d = o9('--harness', 'claude-code', '--bank', '--auto', '--bank-batch-size', '2', '--no-bundled-docs');
    const lines = d.stdout.split('\n').filter((l) => /^\[b2:/.test(l));
    const prompts = lines.map((l) => l.replace(/^\[[^\]]*\] /, ''));
    const runId = (/--claim B2 --run (\S+)/.exec(d.stdout) || [])[1];
    t('claim: every B2 spawn prompt of a dispatch is the same and names --claim B2 --run <run>', lines.length === 2 && prompts[0] === prompts[1] && !!runId && !/Target:/.test(prompts[0]), lines.join('\n').slice(0, 600));
    let c = o9('--claim', 'B2', '--run', runId);
    t('claim: nothing begun -> NO UNIT, exit 1', c.status === 1 && /^NO UNIT/.test(c.stdout), c.stdout + c.stderr);
    o9('--begin', 'b2:q3..q4', '--harness', 'claude-code', '--run', runId);
    o9('--begin', 'b2:q1..q2', '--harness', 'claude-code', '--run', runId);
    c = o9('--claim', 'B2', '--run', runId);
    const c2 = o9('--claim', 'B2', '--run', runId);
    const c3 = o9('--claim', 'B2', '--run', runId);
    t('claim: oldest begun unit first, with its Target and Types; the next agent gets the other; then NO UNIT', /^CLAIMED b2:q3\.\.q4\nTarget: q3, q4\.\nTypes: numeric-value@1 x2\./.test(c.stdout) && /^CLAIMED b2:q1\.\.q2/.test(c2.stdout) && c3.status === 1, c.stdout + c2.stdout + c3.stdout);
    t('claim: another run id claims nothing', /^NO UNIT/.test(o9('--claim', 'B2', '--run', 'r-other').stdout), '');
    o9('--begin', 'b2:q3..q4', '--harness', 'claude-code', '--run', runId);
    t('claim: a re-begin (retry) makes the unit claimable again', /^CLAIMED b2:q3\.\.q4/.test(o9('--claim', 'B2', '--run', runId).stdout), '');
    const bc = spawnSync(process.execPath, [path.resolve(HERE, '..', 'bank-check.mjs'), '--bundle', B9, '--ids', 'q1,q9'], { encoding: 'utf8', cwd: repo9 });
    t('bank-check: a missing id is a FAIL line, the summary names it, exit 1', bc.status === 1 && /^FAIL missing: q1/m.test(bc.stdout) && /BANK-CHECK: FAIL ids=2 .*act on: q1,q9/.test(bc.stdout), bc.stdout + bc.stderr);
  } finally { fs.rmSync(repo9, { recursive: true, force: true }); }
}

// export-plugin-schemas --check: current snapshot passes (or no engine: a note, exit 0)
{
  const r = spawnSync(process.execPath, [path.resolve(HERE, '..', 'export-plugin-schemas.mjs'), '--check'], { encoding: 'utf8' });
  t('export-plugin-schemas --check: snapshot current (or no engine found)', r.status === 0 && /current|no engine/i.test(r.stdout + r.stderr), r.stdout + r.stderr);
}

// P-084: the engine math core is required for math-workspace items (bank-check, bank-close gate 3); B5 log completeness
{
  const repo9 = fs.mkdtempSync(path.join(os.tmpdir(), 'test-bank9-'));
  try {
    const D9 = path.join(repo9, 'courses', 'mwb');
    fs.cpSync(path.resolve(HERE, 'test-fixtures', 'bank-app', 'courses', 'fx-bank'), D9, { recursive: true });
    fs.rmSync(path.join(D9, 'bundle.json'), { force: true });
    const QD9 = path.join(D9, 'questions', 'bank');
    for (const f of fs.readdirSync(QD9)) fs.rmSync(path.join(QD9, f));
    const ex = JSON.parse(fs.readFileSync(path.resolve(HERE, '..', '..', 'examples', 'example-question-math-workspace-faded-1.json'), 'utf8'));
    fs.writeFileSync(path.join(QD9, 'q-bank-001.json'), JSON.stringify({ ...ex, id: 'q-bank-001', authoring: { status: 'ai-draft', flags: [] } }, null, 2));
    const BF9 = path.join(D9, 'banks', 'bank-fx-bank.json');
    const b9 = JSON.parse(fs.readFileSync(BF9, 'utf8'));
    b9.questions = [{ ...b9.questions[0], type: 'math-workspace@1', ref: 'questions/bank/q-bank-001.json' }];
    fs.writeFileSync(BF9, JSON.stringify(b9, null, 2));
    const env9 = { ...process.env, COAUTHOR_ENGINE: 'none' };
    const KITD = path.resolve(HERE, '..', '..');
    const sp = (args, env = env9) => spawnSync(process.execPath, args, { encoding: 'utf8', cwd: repo9, env });
    let r = sp([path.join(KITD, 'tools', 'bank-check.mjs'), '--bundle', D9, '--ids', 'q-bank-001']);
    t('engine absent + math-workspace item: bank-check prints FAIL engine and exits 1', r.status === 1 && /^FAIL engine: .*COAUTHOR_ENGINE/m.test(r.stdout), r.stdout + r.stderr);
    r = sp([path.join(KITD, 'tools', 'bank-check.mjs'), '--bundle', D9, '--ids', 'q-bank-001', '--no-engine', 'engine is not on this machine']);
    t('bank-check --no-engine "<why>": the engine note stays a note, not a FAIL', !/^FAIL engine/m.test(r.stdout) && /^note: .*not found/m.test(r.stdout), r.stdout + r.stderr);
    r = sp([path.join(KITD, 'validators', 'mw-lint.mjs'), '--bundle', D9, '--require-engine']);
    t('mw-lint --require-engine, engine absent: FAIL engine-missing, exit 1', r.status === 1 && /^MW-LINT: FAIL .*engine-missing 1/m.test(r.stdout), r.stdout + r.stderr);
    r = sp([path.join(KITD, 'validators', 'mw-lint.mjs'), '--bundle', D9]);
    t('mw-lint without --require-engine, engine absent: still a note and PASS (authors without the engine)', r.status === 0 && /^note: /m.test(r.stdout), r.stdout + r.stderr);
    r = sp([path.join(HERE, 'bank-close.mjs'), '--bundle', D9, '--no-app-check']);
    t('bank-close gate 3 FAILs with the engine absent and names --engine-dir / COAUTHOR_ENGINE', /^FAIL gate 3 validate: .*engine-missing.*COAUTHOR_ENGINE/m.test(r.stdout), r.stdout + r.stderr);
    r = sp([path.join(HERE, 'bank-close.mjs'), '--bundle', D9, '--no-app-check', '--no-engine', 'x']);
    t('bank-close --no-engine needs a real reason (exit 2)', r.status === 2, r.stdout + r.stderr);
    r = sp([path.join(HERE, 'bank-close.mjs'), '--bundle', D9, '--no-app-check', '--no-engine', 'engine not on this machine; checked by hand']);
    t('bank-close --no-engine "<why>": gate 3 no longer fails on the engine and says it was overridden', !/engine-missing/.test(r.stdout) && /overridden by --no-engine: engine not on this machine/.test(r.stdout), r.stdout + r.stderr);
    const dr = sp([path.join(KITD, 'tools', 'operator', 'doctor.mjs')]);
    t('doctor reports the engine math core as missing (WARN) when absent', /# math engine\n\s+WARN\s+engine math core not found/.test(dr.stdout), dr.stdout.slice(0, 400));
  } finally { fs.rmSync(repo9, { recursive: true, force: true }); }
}

// P-087: plan-only cs-id / Bank notes checks at B1, operator park, engine preflight and the operator-only --no-engine
{
  const repoP = fs.mkdtempSync(path.join(os.tmpdir(), 'test-bank-p087-'));
  try {
    fs.writeFileSync(path.join(repoP, 'AGENTS.md'), 'x\n');
    const mk = (id, files) => { const d = path.join(repoP, 'courses', id); for (const [rel, x] of Object.entries(files)) { const f = path.join(d, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, x); } return d; };
    const ql = '## Question list\n- q-bank-001 - numeric-value@1 - t1 - easy\n- q-bank-002 - comprehension-set@1 - t1 - medium - weekly\n';
    const env0 = { ...process.env }; delete env0.KIT_ALLOW_NO_ENGINE;
    const spP = (args, env = env0) => spawnSync(process.execPath, args, { encoding: 'utf8', cwd: repoP, env });
    const lintP = (d) => spP([LINT, '--bundle', d, '--plan']);
    let d = mk('p1', { 'BANK-PLAN.md': `${ql}\n## Comprehension sets\n- cs-001 - t1 - medium - 4 marks\n  Items: mcq-single@2 x2\n` });
    let r = lintP(d);
    t('bank-lint --plan: a cs-001 id beside a q-bank Question list line FAILs cs-id-mismatch (no question files)', r.status === 1 && /^FAIL cs-id-mismatch: 1: cs-001/m.test(r.stdout), r.stdout + r.stderr);
    d = mk('p2', { 'BANK-PLAN.md': `${ql}\n## Comprehension sets\n- cs t1-word-problems - medium - 4 marks\n` });
    r = lintP(d);
    t('bank-lint --plan: a cs line with no parseable id FAILs cs-id-unparsed', r.status === 1 && /^FAIL cs-id-unparsed:/m.test(r.stdout), r.stdout);
    d = mk('p3', { 'BANK-PLAN.md': `${ql}\n## Comprehension sets\n- \`q-bank-002\` - t1 - medium - 4 marks\n- q-bank-001 - t1 - easy - 1 mark\n` });
    r = lintP(d);
    t('bank-lint --plan: the Question list id passes (backticks ok); a non-comprehension id FAILs', r.status === 1 && /cs-id-mismatch: 1: q-bank-001 \(Question list line q-bank-001 is numeric-value@1/.test(r.stdout) && !/q-bank-002/.test(r.stdout), r.stdout);
    d = mk('p4', { 'BANK-PLAN.md': `${ql}\n## Comprehension sets\n- q-bank-002 - t1 - medium - 4 marks\n`, 'BANK-NOTES.md': '# Bank notes\n- Size: 2\n' });
    r = lintP(d);
    t('bank-lint --plan: BANK-NOTES.md without a ## Bank notes section FAILs bank-notes-missing', r.status === 1 && /^FAIL bank-notes-missing:/m.test(r.stdout) && !/cs-id/.test(r.stdout), r.stdout);
    fs.writeFileSync(path.join(d, 'BANK-PLAN.md'), `## Bank notes\n- Size: 2\n\n${ql}\n## Comprehension sets\n- q-bank-002 - t1 - medium - 4 marks\n`);
    r = lintP(d);
    t('bank-lint --plan: same id in both lists and the notes copied in: PASS', r.status === 0 && /^BANK-LINT: PASS/m.test(r.stdout), r.stdout);
    // the B1 stage check (next.mjs moves past B1) stops on a plan defect
    d = mk('p5', { 'BANK-PLAN.md': `${ql}\n## Comprehension sets\n- cs-001 - t1 - medium - 4 marks\n`, 'FIGURES.md': 'none\n', 'GENERATION-LOG.md': '## Stage B1 - plan\nok\n' });
    r = spP([path.join(HERE, 'next.mjs'), '--repo', repoP, '--bundle', 'p5', '--bank', '--units']);
    t('B1 stage check: a cs-id mismatch is an error at B1, before any B2 unit', /"stage": "error"/.test(r.stdout) && /cs-id-mismatch cs-001/.test(r.stdout), r.stdout + r.stderr);
    d = mk('p6', { 'BANK-PLAN.md': `${ql}\n## Comprehension sets\n- q-bank-002 - t1 - medium - 4 marks\n`, 'FIGURES.md': 'none\n', 'GENERATION-LOG.md': '## Stage B1 - plan\nok\n', 'BANK-NOTES.md': '# Bank notes\n- Size: 2\n' });
    r = spP([path.join(HERE, 'next.mjs'), '--repo', repoP, '--bundle', 'p6', '--bank', '--units']);
    t('B1 stage check: BANK-NOTES.md without ## Bank notes in the plan is an error at B1', /"stage": "error"/.test(r.stdout) && /bank-notes-missing/.test(r.stdout), r.stdout + r.stderr);
    // operator park: not re-dispatched, not a retry, an operator: line in --status and at COMPLETE
    mk('p7', { 'manifest.json': JSON.stringify({ bundleId: 'p7', subject: 'science', lessons: [] }), 'source/ch.txt': 'Chapter text.\n' });
    const orP = (...a) => spP([path.join(HERE, 'orchestrate.mjs'), '--repo', repoP, '--bundle', 'p7', ...a]);
    orP('--bank', '--event', 'check', 'b1:plan', 'operator: plan outside B1 scope');
    orP('--bank', '--event', 'retry', 'b1:plan', 'operator: plan outside B1 scope');
    r = orP('--bank', '--park', 'b1:plan', 'operator: BANK-PLAN.md cs ids need the operator');
    r = orP('--bank', '--status');
    t('--status: an agent-parked "operator:" unit prints an operator: line', /^operator: b1:plan \[BANK-PLAN\.md cs ids need the operator\]/m.test(r.stdout), r.stdout);
    r = orP('--harness', 'claude-code', '--bank', '--auto', '--no-bundled-docs');
    t('dispatch: the operator-parked unit is not offered; COMPLETE carries the operator: line', /^ORCH-STATUS: COMPLETE/m.test(r.stdout) && /^operator: b1:plan/m.test(r.stdout) && !/^UNIT/m.test(r.stdout), r.stdout.slice(0, 600));
    const br = await import(path.join(HERE, 'lib', 'bankRun.mjs'));
    const m = br.bankRunMetrics(repoP, 'p7');
    t('bank-run: check / retry events of an operator-parked unit are not counted as retries', m.retries === 0 && m.operator.includes('b1:plan') && m.perUnit.find((u) => u.unit === 'b1:plan')?.firstPass === 'operator', JSON.stringify(m).slice(0, 400));
    // engine preflight: a maths bank with the engine absent dispatches nothing
    mk('p8', { 'manifest.json': JSON.stringify({ bundleId: 'p8', subject: 'mathematics', lessons: [] }), 'source/ch.txt': 'Chapter text.\n' });
    const envNo = { ...env0, COAUTHOR_ENGINE: 'none' };
    r = spP([path.join(HERE, 'orchestrate.mjs'), '--repo', repoP, '--bundle', 'p8', '--harness', 'claude-code', '--bank'], envNo);
    t('engine absent + maths bank: ORCH-STATUS: STOPPED engine-missing with the export line, nothing dispatched', /^ORCH-STATUS: STOPPED\s+engine-missing/m.test(r.stdout) && /export COAUTHOR_ENGINE=/.test(r.stdout) && !/PROMPT START/.test(r.stdout), r.stdout + r.stderr);
    r = spP([path.join(HERE, 'orchestrate.mjs'), '--repo', repoP, '--bundle', 'p8', '--harness', 'claude-code', '--bank'], { ...envNo, KIT_ALLOW_NO_ENGINE: 'operator test' });
    t('engine absent + KIT_ALLOW_NO_ENGINE set by the operator: the dispatch goes on', !/engine-missing/.test(r.stdout) && /KIT_ALLOW_NO_ENGINE/.test(r.stderr), r.stdout.slice(0, 300) + r.stderr);
    r = spP([path.join(HERE, 'orchestrate.mjs'), '--repo', repoP, '--bundle', 'p7', '--harness', 'claude-code', '--bank'], envNo);
    t('engine absent, science bank without math-workspace: no engine stop', !/engine-missing/.test(r.stdout), r.stdout.slice(0, 300));
    // agent-side --no-engine without the operator's env: FAIL engine
    const KITD = path.resolve(HERE, '..', '..');
    r = spP([path.join(KITD, 'tools', 'bank-check.mjs'), '--bundle', path.join(repoP, 'courses', 'p8'), '--ids', 'q-bank-001', '--no-engine', 'no engine here'], envNo);
    t('bank-check --no-engine without KIT_ALLOW_NO_ENGINE: FAIL engine, exit 1', r.status === 1 && /^FAIL engine: bank-check --no-engine is the operator's override/m.test(r.stdout) && /^BANK-CHECK: FAIL/m.test(r.stdout), r.stdout + r.stderr);
    r = spP([BLIND, 'show', '--bundle', path.join(repoP, 'courses', 'p8'), '--bank', '--no-engine'], envNo);
    t('blind-solve --no-engine without KIT_ALLOW_NO_ENGINE: FAIL engine, exit 1', r.status === 1 && /^FAIL engine: blind-solve/m.test(r.stdout), r.stdout + r.stderr);
    r = spP([path.join(KITD, 'validators', 'mw-lint.mjs'), '--bundle', path.join(repoP, 'courses', 'p8'), '--no-engine'], envNo);
    t('mw-lint --no-engine without KIT_ALLOW_NO_ENGINE: FAIL engine, exit 1', r.status === 1 && /^FAIL engine: mw-lint/m.test(r.stdout), r.stdout + r.stderr);
  } finally { fs.rmSync(repoP, { recursive: true, force: true }); }
}

// P-114: helper-field lint (hints, mcq feedback, numeric wrongValues, explanation, mistakeId) on new and legacy banks
{
  const KITD = path.resolve(HERE, '..', '..');
  const repoF = fs.mkdtempSync(path.join(os.tmpdir(), 'test-bank-fields-'));
  try {
    const mk = (name, { isNew, items }) => {
      const d = path.join(repoF, 'courses', name);
      fs.mkdirSync(path.join(d, 'questions', 'bank'), { recursive: true });
      fs.writeFileSync(path.join(d, 'GENERATION-LOG.md'), '## Stage B2 - q\nModel: test\n');
      fs.writeFileSync(path.join(d, 'bundle.json'), '{}\n');
      if (isNew) { fs.mkdirSync(path.join(d, 'build'), { recursive: true }); fs.writeFileSync(path.join(d, 'build', 'bank-run.json'), '{}\n'); }
      for (const it of items) fs.writeFileSync(path.join(d, 'questions', 'bank', `${it.id}.json`), JSON.stringify({ difficulty: 'easy', topicId: 'a', ...it }));
      return d;
    };
    const lint = (d) => spawnSync(process.execPath, [path.join(KITD, 'validators', 'bank-lint.mjs'), '--bundle', d], { encoding: 'utf8' });
    const mwl = (d) => spawnSync(process.execPath, [path.join(KITD, 'validators', 'mw-lint.mjs'), path.join(d, 'questions', 'bank'), '--no-engine'], { encoding: 'utf8' });
    const E = (x) => ({ en: x });
    const goodNum = { id: 'n-good', type: 'numeric-value@1', stem: E('Find 2 + 3.'), expectedValue: 5, tolerance: 0, unit: 'm', hints: [E('Add the two.')], explanation: E('2 plus 3 is 5.'), wrongValues: [{ value: 6, feedback: E('You added 1 extra.') }] };
    const goodMcq = { id: 'm-good', type: 'mcq-single@2', stem: E('Which is even?'), options: [{ id: 'a', text: E('2'), feedback: E('') }, { id: 'b', text: E('3'), feedback: E('3 is odd.') }, { id: 'c', text: E('5'), feedback: E('5 is odd.') }], correctOptionId: 'a', hints: [E('Divide by 2.')], explanation: E('2 divides by 2.') };
    const clean = mk('f-clean', { isNew: true, items: [goodNum, goodMcq] });
    let r = lint(clean);
    t('P-114 clean fixture: no helper-field rule fires', !/(explanation-missing|hints-missing|mcq-feedback|numeric-wrongvalues)/.test(r.stdout) && /^BANK-LINT: PASS/m.test(r.stdout), r.stdout);
    const bad = mk('f-bad', { isNew: true, items: [goodNum,
      { ...goodMcq, id: 'm-nohint', hints: undefined },
      { ...goodMcq, id: 'm-nofb', options: goodMcq.options.map((o) => (o.id === 'c' ? { id: 'c', text: o.text } : o)) },
      { ...goodNum, id: 'n-nowv', wrongValues: undefined },
      { ...goodNum, id: 'n-noexp', explanation: undefined }] });
    r = lint(bad);
    t('P-114 hints-missing WARN names only the item with no hints', /^WARN hints-missing: 1: m-nohint$/m.test(r.stdout), r.stdout);
    t('P-114 mcq-feedback WARN names the option', /^WARN mcq-feedback: 1: m-nofb \(option c\)$/m.test(r.stdout), r.stdout);
    t('P-114 numeric-wrongvalues WARN', /^WARN numeric-wrongvalues: 1: n-nowv$/m.test(r.stdout), r.stdout);
    t('P-114 explanation-missing is a FAIL on a new bank (exit 1)', /^FAIL explanation-missing: 1: n-noexp/m.test(r.stdout) && r.status === 1, r.stdout);
    const noteBank = mk('f-note', { isNew: false, items: [goodNum, { ...goodNum, id: 'n-note', wrongValues: [{ value: 6, note: E('You added 1 extra.') }] }] });
    r = lint(noteBank);
    t('P-118 wrongvalue-feedback FAILs a wrongValues entry with text under note', /^FAIL wrongvalue-feedback: 1: n-note \(wrongValues 6: no feedback text \(text is under note/m.test(r.stdout) && r.status === 1, r.stdout);
    t('P-118 wrongvalue-feedback does not fire on a feedback entry', !/n-good.*wrongvalue-feedback|wrongvalue-feedback: \d+: n-good/.test(r.stdout), r.stdout);
    const legacy = mk('f-legacy', { isNew: false, items: [goodNum, { ...goodNum, id: 'n-noexp', explanation: undefined }] });
    r = lint(legacy);
    t('P-114 explanation-missing is only a WARN on a legacy bank (exit 0)', /^WARN explanation-missing: 1: n-noexp \(legacy bank\)$/m.test(r.stdout) && !/^FAIL explanation-missing/m.test(r.stdout) && r.status === 0, r.stdout);
    fs.writeFileSync(path.join(legacy, 'GENERATION-LOG.md'), '## Stage B2 - q\nx\n\n## Stage B5 - Bank close\nBank f-legacy.\n');
    r = lint(legacy);
    t('P-114 a "## Stage B5" log section makes a bank new', /^FAIL explanation-missing/m.test(r.stdout), r.stdout);
    // comprehension-set: hints and explanation on the set cover its sub-items
    const cs = mk('f-cs', { isNew: true, items: [{ id: 'cs-1', type: 'comprehension-set@1', passage: E('p'), hints: [E('h')], explanation: E('e'), items: [{ id: 'i1', weight: 1, question: { id: 'i1', type: 'numeric-value@1', stem: E('2+3?'), expectedValue: 5, tolerance: 0, unit: 'm', wrongValues: [{ value: 6, feedback: E('x') }] } }] }] });
    r = lint(cs);
    t('P-114 comprehension sub-item uses its set hints and explanation', !/(explanation-missing|hints-missing)/.test(r.stdout), r.stdout);
    // misconception-coverage: science bank with a matching topic and no tagged option
    const sci = mk('f-sci', { isNew: true, items: [{ ...goodMcq, id: 'm1', topicId: 'sound' }, { ...goodMcq, id: 'm2', topicId: 'sound' }] });
    fs.mkdirSync(path.join(sci, 'banks'), { recursive: true });
    fs.writeFileSync(path.join(sci, 'banks', 'b.json'), JSON.stringify({ id: 'b', subject: 'Science', questions: [{ ref: 'questions/bank/m1.json', topicId: 'sound' }, { ref: 'questions/bank/m2.json', topicId: 'sound' }] }));
    r = lint(sci);
    t('P-114 misconception-coverage WARN: science bank, topic in docs, nothing tagged', /^WARN misconception-coverage: /m.test(r.stdout), r.stdout);
    fs.appendFileSync(path.join(sci, 'GENERATION-LOG.md'), 'No misconception fits sound here, none tagged.\n');
    r = lint(sci);
    t('P-114 misconception-coverage cleared by a "no misconception fits" log line', !/^WARN misconception-coverage/m.test(r.stdout), r.stdout);
    // mw-lint bank mode (no math core: the mistakeId and moves rules do not need it)
    const mw = (id, mistakes, extra = {}) => ({ id, type: 'math-workspace@1', stem: E('s'), topic: 'algebra', parts: [{ id: 'p1', shape: 'step-chain', given: ['x+1=3'], answer: 'x=2', modelSolution: ['x+1=3', 'x=2'], mistakes, ...extra }] });
    const noId = [{ latex: 'x=4', why: E('wrong') }];
    const mwNew = mk('f-mw-new', { isNew: true, items: [mw('mw1', noId)] });
    const mwOld = mk('f-mw-old', { isNew: false, items: [mw('mw1', noId)] });
    r = mwl(mwNew);
    t('P-114 mw-lint: mistake-id-missing is a FAIL on a new bank', /^FAIL mistake-id-missing/m.test(r.stdout) && r.status === 1, r.stdout);
    t('P-114 mw-lint: moves-missing runs on a bank item (WARN)', /^WARN moves-missing/m.test(r.stdout), r.stdout);
    r = mwl(mwOld);
    t('P-114 mw-lint: mistake-id-missing stays WARN on a legacy bank', /^WARN mistake-id-missing/m.test(r.stdout) && !/^FAIL mistake-id-missing/m.test(r.stdout) && r.status === 0, r.stdout);
    // lesson-side unchanged: the same item outside a bank folder keeps WARN and has no moves-missing run for banks
    const les = path.join(repoF, 'courses', 'f-mw-old', 'questions', 'L01');
    fs.mkdirSync(les, { recursive: true });
    fs.writeFileSync(path.join(les, 'mw1.json'), JSON.stringify(mw('mw1', noId)));
    r = spawnSync(process.execPath, [path.join(KITD, 'validators', 'mw-lint.mjs'), les, '--no-engine'], { encoding: 'utf8' });
    t('P-114 mw-lint: a lesson item keeps WARN mistake-id-missing', /^WARN mistake-id-missing/m.test(r.stdout) && !/^FAIL mistake-id-missing/m.test(r.stdout), r.stdout);
  } finally { fs.rmSync(repoF, { recursive: true, force: true }); }
}

// ---- P-115: B1 needs the chapter source inside the bundle; antigravity banks carry the model split ----
{
  const repoS = fs.mkdtempSync(path.join(os.tmpdir(), 'test-bank-src-'));
  const BS = path.join(repoS, 'courses', 'nosrc');
  const orchS = (...a) => spawnSync(process.execPath, [path.join(HERE, 'orchestrate.mjs'), '--repo', repoS, '--bundle', 'nosrc', '--bank', '--auto', ...a], { encoding: 'utf8', cwd: repoS });
  try {
    fs.writeFileSync(path.join(repoS, 'AGENTS.md'), 'x\n');
    fs.mkdirSync(BS, { recursive: true });
    fs.writeFileSync(path.join(BS, 'OUTLINE.md'), '# nosrc\n');
    let r = orchS('--harness', 'antigravity');
    t('P-115 no source/ before B1: STOPPED source-missing with the fix text', /^ORCH-STATUS: STOPPED\s+source-missing/.test(r.stdout.split('\n')[0]) && /pdftotext -layout/.test(r.stdout) && /BANK-NOTES\.md/.test(r.stdout) && /Nothing was dispatched/.test(r.stdout), r.stdout + r.stderr);
    fs.writeFileSync(path.join(BS, 'BANK-NOTES.md'), '# Bank notes: nosrc\n- Size: 10\n- Source: ../../elsewhere/chapter.txt\n');
    r = orchS('--harness', 'antigravity');
    t('P-115 a BANK-NOTES source outside the bundle: STOPPED, names the path', /^ORCH-STATUS: STOPPED\s+source-missing/.test(r.stdout.split('\n')[0]) && /outside courses\/nosrc\//.test(r.stdout), r.stdout);
    fs.mkdirSync(path.join(BS, 'source'), { recursive: true });
    fs.writeFileSync(path.join(BS, 'BANK-NOTES.md'), '# Bank notes: nosrc\n- Size: 10\n- Source: source/ch.txt\n');
    r = orchS('--harness', 'antigravity');
    t('P-115 a BANK-NOTES source file that does not exist: STOPPED', /^ORCH-STATUS: STOPPED\s+source-missing/.test(r.stdout.split('\n')[0]) && /source\/ch\.txt: file not found/.test(r.stdout), r.stdout);
    fs.writeFileSync(path.join(BS, 'source', 'ch.txt'), 'Chapter text.\n');
    r = orchS('--harness', 'antigravity');
    t('P-115 source inside the bundle: dispatches B1, antigravity bank prompt has the model split', /^ORCH-STATUS: CONTINUE/.test(r.stdout.split('\n')[0]) && /writers Hydrogen, verifiers Neon, never the writer/.test(r.stdout), r.stdout.slice(0, 600));
    r = orchS('--harness', 'claude-code');
    t('P-115 the model split is antigravity only', /^ORCH-STATUS: CONTINUE/.test(r.stdout.split('\n')[0]) && !/writers Hydrogen/.test(r.stdout), r.stdout.slice(0, 300));
  } finally { fs.rmSync(repoS, { recursive: true, force: true }); }
}

// ---- P-117: lesson-clone (a bank stem that is a lesson question with new numbers or a light reword) ----
{
  const repoC = fs.mkdtempSync(path.join(os.tmpdir(), 'test-bank-clone-'));
  const BC = path.join(repoC, 'courses', 'cl');
  const wc = (f, j) => { fs.mkdirSync(path.dirname(path.join(BC, f)), { recursive: true }); fs.writeFileSync(path.join(BC, f), typeof j === 'string' ? j : JSON.stringify(j)); };
  const nq = (id, stem, v) => ({ id, type: 'numeric-value@1', stem: { en: stem }, expectedValue: v, tolerance: 0 });
  const lintC = (...a) => spawnSync(process.execPath, [LINT, '--bundle', BC, ...a], { encoding: 'utf8', cwd: repoC }).stdout;
  const sev = (out, id) => (new RegExp('^(FAIL|WARN) lesson-clone:.*\\b' + id + ' \\(', 'm').exec(out) || [])[1] || 'none';
  try {
    fs.writeFileSync(path.join(repoC, 'AGENTS.md'), 'x\n');
    wc('BANK-PLAN.md', '# plan\n');
    wc('questions/L01/q-l01-s01.json', nq('q-l01-s01', 'A tank is filled by two pipes. Pipe A fills it in 6 hours and pipe B in 3 hours. How many hours do both pipes take together?', 2));
    wc('questions/L01/q-l01-s02.json', nq('q-l01-s02', 'Find the volume of a cube of side 4 cm, in $\\text{cm}^3$.', 64));
    wc('questions/L01/q-l01-s03.json', nq('q-l01-s03', 'Find $x$ if $\\frac{(x+2)! - (x+1)!}{x!} = 49$, where $x \\ge 0$.', 6));
    wc('questions/bank/q-bank-001.json', nq('q-bank-001', 'A tank is filled by two pipes. Pipe A fills it in 8 hours and pipe B in 4 hours. How many hours do both pipes take together?', 2.67));
    wc('questions/bank/q-bank-002.json', nq('q-bank-002', 'A tank is filled by two taps. Tap A fills it in 10 hours and tap B in 15 hours. How many hours do both taps take together?', 6));
    wc('questions/bank/q-bank-003.json', nq('q-bank-003', 'A paint tin holds 2500 $\\text{cm}^3$ of paint. How many full tins fill a drum of 12 litres?', 4));
    wc('questions/bank/q-bank-004.json', nq('q-bank-004', 'Which gas do green plants take in for photosynthesis, and where does it enter?', 0));
    wc('questions/bank/q-bank-005.json', nq('q-bank-005', 'Find the whole number $x \\ge 0$ if $\\frac{(x+2)! - (x+1)!}{x!} = 64$, by expanding both top terms and cancelling.', 7));
    let out = lintC();
    t('P-117 lesson-clone: digits changed only = WARN on a legacy bank (never FAIL), reworded = WARN', sev(out, 'q-bank-001') === 'WARN' && sev(out, 'q-bank-002') === 'WARN', out);
    t('P-117 lesson-clone: a unit-only overlap and an unrelated item are quiet', sev(out, 'q-bank-003') === 'none' && sev(out, 'q-bank-004') === 'none', out);
    t('P-117 lesson-clone: same equation with other numbers is WARN even when the words differ', sev(out, 'q-bank-005') === 'WARN' && /same equation with new numbers/.test(out), out);
    wc('build/bank-run.json', '{}');
    out = lintC();
    t('P-117 lesson-clone: on a new bank (bank-run.json) wording >= 80% is a FAIL, the reword stays WARN', sev(out, 'q-bank-001') === 'FAIL' && sev(out, 'q-bank-002') === 'WARN' && /^BANK-LINT: FAIL/m.test(out), out);
    wc('GENERATION-LOG.md', '## Stage B2 - q\nModel: t\nkeep lesson-clone q-bank-001 q-l01-s01: same two-pipe drill kept on purpose.\n');
    out = lintC();
    t('P-117 lesson-clone: a "keep lesson-clone <id> <lesson-id>" log line turns the FAIL back into a WARN', sev(out, 'q-bank-001') === 'WARN' && !/^FAIL lesson-clone/m.test(out), out);
    out = lintC('--ids', 'q-bank-001');
    t('P-117 lesson-clone also runs per file (--ids, Stage B2)', sev(out, 'q-bank-001') === 'WARN', out);
  } finally { fs.rmSync(repoC, { recursive: true, force: true }); }
}

console.log(fails ? `FAIL - ${fails} of ${n} check(s)` : `PASS - ${n} check(s)`);
process.exit(fails ? 1 : 0);
