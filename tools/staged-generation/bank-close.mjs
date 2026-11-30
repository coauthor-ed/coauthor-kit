#!/usr/bin/env node
// bank-close - Stage B5 of the bank track: a script, not an agent. OPERATOR ONLY (approval is an operator act).
//
//   node tools/staged-generation/bank-close.mjs --bundle <id|dir>                      gates only; ends "READY TO APPROVE" or FAIL
//   node tools/staged-generation/bank-close.mjs --bundle <id|dir> --approve-by "<who>" gates, then approve + register + app check + log
//   node tools/staged-generation/bank-close.mjs --bundle <id|dir> --pick [--n 20]       Stage B4's sample: 20 ids, one line
//   options: --ports 10600-10699 (app check; 9040 is always skipped)  --engine-dir <coauthor checkout>  --no-app-check
//          --no-engine "<why>"  gate 3 may pass without the engine math core (logged in the B5 section; default: a missing core FAILs gate 3)
//
// Gates (all must pass before anything is approved):
//   1 verify      blind-solve verified --bank: every bank question marked at its current hash
//   2 bank-lint   whole bank: FAIL 0 (WARN lines are listed in the log section; a new bank also FAILs explanation-missing)
//   (before the gates, one `coverage:` line: hints, feedback, wrongValues, misconception, mistakeId, explanation, slides)
//   3 validate    questions/bank, explanations/bank, banks: 0 errors; mw-lint PASS (a new bank: mistake-id-missing FAILs) when the bank has math-workspace items,
//                 with the engine math core (not found or not loadable = FAIL; set COAUTHOR_ENGINE or --engine-dir)
//   4 after       bank-afterlesson: 0 items before their last idea (lesson spread is a bank-lint FAIL rule)
//   5 overlap     no lesson-overlap and no lesson-clone WARN (or FAIL), unless GENERATION-LOG.md names the id with "keep lesson-overlap"
//                 / "keep lesson-clone <id> <lesson-id>" (lesson-clone: a stem that is a lesson question with new numbers or a light reword, P-117)
// With --approve-by: tools/operator/approve.mjs --bank <id> --yes --by "<who>"; no ai-draft left in the bank's files;
// a static manifest.json gets "banks/<file>" in its banks array (other keys and their order unchanged; a kit bundle with
// bundle.json and no manifest.json lists banks/ by itself); then tools/bank-app-check.mjs (gates 7 + 9: items render at 390
// and 1280, one correct answer scores, the practice-test builder lists the bank and a test starts). All pass: the
// `## Stage B5 - Bank close` section goes to GENERATION-LOG.md via tools/log.mjs (that section marks the bank done for
// next.mjs). Metrics: courses/<bundle>/build/bank-run.json. Exit 0 = READY or CLOSED, 1 = a gate failed, 2 = usage.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from '../sim-test/lib/args.mjs';
import { bundleFromArg } from '../sim-test/lib/bundle.mjs';
import { writeBankRun } from './lib/bankRun.mjs';
import { readBankNotes } from './lib/bankNotes.mjs';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const USAGE = 'node tools/staged-generation/bank-close.mjs --bundle <id|dir> [--approve-by "<who>"] [--pick [--n 20]] [--ports a-b] [--engine-dir <dir>] [--no-engine "<why>"] [--no-app-check]';
const A = parseArgs(process.argv.slice(2), { tool: 'bank-close', file: import.meta.url, usage: USAGE, val: ['bundle', 'approve-by', 'ports', 'engine-dir', 'n', 'no-engine'], bool: ['no-app-check', 'pick'] });
const B = A.val('bundle') ? bundleFromArg(A.val('bundle')) : null;
if (!B) { console.error(`usage: ${USAGE}`); process.exit(2); }
// repo + bundle id for the orchestrate ledger: the folder above the nearest "courses" ancestor
const parts = path.resolve(B).split(path.sep);
const ci = parts.lastIndexOf('courses');
const REPO = ci > 0 ? parts.slice(0, ci).join(path.sep) : path.dirname(B);
const BID = ci > 0 ? parts.slice(ci + 1).join('/') : path.basename(B);
const readJ = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const listJson = (d) => (fs.existsSync(d) ? fs.readdirSync(d).filter((f) => f.endsWith('.json')).sort().map((f) => path.join(d, f)) : []);
const run = (args) => { const r = spawnSync(process.execPath, args, { cwd: KIT, encoding: 'utf8', maxBuffer: 64 << 20 }); return { code: r.status, out: `${r.stdout || ''}${r.stderr || ''}` }; };
const last = (s, re) => s.split('\n').filter((l) => (re ? re.test(l) : l.trim())).pop() || '';

const bankFiles = listJson(path.join(B, 'banks'));
if (bankFiles.length !== 1) { console.error(`bank-close: expected one bank index in ${path.join(B, 'banks')}, found ${bankFiles.length}`); process.exit(2); }
const BANK_F = bankFiles[0];
const BANK = readJ(BANK_F);
if (!BANK || !Array.isArray(BANK.questions)) { console.error(`bank-close: ${BANK_F} is not a question-bank index`); process.exit(2); }
const BANK_ID = BANK.id || path.basename(BANK_F, '.json');
const entries = BANK.questions.filter((e) => e && e.ref);
const itemOf = (e) => readJ(path.join(B, e.ref)) || {};
const MANIFEST = readJ(path.join(B, 'manifest.json'));
const SUBJECT = String(BANK.subject || MANIFEST?.subject || readJ(path.join(B, 'bundle.json'))?.subject || '');

// ---- --pick: Stage B4's fixed sample (deterministic: the same bank gives the same ids) ----
if (A.has('pick')) {
  const n = Number(A.val('n')) || 20;
  const hash = (s) => { let h = 2166136261; for (const c of `${BID}:${s}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };
  const rows = entries.map((e) => ({ id: path.basename(e.ref, '.json'), d: e.difficulty || itemOf(e).difficulty, type: String(e.type || itemOf(e).type || ''), after: e.afterLesson || e.topicId || '' }))
    .sort((a, b) => hash(a.id) - hash(b.id));
  const pick = new Set();
  rows.filter((r) => r.d === 'olympiad').forEach((r) => pick.add(r.id));
  rows.filter((r) => r.d === 'hard').slice(0, 5).forEach((r) => pick.add(r.id));
  if (/math|physic|chemi|biolog|science/i.test(SUBJECT)) rows.filter((r) => /^numeric-value/.test(r.type) && !pick.has(r.id)).slice(0, 5).forEach((r) => pick.add(r.id));
  // the rest: round-robin over lessons so every lesson is sampled
  const byL = new Map();
  for (const r of rows) if (!pick.has(r.id)) { if (!byL.has(r.after)) byL.set(r.after, []); byL.get(r.after).push(r.id); }
  for (let k = 0; pick.size < n && [...byL.values()].some((v) => v.length); k++) for (const v of byL.values()) if (v.length && pick.size < n) pick.add(v.shift());
  const order = new Map(entries.map((e, i) => [path.basename(e.ref, '.json'), i]));
  console.log([...pick].sort((a, b) => order.get(a) - order.get(b)).join(','));
  process.exit(0);
}

// ---- field coverage (P-114): one read-only line; the gates below fail only on the bank-lint / mw-lint FAIL rules ----
{
  const leaves = [];
  for (const e of entries) { const j = itemOf(e); if (/^comprehension-set/.test(String(j.type || '')) && Array.isArray(j.items)) { for (const it of j.items) if (it?.question) leaves.push({ j: it.question, parent: j }); } else leaves.push({ j, parent: null }); }
  const has = (v) => String((v && typeof v === 'object' ? v.en : v) ?? '').trim().length > 0;
  const pct = (n, d) => (d ? `${n}/${d}` : 'n/a');
  const mcq = leaves.filter((l) => /^mcq-single/.test(String(l.j.type || '')));
  const num = leaves.filter((l) => /^numeric-value/.test(String(l.j.type || '')));
  const mw = leaves.filter((l) => /^math-workspace/.test(String(l.j.type || '')));
  const hintable = leaves.filter((l) => !/^math-workspace/.test(String(l.j.type || '')));
  const wrongOpts = mcq.flatMap((l) => (l.j.options || []).filter((o) => o && o.id !== l.j.correctOptionId));
  const mistakes = mw.flatMap((l) => (l.j.parts || []).flatMap((p) => (Array.isArray(p.mistakes) ? p.mistakes : [])));
  const hard = entries.filter((e) => /^(hard|olympiad)$/.test(String(e.difficulty || itemOf(e).difficulty || '')));
  const hintsOf = (l) => [l.j, l.parent].some((x) => x && Array.isArray(x.hints) && x.hints.some(has));
  const { clones } = await import(pathToFileURL(path.join(KIT, 'validators', 'bank-clone.mjs')).href);
  const cloneN = clones(B, leaves.map((l, i) => ({ id: String(i), j: l.j }))).length;
  console.log(`coverage: hints ${pct(hintable.filter(hintsOf).length, hintable.length)}, mcq wrong-option feedback ${pct(wrongOpts.filter((o) => has(o.feedback)).length, wrongOpts.length)}, numeric wrongValues ${pct(num.filter((l) => Array.isArray(l.j.wrongValues) && l.j.wrongValues.length).length, num.length)}, mcq with misconception ${pct(mcq.filter((l) => (l.j.options || []).some((o) => o?.misconception)).length, mcq.length)}, mistakeId ${pct(mistakes.filter((m) => m?.mistakeId).length, mistakes.length)}, explanation ${pct(leaves.filter((l) => has(l.j.explanation) || (l.parent && has(l.parent.explanation))).length, leaves.length)}, explanationSlide on hard/olympiad ${pct(hard.filter((e) => itemOf(e).explanationSlide).length, hard.length)}, lesson-clone ${cloneN} flagged`);
}

// ---- gates 1-5 ----
const gates = [];
const gate = (g, pass, line) => { gates.push({ gate: g, pass, line: String(line).replace(/\s+/g, ' ').trim().slice(0, 300) }); console.log(`${pass ? 'PASS' : 'FAIL'} gate ${g}: ${String(line).trim().slice(0, 300)}`); };
{
  const r = run(['tools/blind-solve.mjs', 'verified', '--bundle', B, '--bank']);
  gate('1 verify', r.code === 0, last(r.out, /^(PASS|FAIL)/));
}
let lintOut = '';
let NO_ENGINE = '';
{
  const r = run(['validators/bank-lint.mjs', '--bundle', B, '--verbose']);
  lintOut = r.out;
  gate('2 bank-lint', r.code === 0 && /^BANK-LINT: PASS/m.test(r.out), last(r.out, /^BANK-LINT:/) || last(r.out));
}
{
  const files = [...listJson(path.join(B, 'questions', 'bank')), ...listJson(path.join(B, 'explanations', 'bank')), BANK_F];
  const r = run(['validators/validate.mjs', ...files]);
  const errs = r.out.split('\n').filter((l) => l.trim() && !/^ok\b/.test(l));
  const hasMw = entries.some((e) => /^math-workspace|^comprehension-set/.test(String(e.type || '')) && JSON.stringify(itemOf(e)).includes('math-workspace'));
  const noEngineWhy = A.has('no-engine') ? String(A.val('no-engine') || '').trim() : '';
  if (A.has('no-engine') && noEngineWhy.length < 10) { console.error('bank-close: --no-engine needs a reason of at least 10 characters'); process.exit(2); }
  const mw = hasMw ? run(['validators/mw-lint.mjs', '--bundle', B, ...(A.val('engine-dir') ? ['--engine', A.val('engine-dir')] : []), ...(noEngineWhy ? [] : ['--require-engine'])]) : null;
  const engineFail = mw && /^FAIL engine-missing/m.test(mw.out);
  if (mw && noEngineWhy) NO_ENGINE = `${noEngineWhy}${/^note: .*(not found|skipped|failed)/m.test(mw.out) ? ' (core rules skipped)' : ' (engine was found anyway)'}`;
  gate('3 validate', r.code === 0 && (!mw || mw.code === 0), `validate ${files.length} file(s): ${r.code === 0 ? 'ok' : `${errs.length} problem line(s): ${errs.slice(0, 2).join(' | ')}`}${mw ? `; ${engineFail ? `${last(mw.out, /^FAIL engine-missing/)} (bank-close: --engine-dir <coauthor checkout> or COAUTHOR_ENGINE; or --no-engine "<why>")` : last(mw.out, /^MW-LINT:/)}` : '; no math-workspace items'}${NO_ENGINE ? `; engine rules overridden by --no-engine: ${NO_ENGINE}` : ''}`);
}
{
  const r = run(['tools/bank-afterlesson.mjs', '--bundle', B]);
  const l = last(r.out, /item\(s\);/);
  const early = Number((/; (\d+) with a term/.exec(l) || [])[1] || 0);
  gate('4 after', r.code === 0 && !!l && early === 0, l || last(r.out));
}
{
  const logText = fs.existsSync(path.join(B, 'GENERATION-LOG.md')) ? fs.readFileSync(path.join(B, 'GENERATION-LOG.md'), 'utf8') : '';
  // one rule at a time: the ids on its WARN and FAIL lines (bank-lint ran --verbose, so every id is listed), minus the ids with a keep line
  const unkeptOf = (rule) => {
    const lines = lintOut.split('\n').filter((l) => new RegExp(`^(?:WARN|FAIL) ${rule}\\b`).test(l));
    const flagged = [...new Set(lines.flatMap((l) => [...l.matchAll(/\b(q-[\w-]+)(?:#[\w-]+)? \(/g)].map((m) => m[1])))];
    const kept = (id) => new RegExp(`keep ${rule}[^\\n]*(?<![\\w-])${id}(?![\\w-])|(?<![\\w-])${id}(?![\\w-])[^\\n]*keep ${rule}`, 'i').test(logText);
    return { flagged, unkept: flagged.filter((id) => !kept(id)) };
  };
  const ov = unkeptOf('lesson-overlap'), cl = unkeptOf('lesson-clone');
  const part = (r, x) => (x.flagged.length ? `${x.flagged.length} ${r} WARN, ${x.unkept.length} without a "keep ${r}" log line${x.unkept.length ? `: ${x.unkept.slice(0, 6).join(' ')}` : ''}` : `0 ${r} WARN`);
  gate('5 overlap', ov.unkept.length === 0 && cl.unkept.length === 0, `${part('lesson-overlap', ov)}; ${part('lesson-clone', cl)}`);
}

const prevRun = readJ(path.join(B, 'build', 'bank-run.json'));
const firstRun = prevRun?.close?.firstRun || Object.fromEntries(gates.map((g) => [g.gate, g.pass ? 'pass' : 'fail']));
const closeRec = (extra = {}) => ({ at: new Date().toISOString(), gates, firstRun, ...extra });
const failed = gates.filter((g) => !g.pass);
if (failed.length) {
  writeBankRun(REPO, BID, closeRec({ result: 'fail' }));
  console.log(`BANK-CLOSE: FAIL ${failed.map((g) => g.gate).join(', ')} - fix (or re-run the stage that owns it), then run this again`);
  process.exit(1);
}
const by = String(A.val('approve-by') || '').trim();
if (!by) {
  writeBankRun(REPO, BID, closeRec({ result: 'ready' }));
  console.log(`BANK-CLOSE: READY TO APPROVE ${BANK_ID} (${entries.length} items, gates 1-5 pass). The operator approves: node tools/staged-generation/bank-close.mjs --bundle ${A.val('bundle')} --approve-by "<who>"`);
  process.exit(0);
}

// ---- approve + register ----
{
  const r = run(['tools/operator/approve.mjs', '--bundle', B, '--bank', BANK_ID, '--by', by, '--yes', '--via-bank-close']);
  console.log(last(r.out, /^done:|^approve /) || last(r.out));
  if (r.code !== 0) { console.log(`BANK-CLOSE: FAIL approve.mjs exit ${r.code}: ${last(r.out)}`); process.exit(1); }
}
const approvedLine = (() => {
  const files = [BANK_F, ...entries.map((e) => path.join(B, e.ref))];
  for (const e of entries) { const x = itemOf(e).explanationSlide; const ref = typeof x === 'string' ? x : x?.ref || x?.blockRef; if (ref && /\.json$/.test(ref)) files.push(path.join(B, ref)); }
  const draft = files.filter((f) => fs.existsSync(f) && /"ai-draft"/.test(fs.readFileSync(f, 'utf8')));
  return { files: files.filter((f) => fs.existsSync(f)).length, draft };
})();
if (approvedLine.draft.length) { console.log(`BANK-CLOSE: FAIL still ai-draft after approve: ${approvedLine.draft.map((f) => path.relative(B, f)).slice(0, 6).join(', ')}`); process.exit(1); }
let registered = 'generated (bundle.json bundle: manifest lists banks/ itself)';
if (MANIFEST) {
  const rel = `banks/${path.basename(BANK_F)}`;
  const raw = fs.readFileSync(path.join(B, 'manifest.json'), 'utf8');
  if (Array.isArray(MANIFEST.banks) && MANIFEST.banks.includes(rel)) registered = `manifest.json banks already lists ${rel}`;
  else {
    let m;
    if (Array.isArray(MANIFEST.banks)) m = { ...MANIFEST, banks: [...MANIFEST.banks, rel] };
    else { m = {}; for (const [k, v] of Object.entries(MANIFEST)) { m[k] = v; if (k === 'tests') m.banks = [rel]; } if (!m.banks) m.banks = [rel]; }
    const indent = /^\{\n( +)"/.exec(raw)?.[1].length || 2;
    fs.writeFileSync(path.join(B, 'manifest.json'), `${JSON.stringify(m, null, indent)}${raw.endsWith('\n') ? '\n' : ''}`);
    JSON.parse(fs.readFileSync(path.join(B, 'manifest.json'), 'utf8'));
    registered = `manifest.json banks += ${rel}`;
  }
}
console.log(`registered: ${registered}`);

// ---- app check (gates 7 + 9) ----
let appLine = 'skipped (--no-app-check)';
if (!A.has('no-app-check')) {
  const r = run(['tools/bank-app-check.mjs', '--bundle', B, ...(A.val('ports') ? ['--ports', A.val('ports')] : []), ...(A.val('engine-dir') ? ['--engine-dir', A.val('engine-dir')] : [])]);
  appLine = last(r.out, /^APP-CHECK:/) || `no APP-CHECK line (exit ${r.code}): ${last(r.out)}`;
  gate('7+9 app check', r.code === 0 && /^APP-CHECK: PASS/.test(appLine), appLine);
  if (r.code !== 0) {
    writeBankRun(REPO, BID, closeRec({ result: 'fail', approvedBy: by, registered }));
    console.log(`BANK-CLOSE: FAIL app check (approved and registered; fix and re-run: approval is idempotent). ${appLine}`);
    process.exit(1);
  }
}

// ---- log section (marks the bank done) ----
const count = (key) => { const m = {}; for (const e of entries) { const k = key(e) || '?'; m[k] = (m[k] || 0) + 1; } return Object.entries(m).map(([k, v]) => `${k} ${v}`).join(', '); };
const notes = readBankNotes(B);
const kitVersion = (() => { try { return fs.readFileSync(path.join(KIT, 'kit-version'), 'utf8').trim(); } catch { return '?'; } })();
const warnLines = lintOut.split('\n').filter((l) => /^WARN /.test(l)).map((l) => l.slice(0, 160));
const metrics = writeBankRun(REPO, BID, closeRec({ result: 'closed', approvedBy: by, registered, appCheck: appLine }));
const text = [
  `Bank ${BANK_ID}: ${entries.length} items (kit ${kitVersion})${notes?.size ? `, BANK-NOTES size ${notes.size.min}-${notes.size.max}` : ''}.`,
  `By lesson: ${count((e) => path.basename(String(e.afterLesson || ''), '.json'))}.`,
  `By type: ${count((e) => e.type)}.`,
  `By difficulty: ${count((e) => e.difficulty)}.`,
  ...gates.map((g) => `Gate ${g.gate}: ${g.pass ? 'PASS' : 'FAIL'} - ${g.line}`),
  warnLines.length ? `bank-lint WARN kept: ${warnLines.join(' | ')}` : 'bank-lint WARN: none',
  ...(NO_ENGINE ? [`Engine override (--no-engine): ${NO_ENGINE}. mw-lint core rules (model-not-full, mistake rules) did NOT run.`] : []),
  `App check: ${appLine}.`,
  `Gates first run: ${Object.entries(firstRun).map(([g, v]) => `${g} ${v}`).join(', ')}.`,
  `Approved by ${by}: ${approvedLine.files} file(s) human-approved, 0 ai-draft. Register: ${registered}.`,
  `Run: ${metrics ? `${metrics.units} unit(s), ${metrics.agents} agent(s), ${metrics.retries} retries; first-pass failures (units whose check failed or needed a re-run): ${Object.keys(metrics.firstPassFailures).length ? JSON.stringify(metrics.firstPassFailures) : 'none'}` : 'no ledger'} (build/bank-run.json).`,
].join('\n');
const lg = run(['tools/log.mjs', 'add', '--bundle', B, '--stage', 'B5 - Bank close', '--model', 'script (bank-close.mjs)', text]);
if (lg.code !== 0) { console.log(`BANK-CLOSE: FAIL log.mjs: ${last(lg.out)}`); process.exit(1); }
console.log(`BANK-CLOSE: CLOSED ${BANK_ID}: ${entries.length} items approved by ${by}, ${registered}; ${appLine}`);
