// Approvable units of a bundle: lesson file, each blocks[] entry (block or question file) with its challenge, fork
// detours and explanation slides, module files with entry-check questions, bank and bank-question files. Shared by approve / unapprove / status / publish.
import fs from 'node:fs';
import path from 'node:path';

const readJ = (p) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; } };

export function listJson(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...listJson(p));
    else if (e.name.endsWith('.json')) out.push(p);
  }
  return out;
}

export function lessonCodeOf(file) { const m = /^les-(.+)\.json$/.exec(path.basename(file)); if (!m) return null; const s = m[1].toUpperCase(); return s[0] === 'C' ? s : `L${s}`; }

export function lessonFiles(B) { return listJson(path.join(B, 'lessons')).filter((f) => lessonCodeOf(f)); }

// Rider files that go with a unit (P-077): its explanation slides (explanationSlide as a string, .blockRef, or
// blocks[].blockRef), its challenge question, a detour's blocks[], and the riders of each of those, recursively.
const refsOf = (j) => {
  const x = j?.explanationSlide; const out = [];
  if (typeof x === 'string') out.push(x);
  if (x?.blockRef) out.push(x.blockRef);
  if (Array.isArray(x?.blocks)) out.push(...x.blocks.map((b) => b?.blockRef));
  if (typeof j?.challenge === 'string') out.push(j.challenge);
  if (typeof j?.episodeRef === 'string') out.push(j.episodeRef);
  if (/^detour@/.test(String(j?.type || '')) && Array.isArray(j.blocks)) out.push(...j.blocks.map((b) => b?.blockRef));
  return out.filter((r) => typeof r === 'string' && r.endsWith('.json'));
};
export function riderFiles(B, file, seen = new Set()) {
  const out = [];
  for (const r of refsOf(readJ(file))) {
    const f = path.join(B, r);
    if (seen.has(f) || !fs.existsSync(f)) continue;
    seen.add(f); out.push(f, ...riderFiles(B, f, seen));
  }
  return out;
}
// A lesson entry's own riders: entry.challenge and every entry.fork.paths detour file.
function entryRefs(b) {
  const out = [];
  if (typeof b?.challenge === 'string') out.push(b.challenge);
  for (const v of Object.values(b?.fork?.paths || {})) if (typeof v === 'string') out.push(v);
  return out.filter((r) => r.endsWith('.json'));
}
const withRiders = (B, files) => { const seen = new Set(files); const out = [...files]; for (const f of files) out.push(...riderFiles(B, f, seen)); return out; };

// Items of a lesson in slide order: { index, id, file, files: [item file + riders] }.
export function lessonItems(B, lessonFile) {
  const j = readJ(lessonFile);
  return (j?.blocks || []).map((b, index) => {
    const file = b.blockRef ? path.join(B, b.blockRef) : null;
    if (!file || !fs.existsSync(file)) return null;
    const own = [file, ...entryRefs(b).map((r) => path.join(B, r)).filter((f) => fs.existsSync(f))];
    return { index, id: path.basename(file, '.json'), file, files: [...new Set(withRiders(B, own))] };
  }).filter(Boolean);
}

// A module's own files: the module file plus its entryCheck.questions (and their riders).
export function moduleUnitFiles(B, moduleFile) {
  const qs = (readJ(moduleFile)?.entryCheck?.questions || []).filter((r) => typeof r === 'string').map((r) => path.join(B, r)).filter((f) => fs.existsSync(f));
  return withRiders(B, [moduleFile, ...qs]);
}

export function moduleFiles(B) { return listJson(path.join(B, 'modules')); }
export function bankFiles(B) { return [...listJson(path.join(B, 'banks')), ...listJson(path.join(B, 'questions', 'bank'))]; }

// A bank's own items (P-020): every question file its index lists, except a lesson question (one a lesson's blocks[]
// uses), plus each listed question's explanation slide files (explanationSlide.blockRef, a string, or blocks[].blockRef).
export function bankItemFiles(B, bankFile) {
  const lessonUsed = new Set(lessonFiles(B).flatMap((lf) => lessonItems(B, lf).map((it) => it.file)));
  const out = [];
  for (const e of readJ(bankFile)?.questions || []) {
    if (!e?.ref) continue;
    const qf = path.join(B, String(e.ref));
    if (!fs.existsSync(qf) || lessonUsed.has(qf)) continue;
    out.push(qf, ...riderFiles(B, qf));
  }
  return out;
}

export function statusOf(file) { return readJ(file)?.authoring?.status ?? null; }

// Resolve a scope to a de-duplicated file list. scope = { file | slide | lesson | module | bank | all }.
export function resolveScope(B, scope) {
  const files = new Set();
  const lessons = lessonFiles(B);
  const lessonFor = (code) => lessons.find((f) => lessonCodeOf(f) === code.toUpperCase());
  const addLesson = (lf) => { files.add(lf); for (const it of lessonItems(B, lf)) it.files.forEach((f) => files.add(f)); };
  if (scope.file) { const f = path.resolve(scope.file); files.add(f); riderFiles(B, f).forEach((r) => files.add(r)); }
  if (scope.slide) {
    const m = /^([LC][\dA-Z-]+?)S(\d+)$/i.exec(scope.slide);
    if (!m) throw new Error(`--slide wants L01S03 or C01S03 (lesson code + S + slide number), got "${scope.slide}"`);
    const lf = lessonFor(m[1]); if (!lf) throw new Error(`no lesson ${m[1]}`);
    const it = lessonItems(B, lf)[Number(m[2]) - 1];
    if (!it) throw new Error(`${m[1]} has no entry ${m[2]}`);
    it.files.forEach((f) => files.add(f));
  }
  if (scope.lesson) { const lf = lessonFor(scope.lesson); if (!lf) throw new Error(`no lesson ${scope.lesson}`); addLesson(lf); }
  if (scope.module) {
    const mf = moduleFiles(B).find((f) => readJ(f)?.id === scope.module || path.basename(f, '.json') === scope.module);
    if (!mf) throw new Error(`no module ${scope.module}`);
    moduleUnitFiles(B, mf).forEach((f) => files.add(f));
  }
  if (scope.bank) {
    const bf = bankFiles(B).filter((f) => readJ(f)?.id === scope.bank || path.basename(f, '.json') === scope.bank);
    if (!bf.length) throw new Error(`no bank ${scope.bank}`);
    bf.forEach((f) => { files.add(f); bankItemFiles(B, f).forEach((q) => files.add(q)); });
  }
  if (scope.all) {
    lessons.forEach(addLesson);
    moduleFiles(B).forEach((mf) => moduleUnitFiles(B, mf).forEach((f) => files.add(f)));
    bankFiles(B).forEach((f) => { files.add(f); riderFiles(B, f).forEach((r) => files.add(r)); bankItemFiles(B, f).forEach((q) => files.add(q)); });
  }
  return [...files].filter((f) => readJ(f));
}
