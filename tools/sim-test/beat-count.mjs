// beat-count - the beats a scene declares, read from the loaded class (a BEAT_STEP_MAP or BEAT_MAPS built in code,
// which the static parser cannot count). For a scene no slide attaches (a cast sample): check-scene and shoot walk
// every beat it declares, not beat 0 only.
//
//   node tools/sim-test/run.mjs exec tools/sim-test/beat-count.mjs <scene.js>   -> "beats N"
import path from 'node:path';
import { loadScene } from './lib/probe.mjs';

const file = path.resolve(process.argv.slice(2).find((a) => !a.startsWith('--')) || '');
const S = await loadScene(file);
const keys = Object.keys(S.BEAT_MAPS || {}).map(Number).filter((n) => Number.isInteger(n) && n > 0);
const n = Math.max(Array.isArray(S.BEAT_STEP_MAP) ? S.BEAT_STEP_MAP.length : 0, ...keys, 0);
console.log(`beats ${n}`);
process.exit(0);
