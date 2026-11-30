#!/usr/bin/env node
// test-approve-scope - every approve/unapprove scope takes each question's explanation slides, challenges,
// fork detours and entry-check questions (P-077). Temp fixture bundle, no network.
//   node tools/operator/test-approve-scope.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { resolveScope } from './lib/units.mjs';
import { planStatus, applyStatus } from './lib/approval.mjs';

const B = fs.mkdtempSync(path.join(os.tmpdir(), 'approve-scope-'));
const put = (f, j) => { const p = path.join(B, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, JSON.stringify({ ...j, authoring: { status: 'ai-draft' } }, null, 2)); };
let fails = 0;
const t = (name, cond, extra = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${cond ? '' : ' ' + extra}`); if (!cond) fails++; };
const rel = (files) => files.map((f) => path.relative(B, f)).sort();
const has = (files, want) => { const r = rel(files); const miss = want.filter((w) => !r.includes(w)); return [miss.length === 0, `missing ${miss.join(', ')}`]; };

put('lessons/les-01.json', { blocks: [
  { blockRef: 'blocks/L01/b1.json', challenge: 'questions/L01/qc1.json' },
  { blockRef: 'questions/L01/q1.json', fork: { on: 'option', paths: { b: 'detours/L01-d1.json', default: null } } },
  { blockRef: 'questions/L01/q2.json' },
  { blockRef: 'questions/L01/q3.json' },
] });
put('blocks/L01/b1.json', {});
put('questions/L01/qc1.json', { explanationSlide: 'explanations/L01/x-qc1.json' });
put('explanations/L01/x-qc1.json', {});
put('questions/L01/q1.json', { explanationSlide: { blockRef: 'explanations/L01/x-q1.json' } });
put('explanations/L01/x-q1.json', {});
put('questions/L01/q2.json', { explanationSlide: { presentation: 'slide', blocks: [{ blockRef: 'explanations/L01/x-q2-s1.json' }, { blockRef: 'explanations/L01/x-q2-s2.json' }] } });
put('explanations/L01/x-q2-s1.json', {});
put('explanations/L01/x-q2-s2.json', {});
put('questions/L01/q3.json', {});
put('detours/L01-d1.json', { type: 'detour@1', blocks: [{ blockRef: 'blocks/L01/d1-b.json' }, { blockRef: 'questions/L01/d1-q.json' }] });
put('blocks/L01/d1-b.json', {});
put('questions/L01/d1-q.json', { explanationSlide: { blocks: [{ blockRef: 'explanations/L01/x-d1-q.json' }] } });
put('explanations/L01/x-d1-q.json', {});
put('modules/m1.json', { id: 'm1', lessons: [{ lessonRef: 'lessons/les-01.json' }], entryCheck: { questions: ['questions/entry/e1.json'] } });
put('questions/entry/e1.json', { explanationSlide: { blocks: [{ blockRef: 'explanations/entry/x-e1.json' }] } });
put('explanations/entry/x-e1.json', {});
put('banks/bank-b1.json', { id: 'bank-b1', questions: [{ ref: 'questions/bank/qb1.json' }, { ref: 'questions/L01/q2.json' }] });
put('questions/bank/qb1.json', { explanationSlide: { presentation: 'slide', blocks: [{ blockRef: 'explanations/bank/x-qb1-s1.json' }, { blockRef: 'explanations/bank/x-qb1-s2.json' }] } });
put('explanations/bank/x-qb1-s1.json', {});
put('explanations/bank/x-qb1-s2.json', {});

const every = rel(fs.readdirSync(B, { recursive: true }).filter((f) => f.endsWith('.json')).map((f) => path.join(B, f)));

t('--slide L01S01 takes challenge + its explanation', ...has(resolveScope(B, { slide: 'L01S01' }), ['blocks/L01/b1.json', 'questions/L01/qc1.json', 'explanations/L01/x-qc1.json']));
t('--slide L01S02 takes .blockRef explanation + fork detour + detour items + their explanation', ...has(resolveScope(B, { slide: 'L01S02' }), ['questions/L01/q1.json', 'explanations/L01/x-q1.json', 'detours/L01-d1.json', 'blocks/L01/d1-b.json', 'questions/L01/d1-q.json', 'explanations/L01/x-d1-q.json']));
t('--slide L01S03 takes blocks[] explanation slides', ...has(resolveScope(B, { slide: 'L01S03' }), ['explanations/L01/x-q2-s1.json', 'explanations/L01/x-q2-s2.json']));
const lesson = rel(resolveScope(B, { lesson: 'L01' }));
t('--lesson L01 takes every lesson rider', ...has(resolveScope(B, { lesson: 'L01' }), every.filter((f) => /^(lessons|blocks|questions\/L01|explanations\/L01|detours)\//.test(f))));
t('--lesson L01 leaves bank-only and entry files alone', !lesson.some((f) => /bank|entry|modules/.test(f)), lesson.join(' '));
t('--module m1 takes entry-check questions + their explanations', ...has(resolveScope(B, { module: 'm1' }), ['modules/m1.json', 'questions/entry/e1.json', 'explanations/entry/x-e1.json']));
const bank = rel(resolveScope(B, { bank: 'bank-b1' }));
t('--bank takes bank question explanation slides', ...has(resolveScope(B, { bank: 'bank-b1' }), ['banks/bank-b1.json', 'questions/bank/qb1.json', 'explanations/bank/x-qb1-s1.json', 'explanations/bank/x-qb1-s2.json']));
t('--bank skips lesson questions', !bank.includes('questions/L01/q2.json'), bank.join(' '));
t('--file question takes its explanation slides', ...has(resolveScope(B, { file: path.join(B, 'questions/bank/qb1.json') }), ['explanations/bank/x-qb1-s1.json', 'explanations/bank/x-qb1-s2.json']));
const all = rel(resolveScope(B, { all: true }));
t('--all covers every authored file', every.every((f) => all.includes(f)), `missing ${every.filter((f) => !all.includes(f)).join(', ')}`);

// approve then unapprove the same set
const scopes = [{ slide: 'L01S03' }, { lesson: 'L01' }, { module: 'm1' }, { bank: 'bank-b1' }, { all: true }];
for (const s of scopes) {
  const name = Object.entries(s).map(([k, v]) => (v === true ? k : `${k}=${v}`)).join(' ');
  const set = resolveScope(B, s);
  applyStatus(B, planStatus(B, s, 'human-approved').todo, 'human-approved', 'test', name);
  t(`approve ${name}: every file in scope human-approved`, set.every((f) => JSON.parse(fs.readFileSync(f, 'utf8')).authoring.status === 'human-approved'));
  applyStatus(B, planStatus(B, s, 'ai-draft').todo, 'ai-draft', 'test', name);
  t(`unapprove ${name}: the same set back to ai-draft`, set.every((f) => JSON.parse(fs.readFileSync(f, 'utf8')).authoring.status === 'ai-draft'));
}

fs.rmSync(B, { recursive: true, force: true });
console.log(fails ? `${fails} FAIL` : 'all ok');
process.exit(fails ? 1 : 0);
