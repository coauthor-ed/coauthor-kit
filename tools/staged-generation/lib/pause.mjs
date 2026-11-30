// pause - A2 pause and the A3 hook (docs/sprints/wip/a2-pause-resume-design-2026-11-23.md sec 7, a3-quota-design sec 7).
// paused.json (build/scratch/<bundle>/txn/paused.json): {since, reason, resetAt|null, unit, harness}.
import fs from 'node:fs';
import path from 'node:path';
import { appendEvent, readLedger } from './ledger.mjs';
import { txnDir, journalResume, openKeys } from './txn.mjs';
import { readHistory, appendHistory, historyEntry, shouldPause, unitKind } from './quota/cost.mjs';

export const pausePath = (repoDir, bundleId) => path.join(txnDir(repoDir, bundleId), 'paused.json');

export function readPause(repoDir, bundleId) {
  try { return JSON.parse(fs.readFileSync(pausePath(repoDir, bundleId), 'utf8')); } catch { return null; }
}

const pad = (n) => String(n).padStart(2, '0');
function clock(d) {
  const h = d.getHours() % 12 || 12;
  return `${h}:${pad(d.getMinutes())} ${d.getHours() < 12 ? 'am' : 'pm'}`;
}
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// "6:00 pm", or "6:00 pm on Tue 24 Nov" when it is not today.
export function resetWords(resetAt, now = Date.now()) {
  const d = new Date(resetAt), n = new Date(now);
  const same = d.toDateString() === n.toDateString();
  return same ? clock(d) : `${clock(d)} on ${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

// The plain line for the teacher.
export function pauseMessage(resetAt, now = Date.now()) {
  const when = resetAt ? `It resets around ${resetWords(resetAt, now)}. Type continue then.` : 'The reset time is not known; try continue in an hour.';
  return `Paused: your plan's limit was reached. ${when} Nothing is lost; the last step will be redone.`;
}

const UNIT_MS = { s: 1000, m: 60000, h: 3600000 };

function clockReset(text, now) {
  const m = /\bresets?\s+(?:at\s+)?(\d{1,2})(?::(\d\d))?\s*(am|pm)?\b/i.exec(text);
  if (!m || (!m[2] && !m[3])) return null;
  let h = Number(m[1]);
  const min = Number(m[2] || 0);
  if (m[3]) h = (h % 12) + (m[3].toLowerCase() === 'pm' ? 12 : 0);
  if (h > 23 || min > 59) return null;
  const d = new Date(now);
  d.setHours(h, min, 0, 0);
  if (d.getTime() <= now) d.setDate(d.getDate() + 1);
  return d.toISOString();
}

// Reset time from a limit error text: ISO stamp, retry-after: N, in N seconds|minutes|hours, resets (at) 6pm|18:30. Unknown = null.
export function parseResetTime(text, now = Date.now()) {
  const s = String(text || '');
  // A stamp with no zone (Z.ai: "Your limit will reset at 2026-11-23 17:00:00") is read as local time (zone not verified).
  const isoM = /\b\d{4}-\d\d-\d\d[T ]\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:?\d\d)?/.exec(s);
  if (isoM && !Number.isNaN(Date.parse(isoM[0].replace(' ', 'T')))) return new Date(Date.parse(isoM[0].replace(' ', 'T'))).toISOString();
  const ra = /retry[-_ ]after["']?\s*[:=]\s*(\d+(?:\.\d+)?)/i.exec(s);
  if (ra) return new Date(now + Number(ra[1]) * 1000).toISOString();
  const inM = /\bin\s+(\d+(?:\.\d+)?)\s*(s|secs?|seconds?|m|mins?|minutes?|h|hrs?|hours?)\b/i.exec(s);
  if (inM) {
    return new Date(now + Number(inM[1]) * UNIT_MS[inM[2][0].toLowerCase()]).toISOString();
  }
  return clockReset(s, now);
}

// Quota modules (lib/quota/, A3) load lazily: a missing or broken module means "no reading", never a block.
async function quotaMods() {
  try { return { common: await import('./quota/common.mjs'), index: await import('./quota/index.mjs') }; } catch { return null; }
}
const quotaOff = (env) => String((env && env.KIT_QUOTA) || '').toLowerCase() === 'off';
const QUOTA_DEFAULTS = { enabled: true, thresholdPct: 90, sources: {}, claudeMarginPct: 1, maxAgeSec: 60, transientMaxSec: 300, historyN: 5 };

export async function quotaSettings(repoDir, env = process.env) {
  const m = await quotaMods();
  try { return m ? { ...QUOTA_DEFAULTS, ...m.common.settings(repoDir, env) } : { ...QUOTA_DEFAULTS }; } catch { return { ...QUOTA_DEFAULTS }; }
}

// One reading for harness: cached (younger than maxAgeSec) when reuse, else fresh; a fresh one is appended to the
// history (why: begin|commit). -> { reading, settings, source, reused } | null. Never throws.
export async function quotaReading({ repoDir, bundleId, harness, unit = null, why = 'begin', reuse = false, now = Date.now(), env = process.env, settings = null, readFn = null, sourceFn = null }) {
  try {
    if (!harness || quotaOff(env)) return null;
    const m = await quotaMods();
    const st = settings || (m ? { ...QUOTA_DEFAULTS, ...m.common.settings(repoDir, env) } : null);
    if (!st || st.enabled === false) return null;
    const source = sourceFn ? sourceFn(harness, st, env) : m ? m.index.sourceFor(harness, st, env) : null;
    if (!source) return null;
    let reading = null, reused = false;
    if (reuse && m) {
      let cached = null;
      try { cached = (m.common.readQuota(repoDir) || {})[source]; } catch { /* no cache */ }
      if (cached && cached.at && cached.windows && cached.windows.length && now - Date.parse(cached.at) < (st.maxAgeSec ?? 60) * 1000) { reading = cached; reused = true; }
    }
    if (!reading) {
      const rf = readFn || (m && m.index.readSource);
      if (!rf) return null;
      reading = await rf(source, { env, now, repoDir, settings: st });
      if (!reading) return null;
      if (m && readFn) { try { m.common.mergeReading(repoDir, reading); } catch { /* cache is optional; readSource merges itself */ } }
      if (reading.windows && reading.windows.length) appendHistory(repoDir, bundleId, historyEntry(reading, { why, unit, now }));
    }
    return { reading, settings: st, source, reused };
  } catch { return null; }
}

// The teacher line for a quota pause (sec 7).
export function quotaMessage(w, source, now = Date.now()) {
  const label = w.label || w.id;
  const exact = w.confidence === 'exact';
  const when = w.resetsAt ? `It resets around ${resetWords(w.resetsAt, now)}. Type continue then.`
    : source === 'opencode-free' ? 'The reset time is not known (the free tier does not say); try continue tomorrow.'
      : 'The reset time is not known; try continue in an hour.';
  return `Paused before your plan's limit: ${label} is at ${exact ? '' : 'about '}${Math.round(w.usedPct)}% (${source} reading, ${exact ? 'exact' : w.confidence || 'estimate'}). ${when} Nothing is lost.`;
}

const r1 = (x) => Math.round(x * 10) / 10;

// Called by the conductor before each new unit (--begin, read: true) and at the top of each dispatch (read: false).
// A2 part: limits that already happened (paused.json). A3 part: a quota reading + learned unit cost (lib/quota/cost.mjs).
// KIT_QUOTA=off or settings.enabled false: A2 part only. readFn/sourceFn/settings/env are injectable for tests.
export async function pauseCheck({ repoDir, bundleId, harness = null, unit = null, now = Date.now(), read = true, env = process.env, settings = null, readFn = null, sourceFn = null }) {
  const p = readPause(repoDir, bundleId);
  if (p && !(p.resetAt && Date.parse(p.resetAt) <= now)) {
    return { go: false, reason: p.reason || 'limit reached', resetAt: p.resetAt || null, source: p.source || 'limit', message: p.message || pauseMessage(p.resetAt || null, now) };
  }
  if (!read) return { go: true };
  const q = await quotaReading({ repoDir, bundleId, harness, unit, why: 'begin', reuse: true, now, env, settings, readFn, sourceFn });
  if (!q) return { go: true };
  const open = [...new Set(openKeys(repoDir, bundleId).map((k) => k.unit).filter((u) => u !== unit))];
  const sp = shouldPause(q.reading, { unitKind: unitKind(unit), openUnitKinds: open.map(unitKind), settings: q.settings, history: readHistory(repoDir, bundleId), ledger: readLedger(repoDir, bundleId) });
  if (!sp.pause) return { go: true, reading: q.reading };
  const w = sp.window;
  const label = w.label || w.id;
  const reason = sp.atLimit
    ? `${label} at ${Math.round(sp.usedPct)}% is at the ${sp.threshold}% limit`
    : `${label} at ${Math.round(sp.usedPct)}% (about ${r1(sp.expected.pct + sp.others)}% more for the next step) would pass the ${sp.threshold}% limit`;
  const message = quotaMessage(w, q.source, now);
  const rec = writePause(repoDir, bundleId, { reason, resetAt: w.resetsAt || null, unit, harness, ledger: false, now, source: 'quota', message });
  // the reset time goes into the ledger text too, so recover can rebuild paused.json from it
  appendEvent(repoDir, bundleId, { unit: unit || 'pause', kind: 'limit', harness, text: `quota: ${rec.reason}${rec.resetAt ? `; resets ${rec.resetAt}` : ''}` });
  return { go: false, reason: rec.reason, resetAt: rec.resetAt, source: 'quota', message, window: w };
}

// --event limit: classify the text (lib/quota/classify.mjs), save quota.json[source].lastLimit (redacted). Never throws.
// -> { class: 'transient'|'pause', kind, resetsAt }. No signal found: pause (the lead said it was a limit), A2 reset parse.
export async function limitSignal({ repoDir, harness = null, text = '', now = Date.now(), env = process.env, settings = null }) {
  const st = settings || await quotaSettings(repoDir, env);
  let c = null;
  try { c = (await import('./quota/classify.mjs')).classifySignal(text, { harness, now, transientMaxSec: st.transientMaxSec ?? 300 }); } catch { /* A2 */ }
  if (!c) c = { class: 'pause', kind: 'text', text, resetsAt: parseResetTime(text, now) };
  try {
    const m = await quotaMods();
    const source = m && harness ? m.index.sourceFor(harness, st, env) : null;
    if (source) m.common.saveLastLimit(repoDir, source, { at: new Date(now).toISOString(), kind: c.kind, class: c.class, text: m.common.redact(String(text)).slice(0, 500), resetsAt: c.resetsAt || null });
  } catch { /* lastLimit is best effort */ }
  return c;
}

// Write paused.json. ledger:false when the caller already logged the `limit` event (orchestrate --event limit).
// source/message (A3 quota pause): kept in paused.json so later checks repeat them.
export function writePause(repoDir, bundleId, { reason = 'limit reached', resetAt, unit = null, harness = null, ledger = true, now = Date.now(), source = null, message = null } = {}) {
  const at = resetAt === undefined ? parseResetTime(reason, now) : resetAt;
  const rec = { since: new Date(now).toISOString(), reason: String(reason).replace(/\s+/g, ' ').slice(0, 300), resetAt: at || null, unit, harness, ...(source ? { source } : {}), ...(message ? { message } : {}) };
  fs.mkdirSync(txnDir(repoDir, bundleId), { recursive: true });
  fs.writeFileSync(pausePath(repoDir, bundleId), `${JSON.stringify(rec, null, 1)}\n`);
  if (ledger) appendEvent(repoDir, bundleId, { unit: unit || 'pause', kind: 'limit', harness, text: rec.reason });
  return rec;
}

// continue: journal + ledger `resume`, delete paused.json. Returns the pause that was cleared (null if none) and whether its reset is still ahead.
export function clearPause(repoDir, bundleId, { harness = null, now = Date.now() } = {}) {
  const p = readPause(repoDir, bundleId);
  fs.rmSync(pausePath(repoDir, bundleId), { force: true });
  journalResume(repoDir, bundleId, p ? p.reason : '', now);
  appendEvent(repoDir, bundleId, { unit: p && p.unit ? p.unit : 'pause', kind: 'resume', harness, text: p ? `cleared: ${p.reason}` : 'no pause was set' });
  return { cleared: p, early: !!(p && p.resetAt && Date.parse(p.resetAt) > now) };
}
