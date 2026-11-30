#!/usr/bin/env node
// quota - read plan quota, watch a run, wire the status lines. Zero model tokens.
//
//   node tools/staged-generation/quota.mjs                          one plain line per window, every source usable here
//   node tools/staged-generation/quota.mjs --source zai|claude|antigravity|openrouter|opencode-free
//   node tools/staged-generation/quota.mjs --harness opencode|claude-code|antigravity      the source that harness uses
//   node tools/staged-generation/quota.mjs --json                   the readings as JSON (also written to build/scratch/quota.json)
//   node tools/staged-generation/quota.mjs --probe                  doctor-style check of every source (exit 1 only on FAIL)
//   node tools/staged-generation/quota.mjs --watch [--bundle <b>] [--run <runId>] [--harness opencode] -- <command...>
//       run the command (its own process group), pass its output through, classify each JSON line, meter free-tier
//       tokens, and on a pause-class limit (or an OpenCode retry with no output for settings.watchdogMin minutes):
//       stop the child, roll back the open journal keys of --run, write paused.json, print the message, exit 3.
//   node tools/staged-generation/quota.mjs --meter <run.json>       add an `opencode run --format json` log to the free-tier meter
//   node tools/staged-generation/quota.mjs --statusline claude|antigravity     print the settings snippet to paste (never edits settings)
//   node tools/staged-generation/quota.mjs --agy-hook on|off        add/remove our entry in <repo>/.agents/hooks.json (other entries kept)
// --repo <dir> is the kit workspace (default: the current directory). Settings: profile.json "quota"; env KIT_QUOTA=off,
// KIT_QUOTA_THRESHOLD, KIT_QUOTA_SOURCE, ZAI_HOST, KIT_QUOTA_WATCHDOG_MIN (minutes, fractions allowed).
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from '../sim-test/lib/args.mjs';
import { settings as loadSettings, saveLastLimit, redact, windowWords } from './lib/quota/common.mjs';
import { SOURCES, sourceFor, readSource, probeAll } from './lib/quota/index.mjs';
import { appendMeter, meterFromRunJson } from './lib/quota/opencodeFree.mjs';
import { classifySignal } from './lib/quota/classify.mjs';
import { createWatchdog } from './lib/quota/watchdog.mjs';
import { openKeys, rollback } from './lib/txn.mjs';
import { writePause, pauseMessage } from './lib/pause.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const raw = process.argv.slice(2);
const dd = raw.indexOf('--');
const argv = !raw.length ? ['--help'] : dd < 0 ? raw : raw.slice(0, dd);
const cmd = dd < 0 ? [] : raw.slice(dd + 1);
const A = parseArgs(argv, {
  tool: 'quota', file: import.meta.url,
  usage: 'node tools/staged-generation/quota.mjs [--source s | --harness h] [--json] | --probe | --watch [--bundle b] [--run id] -- <cmd...> | --meter <run.json> | --statusline claude|antigravity | --agy-hook on|off',
  val: ['source', 'harness', 'bundle', 'run', 'meter', 'statusline', 'agy-hook', 'repo'], bool: ['json', 'probe', 'watch'],
});

const repo = path.resolve(A.val('repo') || process.cwd());
const env = process.env;
const st = loadSettings(repo, env);
const HARNESSES = ['opencode', 'claude-code', 'antigravity'];
const harnessArg = A.val('harness');
if (harnessArg && !HARNESSES.includes(harnessArg)) { console.error(`quota: --harness must be one of ${HARNESSES.join(', ')}`); process.exit(2); }

// ---------------------------------------------------------------- --statusline
if (A.val('statusline')) {
  const which = A.val('statusline');
  const abs = (f) => path.join(here, f);
  if (which === 'claude') {
    console.log(`Add this to ~/.claude/settings.json (your own file; the kit never edits it):
  "statusLine": { "type": "command", "command": "node ${abs('statusline-claude.mjs')}" }
If you already have a status-line command, keep it after the double dash and it still shows:
  "statusLine": { "type": "command", "command": "node ${abs('statusline-claude.mjs')} -- <your old command>" }
It saves only the plan percentages and reset times to build/scratch/quota.json (workspace ${repo}).`);
  } else if (which === 'antigravity') {
    console.log(`Antigravity reads a status line from the "statusLine" setting in ~/.gemini/antigravity-cli/settings.json
(as far as the kit's own records show; check your version). Add, in your own file (the kit never edits it):
  "statusLine": { "type": "command", "command": "node ${abs('statusline-agy.mjs')}" }
To keep an old command, put it after a double dash: "node ${abs('statusline-agy.mjs')} -- <your old command>".
It saves only the quota buckets and plan name; the email in the payload is never read.`);
  } else { console.error('quota: --statusline takes claude or antigravity'); process.exit(2); }
  process.exit(0);
}

// ---------------------------------------------------------------- --agy-hook
if (A.val('agy-hook')) {
  const mode = A.val('agy-hook');
  if (mode !== 'on' && mode !== 'off') { console.error('quota: --agy-hook takes on or off'); process.exit(2); }
  const f = path.join(repo, '.agents', 'hooks.json');
  let j = {};
  try { j = JSON.parse(fs.readFileSync(f, 'utf8')); if (!j || typeof j !== 'object' || Array.isArray(j)) throw new Error('not an object'); }
  catch (e) { if (fs.existsSync(f)) { console.error(`quota: ${f} is not a JSON object (${e.message}); not touching it`); process.exit(1); } j = {}; }
  const NAME = 'coauthor-quota-pause';
  if (mode === 'on') {
    j[NAME] = { PreToolUse: [{ matcher: 'invoke_subagent', hooks: [{ type: 'command', command: `node ${path.join(here, 'agy-pause-hook.mjs')} PreToolUse` }] }] };
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, `${JSON.stringify(j, null, 2)}\n`);
    console.log(`Antigravity pause hook is on (${f}). While a limit pause is active, new subagents are blocked.`);
  } else {
    if (NAME in j) { delete j[NAME]; fs.writeFileSync(f, `${JSON.stringify(j, null, 2)}\n`); }
    console.log(`Antigravity pause hook is off (${f}).`);
  }
  process.exit(0);
}

// ---------------------------------------------------------------- --meter
if (A.val('meter')) {
  const f = A.val('meter');
  let text;
  try { text = fs.readFileSync(f, 'utf8'); } catch (e) { console.error(`quota: cannot read ${f}: ${e.message}`); process.exit(1); }
  const m = meterFromRunJson(text);
  if (!m) { console.log('No step_finish events with token counts in that file; nothing added.'); process.exit(0); }
  appendMeter(repo, m);
  const r = await readSource('opencode-free', { repoDir: repo, env, settings: st });
  const total = m.tokens.input + m.tokens.output + m.tokens.reasoning;
  console.log(`Added ${total} tokens to the free-tier meter.`);
  for (const w of r.windows) console.log(`  opencode-free, ${windowWords(w, Date.now())}`);
  process.exit(0);
}

// ---------------------------------------------------------------- --probe
if (A.has('probe')) {
  console.log('# quota probe');
  let bad = 0;
  const res = await probeAll({ repoDir: repo, env, settings: st });
  for (const p of res) {
    for (const l of p.lines) {
      if (l.level === 'FAIL') bad++;
      console.log(`  ${l.level.padEnd(5)} ${l.text}`);
    }
  }
  console.log(bad ? `# ${bad} FAIL` : '# done');
  process.exit(bad ? 1 : 0);
}

// ---------------------------------------------------------------- --watch
if (A.has('watch')) {
  if (!cmd.length) { console.error('quota: --watch needs a command after --: quota.mjs --watch --harness opencode -- opencode run ...'); process.exit(2); }
  process.exit(await watch());
}

async function watch() {
  const harness = harnessArg || 'opencode';
  const source = sourceFor(harness, st, env);
  const silenceMs = Math.max(50, st.watchdogMin * 60000);
  const dog = harness === 'opencode' ? createWatchdog({ silenceMs }) : null;
  const child = spawn(cmd[0], cmd.slice(1), { detached: true, stdio: ['inherit', 'pipe', 'inherit'] });
  let hit = null, buf = '';
  const alive = () => { try { process.kill(-child.pid, 0); return true; } catch { return false; } };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const stopGroup = async () => {
    try { process.kill(-child.pid, 'SIGTERM'); } catch { /* gone */ }
    for (let i = 0; i < 50 && alive(); i++) await sleep(100);
    if (alive()) { try { process.kill(-child.pid, 'SIGKILL'); } catch { /* gone */ } for (let i = 0; i < 20 && alive(); i++) await sleep(100); }
  };
  const lastLimit = (c) => { try { saveLastLimit(repo, source, { at: new Date().toISOString(), kind: c.kind, class: c.class, text: redact(String(c.text || '')).slice(0, 500), resetsAt: c.resetsAt || null }); } catch { /* best effort */ } };
  const onLine = (line) => {
    process.stdout.write(`${line}\n`);
    const s = line.trim();
    if (!s.startsWith('{')) return;
    let e; try { e = JSON.parse(s); } catch { return; }
    if (!e || typeof e !== 'object') return;
    if (dog) dog.feed(e, Date.now());
    if (source === 'opencode-free' && (e.type === 'step_finish' || (e.part && e.part.type === 'step-finish')) && e.part && e.part.tokens) {
      try { appendMeter(repo, { t: Number.isFinite(Number(e.timestamp)) ? Number(e.timestamp) : Date.now(), tokens: e.part.tokens }); } catch { /* meter is best effort */ }
    }
    let c = null;
    try { c = classifySignal(e, { harness, now: Date.now(), transientMaxSec: st.transientMaxSec }); } catch { c = null; }
    if (!c) return;
    lastLimit(c);
    if (c.class === 'pause' && !hit) hit = { reason: `${c.kind}: ${redact(String(c.text || '')).slice(0, 200)}`, resetsAt: c.resetsAt || null };
  };
  child.stdout.on('data', (d) => {
    buf += d.toString('utf8');
    let i;
    while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); onLine(l); }
  });
  const exited = new Promise((res) => child.on('close', (code, sig) => res(code ?? (sig ? 1 : 0))));
  const tickMs = Math.max(20, Math.min(1000, Math.floor(silenceMs / 4)));
  const decision = await new Promise((resolve) => {
    let done = false;
    const finish = (v) => { if (!done) { done = true; clearInterval(timer); resolve(v); } };
    const timer = setInterval(() => {
      if (hit) return finish({ pause: hit });
      const f = dog && dog.tick(Date.now());
      if (f && f.fire) {
        let ra = null; try { const c = classifySignal(f.lastRetry, { harness, now: Date.now(), transientMaxSec: st.transientMaxSec }); ra = c && c.resetsAt; } catch { /* none */ }
        finish({ pause: { reason: `OpenCode went quiet: ${f.reason}`, resetsAt: ra || null } });
      }
    }, tickMs);
    exited.then((code) => { if (buf) { onLine(buf); buf = ''; } finish(hit ? { pause: hit } : { code }); });
  });
  if (!decision.pause) return decision.code;

  await stopGroup();
  const p = decision.pause;
  // roll back what the stopped run left open: the keys of --run, or every open opencode key
  const run = A.val('run');
  const bundles = A.val('bundle') ? [A.val('bundle')] : bundlesWithJournal();
  const rolled = [];
  for (const b of bundles) {
    try {
      const byUnit = new Map();
      for (const k of openKeys(repo, b)) {
        if (run ? k.run !== run : k.harness !== 'opencode') continue;
        if (!byUnit.has(k.unit)) byUnit.set(k.unit, []);
        byUnit.get(k.unit).push(k.key);
      }
      for (const [unit, keys] of byUnit) { rollback(repo, b, unit, keys, { harness, text: 'stopped by the quota watch' }); rolled.push(`${b}/${unit}`); }
    } catch (e) { console.error(`quota: rollback in ${b} failed: ${e.message}`); }
  }
  let resetAt = p.resetsAt;
  if (!resetAt && st.enabled) {
    try {
      const r = await readSource(source, { repoDir: repo, env, settings: st });
      const ws = (r.windows || []).filter((w) => w.resetsAt).sort((a, b) => b.usedPct - a.usedPct);
      if (ws[0]) resetAt = ws[0].resetsAt;
    } catch { /* ignored */ }
  }
  const target = bundles.length ? bundles : [A.val('bundle') || 'quota'];
  for (const b of target) { try { writePause(repo, b, { reason: p.reason, resetAt, unit: null, harness, source: 'limit' }); } catch (e) { console.error(`quota: could not write the pause for ${b}: ${e.message}`); } }
  console.log(pauseMessage(resetAt));
  if (rolled.length) console.log(`Rolled back: ${rolled.join(', ')}`);
  return 3;
}

function bundlesWithJournal() {
  const d = path.join(repo, 'build', 'scratch');
  try { return fs.readdirSync(d, { withFileTypes: true }).filter((e) => e.isDirectory() && fs.existsSync(path.join(d, e.name, 'txn', 'journal.ndjson'))).map((e) => e.name); } catch { return []; }
}

// ---------------------------------------------------------------- default: read
{
  let sources;
  if (A.val('source')) {
    if (!SOURCES.includes(A.val('source'))) { console.error(`quota: unknown source ${A.val('source')}; sources: ${SOURCES.join(', ')}`); process.exit(2); }
    sources = [A.val('source')];
  } else if (harnessArg) sources = [sourceFor(harnessArg, st, env)];
  else sources = SOURCES;
  const explicit = !!(A.val('source') || harnessArg);
  const out = [];
  for (const s of sources) {
    const r = await readSource(s, { repoDir: repo, env, settings: st });
    if (!explicit && !r.probe.ok && ['missing-tool', 'missing-key', 'off'].includes(r.probe.state)) continue;
    out.push(r);
  }
  if (A.has('json')) console.log(JSON.stringify(out, null, 1));
  else {
    if (!out.length) console.log(st.enabled ? 'No quota source is usable here (no claude, agy, or key found). Try: quota.mjs --probe' : 'Quota reading is switched off (KIT_QUOTA=off or profile.json).');
    for (const r of out) {
      if (!r.probe.ok) { console.log(`${r.source}: cannot read (${(r.probe.notes || [])[0] || 'unknown reason'})`); continue; }
      for (const w of r.windows) console.log(`${r.source}${r.plan ? ` (${r.plan})` : ''}, ${windowWords(w, Date.now())}`);
      if (!r.windows.length) console.log(`${r.source}: no windows reported`);
    }
  }
}
