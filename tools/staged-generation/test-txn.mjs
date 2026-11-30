#!/usr/bin/env node
// test-txn - A2 pause/resume: lib/txn.mjs, lib/pause.mjs, recover.mjs on a synthetic bundle in a temp dir.
//   node tools/staged-generation/test-txn.mjs        PASS/FAIL per check; exit 1 on any FAIL
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { begin, commit, rollback, abandon, release, openKeys, isGone, settings, entriesOverlap, overlapping, unitDir, readJournal } from './lib/txn.mjs';
import { pauseCheck, parseResetTime, writePause, clearPause, readPause, pauseMessage } from './lib/pause.mjs';
import { readLedger } from './lib/ledger.mjs';
import { recover } from './recover.mjs';
import { rerunArgs } from './continue.mjs';

let fails = 0, n = 0;
const t = (name, ok, extra = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `\n      ${extra}`}`); };
const MIN = 60000;
const B = 'demo';
const C = `courses/${B}`;

const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'test-txn-'));
const abs = (p) => path.join(repo, p);
const put = (p, s) => { fs.mkdirSync(path.dirname(abs(p)), { recursive: true }); fs.writeFileSync(abs(p), s); };
const get = (p) => (fs.existsSync(abs(p)) ? fs.readFileSync(abs(p), 'utf8') : null);
const age = (p, min) => { const d = new Date(Date.now() - min * MIN); fs.utimesSync(abs(p), d, d); };
const isOpen = (unit, key) => openKeys(repo, B).some((k) => k.unit === unit && (!key || k.key === key));

try {
  put('AGENTS.md', 'x\n');
  put(`${C}/bundle.json`, '{"id":"demo"}\n');
  // a fake validator: fails on any file holding BAD
  put('validators/validate.mjs', "import fs from 'node:fs';\nconst bad = process.argv.slice(2).filter((f) => fs.readFileSync(f, 'utf8').includes('BAD'));\nif (bad.length) { console.log('FAIL ' + bad.join(' ')); process.exit(1); }\nconsole.log('ok');\n");

  // 1. begin / commit
  put(`${C}/modules/m1.json`, '{"v":1}\n');
  const u1 = { id: 'stage4:module-export', stage: 4, writeScope: { '*': [`${C}/modules/`] } };
  const b1 = begin(repo, B, u1, { run: 'r1', harness: 'claude-code' });
  put(`${C}/modules/m1.json`, '{"v":2}\n');
  commit(repo, B, u1.id);
  const d1 = unitDir(repo, B, u1.id);
  t('begin/commit: files kept, after.json written, snap/ gone, no open key', b1.fresh && get(`${C}/modules/m1.json`) === '{"v":2}\n' && fs.existsSync(path.join(d1, 'after.json')) && !fs.existsSync(path.join(d1, 'snap')) && !isOpen(u1.id));
  const led = readLedger(repo, B);
  t('begin/commit: ledger has begin and ok events', led.some((e) => e.unit === u1.id && e.kind === 'begin') && led.some((e) => e.unit === u1.id && e.kind === 'ok'), JSON.stringify(led));

  // 2. begin / rollback over file, dir and glob scopes
  put(`${C}/lessons/les-01.json`, '{"l":1}\n');
  put(`${C}/blocks/L01/blk-l01-s01.json`, '{"b":1}\n');
  put(`${C}/simulations/L01/A.stub.md`, 'stub A\n');
  put(`${C}/simulations/L01/Keep.js`, 'keep\n');
  put(`${C}/GENERATION-LOG.md`, 'log\n');
  const u2 = { id: 'stage2:L01', stage: 2, check: 'true', writeScope: { '*': [`${C}/lessons/les-01.json`, `${C}/blocks/L01/`, `${C}/simulations/L01/*.stub.md`, `${C}/media/L01/`, `${C}/explanations/L01/`, `${C}/GENERATION-LOG.md`] } };
  begin(repo, B, u2, { run: 'r2' });
  put(`${C}/lessons/les-01.json`, '{"l":2}\n');
  put(`${C}/blocks/L01/blk-l01-s01.json`, '{"b":2}\n');
  put(`${C}/blocks/L01/deep/new.json`, '{}\n');
  put(`${C}/simulations/L01/B.stub.md`, 'stub B\n');
  put(`${C}/simulations/L01/New.js`, 'new code\n');
  put(`${C}/media/L01/pic.png`, 'png');
  put(`${C}/GENERATION-LOG.md`, 'log\nmore\n');
  const r2 = rollback(repo, B, u2.id);
  t('rollback: changed file and dir file restored', get(`${C}/lessons/les-01.json`) === '{"l":1}\n' && get(`${C}/blocks/L01/blk-l01-s01.json`) === '{"b":1}\n', JSON.stringify(r2));
  t('rollback: new files in dir and glob scope removed, new empty dirs removed', !fs.existsSync(abs(`${C}/blocks/L01/deep`)) && get(`${C}/simulations/L01/B.stub.md`) === null && !fs.existsSync(abs(`${C}/media/L01`)), JSON.stringify(r2));
  t('rollback: file outside the glob and shared file left alone', get(`${C}/simulations/L01/New.js`) === 'new code\n' && get(`${C}/GENERATION-LOG.md`) === 'log\nmore\n');
  t('rollback: replaced and removed files kept in discarded/', get(path.relative(repo, path.join(unitDir(repo, B, u2.id), 'discarded', C, 'lessons/les-01.json'))) === '{"l":2}\n' && fs.existsSync(path.join(unitDir(repo, B, u2.id), 'discarded', C, 'simulations/L01/B.stub.md')));
  t('rollback: key closed, ledger rollback event', !isOpen(u2.id) && readLedger(repo, B).some((e) => e.unit === u2.id && e.kind === 'rollback'));
  fs.rmSync(abs(`${C}/simulations/L01/New.js`));

  // 3. a second begin keeps the first snapshot
  const b3a = begin(repo, B, u2, { run: 'r3' });
  put(`${C}/lessons/les-01.json`, '{"l":3}\n');
  const b3b = begin(repo, B, u2, { run: 'r3' });
  put(`${C}/lessons/les-01.json`, '{"l":4}\n');
  rollback(repo, B, u2.id);
  t('second begin: attempt 2, not fresh, rollback goes to the first snapshot', b3a.fresh && !b3b.fresh && b3b.attempt === 2 && get(`${C}/lessons/les-01.json`) === '{"l":1}\n', JSON.stringify([b3a, b3b, get(`${C}/lessons/les-01.json`)]));

  // 4. per-key partial commit
  put(`${C}/questions/bank/q1.json`, '{"q":1}\n');
  put(`${C}/questions/bank/q2.json`, '{"q":1}\n');
  const qs = (id) => [`${C}/questions/bank/${id}.json`, `${C}/explanations/bank/exp-${id}.*`, `${C}/explanations/bank/exp-${id}-*`];
  const u4 = { id: 'b2:q1..q2', stage: 'b2', checks: [{ key: 'q1', cmd: 'true' }, { key: 'q2', cmd: 'false' }], writeScope: { q1: qs('q1'), q2: qs('q2') } };
  begin(repo, B, u4);
  put(`${C}/questions/bank/q1.json`, '{"q":2}\n');
  put(`${C}/questions/bank/q2.json`, '{"q":2}\n');
  put(`${C}/explanations/bank/exp-q2-s01.json`, '{}\n');
  commit(repo, B, u4.id, ['q1']);
  const stillOpen = isOpen(u4.id, 'q2') && !isOpen(u4.id, 'q1');
  rollback(repo, B, u4.id, ['q2']);
  t('per-key commit: q1 kept, q2 open until rolled back, then restored', stillOpen && get(`${C}/questions/bank/q1.json`) === '{"q":2}\n' && get(`${C}/questions/bank/q2.json`) === '{"q":1}\n' && get(`${C}/explanations/bank/exp-q2-s01.json`) === null);
  const m4 = JSON.parse(fs.readFileSync(path.join(unitDir(repo, B, u4.id), 'manifest.json'), 'utf8'));
  t('manifest stores each key\'s check command', m4.checks.q1 === 'true' && m4.checks.q2 === 'false', JSON.stringify(m4.checks));

  // 5-7. leases and quiet
  put(`${C}/simulations/L02/S.js`, 'x\n');
  const u5 = { id: 'stage3:L02:S', stage: 3, writeScope: { 'simulations/L02/S.stub.md': [`${C}/simulations/L02/S.js`, `${C}/simulations/L02/S.design.md`] } };
  begin(repo, B, u5);
  age(`${C}/simulations/L02/S.js`, 120);
  const k5 = () => openKeys(repo, B).find((k) => k.unit === u5.id);
  t('lease not expired: not gone', !isGone(k5(), { leaseMin: 60, quietMin: 0 }));
  t('lease expired but begun just now (files counted from begin): not gone with quietMin 15', !isGone(k5(), { leaseMin: 0, quietMin: 15 }));
  t('lease expired and quiet: gone', isGone(k5(), { now: Date.now() + 20 * MIN, leaseMin: 0, quietMin: 15 }));
  put(`${C}/simulations/L02/S.js`, 'y\n');
  t('files still changing: not gone even with the lease over', !isGone(k5(), { now: Date.now() + 5 * MIN, leaseMin: 0, quietMin: 15 }));
  abandon(repo, B, u5.id);
  t('abandoned: lease ignored, quiet decides', isGone(k5(), { now: Date.now() + 16 * MIN, leaseMin: 600, quietMin: 15 }) && !isGone(k5(), { now: Date.now() + 1 * MIN, leaseMin: 600, quietMin: 15 }));
  release(repo, B, u5.id);
  t('release closes the key with no restore', !k5() && get(`${C}/simulations/L02/S.js`) === 'y\n');

  // settings
  const s0 = settings(repo, B, {});
  put(`${C}/bundle.json`, '{"id":"demo","resume":{"leaseMin":30,"quietMin":5}}\n');
  const s1 = settings(repo, B, {});
  const s2 = settings(repo, B, { KIT_RESUME_LEASE_MIN: '0', KIT_RESUME_QUIET_MIN: '0' });
  t('settings: defaults 60/15, bundle.json resume, env overrides', s0.leaseMin === 60 && s0.quietMin === 15 && s1.leaseMin === 30 && s1.quietMin === 5 && s2.leaseMin === 0 && s2.quietMin === 0, JSON.stringify([s0, s1, s2]));

  // overlap
  const ov = [
    [entriesOverlap('a/b/', 'a/b/c.json'), true], [entriesOverlap('a/b/c.json', 'a/b/'), true], [entriesOverlap('a/', 'a/b/'), true],
    [entriesOverlap('a/b/', 'a/bc/x'), false], [entriesOverlap('a/b/*.stub.md', 'a/b/X.stub.md'), true], [entriesOverlap('a/b/*.stub.md', 'a/b/X.js'), false],
    [entriesOverlap('a/', 'a/b/*.md'), true], [entriesOverlap('a/b/c/', 'a/b/*.md'), false], [entriesOverlap('a/b/exp-q1.*', 'a/b/exp-q1-*'), false], [entriesOverlap('a/b/*.md', 'a/b/x*'), true],
    [entriesOverlap('a/b/exp-q1.*', 'a/b/exp-q2.*'), false], [entriesOverlap('a/x.json', 'a/y.json'), false],
  ];
  t('overlap: dirs, files and globs, path-prefix aware', ov.every(([got, want]) => got === want), JSON.stringify(ov.map(([g, w], i) => [i, g, w]).filter(([, g, w]) => g !== w)));
  const u6 = { id: 'stage2:L03', stage: 2, writeScope: { '*': [`${C}/blocks/L03/`] } };
  begin(repo, B, u6);
  const hit = overlapping(repo, B, { id: 'x', writeScope: { '*': [`${C}/blocks/L03/blk-l03-s02.json`] } });
  const miss = overlapping(repo, B, { id: 'y', writeScope: { '*': [`${C}/blocks/L04/`] } });
  t('overlapping(): a unit touching an open key\'s dir is found, a disjoint one is not', hit.length === 1 && hit[0].unit === u6.id && miss.length === 0);

  // recover rolls back a gone key (env lease and quiet 0)
  put(`${C}/blocks/L03/blk-l03-s01.json`, '{}\n');
  process.env.KIT_RESUME_LEASE_MIN = '0'; process.env.KIT_RESUME_QUIET_MIN = '0';
  const dry = recover(repo, B, { dryRun: true, light: true });
  t('recover --dry-run says what it would roll back, changes nothing', dry.lines.some((l) => /WOULD ROLL BACK stage2:L03/.test(l)) && get(`${C}/blocks/L03/blk-l03-s01.json`) === '{}\n' && isOpen(u6.id), dry.lines.join('\n'));
  const rc = recover(repo, B, { light: true });
  t('recover rolls back a gone key', rc.rolledBack.some((r) => r.unit === u6.id) && get(`${C}/blocks/L03/blk-l03-s01.json`) === null && !isOpen(u6.id), rc.lines.join('\n'));

  // legacy owned scene release (no journal key)
  put(`${C}/simulations/L05/Old.design.md`, '# Old\nStatus: building\n\n## Progress\n- build end: check-quick PASS\n');
  age(`${C}/simulations/L05/Old.design.md`, 120);
  put(`${C}/simulations/L05/Busy.design.md`, '# Busy\nStatus: building\n');
  delete process.env.KIT_RESUME_QUIET_MIN; process.env.KIT_RESUME_LEASE_MIN = '60';
  const rl = recover(repo, B, { light: true });
  t('legacy owned scene: quiet one released by resumeStatus, busy one left', /Status: verify-pending/.test(get(`${C}/simulations/L05/Old.design.md`)) && /Status: building/.test(get(`${C}/simulations/L05/Busy.design.md`)) && rl.released.length === 1, rl.lines.join('\n'));
  const rf = recover(repo, B, { light: true, check: true, force: ['L05/Busy'] });
  t('force: a busy owned scene counts as gone at once (check mode only says so)', rf.lines.some((l) => /WOULD RELEASE L05\/Busy/.test(l)), rf.lines.join('\n'));

  // pause
  const p0 = await pauseCheck({ repoDir: repo, bundleId: B });
  writePause(repo, B, { reason: '429 rate limit, resets at 6pm', resetAt: null, unit: 'stage2:L01', harness: 'claude-code' });
  const p1 = await pauseCheck({ repoDir: repo, bundleId: B });
  writePause(repo, B, { reason: 'limit', resetAt: new Date(Date.now() - MIN).toISOString() });
  const p2 = await pauseCheck({ repoDir: repo, bundleId: B });
  writePause(repo, B, { reason: 'limit', resetAt: new Date(Date.now() + 60 * MIN).toISOString() });
  const p3 = await pauseCheck({ repoDir: repo, bundleId: B });
  t('pauseCheck: go with no pause', p0.go === true);
  t('pauseCheck: paused with unknown reset, plain message', p1.go === false && p1.source === 'limit' && p1.resetAt === null && /reset time is not known/.test(p1.message), JSON.stringify(p1));
  t('pauseCheck: go once the reset time has passed', p2.go === true);
  t('pauseCheck: paused before reset, message names the time', p3.go === false && /It resets around \d{1,2}:\d\d (am|pm)/.test(p3.message), p3.message);
  t('writePause logs a limit event', readLedger(repo, B).filter((e) => e.kind === 'limit').length === 3);

  // parseResetTime
  const now = new Date(2026, 10, 23, 14, 0, 0).getTime();
  const at = (h, m, dayPlus = 0) => new Date(2026, 10, 23 + dayPlus, h, m, 0).toISOString();
  const pr = [
    [parseResetTime('limit; reset at 2026-11-23T18:30:00Z', now), '2026-11-23T18:30:00.000Z'],
    [parseResetTime('429 Too Many Requests retry-after: 30', now), new Date(now + 30000).toISOString()],
    [parseResetTime('try again in 5 minutes', now), new Date(now + 5 * MIN).toISOString()],
    [parseResetTime('quota resets in 2 hours', now), new Date(now + 120 * MIN).toISOString()],
    [parseResetTime('5-hour limit reached - resets 6pm (Asia/Kolkata)', now), at(18, 0)],
    [parseResetTime('usage limit, resets at 18:30', now), at(18, 30)],
    [parseResetTime('limit reached, resets 9am', now), at(9, 0, 1)],
    [parseResetTime('rate limited', now), null],
  ];
  t('parseResetTime: ISO, retry-after, in N min/hours, resets 6pm / 18:30 / 9am (tomorrow), unknown', pr.every(([g, w]) => g === w), JSON.stringify(pr.filter(([g, w]) => g !== w)));
  t('pauseMessage: wording', pauseMessage(null) === "Paused: your plan's limit was reached. The reset time is not known; try continue in an hour. Nothing is lost; the last step will be redone.");

  // recover --check: the five checks
  clearPause(repo, B, { harness: 'claude-code' });
  t('clearPause: paused.json gone, journal and ledger resume', !readPause(repo, B) && readJournal(repo, B).some((l) => l.op === 'resume') && readLedger(repo, B).some((e) => e.kind === 'resume'));
  writePause(repo, B, { reason: 'limit, resets in 30 minutes' });
  fs.rmSync(path.join(repo, 'build', 'scratch', B, 'txn', 'paused.json'));
  const u7 = { id: 'b3:assemble', stage: 'b3', writeScope: { '*': [`${C}/banks/`] } };
  begin(repo, B, u7);
  put(`${C}/banks/bank.json`, '{"BAD":1}\n');
  commit(repo, B, u7.id);
  put(`${C}/stray.json`, '{}\n');
  const u8 = { id: 'stage2:L06', stage: 2, writeScope: { '*': [`${C}/blocks/L06/`] } };
  begin(repo, B, u8);
  put(`${C}/blocks/L06/x.json`, '{}\n');
  process.env.KIT_RESUME_LEASE_MIN = '60';
  const ck = recover(repo, B, { check: true });
  const line = (i) => ck.lines.find((l) => l.startsWith(`${i}. `)) || '';
  t('recover --check: five numbered lines', [1, 2, 3, 4, 5].every((i) => line(i)), ck.lines.join('\n'));
  t('check 1: busy owned scene left alone with its time', /^1\. LEFT ALONE .*L05\/Busy.*run continue after/.test(line(1)), line(1));
  t('check 2: live open step listed with its last change', /^2\. LEFT ALONE .*stage2:L06 \* \(last change \d\d:\d\d\)/.test(line(2)), line(2));
  t('check 3: a file no step wrote is reported, kept', /^3\. LEFT ALONE .*not written by any step: kept.*stray\.json/.test(line(3)) && get(`${C}/stray.json`) === '{}\n', line(3));
  t('check 4: paused.json rewritten from the last limit event', /^4\. REPAIRED .*paused\.json rewritten/.test(line(4)) && readPause(repo, B) && readPause(repo, B).resetAt, line(4));
  t('check 5: validate failure on a finished step is a PROBLEM', /^5\. PROBLEM /.test(line(5)) && ck.problems === 1, line(5));
  t('recover --check leaves a live key open', isOpen(u8.id));

  // continue: rerun args
  t('continue: --harness replaced or added in the saved argv', rerunArgs({ argv: ['--bundle', 'demo', '--harness', 'opencode'] }, 'claude-code').join(' ') === '--bundle demo --harness claude-code' && rerunArgs(['--bundle', 'demo'], 'opencode').join(' ') === '--bundle demo --harness opencode');
} finally {
  fs.rmSync(repo, { recursive: true, force: true });
}

console.log(fails ? `FAIL - ${fails} of ${n} check(s)` : `PASS - ${n} check(s)`);
process.exit(fails ? 1 : 0);
