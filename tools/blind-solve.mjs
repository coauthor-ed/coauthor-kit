#!/usr/bin/env node
// blind-solve - check answer keys by solving every question without seeing the key (Stage R, `Check: answers`; Stage B2-verify).
//
//   node tools/blind-solve.mjs show  --bundle <id> --lesson L02          stems and choices only, the key is stripped
//   node tools/blind-solve.mjs grade --bundle <id> --lesson L02 --answers '{"q-l02-s05":"B","q-x":12.5}'   (or --answers @file.json)
// Solve from the stems yourself first (write your answers down BEFORE running grade). grade files an open `fact` note per
// mismatch (source: model). Choices are shown in a shuffled order under labels; option and item ids are never printed.
// show writes the label map (build/scratch/<bundle>/blind-map-<question id>.json); grade reads it, so run show first.
//
// Answer formats (one per item id as show prints it):
//   mcq-single          "B"                 the label of the option
//   assertion-reason    "a"                 the fixed CBSE letter a-d (e with standard5); never shuffled
//   numeric-value       12.5                a number in the unit show names
//   statement-judgment  "TFTT"              T or F per statement, in the order show prints them (1, 2, 3, ...)
//   sequence-order      "CADB"              the labels from first to last
//   match-categorize    "A1 B2 C1 D3"       each chip label with the number of its category
//   math-workspace      one item per part, <id>#<part>: expression / interval / step-chain "LaTeX" (step-chain: your
//                       final line), solution-set ["2","3"] or "2, 3", slots {"<slot id>": "LaTeX"}; two-sided parts are
//                       checked by hand. Graded by the engine's math core (src/core/math, check.* + form): found via
//                       --engine <dir>, $COAUTHOR_ENGINE, $COAUTHOR_ENGINE_DIR, or a coauthor checkout next to or above
//                       the repo; not found (or --no-engine): every part is listed "check by hand" with that note.
//                       An expression key that fails its own `form` rule is a mismatch (KEY-FORM).
//   plot-function       "3*x - 2" (the function you would plot) or "(0,1) (1,3) (2,5)" (points); targetFunction is
//                       evaluated by a small built-in evaluator (+ - * / ^, sin cos tan sqrt abs log ln exp, pi, e);
//                       one it cannot read (or with implicit multiplication, which mathjs reads differently) goes to
//                       "check by hand"
//   decision-problem@1  (P-136) "<id>#<step>": the label of the right method; "<id>#<step>:<label>": for EVERY option,
//                       the value its method gives for the step's part, or "dead"; "<id>#<part>" and "<id>#final.<part>":
//                       the part values with the problem's and the final's numbers. show prints a blind text (no kind,
//                       misconception, methodMark, proveWith, work, result, contradiction or outcome value); grade checks
//                       every answer against the scene's static outcome() (scene found as thinking-lint finds it); no
//                       notes, no files. --ids a,b limits lesson mode to those question ids; --out <file> also writes
//                       the blind text there.
// Other types are listed "check by hand".
//
// Bank questions (Stage B2-verify, briefs/bank2-verify.md): --bank --ids <id,id,...> instead of --lesson.
//   show     --bundle <id> --bank --ids a,b      stems, choices, passages and tables, key stripped; comprehension-set items are
//                                                <id>#<item>; types it cannot grade are listed "check by hand"
//   grade    --bundle <id> --bank --ids a,b --answers @file.json    compares; no notes filed. The answers file also holds
//                                                "_src": { "<item id>": "<source file>:<line> <the line's own words>" }, one per
//                                                gradable item: where the source supports the key. A question whose gradable
//                                                items all agree is recorded as graded, with its _src
//                                                (build/scratch/<bundle>/blind-solve/<id>.ok)
//   mark     --bundle <id> --bank --ids a,b [--fixed "a: what changed; b: ..."] [--hand "c: what was checked; ..."]
//                                                validates each file, needs a passing grade after the last edit with a _src
//                                                for every gradable item that holds (file:line exists and is not blank,
//                                                the quote's words or symbols are within +-3 lines, no number of the
//                                                item's own working the line lacks), and a --hand note that names what was
//                                                checked (not "verified") for every id with items show listed "check by
//                                                hand"; then appends PASS or FIXED lines (with the file's hash) to
//                                                courses/<bundle>/BANK-VERIFY.md
//   reopen  --bundle <id> --bank --ids a --why "<wrong key, what>"   Stage B4: a wrong key found by the spot check; appends
//                                                REOPEN for that id and every planned id of the same topic (BANK-PLAN.md
//                                                Question list), so B2-verify checks that batch again
//   restamp --bundle <id> --bank --ids a,b       re-records currently-verified questions under the authoring-agnostic hash
//   restamp --bundle <id> --bank --ids a --meta-only "<why>" [--baseline <old.json>]   re-records an EDITED question when only metadata
//                                                (topic, topicId, chapterId, estimatedTimeSec, practice, difficulty, tags, authoring, hint wording
//                                                with the same numbers) changed since its verified copy; any other change: refused, run show/grade/mark
//                                                A gradable key no chapter line states (pure arithmetic, a puzzle) may take a
//                                                specific --hand note instead of its _src; --hand is allowed on any id
//   verified --bundle <id> --bank [--ids a,b]    exit 0 only if every id is marked and unchanged since (the unit's check);
//                                                no --ids: the whole bank (bank index entries, else questions/bank/*.json)
// _src cites: a source/ or parts/ line, or a lesson block, lesson question or lesson file of the bundle (file:line,
// e.g. blocks/L02/blk-l02-s04.md:7); never a bank question or bank explanation (questions/bank/, explanations/bank/).
// A table cell: "<file>:<line> <cell> (heading: <column / row heading words>)"; the cell is on the line, the heading
// within 40 lines above. A short formula quote passes when it is on the cited line exactly. An mcq or numeric
// `graph` is drawn as text in show.
import { noEngineAllowed, noEngineRefusal } from './staged-generation/lib/noEngine.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { parseArgs } from './sim-test/lib/args.mjs';
import { bundleFromArg, defaultBundle } from './sim-test/lib/bundle.mjs';
import { lessonFiles, lessonCodeOf, lessonItems } from './operator/lib/units.mjs';
import { addNote } from './operator/lib/notes.mjs';
import { isDp, blindText, gradeDp } from './lib/blind-dp.mjs';
import { questionFile, fileSha, shaMatches, restamp, restampMetaOnly, readVerifyLedger, isVerified, appendMark, VERIFY_FILE, checkSrc, handNoteProblem } from './staged-generation/lib/bankVerify.mjs';

const USAGE = 'node tools/blind-solve.mjs show|grade --bundle <id|dir> --lesson L02 [--ids a,b] [--out blind.txt] [--answers ...]  |  show|grade|mark|restamp [--meta-only "why" [--baseline f]] --bundle <id> --bank --ids a,b [--answers ...] [--fixed "..."] [--hand "..."]  |  verified --bundle <id> --bank [--ids a,b]  |  reopen --bundle <id> --bank --ids a --why "..."';
const A = parseArgs(process.argv.slice(2), { tool: 'blind-solve', file: import.meta.url, usage: USAGE, val: ['bundle', 'lesson', 'answers', 'ids', 'fixed', 'hand', 'engine', 'why', 'meta-only', 'baseline', 'out'], bool: ['bank', 'no-engine'] });
// P-087: --no-engine only with the operator's KIT_ALLOW_NO_ENGINE in the environment
if (A.has('no-engine') && !noEngineAllowed()) { console.log(noEngineRefusal('blind-solve')); process.exit(1); }
const B = A.val('bundle') ? bundleFromArg(A.val('bundle')) : defaultBundle();
const cmd = A.pos[0];
const repo = B ? path.dirname(path.dirname(B)) : null;
const bundleId = B ? path.basename(B) : null;
const scratch = B ? path.join(repo, 'build', 'scratch', bundleId) : null;
const mapFile = (qid) => path.join(scratch, `blind-map-${qid}.json`);
const rel = (f) => path.relative(repo, f);

// ---- seeded shuffle (no crypto: FNV-1a seed, mulberry32 stream) ----
function seedOf(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function shuffled(arr, key) { const r = rng(seedOf(`blind-solve:${key}`)); const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const en = (x) => (x && typeof x === 'object' ? x.en : x) ?? '';
const AR_TEXT = { a: 'Both A and R are true, and R is the correct explanation of A.', b: 'Both A and R are true, but R is NOT the correct explanation of A.', c: 'A is true, but R is false.', d: 'A is false, but R is true.', e: 'Both A and R are false.' };

// ---- engine math core (math-workspace keys): optional, found on disk, never bundled in the kit ----
const KIT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let MATH = null, MATH_NOTE = '', PARAMS = null;
function engineDirs() {
  const c = [A.val('engine'), process.env.COAUTHOR_ENGINE, process.env.COAUTHOR_ENGINE_DIR];
  for (const base of [repo, KIT_ROOT, process.cwd()].filter(Boolean)) for (let d = path.resolve(base), k = 0; k < 4; k++, d = path.dirname(d)) c.push(d, path.join(d, 'coauthor'));
  return [...new Set(c.filter(Boolean).map((d) => path.resolve(d)))];
}
async function loadMathCore() {
  if (MATH || MATH_NOTE) return MATH;
  if (A.has('no-engine')) { MATH_NOTE = 'math core off (--no-engine)'; return null; }
  const dir = engineDirs().find((d) => fs.existsSync(path.join(d, 'src', 'core', 'math', 'index.js')) && fs.existsSync(path.join(d, 'vendor', 'compute-engine.js')));
  if (!dir) { MATH_NOTE = 'engine math core not found (pass --engine <coauthor checkout> or set COAUTHOR_ENGINE)'; return null; }
  try {
    const m = await import(pathToFileURL(path.join(dir, 'src', 'core', 'math', 'index.js')).href);
    const { ComputeEngine } = await import(pathToFileURL(path.join(dir, 'vendor', 'compute-engine.js')).href);
    await m.loadMath({ ComputeEngine });
    MATH = m;
    try { PARAMS = await import(pathToFileURL(path.join(dir, 'src', 'core', 'math', 'params.js')).href); } catch { PARAMS = null; }
  } catch (e) { MATH_NOTE = `engine math core failed to load from ${dir}: ${String(e.message || e).slice(0, 120)}`; }
  return MATH;
}
const MW_GUESS_SKIP = new Set(['e', 'i', 'd']);
function guessVars(list) {
  const out = new Set();
  for (const l of list) {
    const s = String(l ?? '');
    for (const g of ['theta', 'alpha', 'beta']) if (s.includes(`\\${g}`)) out.add(g);
    for (const m of s.replace(/\\[a-zA-Z]+/g, ' ').matchAll(/[a-zA-Z]/g)) if (!MW_GUESS_SKIP.has(m[0])) out.add(m[0]);
  }
  return [...out];
}
// same options as the plugin's scoring (chain.js mathOpts): item vars, else guessed (C is an integration constant)
const SEG_RE = /(?<![A-Za-z\\{])([A-Z]{2,3})(?![A-Za-z}])/g;
const OPTS_OF = (guessVars) => (item, extra) => {
  // mirror of the plugin's chain.js mathOpts: geometry items get segment names as one symbol and positive unknowns
  const geo = item.topic === 'geometry';
  const segs = geo ? [...new Set(extra.flatMap((l) => [...String(l ?? '').matchAll(SEG_RE)].map((m) => m[1])))] : [];
  const rest = segs.length ? extra.map((l) => String(l ?? '').replace(SEG_RE, ' ')) : extra;
  const base = item.vars?.length ? item.vars : guessVars(rest).filter((v) => v !== 'C');
  const vars = [...new Set([...base, ...segs])];
  const o = { vars, samples: 8, seed: 7 };
  if (geo) { o.names = 'segments'; o.assume = { ...Object.fromEntries(vars.map((v) => [v, '>0'])), ...(item.assume || {}) }; }
  else if (item.assume) o.assume = item.assume;
  return o;
};
const mwOpts = OPTS_OF(guessVars);
function mwCheck(mode, a, b, opts) {
  const c = MATH.check;
  try { return (mode === 'upToConstant' ? c.upToConstant : mode === 'upToScalar' ? c.upToScalar : mode === 'onIntegers' ? c.onIntegers : c.equivalent)(a, b, opts) || { ok: false }; } catch (e) { return { ok: false, error: String(e.message || e) }; }
}
const relOf = (l) => /(?:<=|>=|\\le|\\ge|\\leq|\\geq|<|>|=)/.test(String(l));
const solvedForm = (l) => String(l).split(/\\lor|,/).every((t) => /^\s*(?:[a-zA-Z](?:_\{?\w+\}?)?|\\[a-z]+)\s*=/.test(t));
const asList = (a) => (Array.isArray(a) ? a.map(String) : String(a ?? '').split(/\s*[,;]\s*/)).map((x) => x.trim()).filter(Boolean);
// one math-workspace part: { ok, line? }; keyText for MISMATCH lines
function mwGrade(it, a) {
  const p = it.part, item = it.item;
  try {
    if (p.shape === 'expression') {
      const v = String(a ?? '').trim();
      const forms = Array.isArray(p.form) ? p.form : p.form ? [p.form] : [];
      const o = mwOpts(item, [v, p.answer]);
      for (const f of forms) { const r = MATH.form(p.answer, f, o); if (r && r.ok === false) return { ok: false, keyForm: `the key ${p.answer} is not in ${f} form (${r.reason || 'form check'})` }; }
      if (!v || !mwCheck(p.check, v, p.answer, o).ok) return { ok: false };
      for (const f of forms) { const r = MATH.form(v, f, o); if (r && r.ok === false) return { ok: false, note: `your answer is not in ${f} form` }; }
      return { ok: true };
    }
    if (p.shape === 'interval') return { ok: !!String(a ?? '').trim() && !!MATH.check.interval(String(a), p.answer, mwOpts(item, [])).ok };
    if (p.shape === 'solution-set') { const set = asList(a); return { ok: (!set.length && p.allowEmpty && !(p.answer || []).length) || (!!set.length && !!MATH.check.solutionSet(set, p.answer || [], mwOpts(item, [])).ok) }; }
    if (p.shape === 'slots') {
      const vals = a && typeof a === 'object' ? a : {};
      const bad = (p.slots || []).filter((sl) => { const v = String(vals[sl.id] ?? '').trim(); return !v || !mwCheck(sl.check || (sl.var ? 'onIntegers' : 'equivalent'), v, sl.answer, { ...mwOpts(item, [v, sl.answer]), var: sl.var || 'n' }).ok; });
      return bad.length ? { ok: false, note: `wrong or missing: ${bad.map((sl) => sl.id).join(', ')}` } : { ok: true };
    }
    if (p.shape === 'step-chain') {
      const line = String(a ?? '').trim(), g = p.goal || {};
      if (!line) return { ok: false };
      const o = mwOpts(item, [line, p.start]);
      if (g.latex) {
        if (/\\lor/.test(g.latex) || solvedForm(g.latex)) return { ok: solvedForm(line) && !!MATH.check.solutionSet(line, g.latex, o).ok };
        return { ok: !!MATH.check.equivalent(line, g.latex, o).ok && relOf(line) === relOf(g.latex) };
      }
      if (g.form === 'solved-for') return { ok: solvedForm(line) && !!MATH.check.solutionSet(line, g.solutions || [], o).ok };
      if (g.form) { const f = MATH.form(line, g.form, o); return { ok: !!f?.ok && (!g.equals || !!MATH.check.equivalent(line, g.equals, o).ok) }; }
    }
  } catch (e) { return { ok: false, note: `math core error: ${String(e.message || e).slice(0, 80)}` }; }
  return { ok: false };
}
function mwKey(p) {
  if (p.shape === 'slots') return JSON.stringify(Object.fromEntries((p.slots || []).map((sl) => [sl.id, sl.answer])));
  if (p.shape === 'solution-set') return JSON.stringify(p.answer || []);
  if (p.shape === 'step-chain') return p.goal?.latex || (p.goal?.solutions ? `${p.goal.var || 'x'} in ${JSON.stringify(p.goal.solutions)}` : `form ${p.goal?.form}`);
  return String(p.answer ?? '?');
}

// ---- plot-function: a small safe evaluator for targetFunction (never eval) ----
const FUNCS = { sin: Math.sin, cos: Math.cos, tan: Math.tan, sqrt: Math.sqrt, abs: Math.abs, log: Math.log, ln: Math.log, exp: Math.exp, log10: Math.log10 };
export function compileFx(src, { strict = false } = {}) {
  const toks = String(src).match(/\d+\.?\d*(?:e[+-]?\d+)?|\.\d+|[A-Za-z_]\w*|\*\*|[-+*/^(),]|\S/g) || [];
  let i = 0;
  const peek = () => toks[i], next = () => toks[i++];
  const fail = (m) => { throw new Error(`cannot read "${src}": ${m}`); };
  const atomStart = (t) => t !== undefined && (/^[\d.]/.test(t) || /^[A-Za-z_]/.test(t) || t === '(');
  function expr() { let a = term(); while (peek() === '+' || peek() === '-') { const op = next(), b = term(), l = a; a = op === '+' ? (x) => l(x) + b(x) : (x) => l(x) - b(x); } return a; }
  function term() { let a = unary(); for (;;) { const t = peek(); if (t === '*' || t === '/') { next(); const b = unary(), l = a; a = t === '*' ? (x) => l(x) * b(x) : (x) => l(x) / b(x); } else if (atomStart(t)) { if (strict) fail('implicit multiplication (write *)'); const b = power(), l = a; a = (x) => l(x) * b(x); } else return a; } }
  function unary() { if (peek() === '-') { next(); const a = unary(); return (x) => -a(x); } if (peek() === '+') { next(); return unary(); } return power(); }
  function power() { const b = atom(); if (peek() === '^' || peek() === '**') { next(); const e = unary(); return (x) => Math.pow(b(x), e(x)); } return b; }
  function atom() {
    const t = next();
    if (t === undefined) fail('ends early');
    if (/^[\d.]/.test(t)) { const v = Number(t); if (!Number.isFinite(v)) fail(`bad number ${t}`); return () => v; }
    if (t === '(') { const a = expr(); if (next() !== ')') fail('missing )'); return a; }
    if (t === 'x') return (x) => x;
    if (t === 'pi' || t === 'PI') return () => Math.PI;
    if (t === 'e') return () => Math.E;
    if (FUNCS[t]) { if (next() !== '(') fail(`${t} needs (`); const a = expr(); if (next() !== ')') fail('missing )'); const f = FUNCS[t]; return (x) => f(a(x)); }
    return fail(`unknown "${t}"`);
  }
  const f = expr();
  if (i < toks.length) fail(`unexpected "${toks[i]}"`);
  return f;
}
function plotGrade(it, a) {
  const tgt = it.fx, [lo, hi] = it.xDomain, step = it.snap || 1, tol = it.tol;
  const s = String(a ?? '').trim();
  const pts = [...s.matchAll(/\(\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*\)/g)].map((m) => [Number(m[1]), Number(m[2])]);
  if (pts.length) {
    if (pts.length < it.minPoints) return { ok: false, note: `plot at least ${it.minPoints} points` };
    const bad = pts.filter(([x, y]) => x < lo || x > hi || !(Math.abs(y - tgt(x)) <= tol + 1e-9));
    return bad.length ? { ok: false, note: `off the line: ${bad.map((p) => `(${p})`).join(' ')}` } : { ok: true };
  }
  let f; try { f = compileFx(s); } catch (e) { return { ok: false, note: e.message }; }
  for (let x = lo; x <= hi + 1e-9; x += step) { const y = tgt(x); if (Number.isFinite(y) && !(Math.abs(f(x) - y) <= 1e-6 * Math.max(1, Math.abs(y)))) return { ok: false }; }
  return { ok: true };
}

// One gradable item, or null. kind: mcq | ar | num | sj | seq | match. `ids` = the authored ids show shuffles (for the map).
function gradable(id, j) {
  const t = String(j.type || '');
  if (/^mcq-single/.test(t)) {
    const opts = j.options || [];
    return { id, t, kind: 'mcq', stem: en(j.stem), graph: j.graph, ids: opts.map((o) => o.id), text: Object.fromEntries(opts.map((o) => [o.id, en(o.text)])), key: j.correctOptionId || opts.find((o) => o.isCorrect)?.id };
  }
  if (/^assertion-reason/.test(t)) return { id, t, kind: 'ar', assertion: en(j.assertion), reason: en(j.reason), letters: j.optionSet === 'standard5' ? 'abcde' : 'abcd', key: j.correctOptionId };
  if (/^numeric-value/.test(t)) return { id, t, kind: 'num', stem: en(j.stem), graph: j.graph, unit: j.unit, key: j.expectedValue, tol: j.tolerance || 0 };
  if (/^statement-judgment/.test(t) && Array.isArray(j.statements)) return { id, t, kind: 'sj', stem: en(j.stem), ids: j.statements.map((s) => s.id), text: Object.fromEntries(j.statements.map((s) => [s.id, en(s.text)])), truth: Object.fromEntries(j.statements.map((s) => [s.id, !!s.isTrue])) };
  if (/^sequence-order/.test(t) && Array.isArray(j.items)) return { id, t, kind: 'seq', stem: en(j.stem), ids: j.items.map((s) => s.id), text: Object.fromEntries(j.items.map((s) => [s.id, en(s.text)])), order: j.correctOrder || [] };
  if (/^match-categorize/.test(t) && Array.isArray(j.chips) && Array.isArray(j.categories)) return { id, t, kind: 'match', stem: en(j.stem), ids: j.chips.map((c) => c.id), cats: j.categories.map((c) => c.id), text: Object.fromEntries(j.chips.map((c) => [c.id, en(c.text)])), catText: Object.fromEntries(j.categories.map((c) => [c.id, en(c.label || c.text)])), place: Object.fromEntries(j.chips.map((c) => [c.id, c.correctCategoryId])) };
  if (/^plot-function/.test(t) && j.targetFunction && Array.isArray(j.xDomain)) {
    let fx; try { fx = compileFx(j.targetFunction, { strict: true }); } catch { return null; }
    return { id, t, kind: 'plot', stem: en(j.stem), fx, key: j.targetFunction, xDomain: j.xDomain.map(Number), snap: Number(j.snapStep) || 1, tol: j.tolerance ?? 0.5, minPoints: j.minPoints ?? 3 };
  }
  return null;
}
// Every gradable item of one question file: math-workspace gives one per part (<id>#<part>), else gradable().
// Returns { items, hand } (hand: "<id> (<type>)" strings for show's "check by hand" list).
function gradablesOf(id, j) {
  // A parameterised item (params / {{a}}): solve one concrete instance (fixed seed), the way a learner sees it.
  if (/^math-workspace/.test(String(j.type || '')) && j.params && !j.instance) {
    if (!PARAMS) return { items: [], hand: [`${id} (parameterised math-workspace@1: ${MATH_NOTE || 'engine params.js not found'})`] };
    try { j = PARAMS.instantiate(j, 'blind-solve', 0).item; } catch (e) { return { items: [], hand: [`${id} (parameterised: ${String(e.message || e).slice(0, 80)})`] }; }
  }
  if (/^math-workspace/.test(String(j.type || '')) && Array.isArray(j.parts)) {
    const items = [], hand = [];
    j.parts.forEach((p, k) => {
      const pid = `${id}#${p.id}`;
      if (!MATH || !['expression', 'interval', 'solution-set', 'slots', 'step-chain'].includes(p.shape)) { hand.push(`${pid} (math-workspace@1 ${p.shape}${MATH ? '' : `: ${MATH_NOTE}`})`); return; }
      items.push({ id: pid, t: `${j.type} ${p.shape}`, kind: 'mw', item: j, part: p, stem: k === 0 ? en(j.stem) : '', label: en(p.label) });
    });
    return { items, hand };
  }
  const g = gradable(id, j);
  return g ? { items: [g], hand: [] } : { items: [], hand: [`${id} (${j.type || '?'})`] };
}

// The shown order of an item: { labels: [authored ids in shown order], cats?: [...] }.
const viewOf = (it) => ({ labels: it.ids ? shuffled(it.ids, `${it.id}`) : [], ...(it.cats ? { cats: shuffled(it.cats, `${it.id}#cats`) } : {}) });

function printItem(it, v) {
  console.log(`\n${it.id}  [${it.t}]`);
  if (it.kind === 'ar') {
    console.log(`Assertion (A): ${it.assertion}\nReason (R): ${it.reason}`);
    for (const l of it.letters) console.log(`  ${l}) ${AR_TEXT[l]}`);
    console.log('  answer: the letter a-' + it.letters.slice(-1));
    return;
  }
  if (it.stem) console.log(it.stem);
  if (it.graph) console.log(graphText(it.graph));
  if (it.kind === 'mw') {
    const p = it.part;
    if (it.label) console.log(`  part: ${it.label}`);
    const forms = Array.isArray(p.form) ? p.form : p.form ? [p.form] : [];
    if (p.shape === 'expression') console.log(`  answer: LaTeX${forms.length ? ` in ${forms.join(' + ')} form` : ''}`);
    if (p.shape === 'interval') console.log('  answer: interval notation LaTeX, e.g. "(-\\infty,2]"');
    if (p.shape === 'solution-set') console.log('  answer: every root, e.g. ["2","-3"] or "2, -3"');
    if (p.shape === 'step-chain') console.log(`  start: ${p.start}\n  answer: your final line (LaTeX)`);
    if (p.shape === 'slots') console.log(`  answer: {${(p.slots || []).map((sl) => `"${sl.id}": "LaTeX"`).join(', ')}}  (${(p.slots || []).map((sl) => `${sl.id} = ${en(sl.label) || sl.id}`).join('; ')})`);
    return;
  }
  if (it.kind === 'plot') console.log(`  x from ${it.xDomain[0]} to ${it.xDomain[1]}\n  answer: the function of x you would plot ("3*x - 2") or ${it.minPoints}+ points ("(0,1) (1,3) (2,5)")`);
  if (it.kind === 'mcq') { v.labels.forEach((oid, i) => console.log(`  ${LETTERS[i]}) ${it.text[oid]}`)); console.log('  answer: one label'); }
  if (it.kind === 'num') console.log(`  answer: a number${it.unit ? ` in ${it.unit}` : ''}`);
  if (it.kind === 'sj') { v.labels.forEach((sid, i) => console.log(`  ${i + 1}. ${it.text[sid]}`)); console.log(`  answer: T or F per statement, in this order (e.g. "${'TF'.repeat(v.labels.length).slice(0, v.labels.length)}")`); }
  if (it.kind === 'seq') { v.labels.forEach((sid, i) => console.log(`  ${LETTERS[i]}) ${it.text[sid]}`)); console.log('  answer: the labels from first to last (e.g. "' + LETTERS.slice(0, v.labels.length) + '")'); }
  if (it.kind === 'match') {
    console.log('  categories: ' + v.cats.map((c, i) => `${i + 1} = ${it.catText[c]}`).join('; '));
    v.labels.forEach((cid, i) => console.log(`  ${LETTERS[i]}) ${it.text[cid]}`));
    console.log('  answer: each label with its category number (e.g. "A1 B2 ...")');
  }
}

// A companion `graph` (mcq-single@2, numeric-value@1) as the student sees it: a text plot of each curve (*), the labelled
// points (o) and the axes; curve expressions are never printed (the student sees a line, not its equation).
export function graphText(g, W = 49, H = 19) {
  const [x0, x1] = (g.xDomain || [-5, 5]).map(Number), [y0, y1] = (g.yDomain || [-5, 5]).map(Number);
  if (!(x1 > x0 && y1 > y0)) return '  graph: (no readable xDomain / yDomain: open the file after you answer)';
  const grid = Array.from({ length: H }, () => Array(W).fill(' '));
  const col = (x) => Math.round(((x - x0) / (x1 - x0)) * (W - 1)), row = (y) => Math.round(((y1 - y) / (y1 - y0)) * (H - 1));
  const put = (c, r, ch) => { if (c >= 0 && c < W && r >= 0 && r < H) grid[r][c] = ch; };
  if (y0 <= 0 && y1 >= 0) for (let c = 0; c < W; c++) put(c, row(0), '-');
  if (x0 <= 0 && x1 >= 0) for (let r = 0; r < H; r++) put(col(0), r, '|');
  if (x0 <= 0 && x1 >= 0 && y0 <= 0 && y1 >= 0) put(col(0), row(0), '+');
  const notes = [];
  for (const [k, f] of (g.functions || []).entries()) {
    let fx; try { fx = compileFx(f.expression || f.expr || ''); } catch { notes.push(`curve ${f.label || k + 1}: cannot draw it here, open the file after you answer`); continue; }
    for (let c = 0; c < W * 4; c++) { const x = x0 + ((x1 - x0) * c) / (W * 4 - 1), y = fx(x); if (Number.isFinite(y) && y >= y0 && y <= y1) put(col(x), row(y), '*'); }
    notes.push(`curve ${f.label || k + 1} (*)`);
  }
  for (const p of g.points || []) { put(col(Number(p.x)), row(Number(p.y)), 'o'); notes.push(`point ${p.label || ''} at (${p.x}, ${p.y})`.replace('point  at', 'point at')); }
  const lines = grid.map((r) => `  ${r.join('').replace(/\s+$/, '')}`);
  return [`  graph (as drawn): x ${x0} to ${x1}${g.xLabel ? ` (${g.xLabel})` : ''}, y ${y0} to ${y1}${g.yLabel ? ` (${g.yLabel})` : ''}`, ...lines, `  ${notes.join('; ')}`].join('\n');
}

// Key in the shown labels, from the map show wrote.
function keyLabel(it, v) {
  if (it.kind === 'mcq') return LETTERS[v.labels.indexOf(it.key)] || '?';
  if (it.kind === 'ar') return String(it.key);
  if (it.kind === 'num') return it.key;
  if (it.kind === 'mw') return mwKey(it.part);
  if (it.kind === 'plot') return it.key;
  if (it.kind === 'sj') return v.labels.map((s) => (it.truth[s] ? 'T' : 'F')).join('');
  if (it.kind === 'seq') return it.order.map((s) => LETTERS[v.labels.indexOf(s)] || '?').join('');
  if (it.kind === 'match') return v.labels.map((c, i) => `${LETTERS[i]}${v.cats.indexOf(it.place[c]) + 1}`).join(' ');
  return '?';
}
function normAnswer(it, a) {
  if (it.kind === 'num') return a;
  if (it.kind === 'sj') return (Array.isArray(a) ? a.map((x) => (x === true || /^t/i.test(String(x)) ? 'T' : 'F')).join('') : String(a).toUpperCase().replace(/TRUE/g, 'T').replace(/FALSE/g, 'F').replace(/[^TF]/g, ''));
  if (it.kind === 'seq') return (Array.isArray(a) ? a.join('') : String(a)).toUpperCase().replace(/[^A-Z]/g, '');
  if (it.kind === 'match') {
    const pairs = a && typeof a === 'object' && !Array.isArray(a) ? Object.entries(a).map(([k, x]) => [String(k).toUpperCase(), Number(x)]) : [...String(a).toUpperCase().matchAll(/([A-Z])\s*[:=-]?\s*(\d+)/g)].map((m) => [m[1], Number(m[2])]);
    return pairs.sort(([x], [y]) => x.localeCompare(y)).map(([k, x]) => `${k}${x}`).join(' ');
  }
  if (it.kind === 'ar') return String(a).trim().toLowerCase().replace(/[^a-e]/g, '');
  return String(a).trim().toUpperCase().replace(/[^A-Z]/g, '');
}
function agrees(it, v, a) {
  if (it.kind === 'mw') return mwGrade(it, a).ok;
  if (it.kind === 'plot') return plotGrade(it, a).ok;
  if (it.kind === 'num') return a !== '' && a !== null && Number.isFinite(Number(a)) && Math.abs(Number(a) - Number(it.key)) <= it.tol + 1e-9;
  return normAnswer(it, a) === String(keyLabel(it, v));
}
// Stale map: the authored ids changed since show (an option added, renamed or removed).
function sameIds(it, v) {
  const s = (x) => [...(x || [])].sort().join('\u0000');
  return s(it.ids) === s(v.labels) && (!it.cats || s(it.cats) === s(v.cats));
}

function saveMap(qid, items) {
  fs.mkdirSync(scratch, { recursive: true });
  fs.writeFileSync(mapFile(qid), `${JSON.stringify({ question: qid, note: 'written by blind-solve show; read by grade. Not for the solver.', items: Object.fromEntries(items.map((it) => [it.id, viewOf(it)])) }, null, 1)}\n`);
}
function loadMap(qid) { try { return JSON.parse(fs.readFileSync(mapFile(qid), 'utf8')).items || {}; } catch { return null; } }

function loadAnswers() {
  const raw = A.val('answers') || '';
  try { return JSON.parse(raw.startsWith('@') ? fs.readFileSync(raw.slice(1), 'utf8') : raw); } catch { console.error('--answers must be JSON or @file.json'); process.exit(2); }
}
const fmt = (x) => (typeof x === 'object' ? JSON.stringify(x) : String(x));

// grade one item against the map: { ok, line }
function gradeItem(it, map, ans) {
  if (!(it.id in ans)) return { ok: false, missing: true, line: `MISSING ${it.id}` };
  const unlabelled = ['ar', 'num', 'mw', 'plot'].includes(it.kind);
  const v = unlabelled ? { labels: [] } : map?.[it.id];
  if (!v) return { ok: false, missing: true, line: `NO MAP ${it.id}: run show for it first (grade reads the labels show printed)` };
  if (it.kind === 'mw' || it.kind === 'plot') {
    const r = it.kind === 'mw' ? mwGrade(it, ans[it.id]) : plotGrade(it, ans[it.id]);
    if (r.keyForm) return { ok: false, line: `KEY-FORM ${it.id}: ${r.keyForm}` };
    if (r.ok) return { ok: true };
    return { ok: false, line: `MISMATCH ${it.id}: you answered ${fmt(ans[it.id])}; the key says ${keyLabel(it, v)}${r.note ? ` (${r.note})` : ''}` };
  }
  if (!unlabelled && !sameIds(it, v)) return { ok: false, missing: true, line: `STALE ${it.id}: its choices changed since show; run show again and re-answer it` };
  if (agrees(it, v, ans[it.id])) return { ok: true };
  return { ok: false, line: `MISMATCH ${it.id}: you answered ${fmt(ans[it.id])}; the key says ${keyLabel(it, v)}` };
}

async function lesson() {
  const L = (A.val('lesson') || '').toUpperCase();
  if (!B || !L || !['show', 'grade'].includes(cmd)) { console.error(`usage: ${USAGE}`); process.exit(2); }
  const lf = lessonFiles(B).find((f) => lessonCodeOf(f) === L);
  if (!lf) { console.error(`no lesson ${L}`); process.exit(2); }
  const qs = [], skipped = [];
  const only = A.val('ids') ? new Set(String(A.val('ids')).split(',').map((x) => x.trim()).filter(Boolean)) : null;
  const all = lessonItems(B, lf).map((it) => { try { return { it, j: JSON.parse(fs.readFileSync(it.file, 'utf8')) }; } catch { return null; } }).filter(Boolean)
    .filter(({ it, j }) => !only || only.has(j.id || it.id));
  // decision-problem@1 (P-136): blind text + outcome() check, apart from the other types
  const dps = all.filter(({ j }) => isDp(j));
  const files = all.filter(({ j }) => !isDp(j));
  if (files.some(({ j }) => /^math-workspace/.test(j.type || ''))) await loadMathCore();
  for (const { it, j } of files) {
    if (!/^(mcq|numeric|fill|assertion|match|semantic|comprehension|statement|sequence|math-workspace|plot)/.test(j.type || '') && !j.stem) continue;
    const g = gradablesOf(j.id || it.id, j);
    g.items.forEach((x) => qs.push({ ...x, n: it.index + 1 }));
    if (j.stem || j.type) skipped.push(...g.hand.map((h) => h.replace(/ \(\?\)$/, ` (${j.type})`)));
  }
  if (cmd === 'show') {
    for (const q of qs) { const v = viewOf(q); saveMap(q.id.split('#')[0], qs.filter((x) => x.id.split('#')[0] === q.id.split('#')[0])); printItem(q, v); }
    let dpe = null;
    if (dps.length) { try { dpe = (await (await import('../validators/thinking-lint.mjs')).loadTeachQuill(A.val('engine') ? [A.val('engine')] : [])).T?.decisionPath || null; } catch { /* plain fallback in blindText */ } }
    const blind = dps.map(({ j }) => blindText(j, dpe)).join('\n\n');
    if (blind) console.log(`\n${blind}`);
    if (blind && A.val('out')) { fs.writeFileSync(A.val('out'), `${blind}\n`); console.log(`\nblind text written to ${A.val('out')}`); }
    console.log(`\n${qs.length + dps.length} question(s) to solve${skipped.length ? `; skipped (check by hand): ${skipped.join(', ')}` : ''}`);
    return;
  }
  const ans = loadAnswers();
  let bad = 0, missing = 0, dpTotal = 0;
  if (dps.length) {
    const tl = await import('../validators/thinking-lint.mjs');
    const { T } = await tl.loadTeachQuill(A.val('engine') ? [A.val('engine')] : []);
    for (const { it, j } of dps) {
      const sc = T?.decisionPath ? await tl.loadSceneClass(j, T, it.file) : { cls: null, note: 'engine decisionPath.js not found (pass --engine)' };
      if (!sc.cls || typeof sc.cls.outcome !== 'function') { console.log(`NO OUTCOME ${j.id}: ${sc.note || 'scene has no static outcome()'}`); missing++; continue; }
      const r = gradeDp(j, (q) => sc.cls.outcome(q), T.decisionPath, ans);
      for (const l of r.lines) console.log(l);
      bad += r.bad; missing += r.missing; dpTotal += r.total;
    }
  }
  for (const q of qs) {
    const r = gradeItem(q, loadMap(q.id.split('#')[0]), ans);
    if (r.ok) continue;
    console.log(r.line);
    if (r.missing) { missing++; continue; }
    bad++;
    addNote(B, { scope: `${L}S${String(q.n).padStart(2, '0')}`, kind: 'fact', source: 'model', text: `Blind solve disagrees with the answer key of ${q.id}: ${r.line.replace(/^MISMATCH \S+: /, '')}. Check the stem, the choices and the key.` });
  }
  const n = qs.length + dpTotal;
  console.log(`${bad || missing ? 'FAIL' : 'PASS'} - ${n - bad - missing}/${n} agree, ${bad} mismatch(es) (notes filed for non-decision-problem items), ${missing} unanswered or not shown`);
  process.exit(bad || missing ? 1 : 0);
}

// "<id>: text; <id>: text" -> { id: text }; a note may itself hold ";" (it is split only before "<id>:" of an id in --ids)
function idNotes(flag, ids) {
  const out = {};
  const ftext = String(A.val(flag) || '').trim();
  if (!ftext) return out;
  const esc = ids.map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const heads = [...ftext.matchAll(new RegExp(`(?:^|;\\s*)(${esc})\\s*:`, 'g'))];
  if (!heads.length || heads[0].index !== 0) { console.error(`--${flag}: "${ftext}" must be "<id>: text; <id>: ..." for ids in --ids`); process.exit(2); }
  heads.forEach((m, i) => { out[m[1]] = ftext.slice(m.index + m[0].length, i + 1 < heads.length ? heads[i + 1].index : undefined).trim(); });
  return out;
}
const NO_SRC = /^\s*(none|n\/?a|-|\?|unsupported|unknown|not found)?\s*$/i;

// The bank's question ids: the bank index entries under questions/bank/, else every questions/bank/*.json (P-018:
// `verified` with no --ids checks the whole bank).
function wholeBank() {
  const bdir = path.join(B, 'banks'), qdir = path.join(B, 'questions', 'bank');
  const refs = (fs.existsSync(bdir) ? fs.readdirSync(bdir).filter((n) => n.endsWith('.json')) : []).flatMap((n) => { try { return JSON.parse(fs.readFileSync(path.join(bdir, n), 'utf8')).questions || []; } catch { return []; } })
    .map((e) => String(e?.ref || '')).filter((r) => /(^|\/)questions\/bank\/[^/]+\.json$/.test(r)).map((r) => path.basename(r, '.json'));
  return refs.length ? [...new Set(refs)] : (fs.existsSync(qdir) ? fs.readdirSync(qdir).filter((n) => n.endsWith('.json')).sort().map((n) => n.replace(/\.json$/, '')) : []);
}

async function bank() {
  let ids = String(A.val('ids') || '').split(',').map((x) => x.trim()).filter(Boolean);
  if (!ids.length && cmd === 'verified' && B) ids = wholeBank();
  if (!B || !ids.length || !['show', 'grade', 'mark', 'restamp', 'verified', 'reopen'].includes(cmd)) { console.error(`usage: ${USAGE}${cmd === 'verified' && B ? ' (no bank questions found)' : ''}`); process.exit(2); }
  const okDir = path.join(scratch, 'blind-solve');
  const okFile = (id) => path.join(okDir, `${id}.ok`);
  if (cmd === 'reopen') {
    const why = String(A.val('why') || '').trim();
    if (why.length < 10) { console.error('reopen needs --why "<which key is wrong and why>"'); process.exit(2); }
    const plan = fs.existsSync(path.join(B, 'BANK-PLAN.md')) ? fs.readFileSync(path.join(B, 'BANK-PLAN.md'), 'utf8') : '';
    const li = plan.search(/^##\s*Question list\b/im);
    const lines = [...(li >= 0 ? plan.slice(li) : '').matchAll(/^-\s*(\S+)\s*[\u2014\u2013-]\s*(\S+)\s*[\u2014\u2013-]\s*(\S+)\s*[\u2014\u2013-]\s*(?:easy|medium|hard|olympiad)\b/gm)].map((m) => ({ id: m[1], topic: m[3] }));
    const topics = new Set(lines.filter((l) => ids.includes(l.id)).map((l) => l.topic));
    const all = [...new Set([...ids, ...lines.filter((l) => topics.has(l.topic)).map((l) => l.id)])].filter((id) => fs.existsSync(questionFile(B, id)));
    for (const id of all) { appendMark(B, id, 'REOPEN', `${ids.includes(id) ? 'wrong key' : `batch of ${ids.join(',')}`}: ${why}`); try { fs.rmSync(okFile(id)); } catch { /* none */ } }
    console.log(`reopened ${all.length}: ${all.join(', ')} (B2-verify checks them again)`);
    return;
  }

  // per question id: gradable items, hand-check items, passage
  const Q = {};
  const raw = {};
  for (const id of ids) { try { raw[id] = JSON.parse(fs.readFileSync(questionFile(B, id), 'utf8')); } catch { raw[id] = null; } }
  if (Object.values(raw).some((j) => j && (/^math-workspace/.test(j.type || '') || (j.items || []).some((it) => /^math-workspace/.test(it?.question?.type || ''))))) await loadMathCore();
  for (const id of ids) {
    const f = questionFile(B, id);
    const j = raw[id];
    if (!j) { Q[id] = { missing: true, items: [], hand: [] }; continue; }
    const q = { file: f, j, items: [], hand: [], passage: null };
    if (/^comprehension-set/.test(String(j.type || '')) && Array.isArray(j.items)) {
      q.passage = [en(j.passageTitle), en(j.passage)].filter(Boolean).join('\n');
      for (const it of j.items) {
        if (!it.question) { q.hand.push(`${id}#${it.id} (?)`); continue; }
        const g = gradablesOf(`${id}#${it.id}`, it.question);
        q.items.push(...g.items); q.hand.push(...g.hand);
      }
    } else {
      const g = gradablesOf(id, j);
      q.items.push(...g.items); q.hand.push(...g.hand);
    }
    Q[id] = q;
  }
  const missingIds = ids.filter((id) => Q[id].missing);
  if (missingIds.length && cmd !== 'verified') { console.error(`no question file for: ${missingIds.map((id) => rel(questionFile(B, id))).join(', ')}`); process.exit(2); }

  if (cmd === 'show') {
    for (const id of ids) {
      const q = Q[id];
      if (q.passage) console.log(`\n=== ${id} passage ===\n${q.passage}`);
      saveMap(id, q.items);
      for (const it of q.items) printItem(it, viewOf(it));
    }
    const n = ids.reduce((s, id) => s + Q[id].items.length, 0);
    const hand = ids.flatMap((id) => Q[id].hand);
    console.log(`\n${n} item(s) to solve${hand.length ? `; check by hand (open the file; mark needs --hand "<id>: what you checked"): ${hand.join(', ')}` : ''}`);
    return;
  }

  if (cmd === 'grade') {
    const ans = loadAnswers();
    const src = ans && typeof ans._src === 'object' ? ans._src : {};
    let bad = 0, missing = 0, n = 0;
    const noSrc = [];
    fs.mkdirSync(okDir, { recursive: true });
    for (const id of ids) {
      let ok = true;
      const map = loadMap(id);
      const cites = {};
      for (const it of Q[id].items) {
        n++;
        const r = gradeItem(it, map, ans);
        if (!r.ok) { ok = false; console.log(r.line); if (r.missing) missing++; else bad++; continue; }
        const s = src[it.id] ?? src[id];
        if (typeof s !== 'string' || NO_SRC.test(s)) noSrc.push(it.id);
        else {
          cites[it.id] = s.replace(/\s+/g, ' ').trim().slice(0, 240);
          const why = cites[it.id].split(/;\s+(?=\S+:\d)/).map((one) => checkSrc(B, repo, one, JSON.stringify(Q[id].j))).find(Boolean);
          if (why) console.log(`SRC ${it.id}: ${why} (mark will refuse it)`);
        }
      }
      if (ok) fs.writeFileSync(okFile(id), `${fileSha(Q[id].file)}\n${JSON.stringify(cites)}\n`);
      else fs.rmSync(okFile(id), { force: true });
    }
    console.log(`${bad || missing ? 'FAIL' : 'PASS'} - ${n - bad - missing}/${n} agree, ${bad} mismatch(es), ${missing} unanswered or not shown. A mismatch: re-derive it, fix the key or your answer, grade again.`);
    if (noSrc.length) console.log(`no _src for: ${noSrc.join(', ')}. mark refuses these: add "_src": { "<item id>": "<source file>:<line> <what it says>" } to the answers file and grade again (a key no chapter line states, such as pure arithmetic: mark --hand "<id>: how you checked it"); a key the source does not support is fixed or left unmarked.`);
    process.exit(bad || missing ? 1 : 0);
  }

  if (cmd === 'mark') {
    const fixed = idNotes('fixed', ids);
    const handNotes = idNotes('hand', ids);
    const refused = [];
    for (const id of ids) {
      const q = Q[id];
      let cites = {};
      if (q.items.length) {
        const ok = fs.existsSync(okFile(id)) ? fs.readFileSync(okFile(id), 'utf8').split('\n') : [];
        if (!shaMatches(ok[0]?.trim(), q.file)) { refused.push(`${id}: no passing grade since its last edit (run grade again)`); continue; }
        try { cites = JSON.parse(ok[1] || '{}'); } catch { cites = {}; }
        const lack = q.items.map((it) => it.id).filter((x) => !cites[x]);
        // a gradable key no chapter line states (pure arithmetic, a puzzle): a specific --hand note stands in for its _src
        const handFor = lack.length && handNotes[id] ? handNoteProblem(handNotes[id]) : 'none';
        if (lack.length && handFor) { refused.push(`${id}: no _src for ${lack.join(', ')} (the source line that supports each key; add it to the answers file and grade again${handNotes[id] ? `; --hand note ${handFor}` : ', or, for a key no chapter line states, a --hand note that says how you checked it'})`); continue; }
        // each cite must hold: file:line exists and is not blank, its words are there (+-3 lines), no working of the item's own
        const itemText = JSON.stringify(q.j);
        const badSrc = Object.entries(cites).map(([k, c]) => [k, c.split(/;\s+(?=\S+:\d)/).map((one) => checkSrc(B, repo, one, itemText)).find(Boolean)]).filter(([, why]) => why);
        if (badSrc.length) { refused.push(`${id}: _src does not hold: ${badSrc.map(([k, why]) => `${k} ${why}`).join('; ')} (cite the chapter line that says it, in its own words; grade again)`); continue; }
      }
      // a --hand note on any id is checked (P-018: allowed on every type, never boilerplate)
      const hp = q.hand.length || handNotes[id] ? handNoteProblem(handNotes[id]) : null;
      if (hp) { refused.push(`${id}: ${q.hand.length ? q.hand.join(', ') : 'its --hand note'} checked by hand: --hand note ${hp}: say what you checked, e.g. "${id}: key matches source.txt:41; rubric accepted words cover the model answer; level3 blanks"`); continue; }
      const ref = q.j?.explanationSlide?.blockRef || (typeof q.j?.explanationSlide === 'string' ? q.j.explanationSlide : null);
      const files = [q.file, ...(ref && fs.existsSync(path.join(B, ref)) ? [path.join(B, ref)] : [])];
      const v = path.join(repo, 'validators', 'validate.mjs');
      if (fs.existsSync(v)) {
        const r = spawnSync(process.execPath, [v, ...files], { cwd: repo, encoding: 'utf8' });
        if (r.status !== 0) { refused.push(`${id}: validate.mjs fails (${(r.stdout + r.stderr).split('\n').filter((l) => /error|fail/i.test(l)).slice(0, 2).join(' | ')})`); continue; }
      }
      const parts = [fixed[id], handNotes[id] ? `hand: ${handNotes[id]}` : '', Object.keys(cites).length ? `src: ${Object.entries(cites).map(([k, s]) => `${k.replace(`${id}#`, '#')} ${s}`).join('; ')}` : ''].filter(Boolean);
      appendMark(B, id, fixed[id] ? 'FIXED' : 'PASS', parts.join(' | '));
      console.log(`marked ${id} ${fixed[id] ? 'FIXED' : 'PASS'}${q.hand.length ? ' (hand-checked parts noted)' : ''}`);
    }
    if (refused.length) { console.log(`NOT marked:\n  ${refused.join('\n  ')}`); process.exit(1); }
    // P-083: the verified check for these ids in the same call (one step fewer for the verifier)
    const led = readVerifyLedger(B);
    const notV = ids.filter((id) => !isVerified(B, id, led));
    console.log(`marked ${ids.length} in ${rel(path.join(B, VERIFY_FILE))}; verified: ${notV.length ? `FAIL - not verified: ${notV.join(', ')}` : `PASS - ${ids.length} verified`}`);
    if (notV.length) process.exit(1);
    return;
  }

  if (cmd === 'restamp') {
    const ledger = readVerifyLedger(B);
    if (A.has('meta-only')) {
      const why = A.val('meta-only') || '';
      const r = ids.map((id) => `${id}:${restampMetaOnly(B, id, why, A.val('baseline') ? path.resolve(A.val('baseline')) : null, ledger)}`);
      console.log(r.join('\n'));
      process.exit(r.some((x) => /:refused/.test(x)) ? 1 : 0);
    }
    const r = ids.map((id) => `${id}:${restamp(B, id, ledger)}`);
    console.log(r.join(' '));
    return;
  }

  // verified
  const ledger = readVerifyLedger(B);
  const not = ids.filter((id) => !isVerified(B, id, ledger)).map((id) => `${id}${Q[id].missing ? ' (no file)' : ledger[id] ? ' (edited after its mark)' : ' (not marked)'}`);
  console.log(not.length ? `FAIL - not verified: ${not.join(', ')}` : `PASS - ${ids.length} verified`);
  process.exit(not.length ? 1 : 0);
}

if (A.has('bank')) await bank();
else await lesson();
