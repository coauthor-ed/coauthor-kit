#!/usr/bin/env node
// bank-lint - quality checks on a question bank that validate.mjs does not make (read only; writes nothing).
//
//   node validators/bank-lint.mjs --bundle <id|dir>                 whole bank: FAIL and WARN rules, one line per rule
//   node validators/bank-lint.mjs --bundle <id|dir> --plan          plan-only rules (Stage B1: cs-id-*, bank-notes-missing)
//   node validators/bank-lint.mjs --bundle <id|dir> --ids a,b       only these question files, per-file rules only (Stage B2)
//   [--verbose]                                                     every id and word per rule, not the first few
// Exit 1 on any FAIL, else 0. The last line is the summary: BANK-LINT: <PASS|FAIL> fail=<flagged items> warn=<rules hit>
// (<rule> <flagged items>, ...); orchestrate.mjs reads it.
// A rule whose input is missing (no lessons, no source text, no plan) prints a note: line and is skipped.
//
// FAIL (fix the question file):
//   level3-eyebrow     a semantic-descriptive level3 segment without eyebrow (the guided build cannot render it)
//   level3-blank       a level3 segment with a rubricId whose text has no ___ blank
//   numeric-unit       a numeric-value with unit "" (leave unit out, or name the unit)
//   numeric-fraction   a numeric-value stem asks for a fraction ("decimal or fraction", "as a fraction") on a plain number
//                      field: set answerForm "fraction" (keypad with a fraction bar), or use mcq-single@2
//   equation-input     equation-input@1 anywhere (banned: use math-workspace@1 `expression` in lessons, mcq in banks)
//   numeric-tol0       numeric-value with a non-integer expectedValue and tolerance 0 or absent (answerForm "fraction": only
//                      when expectedValue is not a fraction a/b, b <= 1000, at full precision; skipped with `dp`, P-108)
//   practice-tag       a `practice` tag (plan line or bank entry) that is not daily, weekly or test
//   plugin-schema      the item breaks its engine plugin's static schema (validators/plugin-schemas.json) or carries a
//                      trap key the plugin ignores (isCorrect, answer, matches, statement-judgment options, sd stem)
//   level3-shape       a semantic-descriptive level3 that is not an array
//   wrongvalue-feedback  a numeric-value wrongValues entry with no feedback text (e.g. text under `note`): the engine
//                      reads only `feedback`, so the student never sees it (rename the key to feedback)
//   placeholder        "Explanation will be provided", "See explanation slide.", "Question N about", TODO, an "Option A" option
//   dollar             an unpaired $, or "= ..." with nothing before it in a text using $ (a $variable eaten by a shell)
//   dangling-ref       a markdownRef or explanationSlide blockRef that resolves to no file
//   sd-level3          a semantic-descriptive with no level3, or no level3 segment with a ___ blank
//   match-chips        a match-categorize with under 4 chips, or no more chips than categories
//   mcq-options        an mcq-single with under 3 options
//   index-file         a bank entry with no question file, or whose type/topicId/difficulty differs from its file
//   stray-file         a .py/.sh/.ipynb in the bundle, or a non-question file in questions/bank
//   planned-missing    a Question list or Comprehension sets id with no file
//   cs-id-mismatch     (plan) a Comprehension sets id that is not a Question list id of type comprehension-set@1 (one id
//                      per set: the Question list line's id, its file name)
//   cs-id-unparsed     (plan) a Comprehension sets entry line with no parseable id ("- cs word-problems - ...")
//   bank-notes-missing (plan) BANK-NOTES.md exists but BANK-PLAN.md has no ## Bank notes section
//   (plan) rules need no question files: --plan runs only them (the B1 stage check runs the same lib, P-087)
//   maths-caps         maths bank (10+ items): numeric over 45% or mcq over 40%
//   after-lesson       a bank entry without afterLesson, or one that names no lesson of the bundle
//   lesson-spread      a lesson with under 4 bank items, or one with over 40% of them
//   chapter-id         the bank's chapterId differs from the one the lessons all carry
//   ar-one-key         every assertion-reason item (4 or more) has the same key
//   sj-one-pattern     every statement-judgment item has the same truth pattern
//   sj-two-statements  over 70% of the statement-judgment items have only 2 statements
//   explanation-missing  (new banks only: build/bank-run.json or a "## Stage B5" log section; a legacy bank gets WARN) an item with no
//                      `explanation` (a comprehension sub-item may use its set's)
//   sd-accepted-generic  a semantic-descriptive rubric point whose every accepted entry is one generic token ("n", "1",
//                      "no", "both", a letter): grading matches it inside wrong answers
// WARN (fix, or say in one log line why it stays):
//   hints-missing      an item with no hints[] (not math-workspace: it shows its own hints)
//   mcq-feedback       an mcq-single wrong option with no feedback (name the slip)
//   numeric-wrongvalues  a numeric-value with no wrongValues (1-2 "name the slip" entries; science and SST too)
//   misconception-coverage  a science / SST bank, no mcq option tags a misconception id, docs/misconceptions-*.json has a topic of
//                      the bank (escape: a GENERATION-LOG.md line saying no misconception fits)
//   unknown-key        a top-level key the plugin neither declares nor reads
//   lesson-thin        a lesson with 4-5 bank items (target 7-8)
//   plan-quantity      every topic planned at exactly 6, fewer topics than lessons, or under 6 per lesson in all
//   after-lesson-early a key term (glossary.json, else chapter words) first appears in a lesson after the afterLesson
//                      (tools/bank-afterlesson.mjs lists them)
//   lesson-clone       an item whose stem is a lesson question with new numbers or a light reword: word-set Jaccard of the stem (numbers
//                      stripped) >= 0.60, or with numbers >= 0.70, or the same equation to solve with other numbers
//                      (validators/bank-clone.mjs). FAIL on a NEW bank at >= 0.80 unless GENERATION-LOG.md has `keep lesson-clone <id> <lesson-id>`
//   old-bank-overlap   an item repeats an item of another bank (--against <dir>[,<dir>], else BANK-NOTES.md "Avoid:"),
//                      same bars as lesson-overlap
//   lesson-overlap     an item or sub-item repeats a lesson question: same equation, numbers, key, chips, steps or
//                      wording (validators/bank-overlap.mjs); paraphrases are below its bar (B2 checks by reading)
//   option-id          an option id that describes its option or says correct (use a, b, c, d)
//   mcq-key-skew       mcq keys (8 or more) on one position over 45%
//   numeric-given      a numeric expectedValue (not 0-10) printed in its own stem
//   comp-key-in-passage  a comprehension sub-item's key (number or 3+ word option) printed in the passage
//   numeric-share      numeric items over 10% while source/ has no worked example
//   slide-stale        the item file is newer than its explanation slide
//   math-comma         a grouping comma inside $...$ ($10,000$)
//   off-source-unit    a unit (kWh, Hz, kW, Pa, ...) in no source/*.txt, blocks/**/*.md or lesson question
//   ar-key-skew        assertion-reason keys: one letter on more than 60% (4 or more questions)
//   mcq-key-longest    mcq-single: the key is the longest option in more than 50% (4 or more questions)
//   sj-first-true      statement-judgment: statement 1 is true in every question (4 or more)
//   textbook-ref       learner text names textbook numbering (Table 11.3, Activity 11.2, Fig. 4.1, NCERT, Pause and Ponder)
//   stem-echo          the question sentence ends "as a <word>" after already naming it ("the percentage ... as a percentage")
//   long-sentence      a sentence over 25 words in what the student reads before answering (stem, options, statements,
//                      passage); also the bank's mean sentence length against the lesson questions'
//   plan-matrix        BANK-PLAN.md coverage matrix type totals differ from its ## Question list
//   off-source-word    a lower-case word of 8+ letters (hyphen parts split) in an item or its explanation slide and in
//                      no source/*.txt, blocks/**/*.md or lesson question (exempt: words in the kit's docs/ and
//                      validators/bank-lint-common.txt, except its '!' subject terms)
//   chapter-ids        the lessons carry more than one chapterId, or the bank's chapterId is not the lessons'
//   daily-option-long  a daily item (tag daily; in a maths bank also untagged easy/medium) with an mcq option over 32
//                      rendered characters (a $...$ part counts its symbols; an option that is one $...$ is short)
//   daily-stem-long    a daily item (same rule) whose stem is over 25 words
//   hard-daily         a hard/olympiad question tagged daily (hard is weekly or test)
//   encoded-answer     a coordinate, expression or exact form folded into one number ("sum of its coordinates",
//                      "find p + q", "k^3 + 10", "find k" after a pi/surd form, "the denominator q")
//   unwrapped-math     ^, \frac, \sqrt or another LaTeX command outside $...$ in learner text
//   practice-plan      a bank entry's practice tag differs from its plan line's (B3 copies it)
//   sd-accepted-token  a semantic-descriptive accepted entry that is one generic token (a letter, a digit, 1-2 characters,
//                      a function word such as no / both / all), when the list has a real phrase too
//   olympiad-count     a maths or science (physics, chemistry, biology) bank with lessons whose olympiad items are not
//                      exactly 5 (the module's tier, owner 2026-11-19), or any olympiad item in another subject's bank;
//                      counted on the bank index, else the plan's Question list, else the question files
//   olympiad-tag       an olympiad item not tagged test (plan line or bank entry; the untagged default is weekly)
//   bank-subject       the bank index's subject or grade differs from manifest.json's
// Practice tag: bank entry `practice`, else the plan line's 5th field, else daily (easy/medium) or weekly (hard/olympiad).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from '../tools/sim-test/lib/args.mjs';
import { bundleFromArg, defaultBundle } from '../tools/sim-test/lib/bundle.mjs';
import { checkQuestion, snapshotDate as schemaDate } from './plugin-schema.mjs';
import { afterLessonReport } from './bank-terms.mjs';
import { overlaps, otherBankQuestions, overlapsAgainst } from './bank-overlap.mjs';
import { clones } from './bank-clone.mjs';
import { readBankNotes } from '../tools/staged-generation/lib/bankNotes.mjs';
import { csPlanIssues, bankNotesIssue } from '../tools/staged-generation/lib/bankPlan.mjs';
import { isNewBank } from '../tools/staged-generation/lib/newBank.mjs';

const USAGE = 'node validators/bank-lint.mjs --bundle <id|dir> [--ids a,b] [--against <bank dir>[,<dir>]] [--plan] [--verbose]';
const A = parseArgs(process.argv.slice(2), { tool: 'bank-lint', file: import.meta.url, usage: USAGE, val: ['bundle', 'ids', 'against'], bool: ['verbose', 'plan'] });
const B = A.val('bundle') ? bundleFromArg(A.val('bundle')) : defaultBundle();
if (!B) { console.error(`usage: ${USAGE}`); process.exit(2); }
const IDS = A.val('ids') ? String(A.val('ids')).split(',').map((x) => x.trim()).filter(Boolean) : null;
const VERBOSE = A.has('verbose');

// word forms tried on a stem (stem + form) before a word counts as off-source
const SUFFIX_FORMS = ['', 's', 'e', 'es', 'ed', 'ing', 'ion', 'al', 'y'];
// common words: everything the kit's own docs/ use (general English, not one chapter's terms), plus a short list
const KIT_DOCS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs');
// plain English the kit docs happen to miss: validators/bank-lint-common.txt
const COMMON = new Set();
try { fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'bank-lint-common.txt'), 'utf8').split('\n').filter((l) => !l.startsWith('#') && !l.startsWith('!')).join(' ').split(/\s+/).filter(Boolean).forEach((w) => COMMON.add(w)); } catch { /* none */ }

const words = (s) => (s.match(/[A-Za-z][A-Za-z'-]*/g) || []);
const readJ = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const walk = (d, pred) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name), pred) : pred(e.name) ? [path.join(d, e.name)] : [])) : []);
const en = (x) => (x && typeof x === 'object' ? x.en : x) ?? '';

for (const f of walk(KIT_DOCS, (n) => n.endsWith('.md'))) for (const w of words(fs.readFileSync(f, 'utf8').toLowerCase())) COMMON.add(w);
// subject terms a student must be taught, never common even when a kit doc uses them: '!' lines of bank-lint-common.txt
try { fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'bank-lint-common.txt'), 'utf8').split('\n').filter((l) => l.startsWith('!')).join(' ').replace(/!/g, ' ').split(/\s+/).filter(Boolean).forEach((w) => COMMON.delete(w)); } catch { /* none */ }

// ---- the bank's question files ----
const qdir = path.join(B, 'questions', 'bank');
const files = IDS ? IDS.map((id) => path.join(qdir, `${id}.json`)) : walk(qdir, (n) => n.endsWith('.json')).sort();
const Q = [];
const slideText = {}; // qid -> explanation slide strings (filled by the structure pass)
for (const f of files) {
  const j = readJ(f);
  if (!j) { console.log(`note: cannot read ${path.relative(process.cwd(), f)}`); continue; }
  Q.push({ id: j.id || path.basename(f, '.json'), j });
}
// leaf questions: a comprehension-set's sub-items count as their own (<id>#<item>)
const leaves = Q.flatMap(({ id, j }) => (/^comprehension-set/.test(j.type || '') && Array.isArray(j.items)
  ? j.items.filter((it) => it && it.question).map((it) => ({ id: `${id}#${it.id}`, qid: id, j: it.question }))
  : [{ id, qid: id, j }]));
const x = (v) => String(en(v) || '');
const T = (j, re) => re.test(String(j.type || ''));

// every learner-facing string of a question ({ en } values), skipping authoring metadata
function texts(o, out = []) {
  if (!o || typeof o !== 'object') return out;
  if (Array.isArray(o)) { o.forEach((x) => texts(x, out)); return out; }
  for (const [k, v] of Object.entries(o)) {
    if (k === 'authoring' || k === 'accepted' || k === 'id') continue;
    if (k === 'en' && typeof v === 'string') out.push(v);
    else if (v && typeof v === 'object') texts(v, out);
  }
  return out;
}
// the parts a student reads before answering (not feedback or explanations)
function askTexts(j) {
  return [j.stem, j.prompt, j.assertion, j.reason, j.passage, ...(j.options || []).map((o) => o.text), ...(j.statements || []).map((s) => s.text), ...(T(j, /^sequence-order/) ? (j.items || []).map((s) => s.text) : []), ...(j.chips || []).map((c) => c.text)].map(en).filter(Boolean);
}
const plain = (s) => String(s).replace(/\$\$[\s\S]*?\$\$|\$[^$]*\$/g, ' x ').replace(/\|[^\n]*\|/g, ' ').replace(/[*_`#>]/g, ' ');
const sentences = (s) => plain(s).split(/(?<=[.?!])\s+|\n+/).map((x) => x.trim()).filter((x) => /[a-z]/i.test(x));

const fails = {}, warns = {}, notes = [];
const add = (bag, rule, id, extra) => { (bag[rule] ||= []).push(extra ? `${id} (${extra})` : id); };
const addSummary = (bag, rule, line) => { (bag[rule] ||= []).summary = line; };

// ---- FAIL rules (per file) ----
for (const { id, j } of leaves) {
  if (T(j, /^semantic-descriptive/) && j.level3 !== undefined && !Array.isArray(j.level3)) add(fails, 'level3-shape', id, `level3 is ${typeof j.level3}, must be an array of segments`);
  if (T(j, /^semantic-descriptive/) && Array.isArray(j.level3)) {
    const noBrow = j.level3.filter((s) => !String(en(s?.eyebrow)).trim()).length;
    if (noBrow) add(fails, 'level3-eyebrow', id, `${noBrow}/${j.level3.length} segments`);
    const noBlank = j.level3.filter((s) => s?.rubricId && !/___/.test(en(s.text))).length;
    if (noBlank) add(fails, 'level3-blank', id, `${noBlank} rubric segment(s)`);
  }
  if (T(j, /^numeric-value/) && typeof j.unit === 'string' && !j.unit.trim()) add(fails, 'numeric-unit', id);
}

// ---- maths and practice-shape rules (Q-121) ----
// subject: the bank index, else manifest.json, else bundle.json, else BANK-PLAN.md's "Subject:" line
const bankIdx = walk(path.join(B, 'banks'), (n) => n.endsWith('.json')).map(readJ).filter((b) => b && Array.isArray(b.questions));
const planText = fs.existsSync(path.join(B, 'BANK-PLAN.md')) ? fs.readFileSync(path.join(B, 'BANK-PLAN.md'), 'utf8') : '';
const SUBJECT = String(bankIdx.find((b) => b.subject)?.subject || readJ(path.join(B, 'manifest.json'))?.subject || readJ(path.join(B, 'bundle.json'))?.subject || (/^\W*Subject\W*:?\W*\s*([A-Za-z]+)/mi.exec(planText) || [])[1] || '');
const MATHS = /^math/i.test(SUBJECT);
const NOTES = readBankNotes(B);
const PRACTICE = ['daily', 'weekly', 'test'];
const planLines = {};
{
  const li = planText.search(/^##\s*Question list\b/im);
  for (const m of (li >= 0 ? planText.slice(li) : '').matchAll(/^-\s*(\S+)\s*[\u2014\u2013-]\s*(\S+)\s*[\u2014\u2013-]\s*(\S+)\s*[\u2014\u2013-]\s*(easy|medium|hard|olympiad)(?:\s*[\u2014\u2013-]\s*(\S+))?\s*$/gm)) planLines[m[1]] = { type: m[2], topicId: m[3], difficulty: m[4], practice: m[5] || null };
}
const entries = {};
for (const b of bankIdx) for (const e of b.questions) if (e && e.ref) entries[path.basename(String(e.ref), '.json')] = e;
for (const [qid, p] of Object.entries(planLines)) if (p.practice && !PRACTICE.includes(p.practice) && (!IDS || IDS.includes(qid))) add(fails, 'practice-tag', qid, `plan line "${p.practice}"`);
for (const [qid, e] of Object.entries(entries)) if (e.practice !== undefined && !PRACTICE.includes(e.practice) && (!IDS || IDS.includes(qid))) add(fails, 'practice-tag', qid, `bank entry "${e.practice}"`);
// plan-only rules (P-087): run at B1 with no question files; --plan stops after them
if (!IDS) {
  if (planText) for (const i of csPlanIssues(planText)) add(fails, i.rule, i.id, i.text);
  const bn = planText ? bankNotesIssue(B, planText) : null;
  if (bn) addSummary(fails, bn.rule, bn.text);
}
if (A.has('plan')) {
  const ls = Object.entries(fails).map(([r, a]) => `FAIL ${r}: ${a.summary || `${a.length}: ${a.join(', ')}`}`);
  if (!planText) ls.push('note: no BANK-PLAN.md');
  const nf = Object.values(fails).reduce((s, a) => s + (a.length || 1), 0);
  console.log(`${ls.join('\n')}${ls.length ? '\n' : ''}BANK-LINT: ${nf ? 'FAIL' : 'PASS'} fail=${nf} warn=0 (plan only)`);
  process.exit(nf ? 1 : 0);
}
const tagOf = (qid) => entries[qid]?.practice || planLines[qid]?.practice || null;
const diffOf = (qid) => Q.find((x) => x.id === qid)?.j.difficulty || entries[qid]?.difficulty || planLines[qid]?.difficulty || '';
// daily shape rules: an explicit daily tag (any subject); in a maths bank also untagged easy/medium
const dailyShape = (qid) => { const t = tagOf(qid); return t ? t === 'daily' : MATHS && !/^(hard|olympiad)$/.test(diffOf(qid)); };
// rendered length: markdown marks dropped, a $...$ part counts its symbols, not its LaTeX
const mathLen = (tex) => tex.replace(/\\(?:left|right|,|;|!|quad|qquad|displaystyle)/g, '').replace(/\\[A-Za-z]+/g, 'x').replace(/[{}^_\s\\]/g, '').length;
const renderLen = (t) => { const s = String(t).trim(); if (/^\$[^$]+\$$/.test(s)) return 0; return s.replace(/\$\$([\s\S]*?)\$\$|\$([^$]*)\$/g, (m, a, b) => 'x'.repeat(mathLen(a ?? b ?? ''))).replace(/[*_`#>]/g, '').length; };
const outsideMath = (t) => String(t).replace(/\$\$[\s\S]*?\$\$|\$[^$]*\$/g, ' ').replace(/`[^`]*`/g, ' ');
const FRACTION_ASK = /\bdecimal,? or (?:as )?(?:a )?fraction\b|\bas an? (?:proper |improper |common |simple )?fraction\b|\bin (?:its )?(?:simplest )?fraction(?:al)? form\b/i;
const PI_SURD = /(?:\u03c0|\\pi|\\sqrt|\bpi\b|\bsqrt)/i;
const ENCODED = [
  [/\bsum of (?:its|the|their)(?: two)? (?:x[- ]and[- ]y[- ])?coordinates\b/i, 'sum of coordinates'],
  [/\b(?:find|calculate|compute|what is|value of)\b[^.?]{0,40}?\$?\s*(?<![(\w])([pa])\s*\+\s*([qb])\b\s*\$?(?![\w(^)])/i, 'p + q'],
  [/\bk\^\{?\d+\}?\s*[+-]\s*\d+\s*\$?\s*[.?]?\s*$/i, 'expression of the unknown'],
  [/\b(?:value of|what is|find) (?:the )?(?:numerator|denominator)\b/i, 'one part of p/q'],
];
for (const { id, qid, j } of leaves) {
  const stem = en(j.stem) || en(j.prompt);
  if (T(j, /^equation-input/)) add(fails, 'equation-input', id);
  if (T(j, /^numeric-value/)) {
    const FRAC = j.answerForm === 'fraction';
    if (!FRAC && FRACTION_ASK.test(stem)) add(fails, 'numeric-fraction', id, (stem.match(FRACTION_ASK) || [])[0]);
    const v = Number(j.expectedValue);
    // answerForm fraction: a typed a/b is compared within 1e-9, so a full-precision fraction needs no tolerance
    if (Number.isFinite(v) && !Number.isInteger(v) && !(Number(j.tolerance) > 0) && !(FRAC && isFraction(v)) && !Number.isInteger(j.dp)) add(fails, 'numeric-tol0', id, `expectedValue ${v}${FRAC ? ': not a/b at full precision; write all digits or set a small tolerance' : ''}`);
  }
  if (dailyShape(qid)) {
    if (T(j, /^mcq-/)) {
      const long = (j.options || []).map((o) => renderLen(en(o.text))).filter((n) => n > 32);
      if (long.length) add(warns, 'daily-option-long', id, `${long.length} option(s), longest ${Math.max(...long)} chars`);
    }
    const n = words(plain(stem)).length;
    if (n > 25) add(warns, 'daily-stem-long', id, `${n} words`);
  }
  if (T(j, /^(numeric|mcq)/)) {
    let hit = ENCODED.find(([re]) => re.test(stem))?.[1];
    if (!hit && /\b(?:find|calculate|compute|value of|what is)\b[^.?]{0,40}\$?\bk\b/i.test(stem) && new RegExp(`${PI_SURD.source}[^.?]{0,20}\\bk\\b|\\bk\\s*\\$?\\s*${PI_SURD.source}`, 'i').test(stem)) hit = 'k in a pi/surd form';
    if (hit) add(warns, 'encoded-answer', id, hit);
  }
  const raw = texts(j).map(outsideMath).find((t) => /\\(?:frac|dfrac|sqrt|times|cdot|pi|theta|alpha|beta|le|ge|neq|overline)\b|[A-Za-z0-9)\]}]\^[-\d{(A-Za-z]/.test(t));
  if (raw) add(warns, 'unwrapped-math', id, (raw.match(/\S*(?:\\(?:frac|dfrac|sqrt|times|cdot|pi|theta|alpha|beta|le|ge|neq|overline)\b|[A-Za-z0-9)\]}]\^[-\d{(A-Za-z])\S*/) || [''])[0].slice(0, 30));
}
for (const { id, j } of Q) {
  if (/^(hard|olympiad)$/.test(j.difficulty || diffOf(id)) && tagOf(id) === 'daily') add(warns, 'hard-daily', id);
}
// olympiad tier (owner 2026-11-19): maths and science banks with lessons carry exactly 5 olympiad items, each tagged test
const MATHS_SCI = /^(math|science|physics|chemistry|biology)/i.test(SUBJECT);
for (const qid of IDS || [...new Set([...Object.keys(planLines), ...Object.keys(entries), ...Q.map((x) => x.id)])]) {
  if (diffOf(qid) === 'olympiad' && tagOf(qid) !== 'test') add(warns, 'olympiad-tag', qid, `tag ${tagOf(qid) || '(none: weekly)'}, the olympiad tier is test only`);
}

// ---- plugin schema + structure FAILs (P-017) ----
// plugin-schema: validators/plugin-schemas.json (each engine plugin's static schema); sub-items checked inside checkQuestion
for (const { id, j } of Q) {
  const r = checkQuestion(j);
  for (const m of r.fails) add(fails, 'plugin-schema', id, m);
  for (const m of r.warns) add(warns, 'unknown-key', id, m.replace(/ \(.*neither declares nor reads it\)$/, ''));
}
if (!schemaDate) notes.push('plugin-schema skipped: no validators/plugin-schemas.json');
const PLACEHOLDER = /\bExplanation will be provided\b|\bQuestion \d+ about\b|\bTODO\b|\blorem\b|\bipsum dolor\b|\bto be (?:added|written|filled)\b|^\s*See (?:the )?explanation slide\.?\s*$|\bDetailed explanation for q-/i;
const dollarFault = (t) => {
  const s = String(t).replace(/\\\$/g, '').replace(/\$\$/g, '');
  if ((s.match(/\$/g) || []).length % 2) return 'unpaired $';
  const op = s.includes("$") && /(?:^|[,;:(]\s*)=\s*[\w\\]/.exec(s.replace(/\$[^$]*\$/g, " "));
  return op ? `"${op[0].trim()}" has nothing before it (a $variable was eaten?)` : null;
};
const relRef = (ref, fromFile) => {
  const r = String(ref);
  const c = [path.resolve(path.dirname(fromFile), r), path.join(B, r.replace(/^\.?\//, ''))];
  return c.find((f) => fs.existsSync(f)) || null;
};
const fileOf = Object.fromEntries(files.map((f) => [path.basename(f, '.json'), f]));
for (const { id, qid, j } of leaves) {
  const qf = fileOf[qid] || path.join(qdir, `${qid}.json`);
  const all = texts(j);
  const ph = all.find((t) => PLACEHOLDER.test(t)) || (j.options || []).map((o) => en(o?.text)).find((t) => /^\s*Option [A-Da-d]\s*\.?\s*$/.test(String(t)));
  if (ph) add(fails, 'placeholder', id, String((String(ph).match(PLACEHOLDER) || [ph])[0]).slice(0, 40));
  const dol = all.map(dollarFault).find(Boolean);
  if (dol) add(fails, 'dollar', id, dol);
  if (j.markdownRef && !relRef(j.markdownRef, qf)) add(fails, 'dangling-ref', id, `markdownRef ${j.markdownRef}`);
  const eb = j.explanationSlide?.blocks;
  if (Array.isArray(eb)) for (const b of eb) if (b?.blockRef && !relRef(b.blockRef, qf)) add(fails, 'dangling-ref', id, `explanationSlide ${b.blockRef}`);
  // explanation slide: learner text too (off-source-word reads it); WARN when the item was edited after its slide
  if (Array.isArray(eb)) for (const b of eb) {
    const sf = b?.blockRef && relRef(b.blockRef, qf);
    if (!sf) continue;
    const md = sf.replace(/\.json$/, '.md');
    const sj = readJ(sf);
    (slideText[id] ||= []).push(...(sj ? texts(sj) : []), ...(fs.existsSync(md) ? [fs.readFileSync(md, 'utf8')] : []));
    const age = Math.max(fs.statSync(sf).mtimeMs, fs.existsSync(md) ? fs.statSync(md).mtimeMs : 0);
    if (fs.existsSync(qf) && fs.statSync(qf).mtimeMs - age > 60000) add(warns, 'slide-stale', id, `${path.basename(sf)} is older than the item: re-check it says what the item now says`);
  }
  // a grouping comma inside math renders as a list ($10,000$ shows "10, 000"): write 10000 or 10\,000
  // per field: a $...$ pair never spans two fields (P-018: "1,000" between maths in two fields fired)
  const mc = all.map((t) => String(t).match(/\$[^$]*?(?<![\d.(,]|\\\{)\d{1,3}(?:,\d{2})*,\d{3}(?!\d)[^$]*?\$/)).find(Boolean); // 10,000 and 1,00,000; not \{1,200\}
  if (mc) add(warns, 'math-comma', id, `${mc[0].slice(0, 30)}: grouping comma inside $...$`);
  if (T(j, /^semantic-descriptive/)) {
    // accepted[]: grading matches each entry inside the answer; accepted[0] fills the level2Template / level3 blank
    for (const r of Array.isArray(j.rubric) ? j.rubric : []) {
      const acc = (Array.isArray(r?.accepted) ? r.accepted : []).map((a) => String(en(a)).trim()).filter(Boolean);
      if (!acc.length) continue;
      const rid = `${id}:${r.id || '?'}`;
      if (acc.every(genericToken)) { add(fails, 'sd-accepted-generic', rid, `accepted ${acc.map((a) => `"${a}"`).join(' ')}: every entry is one generic token`); continue; }
      const gen = acc.filter(genericToken);
      if (gen.length) add(warns, 'sd-accepted-token', rid, `${gen.map((a) => `"${a}"`).join(' ')}: a generic token matches inside wrong answers; use a distinctive phrase`);
    }
    if (!Array.isArray(j.level3) || !j.level3.length) { if (j.level3 === undefined || Array.isArray(j.level3)) add(fails, 'sd-level3', id, 'no level3 (the guided build has nothing to show)'); }
    else if (!j.level3.some((sg) => /___/.test(String(en(sg?.text))))) add(fails, 'sd-level3', id, 'no level3 segment has a ___ blank');
  }
  if (T(j, /^match-categorize/) && Array.isArray(j.chips)) {
    const nc = Array.isArray(j.categories) ? j.categories.length : 0;
    if (j.chips.length < 4 || j.chips.length <= nc) add(fails, 'match-chips', id, `${j.chips.length} chips, ${nc} categories (need >= 4 and more chips than categories)`);
  }
  if (T(j, /^mcq-single/) && Array.isArray(j.options) && j.options.length < 3) add(fails, 'mcq-options', id, `${j.options.length} options (need >= 3)`);
}
if (!IDS) {
  // index entry must agree with its question file (practice reads the entry's type)
  for (const [qid, e] of Object.entries(entries)) {
    const qj = Q.find((x) => x.id === qid || path.basename(fileOf[x.id] || '', '.json') === qid)?.j;
    if (!qj) { add(fails, 'index-file', qid, `ref ${e.ref} has no question file`); continue; }
    const d = ['type', 'topicId', 'difficulty'].filter((k) => e[k] !== undefined && qj[k] !== undefined && e[k] !== qj[k]);
    if (d.length) add(fails, 'index-file', qid, d.map((k) => `${k} entry ${e[k]} file ${qj[k]}`).join('; '));
  }
  // stray files: scripts anywhere in the bundle; non-json in questions/bank unless a question's markdownRef names it
  const scripts = walk(B, (n) => /\.(py|sh|ipynb)$/.test(n)).filter((f) => !f.includes(`${path.sep}node_modules${path.sep}`));
  if (scripts.length) add(fails, 'stray-file', `${scripts.length} script(s)`, scripts.slice(0, 6).map((f) => path.relative(B, f)).join(' '));
  const mdRefs = new Set(leaves.map(({ j }) => j.markdownRef).filter(Boolean).map((r) => path.basename(String(r))));
  const odd = fs.existsSync(qdir) ? fs.readdirSync(qdir).filter((n) => !n.endsWith('.json') && !(n.endsWith('.md') && mdRefs.has(n)) && fs.statSync(path.join(qdir, n)).isFile()) : [];
  if (odd.length) add(fails, 'stray-file', 'questions/bank', `${odd.length} non-question file(s): ${odd.slice(0, 6).join(' ')}`);
  // planned ids (Question list and Comprehension sets) with no file
  const csi = planText.search(/^##\s*Comprehension sets\b/im);
  const csIds = csi >= 0 ? [...planText.slice(csi).split(/\n##\s/)[0].matchAll(/^-\s*([A-Za-z][\w.-]*)\s*[\u2014\u2013-]/gm)].map((m) => m[1]) : [];
  const planned = [...new Set([...Object.keys(planLines), ...csIds])];
  const missingIds = planned.filter((pid) => !fs.existsSync(path.join(qdir, `${pid}.json`)));
  if (Q.length && missingIds.length) add(fails, 'planned-missing', `${missingIds.length} planned id(s)`, missingIds.slice(0, 10).join(' '));
  // maths caps (generation doc 10.1): numeric <= 45%, mcq <= 40% of the bank's standalone items
  if (MATHS && Q.length >= 10) {
    const share = (re) => Q.filter(({ j }) => T(j, re)).length / Q.length;
    const nu = share(/^numeric-value/), mc = share(/^mcq-/);
    if (nu > 0.45) add(fails, 'maths-caps', `numeric ${Math.round(nu * 100)}%`, 'cap 45%');
    if (mc > 0.40) add(fails, 'maths-caps', `mcq ${Math.round(mc * 100)}%`, 'cap 40%');
  }
  // every lesson gets items: afterLesson spread (bundle with lessons and a bank index)
  const LESSONS = (() => { const mf = readJ(path.join(B, 'manifest.json')); const l = Array.isArray(mf?.lessons) ? mf.lessons.map(String) : walk(path.join(B, 'lessons'), (n) => n.endsWith('.json')).sort().map((f) => `lessons/${path.basename(f)}`); return l; })();
  if (LESSONS.length && Object.keys(entries).length) {
    const per = Object.fromEntries(LESSONS.map((l) => [l, 0]));
    const none = [];
    for (const [qid, e] of Object.entries(entries)) { if (!e.afterLesson) none.push(qid); else if (per[e.afterLesson] === undefined) add(fails, 'after-lesson', qid, `afterLesson ${e.afterLesson} is not a lesson of this bundle`); else per[e.afterLesson]++; }
    if (none.length) add(fails, 'after-lesson', `${none.length} entr(ies) without afterLesson`, none.slice(0, 6).join(' '));
    const n = Object.keys(entries).length;
    const nm = (l) => path.basename(l, '.json');
    const thin = Object.entries(per).filter(([, c]) => c < 4), heavy = Object.entries(per).filter(([, c]) => c / n > 0.4), low = Object.entries(per).filter(([, c]) => c >= 4 && c < 6);
    if (thin.length) add(fails, 'lesson-spread', `${thin.length} lesson(s) under 4 items`, thin.map(([l, c]) => `${nm(l)} ${c}`).join(' '));
    if (heavy.length) add(fails, 'lesson-spread', `${heavy.length} lesson(s) over 40% of the bank`, heavy.map(([l, c]) => `${nm(l)} ${c}/${n}`).join(' '));
    if (low.length) add(warns, 'lesson-thin', `${low.length} lesson(s) under 6 items`, low.map(([l, c]) => `${nm(l)} ${c}`).join(' '));
    // afterLesson vs lesson content: a key term (glossary.json, else chapter words) first used in a later lesson
    for (const r of afterLessonReport(B, Q, entries)) if (r.late.length) add(warns, 'after-lesson-early', r.id, `${path.basename(r.after, '.json')}, but ${r.late.slice(0, 2).map((x) => `"${x.t}" first in ${r.corpora[x.at].name}`).join(', ')}`);
  } else if (LESSONS.length) notes.push('lesson-spread skipped: no bank index yet');
  // olympiad-count: on the bank index, else the plan's Question list (B1), else the question files
  {
    const pool = Object.keys(entries).length ? Object.keys(entries) : Object.keys(planLines).length ? Object.keys(planLines) : Q.map((x) => x.id);
    const ol = pool.filter((qid) => (entries[qid]?.difficulty || diffOf(qid)) === 'olympiad');
    const where = Object.keys(entries).length ? 'bank index' : Object.keys(planLines).length ? 'Question list' : 'question files';
    if (NOTES && NOTES.olympiad !== null) { if (ol.length !== NOTES.olympiad) addSummary(warns, 'olympiad-count', `${ol.length} olympiad item(s) in the ${where}: BANK-NOTES.md asks for ${NOTES.olympiad}`); }
    else if (!SUBJECT) notes.push('olympiad-count skipped: no subject in the bank index, manifest.json or BANK-PLAN.md');
    else if (MATHS_SCI && LESSONS.length && ol.length !== 5) addSummary(warns, 'olympiad-count', `${ol.length} olympiad item(s) in the ${where}: a ${SUBJECT} bank with lessons carries exactly 5 (the module's olympiad tier, tagged test)`);
    else if (!MATHS_SCI && ol.length) addSummary(warns, 'olympiad-count', `${ol.length} olympiad item(s) in a ${SUBJECT} bank: the olympiad tier is maths and science only (${ol.slice(0, 5).join(' ')})`);
  }
  // bank-subject: the index's subject / grade against manifest.json (P-018: an index said economics, grade 11)
  {
    const mf = readJ(path.join(B, 'manifest.json'));
    for (const f of walk(path.join(B, 'banks'), (n) => n.endsWith('.json'))) {
      const bj = readJ(f);
      if (!bj || !mf) continue;
      const d = [['subject', (v) => String(v).toLowerCase()], ['grade', (v) => String(v)]].filter(([k, norm]) => bj[k] !== undefined && mf[k] !== undefined && norm(bj[k]) !== norm(mf[k]));
      if (d.length) add(warns, 'bank-subject', path.basename(f), d.map(([k]) => `${k} index ${bj[k]}, manifest ${mf[k]}`).join('; '));
    }
  }
  // plan quantity (B1): with lessons, 7-8 per lesson (min 6); the 6-per-topic floor is a floor, not a target
  const pl = Object.values(planLines);
  if (pl.length) {
    const byTopic = {};
    pl.forEach((p) => { byTopic[p.topicId] = (byTopic[p.topicId] || 0) + 1; });
    const tc = Object.values(byTopic);
    if (tc.length >= 3 && tc.every((c) => c === 6)) add(warns, 'plan-quantity', 'every topic', `all ${tc.length} topics planned at exactly the floor of 6: the floor is not a target`);
    if (LESSONS.length) {
      if (tc.length < LESSONS.length) add(warns, 'plan-quantity', 'topics', `${tc.length} topic(s) for ${LESSONS.length} lessons: plan topics in lesson order, every lesson covered`);
      if (pl.length < 6 * LESSONS.length) add(warns, 'plan-quantity', 'total', `${pl.length} planned for ${LESSONS.length} lessons (target 7-8 per lesson, min 6 = ${6 * LESSONS.length})`);
    }
  }
}

// lesson-overlap: a bank item (or sub-item) that repeats a lesson question (same equation, numbers, key, chips, steps, wording)
for (const o of overlaps(B, leaves))
  add(warns, 'lesson-overlap', o.id, `${o.why} as ${o.folder}/${o.with}`);
// lesson-clone (P-117): the stem of a bank item against every lesson question (validators/bank-clone.mjs). WARN everywhere; FAIL on a
// new bank (build/bank-run.json or a Stage B5 log section) at wording >= 0.80 unless the log says `keep lesson-clone <id> <lesson-id>`.
{
  const logTxt = fs.existsSync(path.join(B, 'GENERATION-LOG.md')) ? fs.readFileSync(path.join(B, 'GENERATION-LOG.md'), 'utf8') : '';
  const keepLines = logTxt.split('\n').filter((l) => /keep lesson-clone/i.test(l));
  const kept = (id) => { const b = id.split('#')[0]; return keepLines.some((l) => l.split(/[^\w#-]+/).includes(b)); };
  const newBank = isNewBank(B);
  for (const c of clones(B, leaves)) {
    const why = `${Math.round(c.wording * 100)}% wording, ${Math.round(c.withDigits * 100)}% with numbers${c.sameShape ? ', same equation with new numbers' : ''}${c.note ? `, ${c.note}` : ''}`;
    add(c.level === 'fail' && newBank && !kept(c.id) ? fails : warns, 'lesson-clone', c.id, `${c.folder}/${c.with}: ${why}`);
  }
}
// old-bank-overlap: banks not to repeat (an earlier bank of the same chapter, a salvage source)
{
  const dirs = A.val('against') ? String(A.val('against')).split(',').map((x) => path.resolve(x.trim())).filter(Boolean) : (NOTES?.avoid || []);
  const own = path.resolve(qdir);
  for (const d of dirs) {
    if (!fs.existsSync(d)) { notes.push(`old-bank-overlap: ${d} not found`); continue; }
    const others = otherBankQuestions(d).filter((o) => !path.resolve(o.file).startsWith(own + path.sep));
    for (const o of overlapsAgainst(leaves, others)) add(warns, 'old-bank-overlap', o.id, `${o.why} as ${o.folder}/${o.with}`);
  }
}

// ---- WARN rules, per file ----
const REF = /\b(?:Tables?|Fig(?:ure)?s?\.?|Activit(?:y|ies)|Exercises?|Examples?|Sections?|Box)\s*\d+\.\d+[a-z]?\b|\bPause and Ponder\b|\bNCERT\b|\btextbook\b|\bin-text question/i;
for (const { id, j } of Q.filter((x) => /^comprehension-set/.test(x.j.type || ''))) {
  const refHit = [x(j.passageTitle), x(j.passage), x(j.stem)].map((s) => (s.match(REF) || [])[0]).find(Boolean);
  if (refHit) add(warns, 'textbook-ref', `${id} passage`, refHit);
}
for (const { id, qid, j } of leaves) {
  const refHit = texts(j).map((s) => (s.match(REF) || [])[0]).find(Boolean);
  if (refHit) add(warns, 'textbook-ref', id, refHit);
  // stem-echo: the question ends "as a <word>" after already naming that word ("the percentage ... as a percentage")
  const ask = sentences(en(j.stem)).slice(-1)[0] || '';
  const m = /\bas an?\s+([A-Za-z]{6,})\W*$/i.exec(ask);
  if (m && new RegExp(`\\b${m[1]}\\b`, 'gi').test(ask.slice(0, m.index))) add(warns, 'stem-echo', id, m[1].toLowerCase());
  void qid;
}
// long sentences: per question, in what the student reads before answering
let bankSent = 0, bankWords = 0, longN = 0;
for (const { id, j } of leaves) {
  let worst = 0;
  for (const s of askTexts(j).flatMap(sentences)) { const n = words(s).length; bankSent++; bankWords += n; if (n > 25) { longN++; worst = Math.max(worst, n); } }
  if (worst) add(warns, 'long-sentence', id, `${worst} words`);
}

// helper fields (P-114): hints, mcq wrong-option feedback, numeric wrongValues, explanation. A bank is NEW when
// build/bank-run.json exists or GENERATION-LOG.md has a "## Stage B5" section (lib/newBank.mjs); only explanation-missing
// differs: FAIL on a new bank, WARN on a legacy one (work-energy, sound, cells, the 19 pre-B5 banks).
const NEW_BANK = isNewBank(B);
const hasText = (v) => String(en(v) || '').trim().length > 0;
for (const { id, qid, j } of leaves) {
  const parent = Q.find((x) => x.id === qid)?.j;
  if (!hasText(j.explanation) && !(parent && parent !== j && hasText(parent.explanation))) add(NEW_BANK ? fails : warns, 'explanation-missing', id, NEW_BANK ? 'every item needs an explanation' : 'legacy bank');
  // math-workspace shows its own live hints (docs/math-workspace.md): no hints[] needed
  // a comprehension-set carries its hints on the set; a sub-item may use them
  const hintsOf = (o) => (o && Array.isArray(o.hints) && o.hints.some(hasText));
  if (!T(j, /^math-workspace/) && !hintsOf(j) && !(parent && parent !== j && hintsOf(parent))) add(warns, 'hints-missing', id);
  if (T(j, /^numeric-value/) && !(Array.isArray(j.wrongValues) && j.wrongValues.length)) add(warns, 'numeric-wrongvalues', id);
  if (T(j, /^numeric-value/) && Array.isArray(j.wrongValues)) {
    const dead = j.wrongValues.filter((w) => !(w && hasText(w.feedback)));
    if (dead.length) add(fails, 'wrongvalue-feedback', id, `wrongValues ${dead.map((w) => (w && w.value)).join(', ')}: no feedback text${dead.some((w) => w && w.note !== undefined) ? ' (text is under note: rename it to feedback)' : ''}`);
  }
  if (T(j, /^mcq-single/) && Array.isArray(j.options)) {
    const bare = j.options.filter((o) => o && o.id !== j.correctOptionId && !hasText(o.feedback)).map((o) => o.id);
    if (bare.length) add(warns, 'mcq-feedback', id, `option ${bare.join(', ')}`);
  }
}

// key-pattern + numeric give-aways, per file (P-017)
const numsIn = (t) => (String(t).replace(/(\d),(?=\d{3}\b)/g, '$1').match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
const trivial = (v) => Number.isInteger(v) && Math.abs(v) <= 10;
const normT = (t) => plain(t).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
for (const { id, j } of leaves) {
  for (const o of Array.isArray(j.options) ? j.options : []) {
    const oid = String(o?.id ?? '');
    if (/correct|right|wrong|true|false|key/i.test(oid) || /[a-z]{4,}/i.test(oid.replace(/^opt(ion)?[-_]?/i, ''))) { add(warns, 'option-id', id, `"${oid}" describes its option: use a, b, c, d`); break; }
  }
}
for (const { id, j } of Q) {
  const own = (sub) => [en(sub.stem), en(sub.prompt)].join(' \n ');
  if (T(j, /^numeric/) && typeof j.expectedValue === 'number' && !trivial(j.expectedValue) && numsIn(own(j)).includes(j.expectedValue)) add(warns, 'numeric-given', id, `expectedValue ${j.expectedValue} is printed in the stem`);
  if (T(j, /^comprehension-set/) && Array.isArray(j.items)) {
    const pass = en(j.passage), passN = numsIn(pass), passT = ` ${normT(pass)} `;
    for (const it of j.items) {
      const q = it?.question; if (!q) continue;
      const sid = `${id}#${it.id}`;
      if (T(q, /^numeric/) && typeof q.expectedValue === 'number' && !trivial(q.expectedValue)) {
        if (numsIn(own(q)).includes(q.expectedValue)) add(warns, 'numeric-given', sid, `expectedValue ${q.expectedValue} is printed in the stem`);
        else if (passN.includes(q.expectedValue)) add(warns, 'comp-key-in-passage', sid, `expectedValue ${q.expectedValue} is printed in the passage`);
      }
      if (T(q, /^mcq-single/)) {
        const k = normT(en((q.options || []).find((o) => o?.id === q.correctOptionId)?.text));
        if (k.split(' ').length >= 3 && passT.includes(` ${k} `)) add(warns, 'comp-key-in-passage', sid, 'the key option is copied from the passage');
      }
    }
  }
}

// ---- WARN rules, whole bank (skipped with --ids) ----
if (!IDS) {
  const ar = leaves.filter((x) => T(x.j, /^assertion-reason/));
  if (ar.length >= 4) {
    const c = {}; ar.forEach((x) => { c[x.j.correctOptionId] = (c[x.j.correctOptionId] || 0) + 1; });
    const [top, n] = Object.entries(c).sort((a, b) => b[1] - a[1])[0];
    if (n / ar.length > 0.6) addSummary(warns, 'ar-key-skew', `${n}/${ar.length} keyed "${top}" (spread a-d across the bank as the content allows)`);
  }
  const mcq = leaves.filter((x) => T(x.j, /^mcq-single/) && (x.j.options || []).length >= 3);
  if (mcq.length >= 4) {
    const longest = mcq.filter(({ j }) => {
      const key = j.correctOptionId || (j.options.find((o) => o.isCorrect) || {}).id;
      const len = (o) => plain(en(o.text)).length;
      const k = j.options.find((o) => o.id === key);
      return k && j.options.every((o) => o === k || len(o) < len(k));
    });
    if (longest.length / mcq.length > 0.5) { addSummary(warns, 'mcq-key-longest', `${longest.length}/${mcq.length} mcq keys are the longest option (make distractors as full as the key)`); longest.forEach((x) => add(warns, 'mcq-key-longest', x.id)); }
  }
  const sj = leaves.filter((x) => T(x.j, /^statement-judgment/) && (x.j.statements || []).length);
  if (sj.length >= 4 && sj.every((x) => x.j.statements[0].isTrue)) addSummary(warns, 'sj-first-true', `statement 1 is true in all ${sj.length} statement-judgment questions`);
  // key patterns a student can learn instead of the chapter (P-017)
  if (ar.length >= 4 && new Set(ar.map((x) => x.j.correctOptionId)).size === 1) add(fails, 'ar-one-key', `all ${ar.length}`, `every assertion-reason item is keyed "${ar[0].j.correctOptionId}"`);
  if (sj.length >= 2) {
    const pat = sj.map((x) => x.j.statements.map((st) => (st?.isTrue ? 'T' : 'F')).join(''));
    if (new Set(pat).size === 1) add(fails, 'sj-one-pattern', `all ${sj.length}`, `every statement-judgment item has the truth pattern ${pat[0]}`);
    const two = sj.filter((x) => x.j.statements.length <= 2).length;
    if (two / sj.length > 0.7) add(fails, 'sj-two-statements', `${two}/${sj.length}`, 'over 70% of statement-judgment items have only 2 statements (use 3-5)');
  }
  const mcqK = leaves.filter((x) => T(x.j, /^mcq-single/) && (x.j.options || []).length >= 3);
  if (mcqK.length >= 8) {
    const pos = {}; mcqK.forEach(({ j }) => { const i = j.options.findIndex((o) => o?.id === j.correctOptionId); if (i >= 0) pos[i] = (pos[i] || 0) + 1; });
    const [top, n] = Object.entries(pos).sort((a, b) => b[1] - a[1])[0] || ['0', 0];
    if (n / mcqK.length > 0.45) addSummary(warns, 'mcq-key-skew', `${n}/${mcqK.length} mcq keys are option ${Number(top) + 1} (spread the key across positions)`);
  }
  // misconception-coverage (P-114): a science / SST bank whose mcq options tag no misconception id although
  // docs/misconceptions-<science|sst>.json has a topic of this bank. A GENERATION-LOG.md line saying none fits is the escape.
  {
    const fam = /^(science|physics|chemistry|biology)/i.test(SUBJECT) ? 'science' : /^(sst|social|history|geography|civics|economics|political)/i.test(SUBJECT) ? 'sst' : '';
    const mcqN = leaves.filter((x) => T(x.j, /^mcq-single/)).length;
    const tagged = leaves.filter((x) => T(x.j, /^mcq-single/) && (x.j.options || []).some((o) => o?.misconception)).length;
    const mj = fam ? readJ(path.join(KIT_DOCS, `misconceptions-${fam}.json`)) : null;
    if (fam && mj && mcqN && !tagged) {
      const hay = [SUBJECT, ...Object.values(planLines).map((p) => p.topicId), ...Object.values(entries).map((e) => e.topicId), ...bankIdx.map((b) => `${b.id || ''} ${b.chapterId || ''}`)].join(' ').toLowerCase();
      const topics = [...new Set((mj.ids || []).map((m) => String(m.topic)))].filter((t) => hay.includes(t.toLowerCase()));
      const logTxt = fs.existsSync(path.join(B, 'GENERATION-LOG.md')) ? fs.readFileSync(path.join(B, 'GENERATION-LOG.md'), 'utf8') : '';
      const none = logTxt.split('\n').some((l) => /misconception/i.test(l) && /\b(?:no|none)\b/i.test(l) && /\bfits?\b/i.test(l));
      if (topics.length && !none) addSummary(warns, 'misconception-coverage', `${mcqN} mcq item(s), none tags a misconception, and docs/misconceptions-${fam}.json has ${topics.join(', ')}: tag the tempting distractor (about 1 mcq in 4), or log "no misconception fits" in GENERATION-LOG.md`);
      else if (topics.length) notes.push('misconception-coverage: no mcq option is tagged; GENERATION-LOG.md says none fits');
    }
  }
  // numeric share: more than 10% numeric items when the source has no worked example to model them on
  const numN = leaves.filter((x) => T(x.j, /^numeric/)).length;
  if (leaves.length >= 10 && numN / leaves.length > 0.1) {
    const src = walk(path.join(B, 'source'), (n) => n.endsWith('.txt')).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
    if (src && !/\b(worked\s+)?example\s*[\d.]+|\bsolution\s*[:.]|\bsolved\s+example/i.test(src)) addSummary(warns, 'numeric-share', `${numN}/${leaves.length} numeric items, but source/ has no worked example (keep numeric <= 10% or model each on a lesson slide)`);
  }

  // lessons' own sentence length, for comparison
  const lessonQ = walk(path.join(B, 'questions'), (n) => n.endsWith('.json')).filter((f) => !f.includes(`${path.sep}bank${path.sep}`)).map(readJ).filter(Boolean);
  let lS = 0, lW = 0;
  for (const j of lessonQ) for (const s of askTexts(j).flatMap(sentences)) { lS++; lW += words(s).length; }
  const mean = bankSent ? bankWords / bankSent : 0, lMean = lS ? lW / lS : 0;
  if (warns['long-sentence'] || (lMean && mean > lMean * 1.4)) addSummary(warns, 'long-sentence', `${longN ? `${longN} sentence(s) over 25 words in ${(warns['long-sentence'] || []).length} question(s); ` : ''}mean ${mean.toFixed(1)} words per sentence${lMean ? ` vs ${lMean.toFixed(1)} in the lesson questions` : ''}`);

  // plan matrix vs question list
  const planF = path.join(B, 'BANK-PLAN.md');
  if (!fs.existsSync(planF)) notes.push('plan-matrix skipped: no BANK-PLAN.md');
  else {
    const plan = fs.readFileSync(planF, 'utf8');
    const li = plan.search(/^##\s*Question list\b/im);
    const listed = {};
    for (const m of (li >= 0 ? plan.slice(li) : '').matchAll(/^-\s*\S+\s*-\s*(\S+@\d+)\s*-\s*\S+\s*-\s*(?:easy|medium|hard|olympiad)(?:\s*-\s*\S+)?\s*$/gm)) listed[m[1]] = (listed[m[1]] || 0) + 1;
    const matrix = matrixTotals(li >= 0 ? plan.slice(0, li) : plan);
    if (!matrix) notes.push('plan-matrix skipped: no table with question types as columns or rows in BANK-PLAN.md');
    else {
      const diff = Object.keys({ ...matrix, ...listed }).filter((t) => !/^comprehension-set/.test(t) && (matrix[t] || 0) !== (listed[t] || 0));
      if (diff.length) addSummary(warns, 'plan-matrix', `matrix vs question list: ${diff.map((t) => `${t} ${matrix[t] || 0}/${listed[t] || 0}`).join(', ')}`);
    }
  }

  // off-source words
  const corpusFiles = [...walk(path.join(B, 'source'), (n) => n.endsWith('.txt')), ...walk(path.join(B, 'parts'), (n) => n.endsWith('.txt')), ...walk(path.join(B, 'blocks'), (n) => n.endsWith('.md'))];
  if (!corpusFiles.length) notes.push('off-source-word skipped: no source/*.txt and no blocks/**/*.md');
  else {
    const corpus = new Set();
    const addWords = (s) => { for (const w of words(String(s).toLowerCase())) corpus.add(w.replace(/^'+|'+$/g, '')); };
    const addWordsH = (s) => { addWords(s); addWords(String(s).replace(/-/g, ' ')); };
    corpusFiles.forEach((f) => addWordsH(fs.readFileSync(f, 'utf8')));
    lessonQ.forEach((j) => texts(j).forEach(addWordsH));
    const known = (w) => corpus.has(w) || COMMON.has(w) || stems(w).some((s) => corpus.has(s) || COMMON.has(s) || SUFFIX_FORMS.some((x) => corpus.has(s + x) || COMMON.has(s + x)));
    const where = {};
    // a word written only with a capital (Bengaluru, Rhizobium) is a name: names are not register
    const lower = new Set(leaves.flatMap(({ id, j }) => [...texts(j), ...(slideText[id.split('#')[0]] || [])].flatMap((s) => words(plain(s).replace(/-/g, ' ')))).filter((w) => /^[a-z]/.test(w)).map((w) => w.toLowerCase()));
    const learner = (id, j) => [...texts(j), ...(slideText[id.split('#')[0]] || [])];
    for (const { id, j } of leaves) for (const w of new Set(learner(id, j).flatMap((s) => words(plain(s).toLowerCase().replace(/-/g, ' '))))) if (w.length >= 8 && lower.has(w) && !known(w.replace(/'s?$/, ''))) (where[w] ||= []).push(id);
    const list = Object.entries(where).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
    // units the chapter never uses (kWh, Hz): a unit after a number, or a numeric item's unit field
    const raw = corpusFiles.map((f) => fs.readFileSync(f, 'utf8')).concat(lessonQ.flatMap((j) => texts(j))).join('\n').replace(/\s+/g, ' ');
    const U = 'k?W\\s?h|[kMG]?Hz|[kMm]?W|[kM]?J|[kmc]?m\\/s(?:\\^?2|\\u00b2)?|[kM]?Pa|kg|kL|mL|dB|kcal|cal|eV|N\\s?m|km\\/h';
    const UNIT = new RegExp(`(?<=\\d\\s?)(${U})(?![A-Za-z])`, 'g'), UNIT1 = new RegExp(`^(?:${U})$`);
    const uWhere = {};
    const hasUnit = (u) => new RegExp(`(?<![A-Za-z])${u.replace(/\s/g, '\\s?').replace(/[/^]/g, '\\$&')}(?![A-Za-z])`).test(raw);
    for (const { id, j } of leaves) {
      const us = new Set([...learner(id, j).flatMap((t) => String(t).match(UNIT) || []),
        ...learner(id, j).flatMap((t) => [...String(t).matchAll(/\\(?:mathrm|text)\{([^{}]*)\}/g)].map((m) => m[1].replace(/\\cdot|\\[ ,;]|\s/g, ''))).filter((u) => UNIT1.test(u)), ...(T(j, /^numeric/) && UNIT1.test(String(en(j.unit)).trim()) ? [String(en(j.unit)).trim()] : [])].map((u) => u.replace(/\s/g, '')));
      for (const u of us) if (!hasUnit(u)) (uWhere[u] ||= []).push(id);
    }
    for (const [u, ids] of Object.entries(uWhere)) add(warns, 'off-source-unit', u, `${ids.length}x (${ids.slice(0, 3).join(', ')}): not in source/, blocks or lesson questions`);
    if (list.length) { addSummary(warns, 'off-source-word', `${list.length} word(s) not in the chapter, its lessons or the common list: ${list.slice(0, VERBOSE ? 999 : 25).map(([w, ids]) => `${w} (${ids.length}x, ${ids[0].replace(/^q-bank-/, '')})`).join(', ')}${list.length > 25 && !VERBOSE ? ', ...' : ''}`); }
  }

  // practice tag copied from the plan line onto the bank entry (B3)
  for (const [qid, e] of Object.entries(entries)) {
    const p = planLines[qid]?.practice || null;
    if (p && (e.practice || null) !== p) add(warns, 'practice-plan', qid, `plan ${p}, entry ${e.practice || '(none)'}`);
  }

  // chapterId
  const lessons = walk(path.join(B, 'lessons'), (n) => n.endsWith('.json')).map((f) => [path.basename(f), readJ(f)]).filter(([, j]) => j);
  if (!lessons.length) notes.push('chapter-ids skipped: no lessons');
  else {
    const by = {};
    lessons.forEach(([f, j]) => { (by[j.chapterId || '(none)'] ||= []).push(f.replace(/\.json$/, '')); });
    const keys = Object.keys(by);
    if (keys.length > 1) addSummary(warns, 'chapter-ids', `lessons disagree: ${keys.map((k) => `${k} (${by[k].join(' ')})`).join('; ')}: report it, do not pick one`);
    for (const f of walk(path.join(B, 'banks'), (n) => n.endsWith('.json'))) {
      const bj = readJ(f);
      const ids = [bj?.chapterId, ...(bj?.chapterIds || [])].filter(Boolean);
      const bad = ids.filter((c) => !by[c]);
      if (bad.length && keys.length === 1) add(fails, 'chapter-id', path.basename(f), `bank chapterId ${bad.join(',')}, lessons all carry ${keys[0]}`);
      else if (bad.length) add(warns, 'chapter-ids', path.basename(f), `bank chapterId ${bad.join(',')} not on any lesson`);
      else if (keys.length > 1 && ids.length) add(warns, 'chapter-ids', path.basename(f), `bank took ${ids.join(',')}`);
    }
  }
}

// ---- output ----
const show = (arr) => (VERBOSE || arr.length <= 8 ? arr.join(', ') : `${arr.slice(0, 8).join(', ')}, ... (+${arr.length - 8})`);
const lines = (bag, kind) => Object.entries(bag).map(([rule, arr]) => `${kind} ${rule}: ${arr.summary ? `${arr.summary}${arr.length ? `; ${show(arr)}` : ''}` : `${arr.length}: ${show(arr)}`}`);
const out = [...lines(fails, 'FAIL'), ...lines(warns, 'WARN'), ...notes.map((n) => `note: ${n}`)];
const cnt = (bag) => Object.values(bag).reduce((s, a) => s + (a.length || 1), 0);
console.log(`${out.join('\n')}${out.length ? '\n' : ''}checked ${Q.length} question file(s), ${leaves.length} item(s)${IDS ? ' (per-file rules only)' : ''}`);
const nf = cnt(fails), nw = Object.keys(warns).length;
const per = (bag) => Object.entries(bag).map(([r, a]) => `${r} ${a.length || 1}`);
console.log(`BANK-LINT: ${nf ? 'FAIL' : 'PASS'} fail=${nf} warn=${nw}${nf || nw ? ` (${[...per(fails), ...per(warns)].join(', ')})` : ''}`);
process.exit(nf ? 1 : 0);

// A coverage-matrix table: question types as columns (one row per topic) or as rows. Returns { type: total } or null.
function matrixTotals(md) {
  // Short column names seen in plans (mixtures: MCQ, Numeric, AR, Match, Seq, Judg, Descr).
  const TYPE_ABBR = { mcq: 'mcq-single@2', numeric: 'numeric-value@1', num: 'numeric-value@1', ar: 'assertion-reason@1', match: 'match-categorize@1', seq: 'sequence-order@1', sequence: 'sequence-order@1', judg: 'statement-judgment@1', sj: 'statement-judgment@1', judgment: 'statement-judgment@1', descr: 'semantic-descriptive@1', sd: 'semantic-descriptive@1', descriptive: 'semantic-descriptive@1', plot: 'plot-function@1', mw: 'math-workspace@1', workspace: 'math-workspace@1' };
  const cell0 = (c) => c.replace(/[`*]/g, '').trim();
  const isType = (c) => /^[a-z][a-z0-9-]*@\d+$/.test(c);
  // a type list instead of a table (sets: "### Type distribution" then "- mcq-single@2: 20")
  const listed = [...md.matchAll(/^\s*[-*]\s*`?([a-z][a-z0-9-]*@\d+)`?\s*[:=-]\s*(\d+)\s*$/gm)];
  if (listed.length >= 2) return Object.fromEntries(listed.map((m) => [m[1], Number(m[2])]));
  const cell = (c) => { const x = cell0(c); return isType(x) ? x : TYPE_ABBR[x.toLowerCase()] && /^[A-Za-z]+$/.test(x) ? TYPE_ABBR[x.toLowerCase()] : x; };
  const tables = md.split(/\n(?!\|)/).map((b) => b.split('\n').filter((l) => /^\s*\|/.test(l))).filter((t) => t.length >= 3);
  for (const t of tables) {
    const rows = t.map((l) => l.trim().replace(/^\||\|$/g, '').split('|').map(cell)).filter((r) => !r.every((c) => /^:?-{2,}:?$/.test(c) || !c));
    const head = rows[0];
    const num = (c) => (/^\d+$/.test(c) ? Number(c) : null);
    // a totals row: its first cell IS the word ("Total", "Sum", "**Totals**"), not a topic id like sum-to-infinity (P-083)
    const total = (r) => /^(totals?|sum)\b\W*$/i.test(String(r[0]).trim());
    const cols = head.map((c, i) => [c, i]).filter(([c]) => isType(c));
    if (cols.length >= 2) {
      const body = rows.slice(1);
      const totRow = body.find(total);
      const out = {};
      for (const [c, i] of cols) out[c] = totRow && num(totRow[i]) !== null ? num(totRow[i]) : body.filter((r) => !total(r)).reduce((s, r) => s + (num(r[i]) || 0), 0);
      return out;
    }
    const typeRows = rows.slice(1).filter((r) => isType(r[0]));
    if (typeRows.length >= 2) {
      const ti = head.findIndex((c) => /total/i.test(c));
      const out = {};
      for (const r of typeRows) out[r[0]] = ti >= 0 && num(r[ti]) !== null ? num(r[ti]) : r.slice(1).reduce((s, c) => s + (num(c) || 0), 0);
      return out;
    }
  }
  return null;
}
function stems(w) {
  const out = [];
  for (const sfx of ['ically', 'ation', 'ations', 'ness', 'ment', 'ments', 'ingly', 'ing', 'ings', 'edly', 'ed', 'ies', 'es', 's', 'ly', 'ers', 'er', 'al', 'ally', 'ity', 'ise', 'ize', 'ised', 'ized', 'ous', 'ive', 'ally'])
    if (w.endsWith(sfx) && w.length - sfx.length >= 4) out.push(w.slice(0, -sfx.length));
  return out;
}
// a semantic-descriptive accepted entry that matches inside almost any answer: a letter, a digit, a 1-2 character
// token or a function word (P-018: sets 066/072, algorithms 057)
function genericToken(a) {
  const t = String(a).replace(/\$/g, '').trim().toLowerCase();
  return /^(?:\S{1,2}|yes|no|not|none|both|all|and|or|true|false|same|equal|more|less)$/.test(t);
}
// a/b with b <= 1000 to 1e-9 (the fraction keypad compares within 1e-9), and not a rounded simple fraction
// (0.333 or 0.556: a learner typing 1/3 or 5/9 would be marked wrong)
function isFraction(v) {
  const off = (b) => Math.abs(v - Math.round(v * b) / b);
  for (let b = 2; b <= 20; b++) if (off(b) >= 1e-9 && off(b) < 0.0005) return false;
  for (let b = 2; b <= 1000; b++) if (off(b) < 1e-9) return true;
  return false;
}
