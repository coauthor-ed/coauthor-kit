#!/usr/bin/env node
// agy-pause-hook - Antigravity PreToolUse hook (A3 design sec 10). Optional, off by default: quota.mjs --agy-hook on.
//   Hook command:  node tools/staged-generation/agy-pause-hook.mjs PreToolUse
// Reads the hook JSON on stdin. A PreToolUse for invoke_subagent while any build/scratch/*/txn/paused.json has its reset
// ahead (or unknown) prints {"decision":"deny","reason":"Paused: ..."}; anything else prints {}. Never fails.
// KIT_REPO_DIR overrides the workspace (default: two levels above this file).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pauseMessage } from './lib/pause.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = process.env.KIT_REPO_DIR || path.resolve(here, '..', '..');
let out = '{}';
try {
  let input = '';
  process.stdin.setEncoding('utf8');
  for await (const c of process.stdin) input += c;
  let payload = {};
  try { payload = JSON.parse(input) || {}; } catch { payload = {}; }
  const event = process.argv[2] || payload.hook_event_name || payload.event || '';
  const tool = payload.toolCall && payload.toolCall.name;
  if (event === 'PreToolUse' && tool === 'invoke_subagent') {
    const base = path.join(repo, 'build', 'scratch');
    const now = Date.now();
    for (const d of fs.readdirSync(base, { withFileTypes: true })) {
      if (!d.isDirectory()) continue;
      let p;
      try { p = JSON.parse(fs.readFileSync(path.join(base, d.name, 'txn', 'paused.json'), 'utf8')); } catch { continue; }
      if (p.resetAt && Date.parse(p.resetAt) <= now) continue;
      const msg = p.message || pauseMessage(p.resetAt || null, now);
      out = JSON.stringify({ decision: 'deny', reason: /^Paused/.test(msg) ? msg : `Paused: ${msg}` });
      break;
    }
  }
} catch { out = '{}'; }
process.stdout.write(`${out}\n`);
