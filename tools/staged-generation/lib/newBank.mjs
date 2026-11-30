// newBank - is this a bank made by the closing-aware kit (P-114), not a legacy bank?
// New = build/bank-run.json exists (orchestrate writes it on every bank dispatch) OR GENERATION-LOG.md has a
// "## Stage B5" section. Legacy banks (work-energy, sound, cells, the 19 pre-B5 banks) have neither.
// Rules that would FAIL a legacy bank (explanation-missing, mistake-id-missing) are WARN there, FAIL here.
import fs from 'node:fs';
import path from 'node:path';

export function isNewBank(bundleDir) {
  if (!bundleDir) return false;
  if (fs.existsSync(path.join(bundleDir, 'build', 'bank-run.json'))) return true;
  try { return /^##\s*Stage B5\b/im.test(fs.readFileSync(path.join(bundleDir, 'GENERATION-LOG.md'), 'utf8')); } catch { return false; }
}

/** The bundle folder of a file under questions/bank/ or banks/ ('' when it is in neither). */
export function bundleOfBankFile(file) {
  const m = /^(.*?)[\\/](?:questions[\\/]bank|banks)[\\/]/.exec(String(file));
  return m ? m[1] : '';
}
