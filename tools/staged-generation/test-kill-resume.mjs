#!/usr/bin/env node
// test-kill-resume - A2 kill test (docs/sprints/wip/a2-pause-resume-design-2026-11-23.md sec 9). No model quota: fake lead, fake units.
//   node tools/staged-generation/test-kill-resume.mjs [--seed N] [--kills N] [--keep]
// Fixture bundle "kt" in a temp checkout: L01 reuse-only (mounts a seeded simulations/shared scene, no stubs, no Stage 3),
// L02 one new scene (WorkDefinitionScene, from courses/work-energy). Golden files come from courses/work-energy.
// 1. clean run: fake lead loops dispatch, --begin, fake unit, --commit until ORCH-STATUS COMPLETE (real check-scene).
// 2. kill run: the lead runs in its own process group, killed (SIGKILL) at random times, quota per stage; then continue.mjs
//    (KIT_RESUME_LEASE_MIN=0 KIT_RESUME_QUIET_MIN=0) and a restart. Two cycles log a limit instead (PAUSED, --begin refuses).
//    Kill cycles run check-scene with --no-browser: the fixture's tools/sim-test/check-scene.mjs is a test wrapper reading
//    KT_LIGHT_CHECK (set only by this test); the clean run and the final check use the real browser check.
// 3. pass: final courses/kt/ (minus GENERATION-LOG.md) byte-equal to the clean run's, each stage's check, no owned Status,
//    no open journal key, no file outside the golden set, recover --check no PROBLEM. PASS/FAIL lines, exit 1 on any FAIL.
// Internal modes: --lead <repo> (the fake lead), --run-unit <repo> <id> (the fake unit runner).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SELF = fileURLToPath(import.meta.url);
process.env.KIT_QUOTA = 'off';   // A3: no real quota reads from spawned orchestrate runs
const KIT = path.resolve(path.dirname(SELF), '..', '..');
const B = 'kt';
const C = `courses/${B}`;
const ORCH = 'tools/staged-generation/orchestrate.mjs';
const argv = process.argv.slice(2);
const val = (n, d = null) => { const i = argv.indexOf(n); return i < 0 ? d : argv[i + 1]; };
const has = (n) => argv.includes(n);
const sleep = (ms) => { if (ms > 0) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); };

// seeded PRNG (mulberry32): Math.random-style floats, no crypto
function prng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const stageOf = (id) => String(id || '').split(':')[0] || '-';
const node = (repo, args, env = {}) => spawnSync(process.execPath, args, { cwd: repo, encoding: 'utf8', env: { ...process.env, ...env }, maxBuffer: 64 << 20 });

// ---------------------------------------------------------------- golden

function golden() {
  const WE = path.join(KIT, 'courses', 'work-energy');
  const rd = (p) => fs.readFileSync(path.join(WE, p), 'utf8');
  const js = (o) => `${JSON.stringify(o, null, 2)}\n`;
  const draft = { status: 'ai-draft', flags: [] };
  const seed = {};
  const bundle = JSON.parse(rd('bundle.json'));
  seed[`${C}/bundle.json`] = js({ ...bundle, bundleId: B, title: 'Kill test', publicPath: B });
  seed[`${C}/GENERATION-LOG.md`] = '# Generation log\n';
  seed[`${C}/simulations/shared/PushWallScene.js`] = rd('simulations/L01/PushWallScene.js');
  // WorkDefinitionScene imports ./WheelchairPush.js: an existing helper, seeded
  seed[`${C}/simulations/L02/WheelchairPush.js`] = rd('simulations/L01/WheelchairPush.js');

  const fig = rd('FIGURES.md');
  const f75 = fig.slice(fig.indexOf('## Fig. 7.5 ('), fig.indexOf('\n---', fig.indexOf('## Fig. 7.5 (')));
  const figures = (usedBy) => `# Figures - ${B}\n\nKill-test fixture (tools/staged-generation/test-kill-resume.mjs).\n\n---\n\n${f75.replace(/^- Used by:.*$/m, `- Used by: ${usedBy}`)}\n`;
  const ol = rd('OUTLINE.md').split('\n');
  const line = (re) => ol.find((l) => re.test(l));
  const outline = [`# OUTLINE - ${B}`, '', 'Kill-test fixture. L01 reuses the shared PushWallScene; L02 builds one new scene.', '',
    '## L01 - Pushing the wall', '',
    line(/^- \*\*s02\*\* - predict/).replace('**s02**', '**s01**').replace('the scene belongs on s03', 'the scene belongs on s02'),
    line(/^- \*\*s03\*\* - explain \(verdict\) - .*PushWallScene/).replace('**s03**', '**s02**').replace('(Canvas)', '(Canvas, reuse of simulations/shared/PushWallScene.js)'),
    '', '## L02 - The whole definition', '',
    line(/^- \*\*s07\*\* - explain - .*WorkDefinitionScene/).replace('**s07**', '**s01**'),
    '', '## Lesson list', '', '- L01 - Pushing the wall (2 slides)', '- L02 - The whole definition (1 slide)', ''].join('\n');

  const blk = (from, id, lesson, extra = {}) => {
    const o = JSON.parse(rd(`blocks/L01/${from}.json`));
    o.id = id;
    if (o.markdownRef) o.markdownRef = `blocks/${lesson}/${id}.md`;
    if (o.promptRef) o.promptRef = `blocks/${lesson}/${id}.md`;
    o.authoring = draft;
    return js({ ...o, ...extra });
  };
  const sim = (src) => ({ simulation: { src, position: 'right' } });
  const q = JSON.parse(rd('questions/L01/q-l01-s01.json'));
  if (q.authoring) q.authoring = draft;
  const lesson = (id, title, refs) => js({ id, lessonId: id, type: 'lesson', title: { en: title }, blocks: refs.map((r) => ({ blockRef: r })), flow: {}, authoring: draft });
  const L1 = `${C}/blocks/L01`, L2 = `${C}/blocks/L02`;
  const stub = rd('simulations/L01/WorkDefinitionScene.stub.md').replace('Save path: simulations/L01/', 'Save path: simulations/L02/')
    .replace('Attached by: blk-l01-s07', 'Attached by: blk-l02-s01').replace('### blk-l01-s07', '### blk-l02-s01');
  const code = rd('simulations/L01/WorkDefinitionScene.js');
  const note0 = rd('simulations/L01/WorkDefinitionScene.design.md');
  const head = note0.slice(0, note0.search(/^## Progress/m)).replace(/^Status:.*$/m, 'Status: building').replace(/^Model:.*$/m, 'Model: kill-test fake unit');
  const note = `${head}## Tests to run\n\n| item | step | expect |\n|---|---|---|\n| 1 N x 1 m reads 1 J | {"beat":1} | 1 J |\n\n## Requests\n\n- none\n`;
  const mod = JSON.parse(rd('modules/work-energy.json'));
  Object.assign(mod, { id: B, moduleId: B, authorId: B, title: { en: 'Kill test' }, authoring: draft,
    lessons: [{ lessonRef: 'lessons/les-01.json', title: { en: 'Pushing the wall' } }, { lessonRef: 'lessons/les-02.json', title: { en: 'The whole definition' } }] });

  const T = `--bundle ${B} --target L02/WorkDefinitionScene`.split(' ');
  const SP = 'tools/staged-generation/scene-pass.mjs', LS = 'tools/staged-generation/log-stage3.mjs';
  const W = (rel, c, n = 3) => ({ w: rel, c, n });
  const units = {
    'stage1a:source-scan': [W(`${C}/FIGURES.md`, figures('TBD')), { log: '## Stage 1a - source scan\nfake unit\n' }],
    'stage1b:outline': [W(`${C}/OUTLINE.md`, outline, 4), W(`${C}/FIGURES.md`, figures('L01 s02'), 2), { log: '## Stage 1b - outline\nfake unit\n' }],
    'stage2:L01': [
      W(`${L1}/blk-l01-s01.md`, rd('blocks/L01/blk-l01-s02.md')), W(`${L1}/blk-l01-s01.json`, blk('blk-l01-s02', 'blk-l01-s01', 'L01'), 2),
      W(`${L1}/blk-l01-s02.md`, rd('blocks/L01/blk-l01-s03.md')), W(`${L1}/blk-l01-s02.json`, blk('blk-l01-s03', 'blk-l01-s02', 'L01', sim('simulations/shared/PushWallScene.js')), 2),
      W(`${C}/questions/L01/q-l01-s01.json`, js(q)),
      W(`${C}/lessons/les-01.json`, lesson('les-01', 'Pushing the wall', ['blocks/L01/blk-l01-s01.json', 'blocks/L01/blk-l01-s02.json', 'questions/L01/q-l01-s01.json']), 2),
      { log: '## Stage 2 - L01\nfake unit\n' }],
    'stage2:L02': [
      W(`${L2}/blk-l02-s01.md`, rd('blocks/L01/blk-l01-s07.md')), W(`${L2}/blk-l02-s01.json`, blk('blk-l01-s07', 'blk-l02-s01', 'L02', sim('simulations/L02/WorkDefinitionScene.js')), 2),
      W(`${C}/simulations/L02/WorkDefinitionScene.stub.md`, stub),
      W(`${C}/lessons/les-02.json`, lesson('les-02', 'The whole definition', ['blocks/L02/blk-l02-s01.json']), 2),
      { log: '## Stage 2 - L02\nfake unit\n' }],
    'stage3:L02:WorkDefinitionScene': [
      W(`${C}/simulations/L02/WorkDefinitionScene.design.md`, note, 2),
      { x: [SP, ...T, 'progress', 'read done; design written'] },
      W(`${C}/simulations/L02/WorkDefinitionScene.js`, code, 4),
      { x: [SP, ...T, 'progress', 'code drafted'] },
      { x: [SP, ...T, 'end', 'build', '--check', 'PASS'] }],
    'stage3-verify:L02:WorkDefinitionScene': [
      { x: [SP, ...T, 'start', 'verify'] },
      { x: [SP, ...T, 'progress', 'verify: check-scene PASS, tests run'] },
      { x: [LS, ...T, '--model', 'kill-test', '--what', 'two dials and a live product: W = F x s in joules', '--status', 'look-pending', '--no-log'] }],
    'stage3-look:L02:WorkDefinitionScene': [
      { x: [SP, ...T, 'look', 'round 1: seen - sheet clean in both themes; changed - none; left - none'] },
      { x: [LS, ...T, '--model', 'kill-test', '--what', 'two dials and a live product: W = F x s in joules', '--look', '--no-log'] }],
    'stage4:module-export': [W(`${C}/modules/${B}.json`, js(mod), 2), { log: '## Stage 4 - module\nfake unit\n' }],
  };
  const files = new Set([...Object.keys(seed), ...Object.values(units).flat().filter((a) => a.w).map((a) => a.w)]);
  return { seed, units, files: [...files].sort() };
}

// ---------------------------------------------------------------- fixture checkout

const SKIP_TOP = new Set(['build', 'examples', 'migration', 'site', 'courses', 'node_modules', '.git']);
function makeCheckout(root, name, G) {
  const repo = path.join(root, name);
  fs.mkdirSync(repo, { recursive: true });
  for (const e of fs.readdirSync(KIT)) if (!SKIP_TOP.has(e)) fs.cpSync(path.join(KIT, e), path.join(repo, e), { recursive: true, filter: (s) => !s.includes(`${path.sep}__pycache__`) });
  for (const [rel, c] of Object.entries(G.seed)) { fs.mkdirSync(path.dirname(path.join(repo, rel)), { recursive: true }); fs.writeFileSync(path.join(repo, rel), c); }
  // test wrapper: KT_LIGHT_CHECK=1 adds --no-browser (kill cycles only)
  const cs = path.join(repo, 'tools/sim-test/check-scene.mjs');
  fs.renameSync(cs, path.join(repo, 'tools/sim-test/check-scene-real.mjs'));
  fs.writeFileSync(cs, "// test-kill-resume fixture wrapper: KT_LIGHT_CHECK=1 adds --no-browser\nimport { spawnSync } from 'node:child_process';\nimport { fileURLToPath } from 'node:url';\nconst real = fileURLToPath(new URL('./check-scene-real.mjs', import.meta.url));\nconst extra = process.env.KT_LIGHT_CHECK === '1' ? ['--no-browser'] : [];\nconst r = spawnSync(process.execPath, [real, ...process.argv.slice(2), ...extra], { stdio: 'inherit' });\nprocess.exit(r.status ?? 1);\n");
  // seeds are older than any step
  const old = new Date(Date.now() - 3600e3);
  for (const rel of Object.keys(G.seed)) fs.utimesSync(path.join(repo, rel), old, old);
  return repo;
}

// ---------------------------------------------------------------- fake unit runner

function runUnit(repo, id) {
  const G = JSON.parse(fs.readFileSync(process.env.KT_GOLDEN, 'utf8'));
  const acts = G.units[id];
  if (!acts) { console.error(`run-unit: no golden actions for ${id}`); return 2; }
  for (const a of acts) {
    if (a.w) {
      const abs = path.join(repo, a.w);
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      const step = Math.ceil(a.c.length / a.n);
      for (let i = 0; i < a.c.length || i === 0; i += step) {
        const part = a.c.slice(i, i + step);
        if (i === 0) fs.writeFileSync(abs, part); else fs.appendFileSync(abs, part);
        sleep(4);
      }
    } else if (a.x) {
      const r = node(repo, a.x);
      if (r.status !== 0) { console.error(`run-unit ${id}: ${a.x.join(' ')} -> ${r.status}\n${r.stdout}${r.stderr}`); return 1; }
    } else if (a.log) fs.appendFileSync(path.join(repo, C, 'GENERATION-LOG.md'), `\n${a.log}`);
    sleep(3);
  }
  return 0;
}

// ---------------------------------------------------------------- fake lead

function lead(repo) {
  const say = (phase, id = '-') => process.stdout.write(`@ ${Date.now()} ${phase} ${id}\n`);
  const die = (m, code = 1) => { process.stdout.write(`LEAD-ERROR ${m}\n`); return code; };
  const orch = (args) => node(repo, [ORCH, '--bundle', B, ...args]);
  const runner = (id) => node(repo, [SELF, '--run-unit', repo, id]);
  const limitMode = process.env.KT_LIMIT === '1';
  const rnd = prng(Number(process.env.KT_SEED || 1));
  for (let round = 0; round < 60; round += 1) {
    say('dispatch');
    const d = orch(['--harness', 'claude-code', '--auto']);
    const first = (d.stdout.split('\n').find((l) => /^ORCH-STATUS:/.test(l)) || '').trim();
    const firstLine = d.stdout.split('\n')[0] || '';
    if (!/^ORCH-STATUS:/.test(firstLine)) return die(`dispatch first line is not ORCH-STATUS: ${firstLine.slice(0, 120)}`);
    if (/^ORCH-STATUS: COMPLETE/.test(first)) { say('complete'); return 0; }
    if (/^ORCH-STATUS: PAUSED/.test(first)) return die(`unexpected PAUSED: ${first}`, 3);
    if (!/^ORCH-STATUS: CONTINUE/.test(first)) return die(`dispatch: ${first}\n${d.stdout.slice(0, 2000)}${d.stderr.slice(0, 1000)}`);
    const runId = (/--run (r\d{14}-[0-9a-f]{4})/.exec(d.stdout) || [])[1];
    const ids = [...d.stdout.matchAll(/^\[([^\]\s]+)\] /gm)].map((m) => m[1]);
    if (!ids.length || !runId) return die(`CONTINUE without [id] lines or run id\n${d.stdout.slice(0, 2000)}`);
    for (const id of ids) {
      let ok = false;
      for (let attempt = 1; attempt <= 2 && !ok; attempt += 1) {
        say('begin', id);
        const b = orch(['--begin', id, '--harness', 'claude-code', '--run', runId]);
        if (b.status === 3) return die(`begin PAUSED: ${b.stdout.trim()}`, 3);
        if (b.status === 4) { say('blocked', id); ok = true; break; }
        if (b.status !== 0 || !/^BEGIN /m.test(b.stdout)) return die(`begin ${id}: ${b.status} ${b.stdout}${b.stderr}`);
        if (limitMode) {
          // the limit hits this unit mid-run: its runner dies, the report says LIMIT, the lead logs it and stops
          say('run', id);
          const ch = spawn(process.execPath, [SELF, '--run-unit', repo, id], { cwd: repo, detached: true, stdio: 'ignore', env: process.env });
          sleep(20 + Math.floor(rnd() * 300));
          try { process.kill(-ch.pid, 'SIGKILL'); } catch { /* already done */ }
          say('limit', id);
          const e = orch(['--event', 'limit', id, '429 Too Many Requests: rate limit reached', '--harness', 'claude-code']);
          if (!/^PAUSED /m.test(e.stdout)) return die(`--event limit did not pause: ${e.stdout}`);
          const b2 = orch(['--begin', id, '--harness', 'claude-code', '--run', runId]);
          if (b2.status !== 3 || !/^PAUSED /m.test(b2.stdout)) return die(`--begin while paused: ${b2.status} ${b2.stdout}`);
          const d2 = orch(['--harness', 'claude-code', '--auto']);
          if (!/^ORCH-STATUS: PAUSED/.test(d2.stdout.split('\n')[0] || '')) return die(`dispatch while paused: ${(d2.stdout.split('\n')[0] || '')}`);
          say('paused', id);
          return 3;
        }
        say('run', id);
        const r = runner(id);
        if (r.status !== 0) return die(`runner ${id}: ${r.stdout}${r.stderr}`);
        say('commit', id);
        const c = orch(['--commit', id]);
        if (c.status === 0 && /^COMMITTED /m.test(c.stdout)) { ok = true; say('done', id); } else if (attempt === 2) return die(`commit ${id}: ${c.stdout}${c.stderr}`);
      }
    }
  }
  return die('no COMPLETE after 60 rounds');
}

// ---------------------------------------------------------------- checks on a finished checkout

function treeOf(repo) {
  const out = {};
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else out[path.relative(repo, p).split(path.sep).join('/')] = fs.readFileSync(p);
    }
  };
  walk(path.join(repo, C));
  delete out[`${C}/GENERATION-LOG.md`];
  return out;
}

async function finalChecks(repo, G, label, t) {
  const env = { KT_LIGHT_CHECK: '', KIT_RESUME_LEASE_MIN: '0', KIT_RESUME_QUIET_MIN: '0' };
  const ok = (r) => r.status === 0;
  const last = (r) => `${r.stdout}${r.stderr}`.trim().split('\n').slice(-3).join(' | ');
  const tree = treeOf(repo);
  const want = G.files.filter((f) => f !== `${C}/GENERATION-LOG.md`);
  const extra = Object.keys(tree).filter((f) => !want.includes(f)), missing = want.filter((f) => !(f in tree));
  t(`${label}: file set is the golden set`, !extra.length && !missing.length, `extra ${extra.join(', ')}; missing ${missing.join(', ')}`);
  const jsons = Object.keys(tree).filter((f) => f.endsWith('.json'));
  const v = node(repo, ['validators/validate.mjs', ...jsons], env);
  t(`${label}: validate.mjs on ${jsons.length} JSON file(s)`, ok(v), last(v));
  const checks = [
    ['figures-lint', ['tools/staged-generation/figures-lint.mjs', B]],
    ['outline-lint', ['tools/staged-generation/outline-lint.mjs', B]],
    ['lesson-check L01', ['tools/staged-generation/lesson-check.mjs', B, 'L01']],
    ['lesson-check L02', ['tools/staged-generation/lesson-check.mjs', B, 'L02']],
    ['scene-pass expect verify', ['tools/staged-generation/scene-pass.mjs', '--bundle', B, '--target', 'L02/WorkDefinitionScene', 'expect', 'verify']],
    ['check-scene (browser)', ['tools/sim-test/check-scene.mjs', `${C}/simulations/L02/WorkDefinitionScene.js`, '--no-count']],
  ];
  for (const [name, args] of checks) { const r = node(repo, args, env); t(`${label}: ${name}`, ok(r), last(r)); }
  const owned = Object.entries(tree).filter(([f, b]) => f.endsWith('.design.md') && /^Status:[ \t]*(building|sanity|verifying)\b/mi.test(b.toString()));
  t(`${label}: no owned Status in any design note`, !owned.length, owned.map(([f]) => f).join(', '));
  const status = (/^Status:[ \t]*([\w-]+)/m.exec((tree[`${C}/simulations/L02/WorkDefinitionScene.design.md`] || '').toString()) || [])[1];
  t(`${label}: scene closed done`, status === 'done', `Status: ${status}`);
  const { openKeys } = await import(path.join(repo, 'tools/staged-generation/lib/txn.mjs'));
  const open = openKeys(repo, B);
  t(`${label}: no open journal key`, !open.length, open.map((k) => `${k.unit} ${k.key}`).join(', '));
  t(`${label}: no paused.json`, !fs.existsSync(path.join(repo, 'build/scratch', B, 'txn/paused.json')));
  const rc = node(repo, ['tools/staged-generation/recover.mjs', '--bundle', B, '--check'], env);
  t(`${label}: recover --check reports no PROBLEM`, ok(rc) && !/PROBLEM/.test(rc.stdout), rc.stdout.trim().replace(/\n/g, ' | '));
  return tree;
}

// ---------------------------------------------------------------- the lead in a process group, the killer

function runLead(repo, { env = {}, onLine = () => {}, killAt = null } = {}) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const ch = spawn(process.execPath, [SELF, '--lead', repo], { cwd: repo, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, ...env } });
    let buf = '', out = '', err = '', killed = null, timer = null;
    const kill = () => { if (killed) return; killed = { t: Date.now() - t0 }; try { process.kill(-ch.pid, 'SIGKILL'); } catch { /* gone */ } };
    const arm = (ms) => { if (timer || killed) return; timer = setTimeout(kill, Math.max(0, ms)); };
    ch.stdout.on('data', (d) => {
      buf += d; out += d;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); onLine(l, arm); }
    });
    ch.stderr.on('data', (d) => { err += d; });
    if (killAt !== null) arm(killAt);
    ch.on('close', (code, sig) => { clearTimeout(timer); resolve({ code, sig, killed, out, err, ms: Date.now() - t0 }); });
  });
}

function continueRun(repo) {
  return node(repo, ['tools/staged-generation/continue.mjs', '--bundle', B, '--harness', 'claude-code'], { KIT_RESUME_LEASE_MIN: '0', KIT_RESUME_QUIET_MIN: '0', KT_LIGHT_CHECK: '1' });
}

async function main() {
  if (has('--lead')) return lead(path.resolve(val('--lead')));
  if (has('--run-unit')) { const i = argv.indexOf('--run-unit'); return runUnit(path.resolve(argv[i + 1]), argv[i + 2]); }
  const seed = Number(val('--seed', String(Date.now() % 100000)));
  const K = Number(val('--kills', '56'));
  const rnd = prng(seed);
  console.log(`seed ${seed}, kills ${K}`);
  let fails = 0, n = 0;
  const t = (name, ok, extra = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `\n      ${extra}`}`); };
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'test-kill-resume-'));
  const started = Date.now();
  try {
    const G = golden();
    const goldenFile = path.join(root, 'golden.json');
    fs.writeFileSync(goldenFile, JSON.stringify(G));
    process.env.KT_GOLDEN = goldenFile;

    // 1. clean run: per stage, how long each lead phase takes (dispatch, begin, run, commit): the kill windows
    const clean = makeCheckout(root, 'clean', G);
    const dur = {};
    const timer = () => {
      let prev = null;
      return (l) => {
        const m = /^@ (\d+) (\w+) (\S+)/.exec(l); if (!m) return null;
        const ts = Number(m[1]), stage = m[3] !== '-' ? stageOf(m[3]) : prev ? prev.stage : null;
        const st = prev && (prev.stage || stage);   // a dispatch that opens a stage is timed against that stage
        if (st && ['dispatch', 'begin', 'run', 'commit'].includes(prev.phase)) {
          const k = `${st}|${prev.phase}`;
          dur[k] = Math.min(dur[k] || Infinity, Math.max(20, ts - prev.ts));
        }
        prev = { ts, phase: m[2], stage: m[2] === 'dispatch' && (!prev || prev.phase === 'done') ? null : stage };
        return prev;
      };
    };
    const seen = [];
    const cTime = timer();
    const cr = await runLead(clean, { env: { KT_LIGHT_CHECK: '', KT_SEED: String(seed) }, onLine: (l) => { const p = cTime(l); if (p && p.stage && !seen.includes(p.stage)) seen.push(p.stage); } });
    t('clean run: the lead reaches ORCH-STATUS COMPLETE with no manual step', cr.code === 0, `${cr.out.slice(-1500)}${cr.err.slice(-500)}`);
    const STAGES = seen;
    console.log(`clean run ${(cr.ms / 1000).toFixed(1)} s; stages ${STAGES.join(', ')}`);
    const ref = await finalChecks(clean, G, 'clean', t);
    if (cr.code !== 0) throw new Error('clean run failed');

    // 2. kill run(s): episodes until K kills
    const quota = Math.ceil(K / STAGES.length);
    const kills = [], perStage = Object.fromEntries(STAGES.map((s) => [s, 0])), perPhase = {};
    let limits = 0, episode = 0, cycles = 0;
    const limitAt = new Set();
    while (limitAt.size < 2) limitAt.add(3 + Math.floor(rnd() * Math.max(4, Math.floor(K / 2))));
    while (kills.length < K && episode < 10) {
      episode += 1;
      const repo = makeCheckout(root, `kill-${episode}`, G);
      let stage = STAGES[0], phase = 'dispatch', lastId = '-';
      const PH = ['dispatch', 'begin', 'run', 'commit'];
      const window = (st, ph) => dur[`${st}|${ph}`] || (ph === 'dispatch' ? 600 : 300);
      for (let guard = 0; guard < K * 4; guard += 1) {
        cycles += 1;
        phase = 'dispatch';   // every restart opens with a dispatch
        const limitCycle = episode === 1 && limitAt.has(cycles) && limits < 2;
        const full = (st) => perStage[st] >= quota;
        // each cycle aims its kill at one lead phase of the first stage below quota that it reaches
        const target = PH[Math.floor(rnd() * PH.length)];
        let armed = false;
        const kTime = timer();
        const res = await runLead(repo, {
          env: { KT_LIGHT_CHECK: '1', KT_LIMIT: limitCycle ? '1' : '', KT_SEED: String(seed + cycles) },
          killAt: limitCycle || target !== 'dispatch' || full(stage) ? null : Math.floor(rnd() * window(stage, 'dispatch')),
          onLine: (l, arm) => {
            kTime(l);
            const m = /^@ \d+ (\w+) (\S+)/.exec(l); if (!m) return;
            phase = m[1];
            if (m[2] !== '-') { lastId = m[2]; if (STAGES.includes(stageOf(lastId))) stage = stageOf(lastId); }
            if (!limitCycle && !armed && phase === target && !full(stage)) { armed = true; arm(Math.floor(rnd() * window(stage, phase))); }
          },
        });
        if (res.killed) {
          kills.push({ stage, phase, id: lastId });
          perStage[stage] += 1;
          perPhase[phase] = (perPhase[phase] || 0) + 1;
          const c = continueRun(repo);
          if (c.status !== 0 || /PROBLEM/.test(c.stdout)) t(`kill ${kills.length} (${stage} ${phase}): continue.mjs ran with no PROBLEM`, false, `${c.status} ${c.stdout.slice(-1500)}${c.stderr.slice(-500)}`);
          continue;
        }
        if (res.code === 3 && limitCycle) {
          limits += 1;
          const c = continueRun(repo);
          t(`limit ${limits} (${stage}): PAUSED, --begin refused, dispatch PAUSED; continue cleared it with no PROBLEM`, /@ \d+ paused/.test(res.out) && /^Pause cleared/m.test(c.stdout) && !/PROBLEM/.test(c.stdout) && c.status === 0, `${res.out.slice(-800)}\n${c.stdout.slice(-1200)}`);
          continue;
        }
        if (res.code === 0) break;
        t(`episode ${episode}: the lead stopped with an error`, false, `code ${res.code} sig ${res.sig}\n${res.out.slice(-2000)}${res.err.slice(-800)}`);
        throw new Error('lead failed');
      }
      const tree = await finalChecks(repo, G, `kill run ${episode}`, t);
      const diff = [...new Set([...Object.keys(ref), ...Object.keys(tree)])].filter((f) => !ref[f] || !tree[f] || !ref[f].equals(tree[f]));
      t(`kill run ${episode}: courses/${B}/ byte-equal to the clean run (GENERATION-LOG.md aside)`, !diff.length, diff.join(', '));
    }
    t(`kills: ${kills.length} (wanted ${K}) over ${episode} episode(s), every stage killed`, kills.length >= K && STAGES.every((s) => perStage[s] > 0), JSON.stringify(perStage));
    t('limit cycles: 2', limits >= 2, `${limits}`);
    console.log(`kills per stage: ${STAGES.map((s) => `${s} ${perStage[s]}`).join(', ')}`);
    console.log(`kills per phase: ${Object.entries(perPhase).map(([p, k]) => `${p} ${k}`).join(', ')}`);
  } catch (e) {
    if (!/failed$/.test(String(e.message))) t('test ran to the end', false, e.stack);
  } finally {
    if (has('--keep')) console.log(`kept ${root}`); else fs.rmSync(root, { recursive: true, force: true });
  }
  console.log(`time ${((Date.now() - started) / 1000).toFixed(0)} s, seed ${seed}`);
  console.log(fails ? `FAIL - ${fails} of ${n} check(s)` : `PASS - ${n} check(s)`);
  return fails ? 1 : 0;
}

main().then((code) => { process.exitCode = code; });
