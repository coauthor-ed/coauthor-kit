// bankRun - the bank track's own run metrics, courses/<bundle>/build/bank-run.json (P-080: nobody hand-writes PROGRESS/COST).
// Built from the orchestrate ledger (build/scratch/<bundle>/orchestrate-ledger.ndjson: begin/ok/rollback/retry/check/limit
// events per unit) plus Stage B5's gate results (bank-close.mjs passes them in). Rewritten whole on every call. USD is not
// here: it is the operator's /cost.
import fs from 'node:fs';
import path from 'node:path';
import { readLedger } from './ledger.mjs';

const STAGE_RE = /^(b1|b2|b2-verify|b3|b4):/;
const GATE_OF = { b1: 'b1 plan check', b2: 'b2 write check (validate + bank-lint FAIL rules)', 'b2-verify': 'b2-verify (marked at current hash)', b3: 'b3 assemble check (validate + bank-lint)', b4: 'b4 spot check' };

export const bankRunFile = (bundleDir) => path.join(bundleDir, 'build', 'bank-run.json');

export function bankRunMetrics(repoDir, bundleId) {
  const ev = readLedger(repoDir, bundleId);
  const units = {};
  // P-087: a unit the agent parked with an "operator:" reason (a defect outside its write-scope, e.g. the plan) is not a
  // retry candidate: its check failures and retries do not count, and it is listed under operator
  const OP = /^\s*operator:/i;
  const opUnits = new Set(ev.filter((e) => e.kind === 'park' && OP.test(e.text || '')).map((e) => e.unit));
  for (const e of ev) {
    const m = STAGE_RE.exec(String(e.unit || ''));
    if (!m) continue;
    const u = units[e.unit] || (units[e.unit] = { unit: e.unit, stage: m[1], begins: 0, retries: 0, rollbacks: 0, failsBeforeOk: 0, first: null, ok: null });
    const t = Date.parse(e.t);
    const op = opUnits.has(e.unit) || OP.test(e.text || '');
    if (op && ['check', 'retry'].includes(e.kind)) { u.operator = true; continue; }
    if (opUnits.has(e.unit)) u.operator = true;
    if (e.kind === 'begin') { u.begins++; if (u.first === null && !/snapshot kept/.test(e.text || '')) u.first = t; }
    if (e.kind === 'retry' || e.kind === 'limit' || e.kind === 'stall' || e.kind === 'filter') u.retries++;
    if (e.kind === 'rollback' || e.kind === 'abandon') u.rollbacks++;
    if (['rollback', 'abandon', 'check', 'retry'].includes(e.kind) && u.ok === null) u.failsBeforeOk++;
    if ((e.kind === 'ok' || e.kind === 'done') && u.ok === null) u.ok = t;
  }
  const list = Object.values(units).map((u) => ({
    unit: u.unit, stage: u.stage, agents: u.begins, retries: u.retries, rollbacks: u.rollbacks,
    wallMin: u.first !== null && u.ok !== null ? Math.round((u.ok - u.first) / 600) / 100 : null,
    ...(u.operator ? { operator: true } : {}),
    firstPass: u.operator && u.ok === null ? 'operator' : u.ok !== null && u.failsBeforeOk === 0 && u.begins <= 1 ? 'pass' : u.ok === null ? 'open' : 'fail',
  }));
  const firstPassFailures = {};
  for (const u of list) if (u.firstPass === 'fail') firstPassFailures[GATE_OF[u.stage]] = (firstPassFailures[GATE_OF[u.stage]] || 0) + 1;
  const times = ev.map((e) => Date.parse(e.t)).filter(Number.isFinite);
  const byStage = {};
  for (const u of list) {
    const s = byStage[u.stage] || (byStage[u.stage] = { units: 0, agents: 0, wallMin: 0 });
    s.units++; s.agents += u.agents; s.wallMin = Math.round((s.wallMin + (u.wallMin || 0)) * 100) / 100;
  }
  return {
    units: list.length,
    agents: list.reduce((n, u) => n + u.agents, 0),
    retries: list.reduce((n, u) => n + u.retries, 0),
    rollbacks: list.reduce((n, u) => n + u.rollbacks, 0),
    span: times.length ? { from: new Date(Math.min(...times)).toISOString(), to: new Date(Math.max(...times)).toISOString(), wallMin: Math.round((Math.max(...times) - Math.min(...times)) / 600) / 100 } : null,
    byStage,
    firstPassFailures,
    operator: list.filter((u) => u.operator).map((u) => u.unit),
    perUnit: list,
  };
}

// close = { gates: [{ gate, pass, line }], firstRun: {...}, approved, registered, appCheck } from bank-close.mjs (kept across runs)
export function writeBankRun(repoDir, bundleId, close = null) {
  const bundleDir = path.join(repoDir, 'courses', bundleId);
  if (!fs.existsSync(bundleDir)) return null;
  const f = bankRunFile(bundleDir);
  let prev = {};
  try { prev = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { prev = {}; }
  const m = bankRunMetrics(repoDir, bundleId);
  if (!m.units && !close && !prev.close && !fs.existsSync(f)) return { bundle: bundleId, ...m, close: null }; // nothing run yet: no file
  const out = { bundle: bundleId, updated: new Date().toISOString(), ...m, close: close || prev.close || null, usd: 'operator: /cost' };
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, `${JSON.stringify(out, null, 1)}\n`);
  return out;
}
