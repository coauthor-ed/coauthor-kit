#!/usr/bin/env node
// Test for harness-setup.mjs and web-mode round trip. Temp dirs, no network.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { setWeb } from './lib/harness.mjs';

const dir = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hs-'));
const run = (args) => spawnSync('node', [path.join(dir, 'harness-setup.mjs'), ...args], { encoding: 'utf8', stdin: 'ignore', input: '' });
const rd = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const V1 = { webfetch: 'deny', websearch: 'deny' };
const V2 = [{ action: 'webfetch', resource: '*', effect: 'deny' }, { action: 'websearch', resource: '*', effect: 'deny' }];

// fresh writes + re-run
const cc = path.join(tmp, '.claude', 'settings.json'), oc = path.join(tmp, 'opencode.json'), ag = path.join(tmp, 'agy', 'settings.json');
for (const [h, extra] of [['claude-code', []], ['opencode', []], ['antigravity', ['--user-file', '--settings', ag]]]) {
  const r = run(['--harness', h, '--repo', tmp, ...extra]);
  assert.equal(r.status, 0, r.stderr);
  const again = run(['--harness', h, '--repo', tmp, ...extra]);
  assert.match(again.stdout, /up to date/, h);
}
assert.deepEqual(rd(cc).permissions.deny, ['WebSearch', 'WebFetch']);
assert.deepEqual(rd(oc).permission, V1);
assert.deepEqual(rd(oc).permissions, V2);
assert.deepEqual(rd(ag).permissions, { allow: [], ask: [], deny: ['read_url(*)', 'execute_url(*)'] });
assert.ok(!JSON.stringify(rd(ag)).includes('localhost'));
// antigravity without --user-file prints, never writes
const pr = run(['--harness', 'antigravity', '--repo', tmp]);
assert.match(pr.stdout, /antigravity-cli\/settings.json/);

// teacher edit: foreign key + changed value
const j = rd(oc); j.theme = 'dark'; j.permission.webfetch = 'allow'; fs.writeFileSync(oc, JSON.stringify(j, null, 2));
const noYes = run(['--harness', 'opencode', '--repo', tmp]);
assert.match(noYes.stdout, /would change/); assert.match(noYes.stdout, /--yes/);
assert.equal(rd(oc).permission.webfetch, 'allow', 'no write without --yes');
const dry = run(['--harness', 'opencode', '--repo', tmp, '--yes', '--dry-run']);
assert.equal(rd(oc).permission.webfetch, 'allow', 'dry-run never writes');
assert.match(dry.stdout, /dry run/);
run(['--harness', 'opencode', '--repo', tmp, '--yes']);
assert.equal(rd(oc).theme, 'dark'); assert.deepEqual(rd(oc).permission, V1); assert.deepEqual(rd(oc).permissions, V2);

// web-mode round trip
setWeb(tmp, true);
assert.equal(rd(oc).permission.webfetch, undefined); assert.equal(rd(oc).permissions.length, 0); assert.equal(rd(oc).theme, 'dark');
assert.deepEqual(rd(cc).permissions.deny, []);
setWeb(tmp, false);
assert.deepEqual(rd(oc).permission, V1); assert.deepEqual(rd(oc).permissions, V2);
assert.deepEqual(rd(cc).permissions.deny, ['WebSearch', 'WebFetch']);
fs.rmSync(tmp, { recursive: true, force: true });
console.log('test-harness-setup: ok');
