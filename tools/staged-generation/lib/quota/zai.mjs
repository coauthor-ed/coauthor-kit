// quota/zai - Z.ai GLM Coding Plan: GET <host>/api/monitor/usage/quota/limit, raw Authorization header (A3 design sec 3.3).
import { mkReading, failed, isoOf, keyDiff, parseJson, probeLines, redact, bodyOf, defaultFetch } from './common.mjs';

export const SOURCE = 'zai';
export const HARNESS = 'opencode';
export const KEY_ENV = 'ZAI_API_KEY';
export const PATH = '/api/monitor/usage/quota/limit';
export const ITEM_KEYS = ['type', 'unit', 'number', 'usage', 'currentValue', 'remaining', 'percentage', 'nextResetTime'];
export const MISSING_KEY = 'ZAI_API_KEY is not set: Z.ai quota cannot be read; the run still pauses on Z.ai\'s limit errors';

// window meaning from (unit, number); counts are exact, the meaning is inferred
const SPAN = { '3/5': '5 hours', '6/1': 'week' };

// parse(body object or text, { now }); never uses currentValue
export function parse(raw, { now } = {}) {
  const j = parseJson(raw);
  const bad = (why) => mkReading(SOURCE, HARNESS, { via: 'api', now, probe: { version: null, ok: false, notes: [why], state: 'error' } });
  if (!j) return bad('Z.ai answered with something that is not JSON');
  if (j.success === false || (j.code !== undefined && Number(j.code) !== 200)) return bad(`Z.ai quota endpoint refused the request: ${redact(String(j.msg || j.message || j.code)).slice(0, 120)}`);
  const data = j.data || {};
  if (!Array.isArray(data.limits)) return bad('Z.ai quota answer has no limits list (endpoint may have changed)');
  const notes = [], windows = [];
  const missing = new Set(), extra = new Set(), unknown = new Set();
  for (const it of data.limits) {
    const d = keyDiff(it, ITEM_KEYS);
    d.missing.forEach((k) => missing.add(k)); d.extra.forEach((k) => extra.add(k));
    const usage = Number(it.usage), rem = Number(it.remaining);
    if (!(usage > 0) || !Number.isFinite(rem)) continue;
    const code = `${it.unit}/${it.number}`;
    if (!SPAN[code]) unknown.add(code);
    windows.push({
      id: `${it.type}/${it.unit}/${it.number}`, label: `${SPAN[code] || 'unknown window'}, Z.ai credits`,
      usedPct: Math.round(((usage - rem) / usage) * 10000) / 100, remaining: rem, limit: usage, unit: 'credits',
      resetsAt: isoOf(it.nextResetTime), confidence: 'inferred',
    });
  }
  if (missing.size) notes.push(`limit item keys missing: ${[...missing].join(', ')}`);
  if (extra.size) notes.push(`limit item keys new: ${[...extra].join(', ')}`);
  if (unknown.size) notes.push(`unknown window codes (unit/number): ${[...unknown].join(', ')}`);
  if (!windows.length) notes.push('Z.ai quota answer has no usable limits');
  return mkReading(SOURCE, HARNESS, { plan: typeof data.level === 'string' ? data.level : null, via: 'api', windows, now, probe: { version: null, ok: windows.length > 0, notes, state: windows.length ? 'ok' : 'error' } });
}

export async function read({ env = process.env, now, fetch = defaultFetch, host } = {}) {
  const key = env[KEY_ENV];
  if (!key) return failed(SOURCE, HARNESS, MISSING_KEY, { now, state: 'missing-key', via: 'api' });
  try {
    const base = String(host || env.ZAI_HOST || 'https://api.z.ai').replace(/\/+$/, '');
    const res = await fetch(base + PATH, { headers: { authorization: key, accept: 'application/json', 'accept-language': 'en-US,en' } });
    const text = await bodyOf(res);
    if (res.status !== 200) return failed(SOURCE, HARNESS, `Z.ai quota endpoint answered HTTP ${res.status}`, { now, via: 'api' });
    return parse(text, { now });
  } catch (e) { return failed(SOURCE, HARNESS, `Z.ai quota read error: ${redact(e.message, env)}`, { now, via: 'api' }); }
}

export async function probe(opts = {}) {
  const reading = await read(opts);
  const raw = reading.windows.map((w) => `${w.id} usage ${w.limit} remaining ${w.remaining} (${w.usedPct}% used), plan ${reading.plan || 'unknown'}`);
  return { source: SOURCE, lines: probeLines(SOURCE, reading, raw), reading };
}
