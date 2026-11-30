#!/usr/bin/env node
// bank-app-check - do a bank's items render and score in the REAL app, and does the bank show up in the practice-test builder?
//
//   node tools/bank-app-check.mjs --bundle <abs path | id under ./courses> [--types <type@v>,<type@v>] [--n 2] [--bank <file>]
//        [--ports 10600-10699] [--engine-dir <dir>] [--browsers chromium[,firefox]] [--no-shelf] [--quiet]
// Serves the engine checkout and the bundle from one in-process origin (never source/ or build/), then checks:
//  1. render: --n items per --types (default: "- App check: <type@v>, <type@v>" in BANK-NOTES.md, else the two most common
//     types of the bank) are shown through a fixture lesson (?preview=true) at 390x844 (touch) and 1280x800: the plugin tag
//     appears, no pageerror, no "[object Object]" in light or shadow DOM. Chromium always; firefox if it launches.
//  2. score: the correct response is built from the item's own key and run through the plugin's static score(): full marks.
//     Builders: mcq-single, assertion-reason, numeric-value, statement-judgment, match-categorize, sequence-order,
//     fill-blank, comprehension-set, math-workspace (step-chain, slots, expression, interval, solution-set). Others: skipped.
//  3. shelf (chromium 1280, not with --no-shelf): the REAL bundle is added as a course, the practice-test wizard lists the bank
//     (not a draft, reachable, selectable, questionCount == bank index entries), a test is built, started from home, item 1 renders.
// Writes <bundle>/build/app-check/app-check.json + at most 6 small jpeg shots (old shots deleted first). Last stdout line:
//   APP-CHECK: PASS <n> items x <v> viewports, shelf ok   |   APP-CHECK: FAIL <reasons>      Exit 0 PASS, 1 FAIL, 2 setup error.
// Engine checkout: --engine-dir, $COAUTHOR_ENGINE_DIR, ./coauthor, ../coauthor (or the kit's parent when it is the engine).
// Also exported: runAppCheck(opts) -> summary (opts mirror the flags in camelCase; ports as "a-b"). No LLM, no child processes.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from './sim-test/lib/args.mjs';
import { playwright } from './sim-test/lib/serve.mjs';
import { KIT_ROOT } from './sim-test/lib/bundle.mjs';
import { buildManifest } from './operator/lib/manifest.mjs';
import { initScript, allText, seedProfile, scoreItemInPage, wizardState } from './lib/bank-app-check-page.mjs';

class SetupError extends Error {}
const FX = '_appcheck';
const VIEWPORTS = [{ w: 390, h: 844, touch: true }, { w: 1280, h: 800, touch: false }];
const MIME = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.mp3': 'audio/mpeg', '.md': 'text/plain', '.topojson': 'application/json', '.wasm': 'application/wasm' };
const readJ = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));

function findEngine(dir) {
  const cands = [dir, process.env.COAUTHOR_ENGINE_DIR, path.resolve('coauthor'), path.resolve('../coauthor'), path.dirname(KIT_ROOT)].filter(Boolean).map((d) => path.resolve(d));
  const hit = cands.find((d) => fs.existsSync(path.join(d, 'index.html')) && fs.existsSync(path.join(d, 'src')) && fs.existsSync(path.join(d, 'registry')));
  if (!hit) throw new SetupError('no engine checkout (--engine-dir <dir> or $COAUTHOR_ENGINE_DIR)');
  return hit;
}

function findBundle(arg) {
  if (!arg) throw new SetupError('--bundle is required');
  const c = [path.resolve(arg), path.resolve('courses', arg), path.join(KIT_ROOT, 'courses', arg)];
  const hit = c.find((d) => fs.existsSync(d) && fs.statSync(d).isDirectory());
  if (!hit) throw new SetupError(`bundle not found: ${arg}`);
  return hit;
}

function pickItems(B, bankFile, typesArg, n) {
  const banksDir = path.join(B, 'banks');
  const files = fs.existsSync(banksDir) ? fs.readdirSync(banksDir).filter((f) => f.endsWith('.json')).sort() : [];
  if (!files.length) throw new SetupError('no banks/*.json in the bundle');
  if (!bankFile && files.length > 1) throw new SetupError(`several banks (${files.join(', ')}): use --bank <file>`);
  const file = bankFile ? path.basename(bankFile) : files[0];
  if (!files.includes(file)) throw new SetupError(`bank not found: ${file}`);
  const bank = readJ(path.join(banksDir, file));
  const entries = (bank.questions || []).filter((q) => q?.ref && q?.type);
  if (!entries.length) throw new SetupError('the bank has no questions');
  const count = {};
  for (const q of entries) count[q.type] = (count[q.type] || 0) + 1;
  const common = Object.keys(count).sort((a, b) => count[b] - count[a]);
  let wanted = typesArg ? typesArg.split(',') : null;
  if (!wanted) {
    try { const m = /^\s*-\s*App check:\s*(.+)$/mi.exec(fs.readFileSync(path.join(B, 'BANK-NOTES.md'), 'utf8')); if (m) wanted = m[1].split(',').map((s) => s.trim()).filter(Boolean); } catch { /* none */ }
  }
  const notes = [];
  const types = [];
  for (const w of wanted || common.slice(0, 2)) {
    let use = count[w] ? w : null;
    if (!use) {
      use = common.find((t) => t.split('@')[0] === w.split('@')[0] && !types.includes(t)) || common.find((t) => !types.includes(t));
      if (use) notes.push(`type ${w} not in the bank, used ${use}`);
    }
    if (use && !types.includes(use)) types.push(use);
  }
  const items = [];
  for (const t of types) {
    for (const q of entries.filter((e) => e.type === t).slice(0, n)) {
      const ref = q.ref.endsWith('.json') ? q.ref : q.ref + '.json';
      const fp = path.join(B, ref);
      if (!fs.existsSync(fp)) throw new SetupError(`item file missing: ${ref}`);
      items.push({ ref, type: t, json: readJ(fp), id: readJ(fp).id || path.basename(ref, '.json') });
    }
  }
  return { file, bank, entries, items, types, notes };
}

// One origin: engine at /, bundle at /_c/<id>/, fixture bundle at /_c/_appcheck/ (falls back to the real bundle).
async function startServer({ engine, B, id, fixture, ports }) {
  const [lo, hi] = String(ports).split('-').map(Number);
  const manifest = fs.existsSync(path.join(B, 'manifest.json')) ? fs.readFileSync(path.join(B, 'manifest.json')) : Buffer.from(JSON.stringify(buildManifest(B)));
  const mem = { 'manifest.json': JSON.stringify(fixture.manifest), 'modules/appcheck.json': JSON.stringify(fixture.module), 'lessons/les-01.json': JSON.stringify(fixture.lesson) };
  const under = (root, rel) => { const f = path.resolve(root, rel); return f === root || f.startsWith(root + path.sep) ? f : null; };
  const server = http.createServer((q, s) => {
    let p; try { p = decodeURIComponent(new URL(q.url, 'http://x').pathname); } catch { s.writeHead(400); return s.end(); }
    if (p === '/') p = '/index.html';
    const nf = () => { s.writeHead(404, { 'cache-control': 'no-store' }); s.end('nf'); };
    const m = /^\/_c\/([^/]+)\/(.*)$/.exec(p);
    let f, body = null;
    if (m) {
      const [, bid, rel] = m;
      if (/^(source|build)(\/|$)/.test(rel)) return nf();
      if (bid === FX && mem[rel]) body = Buffer.from(mem[rel]);
      else if ((bid === FX || bid === id) && rel === 'manifest.json') body = manifest;
      else if (bid === FX || bid === id) f = under(B, rel);
      else return nf();
    } else f = under(engine, p.slice(1));
    const ct = MIME[path.extname(m ? m[2] : p)] || 'application/octet-stream';
    if (body) { s.writeHead(200, { 'content-type': ct, 'content-length': body.length, 'cache-control': 'no-store' }); return s.end(body); }
    if (!f || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return nf();
    const st = fs.statSync(f);
    const r = /bytes=(\d*)-(\d*)/.exec(q.headers.range || '');
    if (r) {
      const a = r[1] ? +r[1] : 0, b = r[2] ? +r[2] : st.size - 1;
      s.writeHead(206, { 'content-type': ct, 'content-range': `bytes ${a}-${b}/${st.size}`, 'accept-ranges': 'bytes', 'content-length': b - a + 1, 'cache-control': 'no-store' });
      return fs.createReadStream(f, { start: a, end: b }).pipe(s);
    }
    s.writeHead(200, { 'content-type': ct, 'accept-ranges': 'bytes', 'content-length': st.size, 'cache-control': 'no-store' });
    fs.createReadStream(f).pipe(s);
  });
  for (let port = lo; port <= hi; port++) {
    if (port === 9040) continue;
    const ok = await new Promise((res) => { server.once('error', () => res(false)); server.listen(port, '127.0.0.1', () => res(true)); });
    if (ok) return { server, port };
  }
  throw new SetupError(`no free port in ${ports}`);
}

export async function runAppCheck(opts = {}) {
  const log = opts.quiet ? () => {} : (...a) => console.error('[app-check]', ...a);
  const engine = findEngine(opts.engineDir);
  const B = findBundle(opts.bundle);
  const id = path.basename(B);
  const pw = playwright();
  if (!pw) throw new SetupError('playwright not found');
  const n = Math.max(1, +(opts.n || 2));
  const pick = pickItems(B, opts.bank, opts.types, n);
  const bj = fs.existsSync(path.join(B, 'bundle.json')) ? readJ(path.join(B, 'bundle.json')) : {};
  const subject = bj.subject || pick.bank.subject || 'mathematics';
  const grade = bj.grade ?? pick.bank.grade ?? 9;
  const fixture = {
    manifest: { bundleId: FX, title: { en: 'App check' }, subject, grade, modules: ['modules/appcheck.json'], lessons: ['lessons/les-01.json'], tests: [], banks: [] },
    module: { id: FX, moduleId: FX, type: 'module', title: { en: 'App check' }, description: { en: 'fixture' }, chapterId: `${FX}/ch1`, subject, lessons: ['lessons/les-01.json'] },
    lesson: { id: 'les-01', lessonId: 'les-01', type: 'lesson', title: { en: 'Bank items' }, chapterId: `${FX}/ch1`, flow: {}, blocks: pick.items.map((i) => ({ blockRef: i.ref })), authoring: { status: 'human-approved' } },
  };
  const out = path.join(B, 'build', 'app-check');
  fs.mkdirSync(out, { recursive: true });
  for (const f of fs.readdirSync(out)) if (/\.(jpe?g|json)$/.test(f)) fs.rmSync(path.join(out, f));

  const sum = { bundle: id, bank: pick.file, port: null, browsers: [], types: pick.types, notes: [...pick.notes], items: [], score: [], shelf: null, failures: [] };
  const fail = (m) => { if (!sum.failures.includes(m)) sum.failures.push(m); };
  const { server, port } = await startServer({ engine, B, id, fixture, ports: opts.ports || '10600-10699' });
  sum.port = port;
  log(`serving on 127.0.0.1:${port}`);
  const BASE = `http://127.0.0.1:${port}/`;
  const opened = [];
  const onSig = () => { server.close(); process.exit(130); };
  process.once('SIGINT', onSig); process.once('SIGTERM', onSig);
  let shots = 0;
  const shot = async (page, name) => { if (shots >= 6) return; shots++; await page.screenshot({ path: path.join(out, name + '.jpg'), type: 'jpeg', quality: 45 }); };
  const mkPage = async (br, vp, bname) => {
    let ctx;
    const base = { viewport: { width: vp.w, height: vp.h }, serviceWorkers: 'block' };
    try { ctx = await br.newContext({ ...base, ...(vp.touch ? { hasTouch: true, ...(bname === 'chromium' ? { isMobile: true } : {}) } : {}) }); } catch { ctx = await br.newContext(base); }
    await ctx.addInitScript(initScript);
    const page = await ctx.newPage();
    const st = { errs: [], cons: [] };
    page.on('pageerror', (e) => st.errs.push(e.message.slice(0, 200)));
    page.on('console', (m) => { if (m.type() === 'error') st.cons.push(m.text().split('\n')[0].slice(0, 160)); });
    await page.goto(BASE + 'index.html#/start');
    await page.waitForTimeout(900);
    await page.evaluate(seedProfile);
    return { ctx, page, st };
  };
  const lessonUrl = (bi) => BASE + 'index.html?preview=true&remoteManifestUrl=' + encodeURIComponent(BASE + `_c/${FX}/manifest.json`) + `#/lesson/courses/${FX}/lessons/les-01.json?block=${bi}`;

  try {
    const want = String(opts.browsers || 'chromium,firefox').split(',').map((s) => s.trim()).filter(Boolean);
    if (!want.includes('chromium')) want.unshift('chromium');
    for (const bname of want) {
      let br;
      try { br = await pw[bname].launch(); } catch (e) {
        if (bname === 'chromium') throw new SetupError('chromium does not launch: ' + e.message.split('\n')[0]);
        sum.notes.push(`${bname} skipped (does not launch)`); continue;
      }
      opened.push(br); sum.browsers.push(bname);
      const seenType = new Set();
      for (const vp of VIEWPORTS) {
        const vname = `${vp.w}x${vp.h}`;
        const { ctx, page, st } = await mkPage(br, vp, bname);
        for (let bi = 0; bi < pick.items.length; bi++) {
          const it = pick.items[bi];
          const tag = it.type.replace('@', '-v');
          st.errs.length = 0; st.cons.length = 0;
          const r = { browser: bname, viewport: vname, id: it.id, type: it.type };
          try {
            await page.goto('about:blank');
            await page.goto(lessonUrl(bi));
            await page.waitForFunction((t) => window.__qa && window.__qa(t).length > 0, tag, { timeout: 12000 }).catch(() => {});
            await page.waitForTimeout(1200);
            r.rendered = await page.evaluate((t) => window.__qa(t).length > 0, tag);
            r.objText = await page.evaluate(allText).then((t) => /\[object Object\]/.test(t));
            if (bname === 'chromium' && !seenType.has(`${vname}${it.type}`) && shots < 4) { seenType.add(`${vname}${it.type}`); await shot(page, `${vp.w}-${it.type.replace('@', '-v')}`); }
          } catch (e) { r.runnerError = e.message.split('\n')[0]; }
          r.pageErrors = [...st.errs];
          r.consoleErrors = [...st.cons];
          sum.items.push(r);
          const who = `${it.id} ${bname} ${vname}`;
          if (r.runnerError) fail(`${who}: ${r.runnerError.slice(0, 60)}`);
          else if (!r.rendered) fail(`${who}: ${tag} not rendered`);
          if (r.objText) fail(`${who}: [object Object] in text`);
          if (r.pageErrors.length) fail(`${who}: page error ${r.pageErrors[0].slice(0, 60)}`);
        }
        if (bname === 'chromium' && vp.w === 1280) {
          for (const it of pick.items) {
            const r = { id: it.id, type: it.type, ...(await page.evaluate(scoreItemInPage, it.json).catch((e) => ({ error: e.message.split('\n')[0] }))) };
            r.score = r.skipped ? `skipped (${r.skipped})` : r.score;
            delete r.skipped;
            sum.score.push(r);
            if (r.error) fail(`${it.id}: score error ${r.error.slice(0, 60)}`);
            else if (!String(r.score).startsWith('skipped') && !(r.score >= 0.999)) fail(`${it.id}: correct answer scores ${r.score}`);
          }
        }
        await ctx.close();
        log(`${bname} ${vname} done`);
      }
    }
    // static check: an item still ai-draft is not served by the app, whatever the wizard count says
    for (const e of pick.entries) {
      try { const j = readJ(path.join(B, e.ref.endsWith('.json') ? e.ref : e.ref + '.json')); if (j.authoring?.status === 'ai-draft') fail(`${j.id || e.ref}: item is ai-draft (the app hides it)`); } catch { fail(`${e.ref}: unreadable`); }
    }
    if (!opts.noShelf) sum.shelf = await shelf();
  } catch (e) {
    if (e instanceof SetupError) throw e;
    fail('runner: ' + String(e.message).split('\n')[0].slice(0, 80));
  } finally {
    process.off('SIGINT', onSig); process.off('SIGTERM', onSig);
    for (const br of opened) await br.close().catch(() => {});
    server.closeAllConnections?.(); await new Promise((r) => server.close(r));
    sum.pass = sum.failures.length === 0;
    const reasons = sum.failures.slice(0, 5).join('; ') + (sum.failures.length > 5 ? `; +${sum.failures.length - 5} more` : '');
    const nv = VIEWPORTS.length;
    sum.line = sum.pass ? `APP-CHECK: PASS ${pick.items.length} items x ${nv} viewports, shelf ${opts.noShelf ? 'skipped' : 'ok'}` : `APP-CHECK: FAIL ${reasons}`;
    fs.writeFileSync(path.join(out, 'app-check.json'), JSON.stringify(sum, null, 1));
  }
  return sum;

  // Shelf: the real bundle added as a course, wizard listing, a built test started from home.
  async function shelf() {
    const sh = { wizard: null, started: null };
    const br = opened[0];
    const { ctx, page, st } = await mkPage(br, VIEWPORTS[1], 'chromium');
    try {
      await page.goto(BASE + 'index.html#/start'); await page.waitForTimeout(800);
      sh.add = await page.evaluate(async (u) => {
        const { CourseSourceManager } = await import('/src/core/CourseSourceManager.js');
        await CourseSourceManager.init();
        try { await CourseSourceManager.addSource(u); return 'ok'; } catch (e) { return 'err ' + e.message; }
      }, BASE + `_c/${id}/manifest.json`);
      if (sh.add !== 'ok') { fail(`shelf: add course failed (${sh.add.slice(0, 60)})`); return sh; }
      await page.goto(BASE + 'index.html#/parent'); await page.waitForTimeout(2500);
      const hold = page.getByRole('button', { name: /Hold to unlock/ }).first();
      const bb = await hold.boundingBox().catch(() => null);
      if (bb) {
        await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await page.mouse.down(); await page.waitForTimeout(3500); await page.mouse.up(); await page.waitForTimeout(1500);
      }
      await page.getByRole('tab', { name: /Practice/ }).first().click().catch(() => page.getByText('Practice', { exact: true }).first().click());
      await page.waitForTimeout(1500);
      let create = page.getByRole('button', { name: /Create practice test/ }).first();
      if (!(await create.count())) {
        await page.getByRole('button', { name: /Tanvi/ }).first().click({ timeout: 2000 }).catch(() => {});
        await page.waitForTimeout(900);
        create = page.getByRole('button', { name: /Build a test|Create practice test/i }).first();
      }
      await create.click({ timeout: 5000 });
      await page.waitForFunction(() => { const w = window.__qa('practice-test-wizard')[0]; return w && !w._loading && (w._banks || []).length; }, null, { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(800);
      const w = await page.evaluate(wizardState, pick.file);
      sh.wizard = w;
      const b = w?.bank;
      if (!b) fail(`shelf: bank ${pick.file} not listed in the wizard`);
      else {
        if (b.draft) fail('shelf: bank is a draft (ai-draft)');
        else if (b.unreachable) fail('shelf: bank is unreachable');
        if (b.count !== pick.entries.length) fail(`shelf: wizard count ${b.count} != ${pick.entries.length} bank entries`);
        if (!b.selected) fail('shelf: bank not selectable/selected');
      }
      const wz = page.locator('practice-test-wizard');
      await wz.locator('input').first().fill('App check').catch(() => {});
      for (let k = 0; k < 8; k++) {
        const step = await page.evaluate(() => window.__qa('practice-test-wizard')[0]?._step);
        if (step === 'banks') await shot(page, 'shelf-banks');
        if (step === 'review') break;
        const nx = wz.getByRole('button', { name: 'Next', exact: true });
        if (!(await nx.count())) break;
        await nx.click({ timeout: 3000 }).catch(() => {});
        await page.waitForTimeout(900);
      }
      await wz.getByRole('button', { name: /Save Practice Test/ }).last().click({ timeout: 4000 }).catch((e) => { sh.saveErr = e.message.split('\n')[0]; });
      await page.waitForTimeout(2500);
      await page.goto(BASE + 'index.html#/'); await page.waitForTimeout(3000);
      st.errs.length = 0; st.cons.length = 0;
      const start = page.getByText('Start Test', { exact: false }).first();
      if (!(await start.count())) { fail('shelf: no Start Test on home after saving'); return sh; }
      await start.click();
      await page.waitForFunction(() => window.__qa('*').some((e) => /-v\d+$/.test(e.tagName.toLowerCase())), null, { timeout: 10000 }).catch(() => {});
      await page.waitForTimeout(1500);
      sh.started = await page.evaluate(() => [...new Set(window.__qa('*').map((e) => e.tagName.toLowerCase()).filter((t) => /-v\d+$/.test(t)))]);
      sh.pageErrors = [...st.errs];
      await shot(page, 'shelf-test-q1');
      if (!sh.started.length) fail('shelf: test started but item 1 did not render');
      if (st.errs.length) fail(`shelf: page error in test ${st.errs[0].slice(0, 60)}`);
    } catch (e) {
      fail('shelf: ' + String(e.message).split('\n')[0].slice(0, 80));
    } finally { await ctx.close().catch(() => {}); }
    return sh;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const A = parseArgs(process.argv.slice(2), {
    tool: 'bank-app-check', file: import.meta.url,
    usage: 'node tools/bank-app-check.mjs --bundle <abs path | id> [--types <type@v>,..] [--n 2] [--bank <file>] [--ports 10600-10699] [--engine-dir <dir>] [--browsers chromium[,firefox]] [--no-shelf] [--quiet]',
    val: ['bundle', 'types', 'n', 'bank', 'ports', 'engine-dir', 'browsers'], bool: ['no-shelf', 'quiet'],
  });
  try {
    const s = await runAppCheck({ bundle: A.val('bundle'), types: A.val('types'), n: A.val('n'), bank: A.val('bank'), ports: A.val('ports'), engineDir: A.val('engine-dir'), browsers: A.val('browsers'), noShelf: A.has('no-shelf'), quiet: A.has('quiet') });
    for (const m of s.notes) console.log('note: ' + m);
    console.log(s.line);
    process.exit(s.pass ? 0 : 1);
  } catch (e) {
    if (e instanceof SetupError) { console.error('bank-app-check: ' + e.message); process.exit(2); }
    throw e;
  }
}
