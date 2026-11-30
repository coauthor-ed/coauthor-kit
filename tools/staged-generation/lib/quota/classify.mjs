// classify - limit signal -> transient | pause (docs/sprints/wip/a3-quota-design-2026-11-23.md sec 5).
// classifySignal(x, { harness, now, transientMaxSec }) -> null | { class, kind, text, resetsAt, retryAfterMs? }
// x: one parsed event (Claude stream-json, Antigravity -p json result, OpenCode run json / server event) or plain text.
import { parseResetTime } from '../pause.mjs';

const iso = (ms) => new Date(ms).toISOString();
const str = (v) => (typeof v === 'string' ? v : v == null ? '' : JSON.stringify(v));
const hit = (cls, kind, text, resetsAt = null, retryAfterMs) => ({ class: cls, kind, text: str(text).slice(0, 2000), resetsAt: resetsAt || null, ...(retryAfterMs != null ? { retryAfterMs } : {}) });

const OR_TRANSIENT = /free-models-per-min|rpm_limit_exceeded|temporarily rate-limited/i;
const PAUSE_WORDS = /usage limit reached|limit will reset at|quota|\b1308\b|\b1310\b|insufficient_quota|free-limit|limit exhausted/i;
const RATE_WORDS = /\b429\b|rate[-_ ]?limit|too many requests/i;
const AGY_LIMIT = /quota|\blimit|exhausted|\b429\b|rate[-_ ]?limit|\brate\b/i;
const OC_PAUSE_TYPES = new Set(['provider.quota', 'provider.go-limit', 'provider.free-limit']);

// Plain text (the lead's --event limit text, a LIMIT: report, an HTTP body).
export function classifyText(text, { now = Date.now(), transientMaxSec = 300 } = {}) {
  const s = str(text);
  if (!s.trim()) return null;
  if (OR_TRANSIENT.test(s)) {
    const r = parseResetTime(s, now);
    return hit('transient', 'text.rate-per-min', s, r);
  }
  if (PAUSE_WORDS.test(s)) return hit('pause', 'text.usage-limit', s, parseResetTime(s, now));
  if (RATE_WORDS.test(s)) {
    const r = parseResetTime(s, now);
    const short = r && Date.parse(r) - now <= transientMaxSec * 1000;
    return hit(short ? 'transient' : 'pause', 'text.rate-limit', s, r);
  }
  return null;
}

// An OpenCode error object {type: 'provider.*', message, response.body, retryAfterMs?}.
function classifyOpencodeError(err, o) {
  const type = String(err.type || err.name || '');
  const text = [err.message, err.response && err.response.body, err.data && err.data.message].filter(Boolean).map(str).join(' ') || str(err);
  const ra = Number.isFinite(err.retryAfterMs) ? err.retryAfterMs : null;
  const reset = ra != null ? iso(o.now + ra) : parseResetTime(text, o.now);
  if (OC_PAUSE_TYPES.has(type) || /insufficient_quota/.test(text)) return hit('pause', type || 'provider.quota', text, reset, ra ?? undefined);
  if (type === 'provider.rate-limit') {
    const long = ra != null && ra > o.transientMaxSec * 1000;
    return hit(long ? 'pause' : 'transient', type, text, reset, ra ?? undefined);
  }
  const c = classifyText(/^provider\./.test(type) ? text : str(err), o);
  return c ? { ...c, kind: type || c.kind } : null;
}

export function classifySignal(x, { harness = null, now = Date.now(), transientMaxSec = 300 } = {}) {
  const o = { now, transientMaxSec };
  if (x == null) return null;
  if (typeof x === 'string') {
    const s = x.trim();
    if (s.startsWith('{')) { try { return classifySignal(JSON.parse(s), { harness, now, transientMaxSec }); } catch { /* plain text */ } }
    return classifyText(s, o);
  }
  if (typeof x !== 'object') return null;
  const type = x.type;

  // Claude Code stream-json
  if (type === 'rate_limit_event') {
    const info = x.rate_limit_info || {};
    if (!info.status || /^allowed/.test(info.status)) return null;
    const r = Number.isFinite(info.resetsAt) ? iso(info.resetsAt * 1000) : null;
    return hit('pause', `claude.rate_limit_event.${info.rateLimitType || info.status}`, x, r);
  }
  if (type === 'system' && x.subtype === 'api_retry') {
    const ra = Number.isFinite(x.retry_delay_ms) ? x.retry_delay_ms : null;
    return hit('transient', 'claude.api_retry', x, ra != null ? iso(now + ra) : null, ra ?? undefined);
  }
  if ((type === 'assistant' || type === 'result') && (x.api_error_status === 429 || x.error === 'rate_limit')) {
    const text = type === 'result' ? str(x.result) : ((x.message && x.message.content) || []).map((c) => c.text || '').join(' ');
    return hit('pause', 'claude.api_error', text || x, parseResetTime(text, now));
  }

  // Antigravity -p json result
  if (x.status === 'ERROR' && typeof x.error === 'string' && (harness === 'antigravity' || 'conversation_id' in x || !type)) {
    return AGY_LIMIT.test(x.error) ? hit('pause', 'antigravity.error', x.error, parseResetTime(x.error, now)) : null;
  }

  // OpenCode: run --format json `retry` / server session.retry.scheduled -> transient (the watchdog decides on silence)
  if (type === 'retry' || type === 'session.retry.scheduled') {
    const err = (x.data && x.data.error) || x.error || null;
    const ra = err && Number.isFinite(err.retryAfterMs) ? err.retryAfterMs : null;
    const at = x.data && Number.isFinite(x.data.at) ? iso(x.data.at) : ra != null ? iso(now + ra) : null;
    return hit('transient', 'opencode.retry', err ? (err.message || err) : x, at, ra ?? undefined);
  }
  // OpenCode error events: {type:'error', error}, session.step.failed / session.execution.failed {data:{error}}, or the error itself
  const err = (x.data && typeof x.data.error === 'object' && x.data.error) || (typeof x.error === 'object' && x.error) || (/^provider\./.test(String(type || '')) ? x : null);
  if (err && (type === 'error' || /^session\.|^provider\./.test(String(type || '')) || !type)) return classifyOpencodeError(err, o);

  // untyped objects (an HTTP error body, e.g. OpenRouter): read as text. Typed events we do not know: no signal.
  if (!type) return classifyText(JSON.stringify(x), o);
  return null;
}
