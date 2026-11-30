#!/usr/bin/env node
// check-pool - does each chapter of a bundle have enough quick questions for the chapter check? Read only.
//
//   node tools/check-pool.mjs --bundle <id|dir>
// Mirrors the engine's pool rules (src/core/metacog/check.js usableForCheck): an entry counts when its type asks
// "How sure?" (mcq-single@2, predict-grid@1, evidence-board@1), estimatedTimeSec <= 60 (missing is fine for
// mcq-single@2 only), not olympiad (difficulty, practice or tag), not ai-draft, and it sits in an exam-prep bank
// or is a lesson block question. Entries are read from manifest banks[] (bank questions[].ref) and lessons[]
// (blocks[].blockRef). Chapter = entry chapterId, else the bank's single chapterId, else the question's, else the lesson's.
// Per chapterId it prints usable quick items by difficulty (easy / medium / hard / none = no difficulty, read as medium).
// FAIL: a chapter with fewer than 5 usable (the check button hides)
// WARN: a chapter with no hard item (the check's 5th slot falls back to medium)
// WARN: lesson mcq-single@2 blocks with no topicId (the check's topic spread falls back to the lesson; count only)
// Exit 1 on any FAIL. Last line: CHECK-POOL: <PASS|FAIL> fail=<n> warn=<n>
import fs from 'node:fs';
import path from 'node:path';

const QUICK = new Set(['mcq-single@2', 'predict-grid@1', 'evidence-board@1']);
const MAX_SEC = 60;
const NEED = 5;
const readJ = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const jsonRef = (r) => (r.endsWith('.json') ? r : `${r}.json`);

export function poolOf(root) {
  const man = readJ(path.join(root, 'manifest.json'));
  if (!man) return null;
  const chap = {};
  const row = (c) => (chap[c] ||= { easy: 0, medium: 0, hard: 0, none: 0, n: 0 });
  let noTopic = 0, noTopicLessons = 0;
  const mods = (man.modules || []).map((m) => readJ(path.join(root, m))).filter(Boolean);
  const modCh = mods[0]?.chapterId;
  const count = (chapterId, e, q) => {
    const type = q?.type || e.type;
    if (!chapterId || !QUICK.has(type)) return false;
    if ((q?.authoring?.status || e.status || e.authoring?.status) === 'ai-draft') return false;
    const diff = e.difficulty || q?.difficulty;
    if (diff === 'olympiad' || e.practice === 'olympiad' || (q?.tags || []).includes('olympiad') || (e.tags || []).includes('olympiad')) return false;
    const t = e.estimatedTimeSec ?? q?.estimatedTimeSec;
    if (t == null ? type !== 'mcq-single@2' : !(t > 0 && t <= MAX_SEC)) return false;
    const r = row(chapterId);
    r[['easy', 'medium', 'hard'].includes(diff) ? diff : 'none']++; r.n++;
    return true;
  };
  for (const b of man.banks || []) {
    const bank = readJ(path.join(root, b));
    if (!bank || (bank.purpose || 'exam-prep') !== 'exam-prep' || bank.authoring?.status === 'ai-draft') continue;
    const ids = bank.chapterIds || (bank.chapterId ? [bank.chapterId] : []);
    for (const e of bank.questions || []) {
      if (!e?.ref) continue;
      const q = readJ(path.join(root, jsonRef(String(e.ref))));
      count(e.chapterId || (ids.length === 1 ? ids[0] : q?.chapterId), e, q);
    }
  }
  for (const l of man.lessons || []) {
    const les = readJ(path.join(root, jsonRef(String(l))));
    if (!les) continue;
    let lessonMiss = false;
    for (const bl of les.blocks || []) {
      const ref = typeof bl === 'string' ? bl : bl?.blockRef;
      if (!ref || typeof ref !== 'string') continue;
      const q = readJ(path.join(root, jsonRef(ref.replace(/^\//, ''))));
      if (!q || !/@/.test(q.type || '')) continue;
      if (/^mcq-single@2/.test(q.type) && !(q.topicId || les.topicIds?.[0] || les.topicId)) { noTopic++; lessonMiss = true; }
      count(q.chapterId || les.chapterId || modCh, { difficulty: q.difficulty, estimatedTimeSec: q.estimatedTimeSec }, q);
    }
    if (lessonMiss) noTopicLessons++;
  }
  return { chap, noTopic, noTopicLessons };
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(new URL(import.meta.url).pathname)) {
  const args = process.argv.slice(2);
  const bi = args.indexOf('--bundle');
  const v = bi >= 0 ? args[bi + 1] : null;
  if (!v) { console.error('Usage: node tools/check-pool.mjs --bundle <id|dir>'); process.exit(2); }
  let dir = fs.existsSync(v) && fs.statSync(v).isDirectory() ? path.resolve(v) : null;
  if (!dir) { const { bundleFromArg } = await import('./sim-test/lib/bundle.mjs'); dir = bundleFromArg(v); }
  const res = dir ? poolOf(dir) : null;
  if (!res) { console.error(`check-pool: no manifest.json in ${dir || v}`); process.exit(2); }
  let fail = 0, warn = 0;
  console.log('chapterId | usable | easy | medium | hard | no-diff');
  for (const [c, r] of Object.entries(res.chap).sort()) {
    console.log(`${c} | ${r.n} | ${r.easy} | ${r.medium} | ${r.hard} | ${r.none}`);
    if (r.n < NEED) { fail++; console.log(`FAIL pool-small: ${c} has ${r.n} usable quick items (need ${NEED})`); }
    if (!r.hard) { warn++; console.log(`WARN pool-no-hard: ${c} has no hard quick item`); }
  }
  if (!Object.keys(res.chap).length) { fail++; console.log('FAIL pool-empty: no usable quick items in any chapter'); }
  if (res.noTopic) { warn++; console.log(`WARN pool-no-topic: ${res.noTopic} lesson mcq-single@2 in ${res.noTopicLessons} lessons have no topicId`); }
  console.log(`CHECK-POOL: ${fail ? 'FAIL' : 'PASS'} fail=${fail} warn=${warn}`);
  process.exit(fail ? 1 : 0);
}
