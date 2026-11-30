// bankGuard - P-113: is a bank closed (bank-close.mjs ran), or only approved by hand?
// Used by approve.mjs (refuses --bank / --all on an unclosed bank), next.mjs and orchestrate --status (APPROVED-BUT-UNCLOSED).
//
// One rule, for every bank index banks/<file>.json of a bundle. A bank is UNCLOSED when
//   (a) it is unregistered: a static manifest.json exists and its banks array does not list banks/<file>, OR
//   (b) a bank run reached B4 (build/bank-run.json has a finished b4 unit) and GENERATION-LOG.md has no "## Stage B5" section.
// Banks registered before the bank track existed have no bank-run.json and are registered: closed (never blocked).
// A bundle with no manifest.json (a bundle.json bundle lists banks/ by itself) has nothing to register: only (b) applies.
import fs from 'node:fs';
import path from 'node:path';

const readJ = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const APPROVED = new Set(['human-approved', 'approved']);

export function bankCloseState(bundleDir) {
  const banksDir = path.join(bundleDir, 'banks');
  if (!fs.existsSync(banksDir)) return [];
  const man = readJ(path.join(bundleDir, 'manifest.json'));
  let log = '';
  try { log = fs.readFileSync(path.join(bundleDir, 'GENERATION-LOG.md'), 'utf8'); } catch { log = ''; }
  const hasB5 = /^##\s*Stage B5\b/im.test(log);
  const run = readJ(path.join(bundleDir, 'build', 'bank-run.json'));
  const ranB4 = !!run && Array.isArray(run.perUnit) && run.perUnit.some((u) => u.stage === 'b4' && u.firstPass !== 'open');
  const out = [];
  for (const f of fs.readdirSync(banksDir).filter((x) => x.endsWith('.json')).sort()) {
    const idx = readJ(path.join(banksDir, f));
    if (!idx || !Array.isArray(idx.questions)) continue;
    const rel = `banks/${f}`;
    const registered = !man || (Array.isArray(man.banks) && man.banks.includes(rel));
    const files = [idx, ...idx.questions.filter((e) => e && e.ref).map((e) => readJ(path.join(bundleDir, e.ref)))].filter(Boolean);
    const approved = files.some((j) => APPROVED.has(j.authoring?.status));
    const unclosed = !registered || (ranB4 && !hasB5);
    out.push({ id: idx.id || path.basename(f, '.json'), file: rel, registered, ranB4, hasB5, approved, unclosed, why: !registered ? 'not listed in manifest.json banks' : (ranB4 && !hasB5 ? 'no "## Stage B5" section in GENERATION-LOG.md' : '') });
  }
  return out;
}

// unclosed banks, optionally one id
export const unclosedBanks = (bundleDir, id = null) => bankCloseState(bundleDir).filter((b) => b.unclosed && (!id || b.id === id));
// approved but unclosed: what --status flags
export const approvedButUnclosed = (bundleDir) => bankCloseState(bundleDir).filter((b) => b.unclosed && b.approved);
export const bankCloseCmd = (bundleId) => `node tools/staged-generation/bank-close.mjs --bundle ${bundleId} --approve-by "<who>"`;
