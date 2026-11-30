#!/usr/bin/env node
// worlds-audit - which scenes in a bundle can carry counterfactual worlds (static WORLDS, Q-135c),
// and are the world references in the bundle's content right?
//
//   node tools/sim-test/worlds-audit.mjs [--bundle <id|dir>] [--lesson <L07|les-07>] [--json <out.json>] [--all]
// --lesson: only blocks/L07 + questions/L07 content, simulations/L07 scenes and the scenes that content attaches.
//
// Per scene (simulations/**/*.js exporting one scene class):
//   has-worlds    declares WORLDS (each problem from worldProblems() is listed)
//   can-carry     has value CONTROLS (or applyWorldParams) a world could preset: a parameter map + nothing else
//   inline        no CONTROLS, but the scene draws its own inline controls (DOM/SVG scenes): worlds need
//                 WORLDS + applyWorldParams(rest, id) that sets those controls (a small method, no art)
//   illustration  no parameters: a world needs new scene code (not a WORLDS-only edit)
//   outcome       (P-085) declares a pure `static outcome(params)`: a what-if grid can read it (simulation.whatIf).
//                 Listed with its keys; FAIL when it reads `this` (or the page, a clock, Math.random) or throws on
//                 its base params. Scenes that can carry worlds but have no outcome are listed as `outcome?`
//                 (could take one: a pure function of the params they already draw).
//   state         (P-125) declares static METHODS and applyState(state): a decision-problem scene. Listed with its
//                 methods; each problem from SceneWorlds.stateProblems is a FAIL. Printed only when a scene has both.
// --all also lists illustrations and helper files (default: a count).
// Content checks (FAIL, exit 1): a world id used by content-block simulation.world / worlds[] / breakIt[].world,
// mcq-single@2 options[].whatIf.world / probe.world, or predict-grid@1 columns[].world that the attached scene
// does not declare; breakIt goal problems (goalProblems); more than one break-it goal per world on one block;
// simulation.whatIf on a scene with no outcome, a lever world / set key the scene does not have, an output id
// that outcome(base) does not return.
// Read-only: imports scene files under the fake host (harness.mjs); never writes into the bundle.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
if (!process.env.WORLDS_AUDIT_LOADED) {
  const r = spawnSync(process.execPath, ['--no-warnings', '--experimental-loader', path.join(HERE, 'loader.mjs'), fileURLToPath(import.meta.url), ...process.argv.slice(2)],
    { stdio: 'inherit', env: { ...process.env, WORLDS_AUDIT_LOADED: '1' } });
  process.exit(r.status ?? 1);
}

const { parseArgs } = await import('./lib/args.mjs');
const { bundleFromArg, defaultBundle, contentFiles, rel } = await import('./lib/bundle.mjs');
const { installFakeHost, createLogicCtx } = await import('./harness.mjs');
const W = await import('../../simulations-kit/src/simulations/base/SceneWorlds.js');

const USAGE = 'node tools/sim-test/worlds-audit.mjs [--bundle <id|dir>] [--lesson <L07|les-07>] [--json <out.json>] [--all]';
const A = parseArgs(process.argv.slice(2), { tool: 'worlds-audit', file: import.meta.url, usage: USAGE, val: ['bundle', 'json', 'lesson'], bool: ['all'] });
const B = bundleFromArg(A.val('bundle')) || defaultBundle();
if (!B) { console.error(`no bundle found; usage: ${USAGE}`); process.exit(2); }
// --lesson (P-136): one lesson's content and the scenes it can reach.
const NN = A.val('lesson') ? String(A.val('lesson')).replace(/^les-|^L/i, '') : null;
const inLesson = (p) => !NN || rel(B, p).split('/')[1] === `L${NN}`;
const lessonSrcs = new Set(NN ? contentFiles(B).filter((c) => inLesson(c.path)).map((c) => String(c.json?.simulation?.src || '').replace(/^\.?\//, '')).filter(Boolean) : []);
const sceneInScope = (r) => !NN || r.startsWith(`simulations/L${NN}/`) || [...lessonSrcs].some((s) => s === r || s.endsWith('/' + r) || r.endsWith('/' + s));

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) walk(f, out); else if (e.name.endsWith('.js')) out.push(f);
  }
  return out;
}

installFakeHost(createLogicCtx);
// The params a scene starts from (CONTROLS values), as numbers where they read as numbers.
const baseParams = (cls) => {
  const out = {};
  for (const c of Array.isArray(cls.CONTROLS) ? cls.CONTROLS : []) {
    if (!c || typeof c.id !== 'string' || c.type === 'button' || c.value === undefined) continue;
    out[c.id] = typeof c.value === 'string' && c.value.trim() !== '' && Number.isFinite(Number(c.value)) ? Number(c.value) : c.value;
  }
  return out;
};
const paramNames = (cls) => {
  const n = new Set(Object.keys(baseParams(cls)));
  for (const w of Object.values(W.worldsOf(cls) || {})) for (const k of Object.keys(w.params || {})) n.add(k);
  return n;
};
// static outcome(params): null when absent, else { keys, problems }.
function outcomeFacts(cls) {
  if (!Object.prototype.hasOwnProperty.call(cls, 'outcome') && typeof cls.outcome !== 'function') return null;
  if (typeof cls.outcome !== 'function') return { keys: [], problems: ['static outcome is not a function'] };
  const problems = [];
  const src = Function.prototype.toString.call(cls.outcome).replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '');
  if (/\bthis\b/.test(src)) problems.push('static outcome(params) reads `this`: it must use only its params');
  if (/\b(document|window|Math\.random|Date\.now|performance\.now|localStorage)\b/.test(src)) problems.push('static outcome(params) reads the page, a clock or a random number');
  let keys = [];
  try { const r = cls.outcome.call(null, { ...baseParams(cls) }); if (r && typeof r === 'object') keys = Object.keys(r); else problems.push('static outcome(params) did not return an object'); }
  catch (e) { problems.push(`static outcome(base params) threw: ${String(e.message || e).split('\n')[0]}`); }
  return { keys, problems };
}
// Inline control signs in a scene's own source (SimFlowDom / SvgScene / course ctl helpers, plain inputs).
const INLINE = /kind:\s*['"](?:range|slider|segmented|toggle|select|stepper)['"]|type=["'](?:range|checkbox)["']|\bctlBar\(|\.(?:slider|segmented|toggle|stepper)\(|\b(?:range|segmented|toggle)Row\(/;
const isScene = (v) => typeof v === 'function' && typeof v.prototype?.setup === 'function';
const scenes = new Map(); // bundle-relative path -> { cls, row }
const rows = [];
for (const file of walk(path.join(B, 'simulations')).sort()) {
  const r = rel(B, file);
  if (!sceneInScope(r)) continue;
  let mod;
  try { mod = await import(pathToFileURL(file).href); } catch (err) { rows.push({ file: r, verdict: 'crash', detail: String(err.message || err).split('\n')[0] }); continue; }
  const list = Object.values(mod).filter(isScene);
  const cls = isScene(mod.default) ? mod.default : (list.length === 1 ? list[0] : null);
  if (!cls) { rows.push({ file: r, verdict: 'helper' }); continue; }
  const row = { file: r, scene: cls.name, ...W.auditScene(cls), outcome: outcomeFacts(cls) };
  if (cls.METHODS != null && typeof cls.prototype.applyState === 'function') row.state = { methods: Object.keys(cls.METHODS || {}), problems: W.stateProblems(cls) };
  if (row.verdict === 'illustration' && INLINE.test(fs.readFileSync(file, 'utf8'))) row.verdict = 'inline';
  rows.push(row);
  scenes.set(r, { cls, row });
}

// Content references.
const fails = [];
const sceneFor = (src) => {
  if (!src) return null;
  const n = src.replace(/^\.\//, '');
  for (const [k, v] of scenes) if (n === k || n.endsWith('/' + k)) return v;
  return null;
};
const need = (where, s, id, src) => {
  if (!id) return;
  if (!s) { fails.push(`${where}: world "${id}" but the scene ${src || '(none)'} is not in this bundle or did not load`); return; }
  if (!(W.worldsOf(s.cls) || {})[id]) fails.push(`${where}: world "${id}" is not in ${s.row.scene}.WORLDS (${W.worldIds(s.cls).join(', ') || 'none declared'})`);
};
const used = new Map(); // scene file -> Set(world ids used)
const mark = (s, id) => { if (s && id) { const k = s.row.file; if (!used.has(k)) used.set(k, new Set()); used.get(k).add(id); } };
for (const { path: p, json } of contentFiles(B)) {
  if (!inLesson(p)) continue;
  const where = rel(B, p);
  const src = json.simulation?.src;
  const s = sceneFor(src);
  const sim = json.simulation || {};
  if (sim.world) { need(`${where} simulation.world`, s, sim.world, src); mark(s, sim.world); }
  if (Array.isArray(sim.worlds)) for (const id of sim.worlds) { need(`${where} simulation.worlds`, s, id, src); mark(s, id); }
  if (sim.worlds === true && s && !W.worldsOf(s.cls)) fails.push(`${where} simulation.worlds: true but ${s.row.scene} declares no WORLDS`);
  if (Array.isArray(sim.breakIt)) {
    const perWorld = new Map();
    for (const g of sim.breakIt) {
      for (const pr of W.goalProblems(g, s?.cls || null)) fails.push(`${where} breakIt ${pr.goal}: ${pr.detail}`);
      const k = g?.world || '(start)';
      perWorld.set(k, (perWorld.get(k) || 0) + 1);
      mark(s, g?.world);
    }
    for (const [k, n] of perWorld) if (n > 1) fails.push(`${where} breakIt: ${n} goals for world ${k} (cap: one break-it per world)`);
  }
  for (const o of json.options || []) {
    for (const key of ['whatIf', 'probe']) {
      const id = o?.[key]?.world;
      if (id) { need(`${where} options.${o.id}.${key}.world`, s, id, src); mark(s, id); }
    }
  }
  if (sim.whatIf && typeof sim.whatIf === 'object') {
    const wi = sim.whatIf;
    if (!s) fails.push(`${where} simulation.whatIf: the scene ${src || '(none)'} is not in this bundle or did not load`);
    else if (!s.row.outcome) fails.push(`${where} simulation.whatIf: ${s.row.scene} has no static outcome(params)`);
    else {
      const names = paramNames(s.cls);
      for (const l of Array.isArray(wi.levers) ? wi.levers : []) {
        if (l?.world) { need(`${where} simulation.whatIf levers.${l.id}.world`, s, l.world, src); mark(s, l.world); }
        for (const k of Object.keys(l?.set || {})) if (!names.has(k)) fails.push(`${where} simulation.whatIf levers.${l.id}: sets "${k}", not a CONTROLS id or world param of ${s.row.scene}`);
      }
      for (const k of Object.keys(wi.params || {})) if (!names.has(k)) fails.push(`${where} simulation.whatIf.params: "${k}" is not a CONTROLS id or world param of ${s.row.scene}`);
      for (const o of Array.isArray(wi.outputs) ? wi.outputs : []) {
        const of = o?.of || o?.id;
        if (of && s.row.outcome.keys.length && !s.row.outcome.keys.includes(of)) fails.push(`${where} simulation.whatIf outputs.${o.id}: outcome() returns no "${of}" (${s.row.outcome.keys.join(', ')})`);
      }
    }
  }
  if (/^predict-grid@/.test(json.type || '')) for (const c of json.columns || []) if (c?.world) { need(`${where} columns.${c.id}.world`, s, c.world, src); mark(s, c.world); }
}

const by = (v) => rows.filter((r) => r.verdict === v);
console.log(`worlds-audit ${rel(process.cwd(), B) || '.'}${NN ? ` lesson L${NN}` : ''}: ${by('has-worlds').length} with worlds, ${by('can-carry').length} can carry, ${by('inline').length} inline controls, ${by('illustration').length} illustration, ${by('helper').length} helper, ${by('crash').length} did not load`);
for (const r of by('has-worlds')) {
  const u = used.get(r.file);
  console.log(`  WORLDS ${r.file} [${r.worlds.join(', ')}]${u ? ` used: ${[...u].join(', ')}` : ' (unused)'}`);
  for (const pr of r.problems) { console.log(`    FAIL ${pr.world}: ${pr.detail}`); fails.push(`${r.file} ${pr.world}: ${pr.detail}`); }
}
for (const r of by('can-carry')) console.log(`  can    ${r.file}  params: ${r.params.map((p) => `${p.id}(${p.type})`).join(', ')}`);
const outs = rows.filter((r) => r.outcome);
const couldOut = rows.filter((r) => !r.outcome && (r.verdict === 'has-worlds' || r.verdict === 'can-carry'));
console.log(`outcome (what-if grid truth): ${outs.length} declare static outcome, ${couldOut.length} could take one`);
for (const r of outs) {
  console.log(`  outcome ${r.file} -> ${r.outcome.keys.join(', ') || '(no keys)'}`);
  for (const pr of r.outcome.problems) { console.log(`    FAIL ${pr}`); fails.push(`${r.file} outcome: ${pr}`); }
}
const stated = rows.filter((r) => r.state);
if (stated.length) console.log(`state (decision-problem scenes): ${stated.length} with METHODS + applyState`);
for (const r of stated) {
  console.log(`  state ${r.file} [${r.state.methods.join(', ')}]`);
  for (const pr of r.state.problems) { console.log(`    FAIL ${pr.method}: ${pr.code}: ${pr.detail}`); fails.push(`${r.file} state ${pr.method}: ${pr.detail}`); }
}
for (const r of couldOut) console.log(`  outcome? ${r.file}  params: ${r.params.map((p) => p.id).join(', ') || '(world params only)'}`);
for (const r of by('inline')) console.log(`  inline ${r.file}  (needs applyWorldParams)`);
if (A.has('all')) for (const r of [...by('illustration'), ...by('helper'), ...by('crash')]) console.log(`  ${r.verdict.padEnd(6).slice(0, 6)} ${r.file}${r.detail ? '  ' + r.detail : ''}`);
for (const f of fails) console.log(`FAIL ${f}`);
if (A.val('json')) fs.writeFileSync(A.val('json'), JSON.stringify({ bundle: B, rows, fails }, null, 2));
console.log(fails.length ? `${fails.length} FAIL` : 'ok');
process.exit(fails.length ? 1 : 0);
