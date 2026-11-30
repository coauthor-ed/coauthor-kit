// cost - learned unit cost and the pause threshold (docs/sprints/wip/a3-quota-design-2026-11-23.md sec 6).
// History build/scratch/<bundle>/quota-history.ndjson: {t, source, at, why, unit, kind, windows: {id: {usedPct, resetsAt}}}.
// Pure functions take history / ledger arrays; the file wrappers are thin.
import fs from 'node:fs';
import path from 'node:path';
import { scratchOf } from '../ledger.mjs';

export const historyPath = (repoDir, bundleId) => path.join(scratchOf(repoDir, bundleId), 'quota-history.ndjson');
export const unitKind = (id) => String(id || '').split(':')[0];

export function readHistory(repoDir, bundleId) {
  try {
    return fs.readFileSync(historyPath(repoDir, bundleId), 'utf8').split('\n').filter(Boolean)
      .map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  } catch { return []; }
}

export function historyEntry(reading, { why = 'begin', unit = null, now = Date.now() } = {}) {
  const windows = {};
  for (const w of (reading && reading.windows) || []) {
    if (Number.isFinite(w.usedPct)) windows[w.id] = { usedPct: w.usedPct, resetsAt: w.resetsAt || null };
  }
  return { t: new Date(now).toISOString(), source: reading.source, at: reading.at || null, why, unit, kind: unit ? unitKind(unit) : null, windows };
}

export function appendHistory(repoDir, bundleId, entry) {
  fs.mkdirSync(scratchOf(repoDir, bundleId), { recursive: true });
  fs.appendFileSync(historyPath(repoDir, bundleId), `${JSON.stringify(entry)}\n`);
  return entry;
}

const RESET_TOL_MS = 60000;
const sameReset = (a, b) => (a == null && b == null) || (a != null && b != null && Math.abs(Date.parse(a) - Date.parse(b)) <= RESET_TOL_MS);

// Delta attribution: per source and window, consecutive readings with the same resetsAt and no drop; the rise is
// split evenly over the units with a ledger `ok` in (prev.t, cur.t]. -> [{source, kind, window, delta, unit, t}]
export function attribute(history, ledger) {
  const oks = (ledger || []).filter((e) => e.kind === 'ok').map((e) => ({ unit: e.unit, t: Date.parse(e.t) }));
  const bySource = new Map();
  for (const h of history || []) {
    if (!h || !h.source || !h.windows) continue;
    if (!bySource.has(h.source)) bySource.set(h.source, []);
    bySource.get(h.source).push(h);
  }
  const out = [];
  for (const [source, hs] of bySource) {
    hs.sort((a, b) => Date.parse(a.t) - Date.parse(b.t));
    const ids = new Set(hs.flatMap((h) => Object.keys(h.windows)));
    for (const id of ids) {
      const seq = hs.filter((h) => h.windows[id]);
      for (let i = 1; i < seq.length; i++) {
        const p = seq[i - 1], c = seq[i];
        const pw = p.windows[id], cw = c.windows[id];
        if (!sameReset(pw.resetsAt, cw.resetsAt) || cw.usedPct < pw.usedPct) continue;   // reset between: pair broken
        const t0 = Date.parse(p.t), t1 = Date.parse(c.t);
        const units = [...new Set(oks.filter((e) => e.t > t0 && e.t <= t1).map((e) => e.unit))];
        if (!units.length) continue;
        const d = (cw.usedPct - pw.usedPct) / units.length;
        for (const u of units) out.push({ source, kind: unitKind(u), window: id, delta: d, unit: u, t: c.t });
      }
    }
  }
  return out;
}

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};

// Median of the last historyN deltas of that kind (source + window), else of all kinds of the source, else 0.
export function expectedCost(deltas, { source, kind, window, historyN = 5 }) {
  const mine = (deltas || []).filter((d) => d.source === source && d.window === window);
  const ofKind = mine.filter((d) => d.kind === kind).slice(-historyN);
  if (ofKind.length) return { pct: median(ofKind.map((d) => d.delta)), basis: 'kind', n: ofKind.length };
  const all = mine.slice(-historyN);
  if (all.length) return { pct: median(all.map((d) => d.delta)), basis: 'source', n: all.length };
  return { pct: 0, basis: 'none', n: 0 };
}

export const thresholdOf = (settings, source) => {
  const s = (settings && settings.sources && settings.sources[source]) || {};
  return Number(s.thresholdPct ?? (settings && settings.thresholdPct) ?? 90);
};

// Pause rule at --begin of a unit of kind unitKind, with openUnitKinds begun and not committed.
// -> { pause: false, checks } | { pause: true, window, usedPct, expected, total, threshold, margin, atLimit, checks }
export function shouldPause(reading, { unitKind: kind, openUnitKinds = [], settings = {}, history = [], ledger = [], deltas = null } = {}) {
  const source = reading && reading.source;
  const ds = deltas || attribute(history, ledger);
  const threshold = thresholdOf(settings, source);
  const margin = source === 'claude' ? Number(settings.claudeMarginPct ?? 1) : 0;
  const historyN = settings.historyN ?? 5;
  const checks = [];
  for (const w of (reading && reading.windows) || []) {
    if (!Number.isFinite(w.usedPct)) continue;
    const exp = (k) => expectedCost(ds, { source, kind: k, window: w.id, historyN });
    const mine = exp(kind);
    const others = openUnitKinds.reduce((a, k) => a + exp(k).pct, 0);
    const atLimit = w.usedPct >= threshold;
    const total = w.usedPct + mine.pct + others + margin;
    checks.push({ window: w, usedPct: w.usedPct, expected: mine, others, total, threshold, margin, atLimit, pause: atLimit || total >= threshold });
  }
  const hits = checks.filter((c) => c.pause).sort((a, b) => b.total - a.total);
  if (!hits.length) return { pause: false, checks };
  return { ...hits[0], pause: true, checks };
}
