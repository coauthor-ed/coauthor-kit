// test-validate-detour-refs - a question used only inside a detour is not an orphan, whether the detour lists it
// as { "blockRef": ... } or as a plain string (docs/thinking-layer.md; P-095).
//   node validators/test-validate-detour-refs.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const VALIDATE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'validate.mjs');
let bad = 0; const t = (n, c) => { console.log((c ? 'ok   ' : 'FAIL ') + n); if (!c) bad++; };
const run = (detourBlocks) => {
  const B = fs.mkdtempSync(path.join(os.tmpdir(), 'vd-'));
  const w = (rel, j) => { fs.mkdirSync(path.dirname(path.join(B, rel)), { recursive: true }); fs.writeFileSync(path.join(B, rel), JSON.stringify(j)); };
  w('lessons/les-01.json', { id: 'les-01', lessonId: 'les-01', type: 'lesson', title: { en: 'T' }, chapterId: 'c', topicIds: ['t'],
    blocks: [{ blockRef: 'blocks/L01/blk-l01-s01.json' }, { blockRef: 'questions/L01/q-l01-s01.json', fork: { on: 'correct', paths: { false: 'detours/L01-d-x.json', default: null } } }] });
  w('blocks/L01/blk-l01-s01.json', { id: 'blk-l01-s01', type: 'content-block@1', body: { en: 'x' } });
  w('questions/L01/q-l01-s01.json', { id: 'q-l01-s01', type: 'mcq-single@1' });
  w('questions/L01/q-l01-d01.json', { id: 'q-l01-d01', type: 'mcq-single@1' });
  w('detours/L01-d-x.json', { id: 'L01-d-x', type: 'detour@1', kind: 'remedy', blocks: detourBlocks });
  const r = spawnSync(process.execPath, [VALIDATE, path.join(B, 'lessons', 'les-01.json')], { encoding: 'utf8' });
  fs.rmSync(B, { recursive: true, force: true });
  return /q-l01-d01\.json exists but isn't referenced/.test(r.stdout + r.stderr);
};
t('detour block as { blockRef }: not an orphan', !run([{ blockRef: 'questions/L01/q-l01-d01.json' }]));
t('detour block as a plain string: not an orphan', !run(['questions/L01/q-l01-d01.json']));
t('question in no lesson or detour: still an orphan', run([{ blockRef: 'questions/L01/q-l01-s01.json' }]));
console.log(bad ? bad + ' FAIL' : 'all ok'); process.exit(bad ? 1 : 0);
