// Bank answer-check ledger (Stage B2-verify). One append-only file per bundle, courses/<b>/BANK-VERIFY.md, one line per mark:
//   - <question id> <PASS|FIXED|REOPEN> <sha12 of the question file> <ISO time> <note>
// REOPEN (Stage B4 found a wrong key: blind-solve.mjs reopen) makes the question unverified until a new PASS/FIXED line.
// The note (at most NOTE_MAX characters) carries what was fixed, `hand: <what was checked>` and `src: <item> <source line>; ...`.
// Written only by `node tools/blind-solve.mjs mark --bank` (appends, so parallel verify units never race). A question is verified
// when its LAST line's sha matches the file on disk now: an edit after the mark makes it unverified again. Read by next.mjs.
import { readFileSync, existsSync, appendFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';

export const VERIFY_FILE = 'BANK-VERIFY.md';
export const NOTE_MAX = 1200;
export const questionFile = (bundleDir, id) => path.join(bundleDir, 'questions', 'bank', `${id}.json`);
// The hash ignores the top-level `authoring` block (status, flags, reviewedAt) and JSON whitespace: approving a question
// (ai-draft -> human-approved) must not un-verify it. Non-JSON files fall back to the raw bytes. rawSha is the old
// byte hash: isVerified still accepts it, so ledgers written before this change stay valid for untouched files.
export function rawSha(file) {
  try { return createHash('sha1').update(readFileSync(file)).digest('hex').slice(0, 12); } catch { return null; }
}
export function fileSha(file) {
  let buf;
  try { buf = readFileSync(file); } catch { return null; }
  try {
    const j = JSON.parse(buf.toString('utf8'));
    if (j && typeof j === 'object' && !Array.isArray(j)) { delete j.authoring; return createHash('sha1').update(JSON.stringify(j)).digest('hex').slice(0, 12); }
  } catch { /* not JSON: raw bytes */ }
  return createHash('sha1').update(buf).digest('hex').slice(0, 12);
}
export const shaMatches = (sha, file) => !!sha && (sha === fileSha(file) || sha === rawSha(file));

// id -> { result, sha, t, note } (last line wins)
export function readVerifyLedger(bundleDir) {
  const f = path.join(bundleDir, VERIFY_FILE);
  const out = {};
  if (!existsSync(f)) return out;
  for (const line of readFileSync(f, 'utf8').split('\n')) {
    const m = /^- (\S+) (PASS|FIXED|REOPEN) ([0-9a-f]{12}|-) (\S+)(?: (.*))?$/.exec(line.trim());
    if (m) out[m[1]] = { result: m[2], sha: m[3], t: m[4], note: m[5] || '' };
  }
  return out;
}

export function isVerified(bundleDir, id, ledger = null) {
  const e = (ledger || readVerifyLedger(bundleDir))[id];
  return !!e && e.result !== 'REOPEN' && shaMatches(e.sha, questionFile(bundleDir, id));
}

export function appendMark(bundleDir, id, result, note = '') {
  const f = path.join(bundleDir, VERIFY_FILE);
  const head = existsSync(f) ? '' : '# Bank answer check (Stage B2-verify). Written by tools/blind-solve.mjs mark; never edit by hand.\n\n';
  const sha = fileSha(questionFile(bundleDir, id));
  appendFileSync(f, `${head}- ${id} ${result} ${sha} ${new Date().toISOString()}${note ? ` ${String(note).replace(/\s+/g, ' ').slice(0, NOTE_MAX)}` : ''}\n`);
  if (result !== 'REOPEN') snapshotVerified(bundleDir, id);
  return sha;
}

// ---- meta-only restamp (P-081). Every PASS/FIXED mark keeps a copy of the question file as verified, under
// <repo>/build/scratch/<bundle>/blind-solve/<id>.verified.json. `restamp --meta-only` compares the file on disk with that copy (or a
// --baseline file whose hash equals the ledger's) and re-records the hash when only META_FIELDS changed.
export const META_FIELDS = ['authoring', 'topic', 'topicId', 'chapterId', 'estimatedTimeSec', 'practice', 'difficulty', 'tags', 'hints'];
const PART_META = ['hints'];
const repoOf = (bundleDir) => path.dirname(path.dirname(path.resolve(bundleDir)));
export const snapshotFile = (bundleDir, id) => path.join(repoOf(bundleDir), 'build', 'scratch', path.basename(path.resolve(bundleDir)), 'blind-solve', `${id}.verified.json`);
export function snapshotVerified(bundleDir, id) {
  try {
    const dst = snapshotFile(bundleDir, id);
    mkdirSync(path.dirname(dst), { recursive: true });
    copyFileSync(questionFile(bundleDir, id), dst);
  } catch { /* the snapshot is a convenience: --baseline still works */ }
}
const hintDigits = (j) => JSON.stringify([j.hints, ...(Array.isArray(j.parts) ? j.parts.map((p) => p?.hints) : [])]).replace(/[^0-9]/g, '');
// The question without its meta fields, stable JSON: equal for two files that differ only in META_FIELDS (hint wording).
export function keyForm(j) {
  const c = JSON.parse(JSON.stringify(j));
  for (const k of META_FIELDS) delete c[k];
  if (Array.isArray(c.parts)) for (const p of c.parts) if (p && typeof p === 'object') for (const k of PART_META) delete p[k];
  return JSON.stringify(c);
}
// Returns 'restamped' | 'current' | 'skipped' | 'refused: <why>'. The baseline must be the file the ledger verified (hash match).
export function restampMetaOnly(bundleDir, id, why, baseline = null, ledger = null) {
  const e = (ledger || readVerifyLedger(bundleDir))[id];
  const file = questionFile(bundleDir, id);
  if (!e || e.result === 'REOPEN') return 'skipped';
  if (String(why || '').trim().length < 15) return 'refused: --meta-only needs a reason of at least 15 characters (what changed and why it is not a key change)';
  if (shaMatches(e.sha, file)) return 'current';
  const base = baseline || snapshotFile(bundleDir, id);
  if (!existsSync(base)) return 'refused: no snapshot of the verified file (marked before P-081): pass --baseline <copy of the file as it was verified>';
  if (!shaMatches(e.sha, base)) return 'refused: the baseline is not the file the ledger verified (hash differs)';
  let a, b;
  try { a = JSON.parse(readFileSync(base, 'utf8')); b = JSON.parse(readFileSync(file, 'utf8')); } catch { return 'refused: a file is not JSON'; }
  if (keyForm(a) !== keyForm(b)) return `refused: a field outside the meta list (${META_FIELDS.join(', ')}; parts[].hints) changed`;
  if (hintDigits(a) !== hintDigits(b)) return 'refused: the numbers in the hints changed (a hint edit may reword, never change a number)';
  appendMark(bundleDir, id, e.result, `meta-only: ${String(why).trim()}`);
  return 'restamped';
}

// ---- _src check (P-017): a cite is "<file>:<line>[-<line>] <quote>". mark refuses it unless the file exists, the line is
// not blank, the quote's words occur (normalised, prefix-fuzzy) within +-3 lines, and the quote carries no number of the
// item's own that the source window lacks (its working, not the chapter's). Returns null when the cite holds, else why.
const STOP = new Set('the a an and or of to in on for is are was were be by with as at from that this it its their which into than then so not no can will has have had'.split(' '));
const normWords = (s) => String(s).toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/\$[^$]*\$/g, ' ').match(/[a-z][a-z']+/g) || [];
const numbersOf = (s) => (String(s).replace(/,(?=\d{3}\b)/g, '').match(/\d+(?:\.\d+)?/g) || []);
export function findSourceFile(bundleDir, repoDir, ref) {
  const r = String(ref).replace(/^\.?\//, '');
  const c = [path.join(repoDir, r), path.join(bundleDir, r), path.join(bundleDir, 'source', r), path.join(bundleDir, 'source', path.basename(r))];
  return c.find((f) => existsSync(f)) || null;
}
// P-020: a cite may name any file of the bundle that teaches (source/, parts/, a lesson block, lesson question or lesson),
// never the bank's own items; a table cell cites its heading; a short formula passes when quoted exactly.
const OWN_BANK = /(^|\/)(questions|explanations)\/bank\//;
const TABLE_CELL = /^(.*?)\s*\((?:heading|table|column|row)s?\s*:\s*([^)]+)\)\s*$/is;
const squash = (t) => String(t).toLowerCase().replace(/[\u2212\u2013\u2014]/g, '-').replace(/\s+/g, ' ').trim();
export function checkSrc(bundleDir, repoDir, cite, itemText = '') {
  const m = /^\s*(\S+?):(\d+)(?:-(\d+))?\s+(.+)$/s.exec(String(cite || ''));
  if (!m) return 'not "<file>:<line> <quote>"';
  const [, ref, a, b, quoteAll] = m;
  const f = findSourceFile(bundleDir, repoDir, ref);
  if (!f) return `${ref}: no such file`;
  const inB = path.relative(bundleDir, f);
  if (inB.startsWith('..') || path.isAbsolute(inB)) return `${ref}: outside the bundle (cite its source/, a lesson block or a lesson question)`;
  if (OWN_BANK.test(inB.split(path.sep).join('/'))) return `${ref}: a bank item cannot be its own source (cite source/, a lesson block or a lesson question)`;
  const lines = readFileSync(f, 'utf8').split('\n');
  const lo = Number(a), hi = Number(b || a);
  if (lo < 1 || lo > lines.length) return `${ref}:${lo}: past the end (${lines.length} lines)`;
  if (!lines.slice(lo - 1, hi).join('').trim()) return `${ref}:${lo} is a blank line`;
  const cited = squash(lines.slice(lo - 1, hi).join(' '));
  const ownNums = (q, w) => { const winNums = new Set(numbersOf(w)), itemNums = new Set(numbersOf(itemText)); const o = numbersOf(q).filter((n) => !winNums.has(n) && itemNums.has(n) && !(Number(n) <= 3 && Number.isInteger(Number(n)))); return o.length ? `the quote has the item's own number(s) ${[...new Set(o)].join(', ')} that ${ref}:${lo} lacks (cite the rule or data line, not the working)` : null; };
  // a table cell: the cell on the cited line, its heading words within 40 lines above (or on the line: a row label)
  const tc = TABLE_CELL.exec(quoteAll);
  if (tc) {
    const [, cell, head] = tc;
    if (!squash(cell) || !cited.includes(squash(cell))) return `table cell "${cell.trim()}" is not on ${ref}:${lo}`;
    const above = new Set(normWords(lines.slice(Math.max(0, lo - 41), hi).join(' ')));
    const hw = [...new Set(normWords(head).filter((w) => w.length >= 3 && !STOP.has(w)))];
    const hhit = hw.filter((w) => above.has(w) || [...above].some((x) => x.slice(0, 5) === w.slice(0, 5)));
    if (!hw.length || hhit.length / hw.length < 0.6) return `the heading words are not within 40 lines above ${ref}:${lo}: ${hw.filter((w) => !hhit.includes(w)).slice(0, 5).join(' ') || '(none given)'}`;
    return ownNums(cell, lines.slice(lo - 1, hi).join(' '));
  }
  const quote = quoteAll;
  // a short formula or symbol line quoted exactly (3+ characters, not a bare number) holds as it stands
  const sq = squash(quote);
  if (sq.replace(/\s/g, '').length >= 3 && !/^[-+]?[\d.,]+$/.test(sq) && cited.includes(sq)) return ownNums(quote, lines.slice(lo - 1, hi).join(' '));
  const win = lines.slice(Math.max(0, lo - 4), Math.min(lines.length, hi + 3)).join(' ');
  const have = new Set(normWords(win));
  const pref = new Set([...have].map((w) => w.slice(0, 5)));
  const qw = [...new Set(normWords(quote).filter((w) => w.length >= 3 && !STOP.has(w)))];
  // a formula or set quote (few words): its symbols must occur in the window instead (4-grams of the compacted text)
  const compact = (t) => String(t).toLowerCase().replace(/[\u2212\u2013\u2014]/g, '-').replace(/[^a-z0-9=+\-*/(){}^.,<>:|]/g, '');
  const qc = compact(quote), wc = compact(win);
  const grams = qc.length >= 4 ? [...new Set(Array.from({ length: qc.length - 3 }, (_, i) => qc.slice(i, i + 4)))] : [];
  const symOk = grams.length >= 3 && grams.filter((g) => wc.includes(g)).length / grams.length >= 0.5;
  if (qw.length < 2 && !symOk) return grams.length >= 3 ? `the quote's symbols are not on ${ref}:${lo} (+-3 lines)` : 'the quote is too short to check (quote the line\'s own words)';
  const hit = qw.filter((w) => have.has(w) || pref.has(w.slice(0, 5)));
  if (qw.length >= 2 && !symOk && hit.length / qw.length < 0.6) return `the quote's words are not on ${ref}:${lo} (+-3 lines): ${qw.filter((w) => !hit.includes(w)).slice(0, 5).join(' ')}`;
  const winNums = new Set(numbersOf(win)), itemNums = new Set(numbersOf(itemText));
  const own = numbersOf(quote).filter((n) => !winNums.has(n) && itemNums.has(n) && !(Number(n) <= 3 && Number.isInteger(Number(n))));
  if (own.length) return `the quote has the item's own number(s) ${[...new Set(own)].join(', ')} that ${ref}:${lo} lacks (cite the rule or data line, not the working)`;
  return null;
}
// --hand notes must say what was checked (P-015: "hand: verified" on every sets item)
export function handNoteProblem(note) {
  const s = String(note || '').trim();
  if (s.length < 25) return 'too short';
  if (/^(?:verified|checked|ok(?:ay)?|correct|pass(?:ed)?|fine|looks (?:good|fine|correct)|all good|reviewed)\b[\s.!,;:-]*(?:by hand|manually|against (?:the )?source)?[\s.!]*$/i.test(s)) return 'boilerplate';
  if (!/\b(?:key|rubric|accepted|level3|model answer|chip|categor|order|statement|option|passage|table|unit|blank|source|\S+\.txt:\d+|line \d+)/i.test(s)) return 'names nothing checked (say which key, rubric point, chip, statement or source line)';
  return null;
}

// restamp: for a question that is verified right now by an old (raw byte) hash, append the same result under the current
// authoring-agnostic hash, so a later status change keeps it verified. Never touches an unverified or edited question.
export function restamp(bundleDir, id, ledger = null) {
  const e = (ledger || readVerifyLedger(bundleDir))[id];
  const file = questionFile(bundleDir, id);
  if (!e || !shaMatches(e.sha, file)) return 'skipped';
  if (e.sha === fileSha(file)) return 'current';
  appendMark(bundleDir, id, e.result, 'restamp: same file, hash now ignores the authoring block');
  return 'restamped';
}
