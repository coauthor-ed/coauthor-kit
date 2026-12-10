#!/usr/bin/env node
// build-bundles - join START-HERE.md, a stage's brief and the kit docs that brief names into ONE file per stage
// (Stage 3: per pass and per guide family), so an agent reads one file in one turn instead of 15-20 reads.
//
//   node tools/staged-generation/build-bundles.mjs            write briefs/bundles/*.md
//   node tools/staged-generation/build-bundles.mjs --check    exit 1 if any bundle is missing or stale (CI, pre-commit)
//   node tools/staged-generation/build-bundles.mjs --list     names, sizes in tokens (chars/4), no writing
//   [--repo <dir>]                                            the content-repo-template checkout (default: cwd)
// Optional repo-root profile.json {look, audience} picks the look card and an audience card (lib/profile.mjs); absent = quill + school.
// The mini-game doc follows the look (left out under plain); the CBSE descriptive-marks section follows the audience.
//
// The files are generated and committed (the template is copied into content repos): never edit them by hand,
// edit the sources and rebuild. Every bundle STARTS with START-HERE.md and the next sections come in a fixed,
// most-shared-first order, so bundles share a byte-identical prefix and a provider's prompt cache can hit across
// agents. Volatile things (the stub, scene-info, the slide prose, the course files) are never bundled.
// next.mjs --bundled-docs points each unit at its bundle (family from tools/staged-generation/lib/families.mjs).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readProfile } from './lib/profile.mjs';

const argv = process.argv.slice(2);
const flag = (n) => argv.includes(n);
const val = (n) => { const i = argv.indexOf(n); return i < 0 ? null : argv[i + 1]; };
const REPO = path.resolve(val('--repo') || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..'));
const OUT = path.join(REPO, 'briefs', 'bundles');
let PROFILE;
try { PROFILE = readProfile(REPO); } catch (e) { console.error(e.message); process.exit(2); }
const AUD = PROFILE.audienceCard ? [PROFILE.audienceCard] : [];
// Quill is the default look the bundles already assume; only another look adds its card to the stages that lack it.
const LK = PROFILE.look !== 'quill' ? [PROFILE.lookCard] : [];
// Games follow the look: the mini-game doc is left out under plain (read from disk if a lesson plans a game). The CBSE mark-band
// section of the descriptive doc follows the audience: dropped for a non-school bundle, its rubric mechanics stay.
const SCHOOL = PROFILE.audience === 'school';
const MINI_GAMES = PROFILE.look !== 'plain' ? ['docs/mini-games.md'] : [];
// Stage 1b plans games: the scene-code sections (Stage 3 reads them) stay out.
const MINI_GAMES_1B = PROFILE.look !== 'plain' ? [{ file: 'docs/mini-games.md', drop: ['Scene side', 'Phone layout'] }] : [];
const DESCRIPTIVE = SCHOOL ? ['docs/descriptive-questions-and-cbse-marks.md']
  : [{ doc: 'docs/descriptive-questions-and-cbse-marks.md', sections: ['Quality bar', '`level3`', '`mode`', 'Hard numerical', 'Math-heavy', 'Verify the rubric'] }];

// ---- the manifest -------------------------------------------------------------------------------------------
// A source is a file path (whole file) or { doc, sections: [..] } (what `node tools/doc-section.mjs doc ".."` prints).
const S = (doc, ...sections) => ({ doc, sections });
// X(file, { drop, keep, dropItems }): the whole file minus some sections (a section runs from its heading to the next
// heading of the same or a higher level; a query matches a heading that contains it, as doc-section does), except the
// sub-sections named in keep, minus thenDrop (applied last); dropItems { '<heading>': [n, ...] } also removes those numbered top-level items ("7. ...")
// from that section. Fence-aware. Used where a bundle needs most of a doc (the bank bundles, P-083).
const X = (file, o) => ({ file, ...o });
const SA = 'docs/simulation-authoring.md';
const DSK = 'docs/dom-scene-kit.md';
const HEAD = ['START-HERE.md'];
const S3 = 'briefs/stage3';
const R = 'briefs/reference';
// The look every Stage 3 pass draws or judges against: look-free rules + the profile's look card (packs/look/README.md;
// profile.json, default quill). An audience card (none for school) rides right after it.
const LOOK = ['docs/look-base.md', PROFILE.lookCard, ...AUD];
// look-rubric item 4 (glyph boxes) is the gotchas.md bullet word for word: cut where gotchas.md is in the same bundle.
const RUBRIC_G = X(`${R}/look-rubric.md`, { dropItems: { 'Questions, per beat': [4] } });

// Per guide family: the guide(s), the doc sections the guide tells the agent to read, whether the people/props add-ons ride
// along, and the slices of the guide a VERIFY pass needs (its Rules and Commands; it skips the kit API listing).
// svg carries geom.md whole plus the Rules of the data parts (chart.md, table.md; ~0.4K tokens, not their APIs or the time axis, to stay under
// ~24K; simulation-authoring 3.5 is left out: INDEX.md and kit-parts.md route the same shapes): a stub with Component: NumberLine / Chart / Chance / Venn / Table opens that guide from disk (svg.md says so).
// svg verify gets the Rules of every SvgScene component guide: it judges whichever the stub names.
const GC = 'Commands for this kind';
const SVG_DATA = [S(`${S3}/chart.md`, 'Rules'), S(`${S3}/table.md`, 'Rules')];
const SVG_RULES = [S(`${S3}/geom.md`, 'Rules'), S(`${S3}/numberline.md`, 'Rules'), S(`${S3}/chart.md`, 'Rules', 'Time axis'), S(`${S3}/table.md`, 'Rules'), S(`${S3}/chance.md`, 'Rules'), S(`${S3}/venn.md`, 'Rules')];
const HEAD_S3 = [X('START-HERE.md', { drop: ['0. Multi-part', '1. Open your brief', '4. Tools', 'Quota keys'] })];
const RULES_S3 = X(`${R}/scene-rules.md`, { drop: ['Narrated courses', 'People'] });
const BUILD_BRIEF_S3 = X('briefs/stage3-build.md', { drop: ['Read, in this order'] });
const KIT_PARTS_CANVAS = X(`${R}/kit-parts.md`, { drop: ['SVG and DOM parts'] });

const FAMILY = {
  canvas: { guides: [`${S3}/canvas.md`], docs: [S(SA, '3.4 Coming', '4.5 House')], addons: false, verify: [S(`${S3}/canvas.md`, 'Rules', GC)] },
  svg: { guides: [`${S3}/svg.md`, `${S3}/geom.md`, ...SVG_DATA], docs: [S(DSK, '5. Checks', '6. Do not')], addons: false, verify: [S(`${S3}/svg.md`, 'Rules', GC), ...SVG_RULES] },
  dom: { guides: [`${S3}/dom.md`], docs: [DSK, S(SA, '3.3 DOM'), S('docs/numericals.md', '2. A worked', '4. Affordance')], addons: false, verify: [S(`${S3}/dom.md`, 'Rules', GC)] },
  boards: { guides: [`${S3}/boards.md`], docs: [S(SA, '3.3 DOM', '3.5 Kit components')], addons: true, verify: [S(`${S3}/boards.md`, 'Rules', GC)] },
  game: { guides: [`${S3}/game.md`], docs: [S('docs/mini-games.md', 'Rounds')], addons: true, verify: [S(`${S3}/game.md`, 'Rules', GC)] },
  geo: { guides: [`${S3}/geo.md`], docs: [S(SA, '3.2 3D', '3.1 Maps')], addons: true, verify: [S(`${S3}/geo.md`, 'Rules')] },
};
const ADDONS = [`${S3}/people.md`, `${S3}/props.md`];

// ---- bank bundles (P-083): one per stage and subject family (lib/bankFamily.mjs: maths, english, general) -------------
// Each carries only what that stage + family needs: the operator page, B3's assembly section, the lesson-only hard rules
// and the other families' sections stay out; a type's detail section comes on demand (the claim / unit line names the
// doc-section call for the types in the batch: lib/bankFamily.mjs TYPE_DOCS). tools/staged-generation/bank-rule-check.mjs
// proves every bank rule still reaches its stage (in the bundle, or by a named doc-section call).
const QBG = 'docs/question-bank-generation.md';
const SKILL = '.agents/skills/content-authoring/SKILL.md';
// Hard rules a B2 writer needs: 0 web, 1 types, 2 {en} strings + prose siblings, 3 one file per question, 4 copyright,
// 5 ai-draft, 9 zero padding; 6 (validate) and 13 (difficulty, explanationSlide, olympiad calibration) are bank2 steps 2
// and 6 word for word. The rest are lesson-track (slides, sims, games, FIGURES writing, narration). B1 keeps 0, 4, 9, 13. "Before you write anything" is the unstaged reading list (a staged run skips it).
const AG_BANK = X('AGENTS.md', { drop: ['Before you write anything', 'What you don'], dropItems: { 'Hard rules': [6, 7, 8, 10, 11, 12, 13, 14, 15, 16, 17, 18] } });
const AG_PLAN = X('AGENTS.md', { drop: ['Before you write anything', 'What you don'], dropItems: { 'Hard rules': [1, 2, 3, 5, 6, 7, 8, 10, 11, 12, 14, 15, 16, 17, 18] } });
const OTHER = { maths: ['9. English'], english: ['10. Maths'], general: ['9. English', '10. Maths'] };
// START-HERE without the multi-part note, the stage routing table (the bundle IS the brief), the all-stage tools table
// (each bank brief names its own tools) and the teacher's quota line.
const HEAD_BANK = [X('START-HERE.md', { drop: ['0. Multi-part', '1. Open your brief', '4. Tools', 'Quota keys'] })];
// The maths card minus its lesson-only items (3 worked-example slides, 5 coaching voice, 6 practice as a game, 7 figures);
// B1 also drops the writing items (1 notation, 2 terms, 10 glossary, 11 thinking fields).
const CARD_B2 = X('packs/subject/mathematics/CARD.md', { dropItems: { 'Mathematics': [3, 5, 6, 7] } });
const CARD_B1 = X('packs/subject/mathematics/CARD.md', { dropItems: { 'Mathematics': [1, 2, 3, 5, 6, 7, 10, 11] } });
// Question-type detail sections each family leaves out of B2 (fetched on demand: the unit line names the doc-section call).
const TYPE_DROP = {
  maths: ['`assertion-reason@1`', '`semantic-descriptive@1`', '`semantic-descriptive@2`', '`comprehension-set@1`', '`fill-blank@2`', '`error-correction@1`'],
  english: ['Graphs: `plot-function@1`', 'Geometry figures'],
  general: ['`semantic-descriptive@2`', '`fill-blank@2`', '`error-correction@1`'],
};
const SKILL_B2 = (fam) => X(SKILL, { drop: ['Directory layout', 'Valid content types', 'Attaching a static image', 'Simulations that advance', 'When you need something', 'Self-check', 'Question banks (`question-bank@1`)'], keep: ['Question types'], thenDrop: TYPE_DROP[fam] });
function bankBundles() {
  const out = {};
  for (const fam of ['general', 'maths', 'english']) {
    const sfx = fam === 'general' ? '' : `-${fam}`;
    // B1 plans: source, plan rules, notes, practice tags, comprehension-set planning, the family's own section.
    out[`bank1${sfx}`] = [...HEAD_BANK, 'briefs/bank1-plan.md', ...AUD, AG_PLAN, ...(fam === 'maths' ? [CARD_B1] : []),
      X(QBG, { drop: ['Run a bank', '3. Write', '4. Explanation', '5. Assemble', '6. Validate', '7. Export', '8.1 Table', ...OTHER[fam]], keep: ['5.1 Practice'] })];
    // B2 writes: writing rules, explanation slides, practice tags, the family's section. Maths takes the shared-stimulus
    // section, the semantic-descriptive notes and the descriptive doc on demand (rare there); the others carry them.
    out[`bank2${sfx}`] = [...HEAD_BANK, 'briefs/bank2-questions.md', AG_BANK, ...(fam === 'maths' ? [CARD_B2] : []),
      X(QBG, { drop: ['Run a bank', '1. Source', '2. Plan', '5. Assemble', '6. Validate', '7. Export', ...(fam === 'maths' ? ['8. Shared'] : []), ...OTHER[fam]], keep: ['2.1 Stay', '2.5 Olympiad', '5.1 Practice'], thenDrop: fam === 'maths' ? ['`semantic-descriptive@1` in a bank'] : [] }),
      X('docs/voice-and-tone.md', { drop: ['Terse (avoid)', 'Warm (aim for)', 'Character speech', 'Audio narration'], dropItems: { Rules: [6, 7] } }), ...AUD,
      S('docs/pedagogy.md', 'Make hard words', 'Questions test understanding'),
      SKILL_B2(fam), ...(fam === 'maths' ? [] : DESCRIPTIVE), X('docs/copyright-and-sourcing.md', { drop: [...(fam === 'maths' ? ['`comprehension-set@1` passages'] : []), 'Verification pipeline'] })];
  }
  out['bank2-verify'] = [...HEAD_BANK, 'briefs/bank2-verify.md', ...AUD, S(QBG, '3.2 Never', '3.3 Wrap', '3.4 Quantitative', '8.1 Table')];
  out.bank3 = [...HEAD_BANK, 'briefs/bank3-assemble.md', ...AUD, S(QBG, 'Assemble'), 'examples/example-bank.json', 'examples/example-bank-multi-chapter.json'];
  out.bank4 = [...HEAD_BANK, 'briefs/bank4-check.md', ...AUD, S(QBG, '3.1 Grade', '3.4 Quantitative')];
  return out;
}

// Hard rules a Stage 2 writer needs: drop the unstaged reading list, Big jobs, "What you don't have", and rules already covered by START-HERE / Stage 3 / narration / guides.
const AG_STAGE2 = X('AGENTS.md', { drop: ['Before you write anything', 'Big jobs', 'What you don'], dropItems: { 'Hard rules': [0, 6, 8, 14, 16, 17, 18] } });
const SKILL_STAGE2 = X(SKILL, { drop: ['Question banks (`question-bank@1`)'] });
const KIT_PARTS_NON_CANVAS = X(`${R}/kit-parts.md`, { drop: ['Waves and Motion'] });

const BUNDLES = {
  stage1a: [...HEAD, 'briefs/stage1a-source-scan.md', ...AUD, S('docs/generation-playbook.md', '1. Read the source', 'Keep a running generation log'), 'examples/FIGURES.md'],
  stage1b: [...HEAD, 'briefs/stage1b-outline.md', 'docs/pedagogy.md', ...AUD, ...LK, S('docs/generation-playbook.md', '2. Draft'), `${R}/engine-capabilities.md`, ...MINI_GAMES_1B, S('docs/numericals.md', '3. Emphasis')],
  stage2: [...HEAD, 'briefs/stage2-lesson.md', AG_STAGE2, SKILL_STAGE2, 'docs/voice-and-tone.md', ...AUD, ...LK, 'docs/pedagogy.md',
    S('docs/generation-playbook.md', '3. Write the block', '4. Write the question', '5. Write the lesson'), S(SA, 'Static images per beat', 'smell', '4. Attaching'),
    'docs/figures.md', 'docs/numericals.md', `${R}/stub-format.md`, 'briefs/showcase/EXAMPLE-stub.md'],
  stage4: [...HEAD, 'briefs/stage4-module.md', ...AUD, ...LK, S('docs/generation-playbook.md', '6. Write the module', '7. Validate'), 'examples/example-module.json'],
  ...bankBundles(),
  // Stage 3: START-HERE, scene-rules, gotchas are the shared prefix of every pass (most shared first).
  // look: scene-rules only when an edit needs it (read from disk); verify: the rubric only when it looks (not Look: later).
  'stage3-look': [...HEAD, ...LOOK, `${R}/look-rubric.md`, 'briefs/stage3-look.md'],
  'stage3-sanity': [...HEAD, `${R}/scene-rules.md`, `${R}/gotchas.md`, ...AUD, 'briefs/stage3-sanity.md'],
  'stage3-arcade': [...HEAD, `${R}/scene-rules.md`, `${R}/gotchas.md`, ...LOOK, 'briefs/stage3-simulation.md', `${S3}/arcade.md`, 'docs/arcade-games.md', RUBRIC_G],
};
for (const [fam, f] of Object.entries(FAMILY)) {
  const kp = fam === 'canvas' ? KIT_PARTS_CANVAS : KIT_PARTS_NON_CANVAS;
  BUNDLES[`stage3-build-${fam}`] = [...HEAD_S3, RULES_S3, `${R}/gotchas.md`, ...LOOK, BUILD_BRIEF_S3, kp,
    'briefs/showcase/EXAMPLE-design-note.md', ...f.guides, ...(f.addons ? ADDONS : []), ...f.docs, S(`${R}/probe-cookbook.md`, 'Minimal probe template')];
  // One-run (--one-pass): build, verify and look in one session, so the build bundle plus the verify extras and the rubric.
  BUNDLES[`stage3-simulation-${fam}`] = [...HEAD_S3, RULES_S3, `${R}/gotchas.md`, ...LOOK, 'briefs/stage3-simulation.md', kp,
    'briefs/showcase/EXAMPLE-design-note.md', ...f.guides, ...(f.addons ? ADDONS : []), ...f.docs, `${R}/probe-cookbook.md`, RUBRIC_G];
  // Verify: compact shared Stage 3 prefix + verify brief + probe cookbook + family verify rules.
  BUNDLES[`stage3-verify-${fam}`] = [...HEAD_S3, RULES_S3, ...LOOK, 'briefs/stage3-verify.md', `${R}/probe-cookbook.md`, ...f.verify];
}

// ---- building -----------------------------------------------------------------------------------------------
const norm = (t) => t.replace(/\r\n?/g, '\n').split('\n').map((l) => l.replace(/[ \t]+$/, '')).join('\n').replace(/\n+$/, '\n');

function filtered(src) {
  const f = path.join(REPO, src.file);
  if (!fs.existsSync(f)) throw new Error(`missing source: ${src.file}`);
  const lines = norm(fs.readFileSync(f, 'utf8')).split('\n');
  let fence = false;
  const heads = [];
  lines.forEach((l, i) => { if (/^```/.test(l)) fence = !fence; const m = !fence && l.match(/^(#{1,6})\s+(.*)$/); if (m) heads.push({ i, level: m[1].length, text: m[2] }); });
  const endOf = (k) => { for (let j = k + 1; j < heads.length; j++) if (heads[j].level <= heads[k].level) return heads[j].i; return lines.length; };
  // an exact heading wins over the first heading that contains the query ("Rules" vs "Hard rules")
  const find = (q) => { const lq = q.toLowerCase(); let k = heads.findIndex((h) => h.text.toLowerCase() === lq); if (k < 0) k = heads.findIndex((h) => h.text.toLowerCase().includes(lq)); if (k < 0) throw new Error(`${src.file}: no heading contains "${q}"`); return k; };
  const gone = new Array(lines.length).fill(false);
  for (const q of src.drop || []) { const k = find(q); for (let i = heads[k].i; i < endOf(k); i++) gone[i] = true; }
  for (const q of src.keep || []) { const k = find(q); for (let i = heads[k].i; i < endOf(k); i++) gone[i] = false; }
  for (const q of src.thenDrop || []) { const k = find(q); for (let i = heads[k].i; i < endOf(k); i++) gone[i] = true; }
  for (const [q, nums] of Object.entries(src.dropItems || {})) {
    const k = find(q);
    const from = heads[k].i + 1, to = endOf(k);
    const starts = [];
    for (let i = from; i < to; i++) { const m = /^(\d+)\. /.exec(lines[i]); if (m) starts.push({ i, n: Number(m[1]) }); }
    starts.forEach((st, x) => { if (!nums.includes(st.n)) return; const end = x + 1 < starts.length ? starts[x + 1].i : to; for (let i = st.i; i < end; i++) gone[i] = true; });
    const missing = nums.filter((n) => !starts.some((st) => st.n === n));
    if (missing.length) throw new Error(`${src.file} "${q}": no numbered item(s) ${missing.join(', ')}`);
  }
  const text = lines.filter((l, i) => !gone[i]).join('\n').replace(/\n{3,}/g, '\n\n');
  const what = [...(src.drop || []).map((d) => `-"${d}"`), ...(src.keep || []).map((d) => `+"${d}"`), ...(src.thenDrop || []).map((d) => `-"${d}"`), ...Object.entries(src.dropItems || {}).map(([q, n]) => `-"${q}" items ${n.join(',')}`)].join(' ');
  // the section header says only "part"; the BUNDLE INFO trailer lists what was cut, once
  return { label: `FILE: ${src.file} (part)`, info: `${src.file} (part: ${what})`, text: norm(text) };
}

function sourceText(src) {
  if (src && src.file) return filtered(src);
  if (typeof src === 'string') {
    const f = path.join(REPO, src);
    if (!fs.existsSync(f)) throw new Error(`missing source: ${src}`);
    return { label: `FILE: ${src}`, text: norm(fs.readFileSync(f, 'utf8')) };
  }
  const out = execFileSync(process.execPath, [path.join(REPO, 'tools', 'doc-section.mjs'), src.doc, ...src.sections], { cwd: REPO, encoding: 'utf8' });
  return { label: `SECTION: ${src.doc} :: ${src.sections.map((s) => `"${s}"`).join(' ')}`, text: norm(out) };
}

function build(name, sources) {
  const parts = sources.map((s) => sourceText(s));
  const body = parts.map((p) => `=== ${p.label} ===\n${p.text}`).join('\n');
  const hash = crypto.createHash('sha256').update(body).digest('hex').slice(0, 16);
  const info = `\n=== BUNDLE INFO ===\nbundle ${name}, sha256 ${hash}. GENERATED by tools/staged-generation/build-bundles.mjs from:\n${parts.map((p) => `- ${p.info || p.label.replace(/^(FILE|SECTION): /, '')} (${p.text.length} chars)`).join('\n')}\nDo not edit: change the sources and rebuild. Everything above is the full text of those sources ("part": the sections and items listed here are cut, as your stage does not need them; a step that names one says how to fetch it); do not open them again.\n`;
  return body + info;
}

let stale = 0;
const STAMP = path.join(OUT, '.profile');
const stampText = JSON.stringify({ look: PROFILE.look, audience: PROFILE.audience }) + '\n';
const rows = [];
for (const [name, sources] of Object.entries(BUNDLES)) {
  const text = build(name, sources);
  const file = path.join(OUT, `${name}.md`);
  rows.push({ name, tokens: Math.round(text.length / 4) });
  if (flag('--list')) continue;
  const cur = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
  if (flag('--check')) { if (cur !== text) { stale += 1; console.error(`STALE: briefs/bundles/${name}.md`); } continue; }
  fs.mkdirSync(OUT, { recursive: true });
  if (cur !== text) fs.writeFileSync(file, text);
}
if (!flag('--check') && !flag('--list')) { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(STAMP, stampText); }
if (flag('--check')) {
  const had = fs.existsSync(STAMP) ? fs.readFileSync(STAMP, 'utf8') : null;
  if (had !== stampText) { stale += 1; console.error(`STALE: briefs/bundles/.profile is ${had ? had.trim() : 'missing'}, current profile is ${stampText.trim()}`); }
  // A bundle file with no manifest entry is also stale (a removed family or stage).
  const known = new Set(Object.keys(BUNDLES).map((n) => `${n}.md`));
  if (fs.existsSync(OUT)) for (const f of fs.readdirSync(OUT)) if (f.endsWith('.md') && !known.has(f)) { stale += 1; console.error(`STALE: briefs/bundles/${f} has no manifest entry`); }
  if (stale) { console.error(`${stale} bundle(s) out of date. Fix: node tools/staged-generation/build-bundles.mjs   (then commit the result)`); process.exit(1); }
  console.log(`bundles up to date (${rows.length})`);
} else {
  const big = rows.filter((r) => r.tokens > 24000);
  console.log(rows.map((r) => `${r.name.padEnd(26)} ~${(r.tokens / 1000).toFixed(1)}K tokens`).join('\n'));
  if (big.length) console.error(`note: over ~24K tokens (a read tool may truncate; the invocation tells the agent to read in chunks): ${big.map((r) => r.name).join(', ')}`);
  if (!flag('--list')) console.log(`wrote ${rows.length} bundles to briefs/bundles/`);
}
