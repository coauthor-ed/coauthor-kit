#!/usr/bin/env node
// test-quota-conductor - A3 conductor side: lib/quota/{classify,watchdog,cost}.mjs, async pauseCheck, --event limit.
//   node tools/staged-generation/test-quota-conductor.mjs        PASS/FAIL per check; exit 1 on any FAIL
// No network, no harness calls: readers are injected; event shapes are copied (redacted) from the A3 experiments.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { classifySignal } from './lib/quota/classify.mjs';
import { createWatchdog } from './lib/quota/watchdog.mjs';
import { attribute, expectedCost, shouldPause, readHistory, unitKind } from './lib/quota/cost.mjs';
import { pauseCheck, readPause, parseResetTime } from './lib/pause.mjs';
import { readLedger } from './lib/ledger.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
let fails = 0, n = 0;
const t = (name, ok, extra = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `\n      ${extra}`}`); };
const MIN = 60000;
const NOW = Date.parse('2026-11-23T10:00:00Z');
const iso = (ms) => new Date(ms).toISOString();

// ---------------------------------------------------------------- classification (sec 5)
const C = (x, o = {}) => classifySignal(x, { now: NOW, transientMaxSec: 300, ...o });
const cls = (x, o) => { const r = C(x, o); return r ? r.class : null; };
const ocErr = (e) => ({ type: 'error', error: e });
{
  const rle = (status) => ({ type: 'rate_limit_event', rate_limit_info: { status, resetsAt: 1795950000, rateLimitType: 'seven_day', overageStatus: 'rejected', isUsingOverage: false } });
  t('C4: rate_limit_event allowed -> null', cls(rle('allowed')) === null && cls(rle('allowed_warning')) === null);
  const rej = C(rle('rejected'));
  t('claude rate_limit_event rejected -> pause, resetsAt from epoch s', rej && rej.class === 'pause' && rej.resetsAt === iso(1795950000 * 1000), JSON.stringify(rej));
  const retry = C({ type: 'system', subtype: 'api_retry', attempt: 1, max_retries: 10, retry_delay_ms: 2409, error_status: 429, error: 'rate_limit' });
  t('C7a: system api_retry -> transient, delay noted', retry && retry.class === 'transient' && retry.retryAfterMs === 2409, JSON.stringify(retry));
  const c7bA = { type: 'assistant', message: { model: '<synthetic>', role: 'assistant', content: [{ type: 'text', text: 'API Error: Request rejected (429) \u00b7 Usage limit reached' }] }, error: 'rate_limit', is_api_error_message: true, api_error_status: 429, api_error_type: 'rate_limit_error' };
  const c7bR = { type: 'result', subtype: 'success', is_error: true, api_error_status: 429, api_error_type: 'rate_limit_error', result: 'API Error: Request rejected (429) \u00b7 Usage limit reached', terminal_reason: 'api_error' };
  t('C7b: assistant and result with api_error_status 429 -> pause', cls(c7bA) === 'pause' && cls(c7bR) === 'pause');
  t('claude: a normal assistant event that mentions quota -> null', cls({ type: 'assistant', message: { content: [{ type: 'text', text: 'the quota of rice' }] } }) === null);
  const a8 = { conversation_id: '', status: 'ERROR', response: '', error: 'invalid model selection (--model "x"): model x is not recognized as a known model or custom model in settings\nAvailable models:\n  Gemini 4 Neon (High)\n  Orchestrator (Neon)\n  Claude Opus 5.5 (Low)', finished_reason: 'error' };
  t('A8: antigravity ERROR (bad model) -> null', cls(a8, { harness: 'antigravity' }) === null);
  t('antigravity ERROR with quota words -> pause', cls({ ...a8, error: 'RESOURCE_EXHAUSTED: quota exceeded for Gemini Models' }, { harness: 'antigravity' }) === 'pause');
  const o1e = C(ocErr({ type: 'provider.quota', message: 'The usage limit has been reached', status: 429, response: { body: '{"error": {"message": "The usage limit has been reached", "type": "rate_limit_error"}}' }, retryAfterMs: 18000000 }));
  t('O1e: provider.quota -> pause, resetsAt from retryAfterMs', o1e && o1e.class === 'pause' && o1e.resetsAt === iso(NOW + 18000000), JSON.stringify(o1e));
  t('O1f: provider.go-limit -> pause', cls(ocErr({ type: 'provider.go-limit', message: 'OpenCode Go 5 hour usage limit reached.', status: 429, retryAfterMs: 18000000 })) === 'pause');
  t('O1g: provider.free-limit -> pause', cls(ocErr({ type: 'provider.free-limit', message: 'Free usage limit reached.', status: 429, retryAfterMs: 18000000 })) === 'pause');
  t('O1h: insufficient_quota in the body -> pause', cls(ocErr({ type: 'provider.quota', message: 'No quota', status: 429, response: { body: '{"error": {"message": "No quota", "code": "insufficient_quota"}}' } })) === 'pause');
  t('O1b: provider.rate-limit retryAfterMs 2000 -> transient', cls(ocErr({ type: 'provider.rate-limit', message: 'Rate limit reached', status: 429, retryAfterMs: 2000 })) === 'transient');
  t('O1d: provider.rate-limit, no retryAfterMs -> transient', cls(ocErr({ type: 'provider.rate-limit', message: 'Too many requests', status: 429 })) === 'transient');
  t('provider.rate-limit retryAfterMs over transientMaxSec -> pause', cls(ocErr({ type: 'provider.rate-limit', message: 'Too many requests', status: 429, retryAfterMs: 18000000 })) === 'pause');
  t('O1c: run json retry event -> transient', cls({ type: 'retry' }) === 'transient');
  const o2a = { type: 'session.retry.scheduled', data: { attempt: 2, at: 1795418107466, error: { type: 'provider.rate-limit', message: 'Too many requests', status: 429, retryAfterMs: 18000000 } } };
  const r2a = C(o2a);
  t('O2a: session.retry.scheduled -> transient, at noted', r2a && r2a.class === 'transient' && r2a.resetsAt === iso(1795418107466), JSON.stringify(r2a));
  const o2b = { type: 'session.step.failed', data: { error: { type: 'provider.go-limit', message: 'OpenCode Go 5 hour usage limit reached.', status: 429, retryAfterMs: 18000000 } } };
  t('O2b: session.step.failed go-limit -> pause', cls(o2b) === 'pause' && cls({ ...o2b, type: 'session.execution.failed' }) === 'pause');
  const z3a = C(ocErr({ type: 'provider.quota', message: 'Usage limit reached for 5 hour. Your limit will reset at 2026-11-23 17:00:00', status: 429, response: { body: '{"error": {"code": "1308", "message": "Usage limit reached for 5 hour. Your limit will reset at 2026-11-23 17:00:00"}}' } }));
  t('Z3a: Z.ai 1308 -> pause, reset read as local time', z3a && z3a.class === 'pause' && z3a.resetsAt === new Date(2026, 10, 23, 17, 0, 0).toISOString(), JSON.stringify(z3a));
  const z3bText = C('LIMIT: 429 {"error": {"code": "1310", "message": "Weekly/Monthly Limit Exhausted. Your limit will reset at 2026-11-29 09:00:00"}}');
  t('Z3b as text: 1310 -> pause with reset', z3bText && z3bText.class === 'pause' && z3bText.resetsAt === new Date(2026, 10, 29, 9, 0, 0).toISOString(), JSON.stringify(z3bText));
  t('parseResetTime: Z.ai stamp without a zone is local', parseResetTime('Your limit will reset at 2026-11-23 17:00:00', NOW) === new Date(2026, 10, 23, 17, 0, 0).toISOString());
  const p2 = { error: { message: 'Provider returned error', code: 429, metadata: { raw: 'x:free is temporarily rate-limited upstream. Please retry shortly', provider_error_code: 'rpm_limit_exceeded', previous_errors: [{ code: 429, message: 'Rate limit exceeded: free-models-per-min. ' }] } }, user_id: '<redacted>' };
  t('P2-limit: OpenRouter body (object) -> transient', cls(p2) === 'transient');
  t('P2-limit: OpenRouter body (text) -> transient', cls(JSON.stringify(p2)) === 'transient');
  t('text: free-models-per-min -> transient', cls('429 Rate limit exceeded: free-models-per-min.') === 'transient');
  t('text: Usage limit reached -> pause', cls('API Error: Request rejected (429) - Usage limit reached') === 'pause');
  t('text: quota / free-limit words -> pause', cls('provider.free-limit: you are out of quota') === 'pause');
  t('text: 429 with retry-after 30 -> transient', cls('429 Too Many Requests, retry-after: 30') === 'transient');
  t('text: 429 with no time -> pause (kill-test text)', cls('429 Too Many Requests: rate limit reached') === 'pause');
  t('text: rate limit with a long wait -> pause', cls('rate limit hit, try again in 2 hours') === 'pause');
  t('text: unrelated -> null', cls('content filter 1301') === null && cls('') === null);
}

// ---------------------------------------------------------------- watchdog (sec 8)
{
  const w = createWatchdog({ silenceMs: 3 * MIN });
  w.feed({ type: 'step_start' }, 0);
  w.feed({ type: 'retry' }, 10000);
  t('watchdog: silent before 3 min after the retry', w.tick(10000 + 3 * MIN - 1) === null);
  const f = w.tick(10000 + 3 * MIN);
  t('watchdog: fires at 3 min after a trailing retry', f && f.fire === true && f.lastRetry.type === 'retry', JSON.stringify(f));
  t('watchdog: does not fire twice', w.tick(10000 + 10 * MIN) === null);
  const w2 = createWatchdog({ silenceMs: 3 * MIN });
  w2.feed({ type: 'retry' }, 0);
  w2.feed({ type: 'text' }, 5000);
  t('watchdog: no fire when the last event is not a retry', w2.tick(30 * MIN) === null);
  const w3 = createWatchdog({ silenceMs: 3 * MIN });
  w3.feed({ type: 'session.retry.scheduled', data: {} }, 0);
  t('watchdog: server retry.scheduled counts as a retry', !!w3.tick(3 * MIN));
}

// ---------------------------------------------------------------- delta attribution + expected cost + threshold (sec 6)
{
  const R1 = '2026-11-25T00:00:00Z', R2 = '2026-12-02T00:00:00Z';
  const h = (min, used, resetsAt, source = 'claude') => ({ t: iso(NOW + min * MIN), source, why: 'commit', windows: { week: { usedPct: used, resetsAt } } });
  const ok = (min, unit) => ({ t: iso(NOW + min * MIN), unit, kind: 'ok' });
  const history = [h(0, 10, R1), h(20, 14, R1), h(40, 3, R2), h(60, 5, R2), h(70, 6, R2, 'zai')];
  const ledger = [ok(5, 'stage2:L01'), ok(15, 'stage3-build:L01:A'), { t: iso(NOW + 16 * MIN), unit: 'stage2:L02', kind: 'begin' }, ok(30, 'stage2:L02'), ok(50, 'stage2:L03'), ok(55, 'stage2:L03')];
  const d = attribute(history, ledger);
  const w0 = d.filter((x) => x.t === iso(NOW + 20 * MIN));
  t('attribution: rise of 4 split evenly over 2 parallel units', w0.length === 2 && w0.every((x) => x.delta === 2) && w0.map((x) => x.kind).sort().join() === 'stage2,stage3-build', JSON.stringify(w0));
  t('attribution: a reset between readings breaks the pair', !d.some((x) => x.t === iso(NOW + 40 * MIN)));
  const w2 = d.filter((x) => x.t === iso(NOW + 60 * MIN));
  t('attribution: after the reset, the next pair counts (one unit, deduped)', w2.length === 1 && w2[0].delta === 2 && w2[0].unit === 'stage2:L03', JSON.stringify(w2));
  t('attribution: one reading of another source makes no pair', !d.some((x) => x.source === 'zai'));
  t('unitKind: id before the first colon', unitKind('stage3-verify:L01:Ramp') === 'stage3-verify' && unitKind('b2') === 'b2');
  const deltas = [{ source: 'claude', kind: 'stage2', window: 'week', delta: 1 }, { source: 'claude', kind: 'stage2', window: 'week', delta: 3 }, { source: 'claude', kind: 'stage2', window: 'week', delta: 2 }, { source: 'claude', kind: 'b2', window: 'week', delta: 10 }];
  const ek = expectedCost(deltas, { source: 'claude', kind: 'stage2', window: 'week' });
  const es = expectedCost(deltas, { source: 'claude', kind: 'stage4', window: 'week' });
  const en = expectedCost(deltas, { source: 'zai', kind: 'stage2', window: 'week' });
  t('expectedCost: median of that kind', ek.basis === 'kind' && ek.pct === 2 && ek.n === 3, JSON.stringify(ek));
  t('expectedCost: unknown kind -> median of the source', es.basis === 'source' && es.pct === 2.5 && es.n === 4, JSON.stringify(es));
  t('expectedCost: unknown source -> 0, basis none', en.basis === 'none' && en.pct === 0 && en.n === 0);
  t('expectedCost: last historyN only', expectedCost(deltas, { source: 'claude', kind: 'stage2', window: 'week', historyN: 1 }).pct === 2);
  const st = { thresholdPct: 90, sources: {}, claudeMarginPct: 1, historyN: 5 };
  const ds = [{ source: 'claude', kind: 'stage2', window: 'week', delta: 1.5 }, { source: 'zai', kind: 'stage2', window: 'week', delta: 1.5 }];
  const rd = (source, used) => ({ source, windows: [{ id: 'week', label: 'week, all models', usedPct: used, resetsAt: R1, confidence: 'exact' }] });
  const a = shouldPause(rd('claude', 88), { unitKind: 'stage2', settings: st, deltas: ds });
  const b = shouldPause(rd('claude', 87), { unitKind: 'stage2', settings: st, deltas: ds });
  t('threshold: claude 88% + 1.5 + margin 1 -> pause at 90', a.pause === true && a.total === 90.5 && a.margin === 1, JSON.stringify(a));
  t('threshold: claude 87% + 1.5 + margin 1 -> go', b.pause === false, JSON.stringify(b.checks));
  t('threshold: no margin on other sources (88 + 1.5 on zai -> go)', shouldPause(rd('zai', 88), { unitKind: 'stage2', settings: st, deltas: ds }).pause === false);
  t('threshold: open units add their expected cost', shouldPause(rd('zai', 87), { unitKind: 'stage2', openUnitKinds: ['stage2'], settings: st, deltas: ds }).pause === true);
  t('threshold: a window at the threshold pauses with no maths', shouldPause(rd('zai', 90), { unitKind: 'x', settings: st, deltas: [] }).atLimit === true);
  t('threshold: per-source thresholdPct wins', shouldPause(rd('zai', 85), { unitKind: 'x', settings: { ...st, sources: { zai: { thresholdPct: 80 } } }, deltas: [] }).pause === true);
}

// ---------------------------------------------------------------- pauseCheck with an injected reader (sec 7) + --event limit
const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'test-quota-conductor-'));
try {
  const B = 'demo';
  fs.writeFileSync(path.join(repo, 'AGENTS.md'), 'x\n');
  fs.mkdirSync(path.join(repo, 'courses', B), { recursive: true });
  fs.writeFileSync(path.join(repo, 'courses', B, 'bundle.json'), '{"id":"demo"}\n');
  const settings = { enabled: true, thresholdPct: 90, sources: {}, claudeMarginPct: 1, maxAgeSec: 0, transientMaxSec: 300, historyN: 5 };
  let calls = 0;
  const reader = (used, resetsAt = iso(NOW + 5 * 60 * MIN)) => async (source) => { calls++; return { source, harness: 'claude-code', at: iso(NOW), windows: [{ id: 'five_hour', label: '5 hours, all models', usedPct: used, resetsAt, confidence: 'exact' }] }; };
  const base = { repoDir: repo, bundleId: B, harness: 'claude-code', unit: 'stage2:L01', now: NOW, env: {}, settings, sourceFn: () => 'claude' };

  const g = await pauseCheck({ ...base, readFn: reader(20) });
  t('pauseCheck: go under the threshold, reading returned', g.go === true && g.reading && g.reading.source === 'claude' && calls === 1, JSON.stringify(g));
  t('pauseCheck: the reading is appended to the history', readHistory(repo, B).length === 1 && readHistory(repo, B)[0].why === 'begin' && readHistory(repo, B)[0].kind === 'stage2');
  const r0 = calls;
  await pauseCheck({ ...base, readFn: reader(20), env: { KIT_QUOTA: 'off' } });
  await pauseCheck({ ...base, readFn: reader(20), settings: { ...settings, enabled: false } });
  await pauseCheck({ ...base, readFn: reader(20), read: false });
  t('pauseCheck: KIT_QUOTA=off, enabled false and read:false take no reading', calls === r0);
  const reset = iso(NOW + 3 * 60 * MIN);
  const p = await pauseCheck({ ...base, readFn: reader(95, reset) });
  const pj = readPause(repo, B);
  t('pauseCheck: quota pause returns source quota, window and resetAt', p.go === false && p.source === 'quota' && p.resetAt === reset && p.window && p.window.id === 'five_hour', JSON.stringify(p));
  t('pauseCheck: quota pause writes paused.json with the window reset', pj && pj.resetAt === reset && pj.source === 'quota' && pj.unit === 'stage2:L01', JSON.stringify(pj));
  t('pauseCheck: teacher message (sec 7)', /^Paused before your plan's limit: 5 hours, all models is at 95% \(claude reading, exact\)\. It resets around .+\. Type continue then\. Nothing is lost\.$/.test(p.message), p.message);
  t('pauseCheck: ledger limit event with quota: prefix and the reset', readLedger(repo, B).some((e) => e.kind === 'limit' && /^quota: .*resets 20/.test(e.text)));
  const again = await pauseCheck({ ...base, readFn: reader(10), env: { KIT_QUOTA: 'off' } });
  t('pauseCheck: while paused, the A2 part repeats the quota pause (no reading)', again.go === false && again.source === 'quota' && again.message === p.message);
  const after = await pauseCheck({ ...base, now: Date.parse(reset) + 1, readFn: reader(10) });
  t('pauseCheck: go once the window reset has passed', after.go === true);
  fs.rmSync(path.join(repo, 'build', 'scratch', B, 'txn', 'paused.json'));

  // --event limit through orchestrate in the temp repo
  const O = (...a) => spawnSync(process.execPath, [path.join(HERE, 'orchestrate.mjs'), '--bundle', B, '--repo', repo, ...a], { encoding: 'utf8', env: { ...process.env, KIT_QUOTA: 'off' } });
  let o = O('--event', 'limit', 'stage2:L01', '429 Rate limit exceeded: free-models-per-min.', '--harness', 'opencode');
  t('--event limit transient: prints TRANSIENT, no pause, ledger retry', /^TRANSIENT: retry stage2:L01 later in this run/m.test(o.stdout) && !readPause(repo, B) && readLedger(repo, B).some((e) => e.kind === 'retry' && e.unit === 'stage2:L01'), o.stdout + o.stderr);
  o = O('--event', 'limit', 'stage2:L02', 'Usage limit reached for 5 hour. Your limit will reset at 2026-11-23 17:00:00', '--harness', 'opencode');
  const pz = readPause(repo, B);
  t('--event limit pause: PAUSED, paused.json with the classifier reset', /^PAUSED /m.test(o.stdout) && pz && pz.resetAt === new Date(2026, 10, 23, 17, 0, 0).toISOString() && readLedger(repo, B).some((e) => e.kind === 'limit' && e.unit === 'stage2:L02'), o.stdout + o.stderr + JSON.stringify(pz));
} finally {
  fs.rmSync(repo, { recursive: true, force: true });
}

console.log(fails ? `FAIL - ${fails} of ${n} check(s)` : `PASS - ${n} check(s)`);
process.exit(fails ? 1 : 0);
