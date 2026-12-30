// plugin-schema - checks a question (or a comprehension-set sub-item) against the engine plugin's own `static schema`,
// from the snapshot validators/plugin-schemas.json (tools/export-plugin-schemas.mjs writes it; --check says when it is
// stale). Used by validate.mjs (errors / warnings) and bank-lint (FAIL plugin-schema, WARN unknown-key).
//   checkQuestion(q, where = '') -> { fails: [msg], warns: [msg] }
// FAIL: a wrong JSON type (string vs object vs array vs number), a missing required field, a value outside an enum or
// const, an array under its minItems, and the known trap keys below. WARN: a top-level key the plugin neither declares
// nor reads (metadata keys every question may carry are allowed; not checked for a plugin with no static schema).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SNAP_F = path.join(path.dirname(fileURLToPath(import.meta.url)), 'plugin-schemas.json');
let SNAP = null;
try { SNAP = JSON.parse(fs.readFileSync(SNAP_F, 'utf8')); } catch { SNAP = null; }
export const snapshotDate = SNAP?.generated || null;

// keys any question may carry (metadata, authoring, practice and companion media read by the hosts)
const META = ['id', 'type', 'difficulty', 'topicId', 'chapterId', 'subject', 'grade', 'bloomLevel', 'tags', 'skills', 'hints', 'explanation',
  'explanationSlide', 'authoring', 'estimatedTimeSec', 'practice', 'markdownRef', '_comment', '_src', 'marks', 'poolable', 'diagnosticFor', 'hideHints', 'socraticRemediation'];
// what QuestionBase itself renders for every subclass
const BASE = ['stem', 'image', 'simulation', 'graph', 'diagram', 'hints', 'explanation', 'explanationSlide'];
// keys an author (or model) invents that the plugin silently ignores, while the item looks keyed: always FAIL
const TRAPS = {
  '*': { isCorrect: 'no plugin reads a top-level isCorrect', answer: 'no plugin reads "answer": use the type\'s own key field', correctAnswer: 'no plugin reads "correctAnswer"' },
  'match-categorize@1': { matches: 'match-categorize@1 ignores "matches": each chip carries correctCategoryId', correctOptionId: 'match-categorize@1 has no correctOptionId: chips carry correctCategoryId' },
  'mcq-single@2': { feedback: 'mcq-single@2 ignores a top-level feedback map: put feedback on each option (options[].feedback)' },
  'statement-judgment@1': { correctOptionId: 'statement-judgment@1 has no correctOptionId: each statement carries isTrue', options: 'statement-judgment@1 has no options: the statements are the question', correctJudgment: 'statement-judgment@1 ignores correctJudgment: each statement carries isTrue' },
  'sequence-order@1': { correctOptionId: 'sequence-order@1 has no correctOptionId: use correctOrder' },
  'numeric-value@1': { correctOptionId: 'numeric-value@1 has no correctOptionId: use expectedValue', options: 'numeric-value@1 has no options' },
  'semantic-descriptive@1': { stem: 'semantic-descriptive@1 never reads "stem": the question goes in "prompt"' },
  'semantic-descriptive@2': { stem: 'semantic-descriptive@2 never reads "stem": the question goes in "prompt"' },
};

const jtype = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);
const fits = (v, t) => (t === 'integer' ? Number.isInteger(v) : jtype(v) === t);
const show = (v) => { const s = JSON.stringify(v); return s && s.length > 40 ? `${s.slice(0, 37)}...` : s; };

function walkSchema(v, s, at, fails) {
  if (!s || typeof s !== 'object') return;
  if (s.type) {
    const ts = [].concat(s.type);
    if (!ts.some((t) => fits(v, t))) { fails.push(`${at || '(item)'} must be ${ts.join(' or ')}, is ${jtype(v)}${jtype(v) !== 'object' && jtype(v) !== 'array' ? ` ${show(v)}` : ''}`); return; }
  }
  if (s.const !== undefined && v !== s.const) fails.push(`${at} must be ${show(s.const)}, is ${show(v)}`);
  if (Array.isArray(s.enum) && !s.enum.includes(v)) fails.push(`${at} ${show(v)} is not one of ${s.enum.join(', ')}`);
  if (jtype(v) === 'array') {
    if (s.minItems && v.length < s.minItems) fails.push(`${at} needs at least ${s.minItems} item(s), has ${v.length}`);
    if (s.items) v.forEach((x, i) => walkSchema(x, s.items, `${at}[${i}]`, fails));
  }
  if (jtype(v) === 'object') {
    if (s.minProperties && Object.keys(v).length < s.minProperties) fails.push(`${at || '(item)'} is empty`);
    for (const r of s.required || []) if (v[r] === undefined) fails.push(`${at ? `${at}.` : ''}${r} is required${s.$id ? ` by ${s.$id}` : ''}`);
    for (const [k, sub] of Object.entries(s.properties || {})) if (v[k] !== undefined) walkSchema(v[k], sub, at ? `${at}.${k}` : k, fails);
  }
}

/** Known keys for a type: schema properties + what the plugin (and its base) reads + metadata. */
function known(type, seen = new Set()) {
  const e = SNAP?.types?.[type];
  if (!e || seen.has(type)) return new Set(META);
  seen.add(type);
  const k = new Set([...META, ...Object.keys(e.schema?.properties || {}), ...(e.schema?.required || []), ...(e.reads || [])]);
  if (e.extends === 'QuestionBase') BASE.forEach((x) => k.add(x));
  else if (e.extends && SNAP.types[e.extends]) known(e.extends, seen).forEach((x) => k.add(x));
  return k;
}

export function hasSchema(type) { return !!SNAP?.types?.[type]?.schema; }

export function checkQuestion(q, where = '') {
  const fails = [], warns = [];
  if (!q || typeof q !== 'object' || !SNAP) return { fails, warns };
  const type = String(q.type || '');
  const pre = where ? `${where}: ` : '';
  const e = SNAP.types[type];
  if (!e) return { fails, warns };
  const f = [];
  if (e.schema) walkSchema(q, e.schema, '', f);
  fails.push(...f.map((m) => `${pre}${m}`));
  const traps = { ...TRAPS['*'], ...(TRAPS[type] || {}) };
  const ok = known(type);
  for (const k of Object.keys(q)) {
    if (traps[k] && !(e.schema?.properties || {})[k]) fails.push(`${pre}key "${k}": ${traps[k]}`);
    else if (e.schema && !ok.has(k)) warns.push(`${pre}unknown key "${k}" (${type} neither declares nor reads it)`);
  }
  // options[].isCorrect is a harmless copy of the key; it is a trap only when it disagrees (the plugin reads correctOptionId)
  if (/^mcq-single/.test(type) && Array.isArray(q.options)) {
    const flagged = q.options.filter((o) => o && o.isCorrect === true).map((o) => o.id);
    if (flagged.length && (flagged.length > 1 || flagged[0] !== q.correctOptionId)) fails.push(`${pre}options[].isCorrect marks ${flagged.join(',')} but correctOptionId is ${show(q.correctOptionId)}: the plugin reads only correctOptionId`);
  }
  if (/^comprehension-set/.test(type) && Array.isArray(q.items)) {
    q.items.forEach((it, i) => {
      if (!it?.question) return;
      const r = checkQuestion(it.question, `${where ? `${where} ` : ''}items[${i}].question (${it.id || i})`);
      fails.push(...r.fails); warns.push(...r.warns);
    });
  }
  return { fails, warns };
}
