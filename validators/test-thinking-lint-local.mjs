// test-thinking-lint-local - misconception ids: kit id ok, bundle-only id WARN, unknown FAIL (P-077).
//   node validators/test-thinking-lint-local.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { lintItem, bundleMisconceptionIds, bundleRootOf } from './thinking-lint.mjs';
const B = fs.mkdtempSync(path.join(os.tmpdir(), 'tl-')); const C = path.join(B, 'courses', 'b1'); fs.mkdirSync(path.join(C, 'questions'), { recursive: true });
fs.writeFileSync(path.join(C, 'misconceptions.json'), JSON.stringify({ ids: [{ id: 'local-only' }] }));
const f = path.join(C, 'questions', 'q.json');
const local = bundleMisconceptionIds(bundleRootOf(f));
const q = (id) => ({ type: 'mcq-single@2', correctOptionId: 'a', options: [{ id: 'a' }, { id: 'b', misconception: id, feedback: { en: 'x' } }] });
const r = (id) => lintItem(q(id), null, local).filter((x) => /misconception/.test(x.rule)).map((x) => x.level + ' ' + x.rule);
let bad = 0; const t = (n, c) => { console.log((c ? 'ok   ' : 'FAIL ') + n); if (!c) bad++; };
t('kit id passes', r('heavier-falls-faster').length === 0);
t('bundle-only id WARNs', JSON.stringify(r('local-only')) === '["WARN misconception-local"]');
t('unknown id FAILs', JSON.stringify(r('nope-xyz')) === '["FAIL misconception-unknown"]');
t('no bundle file: bundle id FAILs', lintItem(q('local-only'), null, null).some((x) => x.rule === 'misconception-unknown'));
const d = { type: 'semantic-descriptive@2', rubric: [{ id: 'p1', label: { en: 'x' }, anchors: ['a'], wrongIdeas: [{ id: 'w1', anchors: ['a b', 'c d'], probe: { en: 'p' }, tag: 'local-only' }] }] };
t('wrongIdeas tag bundle-only WARNs', lintItem(d, null, local).some((x) => x.rule === 'misconception-local'));
fs.rmSync(B, { recursive: true, force: true }); console.log(bad ? bad + ' FAIL' : 'all ok'); process.exit(bad ? 1 : 0);
