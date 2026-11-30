// state-probe - is applyState(state) deterministic, settled and finite? (P-125 rollback gate)
//
//   node tools/sim-test/run.mjs exec tools/sim-test/state-probe.mjs <scene.js>
//
// For a scene with static METHODS and applyState(state), per method (the state is
// { params: {}, upTo: <the method's step>, run: { method }, compare: null, play }):
//   determinism  frame(A) fresh == frame(A) after A, B, A (B = another world, no run, upTo end). A
//                scene that keeps anything from an earlier state (a ride, a timer, a ghost) FAILs.
//   settled      play:false leaves busy() false and a frame that does not change over 2 s more.
//   finite       play:true: busy() ends within 6 s, and the frame after it equals the play:false frame.
// A frame is the recorded draw calls of one repaint (_tick(ctx, 0)), numbers rounded to 2 decimals.
// Prints `## <scene>: state-probe PASS | FAIL | skip - reason`, then one indented line per finding.
// Skips DOM scenes and scenes with no METHODS / applyState. check-scene.mjs runs this for you.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { installFakeHost, createDrawCtx, makeContainer, pumpFrame } from './harness.mjs';
import { seeded } from './lib/probe.mjs';

const file = path.resolve(process.argv.slice(2).find((a) => !a.startsWith('--')) || '');
const name = path.basename(file, '.js');
installFakeHost(createDrawCtx);
const mod = await import(pathToFileURL(file).href);
const S = Object.values(mod).find((v) => typeof v === 'function' && typeof v.prototype?.setup === 'function');
const skip = (why) => { console.log(`## ${name}: state-probe skip - ${why}`); process.exit(0); };
if (!S) skip('no scene class');
const M = S.METHODS && typeof S.METHODS === 'object' ? Object.entries(S.METHODS) : [];
if (!M.length || typeof S.prototype.applyState !== 'function') skip('no METHODS + applyState');

const pump = (ms) => { for (let t = 0; t < ms; t += 16.7) pumpFrame(16.7); };
async function mount() {
  installFakeHost(createDrawCtx);
  Math.random = seeded(4242);
  const sc = new S(makeContainer());
  sc.requestUiUpdate = () => {};
  sc.allowResume = true;
  await sc.setup();
  sc.start();
  pump(2000); // the stage-entry iris and fades are done before the first state
  return sc;
}
const round = (v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v);
// One repaint, as the draw calls it makes.
function frame(sc) {
  const ctx = sc._ctx, calls = ctx._calls, n = calls.length;
  sc._tick(ctx, 0);
  return calls.slice(n).map((c) => c.method + '(' + c.args.map((a) => (typeof a === 'object' && a ? '~' : round(a))).join(',') + ')').join(';');
}
const firstDiff = (a, b) => {
  const x = a.split(';'), y = b.split(';');
  if (x.length !== y.length) return `${x.length} vs ${y.length} draw calls`;
  const i = x.findIndex((v, k) => v !== y[k]);
  return `call ${i}: ${x[i]?.slice(0, 50)} vs ${y[i]?.slice(0, 50)}`;
};
const baseWorld = { ...(S.PARAMS || {}) };
const otherWorld = {};
for (const [k, v] of Object.entries(baseWorld)) if (typeof v === 'number' && v > 0) { otherWorld[k] = v * 1.5; break; }

const rows = [];
const bad = (m, msg) => rows.push(`${m}: ${msg}`);
for (const [id, def] of M) {
  const A = (play) => ({ params: {}, upTo: def.step, run: { method: id }, compare: null, play });
  const B = { params: otherWorld, upTo: 'end', run: null, compare: null, play: false };
  const fresh = await mount(); fresh.applyState(A(false)); pump(200);
  const fA = frame(fresh);
  if (fresh.busy?.()) bad(id, 'busy() is true after applyState with play:false');
  pump(2000);
  if (frame(fresh) !== fA) bad(id, `play:false frame keeps changing over 2 s (${firstDiff(fA, frame(fresh))})`);
  fresh.stop?.();
  const used = await mount();
  used.applyState(A(false)); pump(100); used.applyState(B); pump(100); used.applyState(A(false)); pump(200);
  const fA2 = frame(used);
  if (fA2 !== fA) bad(id, `A after A,B,A differs from a fresh A (${firstDiff(fA, fA2)})`);
  used.stop?.();
  const live = await mount(); live.applyState(A(true));
  let t = 0; for (; t < 6000 && (t < 17 || live.busy?.()); t += 16.7) pumpFrame(16.7);
  if (t >= 6000 && live.busy?.()) bad(id, 'busy() still true 6 s after a play:true state');
  else { pump(300); const fL = frame(live); if (fL !== fA) bad(id, `end of play:true differs from the play:false frame (${firstDiff(fA, fL)})`); }
  live.stop?.();
}
console.log(`## ${name}: state-probe ${rows.length ? 'FAIL' : 'PASS'} (${M.length} method(s))`);
for (const r of rows) console.log('  ' + r);
