#!/usr/bin/env node
// thinking-lint - checks on the P-045 S1 thinking-layer fields of mcq-single@2, poe-predict@1, sequence-order@1 and semantic-descriptive@2
// (read only; writes nothing). validate.mjs runs lintItem on every such question/block file and lintLesson on every lesson.
//
//   node validators/thinking-lint.mjs <file|dir> [...]     question/block JSON (a bank's items[].question too) and lessons
//   [--engine <coauthor checkout>] [--no-engine] [--coverage]
// Exit 1 on any FAIL, else 0. Last line: THINKING-LINT: <PASS|FAIL> fail=<n> warn=<n>
// The teach-quill chain rule runs the engine's lintChain (src/core/metacog/teachQuill.js), found via --engine,
// $COAUTHOR_ENGINE or a coauthor checkout next to or above the kit. Not found: one note, rule skipped.
//
// mcq-single@2 and poe-predict@1 (options[], reasons):
// FAIL
//   confidence-shape     confidence is not true/false
//   recall-shape         recall is not "commit"
//   recall-poe           recall on poe-predict (mcq-single only)
//   misconception-unknown an option misconception that is in none of the kit lists (docs/misconceptions-science.json, -sst.json, math-mistakes.json)
//                        nor the bundle-root misconceptions.json
//   probe-shape          option probe is not { en }
//   tag-inert            a misconception key inside predict-grid@1, sequence-order@1 or match-categorize@1 (the engine reads option
//                        tags of mcq / poe / assertion-reason only: the tag logs a test and can never show a miss)
//   whatif-shape         option whatIf is not { text: { en }, world?: string }
//   probe-and-whatif     one option has both probe and whatIf
//   probe-on-correct     probe or whatIf on the correct option
//   reasons-shape        reasons has fewer than 2 entries, an entry without id or text.en, or a duplicate id
//   reason-key           correctReasonId is not one of the reasons ids
//   reason-key-orphan    correctReasonId without reasons (or reasons without correctReasonId)
// WARN
//   misconception-local  a misconception id found only in the bundle-root misconceptions.json (reuse a kit id when one fits)
//   misconception-dup    a kit-list id the bundle-root misconceptions.json repeats with no card (once per id per run; the copy
//                        exists only to carry the museum card: add it or drop the copy)
//   probe-many           probe/whatIf on more than 2 options of one item (cap: the 1-2 most tempting distractors)
//   probe-no-feedback    a probe/whatIf option with no feedback (the verdict has nothing to show after it)
//   probe-poe            probe/whatIf on poe-predict (the block does not read them)
//   probe-has-key        an mcq option probe shares 3+ content words (5+ letters) with the correct option (a probe asks, never gives the key)
// sequence-order@1:
// FAIL
//   decoy-shape          decoys not an array of { id, text }, or an id twice
//   decoy-clash          a decoy id that is also an item id or in correctOrder
//   rate-shape           rateBefore / rateAfter is not { en }
//   cardbeat-key         a cardBeat key that is not an item id (or decoy id)
//   cardbeat-shape       a cardBeat value that is not a number or string
//   teach-shape          teach is not { quiz: [...] } (ask / prompt must be { en })
//   teach-chain          lintChain (engine) errors for chain { id, links: items + decoys, quiz }
// WARN
//   cardbeat-value       a cardBeat number that is not a whole number >= 0 (the plugin reads whole beats only)
//   cardbeat-no-sim      cardBeat without simulation.src (nothing to seek)
//   cardbeat-not-seekable cardBeat with a scene file that has no static SEEKABLE = true (the cards cannot seek it)
//   teach-quiz-count     WARN: a teach quiz is not 3 items (fun spec: 3 per chain; 1+ is valid)
//   teach-needs-decoy    a teach quiz item whose needs names a decoy
// semantic-descriptive@2 (P-045 S2; fields documented in src/core/metacog/descriptiveThinking.js):
// FAIL
//   kind-unknown         rubric[].kind not a point kind (definition cause effect mechanism example equation point consequence perspective)
//   selfmark-shape       selfMark is not true/false
//   wrongidea-shape      rubric[].wrongIdeas[] not { id, anchors: [>=1 string], probe }, or an id twice in the item
//   probe-shape          a probe (wrongIdeas[].probe, rubric[].probes, formatChecks[].probe): kind not ask/whatIf/contrast;
//                        ask/whatIf need text.en; whatIf needs expected[>=1]; contrast needs exactly 2 samples
//                        { text.en, earns: bool } with exactly one earns:true, and why.en
//   probes-shape         rubric[].probes has a key other than missing / partial
//   samples-shape        samples not an array of <= 3 { id, text.en, marks } (marks: only rubric ids, values covered|partial|missed), or an id twice
//   mustnot-shape        formatChecks[].mustNot not true/false, point not a rubric id, or a pattern that is not a valid regex
//   misconception-unknown a wrongIdeas[].tag in neither the kit lists nor the bundle-root misconceptions.json
//   threshold-shape      thresholds.wrongIdea not a number 0..1, or thresholds.whatIf not { high, low } numbers 0..1 with low < high
// WARN
//   wrongidea-many       more than 4 wrongIdeas on one point
//   perspective-no-probe a perspective point with no probes.missing (the generic "Who else is affected?" fires)
//   samples-no-marks-all a sample that marks fewer than all rubric points
//   selfmark-coach       selfMark with mode coach (ignored)
//   on-v1                any of these fields on semantic-descriptive@1 (ignored)
//   mustnot-model        a formatChecks mustNot pattern that matches the item's own model text (explanation, or a sample marking every point covered)
//   bank-thresholds      items of one bank file with different thresholds.wrongIdea (copy one value across a bank)
// evidence-board@1 (P-045 S4; engine boardProblems in src/core/metacog/evidenceBoard.js, loaded with teachQuill.js):
// FAIL / WARN  board-<code>  every boardProblems code (claim, skin, cards, answers, reasons, pivot, stakeholders, vote ...)
// predict-grid@1 (P-045 S3; engine gridProblems in src/core/metacog/predictGrid.js, loaded with teachQuill.js):
// FAIL / WARN  grid-<code>   every gridProblems code (shape, columns, answers, observed, worlds ...; warn: same-columns,
//                            no-winner, all-win). Engine not found: rule skipped with the teach-chain note.
// Sim worlds on a block's simulation (content-block@1 world / worlds / breakIt; SceneWorlds.js in simulations-kit):
// FAIL
//   world-shape          simulation.world not a string, or worlds not true / an array of >= 2 ids
//   breakit-shape        breakIt not an array, or a goal with problems (goalProblems: id, goal text, when{} predicate)
//   breakit-per-world    more than one break-it goal for one start world (cap: one break-it per world)
//   probe-world-shape    options[].probe.world / whatIf.world not a string
// What-if grid (P-085; engine whatIf.js gridProblems, loaded with teachQuill.js): content-block@1 simulation.whatIf
// (truth: the scene's static outcome, read from its source) and the no-sim whatIf { levers, outputs, params, derive }:
// FAIL whatif-<code>    every gridProblems code (shape, levers, outputs, lever-noop, param-unknown, output-unknown,
//                       world-unknown); whatif-outcome-missing / whatif-outcome-impure (no static outcome, or it reads
//                       this / the page / a clock / Math.random); whatif-expr (no-sim derive cannot be worked out);
//                       misconception-unknown on levers[].misconceptions[].misconception
// WARN whatif-dead (every lever leaves every output the same), whatif-nan, whatif-scene (scene file not found)
// Whether the ids exist in the scene's WORLDS: tools/sim-test/worlds-audit.mjs (it imports the scene).
// Lesson level (lintLesson, resolves blockRef files like flow-lint):
// WARN
// Guidance: reasons ("Prove it") on about half of a lesson's MCQs, and on every MCQ with a tempting distractor (an option
// with probe, whatIf or misconception). n = mcq-single@2 count, w = those with reasons, t = those with a tempting distractor.
//   whatif-many          (P-085) more than 1 what-if grid (maths turn.grid, block whatIf / simulation.whatIf) on a lesson spine;
//                        a decision-problem@1's own whatIf does not count (it opens after the steps)
//   reasons-missing      a tempting MCQ without reasons (one finding per lesson, lists the ids)
//   reasons-few          n >= 2 and w < floor(n/2)
//   reason-key-first     3+ items with reasons and correctReasonId, over 60% with the correct reason listed first (shuffle the key)
//   key-longest          4+ mcq-single@2, over 50% with the correct option strictly the longest text (same measure as bank-lint mcq-key-longest)
//   reasons-many         w > max(ceil(n/2)+1, t) and an MCQ with reasons has no tempting distractor
// Module level (lintModule, walks lessons[].lessonRef then blockRef files; validate.mjs runs it on modules):
// WARN
//   teach-per-module     more than one sequence-order teach chain in a module (CARD: one teach-Quill per module)
//   misconception-sparse the module's MCQ / POE options (plus maths mistakeIds) tag fewer distinct ids than it has
//                        lessons with MCQ / POE items (norm: at least 1 per lesson; P-086 misconception record)
//   misconception-one-item ids tested by only one item in the module: a learner can only reach "held" from two
//                        different items (or one confident miss), so list them and add a second item where it matters
//   idea-unknown         an id at another tag spot (what-if lever x output misconception, ...) that is in none of the kit
//                        lists (science, sst, maths) nor the bundle misconceptions.json (options / wrongIdeas / mistakeId
//                        have their own rules here and in mw-lint)
// --coverage: also print the per-id item coverage table of each module (id, items, lessons, in kit list or not).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { goalProblems } from '../simulations-kit/src/simulations/base/SceneWorlds.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const KIT_ROOT = path.resolve(HERE, '..');
const idsOf = (f) => { const s = new Set(); try { for (const x of JSON.parse(fs.readFileSync(path.join(KIT_ROOT, 'docs', f), 'utf8')).ids) s.add(x.id); } catch { /* missing */ } return s; };
export const SCIENCE_IDS = idsOf('misconceptions-science.json');
export const SST_IDS = idsOf('misconceptions-sst.json');

/** Ids of docs/misconceptions-science.json and -sst.json. Empty set = both files missing: the id rule is skipped. */
export const MISCONCEPTION_IDS = (() => {
  const s = new Set();
  for (const f of ['misconceptions-science.json', 'misconceptions-sst.json']) {
    try { for (const x of JSON.parse(fs.readFileSync(path.join(KIT_ROOT, 'docs', f), 'utf8')).ids) s.add(x.id); } catch { /* missing: skip */ }
  }
  return s;
})();

/** Ids of docs/math-mistakes.json (maths mistakeId). */
export const MATH_MISTAKE_IDS = (() => {
  const s = new Set();
  try { for (const x of JSON.parse(fs.readFileSync(path.join(KIT_ROOT, 'docs', 'math-mistakes.json'), 'utf8')).ids) s.add(x.id); } catch { /* missing: skip */ }
  return s;
})();

/**
 * Ids an item tests, the same walk as the engine's idsTestedBy (src/core/metacog/misconceptions.js):
 * [{ id, spot }] with spot 'option' | 'wrongIdea' | 'mistakeId' | 'other'.
 */
export function itemIdeas(data) {
  const out = [];
  const seen = new Set();
  const add = (v, spot) => { if (typeof v === 'string' && v && !seen.has(v)) { seen.add(v); out.push({ id: v, spot }); } };
  const walk = (v, depth, parentKey) => {
    if (!v || typeof v !== 'object' || depth > 8) return;
    if (Array.isArray(v)) { for (const x of v) walk(x, depth + 1, parentKey); return; }
    for (const [k, x] of Object.entries(v)) {
      if (k === 'misconception') add(x, parentKey === 'options' ? 'option' : 'other');
      else if (k === 'mistakeId') add(x, 'mistakeId');
      else if (k === 'tag' && parentKey === 'wrongIdeas') add(x, 'wrongIdea');
      else if (x && typeof x === 'object') walk(x, depth + 1, k);
    }
  };
  walk(data, 0, null);
  return out;
}

/** Ids of a bundle-root misconceptions.json (empty set when none). bundleDir = the bundle root. */
const localCache = new Map();
export function bundleMisconceptionIds(bundleDir) {
  if (!bundleDir) return new Set();
  const k = path.resolve(bundleDir);
  if (!localCache.has(k)) {
    const s = new Set();
    s.noCard = new Set();
    try { for (const x of JSON.parse(fs.readFileSync(path.join(k, 'misconceptions.json'), 'utf8')).ids || []) if (x && x.id) { s.add(x.id); if (!x.card) s.noCard.add(x.id); } } catch { /* none */ }
    localCache.set(k, s);
  }
  return localCache.get(k);
}
/** A bundle manifest.json (has bundleId, lessons or modules), not any file of that name. */
const isManifest = (d) => { try { const m = JSON.parse(fs.readFileSync(path.join(d, 'manifest.json'), 'utf8')); return !!(m && (m.bundleId || Array.isArray(m.lessons) || Array.isArray(m.modules))); } catch { return false; } };
/** The bundle root of a file: the nearest dir holding bundle.json or a bundle manifest.json (P-136: nested
 *  paths like courses/grade9/science/<b>/), else courses/<b>/, else null. */
export function bundleRootOf(file) {
  for (let d = path.dirname(path.resolve(file)), k = 0; k < 8; k++, d = path.dirname(d)) {
    if (fs.existsSync(path.join(d, 'bundle.json')) || isManifest(d)) return d;
    if (path.basename(path.dirname(d)) === 'courses') return d;
    if (path.dirname(d) === d) break;
  }
  return null;
}
/** P-136: an id in the kit list AND the bundle misconceptions.json: one WARN per id per run (drop the bundle copy). */
const dupSeen = new Set();
function dupWarn(id, where, add, local) {
  if (dupSeen.has(id) || !local?.noCard?.has(id)) return;
  dupSeen.add(id);
  add('WARN', 'misconception-dup', where(`"${id}" is in the kit list and the bundle misconceptions.json: it has no card: add the museum card or drop the copy`));
}
/** Kit id: ok (WARN misconception-dup when the bundle repeats it). Only in the bundle misconceptions.json: WARN (docs/thinking-layer.md Museum). Neither: FAIL. */
function checkMisconception(id, where, add, local) {
  if (typeof id !== 'string') return add('FAIL', 'misconception-unknown', where('must be a string id'));
  if (!MISCONCEPTION_IDS.size) return;
  if (MISCONCEPTION_IDS.has(id) || MATH_MISTAKE_IDS.has(id)) { if (local && local.has(id)) dupWarn(id, where, add, local); return; }
  if (local && local.has(id)) return add('WARN', 'misconception-local', where(`"${id}" is only in the bundle misconceptions.json, not the kit lists: reuse a kit id or add it there`));
  add('FAIL', 'misconception-unknown', where(`"${id}" is not in docs/misconceptions-science.json, misconceptions-sst.json, math-mistakes.json or the bundle misconceptions.json`));
}

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const hasEn = (v) => isObj(v) && typeof v.en === 'string' && v.en.trim() !== '';
const jsonRef = (r) => (r.endsWith('.json') ? r : `${r}.json`);
const readJ = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };

/** The engine's teachQuill.js, or { T: null, note }. */
export async function loadTeachQuill(dirs = []) {
  const c = [...dirs, process.env.COAUTHOR_ENGINE];
  for (const base of [KIT_ROOT, process.cwd()]) for (let d = path.resolve(base), k = 0; k < 4; k++, d = path.dirname(d)) c.push(d, path.join(d, 'coauthor'));
  const dir = [...new Set(c.filter(Boolean).map((d) => path.resolve(d)))].find((d) => fs.existsSync(path.join(d, 'src', 'core', 'metacog', 'teachQuill.js')));
  if (!dir) return { T: null, note: 'engine teachQuill.js not found (pass --engine <coauthor checkout> or set COAUTHOR_ENGINE): teach-chain rule skipped' };
  try {
    const T = { ...(await import(pathToFileURL(path.join(dir, 'src', 'core', 'metacog', 'teachQuill.js')).href)) };
    try { T.gridProblems = (await import(pathToFileURL(path.join(dir, 'src', 'core', 'metacog', 'predictGrid.js')).href)).gridProblems; } catch { /* older engine: grid rule skipped */ }
    try { T.boardProblems = (await import(pathToFileURL(path.join(dir, 'src', 'core', 'metacog', 'evidenceBoard.js')).href)).boardProblems; } catch { /* older engine: board rule skipped */ }
    try { T.decisionPath = await import(pathToFileURL(path.join(dir, 'src', 'core', 'metacog', 'decisionPath.js')).href); } catch { /* older engine: decision-problem rules skipped */ }
    try { T.whatIf = await import(pathToFileURL(path.join(dir, 'src', 'core', 'metacog', 'whatIf.js')).href); } catch { /* older engine: what-if rules skipped */ }
    try { T.socraticEpisode = await import(pathToFileURL(path.join(dir, 'src', 'core', 'metacog', 'socraticEpisode.js')).href); } catch { /* older engine: socratic-episode rules skipped */ }
    try { T.sceneWorlds = await import(pathToFileURL(path.join(dir, 'src', 'simulations', 'base', 'SceneWorlds.js')).href); } catch { /* older engine */ }
    T.engineDir = dir;
    return { T, dir };
  } catch (e) { return { T: null, note: `teachQuill.js failed to load: ${String(e.message || e).slice(0, 100)}: teach-chain rule skipped` }; }
}

// Course scenes import bare simulations/... specifiers; register the kit sim-test resolve hook once so plain node can load them.
let sceneLoaderTried = false;
async function registerSceneLoader() {
  if (sceneLoaderTried) return;
  sceneLoaderTried = true;
  const hook = path.join(KIT_ROOT, 'tools', 'sim-test', 'loader.mjs');
  try {
    const mod = await import('node:module');
    if (typeof mod.register === 'function' && fs.existsSync(hook)) mod.register(pathToFileURL(hook).href);
  } catch { /* older node: scene rules may skip; run under tools/sim-test/run.mjs exec */ }
}

/**
 * The scene class a decision-problem item attaches (item.simulation.src), by dynamic import, or { cls: null, note }.
 * A scene that needs the sim-test host (bare simulations/ imports, DOM) may not load here: the scene rules are then skipped with the note.
 */
export async function loadSceneClass(data, T = null, file = null) {
  const src = data?.simulation?.src;
  if (typeof src !== 'string' || !src) return { cls: null, note: 'no simulation.src: scene rules skipped' };
  const f = resolveScene(src, file, T);
  if (!f) return { cls: null, note: `scene ${src} not found next to the bundle or in the engine: scene rules skipped` };
  await registerSceneLoader();
  try {
    const mod = await import(pathToFileURL(f).href);
    const isScene = (v) => typeof v === 'function' && (typeof v.outcome === 'function' || isObj(v.METHODS) || isObj(v.EPISODE_STATES) || Array.isArray(v.CONTROLS));
    const list = Object.values(mod).filter(isScene);
    const cls = isScene(mod.default) ? mod.default : (list.length === 1 ? list[0] : null);
    return cls ? { cls } : { cls: null, note: `scene ${src} exports no single scene class: scene rules skipped` };
  } catch (e) { return { cls: null, note: `scene ${src} did not import (${String(e.message || e).split('\n')[0].slice(0, 80)}): dp-* scene rules SKIPPED; rerun as node tools/sim-test/run.mjs exec validators/validate.mjs <file>` }; }
}

/** Findings for one question/block object: [{ level: 'FAIL'|'WARN', rule, msg }]. T = teachQuill module or null. */
export function lintItem(data, T = null, local = null, opts = {}) {
  const out = [];
  const add = (level, rule, msg) => out.push({ level, rule, msg });
  const type = String(data?.type || '');
  const mcq = /^mcq-single@2/.test(type), poe = /^poe-predict/.test(type), seq = /^sequence-order/.test(type);
  if (mcq || poe) lintChoice(data, mcq, poe, add, local);
  if (mcq) lintProbeKey(data, add);
  if (seq) lintSeq(data, T, add, opts.file || null);
  if (/^(predict-grid|sequence-order|match-categorize)@/.test(type)) lintInertTags(data, add);
  if (/^semantic-descriptive@[12]/.test(type)) lintDescriptive(data, /^semantic-descriptive@2/.test(type), add, local);
  if (/^semantic-descriptive@2/.test(type)) lintMustNotModel(data, add);
  if (/^evidence-board@/.test(type) && T?.boardProblems) {
    for (const p of T.boardProblems(data)) add(p.level === 'warn' ? 'WARN' : 'FAIL', `board-${p.code}`, `${p.where}: ${p.detail}`);
  }
  if (/^predict-grid@/.test(type) && T?.gridProblems) {
    for (const p of T.gridProblems(data)) add(p.level === 'warn' ? 'WARN' : 'FAIL', `grid-${p.code}`, `${p.where}: ${p.detail}`);
  }
  if (/^decision-problem@/.test(type)) {
    if (!T?.decisionPath?.itemProblems) add('WARN', 'dp-engine', 'engine decisionPath.js not found: decision-problem rules skipped');
    else {
      const known = new Set([...MISCONCEPTION_IDS, ...MATH_MISTAKE_IDS, ...(local || [])]);
      for (const p of T.decisionPath.itemProblems(data, opts.SceneClass || null, { knownIds: known.size ? known : undefined })) add(p.level === 'WARN' || p.level === 'warn' ? 'WARN' : 'FAIL', p.code, p.msg);
    }
  }
  if (isObj(data?.simulation)) lintWorlds(data.simulation, add);
  if (!/^decision-problem@/.test(type) && (isObj(data?.simulation?.whatIf) || data?.whatIf !== undefined)) lintWhatIf(data, T, add, local, opts.file || null);
  if (mcq) for (const o of data.options || []) for (const k of ['probe', 'whatIf']) {
    if (isObj(o?.[k]) && o[k].world != null && (typeof o[k].world !== 'string' || !o[k].world)) add('FAIL', 'probe-world-shape', `option ${o.id}: ${k}.world must be a world id string`);
  }
  return out;
}

function lintWorlds(sim, add) {
  if (sim.world != null && (typeof sim.world !== 'string' || !sim.world)) add('FAIL', 'world-shape', 'simulation.world must be a world id string');
  if (sim.worlds != null && sim.worlds !== true && !(Array.isArray(sim.worlds) && sim.worlds.length >= 2 && sim.worlds.every((w) => typeof w === 'string' && w))) {
    add('FAIL', 'world-shape', 'simulation.worlds must be true or an array of >= 2 world ids');
  }
  if (sim.breakIt == null) return;
  if (!Array.isArray(sim.breakIt)) { add('FAIL', 'breakit-shape', 'simulation.breakIt must be an array of goals'); return; }
  const per = new Map();
  for (const g of sim.breakIt) {
    for (const p of goalProblems(g)) add('FAIL', 'breakit-shape', `breakIt ${p.goal}: ${p.detail}`);
    const k = g?.world || '(start)';
    per.set(k, (per.get(k) || 0) + 1);
  }
  for (const [k, n] of per) if (n > 1) add('FAIL', 'breakit-per-world', `${n} break-it goals for world ${k} (cap: one per world)`);
}

// ---------------------------------------------------------------- what-if grid (P-085)

/** The text of a static method's body (brace matched), or null. */
function staticBody(src, name) {
  const m = new RegExp(`static\\s+${name}\\s*\\(`).exec(src);
  if (!m) return null;
  let i = src.indexOf('(', m.index), d = 0;
  for (; i < src.length; i++) { if (src[i] === '(') d++; else if (src[i] === ')') { d--; if (!d) break; } }
  const args = src.slice(src.indexOf('(', m.index) + 1, i);
  const open = src.indexOf('{', i);
  if (open < 0) return null;
  let j = open; d = 0;
  for (; j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}') { d--; if (!d) break; } }
  return { args, body: src.slice(open + 1, j) };
}

/** What a scene file declares, read from its source: { params, worlds, outcome: { args, body } | null }. */
export function sceneFacts(src) {
  const s = String(src).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\])\/\/[^\n]*/g, '$1');
  const block = (name) => { const m = new RegExp(`static\\s+${name}\\s*=\\s*([\\[{])`).exec(s); if (!m) return ''; const o = m[1], c = o === '[' ? ']' : '}'; let i = m.index + m[0].length - 1, d = 0; for (let j = i; j < s.length; j++) { if (s[j] === o) d++; else if (s[j] === c) { d--; if (!d) return s.slice(i, j + 1); } } return ''; };
  const ctl = block('CONTROLS');
  const params = new Set([...ctl.matchAll(/\bid\s*:\s*['"]([\w-]+)['"]/g)].map((x) => x[1]));
  const wb = block('WORLDS');
  const worlds = [];
  if (wb) {
    let d = 0, key = '';
    for (let i = 1; i < wb.length - 1; i++) {
      const ch = wb[i];
      if (ch === '{' || ch === '[') d++; else if (ch === '}' || ch === ']') d--;
      else if (d === 0) { key += ch; const m = /([\w-]+|'[^']+'|"[^"]+")\s*:\s*$/.exec(key); if (m && wb.slice(i + 1).trimStart()[0] === '{') { worlds.push(m[1].replace(/['"]/g, '')); key = ''; } if (ch === ',') key = ''; }
    }
    for (const m of wb.matchAll(/params\s*:\s*\{([^{}]*)\}/g)) for (const k of m[1].matchAll(/([\w-]+)\s*:/g)) params.add(k[1]);
  }
  const outcome = staticBody(s, 'outcome');
  if (outcome) for (const k of outcome.args.replace(/=[^,}]*/g, '').matchAll(/[\w$]+/g)) params.add(k[0]);
  let keys = null;
  if (outcome) { const r = /return\s*\{([\s\S]*?)\}\s*;?\s*$/.exec(outcome.body.trim()); if (r) keys = topLevelKeys(r[1]); }
  return { params: [...params], worlds, outcome, outcomeKeys: keys };
}

/** The keys of an object literal body, split at top-level commas only: { a, dir: f(p, q), dist } -> a, dir, dist. */
function topLevelKeys(body) {
  const keys = [];
  let d = 0, cur = '';
  const take = () => { const m = /^\s*['"]?([\w$]+)['"]?\s*(?::|$)/.exec(cur); if (m) keys.push(m[1]); cur = ''; };
  for (const ch of body) {
    if ('([{'.includes(ch)) d++; else if (')]}'.includes(ch)) d--;
    if (ch === ',' && d === 0) take(); else cur += ch;
  }
  take();
  return keys;
}

function resolveScene(src, file, T) {
  if (typeof src !== 'string' || !src) return null;
  if (src.startsWith('/')) {
    const dir = T?.engineDir;
    const rel = src.replace(/^\/(coauthor\/)?/, '');
    return dir && fs.existsSync(path.join(dir, rel)) ? path.join(dir, rel) : null;
  }
  const root = file ? bundleRootOf(file) : null;
  return root && fs.existsSync(path.join(root, src)) ? path.join(root, src) : null;
}

function lintWhatIf(data, T, add, local, file) {
  const sim = isObj(data?.simulation?.whatIf);
  const spec = sim ? data.simulation.whatIf : data.whatIf;
  const W = T?.whatIf;
  if (!isObj(spec)) { add('FAIL', 'whatif-shape', `${sim ? 'simulation.whatIf' : 'whatIf'} must be an object { levers, outputs${sim ? '' : ', params, derive'} }`); return; }
  if (sim && data.whatIf !== undefined) add('FAIL', 'whatif-shape', 'a block has at most one what-if grid: whatIf and simulation.whatIf both set');
  if (!W) { add('WARN', 'whatif-engine', 'engine whatIf.js not found: what-if rules skipped'); return; }
  const where = sim ? 'simulation.whatIf' : 'whatIf';
  const report = (list) => { for (const p of list) add(p.level === 'warn' ? 'WARN' : 'FAIL', `whatif-${p.code}`, `${where} ${p.where ?? ''}: ${p.detail}`); };
  for (const l of Array.isArray(spec.levers) ? spec.levers : []) for (const x of Array.isArray(l?.misconceptions) ? l.misconceptions : []) {
    if (isObj(x) && typeof x.misconception === 'string' && x.misconception) checkMisconception(x.misconception, (m) => `${where} lever ${l.id}: ${m}`, add, local);
  }
  if (!sim) {
    const params = isObj(spec.params) ? spec.params : null;
    if (!params || !Object.keys(params).length || Object.values(params).some((v) => typeof v !== 'number')) add('FAIL', 'whatif-shape', 'whatIf.params must be { <name>: number } (the before state)');
    if (spec.derive !== undefined && !isObj(spec.derive)) add('FAIL', 'whatif-shape', 'whatIf.derive must be { <name>: "expr" }');
    if (data.simulation?.src) add('WARN', 'whatif-shape', 'the block has a simulation: put the grid on simulation.whatIf so the scene shows the change');
    const names = Object.keys(params || {});
    report(W.gridProblems(spec, { params: names, outputs: [...names, ...Object.keys(isObj(spec.derive) ? spec.derive : {})], host: 'nosim' }));
    if (!params) return;
    let t;
    try { t = W.truthsFor(W.normGrid(spec), W.exprTruth(params, isObj(spec.derive) ? spec.derive : {})); } catch (e) { add('FAIL', 'whatif-expr', `whatIf cannot be worked out: ${String(e.message || e).slice(0, 120)}`); return; }
    lintTruths(W, spec, t, where, add);
    return;
  }
  // simulation.whatIf: the scene's static outcome is the truth.
  const f = resolveScene(data.simulation.src, file, T);
  if (!f) { report(W.gridProblems(spec, { host: 'sim' })); add('WARN', 'whatif-scene', `${where}: scene file ${data.simulation.src} not found from here: param / outcome checks skipped (tools/sim-test/worlds-audit.mjs imports it)`); return; }
  const facts = sceneFacts(fs.readFileSync(f, 'utf8'));
  if (!facts.outcome) { add('FAIL', 'whatif-outcome-missing', `${where}: ${path.basename(f)} has no static outcome(params): the grid has no truth`); report(W.gridProblems(spec, { host: 'sim', params: facts.params, worlds: facts.worlds })); return; }
  if (/\bthis\b/.test(facts.outcome.body)) add('FAIL', 'whatif-outcome-impure', `${where}: ${path.basename(f)} static outcome(params) reads \`this\`: it must use only its params`);
  if (/\b(document|window|Math\.random|Date\.now|performance\.now|localStorage)\b/.test(facts.outcome.body)) add('FAIL', 'whatif-outcome-impure', `${where}: ${path.basename(f)} static outcome(params) reads the page, a clock or a random number`);
  const extra = isObj(spec.params) ? Object.keys(spec.params).filter((k) => !facts.params.includes(k)) : [];
  if (extra.length) add('FAIL', 'whatif-param-unknown', `${where}.params: ${extra.join(', ')} not a CONTROLS id, world param or outcome argument of ${path.basename(f)}`);
  report(W.gridProblems(spec, { host: 'sim', params: facts.params, worlds: facts.worlds, ...(facts.outcomeKeys ? { outputs: facts.outcomeKeys } : {}) }));
}

function lintTruths(W, spec, t, where, add) {
  for (const [lid, r] of Object.entries(t)) {
    if (r.error) { add('FAIL', 'whatif-expr', `${where} lever ${lid}: ${r.error.slice(0, 120)}`); return; }
    const nul = r.rows.find((x) => x.verdict == null);
    if (nul) add('WARN', 'whatif-nan', `${where} lever ${lid}: output ${nul.outputId} has no value before or after`);
  }
  if (W.deadGrid(W.normGrid(spec), t)) add('WARN', 'whatif-dead', `${where}: every lever leaves every output the same: nothing to predict but "same"`);
}

function lintChoice(data, mcq, poe, add, local = null) {
  if (data.confidence !== undefined && typeof data.confidence !== 'boolean') add('FAIL', 'confidence-shape', 'confidence must be true or false');
  if (data.recall !== undefined) {
    if (poe) add('FAIL', 'recall-poe', 'recall works on mcq-single@2 only');
    else if (data.recall !== 'commit') add('FAIL', 'recall-shape', 'recall must be "commit"');
  }
  const options = Array.isArray(data.options) ? data.options : [];
  let probed = 0;
  for (const o of options) {
    if (!isObj(o)) continue;
    const w = (m) => `option ${o.id}: ${m}`;
    if (o.misconception !== undefined) checkMisconception(o.misconception, (m) => w(`misconception ${m}`), add, local);
    const hasProbe = o.probe !== undefined, hasWhat = o.whatIf !== undefined;
    if (hasProbe && !hasEn(o.probe)) add('FAIL', 'probe-shape', w('probe must be { en: "..." }'));
    if (hasWhat && !(isObj(o.whatIf) && hasEn(o.whatIf.text) && (o.whatIf.world === undefined || typeof o.whatIf.world === 'string'))) add('FAIL', 'whatif-shape', w('whatIf must be { text: { en }, world?: string }'));
    if (hasProbe && hasWhat) add('FAIL', 'probe-and-whatif', w('has both probe and whatIf (one per option: probe wins at runtime)'));
    if (hasProbe || hasWhat) {
      probed++;
      if (o.id !== undefined && o.id === data.correctOptionId) add('FAIL', 'probe-on-correct', w('probe/whatIf on the correct option'));
      if (!hasEn(o.feedback)) add('WARN', 'probe-no-feedback', w('probe/whatIf option has no feedback'));
      if (poe) add('WARN', 'probe-poe', w('poe-predict does not read probe/whatIf'));
    }
  }
  if (probed > 2) add('WARN', 'probe-many', `probe/whatIf on ${probed} options: keep to the 1-2 most tempting distractors`);
  const hasReasons = data.reasons !== undefined;
  if (hasReasons) {
    const rs = data.reasons;
    if (!Array.isArray(rs) || rs.length < 2) add('FAIL', 'reasons-shape', 'reasons needs at least 2 entries');
    else {
      const ids = rs.map((r) => (isObj(r) ? r.id : undefined));
      if (rs.some((r) => !isObj(r) || !r.id || !hasEn(r.text))) add('FAIL', 'reasons-shape', 'every reason needs id and text.en');
      if (new Set(ids).size !== ids.length) add('FAIL', 'reasons-shape', 'reason ids must be unique');
      if (data.correctReasonId !== undefined && !ids.includes(data.correctReasonId)) add('FAIL', 'reason-key', `correctReasonId "${data.correctReasonId}" is not one of the reasons`);
    }
  }
  if (!hasReasons && data.correctReasonId !== undefined) add('FAIL', 'reason-key-orphan', 'correctReasonId without reasons');
  if (hasReasons && data.correctReasonId === undefined) add('FAIL', 'reason-key-orphan', 'reasons without correctReasonId');
}

// copy of ALL_POINT_KINDS / MARKS in src/core/metacog/descriptiveThinking.js (the kit runs without the engine)
const POINT_KINDS = ['definition', 'cause', 'effect', 'mechanism', 'example', 'equation', 'point', 'consequence', 'perspective'];
const MARKS = ['covered', 'partial', 'missed'];
const unit = (n) => typeof n === 'number' && n >= 0 && n <= 1;

function lintProbe(p, where, add) {
  const bad = (m) => add('FAIL', 'probe-shape', `${where}: ${m}`);
  if (!isObj(p)) return bad('probe must be an object');
  if (!['ask', 'whatIf', 'contrast'].includes(p.kind)) return bad('kind must be ask, whatIf or contrast');
  if (p.kind !== 'contrast' && !hasEn(p.text)) bad(`${p.kind} needs text.en`);
  if (p.kind === 'whatIf' && !(Array.isArray(p.expected) && p.expected.length && p.expected.every((e) => typeof e === 'string' && e.trim()))) bad('whatIf needs expected: [>=1 string]');
  if (p.kind === 'contrast') {
    const s = p.samples;
    if (!Array.isArray(s) || s.length !== 2 || s.some((x) => !isObj(x) || !hasEn(x.text) || typeof x.earns !== 'boolean')) bad('contrast needs exactly 2 samples { text.en, earns: true|false }');
    else if (s.filter((x) => x.earns).length !== 1) bad('contrast needs exactly one sample with earns: true');
    if (!hasEn(p.why)) bad('contrast needs why.en');
    if (p.text !== undefined && !hasEn(p.text)) bad('contrast text must be { en }');
  }
}

function lintDescriptive(data, v2, add, local = null) {
  const fields = [];
  if (data.selfMark !== undefined) fields.push('selfMark');
  if (data.samples !== undefined) fields.push('samples');
  if (data.thresholds && (data.thresholds.wrongIdea !== undefined || data.thresholds.whatIf !== undefined)) fields.push('thresholds');
  const rubric = Array.isArray(data.rubric) ? data.rubric.filter(isObj) : [];
  for (const r of rubric) for (const k of ['kind', 'wrongIdeas', 'probes']) if (r[k] !== undefined) fields.push(`rubric.${k}`);
  for (const c of Array.isArray(data.formatChecks) ? data.formatChecks : []) for (const k of ['mustNot', 'point', 'probe']) if (isObj(c) && c[k] !== undefined) fields.push(`formatChecks.${k}`);
  if (!v2) { if (fields.length) add('WARN', 'on-v1', `semantic-descriptive@1 ignores: ${[...new Set(fields)].join(', ')}`); return; }
  const ids = new Set(rubric.map((r) => r.id));
  if (data.selfMark !== undefined) {
    if (typeof data.selfMark !== 'boolean') add('FAIL', 'selfmark-shape', 'selfMark must be true or false');
    else if (data.selfMark && data.mode === 'coach') add('WARN', 'selfmark-coach', 'selfMark is ignored in mode coach');
  }
  const seenIdea = new Set();
  for (const r of rubric) {
    const w = (m) => `point ${r.id}: ${m}`;
    if (r.kind !== undefined && !POINT_KINDS.includes(r.kind)) add('FAIL', 'kind-unknown', w(`kind "${r.kind}" is not one of ${POINT_KINDS.join(' ')}`));
    if (r.wrongIdeas !== undefined) {
      if (!Array.isArray(r.wrongIdeas)) add('FAIL', 'wrongidea-shape', w('wrongIdeas must be an array'));
      else {
        if (r.wrongIdeas.length > 4) add('WARN', 'wrongidea-many', w(`${r.wrongIdeas.length} wrongIdeas: keep to 4 or fewer`));
        for (const wi of r.wrongIdeas) {
          if (!isObj(wi) || typeof wi.id !== 'string' || !wi.id || !Array.isArray(wi.anchors) || !wi.anchors.length || wi.anchors.some((a) => typeof a !== 'string' || !a.trim()) || wi.probe === undefined) {
            add('FAIL', 'wrongidea-shape', w('wrongIdea must be { id, anchors: [>=1 string], probe }')); continue;
          }
          if (seenIdea.has(wi.id)) add('FAIL', 'wrongidea-shape', w(`wrongIdea id "${wi.id}" is used twice in the item`));
          seenIdea.add(wi.id);
          lintProbe(wi.probe, w(`wrongIdea ${wi.id} probe`), add);
          if (wi.tag !== undefined) checkMisconception(wi.tag, (m) => w(`wrongIdea ${wi.id}: tag ${m}`), add, local);
          if (wi.threshold !== undefined && !unit(wi.threshold)) add('FAIL', 'threshold-shape', w(`wrongIdea ${wi.id}: threshold must be a number 0..1`));
        }
      }
    }
    if (r.probes !== undefined) {
      if (!isObj(r.probes)) add('FAIL', 'probes-shape', w('probes must be { missing?, partial? }'));
      else {
        for (const [k, v] of Object.entries(r.probes)) {
          if (k !== 'missing' && k !== 'partial') { add('FAIL', 'probes-shape', w(`probes key "${k}": only missing and partial`)); continue; }
          for (const p of Array.isArray(v) ? v : [v]) lintProbe(p, w(`probes.${k}`), add);
        }
      }
    }
    if (r.kind === 'perspective' && !(isObj(r.probes) && r.probes.missing !== undefined)) add('WARN', 'perspective-no-probe', w('perspective point without probes.missing: the generic "Who else is affected?" fires'));
  }
  if (data.samples !== undefined) {
    const ss = data.samples;
    if (!Array.isArray(ss) || ss.length > 3) add('FAIL', 'samples-shape', 'samples must be an array of at most 3');
    else {
      const seen = new Set();
      for (const s of ss) {
        if (!isObj(s) || typeof s.id !== 'string' || !s.id || !hasEn(s.text) || !isObj(s.marks)) { add('FAIL', 'samples-shape', 'every sample needs id, text.en and marks'); continue; }
        if (seen.has(s.id)) add('FAIL', 'samples-shape', `sample id "${s.id}" is used twice`);
        seen.add(s.id);
        for (const [k, v] of Object.entries(s.marks)) {
          if (!ids.has(k)) add('FAIL', 'samples-shape', `sample ${s.id}: marks key "${k}" is not a rubric id`);
          if (!MARKS.includes(v)) add('FAIL', 'samples-shape', `sample ${s.id}: mark "${v}" for ${k} must be covered, partial or missed`);
        }
        if (ids.size && Object.keys(s.marks).filter((k) => ids.has(k)).length < ids.size) add('WARN', 'samples-no-marks-all', `sample ${s.id}: marks ${Object.keys(s.marks).length} of ${ids.size} points`);
      }
    }
  }
  for (const c of Array.isArray(data.formatChecks) ? data.formatChecks : []) {
    if (!isObj(c)) continue;
    const w = (m) => `formatCheck ${c.id}: ${m}`;
    if (c.mustNot !== undefined && typeof c.mustNot !== 'boolean') add('FAIL', 'mustnot-shape', w('mustNot must be true or false'));
    if (c.point !== undefined && !ids.has(c.point)) add('FAIL', 'mustnot-shape', w(`point "${c.point}" is not a rubric id`));
    if (c.mustNot !== undefined || c.point !== undefined) { try { new RegExp(c.pattern, c.flags ?? 'i'); } catch { add('FAIL', 'mustnot-shape', w('pattern is not a valid regex')); } }
    if (c.probe !== undefined) lintProbe({ kind: 'ask', ...(isObj(c.probe) ? c.probe : {}) }, w('probe'), add);
  }
  const th = data.thresholds;
  if (isObj(th)) {
    if (th.wrongIdea !== undefined && !unit(th.wrongIdea)) add('FAIL', 'threshold-shape', 'thresholds.wrongIdea must be a number 0..1');
    if (th.whatIf !== undefined && !(isObj(th.whatIf) && unit(th.whatIf.high) && unit(th.whatIf.low) && th.whatIf.low < th.whatIf.high)) add('FAIL', 'threshold-shape', 'thresholds.whatIf must be { high, low } numbers 0..1 with low < high');
  }
}

/** Bank-file level: items (question objects) of one bank should share thresholds.wrongIdea. */
export function lintBank(questions) {
  const vals = new Set();
  for (const q of questions) if (/^semantic-descriptive@2/.test(String(q?.type)) && typeof q.thresholds?.wrongIdea === 'number') vals.add(q.thresholds.wrongIdea);
  return vals.size > 1 ? [{ level: 'WARN', rule: 'bank-thresholds', msg: `thresholds.wrongIdea differs across the bank (${[...vals].join(', ')}): copy one value` }] : [];
}

function lintInertTags(data, add) {
  const walk = (v, where, depth) => {
    if (!v || typeof v !== 'object' || depth > 8) return;
    if (Array.isArray(v)) { v.forEach((x, i) => walk(x, `${where}[${i}]`, depth + 1)); return; }
    for (const [k, x] of Object.entries(v)) {
      if (k === 'misconception' && typeof x === 'string') add('FAIL', 'tag-inert', `${where}.misconception "${x}" is ignored by ${data.type} (only mcq / poe / assertion-reason options carry evidence)`);
      else walk(x, `${where}.${k}`, depth + 1);
    }
  };
  walk(data, 'item', 0);
}

const STOP = new Set(['about', 'above', 'after', 'again', 'because', 'before', 'being', 'below', 'between', 'could', 'during', 'every', 'first', 'their', 'there', 'these', 'those', 'through', 'under', 'until', 'where', 'which', 'while', 'would', 'should', 'other', 'other', 'think', 'thing', 'things']);
const contentWords = (t) => new Set(String(t || '').toLowerCase().replace(/\$[^$]*\$/g, ' ').split(/[^a-z]+/).filter((w) => w.length >= 5 && !STOP.has(w)));
const probeText = (p) => (isObj(p) ? (p.en ?? p.text?.en ?? '') : '');

function lintProbeKey(data, add) {
  const options = Array.isArray(data.options) ? data.options : [];
  const key = options.find((o) => o?.id === data.correctOptionId);
  if (!key) return;
  const kw = contentWords(key.text?.en);
  for (const o of options) {
    if (!isObj(o) || o === key) continue;
    for (const f of ['probe']) {
      if (o[f] === undefined) continue;
      const shared = [...contentWords(probeText(o[f]))].filter((w) => kw.has(w));
      if (shared.length >= 3) add('WARN', 'probe-has-key', `option ${o.id}: ${f} shares ${shared.length} words with the correct option (${shared.slice(0, 4).join(', ')}): a probe asks a question, it never gives the key`);
    }
  }
}

function lintMustNotModel(data, add) {
  const models = [];
  if (hasEn(data.explanation)) models.push(['explanation', data.explanation.en]);
  const pts = (Array.isArray(data.rubric) ? data.rubric : []).map((r) => r?.id);
  for (const sm of Array.isArray(data.samples) ? data.samples : []) {
    if (hasEn(sm?.text) && pts.length && pts.every((id) => isObj(sm.marks) && sm.marks[id] === 'covered')) models.push([`sample ${sm.id}`, sm.text.en]);
  }
  for (const c of Array.isArray(data.formatChecks) ? data.formatChecks : []) {
    if (!isObj(c) || c.mustNot !== true || typeof c.pattern !== 'string') continue;
    let re; try { re = new RegExp(c.pattern, typeof c.flags === 'string' ? c.flags : 'i'); } catch { continue; }
    for (const [name, text] of models) if (re.test(text)) add('WARN', 'mustnot-model', `formatChecks ${c.id}: the mustNot pattern matches the model text (${name}): a good answer would be marked down`);
  }
}

function lintSeq(data, T, add, file = null) {
  const items = Array.isArray(data.items) ? data.items : [];
  const itemIds = new Set(items.map((i) => i?.id));
  const correct = new Set(Array.isArray(data.correctOrder) ? data.correctOrder : []);
  let decoys = [];
  if (data.decoys !== undefined) {
    if (!Array.isArray(data.decoys) || data.decoys.some((d) => !isObj(d) || !d.id || !hasEn(d.text))) add('FAIL', 'decoy-shape', 'decoys must be an array of { id, text: { en } }');
    else {
      decoys = data.decoys;
      const ids = decoys.map((d) => d.id);
      if (new Set(ids).size !== ids.length) add('FAIL', 'decoy-shape', 'decoy ids must be unique');
      for (const id of ids) if (itemIds.has(id) || correct.has(id)) add('FAIL', 'decoy-clash', `decoy "${id}" is also an item / in correctOrder`);
    }
  }
  const decoyIds = new Set(decoys.map((d) => d.id));
  for (const k of ['rateBefore', 'rateAfter']) if (data[k] !== undefined && !hasEn(data[k])) add('FAIL', 'rate-shape', `${k} must be { en: "..." }`);
  if (data.cardBeat !== undefined) {
    if (!isObj(data.cardBeat)) add('FAIL', 'cardbeat-shape', 'cardBeat must be an object { itemId: beat }');
    else {
      for (const [k, v] of Object.entries(data.cardBeat)) {
        if (!itemIds.has(k) && !decoyIds.has(k)) add('FAIL', 'cardbeat-key', `cardBeat key "${k}" is not an item id`);
        if (typeof v !== 'number' && typeof v !== 'string') add('FAIL', 'cardbeat-shape', `cardBeat.${k} must be a number or string`);
        else if (typeof v === 'string' || !Number.isInteger(v) || v < 0) add('WARN', 'cardbeat-value', `cardBeat.${k} should be a whole number >= 0 (the plugin reads whole beats)`);
      }
      if (!data.simulation?.src) add('WARN', 'cardbeat-no-sim', 'cardBeat without simulation.src: nothing to seek');
      else {
        const sf = resolveScene(data.simulation.src, file, T);
        let src = ''; try { src = sf ? fs.readFileSync(sf, 'utf8') : ''; } catch { /* unreadable */ }
        if (sf && !/static\s+SEEKABLE\s*=\s*true\b/.test(src) && !/static\s+get\s+SEEKABLE\b/.test(src)) add('WARN', 'cardbeat-not-seekable', `cardBeat but ${data.simulation.src} has no static SEEKABLE = true: the cards cannot seek it`);
      }
    }
  }
  if (data.teach !== undefined) {
    const t = data.teach;
    if (!isObj(t) || !Array.isArray(t.quiz) || !t.quiz.length || (t.ask !== undefined && !hasEn(t.ask)) || (t.prompt !== undefined && !hasEn(t.prompt))) add('FAIL', 'teach-shape', 'teach must be { ask?: {en}, prompt?: {en}, quiz: [...] }');
    else {
      if (T?.lintChain) {
        // question/needs text may be { en } or plain strings; lintChain only reads ids, needs, right, wrong, inOrder
        for (const e of T.lintChain({ id: data.id, links: [...items, ...decoys], quiz: t.quiz })) add('FAIL', 'teach-chain', e);
        const note = T.quizCountNote?.({ id: data.id, quiz: t.quiz });
        if (note) add('WARN', 'teach-quiz-count', note);
      }
      for (const q of t.quiz) for (const n of q?.needs || []) if (decoyIds.has(n)) add('WARN', 'teach-needs-decoy', `quiz ${q.id}: needs names decoy "${n}"`);
    }
  }
}

/** Lesson-level caps. bundleDir resolves blockRef files. */
export function lintLesson(lesson, bundleDir, name = 'lesson') {
  const out = [];
  let n = 0, withReasons = 0, tempting = 0, plainWith = 0;
  const miss = [];
  const grids = [];
  let rk = 0, rkFirst = 0, lg = 0;
  const mcqs = [];
  for (const b of Array.isArray(lesson?.blocks) ? lesson.blocks : []) {
    if (!b || typeof b !== 'object' || !b.blockRef) continue;
    const q = readJ(path.join(bundleDir, jsonRef(String(b.blockRef).replace(/^\//, ''))));
    // P-136: a decision problem's own whatIf opens only after its steps: not a spine grid.
    const dp = q && /^decision-problem@/.test(String(q.type));
    if (q && (q.turn?.grid || (q.whatIf && !dp) || q.simulation?.whatIf)) grids.push(q.id || String(b.blockRef));
    if (!q || !/^mcq-single@2/.test(String(q.type))) continue;
    n++;
    if (Array.isArray(q.reasons) && q.reasons.length && q.correctReasonId) { rk++; if (q.reasons[0]?.id === q.correctReasonId) rkFirst++; }
    mcqs.push(q);
    const tempt = (Array.isArray(q.options) ? q.options : []).some((o) => o && o.id !== q.correctOptionId && (o.probe !== undefined || o.whatIf !== undefined || o.misconception !== undefined));
    const has = q.reasons !== undefined;
    if (has) withReasons++;
    if (tempt) { tempting++; if (!has) miss.push(q.id || String(b.blockRef)); }
    else if (has) plainWith++;
  }
  if (grids.length > 1) out.push({ level: 'WARN', rule: 'whatif-many', msg: `${name}: ${grids.length} what-if grids on the spine (${grids.join(', ')}): at most 1 per lesson` });
  if (rk >= 3 && rkFirst / rk > 0.6) out.push({ level: 'WARN', rule: 'reason-key-first', msg: `${name}: the correct reason is listed first in ${rkFirst} of ${rk} items with reasons (shuffle its place)` });
  const lenOf = (o) => String(o?.text?.en || '').replace(/\$/g, '').length;
  const longest = mcqs.filter((q) => { const opts = Array.isArray(q.options) ? q.options : []; const k = opts.find((o) => o?.id === q.correctOptionId); return opts.length >= 3 && k && opts.every((o) => o === k || lenOf(o) < lenOf(k)); }).length;
  if (mcqs.length >= 4 && longest / mcqs.length > 0.5) out.push({ level: 'WARN', rule: 'key-longest', msg: `${name}: the correct option is the longest in ${longest} of ${mcqs.length} MCQs (make distractors as full as the key)` });
  if (miss.length) out.push({ level: 'WARN', rule: 'reasons-missing', msg: `${name}: ${miss.length} MCQ(s) with a tempting distractor have no reasons (${miss.join(', ')}): add a "Prove it" chip` });
  if (n >= 2 && withReasons < Math.floor(n / 2)) out.push({ level: 'WARN', rule: 'reasons-few', msg: `${name}: reasons on ${withReasons} of ${n} MCQs (about half is the norm)` });
  if (plainWith && withReasons > Math.max(Math.ceil(n / 2) + 1, tempting)) out.push({ level: 'WARN', rule: 'reasons-many', msg: `${name}: reasons on ${withReasons} of ${n} MCQs, ${plainWith} of them with no tempting distractor (about half is the norm)` });
  return out;
}

/**
 * Module-level caps (Q-135c S4). bundleDir = the module's bundle root (modules/<m>.json two dirs down).
 *   teach-per-module  WARN: more than one sequence-order teach chain in the module's lessons (CARD: one per module)
 */
export function lintModule(mod, bundleDir, name = 'module', { coverage = null } = {}) {
  const out = [];
  const teach = [];
  const cov = ideaCoverage(mod, bundleDir);
  for (const l of Array.isArray(mod?.lessons) ? mod.lessons : []) {
    if (!l || !l.lessonRef) continue;
    const lesson = readJ(path.join(bundleDir, jsonRef(String(l.lessonRef).replace(/^\//, ''))));
    for (const b of Array.isArray(lesson?.blocks) ? lesson.blocks : []) {
      const q = b && b.blockRef ? readJ(path.join(bundleDir, jsonRef(String(b.blockRef).replace(/^\//, '')))) : b;
      if (q && /^sequence-order@/.test(String(q.type)) && q.teach !== undefined) teach.push(`${l.lessonRef}:${q.id}`);
    }
  }
  if (teach.length > 1) out.push({ level: 'WARN', rule: 'teach-per-module', msg: `${name}: ${teach.length} teach-Quill chains (one per module is the norm): ${teach.join(', ')}` });
  if (cov.choiceLessons > 0 && cov.choiceIds < cov.choiceLessons) {
    out.push({ level: 'WARN', rule: 'misconception-sparse', msg: `${name}: ${cov.choiceIds} id(s) tagged on MCQ / POE options or maths mistakeIds across ${cov.choiceLessons} lesson(s) with MCQ / POE items (at least 1 per lesson is the norm)` });
  }
  const one = cov.rows.filter((r) => r.items.length === 1).map((r) => r.id);
  if (one.length) out.push({ level: 'WARN', rule: 'misconception-one-item', msg: `${name}: ${one.length} id(s) tested by only one item (cannot reach "held" from two items): ${one.join(', ')}` });
  for (const r of cov.rows) if (!r.known && r.spots.every((x) => x === 'other')) out.push({ level: 'WARN', rule: 'idea-unknown', msg: `${name}: "${r.id}" (${r.items.join(', ')}) is in no kit list (misconceptions-science/-sst.json, math-mistakes.json) nor the bundle misconceptions.json` });
  if (coverage) coverage.push({ module: name, ...cov });
  return out;
}

/**
 * Per-id item coverage of one module (lessons[].lessonRef -> blocks; blockRef files and inline blocks).
 * @returns {{ rows: [{ id, items: [ref], lessons: [ref], spots: [spot], known, kit }], choiceLessons, choiceIds }}
 *   kit: 'science' | 'sst' | 'maths' | 'bundle' | null; choiceLessons = lessons with an MCQ / POE item;
 *   choiceIds = distinct ids tagged on MCQ / POE options or as a maths mistakeId.
 */
export function ideaCoverage(mod, bundleDir) {
  const byId = new Map();
  const local = bundleMisconceptionIds(bundleDir);
  let choiceLessons = 0;
  const choiceIdSet = new Set();
  const kitOf = (id) => (SCIENCE_IDS.has(id) ? 'science' : SST_IDS.has(id) ? 'sst' : MATH_MISTAKE_IDS.has(id) ? 'maths' : local.has(id) ? 'bundle' : null);
  for (const l of Array.isArray(mod?.lessons) ? mod.lessons : []) {
    if (!l || !l.lessonRef) continue;
    const lesson = readJ(path.join(bundleDir, jsonRef(String(l.lessonRef).replace(/^\//, ''))));
    let hasChoice = false;
    const blocks = Array.isArray(lesson?.blocks) ? lesson.blocks : [];
    for (const b of blocks) {
      if (!b || typeof b !== 'object') continue;
      const q = b.blockRef ? readJ(path.join(bundleDir, jsonRef(String(b.blockRef).replace(/^\//, '')))) : b;
      if (!q || typeof q !== 'object') continue;
      const choice = /^(mcq-single@2|poe-predict@1)/.test(String(q.type));
      if (choice) hasChoice = true;
      const ref = b.blockRef ? String(b.blockRef) : `${l.lessonRef}#${q.id ?? '?'}`;
      for (const { id, spot } of itemIdeas(q)) {
        if ((choice && spot === 'option') || spot === 'mistakeId') choiceIdSet.add(id);
        if (!byId.has(id)) byId.set(id, { id, items: [], lessons: [], spots: [], kit: kitOf(id) });
        const r = byId.get(id);
        if (!r.items.includes(ref)) r.items.push(ref);
        if (!r.lessons.includes(l.lessonRef)) r.lessons.push(l.lessonRef);
        if (!r.spots.includes(spot)) r.spots.push(spot);
      }
    }
    if (hasChoice) choiceLessons++;
  }
  const rows = [...byId.values()].map((r) => ({ ...r, known: r.kit != null })).sort((a, b) => (a.id < b.id ? -1 : 1));
  return { rows, choiceLessons, choiceIds: choiceIdSet.size };
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  const args = process.argv.slice(2);
  const ei = args.indexOf('--engine');
  const noEngine = args.includes('--no-engine');
  const coverage = args.includes('--coverage') ? [] : null;
  const paths = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--engine');
  if (!paths.length) { console.error('Usage: node validators/thinking-lint.mjs <file|dir>... [--engine <dir>] [--no-engine]'); process.exit(2); }
  const files = [];
  const walk = (p) => { const s = fs.statSync(p); if (s.isDirectory()) fs.readdirSync(p).forEach((e) => walk(path.join(p, e))); else if (p.endsWith('.json')) files.push(p); };
  paths.forEach(walk);
  const tq = noEngine ? { T: null, note: '--no-engine: teach-chain rule skipped' } : await loadTeachQuill(ei !== -1 ? [args[ei + 1]] : []);
  const results = [];
  if (!tq.T) console.log(`note: ${tq.note}`);
  for (const f of files) {
    const j = readJ(f);
    if (!j) continue;
    const list = [];
    const local = bundleMisconceptionIds(bundleRootOf(f));
    if (j.moduleId && Array.isArray(j.lessons)) list.push(...lintModule(j, path.dirname(path.dirname(path.resolve(f))), path.basename(f), { coverage }));
    else if (j.type === 'lesson' || Array.isArray(j.blocks)) list.push(...lintLesson(j, path.dirname(path.dirname(path.resolve(f))), path.basename(f)));
    else if (Array.isArray(j.items)) { if (!j.type) for (const it of j.items) if (it?.question) list.push(...lintItem(it.question, tq.T, local)); list.push(...lintItem(j, tq.T, local)); if (!j.type) list.push(...lintBank(j.items.map((it) => it?.question).filter(Boolean))); }
    else {
      const sc = /^decision-problem@/.test(String(j.type)) ? await loadSceneClass(j, tq.T, f) : null;
      if (sc?.note) console.log(`note: ${path.basename(f)}: ${sc.note}`);
      list.push(...lintItem(j, tq.T, local, { file: f, SceneClass: sc?.cls }));
    }
    for (const x of list) results.push({ ...x, msg: `${path.basename(f)}: ${x.msg}` });
  }
  for (const r of results) console.log(`${r.level} ${r.rule}: ${r.msg}`);
  for (const c of coverage || []) {
    console.log(`COVERAGE ${c.module}: ${c.rows.length} id(s), ${c.choiceIds} on MCQ / POE options or mistakeIds, ${c.choiceLessons} lesson(s) with MCQ / POE`);
    for (const r of c.rows) console.log(`  ${r.id}  items=${r.items.length} lessons=${r.lessons.length} kit=${r.kit || 'NONE'} spots=${r.spots.join('+')}`);
  }
  const fail = results.filter((r) => r.level === 'FAIL').length;
  const warn = results.filter((r) => r.level === 'WARN').length;
  console.log(`THINKING-LINT: ${fail ? 'FAIL' : 'PASS'} fail=${fail} warn=${warn}`);
  process.exit(fail ? 1 : 0);
}
