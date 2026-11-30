// quota/opencodeFree - OpenCode free tier: a local token meter, no server-side counter (A3 design sec 3.5).
//   meter file build/scratch/quota-meter-opencode-free.ndjson: one {t, tokens} line per step.
//   used = input + output + reasoning; cache read/write are recorded but not counted (which kinds count: not verified).
import fs from 'node:fs';
import path from 'node:path';
import { mkReading, failed, probeLines, toMs, versionOf, isMissingTool, defaultExec, DEFAULTS } from './common.mjs';

export const SOURCE = 'opencode-free';
export const HARNESS = 'opencode';
export const meterPath = (repoDir) => path.join(repoDir, 'build', 'scratch', 'quota-meter-opencode-free.ndjson');
export const INFO = ['token kinds that count against the free tier are not verified (cache read/write not counted)', 'the free-tier reset time is not known'];

const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const zero = () => ({ input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } });
const addTok = (a, t = {}) => { a.input += n(t.input); a.output += n(t.output); a.reasoning += n(t.reasoning); a.cache.read += n(t.cache && t.cache.read); a.cache.write += n(t.cache && t.cache.write); return a; };

export function appendMeter(repoDir, { t, tokens }) {
  const f = meterPath(repoDir);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.appendFileSync(f, JSON.stringify({ t: t ?? Date.now(), tokens: addTok(zero(), tokens) }) + '\n');
}

// per-step events from `opencode run --format json` output: step_finish part.tokens
export function stepsFromRunJson(text) {
  const out = [];
  for (const l of String(text || '').split('\n')) {
    let e; try { e = JSON.parse(l); } catch { continue; }
    if (!e || !(e.type === 'step_finish' || (e.part && e.part.type === 'step-finish')) || !e.part || !e.part.tokens) continue;
    out.push({ t: Number.isFinite(Number(e.timestamp)) ? Number(e.timestamp) : Date.now(), tokens: addTok(zero(), e.part.tokens) });
  }
  return out;
}

// meterFromRunJson(text) -> { t, tokens } summed over all steps, or null when there is no step_finish
export function meterFromRunJson(text) {
  const steps = stepsFromRunJson(text);
  if (!steps.length) return null;
  const tokens = zero();
  for (const s of steps) addTok(tokens, s.tokens);
  return { t: steps[steps.length - 1].t, tokens };
}

const sameDay = (a, b) => { const x = new Date(a), y = new Date(b); return x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() && x.getDate() === y.getDate(); };

// parse(ndjson text, { now, limit })
export function parse(raw, { now, limit = DEFAULTS.freeTierDailyTokens } = {}) {
  const nowMs = toMs(now);
  let used = 0;
  for (const l of String(raw || '').split('\n')) {
    let e; try { e = JSON.parse(l); } catch { continue; }
    if (!e || !e.tokens || !sameDay(n(e.t), nowMs)) continue;
    used += n(e.tokens.input) + n(e.tokens.output) + n(e.tokens.reasoning);
  }
  const lim = n(limit) > 0 ? n(limit) : DEFAULTS.freeTierDailyTokens;
  const w = { id: 'day', label: 'free tokens today', usedPct: Math.round((used / lim) * 10000) / 100, remaining: Math.max(0, lim - used), limit: lim, unit: 'tokens', resetsAt: null, confidence: 'metered' };
  return mkReading(SOURCE, HARNESS, { via: 'meter', windows: [w], now, probe: { version: null, ok: true, notes: [], state: 'ok' } });
}

export async function read({ repoDir, env = process.env, now, settings } = {}) {
  try {
    let raw = '';
    try { raw = fs.readFileSync(meterPath(repoDir), 'utf8'); } catch { raw = ''; }
    const r = parse(raw, { now, limit: settings && settings.freeTierDailyTokens });
    if (!raw) r.probe.notes.push('no meter file yet: nothing counted so far');
    return r;
  } catch (e) { return failed(SOURCE, HARNESS, `free meter read error: ${e.message}`, { now, via: 'meter' }); }
}

export async function probe(opts = {}) {
  const exec = opts.exec || defaultExec;
  const reading = await read(opts);
  const lines = probeLines(SOURCE, reading, [...reading.windows.map((w) => `${w.id} ${w.usedPct}% of ${w.limit} tokens (metered)`), ...INFO]);
  try {
    const v = await exec('opencode', ['--version'], { timeoutMs: 15000 });
    if (isMissingTool(v)) lines.push({ level: 'info', text: `${SOURCE}: opencode is not installed here` });
    else {
      reading.probe.version = versionOf(v.stdout);
      lines.push({ level: 'info', text: `${SOURCE}: opencode ${reading.probe.version || 'version unknown'}` });
      const s = await exec('opencode', ['stats', '--days', '0'], { timeoutMs: 20000 });
      lines.push({ level: 'info', text: `${SOURCE}: opencode stats ${s.code === 0 ? 'runs' : `does not run (exit ${s.code})`} (information only)` });
    }
  } catch (e) { lines.push({ level: 'info', text: `${SOURCE}: opencode check failed: ${e.message}` }); }
  return { source: SOURCE, lines, reading };
}
