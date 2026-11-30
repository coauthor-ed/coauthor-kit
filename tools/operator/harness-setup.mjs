#!/usr/bin/env node
// harness-setup - write the harness permission file (web tools denied) and print the key setup. TEACHER RUNS THIS.
//
//   node tools/operator/harness-setup.mjs --harness claude-code|opencode|antigravity [--yes] [--dry-run]
//        [--user-file] [--settings <path>] [--repo <dir>]
// claude-code -> <repo>/.claude/settings.json; opencode -> <repo>/opencode.json (V1 + V2 keys);
// antigravity -> no workspace file exists: prints the snippet and the path of ~/.gemini/antigravity-cli/settings.json,
// writes it only with --user-file (path overridable with --settings). Merge only adds our entries; nothing is removed.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { mergeWebDeny, readJson } from './lib/harness.mjs';

const argv = process.argv.slice(2);
const opt = (n) => { const i = argv.indexOf(`--${n}`); return i < 0 ? null : argv[i + 1]; };
const flag = (n) => argv.includes(`--${n}`);
const harness = opt('harness');
if (!['claude-code', 'opencode', 'antigravity'].includes(harness)) {
  console.error('usage: node tools/operator/harness-setup.mjs --harness claude-code|opencode|antigravity [--yes] [--dry-run] [--user-file] [--settings <path>] [--repo <dir>]');
  process.exit(2);
}
const repo = path.resolve(opt('repo') || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..'));
const agyDefault = path.join(os.homedir(), '.gemini', 'antigravity-cli', 'settings.json');
const target = opt('settings') ? path.resolve(opt('settings'))
  : harness === 'claude-code' ? path.join(repo, '.claude', 'settings.json')
  : harness === 'opencode' ? path.join(repo, 'opencode.json') : agyDefault;

function diff(a, b) {
  const x = a.split('\n'), y = b.split('\n'), out = [];
  const ys = new Set(y), xs = new Set(x);
  for (const l of x) if (!ys.has(l)) out.push(`- ${l}`);
  for (const l of y) if (!xs.has(l)) out.push(`+ ${l}`);
  return out.join('\n');
}
function ask(q) {
  return new Promise((res) => { const rl = readline.createInterface({ input: process.stdin, output: process.stdout }); rl.question(q, (a) => { rl.close(); res(/^y/i.test(a.trim())); }); });
}

const exists = fs.existsSync(target);
let cur = {};
if (exists) {
  try { cur = JSON.parse(fs.readFileSync(target, 'utf8')); } catch { console.error(`${target}: not valid JSON, not touched. Fix or move it, then re-run.`); process.exit(1); }
}
const merged = mergeWebDeny(harness, cur);
const oldText = exists ? JSON.stringify(cur, null, 2) + '\n' : '';
const newText = JSON.stringify(merged, null, 2) + '\n';

async function main() {
  const agyPrintOnly = harness === 'antigravity' && !flag('user-file') && !opt('settings');
  if (agyPrintOnly) {
    console.log(`antigravity has no workspace settings file. Add this to your user file:\n  ${agyDefault}\n(or re-run with --user-file to merge it for you)\n\n${newText}`);
  } else if (exists && oldText === newText) {
    console.log(`${target}: up to date`);
  } else if (flag('dry-run')) {
    console.log(`${target}: dry run, nothing written${exists ? '. Changes:\n' + diff(oldText, newText) : '. Would create:\n' + newText}`);
  } else if (!exists) {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, newText);
    console.log(`${target}: created`);
  } else {
    console.log(`${target}: would change:\n${diff(oldText, newText)}`);
    let ok = flag('yes');
    if (!ok && process.stdin.isTTY) ok = await ask('Write this change? [y/N] ');
    else if (!ok) console.log('No TTY and no --yes: not written. Re-run with --yes to apply.');
    if (ok) { fs.writeFileSync(target, newText); console.log(`${target}: updated`); }
    else if (process.stdin.isTTY) console.log('Not written.');
  }
  if (harness === 'antigravity') console.log('\nWeb deny: read_url(*) stops page fetches, execute_url(*) stops the browser opening pages. Web search has no documented permission, so it cannot be denied here. No localhost rule is added.');
  setup();
}

function setup() {
  const L = [''];
  if (harness === 'opencode') {
    L.push('Keys (set in the shell that starts the harness):',
      '  Z.ai Coding Plan: ZAI_API_KEY  (China: also ZAI_HOST=https://open.bigmodel.cn)',
      '  OpenRouter:       OPENROUTER_API_KEY',
      'Why: the kit never reads a harness sign-in or credential file, so it only sees a key you give it.',
      'Without a key the run still pauses on the limit error, just later (after the provider refuses a step).',
      'OpenCode free tier: no counter to read, so the kit meters about 15 million tokens a day (profile.json quota.freeTierDailyTokens); reset time unknown.',
      'Check what is readable: node tools/staged-generation/quota.mjs --probe');
  } else {
    L.push('Keys: none needed. The plan login is read through the harness own /usage.');
  }
  if (harness !== 'opencode') {
    L.push('', 'Optional extras (not run here):', `  status line: node tools/staged-generation/quota.mjs --statusline ${harness === 'claude-code' ? 'claude' : 'antigravity'}  (prints the snippet)`);
  }
  if (harness === 'antigravity') {
    L.push('  pause hook:  node tools/staged-generation/quota.mjs --agy-hook on  (off by default)',
      '', 'Models: use the current Gemini models (Argon, Carbon, Neon) for leads and units; not 3.8 Flash.');
  }
  console.log(L.join('\n'));
}
main();
