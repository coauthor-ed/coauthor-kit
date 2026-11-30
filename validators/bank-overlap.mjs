// bank-overlap - bank items that repeat a lesson question (read only; bank-lint WARN lesson-overlap).
//   overlaps(B, leaves) -> [{ id, with: '<lesson question id>', folder: 'L03', why }]
// A bank item repeats a lesson question when, against one lesson question (or sub-item), any of these hold:
//   eq      they share a $...$ expression of 6+ symbols that holds a digit (the same equation or worked numbers)
//   nums    their stems share >= 3 numbers (not 0-12), >= 60% of the smaller set (same data, maybe reworded)
//   key     the same type and the same key text (an option, statement set or value) of 3+ words
//   chips   match-categorize: >= 3 chips and >= 60% of the smaller chip list are the same text or head (before a gloss)
//   order   sequence-order: >= 70% of the steps are the same text
//   idea    the same key words (>= 60% of key content words) or >= 60% of all content words (near verbatim)
//   words   stems share >= 4 word trigrams and >= 50% of the smaller set (same wording)
// key idea, idea and words need the same numbers too (or none in either): new numbers in the same drill stem is allowed.
// Paraphrased repeats (same idea, new words) are below these bars: B2 checks them by reading (briefs/bank2-questions.md).
import fs from 'node:fs';
import path from 'node:path';

const readJ = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const en = (x) => (x && typeof x === 'object' ? x.en : x) ?? '';
const walk = (d, pred) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name), pred) : pred(e.name) ? [path.join(d, e.name)] : [])) : []);
const norm = (s) => String(s).toLowerCase().replace(/\$[^$]*\$/g, (m) => m.replace(/\s+/g, '')).replace(/[^a-z0-9$=+\-*/^():]+/g, ' ').trim();
const T = (j, re) => re.test(String(j?.type || ''));

function features(j) {
  const stem = [en(j.stem), en(j.prompt), en(j.assertion), en(j.reason), en(j.passage), ...(j.statements || []).map((s) => en(s?.text))].join(' \n ');
  const eqs = new Set((stem.match(/\$[^$]+\$/g) || []).map((m) => m.slice(1, -1).replace(/\s+|\\[,;!]|\\left|\\right/g, '')).filter((m) => m.length >= 6 && /\d/.test(m)));
  const nums = new Set((stem.replace(/,(?=\d{3}\b)/g, '').match(/\d+(?:\.\d+)?/g) || []).filter((n) => !(Number.isInteger(Number(n)) && Number(n) <= 12)));
  let key = '';
  if (T(j, /^mcq-|^assertion/)) key = norm(en((j.options || []).find((o) => o?.id === j.correctOptionId)?.text));
  if (T(j, /^statement-judgment/)) key = (j.statements || []).map((s) => norm(en(s?.text))).sort().join(' | ');
  const w = norm(stem.replace(/\$[^$]*\$/g, ' ')).split(/\s+/).filter(Boolean);
  const tri = new Set(w.slice(2).map((x, i) => `${w[i]} ${w[i + 1]} ${x}`));
  const chips = T(j, /^match-categorize/) ? (j.chips || []).map((c) => norm(en(c?.text))).filter(Boolean) : [];
  const steps = T(j, /^sequence-order/) ? (j.items || []).map((c) => norm(en(c?.text))).filter(Boolean) : [];
  const keyAll = [key, ...(T(j, /^numeric/) ? [String(j.expectedValue)] : []), ...(T(j, /^match-categorize/) ? (j.categories || []).map((c) => norm(en(c?.label))) : [])].join(' ');
  const allN = new Set(stem.replace(/,(?=\d{3}\b)/g, '').match(/\d+(?:\.\d+)?/g) || []);
  return { type: String(j.type || ''), eqs, nums, allN, key, tri, chips, steps, idea: cw(`${stem} ${keyAll}`), keyW: cw(key) };
}
// content words: 4+ letters, not function words, cut to a 5-letter key (eggs/egg, nourishes/nourish)
const STOP = new Set('that this with from what which when where they their them there have does will than then into each also only more most some such these those your about would could should other while after before because between being were been very much many same both does done just like make made over under upon used uses using give gives given show shows shown find found tell called said says take takes'.split(' '));
function cw(s) { return new Set((norm(String(s).replace(/\$[^$]*\$/g, ' ')).match(/[a-z]{4,}/g) || []).filter((w) => !STOP.has(w)).map((w) => w.slice(0, 5))); }
const jac = (a, b) => { if (!a.size || !b.size) return 0; let n = 0; for (const x of a) if (b.has(x)) n++; return n / (a.size + b.size - n); };
// a chip's head: its text before a gloss ('anther (produces pollen)' -> 'anther')
const head = (x) => x.split(/\s+\(|\s*:\s|\s+-\s/)[0].trim();
const chipHits = (a, b) => a.filter((x) => b.some((y) => x === y || head(x) === head(y) || jac(cw(x), cw(y)) >= 0.5)).length;
export let IDEA = 0.6;
export const setIdea = (v) => { IDEA = v; };
const share = (a, b) => { const S = new Set(b); return a.filter((x) => S.has(x)).length; };

function why(a, b) {
  const eq = [...a.eqs].find((e) => b.eqs.has(e));
  if (eq) return `same $${eq.slice(0, 24)}$`;
  const n = [...a.nums].filter((x) => b.nums.has(x));
  if (n.length >= 4 || (n.length >= 3 && n.length >= 0.6 * Math.min(a.nums.size, b.nums.size))) return `same numbers ${n.slice(0, 4).join(',')}`;
  if (a.key && a.type === b.type && a.key === b.key && a.key.split(' ').length >= 3) return 'same key text';
  const c = a.chips.length && b.chips.length ? chipHits(a.chips, b.chips) : 0;
  if (c >= 3 && c >= 0.6 * Math.min(a.chips.length, b.chips.length)) return `${c} same chips`;
  if (a.steps.length && b.steps.length && share(a.steps, b.steps) >= 0.7 * Math.min(a.steps.length, b.steps.length)) return 'same steps';
  // same wording with new numbers is a new drill item (the briefs allow it): wording and idea rules need shared numbers
  const sameData = (!a.allN.size && !b.allN.size) || [...a.allN].filter((x) => b.allN.has(x)).length >= 0.5 * Math.min(a.allN.size, b.allN.size) && a.allN.size && b.allN.size;
  if (!sameData) return null;
  if (a.keyW.size >= 2 && b.keyW.size >= 2 && jac(a.keyW, b.keyW) >= 0.6) return 'same key idea';
  const ji = jac(a.idea, b.idea);
  if (a.idea.size >= 5 && b.idea.size >= 5 && ji >= IDEA) return `same idea (${Math.round(ji * 100)}% words)`;
  const t = share([...a.tri], [...b.tri]);
  if (t >= 4 && t >= 0.5 * Math.min(a.tri.size, b.tri.size)) return 'same wording';
  return null;
}

const leavesOf = (id, j) => (T(j, /^comprehension-set/) && Array.isArray(j.items)
  ? [{ id, j: { stem: j.passage, type: 'passage' } }, ...j.items.filter((it) => it?.question).map((it) => ({ id: `${id}#${it.id}`, j: it.question }))]
  : [{ id, j }]);

export function lessonQuestions(B) {
  return walk(path.join(B, 'questions'), (n) => n.endsWith('.json')).filter((f) => !f.split(path.sep).includes('bank'))
    .flatMap((f) => { const j = readJ(f); return j ? leavesOf(j.id || path.basename(f, '.json'), j).map((x) => ({ ...x, folder: path.basename(path.dirname(f)), f: features(x.j) })) : []; });
}

export function overlaps(B, leaves) {
  const L = lessonQuestions(B);
  const out = [];
  for (const { id, j } of leaves) {
    const fa = features(j);
    for (const l of L) { const w = why(fa, l.f); if (w) { out.push({ id, with: l.id, folder: l.folder, why: w }); break; } }
  }
  return out;
}

// Another bank's items (bank-lint --against / BANK-NOTES "Avoid:"): every question JSON under <dir>/questions/bank if it
// exists, else under <dir>. Items of the bundle's own bank are skipped by the caller (same file path).
export function otherBankQuestions(dir) {
  const root = fs.existsSync(path.join(dir, 'questions', 'bank')) ? path.join(dir, 'questions', 'bank') : dir;
  return walk(root, (n) => n.endsWith('.json'))
    .flatMap((f) => { const j = readJ(f); return j && j.type && !/^question-bank@/.test(String(j.type)) ? leavesOf(j.id || path.basename(f, '.json'), j).map((x) => ({ ...x, file: f, folder: path.basename(dir), f: features(x.j) })) : []; });
}

export function overlapsAgainst(leaves, others) {
  const out = [];
  for (const { id, j } of leaves) {
    const fa = features(j);
    for (const o of others) { const w = why(fa, o.f); if (w) { out.push({ id, with: o.id, folder: o.folder, why: w }); break; } }
  }
  return out;
}
