// test-thinking-lint-layer - the layer rules of thinking-lint and flow-lint (tag-inert, cardbeat-not-seekable, mustnot-model,
// probe-has-key, reason-key-first, key-longest, fork-promise, retry-unheld): one positive and one negative fixture each.
//   node validators/test-thinking-lint-layer.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { lintItem, lintLesson, loadTeachQuill } from './thinking-lint.mjs';
import { lintLesson as flowLesson } from './flow-lint.mjs';
const { T } = await loadTeachQuill();
let bad = 0; const t = (n, c) => { console.log((c ? 'ok   ' : 'FAIL ') + n); if (!c) bad++; };
const has = (r, rule, level) => r.some((x) => x.rule === rule && (!level || x.level === level));
const B = fs.mkdtempSync(path.join(os.tmpdir(), 'tll-'));
const w = (rel, o) => { const f = path.join(B, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof o === 'string' ? o : JSON.stringify(o)); return f; };
const en = (s) => ({ en: s });

// tag-inert
const grid = (tag) => ({ id: 'g', type: 'predict-grid@1', columns: [{ id: 'c1', label: en('a'), ...(tag ? { misconception: 'x-id' } : {}) }] });
t('tag-inert: predict-grid column tag fails', has(lintItem(grid(true), T), 'tag-inert', 'FAIL'));
t('tag-inert: untagged grid is clean', !has(lintItem(grid(false), T), 'tag-inert'));

// cardbeat-not-seekable
const seq = { id: 's', type: 'sequence-order@1', items: [{ id: 'a', text: en('A') }, { id: 'b', text: en('B') }], correctOrder: ['a', 'b'], simulation: { src: 'simulations/S.js' }, cardBeat: { a: 1, b: 2 } };
w('bundle.json', '{}');
const qf = w('questions/q.json', seq);
w('simulations/S.js', 'export default class S { static SEEKABLE = false; }');
t('cardbeat-not-seekable: plain scene warns', has(lintItem(seq, T, null, { file: qf }), 'cardbeat-not-seekable', 'WARN'));
w('simulations/S.js', 'export default class S { static SEEKABLE = true; }');
t('cardbeat-not-seekable: seekable scene is clean', !has(lintItem(seq, T, null, { file: qf }), 'cardbeat-not-seekable'));

// mustnot-model
const sd = (pat) => ({ id: 'd', type: 'semantic-descriptive@2', prompt: en('Why?'), rubric: [{ id: 'p1', label: en('l'), level1: en('l'), clue: en('c'), level2Template: en('t'), accepted: ['x'] }],
  explanation: en('Without a rule the stock empties.'), formatChecks: [{ id: 'f', label: en('f'), pattern: pat, mustNot: true }] });
t('mustnot-model: pattern hits the model text', has(lintItem(sd('stock empties'), T), 'mustnot-model', 'WARN'));
t('mustnot-model: pattern misses the model text', !has(lintItem(sd('stays full'), T), 'mustnot-model'));

// probe-has-key
const mcq = (probe) => ({ id: 'm', type: 'mcq-single@2', stem: en('Q'), correctOptionId: 'a', options: [{ id: 'a', text: en('Friction opposes the sliding motion') }, { id: 'b', text: en('Nothing'), probe: en(probe) }] });
t('probe-has-key: probe repeats the key', has(lintItem(mcq('Does friction oppose the sliding motion here?'), T), 'probe-has-key', 'WARN'));
t('probe-has-key: a fresh question is clean', !has(lintItem(mcq('What happens to the speed after one second?'), T), 'probe-has-key'));

// lesson level
const lesson = (qs) => { qs.forEach((q, i) => w(`blocks/q${i}.json`, q)); return { blocks: qs.map((q, i) => ({ blockRef: `blocks/q${i}` })) }; };
const rq = (i, first) => ({ id: `r${i}`, type: 'mcq-single@2', correctOptionId: 'a', options: [{ id: 'a', text: en('aa') }, { id: 'b', text: en('bbbb') }, { id: 'c', text: en('cccc') }],
  reasons: first ? [{ id: 'k', text: en('x') }, { id: 'o', text: en('y') }] : [{ id: 'o', text: en('y') }, { id: 'k', text: en('x') }], correctReasonId: 'k' });
t('reason-key-first: key first in all 3 warns', has(lintLesson(lesson([rq(1, 1), rq(2, 1), rq(3, 1)]), B), 'reason-key-first', 'WARN'));
t('reason-key-first: key last is clean', !has(lintLesson(lesson([rq(1, 0), rq(2, 0), rq(3, 0)]), B), 'reason-key-first'));
const lq = (i, longKey) => ({ id: `l${i}`, type: 'mcq-single@2', correctOptionId: 'a', options: [{ id: 'a', text: en(longKey ? 'the long right answer' : 'ok') }, { id: 'b', text: en('short') }, { id: 'c', text: en('medium one') }] });
t('key-longest: key longest in 4 of 4 warns', has(lintLesson(lesson([1, 2, 3, 4].map((i) => lq(i, 1))), B), 'key-longest', 'WARN'));
t('key-longest: key short is clean', !has(lintLesson(lesson([1, 2, 3, 4].map((i) => lq(i, 0))), B), 'key-longest'));

// flow-lint
const fq = (fb) => ({ id: 'f', type: 'mcq-single@2', correctOptionId: 'a', options: [{ id: 'a', text: en('A'), feedback: en(fb) }, { id: 'b', text: en('B') }] });
const fl = (q, rejoin) => { w('blocks/f.json', q); w('detours/d.json', { type: 'detour@1', kind: 'refute', blocks: [{ type: 'content-block@1' }] }); return { blocks: [{ blockRef: 'blocks/f', fork: { on: 'correct', rejoin, paths: { false: 'detours/d', default: null } } }] }; };
t('fork-promise: "next slide" in feedback warns', has(flowLesson(fl(fq('Good: see the next slide for why.'), 'next'), B), 'fork-promise', 'WARN'));
t('fork-promise: neutral feedback is clean', !has(flowLesson(fl(fq('Good: it opposes motion.'), 'next'), B), 'fork-promise'));
t('retry-unheld: retry on predict-grid warns', has(flowLesson(fl({ id: 'f', type: 'predict-grid@1' }, 'retry'), B), 'retry-unheld', 'WARN'));
t('retry-unheld: retry on mcq-single@2 is clean', !has(flowLesson(fl(fq('ok'), 'retry'), B), 'retry-unheld'));

fs.rmSync(B, { recursive: true, force: true }); console.log(bad ? bad + ' FAIL' : 'all ok'); process.exit(bad ? 1 : 0);
