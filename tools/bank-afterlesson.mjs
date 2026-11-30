#!/usr/bin/env node
// bank-afterlesson - helps Stage B3 choose each bank item's afterLesson from lesson content (read only; writes nothing).
//   node tools/bank-afterlesson.mjs --bundle <id|dir> [--ids a,b] [--late] [--quiet]
//   --quiet (P-083): one line per item (needs, afterLesson, EARLY), no chapter-term line
// Per item: its chapter terms (6+ letter words of what the student reads, minus general English) and the first lesson
// whose blocks or questions use each; "needs" = the latest of those. With a bank index, also its afterLesson and EARLY when
// a term first appears after it. --late prints only those. A hint, not an answer: the lesson that first TEACHES the last
// idea the item needs is your call (a term can be named before it is taught); never copy this output into the index
// with a script. Olympiad items are listed "not checked (olympiad)": the module's tier stretches every lesson on purpose,
// so their afterLesson is the reader's call (the lesson that teaches the last idea it needs).
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from './sim-test/lib/args.mjs';
import { bundleFromArg, defaultBundle } from './sim-test/lib/bundle.mjs';
import { afterLessonReport } from '../validators/bank-terms.mjs';

const USAGE = 'node tools/bank-afterlesson.mjs --bundle <id|dir> [--ids a,b] [--late] [--quiet]';
const A = parseArgs(process.argv.slice(2), { tool: 'bank-afterlesson', file: import.meta.url, usage: USAGE, val: ['bundle', 'ids'], bool: ['late', 'quiet'] });
const B = A.val('bundle') ? bundleFromArg(A.val('bundle')) : defaultBundle();
if (!B) { console.error(`usage: ${USAGE}`); process.exit(2); }
const IDS = A.val('ids') ? String(A.val('ids')).split(',').map((x) => x.trim()).filter(Boolean) : null;
const readJ = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const qdir = path.join(B, 'questions', 'bank');
const Q = (fs.existsSync(qdir) ? fs.readdirSync(qdir).filter((n) => n.endsWith('.json')).sort() : [])
  .map((n) => ({ id: n.replace(/\.json$/, ''), j: readJ(path.join(qdir, n)) })).filter((x) => x.j && (!IDS || IDS.includes(x.id)));
const entries = {};
for (const f of fs.existsSync(path.join(B, 'banks')) ? fs.readdirSync(path.join(B, 'banks')).filter((n) => n.endsWith('.json')) : []) {
  for (const e of readJ(path.join(B, 'banks', f))?.questions || []) if (e?.ref) entries[path.basename(String(e.ref), '.json')] = e;
}
const rep = afterLessonReport(B, Q, entries);
if (!rep.length || !rep[0].corpora.length) { console.log('no lessons or no bank questions: nothing to map'); process.exit(0); }
let early = 0, skipped = 0;
for (const r of rep) {
  if (r.skipped) { skipped++; if (!A.has('late')) console.log(`${r.id}  not checked (${r.skipped})${r.after ? ` afterLesson ${path.basename(r.after, '.json')}` : ''}`); continue; }
  if (r.late.length) early++;
  if (A.has('late') && !r.late.length) continue;
  const byLesson = {};
  r.terms.forEach((x) => { (byLesson[r.corpora[x.at].name] ||= []).push(x.t); });
  const terms = Object.entries(byLesson).map(([l, ts]) => `${l}: ${ts.slice(0, 6).join(' ')}`).join(' | ') || '(no chapter terms found)';
  const after = r.after ? ` afterLesson ${path.basename(r.after, '.json')}${r.late.length ? ` EARLY (${r.late.map((x) => `${x.t} first in ${r.corpora[x.at].name}`).slice(0, 3).join(', ')})` : ''}` : '';
  console.log(A.has('quiet') ? `${r.id}  needs ${r.needName || '?'}${after}` : `${r.id}  needs ${r.needName || '?'}${after}\n  ${terms}`);
}
console.log(`${rep.length} item(s); ${early} with a term first used after their afterLesson${skipped ? `; ${skipped} olympiad not checked` : ''}`);
