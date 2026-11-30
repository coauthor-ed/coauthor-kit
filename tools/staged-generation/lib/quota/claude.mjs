// quota/claude - Claude Code adapter: `claude -p /usage` (zero model tokens) + status-line payload (A3 design sec 3.1).
import { mkReading, failed, isoOf, versionOf, isMissingTool, defaultExec, keyDiff, probeLines, redact, toMs } from './common.mjs';

export const SOURCE = 'claude';
export const HARNESS = 'claude-code';
export const PINNED = '2.1.330';
export const LIMIT_KEYS = ['kind', 'group', 'percent', 'resets_at', 'scope', 'severity', 'is_active'];
const ARGS = ['-p', '/usage', '--output-format', 'stream-json', '--verbose', '--no-session-persistence'];

function labelOf(w, model) {
  const k = String(w.kind || '');
  const span = w.group === 'weekly' || /week|seven/.test(k) ? 'week' : /five|session|hour/.test(k) ? '5 hours' : (w.group || k).replace(/_/g, ' ');
  return `${span}, ${model ? `${model} only` : 'all models'}`;
}

const lineEvents = (raw) => String(raw || '').split('\n').map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((e) => e && typeof e === 'object');

// parse(raw stdout, { now, version }) -> reading
export function parse(raw, { now, version } = {}) {
  let report = null, plan = null;
  for (const e of lineEvents(raw)) {
    if (e.usage_report) report = e.usage_report;
    if (e.type === 'system' && e.subtype === 'init') plan = e.subscription_type || (e.apiKeySource && e.apiKeySource !== 'none' ? e.apiKeySource : null) || plan;
  }
  const limits = (report && report.rate_limits && report.rate_limits.limits) || [];
  const v = versionOf(version);
  const notes = [];
  if (v && v !== PINNED) notes.push(`claude ${v} differs from the tested ${PINNED}; read anyway, check the numbers`);
  if (!report) return mkReading(SOURCE, HARNESS, { plan, now, probe: { version: v, pinned: PINNED, ok: false, notes: [...notes, 'claude printed no usage_report'], state: 'error' } });
  const missing = new Set(), extra = new Set();
  const windows = limits.map((w) => {
    const d = keyDiff(w, LIMIT_KEYS);
    d.missing.forEach((k) => missing.add(k)); d.extra.forEach((k) => extra.add(k));
    const model = w.scope && w.scope.model && w.scope.model.display_name;
    return { id: `${w.kind}${model ? `:${model}` : ''}`, label: labelOf(w, model), usedPct: Number(w.percent), resetsAt: isoOf(w.resets_at), confidence: 'exact' };
  }).filter((w) => Number.isFinite(w.usedPct));
  if (missing.size) notes.push(`usage limit keys missing: ${[...missing].join(', ')}`);
  if (extra.size) notes.push(`usage limit keys new: ${[...extra].join(', ')}`);
  if (!windows.length) notes.push('usage_report has no rate limit windows');
  return mkReading(SOURCE, HARNESS, { plan, windows, now, probe: { version: v, pinned: PINNED, ok: windows.length > 0, notes, state: windows.length ? 'ok' : 'error' } });
}

// parseStatusline(payload, { now }): status-line JSON rate_limits {seven_day|five_hour: {used_percentage, resets_at(epoch s)}}
export function parseStatusline(payload, { now } = {}) {
  const rl = (payload && payload.rate_limits) || {};
  const windows = [];
  for (const [k, v] of Object.entries(rl)) {
    if (!v || !Number.isFinite(Number(v.used_percentage))) continue;
    const span = /seven|week/.test(k) ? 'week' : /five|hour/.test(k) ? '5 hours' : k.replace(/_/g, ' ');
    const at = Number(v.resets_at);
    windows.push({ id: k, label: `${span}, all models`, usedPct: Number(v.used_percentage), resetsAt: Number.isFinite(at) ? new Date((at < 1e12 ? at * 1000 : at)).toISOString() : null, confidence: 'exact' });
  }
  return mkReading(SOURCE, HARNESS, { via: 'statusline', windows, now, probe: { version: versionOf(payload && payload.version), pinned: PINNED, ok: windows.length > 0, notes: [], state: windows.length ? 'ok' : 'error' } });
}

export async function read({ env = process.env, now, exec = defaultExec } = {}) {
  try {
    const vr = await exec('claude', ['--version'], { timeoutMs: 15000 });
    if (isMissingTool(vr)) return failed(SOURCE, HARNESS, 'claude is not installed here: Claude quota cannot be read', { now, state: 'missing-tool', pinned: PINNED });
    const version = versionOf(vr.stdout);
    const r = await exec('claude', ARGS, { timeoutMs: 30000 });
    if (r.code !== 0 && !String(r.stdout || '').includes('usage_report')) return failed(SOURCE, HARNESS, `claude /usage failed (exit ${r.code}): ${redact(String(r.stderr || '').slice(-200))}`, { now, version, pinned: PINNED });
    return parse(r.stdout, { now, version });
  } catch (e) { return failed(SOURCE, HARNESS, `claude read error: ${e.message}`, { now, pinned: PINNED }); }
}

export async function probe(opts = {}) {
  const reading = await read(opts);
  const raw = reading.windows.map((w) => `${w.id} ${w.usedPct}% resets ${w.resetsAt || 'unknown'}`);
  return { source: SOURCE, lines: probeLines(SOURCE, reading, raw), reading };
}
