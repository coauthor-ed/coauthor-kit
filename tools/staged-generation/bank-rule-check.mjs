#!/usr/bin/env node
// bank-rule-check - rule coverage of the bank bundles (P-083). Every agent-facing FOLD/KIT rule of the P-080 bank inventory
// must reach the agent of its stage: its phrase is in that stage's bundle for EVERY subject family (bank1/bank2 come per
// family), or the bundle names the doc that holds it (doc rule: the doc path is in the bundle AND the phrase is in the doc),
// or a tool enforces it (tool rule: the phrase is in that tool's source). Run it after any edit to a bank brief,
// build-bundles.mjs or a doc a bank bundle carries.
//   node tools/staged-generation/bank-rule-check.mjs [--verbose]
// Last line: BANK-RULES: PASS|FAIL rules=N missing=M
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const VERBOSE = process.argv.includes('--verbose');
const FAMS = ['maths', 'english', 'general'];
const bundleOf = (stage, fam) => {
  const sfx = fam === 'general' ? '' : `-${fam}`;
  return { B1: `bank1${sfx}`, B2: `bank2${sfx}`, V: 'bank2-verify', B3: 'bank3', B4: 'bank4' }[stage];
};
const cache = {};
const read = (rel) => (cache[rel] ??= fs.existsSync(path.join(KIT, rel)) ? fs.readFileSync(path.join(KIT, rel), 'utf8') : null);

// row = INVENTORY.md row; stages: B1 B2 V(erify) B3 B4; re = phrase (case-insensitive). doc: the phrase lives in that doc and
// the stage bundle must name the doc. tool: enforced by that tool. maths: maths family only.
const RULES = [
  { row: 8, stages: ['V'], re: /DISPUTE/ },
  { row: 13, stages: ['B2'], re: /lesson block/ },
  { row: 14, stages: ['V'], re: /lesson block/ },
  { row: 15, stages: ['B2'], re: /un-verifies items silently/ },
  { row: 15, stages: ['V'], re: /Edit only/ },
  { row: 16, stages: ['B2'], re: /exactly one bin/ },
  { row: 17, stages: ['B1'], re: /pdftotext -layout/ },
  { row: 18, stages: ['B1'], re: /FIGURES\.md/ },
  { row: 19, stages: ['B1'], re: /Source notes/ },
  { row: 20, stages: ['B2'], re: /glossary\.json/ },
  { row: 21, stages: ['B1', 'B2'], re: /salvage:/ },
  { row: 24, stages: ['B1', 'B2'], re: /answerForm/, maths: true },
  { row: 24, stages: ['B2'], re: /wrongValues/, maths: true },
  { row: 24, stages: ['B1'], re: /weekly/, maths: true },
  { row: 25, stages: ['B1', 'B2'], re: /olympiad/ },
  { row: 25, tool: 'validators/bank-lint.mjs', re: /olympiad-count/ },
  { row: 27, stages: ['B2'], re: /Reader/ },
  { row: 28, stages: ['B1'], re: /7-8 items per lesson/ },
  { row: 29, stages: ['B3'], re: /chapterId/ },
  { row: 30, stages: ['B2'], re: /mis-tag/ },
  { row: 31, stages: ['B2'], re: /bank-check\.mjs/ },
  { row: 31, tool: 'tools/bank-check.mjs', re: /bank-lint\.mjs/ },
  { row: 32, stages: ['V'], re: /blind-solve\.mjs show/ },
  { row: 32, stages: ['V'], re: /_src/ },
  { row: 33, stages: ['B3'], re: /afterLesson/ },
  { row: 34, tool: 'tools/staged-generation/bank-close.mjs', re: /approve-by/ },
  { row: 36, tool: 'tools/staged-generation/bank-close.mjs', re: /manifest/ },
  { row: 38, tool: 'tools/staged-generation/bank-close.mjs', re: /verified/ },
  { row: 39, tool: 'tools/staged-generation/bank-close.mjs', re: /bank-lint/ },
  { row: 40, tool: 'tools/staged-generation/bank-close.mjs', re: /mw-lint/ },
  { row: 41, tool: 'tools/staged-generation/bank-close.mjs', re: /bank-afterlesson/ },
  { row: 42, tool: 'tools/staged-generation/bank-close.mjs', re: /lesson-overlap/ },
  { row: 43, stages: ['B4'], re: /blind-solve\.mjs show/ },
  { row: 43, stages: ['B4'], re: /reopen/ },
  { row: 44, tool: 'tools/bank-app-check.mjs', re: /9040/ },
  { row: 45, tool: 'tools/staged-generation/bank-close.mjs', re: /B5 - Bank close/ },
  { row: 48, stages: ['B1', 'B2', 'V', 'B3', 'B4'], re: /You may write|Write scope|write-scope/ },
  { row: 55, stages: ['B1'], re: /two formula-heavy pages/ },
  { row: 55, stages: ['V'], re: /extracted text may lose symbols/ },
  { row: 56, stages: ['B1'], re: /Olympiad:/ },
  { row: 57, stages: ['B1'], re: /OUTLINE/ },
  { row: 59, stages: ['B2'], re: /probe, whatIf/ },
  { row: 66, stages: ['B1'], re: /Size/ },
  { row: 68, stages: ['B1'], re: /BANK-NOTES/ },
  { row: 71, stages: ['B1'], re: /## Notes|Notes/ },
  { row: 72, stages: ['V'], re: /exact repeat of a lesson question/ },
  { row: 73, stages: ['B1', 'B2'], re: /Fresh numbers/ },
  { row: 74, stages: ['B1', 'B2'], re: /Key spread/ },
  { row: 76, stages: ['B2'], re: /after its question JSON is final/ },
  { row: 77, stages: ['B2'], re: /stock stem/i },
  { row: 78, stages: ['B2'], doc: 'docs/math-workspace.md', re: /mistake-is-answer/, maths: true },
  { row: 79, stages: ['B2'], doc: 'docs/math-workspace.md', re: /plain value expressions/, maths: true },
  { row: 80, stages: ['B2'], doc: 'docs/math-workspace.md', re: /\\binom/, maths: true },
  { row: 81, stages: ['B2'], re: /wrongIdea/ },
  { row: 82, stages: ['B2'], re: /calibrate from the source/ },
  { row: 83, stages: ['B3'], re: /sum of/ },
  { row: 84, stages: ['V'], re: /`\.md` slides/ },
  { row: 85, stages: ['B2'], doc: 'docs/math-workspace.md', re: /logic/, maths: true },
  { row: 86, tool: 'validators/bank-lint.mjs', re: /old-bank-overlap/ },
  { row: 86, stages: ['B1'], re: /Avoid:/ },
  { row: 87, stages: ['B2'], re: /Helper fields on every item/ },
  { row: 87, stages: ['B2'], re: /misconception-coverage/ },
  { row: 87, stages: ['B2'], re: /numeric-wrongvalues/ },
  { row: 87, tool: 'validators/bank-lint.mjs', re: /explanation-missing/ },
  { row: 87, tool: 'validators/bank-lint.mjs', re: /mcq-feedback/ },
  { row: 87, tool: 'validators/mw-lint.mjs', re: /bankMode/ },
  { row: 87, tool: 'tools/staged-generation/bank-close.mjs', re: /coverage:/ },
];

let missing = 0;
const lines = [];
for (const r of RULES) {
  const where = [];
  if (r.tool) {
    const t = read(r.tool);
    if (!t || !new RegExp(r.re.source, 'i').test(t)) where.push(`tool ${r.tool}`);
  } else {
    for (const st of r.stages) for (const fam of r.maths ? ['maths'] : FAMS) {
      const name = bundleOf(st, fam);
      const b = read(`briefs/bundles/${name}.md`);
      const re = new RegExp(r.re.source, 'i');
      const ok = b && (r.doc ? b.includes(r.doc) && re.test(read(r.doc) || '') : re.test(b));
      if (!ok && !where.includes(name)) where.push(name);
    }
  }
  if (where.length) { missing++; lines.push(`MISSING row ${r.row} /${r.re.source}/${r.doc ? ` (via ${r.doc})` : ''}: ${where.join(', ')}`); } else if (VERBOSE) lines.push(`ok row ${r.row} /${r.re.source}/`);
}
for (const l of lines) console.log(l);
console.log(`BANK-RULES: ${missing ? 'FAIL' : 'PASS'} rules=${RULES.length} missing=${missing}`);
process.exit(missing ? 1 : 0);
