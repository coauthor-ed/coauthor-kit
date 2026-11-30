// quota/antigravity - Antigravity (agy) adapter: `agy -p /usage --output-format json` + status-line payload (A3 design sec 3.2).
import { mkReading, failed, isoOf, versionOf, isMissingTool, defaultExec, keyDiff, parseJson, probeLines, redact } from './common.mjs';

export const SOURCE = 'antigravity';
export const HARNESS = 'antigravity';
export const PINNED = '1.5.15';
export const BUCKET_KEYS = ['id', 'name', 'window', 'remaining_fraction', 'reset_time'];
const ARGS = ['-p', '/usage', '--output-format', 'json'];

const span = (w) => (w === '5h' ? '5 hours' : w === 'weekly' ? 'week' : String(w || 'unknown window'));
const usedOf = (rf) => Math.round((1 - Number(rf)) * 10000) / 100;

// parse(raw stdout text or object, { now, version })
export function parse(raw, { now, version } = {}) {
  const j = parseJson(raw);
  const v = versionOf(version);
  const notes = [];
  if (v && v !== PINNED) notes.push(`agy ${v} differs from the tested ${PINNED}; read anyway, check the numbers`);
  const base = { version: v, pinned: PINNED };
  if (!j) return mkReading(SOURCE, HARNESS, { now, probe: { ...base, ok: false, notes: [...notes, 'agy printed no JSON'], state: 'error' } });
  if (j.status === 'ERROR' || j.error) return mkReading(SOURCE, HARNESS, { now, probe: { ...base, ok: false, notes: [...notes, `agy error: ${redact(String(j.error || 'unknown').split('\n')[0]).slice(0, 200)}`], state: 'error' } });
  const groups = (j.command && j.command.data && j.command.data.groups) || [];
  const missing = new Set(), extra = new Set();
  const windows = [];
  for (const g of groups) {
    for (const b of g.buckets || []) {
      const d = keyDiff(b, BUCKET_KEYS);
      d.missing.forEach((k) => missing.add(k)); d.extra.filter((k) => k !== 'description').forEach((k) => extra.add(k));
      if (!Number.isFinite(Number(b.remaining_fraction))) continue;
      windows.push({ id: b.id || `${g.name}/${b.window}`, label: `${span(b.window)}, ${g.name}`, usedPct: usedOf(b.remaining_fraction), resetsAt: isoOf(b.reset_time), confidence: 'exact' });
    }
  }
  if (missing.size) notes.push(`bucket keys missing: ${[...missing].join(', ')}`);
  if (extra.size) notes.push(`bucket keys new: ${[...extra].join(', ')}`);
  if (!windows.length) notes.push('no usage buckets found');
  return mkReading(SOURCE, HARNESS, { windows, now, probe: { ...base, ok: windows.length > 0, notes, state: windows.length ? 'ok' : 'error' } });
}

// parseStatusline(payload): quota { <bucket id>: {remaining_fraction, reset_time} }. Copies allow-listed fields only (never email).
export function parseStatusline(payload, { now } = {}) {
  const q = (payload && payload.quota) || {};
  const windows = [];
  for (const [id, b] of Object.entries(q)) {
    if (!b || !Number.isFinite(Number(b.remaining_fraction))) continue;
    const m = /(weekly|5h)$/.exec(id);
    const grp = /^gemini/.test(id) ? 'Gemini Models' : /^3p/.test(id) ? 'Claude and GPT models' : id;
    windows.push({ id, label: `${span(m && m[1])}, ${grp}`, usedPct: usedOf(b.remaining_fraction), resetsAt: isoOf(b.reset_time), confidence: 'exact' });
  }
  const plan = payload && typeof payload.plan_tier === 'string' ? payload.plan_tier : null;
  return mkReading(SOURCE, HARNESS, { plan, via: 'statusline', windows, now, probe: { version: versionOf(payload && payload.version), pinned: PINNED, ok: windows.length > 0, notes: [], state: windows.length ? 'ok' : 'error' } });
}

export async function read({ env = process.env, now, exec = defaultExec } = {}) {
  try {
    const vr = await exec('agy', ['--version'], { timeoutMs: 15000 });
    if (isMissingTool(vr)) return failed(SOURCE, HARNESS, 'agy (Antigravity) is not installed here: Antigravity quota cannot be read', { now, state: 'missing-tool', pinned: PINNED });
    const version = versionOf(vr.stdout);
    const r = await exec('agy', ARGS, { timeoutMs: 30000 });
    if (!String(r.stdout || '').trim()) return failed(SOURCE, HARNESS, `agy /usage failed (exit ${r.code}): ${redact(String(r.stderr || '').slice(-200))}`, { now, version, pinned: PINNED });
    return parse(r.stdout, { now, version });
  } catch (e) { return failed(SOURCE, HARNESS, `agy read error: ${e.message}`, { now, pinned: PINNED }); }
}

export async function probe(opts = {}) {
  const reading = await read(opts);
  const raw = reading.windows.map((w) => `${w.id} ${w.usedPct}% used, resets ${w.resetsAt || 'unknown'}`);
  return { source: SOURCE, lines: probeLines(SOURCE, reading, raw), reading };
}
