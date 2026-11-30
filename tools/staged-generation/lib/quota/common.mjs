// quota/common - reading format helpers, settings, quota.json, redaction, teacher words (A3 design sec 2, 4).
//   A reading: { source, harness, plan, at, via, windows[], lastLimit, probe{version, pinned?, ok, notes[], state?} }
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

export const DEFAULTS = {
  enabled: true, thresholdPct: 90, sources: {}, claudeMarginPct: 1,
  freeTierDailyTokens: 15000000, zaiHost: 'https://api.z.ai', opencodeSource: null,
  watchdogMin: 3, maxAgeSec: 60, staleMin: 30, transientMaxSec: 300, historyN: 5,
};

export const toMs = (now) => (now instanceof Date ? now.getTime() : Number.isFinite(Number(now)) && now !== undefined && now !== null ? Number(now) : Date.now());
export const isoOf = (v) => { if (v === null || v === undefined || v === '') return null; const d = new Date(typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : v); return Number.isNaN(d.getTime()) ? null : d.toISOString(); };
const num = (v, d) => (v !== undefined && v !== null && v !== '' && Number.isFinite(Number(v)) ? Number(v) : d);

// settings(repoDir, env): defaults < profile.json "quota" < env. profile.json is read directly (lib/profile.mjs knows only look/audience).
export function settings(repoDir, env = process.env) {
  let q = {};
  try { const j = JSON.parse(fs.readFileSync(path.join(repoDir, 'profile.json'), 'utf8')); q = (j && typeof j.quota === 'object' && j.quota) || {}; } catch { q = {}; }
  const s = { ...DEFAULTS, ...q, sources: { ...(q.sources || {}) } };
  for (const k of ['thresholdPct', 'claudeMarginPct', 'freeTierDailyTokens', 'watchdogMin', 'maxAgeSec', 'staleMin', 'transientMaxSec', 'historyN']) s[k] = num(s[k], DEFAULTS[k]);
  if (env.KIT_QUOTA === 'off') s.enabled = false;
  if (env.KIT_QUOTA_THRESHOLD) s.thresholdPct = num(env.KIT_QUOTA_THRESHOLD, s.thresholdPct);
  if (env.KIT_QUOTA_SOURCE) s.opencodeSource = env.KIT_QUOTA_SOURCE;
  if (env.ZAI_HOST) s.zaiHost = env.ZAI_HOST;
  if (env.KIT_QUOTA_WATCHDOG_MIN) s.watchdogMin = num(env.KIT_QUOTA_WATCHDOG_MIN, s.watchdogMin);
  return s;
}

// ---------------------------------------------------------------- redaction

export function redact(text, env = process.env) {
  let s = String(text ?? '');
  for (const k of ['ZAI_API_KEY', 'OPENROUTER_API_KEY']) { const v = env[k]; if (v && v.length >= 6) s = s.split(v).join('<redacted>'); }
  s = s.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+/g, '<email>');
  s = s.replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer <redacted>');
  s = s.replace(/\bsk-[A-Za-z0-9_-]{8,}/g, '<redacted>');
  s = s.replace(/\b[A-Fa-f0-9]{32,}\b/g, '<redacted>');
  s = s.replace(/\b[A-Za-z0-9]{16,}\.[A-Za-z0-9]{8,}\b/g, (m) => (/\d/.test(m) && /[A-Za-z]/.test(m) ? '<redacted>' : m));
  s = s.replace(/[A-Za-z0-9_+=-]{40,}/g, (m) => (/\d/.test(m) && /[A-Za-z]/.test(m) ? '<redacted>' : m));
  return s;
}

// ---------------------------------------------------------------- quota.json (build/scratch)

export const quotaPath = (repoDir) => path.join(repoDir, 'build', 'scratch', 'quota.json');

export function readQuota(repoDir) {
  try { const j = JSON.parse(fs.readFileSync(quotaPath(repoDir), 'utf8')); return j && typeof j === 'object' && !Array.isArray(j) ? j : {}; } catch { return {}; }
}

function writeQuota(repoDir, map) {
  const f = quotaPath(repoDir);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = `${f}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, redact(JSON.stringify(map, null, 1)) + '\n');
  fs.renameSync(tmp, f);
}

// mergeReading: reading replaces the source entry; an existing lastLimit survives unless the reading carries one.
export function mergeReading(repoDir, reading) {
  const map = readQuota(repoDir);
  const prev = map[reading.source];
  const next = { ...reading };
  if (!next.lastLimit && prev && prev.lastLimit) next.lastLimit = prev.lastLimit;
  map[reading.source] = next;
  writeQuota(repoDir, map);
  return next;
}

export function saveLastLimit(repoDir, source, lastLimit) {
  const map = readQuota(repoDir);
  const cur = map[source] || { source, harness: null, plan: null, at: new Date().toISOString(), via: null, windows: [], lastLimit: null, probe: { version: null, ok: true, notes: [] } };
  map[source] = { ...cur, lastLimit };
  writeQuota(repoDir, map);
  return map[source];
}

// ---------------------------------------------------------------- reading builders

export function mkReading(source, harness, { plan = null, via = 'usage', windows = [], now, probe = {} } = {}) {
  return {
    source, harness, plan, at: new Date(toMs(now)).toISOString(), via, windows, lastLimit: null,
    probe: { version: null, ok: true, notes: [], ...probe },
  };
}

// failed(...): never throws upstream; state = missing-tool | missing-key | error
export function failed(source, harness, reason, { now, state = 'error', version = null, pinned, via = 'usage' } = {}) {
  const probe = { version, ok: false, notes: [redact(reason)], state };
  if (pinned) probe.pinned = pinned;
  return mkReading(source, harness, { via, now, probe });
}

export function staleify(reading, staleMin, now) {
  const age = toMs(now) - new Date(reading.at).getTime();
  if (!(age > staleMin * 60000)) return reading;
  return { ...reading, windows: (reading.windows || []).map((w) => ({ ...w, confidence: 'stale' })) };
}

// ---------------------------------------------------------------- teacher words

const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function whenWords(iso, tz) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  let p;
  if (tz) {
    p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((x) => [x.type, x.value]));
    p = { wd: p.weekday, day: p.day, mo: p.month, h: Number(p.hour), mi: p.minute };
  } else p = { wd: WD[d.getDay()], day: d.getDate(), mo: MO[d.getMonth()], h: d.getHours(), mi: String(d.getMinutes()).padStart(2, '0') };
  const h12 = p.h % 12 === 0 ? 12 : p.h % 12;
  return `${p.wd} ${p.day} ${p.mo} ${h12}:${p.mi} ${p.h < 12 ? 'am' : 'pm'}`;
}

const pctText = (n) => (Math.round(n * 10) / 10).toString();

// windowWords(window, now, tz?) -> "week, all models: 9% used (exact), resets Sun 29 Nov 11:00 am"
export function windowWords(window, now, tz) {
  const c = window.confidence || 'exact';
  const about = c === 'exact' ? '' : 'about ';
  let s = `${window.label || window.id}: ${about}${pctText(window.usedPct)}% used (${c})`;
  const when = whenWords(window.resetsAt, tz);
  if (when) s += `, resets ${when}`;
  else if (window.resetsAt === null) s += ', reset time unknown';
  return s;
}

// ---------------------------------------------------------------- injectable exec / fetch defaults

export function defaultExec(cmd, args = [], { timeoutMs = 30000 } = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', timeout: timeoutMs, maxBuffer: 32 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
  if (r.error) return { code: r.error.code === 'ENOENT' ? 127 : -1, stdout: r.stdout || '', stderr: `${r.error.code || 'error'}: ${r.error.message}` };
  return { code: r.status === null ? -1 : r.status, stdout: r.stdout || '', stderr: r.stderr || '' };
}

export const defaultFetch = (url, opts = {}) => globalThis.fetch(url, { ...opts, signal: AbortSignal.timeout(20000) });

export const versionOf = (text) => ((String(text || '').match(/\d+\.\d+\.\d+/) || [])[0]) || null;
export const isMissingTool = (r) => r && (r.code === 127 || /ENOENT|not found/i.test(r.stderr || ''));

export async function bodyOf(res) {
  if (res && typeof res.text === 'function') return res.text();
  if (res && typeof res.json === 'function') return JSON.stringify(await res.json());
  return '';
}

export function parseJson(raw) {
  if (raw && typeof raw === 'object') return raw;
  try { return JSON.parse(String(raw)); } catch { return null; }
}

// keyDiff(item, expectedKeys) -> { missing, extra }
export function keyDiff(item, expected) {
  const keys = Object.keys(item || {});
  return { missing: expected.filter((k) => !keys.includes(k)), extra: keys.filter((k) => !expected.includes(k)) };
}

// probeLines: shared line builder. raw = [text] extra info lines.
export function probeLines(source, reading, raw = []) {
  const lines = [];
  const p = reading.probe || {};
  const tag = `${source}:`;
  if (p.state === 'missing-tool' || p.state === 'missing-key') lines.push({ level: 'info', text: `${tag} ${(p.notes || [])[0]}` });
  else if (!p.ok) lines.push({ level: 'FAIL', text: `${tag} ${(p.notes || []).join('; ') || 'cannot read quota'}` });
  else {
    lines.push({ level: 'ok', text: `${tag} ${reading.windows.length} window(s) read${p.version ? `, version ${p.version}` : ''}` });
    for (const t of raw) lines.push({ level: 'info', text: `${tag} ${t}` });
    for (const n of p.notes || []) lines.push({ level: 'WARN', text: `${tag} ${n}` });
  }
  return lines;
}
