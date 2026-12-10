#!/usr/bin/env node
// mw-lint - checks on math-workspace@1 items that validate.mjs's shape check does not make (read only; writes nothing).
//
//   node validators/mw-lint.mjs <file|dir> [...]          every question JSON under the paths (a bank's items[].question too)
//   node validators/mw-lint.mjs --bundle <id|dir>         a whole bundle
//   [--engine <coauthor checkout>] [--no-engine] [--verbose]
// Exit 1 on any FAIL, else 0. The last line is the summary: MW-LINT: <PASS|FAIL> fail=<flagged items> warn=<rules hit>
// (<rule> <flagged items>, ...), the same shape as bank-lint.
// The rules marked (core) run the engine's math core (src/core/math), found via --engine, $COAUTHOR_ENGINE,
// or a coauthor checkout next to or above the kit. Not found (or --no-engine): a note: line and
// only the structural rules run. validate.mjs runs the same rules on each math-workspace question file.
//
// FAIL (fix the question file):
//   key-form            a key that fails its own form rule: expression answer vs `form`; step-chain last model line vs
//                       goal.form (core)
//   model-not-full      a step-chain modelSolution the plugin's static scorer does not mark fully correct (an unparsable line such
//                       as \ldots, a step the checker calls invalid, a goal never reached) (core + plugin)
//   mistake-shape       a `mistakes` entry that cannot match: not exactly one of latex / value, no why.en, a `slot` that is
//                       not a slot (or on a non-slots part), a `side` that is not lhs/rhs (or on a non-two-sided part), or
//                       `mistakes` on an interval part (not supported)
//   mistake-unmatchable a mistake the core cannot parse, or whose kind (relation vs expression) differs from what the
//                       part's lines are, so it can never match (core)
//   mistake-is-answer   a mistake equivalent to the answer, the goal, or the last model line (core)
//   prefill-range       prefill not a whole number 0 .. model length - 1, or no modelSolution to prefill from
//   given-range         `given` with as many lines as the model chain or more: nothing left for the student to type
//   given-chain         `given` lines that are not a valid chain from start (core)
//   topic-unknown       item topic not a keypad topic
//   equation-input      equation-input@1 anywhere (banned: use a math-workspace `expression` part)
//   mistake-id-unknown  a mistake `mistakeId` that is not in docs/math-mistakes.json (the shared, provisional taxonomy)
//   thinking-shape      item `confidence` / `findError` not true/false, or a part `scrubber` that is not true or
//                       { var?, range: [min, max], step > 0, at? } (Q-135b)
// WARN (fix, or say in one log line why it stays):
//   mistake-is-model    a mistake equivalent to a non-final model line: the student is told "wrong" on a line the chain accepts (core)
//   mistake-dup         two mistakes of one part that match the same lines: the later one never shows (core)
//   prefill-shape       prefill / given on a part that is not step-chain (ignored); or both given and prefill (given wins)
//   mistake-id-missing  a mistake with no `mistakeId`: it still shows its note but feeds no mistake signal or data
//                       (a FAIL on the items of a NEW bank, see tools/staged-generation/lib/newBank.mjs; WARN elsewhere)
//   goal-early          a non-final step-chain model line the plugin already takes as the goal (P-085, QUEUE 1893) (core + plugin)
//   (S3, all FAIL) plan-shape / estimate-shape / estimate-target / selfcheck-shape   item `plan` (tools 2-6, need among them), `estimate`
//                       (sign|size|range, target works out) and `selfCheck` fields (Q-135b S3)
//   construct-shape / construct-expr / construct-unsatisfiable / construct-twist-unreachable   `construct` part: fields,
//                       predicates (evalExpr strings), a build that meets them exists, the twist is reachable (core)
//   bug-hunt-shape / bug-not-a-slip / bug-other-slip / bug-fix-wrong   `bug-hunt` part: one real slip at `bad`, the
//                       other lines follow, `fix` follows from the line before (core)
//   table-shape / table-all-blank   `table` part (worksheet): cols/rows/cells shape, unique ids, >=1 fillable cell; all-blank WARN
//   dp-shape            (P-108) `dp` not a whole number 0-10, or on a part / slot / cell that ignores it (dp works on
//                       step-chain and expression parts, a slot, a table cell; rule: engine src/core/math/rounding.js)
//   whatif-*            turn.grid (P-085): grid shape, levers set known params, outputs read params / derives,
//                       FAIL whatif-param-unknown / whatif-output-unknown; WARN whatif-dead (every lever, every
//                       draw: all "same"), whatif-nan (an output with no value); mode-none WARN: a mode() derive is NaN
//   steps-* / stepplan-* / complete-*   (P-085) step-chain modelSteps / orderGroups / stepPlan / complete:
//                       FAIL steps-length (modelSteps length = modelSolution length), steps-shape, steps-groups (ids known,
//                       2+, next to each other), stepplan-steps (no modelSteps), stepplan-decoys (> 2, a decoy id or
//                       label that is a real step), complete-short (complete needs 3+ model lines), complete-shape;
//                       WARN stepplan-ask (no orderAsk: the generic ask shows), complete-given (given / prefill ignored
//                       in a lesson), stepplan-belt (stepPlan + plan: the step plan replaces the tool belt). A stepPlan
//                       counts as one feature for thinking-load (a turn.grid is the turn's one feature).
//   reason-shape / leads-shape   step-chain `reasons` (key steps only, one right option) and wrong-move `leadsTo`
// WARN extras (S3): thinking-load (plan + estimate on one item, or more than two of plan, estimate, selfCheck, confidence,
//                       findError, turn, a part scrubber; reasons and moves are light and never counted), plan-big (> 6 tools),
//                       plan-asks, reason-many (a reason chip belongs at every key step; WARN only when two reasons share
//                       a step, or a part has more reasons than modelSolution steps), construct-show, bug-why
//   moves-missing       a step-chain / two-sided step the learner writes (from given / prefill on; two-sided: the left side)
//                       with no non-empty moves[k]; with no modelSolution, only when the part has no moves row at all
//   moves-thin          such a step with exactly 1 choice (a choice of one is not a choice)
//                       Both are skipped on a sober item (mode assess, or a bank item: opts.sober, see isBankPath), except that
//                       moves-missing (WARN) runs on bank items (opts.bankMode, P-114); at most one
//                       finding per rule per part, the message lists the k values. Never FAIL.
//   thinking-noop       `findError` on an item with no step-chain / two-sided part, or `scrubber` on a part that is not
//                       step-chain: nothing happens
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Keypad topics: lib/keypad.js of the engine (TOPIC_LABEL). Kept in step by test-mw-lint when the engine is present.
export const TOPICS = ['algebra', 'quadratics', 'trig', 'progressions', 'binomial', 'calculus', 'matrices', 'vectors', 'inequalities', 'coordinate', 'stats', 'logarithms', 'mensuration', 'geometry', 'sets', 'logic'];

const HERE = path.dirname(fileURLToPath(import.meta.url));
const KIT_ROOT = path.resolve(HERE, '..');
// The shared mistake taxonomy (provisional): docs/math-mistakes.json. Empty set = file missing: the id rule is skipped.
export const MISTAKE_IDS = (() => { try { return new Set(JSON.parse(fs.readFileSync(path.join(KIT_ROOT, 'docs', 'math-mistakes.json'), 'utf8')).ids.map((x) => x.id)); } catch { return new Set(); } })();
const SKIP_VARS = new Set(['e', 'i', 'd']);
const REL = /(?:<=|>=|\\le|\\ge|\\leq|\\geq|<|>|=)/;
const isRel = (l) => REL.test(String(l));
// "x=2 \\lor x=3": every term is var = something (a finished answer, not a mid-chain line)
const solvedForm = (l) => String(l).split(/\\lor|,/).every((t) => /^\s*(?:[a-zA-Z](?:_\{?\w+\}?)?|\\[a-z]+)\s*=/.test(t));
const str = (v) => (typeof v === 'string' ? v : v == null ? '' : String(v));
const enOf = (x) => (x && typeof x === 'object' ? x.en : x) ?? '';

function guessVars(list) {
  const out = new Set();
  for (const l of list) {
    const s = str(l);
    for (const g of ['theta', 'alpha', 'beta']) if (s.includes(`\\${g}`)) out.add(g);
    for (const m of s.replace(/\\[a-zA-Z]+/g, ' ').matchAll(/[a-zA-Z]/g)) if (!SKIP_VARS.has(m[0])) out.add(m[0]);
  }
  return [...out];
}
// same options as the plugin's scoring: item vars, else guessed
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
const optsOf = OPTS_OF(guessVars);

// The plugin's static scorer, set by loadMathCore when the plugin is next to the core (null: the model-scores-full rule is skipped).
let SCORER = null;
// The plugin's goalReached (lib/chain.js), loaded with the scorer (null: the goal-early rule is skipped).
let GOAL = null;
/** Loads the plugin scorer from an engine checkout through a resolve hook (the plugin libs use browser import-map specifiers). */
async function loadScorer(dir) {
  try {
    const { register } = await import('node:module');
    const root = pathToFileURL(dir + path.sep).href;
    const code = `const R=${JSON.stringify(root)};export async function resolve(s,c,n){if(s.startsWith('core/'))return n(new URL('src/'+s,R).href,c);if(s==='vendor/compute-engine.js')return n(new URL(s,R).href,c);if(s==='lit')return n(new URL('vendor/lit.js',R).href,c);return n(s,c);}`;
    register('data:text/javascript,' + encodeURIComponent(code));
    const lib = path.join(dir, 'src', 'plugins', 'questions', 'math-workspace', 'v1', 'lib');
    const api = await import(pathToFileURL(path.join(lib, 'mathApi.js')).href);
    await api.loadMathApi();
    if (api.usingFallback && api.usingFallback()) return null;
    try { GOAL = (await import(pathToFileURL(path.join(lib, 'chain.js')).href)).goalReached || null; } catch { GOAL = null; }
    return (await import(pathToFileURL(path.join(lib, 'scoring.js')).href)).scoreItem;
  } catch { return null; }
}

/** The engine's math core, or { M: null, note }. dirs: extra checkouts to try first. */
export async function loadMathCore(dirs = []) {
  // COAUTHOR_ENGINE=none turns the lookup off (tests: the engine is "absent")
  if (process.env.COAUTHOR_ENGINE === 'none') return { M: null, note: 'engine math core not found (COAUTHOR_ENGINE=none): core rules skipped' };
  const c = [...dirs, process.env.COAUTHOR_ENGINE];
  for (const base of [KIT_ROOT, process.cwd()]) for (let d = path.resolve(base), k = 0; k < 4; k++, d = path.dirname(d)) c.push(d, path.join(d, 'coauthor'));
  const dir = [...new Set(c.filter(Boolean).map((d) => path.resolve(d)))].find((d) => fs.existsSync(path.join(d, 'src', 'core', 'math', 'index.js')) && fs.existsSync(path.join(d, 'vendor', 'compute-engine.js')));
  if (!dir) return { M: null, note: 'engine math core not found (pass --engine <coauthor checkout> or set COAUTHOR_ENGINE): core rules skipped' };
  try {
    const m = await import(pathToFileURL(path.join(dir, 'src', 'core', 'math', 'index.js')).href);
    const { ComputeEngine } = await import(pathToFileURL(path.join(dir, 'vendor', 'compute-engine.js')).href);
    await m.loadMath({ ComputeEngine });
    let P = null; try { P = await import(pathToFileURL(path.join(dir, 'src', 'core', 'math', 'params.js')).href); } catch { P = null; }
    // The thinking-layer helpers ride on P (Q-135b S3): P.construct, P.estimate.
    if (P) {
      const ld = async (n) => { try { return await import(pathToFileURL(path.join(dir, 'src', 'core', 'math', n)).href); } catch { return null; } };
      P = { ...P, construct: await ld('construct.js'), estimate: await ld('estimate.js') };
      try { P.whatIf = await import(pathToFileURL(path.join(dir, 'src', 'core', 'metacog', 'whatIf.js')).href); } catch { P.whatIf = null; }
      try { P.stepPlan = await import(pathToFileURL(path.join(dir, 'src', 'plugins', 'questions', 'math-workspace', 'v1', 'lib', 'stepPlan.js')).href); } catch { P.stepPlan = null; }
    }
    SCORER = await loadScorer(dir);
    return { M: m, P, dir, note: SCORER ? undefined : `plugin scorer not loaded from ${dir}: core rules skipped (model-not-full)` };
  } catch (e) { return { M: null, note: `engine math core failed to load from ${dir}: ${str(e.message || e).slice(0, 100)}: core rules skipped` }; }
}

// Same lines? Relations by solution set, expressions by value. Returns true | false | null (cannot tell: unparsable).
function same(M, a, b, o) {
  if (isRel(a) !== isRel(b)) return false;
  try {
    const r = M.check.equivalent(a, b, o);
    if (r.ok) return true;
    if (r.error === 'unparsable') return null;
    if (isRel(a) && r.error !== 'shape-mismatch') { const s = M.check.solutionSet(a, b, o); if (s.ok) return true; }
    return false;
  } catch { return null; }
}
function parses(M, l, o) { try { return M.check.equivalent(l, l, o).error !== 'unparsable'; } catch { return false; } }

/** Bank files are always sober (tests and the practice game mount them hidden): banks/ or questions/bank/ folders. */
export const isBankPath = (f) => /(^|[\\/])(banks|questions[\\/]bank)[\\/]/.test(String(f));

/** Findings for one math-workspace@1 (or equation-input@1) item: [{ level: 'FAIL'|'WARN', rule, msg }]. M may be null.
 *  opts.sober: a bank item (no moves rules, like mode assess). */
export function lintItem(item, M = null, P = null, opts = {}) {
  const out = [];
  const add = (level, rule, msg) => out.push({ level, rule, msg });
  if (/^equation-input/.test(str(item.type))) { add('FAIL', 'equation-input', 'equation-input@1 is banned: use a math-workspace@1 `expression` part'); return out; }
  if (!/^math-workspace/.test(str(item.type))) return out;
  if (item.topic !== undefined && !TOPICS.includes(item.topic)) add('FAIL', 'topic-unknown', `topic "${item.topic}" is not a keypad topic (${TOPICS.join(', ')})`);
  const parts = Array.isArray(item.parts) ? item.parts : [];
  for (const k of ['confidence', 'findError']) if (item[k] !== undefined && typeof item[k] !== 'boolean') add('FAIL', 'thinking-shape', `${k} must be true or false`);
  if (item.findError === true && !parts.some((p) => p.shape === 'step-chain' || p.shape === 'two-sided')) add('WARN', 'thinking-noop', 'findError needs a step-chain or two-sided part: it does nothing here');
  for (const p of parts) lintThinking(p, add);
  for (const p of parts) lintDp(p, add);
  if (P?.stepPlan) for (const p of parts) for (const f of P.stepPlan.stepProblems(p)) add(f.level, f.rule, `${p.id || '?'}: ${f.msg}`);
  lintThinkingItem(item, P, add, parts);
  const sober = item.mode === 'assess' || !!opts.sober;
  // bank mode (P-114): opts.bankMode 'new' | 'legacy' on a bank item. moves-missing runs on bank items (WARN; lintPart skips
  // moves when sober) and mistake-id-missing is a FAIL on a new bank. Lesson-side behaviour is unchanged without bankMode.
  if (opts.bankMode) {
    const sub = [];
    const addB = (level, rule, msg) => { if (rule === 'moves-missing') sub.push({ level, rule, msg }); };
    for (const p of parts) if (p.shape === 'step-chain' || p.shape === 'two-sided') lintMoves(p, addB);
    out.push(...sub);
  }
  if (!item.instance && (item.params !== undefined || item.derive !== undefined || item.constraints !== undefined || item.turn !== undefined)) { lintParams(item, M, P, add, sober); if (item.params) return out; }
  else if (!item.instance && JSON.stringify(item).includes('{{')) add('WARN', 'params-unused', 'the item has {{...}} text but no params: it would show as written');
  for (const p of parts) lintPart(item, p, M, add, P, sober);
  if (opts.bankMode === 'new') for (const x of out) if (x.rule === 'mistake-id-missing') x.level = 'FAIL';
  return out;
}

const VISUAL_KINDS = ['sequence', 'gauss', 'pascal', 'unit-circle', 'parabola', 'number-line'];

/** Parameterised items (Q-135b S2): shape rules, then 50 sampled instances, each linted as a plain item. */
function lintParams(item, M, P, add, sober = false) {
  const specs = item.params;
  const has = (k) => item[k] !== undefined;
  if (!specs) { add('WARN', 'params-noop', `${has('turn') ? 'turn' : has('derive') ? 'derive' : 'constraints'} needs params: the item is not parameterised`); if (has('turn')) add('FAIL', 'turn-shape', 'turn needs params (the knob turns one of them)'); return; }
  if (typeof specs !== 'object' || Array.isArray(specs) || !Object.keys(specs).length) { add('FAIL', 'params-shape', 'params must be an object of { name: { range | values } }'); return; }
  for (const [n, sp] of Object.entries(specs)) {
    const w = (m) => `params.${n}: ${m}`;
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(n)) add('FAIL', 'params-shape', w('name must be letters, digits, _'));
    if (!sp || typeof sp !== 'object') { add('FAIL', 'params-shape', w('must be an object')); continue; }
    if (sp.values !== undefined) { if (!Array.isArray(sp.values) || !sp.values.length || !sp.values.every(Number.isFinite)) add('FAIL', 'params-shape', w('values must be a list of numbers')); }
    else if (!(Array.isArray(sp.range) && sp.range.length === 2 && sp.range.every(Number.isFinite) && sp.range[0] <= sp.range[1])) add('FAIL', 'params-shape', w('needs range [min, max] or values [..]'));
    if (sp.step !== undefined && !(Number.isFinite(sp.step) && sp.step > 0)) add('FAIL', 'params-shape', w('step must be a number > 0'));
  }
  if (has('derive') && (typeof item.derive !== 'object' || Array.isArray(item.derive) || !Object.values(item.derive).every((e) => typeof e === 'string'))) add('FAIL', 'params-shape', 'derive must be { name: "expression" }');
  if (has('constraints') && !(Array.isArray(item.constraints) && item.constraints.every((e) => typeof e === 'string'))) add('FAIL', 'params-shape', 'constraints must be a list of expression strings');
  if (!P) { add('WARN', 'params-engine', 'engine params.js not found: sampling rules skipped'); return; }
  const bad = P.expressionErrors ? P.expressionErrors(item) : [];
  if (bad.length) { add('FAIL', 'params-expr', `an expression cannot be read: ${bad[0].slice(0, 140)}`); return; }
  let set;
  try { set = P.sampleInstances(item, 50); } catch (e) { add('FAIL', 'params-expr', `an expression cannot be read: ${String(e.message || e).slice(0, 120)}`); return; }
  if (!set.instances.length) { add('FAIL', 'params-unsatisfiable', `no values meet the constraints (50 of 50 draws failed): ${(item.constraints || []).join(' ; ') || 'none'}`); return; }
  if (set.failed) add('WARN', 'params-tight', `${set.failed} of 50 draws found no values: the constraints are tight`);
  const distinct = new Set(set.instances.map((x) => JSON.stringify(x.item.instance.values))).size;
  if (distinct < 3) add('WARN', 'params-fixed', `only ${distinct} distinct instance(s) in 50 draws: widen the ranges or it is not really parameterised`);
  const seen = new Set();
  const gridDead = { n: 0, dead: 0 };
  for (const x of set.instances) {
    const tag = Object.entries(x.item.instance.values).map(([k, v]) => `${k}=${v}`).join(',');
    const { turn: _t, ...rest } = x.item;
    if (/\{\{/.test(JSON.stringify({ ...rest, ...(_t ? { turn: { ..._t, visual: undefined, truth: undefined, options: undefined } } : {}) }))) { if (!seen.has('unfilled')) add('FAIL', 'params-unfilled', `a {{...}} was left in an instance (${tag})`); seen.add('unfilled'); continue; }
    for (const f of lintItem(x.item, M, P, { sober })) {
      const key = `${f.level}${f.rule}`;
      if (seen.has(key)) continue;
      seen.add(key);
      add(f.level, f.rule, `[instance ${tag}] ${f.msg}`);
    }
    if (item.turn?.grid) lintGridInstance(x, P, add, seen, tag, gridDead);
    else if (item.turn) lintTurn(x, P, add, seen, tag);
    lintModeNaN(x, P, add, seen, tag);
  }
  if (item.turn?.grid) {
    lintGridShape(item, P, add);
    if (gridDead.n && gridDead.dead === gridDead.n) add('WARN', 'whatif-dead', `turn.grid: every lever leaves every output the same in all ${gridDead.n} draws: nothing to predict but "same"`);
  } else if (item.turn) lintTurnShape(item, add);
}

// mode() with no unique mode is NaN (P-085): WARN once per item.
function lintModeNaN(x, P, add, seen, tag) {
  const der = x.item.instance?.derive;
  if (!der || seen.has('mode-none')) return;
  for (const [k, ex] of Object.entries(der)) {
    if (!/\bmode\s*\(/.test(String(ex))) continue;
    let v; try { v = P.turnEnv(x.item, '__none__', 0)[k]; } catch { continue; }
    if (typeof v === 'number' && Number.isNaN(v)) { seen.add('mode-none'); add('WARN', 'mode-none', `[instance ${tag}] derive ${k} = ${ex} has no unique mode (a tie, or every value once): it is NaN`); return; }
  }
}

// turn.grid (P-085): a what-if grid in place of the knob. Shape + known names once.
function lintGridShape(item, P, add) {
  const t = item.turn;
  const W = P?.whatIf;
  if (!W) { add('WARN', 'whatif-engine', 'engine whatIf.js not found: turn.grid rules skipped'); return; }
  const params = Object.keys(item.params || {});
  const outputs = [...params, ...Object.keys(item.derive || {})];
  for (const pr of W.gridProblems(t.grid, { params, outputs, host: 'maths' })) add(pr.level === 'fail' ? 'FAIL' : 'WARN', `whatif-${pr.code}`, `turn.grid ${pr.where}: ${pr.detail}`);
  if (t.param !== undefined || t.options !== undefined || t.to !== undefined) add('WARN', 'whatif-mixed', 'turn.grid replaces the knob: param, to and options are not read');
  if (t.grid?.numbers !== undefined && (!Array.isArray(t.grid.numbers) || t.grid.numbers.some((n) => !params.includes(n)))) add('FAIL', 'whatif-param-unknown', `turn.grid.numbers must list params (${params.join(', ')})`);
}

// One instance of a grid: every lever must be worked out, every output must have a value.
function lintGridInstance(x, P, add, seen, tag, dead) {
  const W = P?.whatIf;
  if (!W) return;
  const once = (lvl, rule, msg) => { if (!seen.has(rule)) add(lvl, rule, `[instance ${tag}] ${msg}`); seen.add(rule); };
  let g, t;
  try { g = W.normGrid(x.item.turn.grid); t = W.truthsFor(g, W.exprTruth(x.item.instance.values, x.item.instance.derive)); } catch (e) { return once('FAIL', 'params-expr', `turn.grid cannot be read: ${String(e.message || e).slice(0, 100)}`); }
  for (const [lid, r] of Object.entries(t)) {
    if (r.error) return once('FAIL', 'params-expr', `turn.grid lever ${lid}: ${r.error.slice(0, 100)}`);
    const nul = r.rows.find((row) => row.verdict == null);
    if (nul) once('WARN', 'whatif-nan', `turn.grid lever ${lid}: output ${nul.outputId} has no value before or after (NaN; mode() with no unique mode?)`);
  }
  dead.n++; if (W.deadGrid(g, t)) dead.dead++;
}

function lintTurnShape(item, add) {
  const t = item.turn;
  const bad = (m) => add('FAIL', 'turn-shape', m);
  if (!t || typeof t !== 'object' || Array.isArray(t)) return bad('turn must be an object');
  if (typeof t.param !== 'string' || !(t.param in (item.params || {}))) bad(`turn.param "${t.param}" is not one of params (${Object.keys(item.params || {}).join(', ')})`);
  if (t.to === undefined) bad('turn.to is required (where the knob ends)');
  if (!enOf(t.ask)) bad('turn.ask.en is required (the question)');
  if (!Array.isArray(t.options) || t.options.length < 2) bad('turn.options needs at least 2 { id, label, when }');
  else for (const o of t.options) { if (!o || !o.id || !enOf(o.label) || typeof o.when !== 'string') bad(`turn option ${JSON.stringify(o?.id)} needs id, label.en and when (an expression)`); }
  if (t.options && new Set(t.options.map((o) => o?.id)).size !== t.options.length) bad('turn option ids repeat');
  if (!t.visual || !VISUAL_KINDS.includes(t.visual.kind)) add('WARN', 'turn-noop', `turn.visual.kind should be one of ${VISUAL_KINDS.join(', ')}: with no picture the knob has nothing to show`);
  if (t.truth !== undefined && !enOf(t.truth)) bad('turn.truth.en is empty');
}

// One instance: the knob's target must be reachable and exactly one option true there.
function lintTurn(x, P, add, seen, tag) {
  const t = x.item.turn;
  if (!t || !Array.isArray(t.options)) return;
  const inst = x.item;
  const from = Number(inst.instance.values[t.param]), to = Number(t.to);
  const once = (rule, msg) => { if (!seen.has(rule)) add('FAIL', rule, `[instance ${tag}] ${msg}`); seen.add(rule); };
  if (!Number.isFinite(to)) return once('turn-shape', `turn.to is "${t.to}", not a number`);
  if (from === to) return once('turn-noop', `the knob starts at ${from} and ends at ${to}: nothing to turn`);
  for (const k of ['min', 'max']) if (t[k] !== undefined && !Number.isFinite(Number(t[k]))) return once('turn-shape', `turn.${k} is "${t[k]}", not a number`);
  if (Number.isFinite(Number(t.min)) && Number(t.min) > Math.min(from, to)) once('turn-range', `turn.min ${t.min} is above the start or the target`);
  if (Number.isFinite(Number(t.max)) && Number(t.max) < Math.max(from, to)) once('turn-range', `turn.max ${t.max} is below the start or the target`);
  let env; try { env = P.turnEnv(inst, t.param, to); } catch (e) { return once('params-expr', `turn cannot be read: ${String(e.message || e).slice(0, 100)}`); }
  const hits = [];
  for (const o of t.options) { try { const r = P.evalExpr(o.when, env); if (typeof r === 'number' ? r !== 0 && !Number.isNaN(r) : !!r) hits.push(o.id); } catch (e) { return once('params-expr', `option ${o.id}: ${String(e.message || e).slice(0, 100)}`); } }
  if (hits.length === 0) once('turn-no-answer', `no option's when holds at the target (${t.param} = ${to})`);
  else if (hits.length > 1) once('turn-ambiguous', `options ${hits.join(' and ')} both hold at the target (${t.param} = ${to})`);
}

// Key steps a reason chip may sit on (maths spec 11: squaring, dividing by a variable, dropping a root ...).
export const REASON_KINDS = ['square', 'divide-by-variable', 'drop-root', 'cross-multiply', 'log-rule', 'other'];
const SC_METHODS = ['substitute', 'estimate', 'reverse', 'graph'];

/** The tool-belt `plan` field: math-workspace@1 items and numeric-value@1 items share it (P-050). */
export function lintPlan(pl, add) {
  const bad = (rule, m) => add('FAIL', rule, m);
  if (pl !== undefined) {
    if (!pl || typeof pl !== 'object' || Array.isArray(pl)) bad('plan-shape', 'plan must be { tools: [{ id, label, asks }], need, ask?, beltId? }');
    else {
      const tools = Array.isArray(pl.tools) ? pl.tools : [];
      const ids = tools.map((t) => str(t?.id));
      if (tools.length < 2) bad('plan-shape', 'plan.tools needs at least 2 tools (a choice of one is not a choice)');
      if (tools.length > 6) add('WARN', 'plan-big', `plan.tools has ${tools.length} tools: keep the belt to 6 or fewer`);
      if (new Set(ids).size !== ids.length || ids.some((i) => !i)) bad('plan-shape', 'plan.tools ids must be unique and not empty');
      for (const t of tools) { if (!enOf(t?.label)) bad('plan-shape', `plan tool "${t?.id}" has no label.en`); if (!enOf(t?.asks)) add('WARN', 'plan-asks', `plan tool "${t?.id}" has no asks.en (the question the tool asks)`); }
      if (!ids.includes(str(pl.need))) bad('plan-shape', `plan.need "${pl.need}" is not one of the tools`);
      if (pl.beltId !== undefined && typeof pl.beltId !== 'string') bad('plan-shape', 'plan.beltId must be a string');
    }
  }
}

/** P-108 dp: a whole number 0-10, on a shape that reads it. */
function lintDp(p, add) {
  if (!p || typeof p !== 'object') return;
  const bad = (m) => add('FAIL', 'dp-shape', `${p.id || '?'}: ${m}`);
  const ok = (v) => Number.isInteger(v) && v >= 0 && v <= 10;
  if (p.dp !== undefined) {
    if (!ok(p.dp)) bad(`dp must be a whole number 0-10, got ${JSON.stringify(p.dp)}`);
    else if (p.shape !== 'step-chain' && p.shape !== 'expression') bad(`dp on a ${p.shape} part does nothing (step-chain, expression; slots and table cells take their own dp)`);
  }
  for (const sl of Array.isArray(p.slots) ? p.slots : []) if (sl?.dp !== undefined && !ok(sl.dp)) bad(`slot "${sl.id}" dp must be a whole number 0-10`);
  if (p.shape === 'table') for (const r of Array.isArray(p.rows) ? p.rows : []) for (const [c, cell] of Object.entries(r?.cells || {})) {
    if (cell && typeof cell === 'object' && cell.dp !== undefined && (!ok(cell.dp) || cell.answer === undefined)) bad(`cell ${r.id}.${c} dp must be a whole number 0-10 on a cell with an answer`);
  }
}

/** Q-135b S3 item-level fields: plan (tool belt), estimate (M2), selfCheck (M4). */
function lintThinkingItem(item, P, add, parts = []) {
  const bad = (rule, m) => add('FAIL', rule, m);
  const asked = ['plan', 'estimate'].filter((k) => item[k] !== undefined);
  const on = (k) => item[k] !== undefined && item[k] !== false;
  const heavy = ['plan', 'estimate', 'selfCheck', 'confidence', 'findError', 'turn'].filter(on)
    .concat(parts.some((p) => p?.scrubber !== undefined && p.scrubber !== false) ? ['scrubber'] : [])
    .concat(parts.some((p) => p?.stepPlan !== undefined && p.stepPlan !== false) ? ['stepPlan'] : []);
  if (item.plan !== undefined && parts.some((p) => p?.stepPlan)) add('WARN', 'stepplan-belt', 'plan (tool belt) and a part stepPlan on one item: the step plan replaces the belt (one planning move per item)');
  if (asked.length > 1) add('WARN', 'thinking-load', 'plan and estimate on one item: one planning move per item (about 1 in 3 items carries either)');
  else if (heavy.length > 2) add('WARN', 'thinking-load', `${heavy.join(', ')} on one item: at most two thinking features per item (reasons and move choices are light and do not count)`);
  if (item.mode === 'assess' && (asked.length || item.selfCheck !== undefined)) add('WARN', 'thinking-noop', 'plan / estimate / selfCheck are not shown in assess mode (it stays sober)');
  lintPlan(item.plan, add);
  lintEstimate(item, P, add);
  const sc = item.selfCheck;
  if (sc !== undefined && sc !== true) {
    if (!sc || typeof sc !== 'object' || Array.isArray(sc)) bad('selfcheck-shape', 'selfCheck must be true or { methods?, substitute?: { hint } }');
    else if (sc.methods !== undefined && !(Array.isArray(sc.methods) && sc.methods.length && sc.methods.every((m) => SC_METHODS.includes(m)))) bad('selfcheck-shape', `selfCheck.methods must be a list of ${SC_METHODS.join(', ')}`);
  }
}

/** item.estimate (M2): shape and target. Also used by validate.mjs for numeric-value@1 (P-108). */
export function lintEstimate(item, P, add) {
  const bad = (rule, m) => add('FAIL', rule, m);
  const est = item.estimate;
  if (est === undefined) return;
  {
    if (!est || typeof est !== 'object' || Array.isArray(est)) bad('estimate-shape', 'estimate must be { kind: sign|size|range, target, ... }');
    else {
      if (P?.estimate) for (const m of P.estimate.estimateErrors(item)) bad('estimate-shape', m);
      else if (!['sign', 'size', 'range'].includes(est.kind)) bad('estimate-shape', `estimate.kind "${est.kind}" is not sign, size or range`);
      if (est.kind === 'size') for (const o of est.options || []) if (!o.id || !enOf(o.label) || !Number.isFinite(o.lo) || !Number.isFinite(o.hi) || !(o.lo < o.hi)) bad('estimate-shape', `size option "${o.id}": needs id, label.en and lo < hi`);
      if (P?.estimate && (item.instance || !item.params) && typeof est.target === 'string' && !Number.isFinite(P.estimate.targetOf(est, item))) bad('estimate-target', `estimate.target "${est.target}" does not work out to a number`);
      if (est.kind === 'size' && P?.estimate && (item.instance || !item.params) && Number.isFinite(P.estimate.targetOf(est, item)) && P.estimate.rightOption(est, P.estimate.targetOf(est, item)) == null) bad('estimate-target', 'estimate.target falls in no size option');
    }
  }
}

function lintConstruct(item, p, P, add) {
  const at = (m) => `${p.id || '?'}: ${m}`;
  const bad = (m) => add('FAIL', 'construct-shape', at(m));
  const fields = Array.isArray(p.fields) ? p.fields : [];
  if (!fields.length) { bad('fields must list the numbers the learner builds with'); return; }
  const ids = fields.map((f) => str(f?.id));
  if (ids.some((i) => !/^[A-Za-z_]\w*$/.test(i)) || new Set(ids).size !== ids.length) bad('field ids must be unique names like a, b, c');
  for (const f of fields) if (f.range !== undefined && !(Array.isArray(f.range) && f.range.length === 2 && f.range.every(Number.isFinite) && f.range[0] < f.range[1])) bad(`field ${f.id}: range must be [lo, hi] with lo < hi`);
  const preds = (list, w) => {
    if (!Array.isArray(list) || !list.length) { bad(`${w} needs at least one predicate`); return; }
    const pid = list.map((x) => str(x?.id));
    if (new Set(pid).size !== pid.length || pid.some((i) => !i)) bad(`${w} ids must be unique and not empty`);
    for (const x of list) { if (!enOf(x?.label)) bad(`${w} "${x?.id}" has no label.en`); if (!str(x?.when).trim()) bad(`${w} "${x?.id}" has no when`); }
  };
  preds(p.predicates, 'predicates');
  if (p.twist !== undefined) {
    if (!p.twist || typeof p.twist !== 'object') bad('twist must be { label, predicates, change? }');
    else { if (!enOf(p.twist.label)) bad('twist.label.en is missing'); preds(p.twist.predicates, 'twist.predicates'); if (p.twist.change !== undefined && !['one', 'any'].includes(p.twist.change)) bad('twist.change must be one or any'); }
  }
  if (p.show !== undefined) for (const m of str(p.show).matchAll(/\{\{(\w+)\}\}/g)) if (!ids.includes(m[1])) bad(`show uses {{${m[1]}}} which is not a field`);
  if (!P?.construct) return;
  const errs = P.construct.predicateErrors(p);
  for (const e of errs) add('FAIL', 'construct-expr', at(e));
  if (errs.length) return;
  if (!P.construct.findExample(p, p.predicates)) add('FAIL', 'construct-unsatisfiable', at('no build in the field ranges (default -9..9) meets every predicate: the puzzle cannot be solved'));
  else if (p.twist && !P.construct.twistReachable(p)) add('FAIL', 'construct-twist-unreachable', at(p.twist.change === 'any' ? 'no other build meets the twist predicates' : 'no build can reach the twist by changing one number'));
  if (!p.show) add('WARN', 'construct-show', at('no `show` line: the learner sees only the number tiles'));
}

function lintBugHunt(item, p, M, add) {
  const at = (m) => `${p.id || '?'}: ${m}`;
  const bad = (m) => add('FAIL', 'bug-hunt-shape', at(m));
  const lines = Array.isArray(p.lines) ? p.lines.map(str) : [];
  if (lines.length < 3 || lines.some((l) => !l.trim())) { bad('lines must be at least 3 LaTeX lines'); return; }
  if (!Number.isInteger(p.bad) || p.bad < 2 || p.bad > lines.length) { bad(`bad must be the 1-based line that does not follow (2..${lines.length})`); return; }
  if (!enOf(p.why)) add('WARN', 'bug-why', at('no why.en: the learner is told which line, but not why'));
  if (p.nameOptions !== undefined) {
    const o = Array.isArray(p.nameOptions) ? p.nameOptions : [];
    if (o.length < 2 || o.some((x) => !x?.id || !enOf(x?.label))) bad('nameOptions needs at least 2 entries with id and label.en');
    if (!p.mistakeId) bad('nameOptions needs mistakeId (the right one)');
    else if (!o.some((x) => x?.id === p.mistakeId)) bad(`mistakeId "${p.mistakeId}" is not among nameOptions`);
    for (const x of o) if (MISTAKE_IDS.size && x?.id && !MISTAKE_IDS.has(x.id)) add('FAIL', 'mistake-id-unknown', at(`nameOptions id "${x.id}" is not in docs/math-mistakes.json`));
  }
  if (p.fix !== undefined && typeof p.fix !== 'string') bad('fix must be a LaTeX string');
  if (!M) return;
  const o = optsOf(item, lines);
  const stepOk = (a, b) => { try { return !!M.check.step(a, b, { ...o, start: lines[0] }).ok; } catch { return null; } };
  lines.forEach((l, i) => {
    if (i === 0) return;
    const ok = stepOk(lines[i - 1], l);
    if (ok === null) return;
    if (i + 1 === p.bad && ok) add('FAIL', 'bug-not-a-slip', at(`line ${p.bad} actually follows from line ${p.bad - 1}: there is no slip to find`));
    if (i + 1 !== p.bad && !ok) add('FAIL', 'bug-other-slip', at(`line ${i + 1} does not follow from the line before it: more than one slip`));
  });
  if (typeof p.fix === 'string' && p.fix.trim()) { const ok = stepOk(lines[p.bad - 2], p.fix); if (ok === false) add('FAIL', 'bug-fix-wrong', at('fix does not follow from the line before the slip')); }
}

function lintReasonsAndLeads(p, add) {
  const at = (m) => `${p.id || '?'}: ${m}`;
  if (p.reasons !== undefined) {
    if (p.shape !== 'step-chain') add('WARN', 'thinking-noop', at(`reasons are read by step-chain parts only (this one is ${p.shape})`));
    const r = Array.isArray(p.reasons) ? p.reasons : null;
    if (!r) add('FAIL', 'reason-shape', at('reasons must be an array'));
    else {
      const stepsN = Array.isArray(p.modelSolution) ? p.modelSolution.length : 0;
      const steps = r.map((x) => x?.step).filter(Number.isInteger);
      const dup = [...new Set(steps.filter((s, i) => steps.indexOf(s) !== i))];
      const why = [];
      if (dup.length) why.push(`two reasons share step ${dup.join(', ')}`);
      if (stepsN && r.length > stepsN) why.push(`${r.length} reasons for ${stepsN} model steps`);
      if (why.length) add('WARN', 'reason-many', at(`${why.join('; ')}: one reason chip per key step`));
      for (const x of r) {
        const w = `reason at step ${x?.step}`;
        if (!Number.isInteger(x?.step) || x.step < 1) add('FAIL', 'reason-shape', at(`${w}: step must be a whole number >= 1 (lines written when it is asked)`));
        if (!enOf(x?.ask)) add('FAIL', 'reason-shape', at(`${w}: ask.en is missing`));
        if (!REASON_KINDS.includes(x?.kind)) add('FAIL', 'reason-shape', at(`${w}: kind "${x?.kind}" is not a key step (${REASON_KINDS.join(', ')})`));
        const o = Array.isArray(x?.options) ? x.options : [];
        if (o.length < 2 || o.some((y) => !enOf(y?.label))) add('FAIL', 'reason-shape', at(`${w}: needs at least 2 options with label.en`));
        if (o.filter((y) => y?.right === true).length !== 1) add('FAIL', 'reason-shape', at(`${w}: exactly one option must have right: true`));
      }
    }
  }
  if (Array.isArray(p.moves)) {
    p.moves.forEach((row, k) => {
      for (const c of Array.isArray(row) ? row : []) {
        if (c?.leadsTo === undefined) continue;
        const lt = c.leadsTo;
        if (c.correct === true) { add('WARN', 'thinking-noop', at(`moves[${k}] "${enOf(c.label)}": leadsTo on a correct move is never shown`)); continue; }
        if (!lt || typeof lt !== 'object' || !Array.isArray(lt.lines) || !lt.lines.length || lt.lines.length > 2 || lt.lines.some((l) => typeof l !== 'string' || !l.trim())) add('FAIL', 'leads-shape', at(`moves[${k}]: leadsTo.lines must be 1-2 LaTeX lines`));
        if (!enOf(lt?.contradiction)) add('FAIL', 'leads-shape', at(`moves[${k}]: leadsTo.contradiction.en is missing (the line that shows why it fails)`));
      }
    });
  }
}

function lintThinking(p, add) {
  if (p.scrubber === undefined) return;
  const at = (m) => `${p.id || '?'}: ${m}`;
  const sc = p.scrubber;
  if (sc !== true && (!sc || typeof sc !== 'object' || Array.isArray(sc))) { add('FAIL', 'thinking-shape', at('scrubber must be true or { var, range, step, at }')); return; }
  if (sc !== true) {
    const r = sc.range;
    if (r !== undefined && !(Array.isArray(r) && r.length === 2 && r.every(Number.isFinite) && r[0] < r[1])) add('FAIL', 'thinking-shape', at('scrubber.range must be [min, max] with min < max'));
    if (sc.step !== undefined && !(Number.isFinite(sc.step) && sc.step > 0)) add('FAIL', 'thinking-shape', at('scrubber.step must be a number > 0'));
    if (sc.at !== undefined && !Number.isFinite(sc.at)) add('FAIL', 'thinking-shape', at('scrubber.at must be a number'));
    if (sc.var !== undefined && !/^[a-zA-Z]$/.test(str(sc.var))) add('FAIL', 'thinking-shape', at('scrubber.var must be one letter'));
  }
  if (p.shape !== 'step-chain') add('WARN', 'thinking-noop', at(`scrubber is read by step-chain parts only (this one is ${p.shape})`));
}

// Worksheet table (E11): cols/rows shape, unique ids, at least one fillable cell, every answer present.
function lintTable(p, add) {
  const at = (m) => `${p.id || '?'}: ${m}`;
  const bad = (m) => add('FAIL', 'table-shape', at(m));
  if (!Array.isArray(p.cols) || !p.cols.length) return bad('cols must be a non-empty array of { id, label }');
  if (!Array.isArray(p.rows) || !p.rows.length) return bad('rows must be a non-empty array of { id, label, cells }');
  const colIds = p.cols.map((c) => c?.id);
  if (colIds.some((x) => !x) || new Set(colIds).size !== colIds.length) return bad('col ids must be present and unique');
  const rowIds = p.rows.map((r) => r?.id);
  if (rowIds.some((x) => !x) || new Set(rowIds).size !== rowIds.length) return bad('row ids must be present and unique');
  let fill = 0;
  for (const r of p.rows) {
    for (const k of Object.keys(r.cells || {})) if (!colIds.includes(k)) bad(`row "${r.id}" has a cell for unknown col "${k}"`);
    for (const c of p.cols) {
      const cell = r.cells?.[c.id];
      if (cell && typeof cell === 'object') {
        if (cell.answer !== undefined && String(cell.answer).trim() === '') bad(`cell ${r.id}.${c.id} has an empty answer`);
        if (cell.answer !== undefined) fill++;
        if (cell.answer !== undefined && cell.given !== undefined) bad(`cell ${r.id}.${c.id} has both given and answer`);
      }
    }
  }
  if (!fill) bad('no fillable cell: give at least one cell an `answer`');
  else if (fill === p.rows.length * p.cols.length) add('WARN', 'table-all-blank', at('every cell is blank: give some cells so the learner has data to work from'));
}

// moves-missing / moves-thin: a step the learner writes should offer move choices (practice shows them by default).
function lintMoves(p, add) {
  const at = (m) => `${p.id || '?'}: ${m}`;
  const rows = Array.isArray(p.moves) ? p.moves : [];
  const n = (k) => (Array.isArray(rows[k]) ? rows[k].length : 0);
  const model = Array.isArray(p.modelSolution) ? p.modelSolution : [];
  const chain = p.shape === 'step-chain';
  const k0 = !chain ? 0 : Array.isArray(p.given) ? p.given.length : Number.isInteger(p.prefill) && p.prefill > 0 ? p.prefill : 0;
  if (!model.length) { if (!rows.some((r, k) => n(k) > 0)) add('WARN', 'moves-missing', at('no moves: offer 2-3 move choices at every step the learner writes')); return; }
  const miss = [], thin = [];
  for (let k = k0; k < model.length; k++) { if (!n(k)) miss.push(k); else if (n(k) === 1) thin.push(k); }
  if (miss.length) add('WARN', 'moves-missing', at(`no moves[k] for k = ${miss.join(', ')}: offer 2-3 move choices at every step the learner writes`));
  if (thin.length) add('WARN', 'moves-thin', at(`moves[k] has one choice for k = ${thin.join(', ')}: a choice of one is not a choice (2-3, one correct)`));
}

function lintPart(item, p, M, add, P = null, sober = false) {
  const pid = p.id || '?';
  lintReasonsAndLeads(p, add);
  if (!sober && (p.shape === 'step-chain' || p.shape === 'two-sided')) lintMoves(p, add);
  if (p.shape === 'construct') { lintConstruct(item, p, P, add); return; }
  if (p.shape === 'bug-hunt') { lintBugHunt(item, p, M, add); return; }
  if (p.shape === 'table') { lintTable(p, add); return; }
  const at = (m) => `${pid}: ${m}`;
  const shape = p.shape;
  const model = Array.isArray(p.modelSolution) ? p.modelSolution.map(str) : [];
  const modelR = Array.isArray(p.modelSolutionRhs) ? p.modelSolutionRhs.map(str) : [];

  // expression / slots key & label guards (catch silent runtime rejections and "[object Object]" labels)
  if (shape === 'expression') {
    if (p.expected !== undefined && p.answer == null) {
      add('FAIL', 'expression-answer', at('expression part uses "expected" — rename to "answer" (LaTeX string), otherwise learner input is never accepted'));
    } else if (typeof p.answer !== 'string' || !p.answer.trim()) {
      add('FAIL', 'expression-answer', at('expression part requires a non-empty LaTeX string "answer"'));
    }
  }
  if (shape === 'slots') {
    for (const s of Array.isArray(p.slots) ? p.slots : []) {
      if (!s || typeof s !== 'object') continue;
      if (s.label !== undefined && typeof s.label !== 'string') {
        add('FAIL', 'slot-label-string', at(`slot "${s.id || '?'}" label must be a plain LaTeX string, not an { en } object (objects render literally as "[object Object]")`));
      }
      if (s.expected !== undefined && s.answer == null) {
        add('FAIL', 'slot-answer', at(`slot "${s.id || '?'}" uses "expected" — rename to "answer"`));
      }
    }
  }

  // model-scores-full: the plugin's own scorer must give the modelSolution full marks (an unparsable line such as \ldots scores 0)
  if (SCORER && shape === 'step-chain' && model.length && !p.given) {
    try {
      const r = SCORER({ ...item, parts: [p] }, { parts: { [p.id]: { lines: model } } });
      if (!r.isCorrect) add('FAIL', 'model-not-full', at(`modelSolution does not score full (score ${Math.round(r.score * 100) / 100}: ${str(r.feedback)})`));
    } catch { /* scorer cannot take this item: other rules report */ }
  }

  // goal-early (QUEUE 1893): a non-final model line the plugin already takes as the goal ends the chain there
  if (GOAL && shape === 'step-chain' && p.goal && model.length > 1) {
    const early = model.slice(0, -1).findIndex((l) => { try { return GOAL(p, l, item); } catch { return false; } });
    if (early >= 0) add('WARN', 'goal-early', at(`model line ${early + 1} (${model[early]}) already reaches the goal: the chain ends there and later moves never show (work it out fully, or change the goal)`));
  }

  // key-form
  if (M && shape === 'expression' && p.answer) {
    const forms = Array.isArray(p.form) ? p.form : p.form ? [p.form] : [];
    const o = optsOf(item, [p.answer]);
    for (const f of forms) { try { const r = M.form(str(p.answer), f, o); if (r && r.ok === false) add('FAIL', 'key-form', at(`answer ${p.answer} is not in ${f} form (${r.reason || 'form check'})`)); } catch { /* unknown rule: validate's job */ } }
  }
  if (M && shape === 'step-chain' && p.goal?.form && p.goal.form !== 'solved-for' && model.length) {
    const last = model[model.length - 1];
    try { const r = M.form(last, p.goal.form, optsOf(item, [last])); if (r && r.ok === false) add('FAIL', 'key-form', at(`last model line ${last} is not in ${p.goal.form} form (${r.reason || 'form check'})`)); } catch { /* ignore */ }
  }

  // prefill / given
  const hasPre = p.prefill !== undefined, hasGiven = p.given !== undefined;
  if ((hasPre || hasGiven) && shape !== 'step-chain') add('WARN', 'prefill-shape', at(`${hasGiven ? 'given' : 'prefill'} is read by step-chain parts only (this one is ${shape})`));
  if (shape === 'step-chain') {
    if (hasPre && hasGiven) add('WARN', 'prefill-shape', at('both given and prefill: given wins'));
    if (hasPre) {
      if (!Number.isInteger(p.prefill) || p.prefill < 0) add('FAIL', 'prefill-range', at(`prefill ${JSON.stringify(p.prefill)} is not a whole number >= 0`));
      else if (!model.length) add('FAIL', 'prefill-range', at(`prefill ${p.prefill} but no modelSolution to take lines from`));
      else if (p.prefill >= model.length) add('FAIL', 'prefill-range', at(`prefill ${p.prefill} is not smaller than the chain (${model.length} model lines): nothing left to type`));
    }
    if (hasGiven) {
      if (!Array.isArray(p.given) || p.given.some((g) => typeof g !== 'string' || !g.trim())) add('FAIL', 'given-range', at('given must be an array of LaTeX strings'));
      else if (model.length && p.given.length >= model.length) add('FAIL', 'given-range', at(`${p.given.length} given line(s) for a ${model.length}-line chain: nothing left to type`));
      else if (M && p.start) {
        const o = { ...optsOf(item, [p.start, ...p.given]), start: p.start };
        let prev = str(p.start);
        for (let i = 0; i < p.given.length; i++) {
          let r; try { r = M.check.step(prev, p.given[i], o); } catch { r = { ok: false, kind: 'unparsable' }; }
          if (!r.ok) { add('FAIL', 'given-chain', at(`given line ${i + 1} (${p.given[i]}) is not a valid step from ${prev} (${r.kind})`)); break; }
          prev = p.given[i];
        }
      }
    }
  }

  // mistakes
  if (p.mistakes === undefined) return;
  if (!Array.isArray(p.mistakes)) { add('FAIL', 'mistake-shape', at('mistakes must be an array')); return; }
  if (shape === 'interval') { add('FAIL', 'mistake-shape', at('mistakes are not supported on an interval part')); return; }
  const slotIds = (p.slots || []).map((s) => s.id);
  const kindOfPart = shape === 'step-chain' ? (p.start ? isRel(p.start) : null) : shape === 'expression' || shape === 'slots' || shape === 'solution-set' ? false : null;

  // reference lines the part's answers are: [{ line, final, side?, slot? }]
  const refs = [];
  if (shape === 'expression' && p.answer) refs.push({ line: str(p.answer), final: true });
  if (shape === 'slots') for (const s of p.slots || []) if (s.answer != null) refs.push({ line: str(s.answer), final: true, slot: s.id });
  if (shape === 'solution-set') for (const a of Array.isArray(p.answer) ? p.answer : []) refs.push({ line: str(a), final: true });
  if (shape === 'step-chain') {
    if (p.goal?.latex) refs.push({ line: str(p.goal.latex), final: true });
    model.forEach((l, i) => refs.push({ line: l, final: i === model.length - 1 }));
  }
  if (shape === 'two-sided') {
    model.forEach((l, i) => refs.push({ line: l, final: i === model.length - 1, side: 'lhs' }));
    modelR.forEach((l, i) => refs.push({ line: l, final: i === modelR.length - 1, side: 'rhs' }));
  }

  const seen = []; // [{ index, line }] mistakes already read, for mistake-dup
  p.mistakes.forEach((m, i) => {
    const w = (msg) => at(`mistakes[${i}] ${msg}`);
    if (!m || typeof m !== 'object' || Array.isArray(m)) { add('FAIL', 'mistake-shape', w('is not an object')); return; }
    const hasL = m.latex !== undefined, hasV = m.value !== undefined;
    if (hasL === hasV) { add('FAIL', 'mistake-shape', w(hasL ? 'has both latex and value' : 'has neither latex nor value')); return; }
    const line = str(hasL ? m.latex : m.value).trim();
    if (!line) { add('FAIL', 'mistake-shape', w('is empty')); return; }
    if (!enOf(m.why) || !str(enOf(m.why)).trim()) add('FAIL', 'mistake-shape', w('has no why.en'));
    if (m.mistakeId === undefined) add('WARN', 'mistake-id-missing', w('has no mistakeId (see docs/math-mistakes.json)'));
    else if (typeof m.mistakeId !== 'string' || (MISTAKE_IDS.size && !MISTAKE_IDS.has(m.mistakeId))) add('FAIL', 'mistake-id-unknown', w(`mistakeId ${JSON.stringify(m.mistakeId)} is not in docs/math-mistakes.json`));
    if (m.slot !== undefined && (shape !== 'slots' || !slotIds.includes(m.slot))) add('FAIL', 'mistake-shape', w(shape === 'slots' ? `slot "${m.slot}" is not a slot of this part (${slotIds.join(', ')})` : 'slot on a part that is not slots'));
    if (m.side !== undefined && (shape !== 'two-sided' || !['lhs', 'rhs'].includes(m.side))) add('FAIL', 'mistake-shape', w(shape === 'two-sided' ? `side "${m.side}" is not lhs or rhs` : 'side on a part that is not two-sided'));
    if (!M) return;
    const o = optsOf(item, [line, p.start, p.answer, p.goal?.latex]);
    if (!parses(M, line, o)) { add('FAIL', 'mistake-unmatchable', w(`${line} cannot be read by the math core`)); return; }
    if (kindOfPart !== null && isRel(line) !== kindOfPart) { add('FAIL', 'mistake-unmatchable', w(`${line} is ${isRel(line) ? 'a relation' : 'an expression'} but this part's lines are ${kindOfPart ? 'relations' : 'expressions'}: it can never match`)); return; }
    for (const r of refs) {
      if (m.slot !== undefined && r.slot !== undefined && r.slot !== m.slot) continue;
      if (m.side !== undefined && r.side !== undefined && r.side !== m.side) continue;
      const s = same(M, line, r.line, optsOf(item, [line, r.line]));
      if (s === true) {
        // a relation line with the answer's solution set but not in solved form is a mid-chain line, not the answer
        if (r.final && (!isRel(line) || solvedForm(line))) add('FAIL', 'mistake-is-answer', w(`${line} is the same as the answer ${r.line}`));
        else add('WARN', 'mistake-is-model', w(`${line} is the same as ${r.final ? 'the last' : 'the'} model line ${r.line}`));
        break;
      }
    }
    for (const q of seen) if (q.side === m.side && q.slot === m.slot && same(M, line, q.line, o) === true) { add('WARN', 'mistake-dup', w(`${line} is the same as mistakes[${q.index}]: it never shows`)); break; }
    seen.push({ index: i, line, side: m.side, slot: m.slot });
  });
}

// ---- walking files ----
const walk = (d, out = []) => {
  let st; try { st = fs.statSync(d); } catch { return out; }
  if (st.isFile()) { if (d.endsWith('.json')) out.push(d); return out; }
  for (const n of fs.readdirSync(d).sort()) {
    if (n === 'node_modules' || n === 'build' || n.startsWith('.')) continue;
    walk(path.join(d, n), out);
  }
  return out;
};
// every question-shaped object in a parsed file: the file itself, and bank-style items[].question
function itemsOf(j) {
  const out = [];
  const see = (x, sober) => { if (x && typeof x === 'object' && /^(math-workspace|equation-input)/.test(str(x.type))) out.push([x, sober]); };
  see(j, false);
  if (j && Array.isArray(j.items)) for (const it of j.items) see(it?.question, true);
  if (j && Array.isArray(j.questions)) for (const it of j.questions) see(it, false);
  return out;
}

async function main() {
  const { parseArgs } = await import('../tools/sim-test/lib/args.mjs');
  const { bundleFromArg } = await import('../tools/sim-test/lib/bundle.mjs');
  const USAGE = 'node validators/mw-lint.mjs <file|dir> [...] | --bundle <id|dir> [--engine <dir>] [--no-engine | --require-engine] [--verbose]';
  const A = parseArgs(process.argv.slice(2), { tool: 'mw-lint', file: import.meta.url, usage: USAGE, val: ['bundle', 'engine'], bool: ['no-engine', 'require-engine', 'verbose'] });
  // P-087: --no-engine only with the operator's KIT_ALLOW_NO_ENGINE in the environment
  if (A.has('no-engine')) { const { noEngineAllowed, noEngineRefusal } = await import('../tools/staged-generation/lib/noEngine.mjs'); if (!noEngineAllowed()) { console.log(noEngineRefusal('mw-lint')); console.log('MW-LINT: FAIL fail=1 warn=0 (engine 1)'); process.exit(1); } }
  const roots = [...A.pos];
  if (A.val('bundle')) roots.push(bundleFromArg(A.val('bundle')));
  if (!roots.length) { console.error(`usage: ${USAGE}`); process.exit(2); }
  const files = roots.flatMap((r) => walk(path.resolve(r)));
  const found = []; // [file, item]
  for (const f of files) {
    let j; try { j = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { continue; }
    for (const [it, bank] of itemsOf(j)) found.push([f, it, bank || isBankPath(f)]);
  }
  const needCore = found.some(([, it]) => /^math-workspace/.test(str(it.type)));
  const notes = [];
  let M = null, P = null;
  if (needCore) {
    if (A.has('no-engine')) notes.push('math core off (--no-engine): core rules skipped');
    else { const r = await loadMathCore(A.val('engine') ? [A.val('engine')] : []); M = r.M; P = r.P || null; if (r.note) notes.push(r.note); }
  }
  const fails = {}, warns = {};
  // --require-engine (bank-close, bank-check): a missing or broken math core is a FAIL, not a quiet pass
  if (needCore && A.has('require-engine') && notes.length) (fails['engine-missing'] ||= []).push(...notes.map(() => 'engine'));
  const VERBOSE = A.has('verbose');
  const lines = [];
  if (fails['engine-missing']) lines.push(`FAIL engine-missing: ${notes.join('; ')}. Pass --engine <coauthor checkout> or set COAUTHOR_ENGINE`);
  const { isNewBank, bundleOfBankFile } = await import('../tools/staged-generation/lib/newBank.mjs');
  for (const [f, it, sober] of found) {
    const bankMode = isBankPath(f) ? (isNewBank(bundleOfBankFile(f)) ? 'new' : 'legacy') : undefined;
    for (const x of lintItem(it, M, P, { sober, bankMode })) {
      const bag = x.level === 'FAIL' ? fails : warns;
      (bag[x.rule] ||= []).push(`${it.id || path.basename(f, '.json')}`);
      lines.push(`${x.level} ${x.rule} ${it.id || path.basename(f)}: ${x.msg}`);
    }
  }
  const show = (arr) => (VERBOSE || arr.length <= 8 ? arr.join(', ') : `${arr.slice(0, 8).join(', ')}, ... (+${arr.length - 8})`);
  const per = (bag) => Object.entries(bag).map(([r, a]) => `${r} ${a.length}`);
  const shown = VERBOSE ? lines : lines.slice(0, 60);
  console.log(`${shown.join('\n')}${shown.length ? '\n' : ''}${lines.length > shown.length ? `... (+${lines.length - shown.length} more; --verbose)\n` : ''}${notes.map((n) => `note: ${n}`).join('\n')}${notes.length ? '\n' : ''}checked ${found.length} math-workspace item(s) in ${files.length} file(s)`);
  void show;
  const nf = Object.values(fails).reduce((s, a) => s + a.length, 0), nw = Object.keys(warns).length;
  console.log(`MW-LINT: ${nf ? 'FAIL' : 'PASS'} fail=${nf} warn=${nw}${nf || nw ? ` (${[...per(fails), ...per(warns)].join(', ')})` : ''}`);
  process.exit(nf ? 1 : 0);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
