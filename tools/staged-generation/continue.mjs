#!/usr/bin/env node
/**
 * continue - the one teacher command after a pause or a stop (docs/sprints/wip/a2-pause-resume-design-2026-11-23.md sec 6).
 *
 *   node tools/staged-generation/continue.mjs [--harness <h>] [--bundle <b>] [--bank] [--repo <dir>]
 *
 *   1. clears the pause (even if the reset time is still ahead: the teacher chose to go on)
 *   2. recover, with the check report
 *   3. re-runs orchestrate with the flags of the last dispatch of this track
 *      (build/scratch/<b>/orchestrate-last-run-<lesson|bank>.json), --harness replaced when given
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolveBundleId, isCheckout } from './next.mjs';
import { scratchOf } from './lib/ledger.mjs';
import { clearPause, resetWords } from './lib/pause.mjs';
import { recover } from './recover.mjs';

const argv = process.argv.slice(2);
const val = (n) => { const i = argv.indexOf(n); return i < 0 ? null : argv[i + 1]; };
const has = (n) => argv.includes(n);
const USAGE = 'node tools/staged-generation/continue.mjs [--harness <h>] [--bundle <b>] [--bank] [--repo <dir>]';

// The saved argv: {argv: [...]} or a bare array. --harness replaced (or added) when given.
export function rerunArgs(saved, harness) {
  const a = [...(Array.isArray(saved) ? saved : (saved && saved.argv) || [])];
  if (!harness) return a;
  const i = a.indexOf('--harness');
  if (i >= 0) a[i + 1] = harness; else a.push('--harness', harness);
  return a;
}

function step1(repoDir, bundleId, harness) {
  const r = clearPause(repoDir, bundleId, { harness });
  if (!r.cleared) return 'No pause was set.';
  if (r.early) return `Pause cleared. The limit may not have reset yet (around ${resetWords(r.cleared.resetAt)}); carrying on as you asked.`;
  return 'Pause cleared.';
}

function step3(repoDir, bundleId, bank, harness) {
  const f = path.join(scratchOf(repoDir, bundleId), `orchestrate-last-run-${bank ? 'bank' : 'lesson'}.json`);
  let saved = null;
  try { saved = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { saved = null; }
  if (!saved) {
    console.log(`Next, run: node tools/staged-generation/orchestrate.mjs --bundle ${bundleId}${bank ? ' --bank' : ''} --harness ${harness || '<antigravity|claude-code|opencode>'}`);
    return 0;
  }
  const args = rerunArgs(saved, harness);
  const r = spawnSync(process.execPath, [path.join('tools', 'staged-generation', 'orchestrate.mjs'), ...args], { cwd: repoDir, stdio: 'inherit' });
  return r.status ?? 1;
}

function main() {
  if (has('--help') || has('-h')) { console.log(`usage: ${USAGE}`); return 0; }
  const repoDir = path.resolve(val('--repo') || process.cwd());
  if (!isCheckout(repoDir)) { console.error(`${repoDir} doesn't look like a content-repo-template checkout (missing AGENTS.md or courses/).`); return 2; }
  const bundleId = resolveBundleId(repoDir, val('--bundle'));
  if (!bundleId) { console.error(`--bundle <id> is required (or the only bundle)\nusage: ${USAGE}`); return 2; }
  if (!fs.existsSync(path.join(repoDir, 'courses', bundleId))) {
    console.error(`courses/${bundleId}/ does not exist. Scaffold one first with tools/operator/start.mjs or fix --bundle.`);
    return 1;
  }
  const harness = val('--harness');
  console.log(step1(repoDir, bundleId, harness));
  const r = recover(repoDir, bundleId, {});
  console.log(r.lines.join('\n'));
  if (r.problems) console.log(`${r.problems} problem(s) above need a person; the run goes on with the rest.`);
  return step3(repoDir, bundleId, has('--bank'), harness);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main();
