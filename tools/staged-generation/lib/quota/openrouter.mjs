// quota/openrouter - OpenRouter key info: GET /api/v1/key with Bearer OPENROUTER_API_KEY (A3 design sec 3.4).
import { mkReading, failed, isoOf, parseJson, probeLines, redact, bodyOf, defaultFetch, toMs } from './common.mjs';

export const SOURCE = 'openrouter';
export const HARNESS = 'opencode';
export const KEY_ENV = 'OPENROUTER_API_KEY';
export const ENDPOINT = 'https://openrouter.ai/api/v1/key';
export const MISSING_KEY = 'OPENROUTER_API_KEY is not set: OpenRouter quota cannot be read; the run still pauses on OpenRouter\'s limit errors';
export const INFO = ['free requests counter behaviour is not verified', 'the per-minute limit cannot be read from this endpoint'];

const nextUtcMidnight = (now) => { const d = new Date(toMs(now)); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1)).toISOString(); };
const round2 = (n) => Math.round(n * 100) / 100;

export function parse(raw, { now } = {}) {
  const j = parseJson(raw);
  const d = j && j.data;
  if (!d || typeof d !== 'object') return mkReading(SOURCE, HARNESS, { via: 'api', now, probe: { version: null, ok: false, notes: ['OpenRouter key answer has no data'], state: 'error' } });
  const windows = [], notes = [];
  const f = d.free_model_daily_requests;
  if (f && Number(f.limit) > 0) {
    windows.push({ id: 'free-daily', label: 'free requests today', usedPct: round2((Number(f.used) / Number(f.limit)) * 100), remaining: Number(f.remaining), limit: Number(f.limit), unit: 'requests', resetsAt: nextUtcMidnight(now), confidence: 'inferred' });
  } else notes.push('free_model_daily_requests missing or empty');
  if (d.limit !== null && d.limit !== undefined && Number(d.limit) > 0) {
    const eb = d.effective_budget || {};
    windows.push({ id: 'spend', label: 'spending limit (USD)', usedPct: round2((Number(d.usage) / Number(d.limit)) * 100), remaining: d.limit_remaining === undefined ? undefined : Number(d.limit_remaining), limit: Number(d.limit), unit: 'USD', resetsAt: isoOf(eb.resets_at), confidence: 'exact' });
    if (windows[windows.length - 1].remaining === undefined) delete windows[windows.length - 1].remaining;
  }
  if (!windows.length && !notes.length) notes.push('no usable limits in the OpenRouter key answer');
  return mkReading(SOURCE, HARNESS, { via: 'api', windows, now, probe: { version: null, ok: windows.length > 0, notes, state: windows.length ? 'ok' : 'error' } });
}

export async function read({ env = process.env, now, fetch = defaultFetch } = {}) {
  const key = env[KEY_ENV];
  if (!key) return failed(SOURCE, HARNESS, MISSING_KEY, { now, state: 'missing-key', via: 'api' });
  try {
    const res = await fetch(ENDPOINT, { headers: { authorization: `Bearer ${key}`, accept: 'application/json' } });
    const text = await bodyOf(res);
    if (res.status !== 200) return failed(SOURCE, HARNESS, `OpenRouter key endpoint answered HTTP ${res.status}`, { now, via: 'api' });
    return parse(text, { now });
  } catch (e) { return failed(SOURCE, HARNESS, `OpenRouter key read error: ${redact(e.message, env)}`, { now, via: 'api' }); }
}

export async function probe(opts = {}) {
  const reading = await read(opts);
  const raw = [...reading.windows.map((w) => `${w.id} ${w.usedPct}% used (${w.limit} ${w.unit})`), ...INFO];
  return { source: SOURCE, lines: probeLines(SOURCE, reading, raw), reading };
}
