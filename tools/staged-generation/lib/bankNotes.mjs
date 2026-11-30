// bankNotes - reads courses/<bundle>/BANK-NOTES.md, the operator's optional module facts for the bank track
// (docs/question-bank-generation.md section 2.0). Stage B1 copies the file into BANK-PLAN.md; tools read only these keys:
//   - Size: 61-69                         items planned (B1; bank-close reports it)
//   - Olympiad: 5                         olympiad items (0 = none); overrides bank-lint's guess from the subject
//   - Source: source/chapter_05.pdf, ...  source files when not the default source/
//   - App check: mcq-single@2, numeric-value@1   the two item types tools/bank-app-check.mjs renders
//   - Avoid: <dir>, <dir>                 banks not to repeat (bundle-relative or absolute); bank-lint WARN old-bank-overlap
//   - Salvage: <dir>                      an old bank items may be copied from (read-only)
// then free text under "## Notes". Unknown keys are kept in `raw` and ignored.
import fs from 'node:fs';
import path from 'node:path';

export const NOTES_FILE = 'BANK-NOTES.md';

const list = (v) => String(v || '').split(',').map((x) => x.trim()).filter(Boolean);

export function readBankNotes(bundleDir) {
  const f = path.join(bundleDir, NOTES_FILE);
  if (!fs.existsSync(f)) return null;
  const text = fs.readFileSync(f, 'utf8');
  const raw = {};
  const head = text.split(/^##\s/m)[0];
  for (const m of head.matchAll(/^-\s*([A-Za-z][A-Za-z ]*?)\s*:\s*(.+?)\s*$/gm)) raw[m[1].toLowerCase()] = m[2];
  const size = /^(\d+)\s*(?:-\s*(\d+))?$/.exec(raw.size || '');
  const ol = /^(\d+|none)\b/i.exec(raw.olympiad || '');
  const abs = (p) => (path.isAbsolute(p) ? p : path.resolve(bundleDir, p));
  return {
    file: f,
    text,
    raw,
    size: size ? { min: Number(size[1]), max: Number(size[2] || size[1]) } : null,
    olympiad: ol ? (/none/i.test(ol[1]) ? 0 : Number(ol[1])) : null,
    sources: list(raw.source),
    appTypes: list(raw['app check']).map((t) => t.split(/\s+/)[0]),
    avoid: list(raw.avoid).map(abs),
    salvage: list(raw.salvage).map(abs),
  };
}
