// bank-clone - bank items that clone a lesson question by stem (read only; bank-lint rule lesson-clone, P-117).
//   clones(B, leaves) -> [{ id, with, folder, wording, withDigits, sameShape, note, level: 'warn'|'fail' }]
// bank-overlap.mjs catches shared units, terms and constants. It misses a lesson item with new numbers
// (49 -> 64) or a light reword. This compares the learner-visible STEM of a bank item to every lesson question:
//   wording     Jaccard of the word set and the math skeleton atoms (each $...$ with digits -> #, spaces dropped), no numbers
//   withDigits  the same Jaccard with the real numbers and raw math kept
//   sameShape   both stems hold the same equation to solve with other numbers (the raw equation would be lesson-overlap)
//   note        same type, same option count, same count of solution steps (parts/rubric/hints)
// A "Take pi = 22/7" clause and a bare unit are dropped first (every drill of a chapter has them).
// WARN when wording >= WARN_W or withDigits >= WARN_D or sameShape; FAIL (a new bank only; the caller decides) when wording >= FAIL_W.
// Stems under MIN_TOK tokens are skipped (a 4-word stem matches by chance).
import { lessonQuestions } from './bank-overlap.mjs';

const en = (x) => (x && typeof x === 'object' ? x.en : x) ?? '';
const T = (j, re) => re.test(String(j?.type || ''));
export const SHAPE_SCORE = 0.65;
export const WARN_W = 0.60, WARN_D = 0.70, FAIL_W = 0.80, MIN_TOK = 5;

const STOP = new Set('the a an of to in is are was were be it its this that and or for on at by as with from if then than so do does'.split(' '));

// the learner-visible stem of an item: stem or prompt, plus assertion/reason or statements when those carry the question
export function stemText(j) {
  if (!j) return '';
  const parts = [en(j.stem), en(j.prompt), en(j.assertion), en(j.reason), ...(j.statements || []).map((s) => en(s?.text))];
  return parts.filter(Boolean).join(' \n ');
}

// boilerplate every drill of a chapter shares: "Take pi = 22/7", "Using (pi sign) = 3.14" and a bare unit say nothing about the item
const PI = String.fromCharCode(0x3c0), SQ = String.fromCharCode(0xb2, 0xb3);
const PI_VAL = '(?:\\$[^$]*\\$|[\\d./]+|\\\\frac\\{\\d+\\}\\{\\d+\\})';
const BOILER = new RegExp(`\\b(?:take|taking|using|use)\\s+(?:\\$[^$]*\\\\pi[^$]*\\$|pi|${PI})\\s*(?:=\\s*${PI_VAL})?\\s*[.,]?|\\$\\\\(?:text|mathrm)\\{[^}]*\\}(?:\\^[\\d{}]+)?\\$|\\b(?:mm|cm|m|km)\\s?[${SQ}]|\\b(?:mm|cm|m|km)\\^[23]`, 'gi');

// tokens(text) -> [words, wordsWithDigits]: each a set of words plus, for every $...$, its skeleton and atoms (a latex command,
// a letter, an operator). A set ignores word order: "volume from radius" and "radius from volume" match (the sameShape and key checks below the bars catch what it cannot).
export function tokens(text) {
  const maths = [];
  const t = String(text).replace(BOILER, ' ').replace(/(\d),(?=\d{3}\b)/g, '$1')
    .replace(/\$\$([\s\S]*?)\$\$|\$([^$]*)\$/g, (m, p, q) => { maths.push(String(p ?? q ?? '').replace(/\s+/g, '')); return ` mathchunk${maths.length - 1} `; });
  const a = new Set(), b = new Set(), seqA = [], seqB = [];
  for (const w of t.toLowerCase().match(/mathchunk\d+|[a-z][a-z'-]*|\d+(?:\.\d+)?/g) || []) {
    const mm = /^mathchunk(\d+)$/.exec(w);
    if (mm) {
      const raw = maths[Number(mm[1])];
      if (!raw) continue;
      seqA.push(`$${raw.replace(/\d+(?:\.\d+)?/g, '#')}`); seqB.push(`$${raw}`);
      for (const x of raw.match(/\\[A-Za-z]+|[A-Za-z]|\d+(?:\.\d+)?|[^\w\s{}]/g) || []) { if (/^\d/.test(x)) b.add(`#${x}`); else { a.add(`#${x}`); b.add(`#${x}`); } }
    } else if (/^\d/.test(w)) seqB.push(w);
    else if (w.length >= 2 && !STOP.has(w)) { seqA.push(w); seqB.push(w); }
  }
  for (const [seq, set] of [[seqA, a], [seqB, b]]) seq.forEach((w) => set.add(w));
  return [a, b];
}
const jac = (a, b) => { if (!a.size || !b.size) return 0; let n = 0; for (const x of a) if (b.has(x)) n++; return n / (a.size + b.size - n); };

const steps = (j) => (Array.isArray(j.parts) ? j.parts.length : 0) + (Array.isArray(j.rubric) ? j.rubric.length : 0) + (Array.isArray(j.hints) ? j.hints.length : 0);
const shape = (j) => ({ type: String(j.type || ''), opts: Array.isArray(j.options) ? j.options.length : 0, steps: steps(j) });
function note(a, b) {
  const n = [];
  if (a.type === b.type) n.push(`same type ${a.type.replace(/@.*/, '')}`);
  if (a.opts && a.opts === b.opts) n.push(`${a.opts} options each`);
  if (a.steps && a.steps === b.steps) n.push(`${a.steps} steps each`);
  return n.join(', ');
}

// what the student reads besides the stem: mcq option texts, match chips and categories, sequence steps
export function payloadText(j) {
  const t = (o) => en(o?.text ?? o?.label);
  return [...(j.options || []).map(t), ...(j.chips || []).map(t), ...(j.categories || []).map(t), ...(T(j, /^sequence-order/) ? (j.items || []).map(t) : [])].filter(Boolean).join(' \n ');
}
// math skeletons: every equation to solve ($...$ with an = sign, a number, 12+ characters and 2+ operators; not a given such as AB = 5 cm or A = {1, 2}), digits -> #, spaces dropped
const skeletons = (t) => new Set([...String(t).matchAll(/\$\$([\s\S]*?)\$\$|\$([^$]*)\$/g)].map((m) => String(m[1] ?? m[2] ?? '').replace(/\s+/g, '')).filter((r) => /\d/.test(r) && r.includes('=')).map((r) => r.replace(/\d+(?:\.\d+)?/g, '#')).filter((r) => r.length >= 12 && (r.replace(/\\text\{[^}]*\}|\^\\circ/g, '').match(/[+\-*\/!^]|\\(?:frac|sqrt|log|cdot|times|binom)/g) || []).length >= 2));
const union = (x, y) => new Set([...x, ...y]);

export function similarity(ja, jb) {
  const [aw, ad] = tokens(stemText(ja)), [bw, bd] = tokens(stemText(jb));
  if (Math.max(aw.size, ad.size) < MIN_TOK || Math.max(bw.size, bd.size) < MIN_TOK) return null;
  const stemW = jac(aw, bw), stemD = jac(ad, bd);
  // with the options / chips: a reworded stem that keeps the same answer set is still a clone
  const [pw, pd] = tokens(payloadText(ja)), [qw, qd] = tokens(payloadText(jb));
  const full = pw.size && qw.size ? jac(union(aw, pw), union(bw, qw)) : stemW;
  const fullD = pd.size && qd.size ? jac(union(ad, pd), union(bd, qd)) : stemD;
  const sa = skeletons(stemText(ja)), sb = skeletons(stemText(jb));
  const sameShape = [...sa].find((x) => sb.has(x)) || null;
  return { wording: Math.max(stemW, full), withDigits: Math.max(stemD, fullD), stemW, full, sameShape, note: note(shape(ja), shape(jb)) };
}
const scoreOf = (s) => Math.max(s.wording, s.withDigits, s.sameShape ? SHAPE_SCORE : 0);

const lessonPool = (B) => lessonQuestions(B).filter((l) => l.j && l.j.type !== 'passage' && stemText(l.j));

// the nearest lesson question per bank item (any score; calibration: node validators/bank-clone.mjs --bundle <dir>)
export function nearest(B, leaves) {
  const L = lessonPool(B);
  return leaves.map(({ id, j }) => {
    let best = null;
    for (const l of L) { const s = similarity(j, l.j); if (s && (!best || scoreOf(s) > best.score)) best = { ...s, score: scoreOf(s), with: l.id, folder: l.folder }; }
    return best ? { id, ...best } : null;
  }).filter(Boolean);
}

// the items that reach a WARN bar, each with its nearest lesson question
export function clones(B, leaves, opts = {}) {
  const warnW = opts.warnW ?? WARN_W, warnD = opts.warnD ?? WARN_D, failW = opts.failW ?? FAIL_W;
  return nearest(B, leaves)
    .filter((x) => x.wording >= warnW || x.withDigits >= warnD || x.sameShape)
    .map((x) => ({ id: x.id, with: x.with, folder: x.folder, wording: x.wording, withDigits: x.withDigits, sameShape: x.sameShape, note: x.note, level: x.wording >= failW ? 'fail' : 'warn' }));
}
