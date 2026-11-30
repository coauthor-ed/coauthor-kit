#!/usr/bin/env node
// statusline-agy.mjs - Antigravity status-line saver (A3 design sec 9).
//   Status line command:  node tools/staged-generation/statusline-agy.mjs [-- <your own status-line command...>]
// Reads the status-line JSON on stdin; keeps only the quota part (never the email, paths or keys) in
// build/scratch/quota.json (via:'statusline'); a /usage reading younger than settings.maxAgeSec is not overwritten.
// With a chained command after '--': that command gets the same stdin and its output is printed. Without: a short line.
// Never fails: any error still prints something. KIT_REPO_DIR overrides the workspace (default: two levels above this file).
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { readQuota, mergeReading, settings } from './lib/quota/common.mjs';
import { parseStatusline } from './lib/quota/antigravity.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = process.env.KIT_REPO_DIR || path.resolve(here, '..', '..');
const dd = process.argv.indexOf('--');
const chain = dd < 0 ? [] : process.argv.slice(dd + 1);

let input = '';
try { process.stdin.setEncoding('utf8'); for await (const c of process.stdin) input += c; } catch { /* no stdin */ }

let short = 'antigravity';
try {
  const payload = JSON.parse(input);
  const r = parseStatusline(payload, { now: Date.now() });
  if (r.windows.length) {
    short = r.windows.map((w) => `${w.label.split(',')[0]} ${Math.round(w.usedPct)}%`).join(' ');
    const prev = readQuota(repo)['antigravity'];
    const keep = prev && prev.via === 'usage' && Date.now() - new Date(prev.at).getTime() < settings(repo).maxAgeSec * 1000;
    if (!keep) mergeReading(repo, r);
  }
} catch { /* the status line must never break */ }

let out = null;
if (chain.length) {
  try {
    const c = spawnSync(chain[0], chain.slice(1), { input, encoding: 'utf8', timeout: 10000, shell: false });
    if (typeof c.stdout === 'string' && c.stdout.length) out = c.stdout;
  } catch { /* fall back to the short line */ }
}
process.stdout.write(out !== null ? out : `${short}\n`);
