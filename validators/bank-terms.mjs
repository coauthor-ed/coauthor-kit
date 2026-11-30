// bank-terms - which lesson first uses each key term (glossary.json terms when the bundle has one, else 6+ letter chapter
// words) of a bank item (shared by tools/bank-afterlesson.mjs and bank-lint's
// after-lesson-early WARN). Read only.
//   lessonCorpora(B)            [{ lesson: 'lessons/les-01.json', name: 'les-01', keys: Map key->count }] in manifest order; keys are word
//                               keys (wordKey) of every learner string in the lesson's blocks (json + sibling .md) and questions
//   itemTerms(j, common)        chapter terms of an item: 6+ letter lower-case words of what the student reads (stem, prompt,
//                               options, statements, chips, passage, assertion, reason) and of its explanation, hints and
//                               feedback, minus general English (common)
//   firstUse(term, corpora)     index of the first lesson that uses the term twice or more, or -1
//   commonWords()               general English: words of the kit's docs/ plus validators/bank-lint-common.txt
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const readJ = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const en = (x) => (x && typeof x === 'object' ? x.en : x) ?? '';
const walk = (d, pred) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name), pred) : pred(e.name) ? [path.join(d, e.name)] : [])) : []);
const words = (s) => String(s).replace(/\$[^$]*\$/g, ' ').match(/[A-Za-z][A-Za-z]*/g) || [];
// a word's key: its first 6 letters (eliminate, elimination -> elimin); short words whole
export const wordKey = (w) => { const x = w.toLowerCase(); return x.length > 6 ? x.slice(0, 6) : x; };

function strings(o, out = []) {
  if (!o || typeof o !== 'object') { if (typeof o === 'string') out.push(o); return out; }
  if (Array.isArray(o)) { o.forEach((x) => strings(x, out)); return out; }
  for (const [k, v] of Object.entries(o)) { if (k === 'authoring' || k === 'id' || k === 'blockRef' || k === 'src' || k === 'type' || k === 'topicIds' || k === 'topicId') continue; strings(v, out); }
  return out;
}

export function lessonOrder(B) {
  const mf = readJ(path.join(B, 'manifest.json'));
  if (Array.isArray(mf?.lessons) && mf.lessons.length) return mf.lessons.map(String);
  return walk(path.join(B, 'lessons'), (n) => n.endsWith('.json')).sort().map((f) => `lessons/${path.basename(f)}`);
}

export function lessonCorpora(B) {
  return lessonOrder(B).map((lesson) => {
    const lj = readJ(path.join(B, lesson)) || {};
    const keys = new Map();
    const parts = [];
    const addText = (t) => { parts.push(String(t).toLowerCase()); for (const w of words(t)) { const k = wordKey(w); keys.set(k, (keys.get(k) || 0) + 1); } };
    strings(lj.title, []).forEach(addText);
    for (const b of Array.isArray(lj.blocks) ? lj.blocks : []) {
      if (!b?.blockRef) continue;
      const f = path.join(B, b.blockRef);
      const bj = readJ(f);
      if (bj) strings(bj).forEach(addText);
      const md = f.replace(/\.json$/, '.md');
      if (fs.existsSync(md)) addText(fs.readFileSync(md, 'utf8'));
      if (bj?.markdownRef) { const m2 = path.resolve(path.dirname(f), String(bj.markdownRef)); if (fs.existsSync(m2)) addText(fs.readFileSync(m2, 'utf8')); }
    }
    return { lesson, name: path.basename(lesson, '.json'), keys, text: ` ${parts.join(' \n ')} ` };
  });
}

export function askStrings(j) {
  const T = String(j?.type || '');
  return [j.stem, j.prompt, j.assertion, j.reason, j.passage, ...(j.options || []).map((o) => o?.text), ...(j.statements || []).map((s) => s?.text),
    ...(/^sequence-order/.test(T) ? (j.items || []).map((s) => s?.text) : []), ...(j.chips || []).map((c) => c?.text), ...(j.categories || []).map((c) => c?.label)].map(en).filter(Boolean);
}

// what the item needs: what the student reads plus its explanation, hints and feedback (they name the method it takes)
export function needStrings(j) {
  return [...askStrings(j), ...strings({ e: j.explanation, h: j.hints, f: (j.options || []).map((o) => o?.feedback), w: (j.wrongValues || []).map((w) => w?.feedback), o: j.optionFeedback })];
}
export function itemTerms(j, common) {
  const out = new Set();
  const q = /^comprehension-set/.test(String(j?.type || '')) ? [j, ...(j.items || []).map((it) => it?.question).filter(Boolean)] : [j];
  for (const x of q) for (const s of needStrings(x)) for (const w of words(senseCut(s))) {
    if (w.length < 6 || !/^[a-z]/.test(w)) continue;
    const lw = w.toLowerCase();
    if (common.has(lw) || common.has(wordKey(lw)) || SENSE_WORDS.has(lw)) continue;
    out.add(lw);
  }
  return [...out];
}

// first lesson that uses the term at least twice (taught, not a passing mention); -1 when none does
export function firstUse(term, corpora, min = 2) { const k = wordKey(term); return corpora.findIndex((c) => (c.keys.get(k) || 0) >= min); }

// General-English senses (P-018). A key term used in its everyday sense is not that term being taught, so these never
// count as a late term: phrases are cut from the item text first (sound 004 "fundamental condition" is not the
// fundamental of les-05; 019 "collision frequency" is not wave frequency); words are never chapter terms in word mode.
// Keep both lists short: add a phrase only after reading the item, and say so in its log line.
export const SENSE_PHRASES = ['fundamental condition', 'fundamental idea', 'fundamental reason', 'fundamental rule', 'fundamental difference', 'collision frequency'];
export const SENSE_WORDS = new Set(['fundamental', 'collision', 'collisions']);
const senseCut = (t) => SENSE_PHRASES.reduce((x, ph) => x.replace(new RegExp(`(?<![a-z])${ph.replace(/ /g, '\\s+')}(?![a-z])`, 'gi'), ' '), String(t));

let COMMON = null;
export function commonWords() {
  if (COMMON) return COMMON;
  COMMON = new Set();
  for (const f of walk(path.join(HERE, '..', 'docs'), (n) => n.endsWith('.md'))) for (const w of words(fs.readFileSync(f, 'utf8'))) { const lw = w.toLowerCase(); COMMON.add(lw); }
  try { fs.readFileSync(path.join(HERE, 'bank-lint-common.txt'), 'utf8').split('\n').filter((l) => !l.startsWith('#')).join(' ').split(/\s+/).filter(Boolean).forEach((w) => COMMON.add(w.toLowerCase())); } catch { /* none */ }
  return COMMON;
}

// glossary.json terms (the bundle's own key terms): [{ term, forms: [lower-case strings] }], or null without a glossary
export function glossaryTerms(B) {
  const g = readJ(path.join(B, 'glossary.json'));
  if (!Array.isArray(g?.terms) || !g.terms.length) return null;
  return g.terms.filter((t) => t?.term).map((t) => ({ term: String(t.term), forms: [t.term, ...(Array.isArray(t.match) ? t.match : [])].map((x) => String(x).toLowerCase()).filter((x) => x.length >= 3) }));
}
const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const hasForm = (text, forms) => forms.some((f) => new RegExp(`(?<![a-z])${esc(f)}(?![a-z])`).test(text));

/** Per bank item: its terms, the lesson each first appears in, and the latest one. entries: { qid: bank entry }.
 *  An olympiad item is not checked (late = [], skipped: 'olympiad'): it stretches the whole module on purpose and mostly
 *  uses common words, so a term check proves nothing; its afterLesson is the reader's call. */
export function afterLessonReport(B, Q, entries) {
  const corpora = lessonCorpora(B);
  const common = commonWords();
  const gloss = glossaryTerms(B);
  const idx = Object.fromEntries(corpora.map((c, i) => [c.lesson, i]));
  return Q.map(({ id, j }) => {
    // with a glossary: its terms that the item uses (first lesson whose text holds the term); else 6+ letter chapter words
    let terms;
    if (gloss) {
      const q = /^comprehension-set/.test(String(j?.type || '')) ? [j, ...(j.items || []).map((it) => it?.question).filter(Boolean)] : [j];
      const itext = ` ${senseCut(q.flatMap(needStrings).join(' \n ').replace(/\$[^$]*\$/g, ' ')).toLowerCase()} `;
      terms = gloss.filter((g) => hasForm(itext, g.forms)).map((g) => ({ t: g.term, at: corpora.findIndex((c) => hasForm(c.text, g.forms)) })).filter((x) => x.at >= 0);
    } else terms = itemTerms(j, common).map((t) => ({ t, at: firstUse(t, corpora) })).filter((x) => x.at >= 0);
    const need = terms.reduce((m, x) => Math.max(m, x.at), -1);
    const after = entries[id]?.afterLesson;
    const ai = after !== undefined && idx[after] !== undefined ? idx[after] : null;
    const skipped = (j?.difficulty || entries[id]?.difficulty) === 'olympiad' ? 'olympiad' : null;
    const late = ai === null || skipped ? [] : terms.filter((x) => x.at > ai);
    return { id, after: after || null, afterIdx: ai, need, needName: need >= 0 ? corpora[need].name : null, terms, late, skipped, corpora };
  });
}
