// ledger - the per-bundle run ledger, build/scratch/<bundle>/orchestrate-ledger.ndjson. Same record format as
// orchestrate.mjs appendEvent: {t, unit, kind, harness?, attempt, text}. attempt = count of earlier events of that unit+kind, plus 1.
import { existsSync, readFileSync, appendFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

export const scratchOf = (repoDir, bundleId) => path.join(repoDir, 'build', 'scratch', bundleId);
export const ledgerPath = (repoDir, bundleId) => path.join(scratchOf(repoDir, bundleId), 'orchestrate-ledger.ndjson');

export function readLedger(repoDir, bundleId) {
  const f = ledgerPath(repoDir, bundleId);
  if (!existsSync(f)) return [];
  return readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
}

export function appendEvent(repoDir, bundleId, ev) {
  mkdirSync(scratchOf(repoDir, bundleId), { recursive: true });
  const prior = readLedger(repoDir, bundleId).filter((e) => e.unit === ev.unit && e.kind === ev.kind).length;
  const rec = { t: ev.t || new Date().toISOString(), unit: ev.unit, kind: ev.kind, ...(ev.harness ? { harness: ev.harness } : {}), attempt: prior + 1, text: String(ev.text || '').replace(/\s+/g, ' ').slice(0, 300) };
  appendFileSync(ledgerPath(repoDir, bundleId), `${JSON.stringify(rec)}\n`);
  return rec;
}
