// bankFamily - which bank bundle a bundle's agents read, and which type sections a batch fetches on demand (P-083).
//   bankFamily(repoDir, bundleId)        'maths' | 'english' | 'general' (bundle.json subject, else manifest.json subject)
//   bankDocsName(stage, family)          briefs/bundles/<name>.md for B1 / B2 (per family) and B2-verify / B3 / B4 (one each)
//   typeDocLines(types, family)          for the types in a batch: the doc-section calls whose text the family's B2 bundle
//                                        leaves out (build-bundles.mjs TYPE_DROP + the docs it drops for that family)
//   typeExamples(types, hard)            one `cat` of the examples/ file per batch type (+ the explanation-slide example
//                                        for a hard/olympiad item): the field shapes in one step, not a schema hunt
//   packBundled(stage, family)           true when that stage's bundle already carries the subject pack (no "Subject pack" line)
import fs from 'node:fs';
import path from 'node:path';

const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };

export function subjectOf(repoDir, bundleId) {
  const dir = path.join(path.resolve(repoDir), 'courses', bundleId);
  for (const f of ['bundle.json', 'manifest.json']) {
    const j = readJson(path.join(dir, f));
    if (j && typeof j.subject === 'string' && j.subject) return j.subject;
  }
  return '';
}

export function familyOfSubject(subject) {
  const s = String(subject || '').toLowerCase();
  if (/math/.test(s)) return 'maths';
  if (/english|language|literature|grammar/.test(s)) return 'english';
  return 'general';
}

export const bankFamily = (repoDir, bundleId) => familyOfSubject(subjectOf(repoDir, bundleId));

export function bankDocsName(stage, family = 'general') {
  const sfx = family && family !== 'general' ? `-${family}` : '';
  if (stage === 'B1') return `bank1${sfx}`;
  if (stage === 'B2') return `bank2${sfx}`;
  if (stage === 'B2-verify') return 'bank2-verify';
  if (stage === 'B3') return 'bank3';
  if (stage === 'B4') return 'bank4';
  return null;
}

// The maths bank bundles carry packs/subject/mathematics/CARD.md (its bank items); the other bank stages do not need a pack.
export const packBundled = (stage, family) => /^B\d/.test(stage) && !((stage === 'B1' || stage === 'B2') && family !== 'maths');

const SK = '.agents/skills/content-authoring/SKILL.md';
const QBG = 'docs/question-bank-generation.md';
const ds = (doc, ...h) => `node tools/doc-section.mjs ${doc} ${h.map((x) => `"${x}"`).join(' ')}`;
// The type sections the old one-size bank2 bundle carried and the family's bundle now leaves out (absent = it has them).
const TYPE_DOCS = {
  'assertion-reason@1': { maths: [ds(SK, 'assertion-reason@1')] },
  'semantic-descriptive@1': { maths: [ds(SK, 'semantic-descriptive@1'), ds(QBG, 'semantic-descriptive@1` in a bank'), 'docs/descriptive-questions-and-cbse-marks.md (in full)'] },
  'semantic-descriptive@2': { maths: [ds(SK, 'semantic-descriptive@2'), 'docs/writing-skills-rubric.md'], general: [ds(SK, 'semantic-descriptive@2'), 'docs/writing-skills-rubric.md'], english: ['docs/writing-skills-rubric.md'] },
  'comprehension-set@1': { maths: [ds(SK, 'comprehension-set@1'), ds(QBG, '8. Shared'), ds('docs/copyright-and-sourcing.md', 'comprehension-set@1')] },
  'fill-blank@2': { maths: [ds(SK, 'fill-blank@2')], general: [ds(SK, 'fill-blank@2')] },
  'error-correction@1': { maths: [ds(SK, 'error-correction@1')], general: [ds(SK, 'error-correction@1')] },
  'plot-function@1': { english: [ds(SK, 'Graphs')] },
};

// Types -> the extra reads, de-duplicated, in a stable order.
export function typeDocLines(types, family = 'general') {
  const out = [];
  for (const t of [...new Set(types)].sort()) {
    const d = TYPE_DOCS[t];
    if (!d) continue;
    for (const line of [...(d.all || []), ...(d[family] || [])]) if (!out.includes(line)) out.push(line);
  }
  return out;
}

// One worked example per type (P-083: a writer without one spent 5 steps reading plugin-schemas.json).
const EXAMPLES = {
  'mcq-single@2': ['example-question-mcq.json'],
  'numeric-value@1': ['example-question-numeric.json'],
  'statement-judgment@1': ['example-question-statement-judgment.json'],
  'match-categorize@1': ['example-question-match-categorize.json'],
  'assertion-reason@1': ['example-question-assertion-reason.json'],
  'error-correction@1': ['example-question-error-correction.json'],
  'fill-blank@2': ['example-question-fill-blank-cloze-mcq.json'],
  'plot-function@1': ['example-question-plot-function.json'],
  'math-workspace@1': ['example-question-math-workspace-step-chain.json', 'example-question-math-workspace-slots.json'],
  'comprehension-set@1': ['example-question-comprehension-set.json'],
  'semantic-descriptive@1': ['example-question-semantic-descriptive.json'],
  'semantic-descriptive@2': ['example-question-semantic-descriptive-v2-writing.json'],
};
export function typeExamples(types, hard = false) {
  const files = [...new Set([...new Set(types)].sort().flatMap((t) => EXAMPLES[t] || []))].map((f) => `examples/${f}`);
  if (hard) files.push('examples/example-question-bank-with-explanation-slide.json', 'examples/explanations/bank/exp-example-hard-01.json');
  return files.length ? `cat ${files.join(' ')}` : null;
}
