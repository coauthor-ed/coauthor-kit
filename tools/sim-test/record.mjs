// Record a silent webm of one canvas scene (a trailer / clip) + a poster (last frame).
//   node tools/sim-test/record.mjs <L0N/Scene | Scene | path> [--bundle id|dir] [--frame=960x540] [--seconds 20]
//        [--rate 2] [--beat N] [--out dir] [--theme=dark|light] [--port N]
// --port N (or SIM_TEST_PORT=N) serves on N; default an OS ephemeral port.
// --frame overrides WIDTH/HEIGHT for this run only. --rate sets scene.coRate (a film scene's playback rate; a scene
// with no such field ignores it). Output: <out>/<Scene>.webm and <Scene>-poster.png (default out: build/shots/record).
import fs from 'node:fs';
import path from 'node:path';
import { KIT_ROOT, bundleFromArg, resolveTarget, describeMiss, rel } from './lib/bundle.mjs';
import { serve, rootFor, playwright, usePortFlag } from './lib/serve.mjs';
import { checkFlags } from './lib/args.mjs';

const args = process.argv.slice(2);
checkFlags(args, { tool: 'record', file: import.meta.url, usage: 'node tools/sim-test/record.mjs <scene> [--bundle id|dir] [--frame=960x540] [--seconds 20] [--rate 2] [--beat N] [--out dir] [--theme=dark|light] [--port N]',
  val: ['bundle', 'frame', 'seconds', 'rate', 'beat', 'out', 'theme', 'port'], bool: [] });
usePortFlag(args);   // --port N (or SIM_TEST_PORT): serve on N, not an ephemeral port
const val = (k) => {
  const eq = args.find((a) => a.startsWith(`--${k}=`));
  if (eq) return eq.slice(k.length + 3);
  const i = args.indexOf(`--${k}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : null;
};
const valued = new Set(['--bundle', '--frame', '--seconds', '--rate', '--beat', '--out', '--theme', '--port']);
const target = args.find((a, i) => !a.startsWith('--') && !valued.has(args[i - 1]));
if (!target) { console.error('usage: node tools/sim-test/record.mjs <scene> [--frame=960x540] [--seconds 20] [--rate 2]'); process.exit(2); }
const bundleDir = bundleFromArg(val('bundle'));
const t = resolveTarget(target, bundleDir);
if (!t || t.kind !== 'scene' || !fs.existsSync(t.file)) { console.error(t ? `${target} is not a scene file` : describeMiss(target, bundleDir)); process.exit(2); }
const file = t.file, scene = path.basename(file, '.js'), rootDir = rootFor(file);
const frame = val('frame') ? (/^(\d{2,4})x(\d{2,4})$/.exec(val('frame')) || []).slice(1).map(Number) : null;
if (val('frame') && frame.length !== 2) { console.error('--frame: use WIDTHxHEIGHT'); process.exit(2); }
const seconds = Number(val('seconds')) || 20, rate = Number(val('rate')) || 1;
const out = path.resolve(val('out') || path.join(KIT_ROOT, 'build', 'shots', 'record'));
fs.mkdirSync(out, { recursive: true });
const pw = playwright();
if (!pw) { console.error('record needs Playwright'); process.exit(2); }

let simUrl = '/' + rel(rootDir, file);
const wf = path.join(out, `__frame-${scene}.mjs`);
if (frame) {
  fs.writeFileSync(wf, `import * as M from ${JSON.stringify(simUrl)};\nconst B = Object.values(M).find((v) => typeof v === 'function' && v.prototype);\nexport class FrameScene extends B { static WIDTH = ${frame[0]}; static HEIGHT = ${frame[1]}; }\n`);
  simUrl = `/__shots/__frame-${scene}.mjs`;
}
const { server, origin } = await serve(rootDir, { '/__shots/': out });
const browser = await pw.chromium.launch();
const vdir = path.join(out, `.video-${scene}`);
fs.rmSync(vdir, { recursive: true, force: true });
const W = frame ? frame[0] : 960, H = frame ? frame[1] : 540;
const ctxB = await browser.newContext({ viewport: { width: W + 40, height: H + 40 }, recordVideo: { dir: vdir, size: { width: W + 40, height: H + 40 } } });
const page = await ctxB.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.addInitScript((th) => { const set = () => document.documentElement && (document.documentElement.dataset.theme = th); set(); document.addEventListener('readystatechange', set); }, val('theme') === 'light' ? 'light' : 'dark');
await page.goto(`${origin}/__kit/preview-harness.html?sim=${encodeURIComponent(simUrl)}&beats=${Number(val('beat')) + 1 || 1}&hostw=${W}`);
await page.waitForFunction(() => window.__ready === true, null, { timeout: 15000 });
await page.evaluate(([b, r]) => { const s = window.__scene; if (r !== 1 && 'coRate' in s) s.coRate = r; if (b != null) s.onBeatChange?.(b, b + 1); }, [val('beat') == null ? null : Number(val('beat')), rate]);
await page.waitForTimeout(seconds * 1000);
const cv = page.locator('#sim-host canvas').first();
const poster = path.join(out, `${scene}-poster.png`);
await (await cv.count() ? cv : page.locator('#sim-host')).screenshot({ path: poster });
const video = page.video();
await ctxB.close();
const dest = path.join(out, `${scene}.webm`);
await video.saveAs(dest);
await browser.close(); server.close();
fs.rmSync(vdir, { recursive: true, force: true });
fs.rmSync(wf, { force: true });
console.log(`webm: ${rel(process.cwd(), dest)}\nposter: ${rel(process.cwd(), poster)}\npage errors: ${errors.length ? errors.join('\n') : 'none'}`);
console.log('NOTE: the video is the whole page (harness chrome around the canvas); crop with ffmpeg if a bare canvas clip is needed.');
