// bankPlan - plan-only checks on BANK-PLAN.md (P-087), shared by validators/bank-lint.mjs and next.mjs (the B1 stage check).
// No question files needed, so a plan defect stops the bank at B1, not at B3.
//
//   csPlanIssues(planText)            -> [{ rule, id, text }]
//     cs-id-unparsed  a `## Comprehension sets` entry line with no parseable id ("- <id> - <topicId> - ...")
//     cs-id-mismatch  a Comprehension sets id that is not a Question list id of type comprehension-set@1
//                     (one id per set: the Question list line's id, the file name, e.g. q-bank-074)
//   bankNotesIssue(bundleDir, planText) -> null | { rule: 'bank-notes-missing', text }
//     BANK-NOTES.md exists in the bundle but BANK-PLAN.md has no `## Bank notes` section (bank1-plan.md step 0)
import fs from 'node:fs';
import path from 'node:path';
import { NOTES_FILE } from './bankNotes.mjs';

const DASH = '[\\u2014\\u2013-]';
const LIST_RE = new RegExp(`^-\\s*(\\S+)\\s*${DASH}\\s*(\\S+)\\s*${DASH}\\s*(\\S+)\\s*${DASH}\\s*(easy|medium|hard|olympiad)(?:\\s*${DASH}\\s*(\\S+))?\\s*$`, 'gm');
const CS_RE = new RegExp(`^-\\s*([A-Za-z][\\w.-]*)(?:\\s*\\(([^)]*)\\))?\\s+${DASH}\\s`);

/** The `## <name>` section body (up to the next `## ` heading), or null. */
export function planSection(planText, name) {
  const i = String(planText || '').search(new RegExp(`^##\\s*${name}\\b`, 'im'));
  if (i < 0) return null;
  const rest = planText.slice(i).replace(/^[^\n]*\n?/, '');
  return rest.split(/\n##\s/)[0];
}

/** Question list lines: id -> type. */
export function questionListTypes(planText) {
  const sec = planSection(planText, 'Question list') ?? '';
  return Object.fromEntries([...sec.replace(/`/g, '').matchAll(LIST_RE)].map((m) => [m[1], m[2]]));
}

/** Comprehension sets entries: { ids, unparsed } (entry lines are the unindented "- " lines). */
export function csEntries(planText) {
  const sec = planSection(planText, 'Comprehension sets');
  if (sec === null) return { ids: [], unparsed: [] };
  const ids = [], unparsed = [], aside = {};
  for (const raw of sec.split('\n')) {
    const line = raw.replace(/`/g, '');
    if (!/^-\s/.test(line)) continue;
    if (/^-\s*\(?\s*none\b/i.test(line)) continue;
    const m = CS_RE.exec(line);
    if (m) { ids.push(m[1]); if (m[2]) aside[m[1]] = m[2].trim(); } else unparsed.push(line.trim());
  }
  return { ids, unparsed, aside };
}

export function csPlanIssues(planText) {
  const out = [];
  const types = questionListTypes(planText);
  const { ids, unparsed, aside } = csEntries(planText);
  for (const l of unparsed) out.push({ rule: 'cs-id-unparsed', id: l.slice(0, 50), text: `"${l.slice(0, 80)}": write it "- <id> - <topicId> - <difficulty> - <marks>", the id being its Question list line's id` });
  for (const id of ids) {
    if (/^comprehension-set@/.test(types[id] || '')) continue;
    out.push({ rule: 'cs-id-mismatch', id, text: types[id] ? `Question list line ${id} is ${types[id]}, not comprehension-set@1` : `no Question list line ${id}${aside[id] ? ` (written beside: ${aside[id]})` : ''}: use the set's Question list id (its file name) in both lists` });
  }
  return out;
}

export function bankNotesIssue(bundleDir, planText) {
  if (!fs.existsSync(path.join(bundleDir, NOTES_FILE))) return null;
  if (/^##\s*Bank notes\b/im.test(String(planText || ''))) return null;
  return { rule: 'bank-notes-missing', text: `${NOTES_FILE} exists but BANK-PLAN.md has no "## Bank notes" section: copy it in (briefs/bank1-plan.md step 0)` };
}
