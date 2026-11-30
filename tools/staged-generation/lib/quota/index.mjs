// quota/index - source list, harness -> source rule, adapter dispatch (A3 design sec 3).
import * as claude from './claude.mjs';
import * as antigravity from './antigravity.mjs';
import * as zai from './zai.mjs';
import * as openrouter from './openrouter.mjs';
import * as opencodeFree from './opencodeFree.mjs';
import { settings as loadSettings, mergeReading, mkReading } from './common.mjs';

export const SOURCES = ['claude', 'antigravity', 'zai', 'openrouter', 'opencode-free'];
const ADAPTERS = { claude, antigravity, zai, openrouter, 'opencode-free': opencodeFree };

export function adapterFor(source) { return ADAPTERS[source] || null; }

// sourceFor(harness, settings, env) -> source name or null
export function sourceFor(harness, settings = {}, env = process.env) {
  if (harness === 'claude-code') return 'claude';
  if (harness === 'antigravity') return 'antigravity';
  if (harness === 'opencode') {
    const forced = settings.opencodeSource || env.KIT_QUOTA_SOURCE;
    if (forced && SOURCES.includes(forced)) return forced;
    if (env.ZAI_API_KEY) return 'zai';
    if (env.OPENROUTER_API_KEY) return 'openrouter';
    return 'opencode-free';
  }
  return null;
}

// readSource(source, { repoDir, env, now, exec, fetch, settings, persist }) -> reading (merged into quota.json when repoDir is given)
export async function readSource(source, opts = {}) {
  const env = opts.env || process.env;
  const a = adapterFor(source);
  if (!a) return mkReading(source, null, { now: opts.now, probe: { ok: false, notes: [`unknown quota source ${source}`], state: 'error' } });
  const st = opts.settings || (opts.repoDir ? loadSettings(opts.repoDir, env) : { ...loadSettings('.', env) });
  if (!st.enabled) return mkReading(source, a.HARNESS, { now: opts.now, probe: { ok: false, notes: ['quota reading is switched off (KIT_QUOTA=off or profile.json)'], state: 'off' } });
  const reading = await a.read({ ...opts, env, settings: st, host: st.zaiHost });
  if (opts.repoDir && opts.persist !== false) { try { return mergeReading(opts.repoDir, reading); } catch { return reading; } }
  return reading;
}

// probeAll(opts) -> [{ source, lines, reading }] for every source, installed or not. Zero model tokens.
export async function probeAll(opts = {}) {
  const env = opts.env || process.env;
  const st = opts.settings || loadSettings(opts.repoDir || '.', env);
  const out = [];
  for (const s of SOURCES) {
    try { out.push(await adapterFor(s).probe({ ...opts, env, settings: st, host: st.zaiHost })); }
    catch (e) { out.push({ source: s, lines: [{ level: 'FAIL', text: `${s}: probe error: ${e.message}` }], reading: null }); }
  }
  return out;
}
