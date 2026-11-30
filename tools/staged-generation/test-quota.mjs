#!/usr/bin/env node
// test-quota - A3 quota source adapters on redacted recorded payloads (test-fixtures/quota). No network, no harness calls.
//   node tools/staged-generation/test-quota.mjs        PASS/FAIL per check; exit 1 on any FAIL
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { settings, redact, mergeReading, readQuota, saveLastLimit, quotaPath, windowWords, staleify } from './lib/quota/common.mjs';
import * as claude from './lib/quota/claude.mjs';
import * as agy from './lib/quota/antigravity.mjs';
import * as zai from './lib/quota/zai.mjs';
import * as orr from './lib/quota/openrouter.mjs';
import * as free from './lib/quota/opencodeFree.mjs';
import { SOURCES, sourceFor, adapterFor, readSource, probeAll } from './lib/quota/index.mjs';

let fails = 0, n = 0;
const t = (name, ok, extra = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `\n      ${extra}`}`); };
const here = path.dirname(fileURLToPath(import.meta.url));
const fx = (f) => JSON.parse(fs.readFileSync(path.join(here, 'test-fixtures', 'quota', f), 'utf8'));
const NOW = Date.parse('2026-11-23T08:00:00Z');
const near = (a, b, e = 0.01) => Math.abs(a - b) <= e;
const byId = (r, id) => r.windows.find((w) => w.id === id);
const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'test-quota-'));

try {
  // ---------------------------------------------------------- settings
  fs.writeFileSync(path.join(repo, 'profile.json'), JSON.stringify({ look: 'quill', quota: { thresholdPct: 80, staleMin: 10 } }));
  const s0 = settings(repo, {});
  t('settings: defaults < profile.json quota', s0.thresholdPct === 80 && s0.staleMin === 10 && s0.freeTierDailyTokens === 15000000 && s0.zaiHost === 'https://api.z.ai' && s0.enabled);
  const s1 = settings(repo, { KIT_QUOTA: 'off', KIT_QUOTA_THRESHOLD: '70', KIT_QUOTA_SOURCE: 'zai', ZAI_HOST: 'https://open.bigmodel.cn', KIT_QUOTA_WATCHDOG_MIN: '5' });
  t('settings: env overrides', !s1.enabled && s1.thresholdPct === 70 && s1.opencodeSource === 'zai' && s1.zaiHost === 'https://open.bigmodel.cn' && s1.watchdogMin === 5);
  t('settings: no profile.json gives defaults', settings(path.join(repo, 'nope'), {}).thresholdPct === 90);

  // ---------------------------------------------------------- claude
  const cr = claude.parse(fx('claude-c1-stream-json.json').stdout, { now: NOW, version: '2.1.330 (Claude Code)' });
  t('claude parse: weekly_all + scoped model id, exact', cr.windows.length === 2 && byId(cr, 'weekly_all').usedPct === 9 && !!byId(cr, 'weekly_scoped:Fable') && cr.windows.every((w) => w.confidence === 'exact') && cr.probe.ok && cr.probe.notes.length === 0, JSON.stringify(cr));
  t('claude parse: no five_hour assumed, labels plain', !cr.windows.some((w) => /five/.test(w.id)) && byId(cr, 'weekly_all').label === 'week, all models' && byId(cr, 'weekly_scoped:Fable').label === 'week, Fable only');
  t('claude parse: plan from init, reset ISO', cr.plan === 'max' && byId(cr, 'weekly_all').resetsAt === '2026-11-29T11:00:00.380Z' && cr.harness === 'claude-code' && cr.via === 'usage');
  const cv = claude.parse(fx('claude-c1-stream-json.json').stdout, { now: NOW, version: '2.1.400' });
  t('claude version mismatch: noted, still read', cv.windows.length === 2 && cv.probe.ok && cv.probe.notes.some((x) => x.includes('2.1.400') && x.includes('2.1.330')));
  const cs = claude.parseStatusline(fx('claude-i1-statusline.json'), { now: NOW });
  t('claude statusline: seven_day 8%, epoch seconds', cs.via === 'statusline' && cs.windows.length === 1 && cs.windows[0].usedPct === 8 && cs.windows[0].resetsAt === new Date(1795950000 * 1000).toISOString());
  // changed schema: one key dropped, one added
  const rep = fx('claude-c1-usage-report.json');
  delete rep.rate_limits.limits[0].severity; rep.rate_limits.limits[1].burst = 1;
  const changed = JSON.stringify({ type: 'x', usage_report: rep }) + '\n';
  const execFor = (stdout, ver = '2.1.330 (Claude Code)') => async (cmd, args) => (args[0] === '--version' ? { code: 0, stdout: ver, stderr: '' } : { code: 0, stdout, stderr: '' });
  const cp = await claude.probe({ now: NOW, exec: execFor(changed) });
  t('claude probe: changed schema gives WARN lines', cp.lines.some((l) => l.level === 'WARN' && /missing: severity/.test(l.text)) && cp.lines.some((l) => l.level === 'WARN' && /new: burst/.test(l.text)), JSON.stringify(cp.lines));
  const cp2 = await claude.probe({ now: NOW, exec: execFor(fx('claude-c1-stream-json.json').stdout, '2.1.400 (Claude Code)') });
  t('claude probe: version mismatch WARN, raw kinds listed', cp2.lines.some((l) => l.level === 'WARN' && /2\.1\.400/.test(l.text)) && cp2.lines.some((l) => l.level === 'info' && /weekly_all 9%/.test(l.text)));
  const cm = await claude.probe({ now: NOW, exec: async () => ({ code: 127, stdout: '', stderr: 'ENOENT: spawn claude ENOENT' }) });
  t('claude probe: tool missing in plain words, no throw', cm.lines.length === 1 && cm.lines[0].level === 'info' && /not installed/.test(cm.lines[0].text) && cm.reading.windows.length === 0);

  // ---------------------------------------------------------- antigravity
  const ar = agy.parse(JSON.stringify(fx('agy-a1-usage.json')), { now: NOW, version: 'agy 1.5.15' });
  const gw = byId(ar, 'gemini-weekly');
  t('agy parse: usedPct from remaining_fraction', ar.windows.length === 4 && near(gw.usedPct, 84.76) && byId(ar, '3p-5h').usedPct === 0 && ar.probe.ok && ar.probe.notes.length === 0, JSON.stringify(ar.windows));
  t('agy parse: labels and reset', gw.label === 'week, Gemini Models' && byId(ar, 'gemini-5h').label === '5 hours, Gemini Models' && gw.resetsAt === '2026-11-28T09:23:57.000Z' && gw.confidence === 'exact');
  const ae = agy.parse(JSON.stringify(fx('agy-a8-status-error.json').out), { now: NOW });
  t('agy status ERROR: ok false, plain note', !ae.probe.ok && ae.windows.length === 0 && /agy error: invalid model selection/.test(ae.probe.notes[0]));
  const asl = agy.parseStatusline(fx('agy-i2-statusline.json'), { now: NOW });
  t('agy statusline: 4 buckets, plan_tier, no email', asl.windows.length === 4 && asl.plan === 'Google AI Ultra' && !JSON.stringify(asl).includes('example.com') && near(byId(asl, 'gemini-weekly').usedPct, 84.76));
  const ap = await agy.probe({ now: NOW, exec: async () => ({ code: 127, stdout: '', stderr: 'ENOENT' }) });
  t('agy probe: not installed, plain line', ap.lines[0].level === 'info' && /not installed/.test(ap.lines[0].text));
  const apx = await agy.probe({ now: NOW, exec: async (c, a) => (a[0] === '--version' ? { code: 0, stdout: '1.5.15', stderr: '' } : { code: 0, stdout: JSON.stringify(fx('agy-a1-usage.json')).replace(/"window"/g, '"span"'), stderr: '' }) });
  t('agy probe: changed schema WARN', apx.lines.some((l) => l.level === 'WARN' && /missing: window/.test(l.text) && true) && apx.lines.some((l) => l.level === 'WARN' && /new: span/.test(l.text)), JSON.stringify(apx.lines));
  t('agy usage per run fixture present', fx('agy-a7-usage-per-run.json').work[0].usage.total_tokens > 0);

  // ---------------------------------------------------------- zai
  const zr = zai.parse(fx('zai-z1-body.json'), { now: NOW });
  const z5 = byId(zr, 'CREDIT_LIMIT/3/5'), zw = byId(zr, 'CREDIT_LIMIT/6/1');
  t('zai parse: ids, plan lite, inferred', zr.plan === 'lite' && !!z5 && !!zw && zr.windows.every((w) => w.confidence === 'inferred' && w.unit === 'credits') && zr.probe.ok && zr.probe.notes.length === 0, JSON.stringify(zr));
  t('zai parse: uses remaining/usage, not currentValue', near(z5.usedPct, 0.05) && z5.limit === 2000 && z5.remaining === 1999 && near(zw.usedPct, 18.53) && zw.remaining === 8147, JSON.stringify([z5, zw]));
  t('zai parse: labels, reset from nextResetTime', z5.label === '5 hours, Z.ai credits' && zw.label === 'week, Z.ai credits' && z5.resetsAt === new Date(1795434939094).toISOString());
  const zb = fx('zai-z1-body.json'); zb.data.limits[0].unit = 9; zb.data.limits[0].extra = 1; delete zb.data.limits[1].percentage;
  const zodd = zai.parse(zb, { now: NOW });
  t('zai parse: unknown unit + new/missing keys noted', zodd.probe.notes.some((x) => /unknown window codes.*9\/5/.test(x)) && zodd.probe.notes.some((x) => /new: extra/.test(x)) && zodd.probe.notes.some((x) => /missing: percentage/.test(x)) && byId(zodd, 'CREDIT_LIMIT/9/5').label.startsWith('unknown window'));
  t('zai parse: success false is broken endpoint', !zai.parse({ success: false, code: 1001, msg: 'bad key' }, { now: NOW }).probe.ok && !zai.parse({ code: 200, success: true, data: {} }, { now: NOW }).probe.ok);
  const zk = await zai.probe({ now: NOW, env: {} });
  t('zai probe: missing key env var in plain words', zk.lines.length === 1 && zk.lines[0].text === 'zai: ZAI_API_KEY is not set: Z.ai quota cannot be read; the run still pauses on Z.ai\'s limit errors', JSON.stringify(zk.lines));
  let seen;
  const zread = await zai.read({ now: NOW, env: { ZAI_API_KEY: 'k-123456-secret' }, host: 'https://open.bigmodel.cn/', fetch: async (u, o) => { seen = { u, o }; return { status: 200, text: async () => JSON.stringify(fx('zai-z1-body.json')) }; } });
  t('zai read: raw Authorization header (no Bearer), host setting', zread.windows.length === 2 && seen.o.headers.authorization === 'k-123456-secret' && seen.u === 'https://open.bigmodel.cn/api/monitor/usage/quota/limit', JSON.stringify(seen));
  const zfail = await zai.read({ now: NOW, env: { ZAI_API_KEY: 'k-123456-secret' }, fetch: async () => { throw new Error('boom k-123456-secret'); } });
  t('zai read: fetch throws -> ok false, key not echoed', !zfail.probe.ok && !JSON.stringify(zfail).includes('k-123456-secret'));
  const z401 = await zai.read({ now: NOW, env: { ZAI_API_KEY: 'abcdef' }, fetch: async () => ({ status: 401, text: async () => '{}' }) });
  t('zai read: HTTP 401 -> ok false, no windows', !z401.probe.ok && z401.windows.length === 0 && /401/.test(z401.probe.notes[0]));

  // ---------------------------------------------------------- openrouter
  const or = orr.parse(fx('openrouter-p2-key-body.json'), { now: NOW });
  const fd = byId(or, 'free-daily'), sp = byId(or, 'spend');
  t('openrouter parse: free-daily 0/1000 requests, inferred reset', fd.usedPct === 0 && fd.limit === 1000 && fd.remaining === 1000 && fd.unit === 'requests' && fd.resetsAt === '2026-11-24T00:00:00.000Z' && fd.confidence === 'inferred', JSON.stringify(fd));
  t('openrouter parse: spend window from limit/usage', sp.unit === 'USD' && sp.limit === 0.01 && sp.usedPct === 0 && sp.remaining === 0.01 && sp.resetsAt === null && sp.confidence === 'exact', JSON.stringify(sp));
  const used = fx('openrouter-p2-key-body.json'); used.data.free_model_daily_requests = { used: 250, limit: 1000, remaining: 750 }; used.data.usage = 0.005;
  const or2 = orr.parse(used, { now: NOW });
  t('openrouter parse: used/limit and usage/limit percents', byId(or2, 'free-daily').usedPct === 25 && byId(or2, 'spend').usedPct === 50);
  const nolimit = fx('openrouter-p2-key-body.json'); nolimit.data.limit = null;
  t('openrouter parse: no key limit -> no spend window', !byId(orr.parse(nolimit, { now: NOW }), 'spend'));
  const ok = await orr.probe({ now: NOW, env: {} });
  t('openrouter probe: missing key in plain words', ok.lines.length === 1 && /OPENROUTER_API_KEY is not set: OpenRouter quota cannot be read/.test(ok.lines[0].text));
  const op = await orr.probe({ now: NOW, env: { OPENROUTER_API_KEY: 'sk-or-abcdefgh12345' }, fetch: async () => ({ status: 200, text: async () => JSON.stringify(fx('openrouter-p2-key-body.json')) }) });
  t('openrouter probe: info lines say what is not verified', op.lines.some((l) => /not verified/.test(l.text)) && op.lines.some((l) => /per-minute/.test(l.text)));
  const orf = await orr.read({ now: NOW, env: { OPENROUTER_API_KEY: 'x'.repeat(10) }, fetch: async () => { throw new Error('network down'); } });
  t('openrouter read: fetch failure -> ok false, no throw', !orf.probe.ok && orf.windows.length === 0);

  // ---------------------------------------------------------- opencode free meter
  const sf = fx('openrouter-p2-step-finish.json').out;
  const m = free.meterFromRunJson(sf + sf);
  t('meterFromRunJson: sums step_finish part.tokens', m && m.tokens.input === 16040 && m.tokens.output === 4 && m.tokens.reasoning === 2 && m.tokens.cache.read === 3584 && free.meterFromRunJson('{"type":"text"}\n') === null, JSON.stringify(m));
  const meterRepo = fs.mkdtempSync(path.join(os.tmpdir(), 'test-quota-meter-'));
  const today = NOW, yesterday = NOW - 86400000;
  free.appendMeter(meterRepo, { t: today, tokens: { input: 1000000, output: 200000, reasoning: 100000, cache: { read: 5000000, write: 0 } } });
  free.appendMeter(meterRepo, { t: yesterday, tokens: { input: 9000000, output: 0, reasoning: 0 } });
  free.appendMeter(meterRepo, { t: today, tokens: { input: 300000, output: 0, reasoning: 0 } });
  const fr = await free.read({ repoDir: meterRepo, now: NOW, settings: settings(meterRepo, {}) });
  const fw = byId(fr, 'day');
  t('free meter: today only, vs 15000000, metered, no reset', fw.limit === 15000000 && near(fw.usedPct, 10.67, 0.001) && fw.remaining === 13400000 && fw.resetsAt === null && fw.confidence === 'metered' && fr.via === 'meter', JSON.stringify(fw));
  const fe = await free.read({ repoDir: path.join(meterRepo, 'empty'), now: NOW });
  t('free meter: no file -> 0% and a note, not a failure', byId(fe, 'day').usedPct === 0 && fe.probe.ok && fe.probe.notes.length === 1);
  const fp = await free.probe({ repoDir: meterRepo, now: NOW, exec: async (c, a) => ({ code: 0, stdout: a[0] === '--version' ? '1.2.3' : 'stats', stderr: '' }) });
  t('free probe: version and stats info lines', fp.lines.some((l) => /opencode 1\.2\.3/.test(l.text)) && fp.lines.some((l) => /stats runs/.test(l.text)) && fp.lines.every((l) => l.level !== 'FAIL'));

  // ---------------------------------------------------------- read() never throws
  const throwing = async () => { throw new Error('exec exploded'); };
  const r1 = await claude.read({ now: NOW, exec: throwing }), r2 = await agy.read({ now: NOW, exec: throwing });
  t('claude/agy read: injected exec throws -> ok false, no throw', !r1.probe.ok && !r2.probe.ok && r1.windows.length === 0 && r2.windows.length === 0);
  const bad = async (c, a) => (a[0] === '--version' ? { code: 0, stdout: '2.1.330', stderr: '' } : { code: 1, stdout: '', stderr: 'login required' });
  const r3 = await claude.read({ now: NOW, exec: bad });
  t('claude read: nonzero exit with no report -> ok false', !r3.probe.ok && /exit 1/.test(r3.probe.notes[0]));
  const r4 = await agy.read({ now: NOW, exec: async (c, a) => (a[0] === '--version' ? { code: 0, stdout: '1.5.15', stderr: '' } : { code: 0, stdout: 'not json at all', stderr: '' }) });
  t('agy read: garbage output -> ok false', !r4.probe.ok);

  // ---------------------------------------------------------- redaction + quota.json
  t('redact: emails, bearer, sk keys, long hex/base64', !/@/.test(redact('mail me x@example.com')) && !/abc123/.test(redact('Authorization: Bearer abc123def456')) && !/sk-or-v1/.test(redact('key sk-or-v1-abcdef0123456789')) && !/[0-9a-f]{32}/.test(redact('d41d8cd98f00b204e9800998ecf8427e')) && !/QWxhZGRpbjpvcGVuIHNlc2FtZQ1234567890abcdefghij/.test(redact('QWxhZGRpbjpvcGVuIHNlc2FtZQ1234567890abcdefghij')));
  t('redact: env key values removed, plain words kept', redact('using hunter22secret now', { ZAI_API_KEY: 'hunter22secret' }) === 'using <redacted> now' && redact('week, all models: 9% used') === 'week, all models: 9% used');
  const q = fs.mkdtempSync(path.join(os.tmpdir(), 'test-quota-q-'));
  mergeReading(q, asl);
  const raw1 = fs.readFileSync(quotaPath(q), 'utf8');
  t('quota.json: agy status-line fixture leaves no email or id', !/@|example\.com/.test(raw1) && readQuota(q).antigravity.windows.length === 4);
  const withEmail = { ...asl, plan: 'owner me@example.com', probe: { ...asl.probe, notes: ['key sk-live-abcdef123456'] } };
  mergeReading(q, withEmail);
  const raw2 = fs.readFileSync(quotaPath(q), 'utf8');
  t('quota.json: mergeReading redacts what slips through', !/me@example|sk-live/.test(raw2));
  saveLastLimit(q, 'antigravity', { at: '2026-11-23T08:00:00Z', kind: 'weekly', class: 'pause', text: 'limit', resetsAt: null });
  mergeReading(q, asl);
  t('quota.json: lastLimit kept over a later reading, replaced by a new one', readQuota(q).antigravity.lastLimit.kind === 'weekly');
  mergeReading(q, { ...asl, lastLimit: { at: 'x', kind: 'five_hour', class: 'transient', text: '', resetsAt: null } });
  mergeReading(q, claude.parse(fx('claude-c1-stream-json.json').stdout, { now: NOW }));
  const qm = readQuota(q);
  t('quota.json: map keyed by source, new lastLimit wins', qm.antigravity.lastLimit.kind === 'five_hour' && !!qm.claude && Object.keys(qm).length === 2);

  // ---------------------------------------------------------- words + stale
  const w9 = { id: 'weekly_all', label: 'week, all models', usedPct: 9, resetsAt: '2026-11-29T11:00:00.380Z', confidence: 'exact' };
  t('windowWords: exact', windowWords(w9, NOW, 'UTC') === 'week, all models: 9% used (exact), resets Sun 29 Nov 11:00 am', windowWords(w9, NOW, 'UTC'));
  t('windowWords: about for metered/inferred/stale, unknown reset', windowWords({ ...fw }, NOW, 'UTC') === 'free tokens today: about 10.7% used (metered), reset time unknown' && /^week, all models: about 9% used \(stale\)/.test(windowWords({ ...w9, confidence: 'stale' }, NOW, 'UTC')) && /about 0\.1% used \(inferred\)/.test(windowWords({ ...w9, usedPct: 0.05, confidence: 'inferred' }, NOW, 'UTC')));
  t('windowWords: pm time', /resets Mon 30 Nov 1:05 pm$/.test(windowWords({ ...w9, resetsAt: '2026-11-30T13:05:00Z' }, NOW, 'UTC')));
  const fresh = { ...cr, at: new Date(NOW - 5 * 60000).toISOString() }, old = { ...cr, at: new Date(NOW - 45 * 60000).toISOString() };
  t('staleify: fresh unchanged, old gets stale confidence', staleify(fresh, 30, NOW) === fresh && staleify(old, 30, NOW).windows.every((w) => w.confidence === 'stale') && old.windows[0].confidence === 'exact');

  // ---------------------------------------------------------- index: sourceFor, readSource, probeAll
  const none = { opencodeSource: null };
  t('sourceFor: claude-code and antigravity fixed', sourceFor('claude-code', none, {}) === 'claude' && sourceFor('antigravity', none, {}) === 'antigravity' && sourceFor('nope', none, {}) === null);
  t('sourceFor: opencode order zai > openrouter > free', sourceFor('opencode', none, { ZAI_API_KEY: 'a', OPENROUTER_API_KEY: 'b' }) === 'zai' && sourceFor('opencode', none, { OPENROUTER_API_KEY: 'b' }) === 'openrouter' && sourceFor('opencode', none, {}) === 'opencode-free');
  t('sourceFor: setting or KIT_QUOTA_SOURCE wins', sourceFor('opencode', { opencodeSource: 'openrouter' }, { ZAI_API_KEY: 'a' }) === 'openrouter' && sourceFor('opencode', none, { KIT_QUOTA_SOURCE: 'opencode-free', ZAI_API_KEY: 'a' }) === 'opencode-free');
  t('index: SOURCES and adapterFor', SOURCES.length === 5 && SOURCES.every((s) => typeof adapterFor(s).read === 'function' && typeof adapterFor(s).parse === 'function' && typeof adapterFor(s).probe === 'function') && adapterFor('x') === null);
  const off = await readSource('claude', { repoDir: repo, env: { KIT_QUOTA: 'off' }, exec: throwing });
  t('readSource: KIT_QUOTA=off reads nothing', !off.probe.ok && off.probe.state === 'off' && off.windows.length === 0);
  const rs = await readSource('claude', { repoDir: q, env: {}, now: NOW, exec: execFor(fx('claude-c1-stream-json.json').stdout) });
  t('readSource: reads and merges into quota.json', rs.windows.length === 2 && readQuota(q).claude.windows.length === 2);
  const pa = await probeAll({ repoDir: meterRepo, now: NOW, env: {}, exec: async () => ({ code: 127, stdout: '', stderr: 'ENOENT' }), fetch: async () => { throw new Error('offline'); } });
  t('probeAll: every source answers, no FAIL when tools/keys are missing', pa.length === 5 && pa.every((p) => p.lines.length > 0 && p.lines.every((l) => l.level !== 'FAIL')), JSON.stringify(pa.map((p) => p.lines)));

  // ---------------------------------------------------------- A3 CLI: status lines, agy hook, quota.mjs
  const node = process.execPath;
  const sg = (f) => path.join(here, f);
  const child = (file, args, { input, repoDir, env = {}, timeout = 30000 } = {}) => spawnSync(node, [sg(file), ...args], { input, encoding: 'utf8', timeout, env: { ...process.env, KIT_QUOTA: 'off', KIT_REPO_DIR: repoDir, ...env } });
  const mk = () => fs.mkdtempSync(path.join(os.tmpdir(), 'test-quota-cli-'));

  const sl = mk();
  const slIn = JSON.stringify({ ...fx('claude-i1-statusline.json'), email: 'someone@example.com', workspace: { current_dir: '/home/someone/secret' } });
  const rc = child('statusline-claude.mjs', [], { input: slIn, repoDir: sl });
  const qc = readQuota(sl);
  t('statusline-claude: saves the quota, prints a short line', rc.status === 0 && /week 8%/.test(rc.stdout) && qc.claude && qc.claude.via === 'statusline' && qc.claude.windows[0].usedPct === 8, rc.stdout + JSON.stringify(qc));
  t('statusline-claude: no email or path in quota.json', !/someone|example\.com|secret/.test(fs.readFileSync(quotaPath(sl), 'utf8')));
  const rch = child('statusline-claude.mjs', ['--', node, '-e', 'process.stdin.pipe(process.stdout)'], { input: slIn, repoDir: sl });
  t('statusline-claude: chained command gets the same stdin, its output is printed', rch.status === 0 && rch.stdout === slIn, rch.stdout);
  const keepRepo = mk();
  fs.mkdirSync(path.join(keepRepo, 'build', 'scratch'), { recursive: true });
  fs.writeFileSync(quotaPath(keepRepo), JSON.stringify({ claude: { source: 'claude', harness: 'claude-code', at: new Date(Date.now() + 60000).toISOString(), via: 'usage', windows: [{ id: 'weekly_all', label: 'week, all models', usedPct: 50, resetsAt: null, confidence: 'exact' }], lastLimit: null, probe: { ok: true, notes: [] } } }));
  child('statusline-claude.mjs', [], { input: slIn, repoDir: keepRepo });
  t('statusline-claude: a newer /usage reading is not overwritten', readQuota(keepRepo).claude.via === 'usage' && readQuota(keepRepo).claude.windows[0].usedPct === 50);
  const rbad = child('statusline-claude.mjs', [], { input: 'not json', repoDir: sl });
  t('statusline-claude: bad input still prints and exits 0', rbad.status === 0 && rbad.stdout.trim().length > 0);

  const sa = mk();
  const agyIn = JSON.stringify({ ...fx('agy-i2-statusline.json'), email: 'someone@example.com' });
  const ra = child('statusline-agy.mjs', [], { input: agyIn, repoDir: sa });
  const qa = readQuota(sa);
  t('statusline-agy: buckets saved, plan kept, no email', ra.status === 0 && qa.antigravity && qa.antigravity.windows.length === 4 && qa.antigravity.plan === 'Google AI Ultra' && !/someone|example\.com/.test(fs.readFileSync(quotaPath(sa), 'utf8')) && ra.stdout.trim().length > 0, ra.stdout + JSON.stringify(qa));
  const rah = child('statusline-agy.mjs', ['--', node, '-e', 'process.stdin.pipe(process.stdout)'], { input: agyIn, repoDir: sa });
  t('statusline-agy: chain works', rah.stdout === agyIn);

  const hk = mk();
  const hookIn = JSON.stringify({ toolCall: { name: 'invoke_subagent' } });
  const hookOther = JSON.stringify({ toolCall: { name: 'run_command' } });
  const h0 = child('agy-pause-hook.mjs', ['PreToolUse'], { input: hookIn, repoDir: hk });
  t('agy hook: no paused.json allows', h0.stdout.trim() === '{}');
  const pj = path.join(hk, 'build', 'scratch', 'b1', 'txn', 'paused.json');
  fs.mkdirSync(path.dirname(pj), { recursive: true });
  fs.writeFileSync(pj, JSON.stringify({ since: new Date().toISOString(), reason: 'limit', resetAt: new Date(Date.now() + 3600000).toISOString(), unit: null, harness: 'antigravity' }));
  const h1 = child('agy-pause-hook.mjs', ['PreToolUse'], { input: hookIn, repoDir: hk });
  const d1 = JSON.parse(h1.stdout);
  t('agy hook: reset ahead denies invoke_subagent with the pause message', d1.decision === 'deny' && /^Paused/.test(d1.reason) && /Type continue/.test(d1.reason), h1.stdout);
  t('agy hook: other tools and other events are allowed', child('agy-pause-hook.mjs', ['PreToolUse'], { input: hookOther, repoDir: hk }).stdout.trim() === '{}' && child('agy-pause-hook.mjs', ['PostToolUse'], { input: hookIn, repoDir: hk }).stdout.trim() === '{}');
  fs.writeFileSync(pj, JSON.stringify({ since: new Date().toISOString(), reason: 'limit', resetAt: new Date(Date.now() - 1000).toISOString() }));
  t('agy hook: reset passed allows', child('agy-pause-hook.mjs', ['PreToolUse'], { input: hookIn, repoDir: hk }).stdout.trim() === '{}');
  fs.writeFileSync(pj, JSON.stringify({ since: new Date().toISOString(), reason: 'limit', resetAt: null }));
  t('agy hook: unknown reset denies', JSON.parse(child('agy-pause-hook.mjs', ['PreToolUse'], { input: hookIn, repoDir: hk }).stdout).decision === 'deny');
  t('agy hook: bad stdin allows', child('agy-pause-hook.mjs', ['PreToolUse'], { input: 'zzz', repoDir: mk() }).stdout.trim() === '{}');

  const hr = mk();
  fs.mkdirSync(path.join(hr, '.agents'));
  fs.writeFileSync(path.join(hr, '.agents', 'hooks.json'), JSON.stringify({ mine: { Stop: [{ type: 'command', command: 'echo hi' }] } }));
  const on = child('quota.mjs', ['--repo', hr, '--agy-hook', 'on'], { repoDir: hr });
  const hj = JSON.parse(fs.readFileSync(path.join(hr, '.agents', 'hooks.json'), 'utf8'));
  const ours = hj['coauthor-quota-pause'];
  t('--agy-hook on: adds our PreToolUse entry, keeps the foreign one', on.status === 0 && hj.mine && ours.PreToolUse[0].matcher === 'invoke_subagent' && /agy-pause-hook\.mjs PreToolUse$/.test(ours.PreToolUse[0].hooks[0].command), on.stdout + on.stderr);
  child('quota.mjs', ['--repo', hr, '--agy-hook', 'on'], { repoDir: hr });
  t('--agy-hook on twice: still one entry', Object.keys(JSON.parse(fs.readFileSync(path.join(hr, '.agents', 'hooks.json'), 'utf8'))).length === 2);
  child('quota.mjs', ['--repo', hr, '--agy-hook', 'off'], { repoDir: hr });
  const hj2 = JSON.parse(fs.readFileSync(path.join(hr, '.agents', 'hooks.json'), 'utf8'));
  t('--agy-hook off: removes only ours', hj2.mine && !hj2['coauthor-quota-pause']);

  const hp = child('quota.mjs', [], { repoDir: hr });
  t('quota.mjs with no args prints usage', hp.status === 0 && /usage:/.test(hp.stdout) && /--watch/.test(hp.stdout));
  const sn = child('quota.mjs', ['--statusline', 'claude'], { repoDir: hr });
  t('--statusline claude: snippet names statusline-claude.mjs, edits nothing', /statusline-claude\.mjs/.test(sn.stdout) && /statusLine/.test(sn.stdout));
  const sn2 = child('quota.mjs', ['--statusline', 'antigravity'], { repoDir: hr });
  t('--statusline antigravity: snippet names the settings file', /antigravity-cli\/settings\.json/.test(sn2.stdout) && /statusline-agy\.mjs/.test(sn2.stdout));

  // --meter on the recorded step_finish line
  const mr = mk();
  const runJson = path.join(mr, 'run.json');
  fs.writeFileSync(runJson, fx('openrouter-p2-step-finish.json').out);
  const mm = spawnSync(node, [sg('quota.mjs'), '--repo', mr, '--meter', runJson], { encoding: 'utf8', env: { ...process.env, KIT_QUOTA: '' } });
  const meterLines = fs.readFileSync(free.meterPath(mr), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  t('--meter: step_finish tokens go into the meter file', mm.status === 0 && meterLines.length === 1 && meterLines[0].tokens.input === 8020 && meterLines[0].tokens.output === 2 && meterLines[0].tokens.cache.read === 1792 && /Added 8023 tokens/.test(mm.stdout), mm.stdout + mm.stderr);

  // --watch with a fake child (real classify + watchdog modules)
  const wk = (script, repoDir, env = {}) => spawnSync(node, [sg('quota.mjs'), '--repo', repoDir, '--watch', '--bundle', 'wb', '--harness', 'opencode', '--', node, '-e', script], { encoding: 'utf8', timeout: 40000, env: { ...process.env, KIT_QUOTA: 'off', ...env } });
  const gone = (pid) => { try { process.kill(pid, 0); return false; } catch { return true; } };
  const pidOf = (out) => Number(((out.split('\n').map((l) => { try { return JSON.parse(l); } catch { return null; } }).find((e) => e && e.pid)) || {}).pid);
  const w1 = mk();
  const t0 = Date.now();
  const wr1 = wk('console.log(JSON.stringify({pid:process.pid}));console.log(JSON.stringify({type:"step_start"}));console.log(JSON.stringify({type:"retry",attempt:1}));setInterval(()=>{},1000)', w1, { KIT_QUOTA_WATCHDOG_MIN: '0.02' });
  await new Promise((r) => setTimeout(r, 300));
  const wp1 = JSON.parse(fs.readFileSync(path.join(w1, 'build', 'scratch', 'wb', 'txn', 'paused.json'), 'utf8'));
  t('--watch: retry then silence fires the watchdog, exit 3, paused.json, child gone', wr1.status === 3 && /Paused/.test(wr1.stdout) && wp1.harness === 'opencode' && /quiet|no output/.test(wp1.reason) && gone(pidOf(wr1.stdout)) && Date.now() - t0 < 30000, `${wr1.status} ${wr1.stdout} ${wr1.stderr}`);
  const w2 = mk();
  const wr2 = wk('console.log(JSON.stringify({pid:process.pid}));console.log(JSON.stringify({type:"error",error:{type:"provider.quota",message:"The usage limit has been reached",retryAfterMs:18000000}}));setInterval(()=>{},1000)', w2);
  await new Promise((r) => setTimeout(r, 300));
  const wp2 = JSON.parse(fs.readFileSync(path.join(w2, 'build', 'scratch', 'wb', 'txn', 'paused.json'), 'utf8'));
  t('--watch: provider.quota error pauses at once with a reset time, child gone', wr2.status === 3 && wp2.resetAt && Date.parse(wp2.resetAt) > Date.now() + 3 * 3600000 && gone(pidOf(wr2.stdout)), `${wr2.status} ${wr2.stdout} ${wr2.stderr}`);
  const w3 = mk();
  const wr3 = wk('console.log(JSON.stringify({type:"retry"}));console.log(JSON.stringify({type:"text"}));process.exit(7)', w3);
  t('--watch: a child that ends by itself keeps its exit code, no pause', wr3.status === 7 && !fs.existsSync(path.join(w3, 'build', 'scratch', 'wb', 'txn', 'paused.json')), `${wr3.status} ${wr3.stdout}`);
  const w4 = mk();
  const wr4 = wk('console.log(JSON.stringify({type:"error",error:{type:"provider.rate-limit",message:"slow down",retryAfterMs:2000}}));setTimeout(()=>process.exit(0),300)', w4);
  t('--watch: a transient error only records lastLimit', wr4.status === 0 && !fs.existsSync(path.join(w4, 'build', 'scratch', 'wb', 'txn', 'paused.json')) && (readQuota(w4)['opencode-free'] || {}).lastLimit && readQuota(w4)['opencode-free'].lastLimit.class === 'transient', `${wr4.status} ${wr4.stdout} ${JSON.stringify(readQuota(w4))}`);

  // --- conductor tests live in test-quota-conductor.mjs ---
} finally {
  fs.rmSync(repo, { recursive: true, force: true });
}

console.log(`\n${n - fails}/${n} passed`);
process.exit(fails ? 1 : 0);
