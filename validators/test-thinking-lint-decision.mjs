// test-thinking-lint-decision - dp-* rules wired into thinking-lint for decision-problem@1 (P-125).
//   node validators/test-thinking-lint-decision.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { lintItem, loadTeachQuill, loadSceneClass } from './thinking-lint.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ENGINE = path.resolve(HERE, '..', '..');
const FX = path.join(ENGINE, 'test', 'unit', 'fixtures');
if (!fs.existsSync(path.join(FX, 'q-l05-p01.json'))) { console.log('skip: engine fixtures not found'); process.exit(0); }
const B = fs.mkdtempSync(path.join(os.tmpdir(), 'tld-')); const C = path.join(B, 'courses', 'b1');
fs.mkdirSync(path.join(C, 'questions'), { recursive: true }); fs.mkdirSync(path.join(C, 'simulations', 'L05'), { recursive: true });
fs.writeFileSync(path.join(C, 'package.json'), '{"type":"module"}');
fs.copyFileSync(path.join(FX, 'skateOutcome.mjs'), path.join(C, 'simulations', 'L05', 'SkateProblemScene.js'));
const good = JSON.parse(fs.readFileSync(path.join(FX, 'q-l05-p01.json'), 'utf8'));
const qf = path.join(C, 'questions', 'q.json'); fs.writeFileSync(qf, JSON.stringify(good));
const { T } = await loadTeachQuill();
let bad = 0; const t = (n, c) => { console.log((c ? 'ok   ' : 'FAIL ') + n); if (!c) bad++; };
const sc = await loadSceneClass(good, T, qf);
t('scene class loads from simulation.src', !!sc.cls);
const run = (d) => lintItem(d, T, null, { file: qf, SceneClass: sc.cls });
const base = run(good);
t('fixture has no FAIL', !base.some((x) => x.level === 'FAIL'));
// a digit typed into a result string
const typed = JSON.parse(JSON.stringify(good)); let done = false;
for (const s of typed.steps) for (const o of s.options) if (!done && o.result?.en) { o.result.en += ' It reaches 7.3 m/s.'; done = true; }
const r1 = run(typed);
t('typed number gives a dp- FAIL', r1.some((x) => x.level === 'FAIL' && /^dp-/.test(x.rule) && !base.some((b) => b.rule === x.rule && b.msg === x.msg)));
// two right options
const two = JSON.parse(JSON.stringify(good)); const o2 = two.steps[0].options.find((o) => o.kind !== 'right'); o2.kind = 'right';
t('two right options give dp-right-count', run(two).some((x) => x.rule === 'dp-right-count' && x.level === 'FAIL'));
// unknown misconception id
const mis = JSON.parse(JSON.stringify(good)); const o3 = mis.steps[0].options.find((o) => o.kind === 'trap'); o3.misconception = 'nope-xyz-id';
t('unknown misconception gives dp-misconception', run(mis).some((x) => x.rule === 'dp-misconception'));
t('no scene class: still lints, no throw', Array.isArray(lintItem(typed, T, null, {})));
const noScene = await loadSceneClass({ simulation: { src: 'simulations/none.js' } }, T, qf);
t('missing scene: note, no class', !noScene.cls && !!noScene.note);
fs.rmSync(B, { recursive: true, force: true }); console.log(bad ? bad + ' FAIL' : 'all ok'); process.exit(bad ? 1 : 0);
