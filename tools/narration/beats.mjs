// Beat extraction + speakable text for narration (shared by build-narration.py
// and check-narration.mjs, so both always agree on what a beat says).
//
// Splitting is NOT reimplemented: it imports the engine's own (vendored) splitSteps()
// from vendor/splitSteps.js (authored `<!-- STEP -->` sentinels, or
// the derived split when a block has none), so beats match the reader's Next
// clicks exactly. Pure node, no DOM, no extra dependency.
//
// CLI:  node beats.mjs <bundleDir> <lessonFile>   -> JSON array of beats on stdout
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const { splitSteps } = await import(pathToFileURL(resolve(HERE, './vendor/splitSteps.js')).href);

export const sha256 = (s) => createHash('sha256').update(s, 'utf8').digest('hex');

const CUE_RE = /<!--\s*CUE:\s*([A-Za-z0-9_.-]+)\s*-->/g;
const SAY_RE = /\[\[say:\s*([\s\S]*?)\]\]/gi;
const CUE_MARK = '\u0001';

/** Rough LaTeX -> words. Anything fancier: use a [[say: ...]] override. */
function speakMath(tex) {
  let t = tex;
  for (let i = 0; i < 4; i++) t = t.replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, ' $1 over $2 ');
  t = t.replace(/\\sqrt\s*\{([^{}]*)\}/g, ' square root of $1 ')
    .replace(/\^\s*\{?2\}?/g, ' squared ').replace(/\^\s*\{?3\}?/g, ' cubed ')
    .replace(/\^\s*\{([^{}]*)\}/g, ' to the power $1 ').replace(/\^(\w)/g, ' to the power $1 ')
    .replace(/_\s*\{([^{}]*)\}/g, ' $1 ').replace(/_(\w)/g, ' $1 ')
    .replace(/\\times|\\cdot/g, ' times ').replace(/\\div/g, ' divided by ')
    .replace(/\\leq?\b/g, ' is at most ').replace(/\\geq?\b/g, ' is at least ')
    .replace(/\\neq?\b/g, ' is not equal to ').replace(/\\approx/g, ' is about ')
    .replace(/\\pm/g, ' plus or minus ').replace(/\\%/g, ' percent ')
    .replace(/\\(left|right|text|mathrm|mathbf|operatorname)\b/g, ' ')
    .replace(/\\([A-Za-z]+)/g, ' $1 ')
    .replace(/=/g, ' equals ').replace(/\+/g, ' plus ').replace(/(\w)\s*-\s*(\w)/g, '$1 minus $2').replace(/</g, ' is less than ').replace(/>/g, ' is more than ')
    .replace(/[{}]/g, ' ');
  return t.replace(/\s+/g, ' ').trim();
}

/**
 * Markdown -> plain speakable text. Returns { text, cues:[{id,char}] }.
 * Rules: `[[say: x]]` overrides (all say-parts of a beat replace its text);
 * math -> words; images dropped; links -> label; emphasis/code/HTML dropped;
 * list items and table rows each end as their own sentence; headings are
 * dropped unless `headings: true`.
 */
export function speakable(md, { headings = false } = {}) {
  let s = String(md ?? '');
  const says = [...s.matchAll(SAY_RE)].map(m => m[1].trim()).filter(Boolean);
  if (says.length) s = says.join(' ');
  s = s.replace(CUE_RE, (_, id) => `${CUE_MARK}${id}${CUE_MARK}`)
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\$\$([\s\S]+?)\$\$/g, (_, t) => ` ${speakMath(t)} `)
    .replace(/\\\(([\s\S]+?)\\\)/g, (_, t) => ` ${speakMath(t)} `)
    .replace(/\\\[([\s\S]+?)\\\]/g, (_, t) => ` ${speakMath(t)} `)
    .replace(/(?<![\\\d])\$([^$\n]+?)\$/g, (_, t) => ` ${speakMath(t)} `)
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ');
  // headings are never spoken (D15): the slide title is shown, not read
  if (!headings) s = s.split('\n').filter(l => !/^\s{0,3}#{1,6}\s/.test(l)).join('\n');
  const lines = s.split('\n').map(l => l
    .replace(/^\s{0,3}#{1,6}\s+/, '')
    .replace(/^\s*>+\s?/, '')
    .replace(/^\s*(?:[-*+]|\d+[.)])\s+/, '')
    .replace(/^\s*\|?\s*:?-{2,}:?(\s*\|\s*:?-{2,}:?)*\s*\|?\s*$/, '')
    .replace(/^\s*[-_*]{3,}\s*$/, '')
    .replace(/\s*\|\s*/g, ', ').replace(/(,\s*){2,}/g, ', ').replace(/^,\s*|,\s*$/g, '')
    .replace(/(\*\*|__|\*|_|`|~~)/g, '')
    .trim()).filter(Boolean);
  // one sentence per line: add a full stop unless it already ends one
  let text = lines.map(l => (/[.!?:;,...]["')']?$|[?!]$/.test(l) ? l : l + '.')).join(' ');
  text = text.replace(/\s+/g, ' ').replace(/\s+([.,;:!?])/g, '$1').trim();
  // Walk the cleaned text, lifting cue marks out and recording their char offsets.
  const cues = [];
  let out = ''; let i = 0; const raw = text;
  while (i < raw.length) {
    if (raw[i] === CUE_MARK) {
      const j = raw.indexOf(CUE_MARK, i + 1);
      cues.push({ id: raw.slice(i + 1, j), char: out.length });
      i = j + 1;
    } else out += raw[i++];
  }
  return { text: out.replace(/\s+/g, ' ').trim(), cues };
}

const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));
const en = (v) => (v && typeof v === 'object' ? v.en ?? '' : v ?? '');

export const SCRIPT_FORMAT = 'coauthor-narration-script@1';
const CUE_MARK_RE = /\[\[([A-Za-z0-9_.+-]+)\]\]/g; // focus.a+b: several parts (spec W1 D29n)

/**
 * One script segment's `say` -> { text, cues }. `[[cue-id]]` marks are lifted out;
 * a cue's char offset is where the NEXT word starts (so the cue fires as that word
 * is spoken). Text is whitespace-normalised; headings/markdown are NOT parsed:
 * a script is already written to be spoken.
 */
export function scriptText(say) {
  let text = ''; const cues = [];
  const parts = String(say ?? '').split(CUE_MARK_RE); // [chunk, id, chunk, id, ...]
  parts.forEach((part, i) => {
    if (i % 2) { cues.push({ id: part, char: text.length }); return; }
    const chunk = part.replace(/\s+/g, ' ');
    text += text.endsWith(' ') || !text ? chunk.replace(/^ /, '') : chunk;
  });
  const lead = text.length - text.trimStart().length;
  text = text.trim();
  for (const c of cues) {
    c.char = Math.max(0, Math.min(text.length, c.char - lead));
    while (c.char < text.length && text[c.char] === ' ') c.char++;
  }
  return { text, cues };
}

/** Reads `<narrDir>/<lessonId>.script.json` if present (else null). */
export function loadScript(narrDir, lessonId) {
  const p = resolve(narrDir, `${lessonId}.script.json`);
  if (!existsSync(p)) return null;
  const sc = readJson(p);
  if (sc.format !== SCRIPT_FORMAT) throw new Error(`${p}: format must be ${SCRIPT_FORMAT}`);
  if (sc.voices != null) {
    // Q-43: [{ id, label, name, rate, pitch }], first = default; ids name audio folders and lexicon.<id>.json
    const ids = new Set();
    if (!Array.isArray(sc.voices) || !sc.voices.length) throw new Error(`${p}: voices must be a non-empty list`);
    for (const [i, v] of sc.voices.entries()) {
      if (!v?.id || !/^[A-Za-z0-9_-]+$/.test(v.id) || ids.has(v.id) || !v.name) throw new Error(`${p}: voices[${i}] needs a unique id ([A-Za-z0-9_-]) and a name`);
      ids.add(v.id);
    }
  }
  for (const [i, g] of (sc.segments ?? []).entries()) {
    if (!g.block || !g.step || (g.say != null && typeof g.say !== 'string')) throw new Error(`${p}: segments[${i}] needs block and step (say: a string, or left out to keep the slide text)`);
    if (g.await != null && !['answer', 'interact'].includes(g.await)) throw new Error(`${p}: segments[${i}].await must be answer or interact`);
    if (g.hint != null && (typeof g.hint !== 'string' || !g.hint.trim())) throw new Error(`${p}: segments[${i}].hint must be a non-empty string`);
    if (g.free != null && (typeof g.free !== 'boolean' || g.await !== 'interact')) throw new Error(`${p}: segments[${i}].free must be true/false, on an await interact beat`);
    if (g.closed != null && (typeof g.closed !== 'boolean' || g.await !== 'interact' || (g.closed && g.free))) throw new Error(`${p}: segments[${i}].closed must be true/false, on an await interact beat, not with free`);
    if (g.noScreenRef != null && (typeof g.noScreenRef !== 'string' || !g.noScreenRef.trim())) throw new Error(`${p}: segments[${i}].noScreenRef must be the reason (a non-empty string)`);
  }
  return sc;
}

/** Script segments of one block laid over its slide-text beats (see loadBeats). */
function mergeScript(blockBeats, id, script) {
  const mine = script.segments.filter((g) => g.block === id);
  if (!mine.length) return blockBeats;
  const res = blockBeats.slice();
  for (const g of mine) {
    const at = res.findIndex((x) => x.step === g.step);
    if (g.say == null) {
      // no say: keep the slide-text beat, only annotate it (await / hint / noScreenRef)
      if (at < 0) throw new Error(`script segment ${id}#${g.step} has no say and no slide-text beat to annotate`);
      const keep = { ...res[at] };
      if (g.await) keep.await = g.await;
      if (g.hint) keep.hint = g.hint.trim();
      if (g.free) keep.free = true;
      if (g.closed) keep.closed = true;
      if (g.noScreenRef) keep.noScreenRef = g.noScreenRef.trim();
      res[at] = keep;
      continue;
    }
    const { text, cues } = scriptText(g.say);
    if (!text) { if (at >= 0) res.splice(at, 1); continue; } // empty say = silent beat
    const beat = at >= 0 ? res[at].beat : (/^b(\d+)$/.test(g.step) ? +g.step.slice(1) : res.length + 1);
    const seg = { block: id, step: g.step, beat, kind: 'script', text, textHash: sha256(text), cues, source: 'script' };
    if (g.await) seg.await = g.await; else if (at >= 0 && res[at].await && g.step === 'prompt') seg.await = res[at].await;
    if (g.free) seg.free = true; // open exploration: only Done / Skip end the wait (Q-41)
    if (g.closed) seg.closed = true; // closed task: the scene's scene-interact-done continues (Q-90); else Done / Skip only
    if (g.hint) seg.hint = g.hint.trim(); // the "Your turn" line while an interact wait holds (spec W1 Q-41)
    if (g.noScreenRef) seg.noScreenRef = g.noScreenRef.trim(); // deictic-lint opt-out, with its reason (check-narration.mjs)
    if (at >= 0) res[at] = seg; else res.push(seg);
  }
  return res.sort((x, y) => x.beat - y.beat);
}

/**
 * Ordered beats of a lesson: [{block, step, beat, kind, text, textHash, cues, await?, source}]
 * A `<narrDir>/<lessonId>.script.json` (default narrDir = <bundle>/narration) replaces the
 * slide-text beat with the same {block, step}; blocks/steps it does not mention keep the
 * slide-text fallback. An empty `say` silences that beat. Also returns `voice` from the script.
 */
export function loadBeats(bundleDir, lessonFile, { narrDir, headings = false } = {}) {
  const bundle = resolve(bundleDir);
  const lesson = readJson(resolve(bundle, lessonFile));
  const lessonId = lesson.lessonId ?? lesson.id;
  const script = loadScript(narrDir ?? resolve(bundle, 'narration'), lessonId);
  const speakable_ = (md) => speakable(md, { headings });
  const out = [];
  const seenBlocks = new Set();
  for (const ref of lesson.blocks ?? []) {
    const blockStart = out.length;
    let b = ref;
    if (ref.blockRef) {
      const p = resolve(bundle, ref.blockRef);
      if (!existsSync(p)) throw new Error(`missing block file: ${ref.blockRef}`);
      b = readJson(p);
    }
    const id = b.id ?? ref.id;
    if (!id) continue;
    seenBlocks.add(id);
    const type = b.type ?? '';
    // prose of a block: inline field, else the sibling .md its *Ref points at (hydrateProseRefs.js)
    const prose = (field, refField) => {
      let md = en(b[field]);
      if (!md && b[refField]) md = readFileSync(resolve(bundle, b[refField]), 'utf8');
      return md;
    };
    // staged prose (content-block, poe-explain): one beat per reveal step
    const staged = (md) => {
      const { header, steps } = splitSteps(md);
      steps.forEach((st, i) => {
        // the pinned title is spoken at the start of beat 1 only when headings are on (default: never spoken)
        const src = headings && i === 0 && header ? `${header}\n\n${st.md}` : st.md;
        const { text, cues } = speakable_(src);
        if (text) out.push({ block: id, step: st.id || `b${i + 1}`, beat: i + 1, kind: 'prose', text, textHash: sha256(text), cues });
      });
    };
    // one-piece prose (not staged): a single beat b1
    const single = (md) => {
      const { text, cues } = speakable_(md);
      if (text) out.push({ block: id, step: 'b1', beat: 1, kind: 'prose', text, textHash: sha256(text), cues });
    };
    if (/^content-block@/.test(type)) staged(prose('markdown', 'markdownRef'));
    else if (/^poe-explain@/.test(type)) staged(prose('prompt', 'promptRef'));
    else if (/^poe-predict@/.test(type)) {
      // spoken prompt only: options, feedback and the verdict stay silent; pacer waits for the answer
      const { text } = speakable_(prose('prompt', 'promptRef'));
      if (text) out.push({ block: id, step: 'prompt', beat: 1, kind: 'question', text, textHash: sha256(text), cues: [], await: 'answer' });
    } else if (/^reflection@/.test(type)) single(prose('prompt', 'promptRef')); // viewpoints / saved note appear after the learner acts: silent
    else if (/^text-block@/.test(type)) single(en(b.markdown));
    else if (/^poe-observe-sim@/.test(type)) single(en(b.instructions)); // the only text it prints (prompt is not rendered)
    else if (/^mini-game@/.test(type)) single(en(b.objective)); // the goal line in the card head; verdicts and results stay silent
    else if (/^diagram-explore@/.test(type)) single('Tap a region on the diagram to learn more.'); // the block's only fixed text; region labels and descriptions are never spoken
    else if (b.stem) {
      // a question: spoken stem only (options are read on screen); pacer waits for the answer
      const { text } = speakable_(en(b.stem));
      if (text) out.push({ block: id, step: 'prompt', beat: 1, kind: 'question', text, textHash: sha256(text), cues: [], await: 'answer' });
    }
    if (script) out.push(...mergeScript(out.splice(blockStart), id, script));
  }
  const unknown = (script?.segments ?? []).filter((g) => !seenBlocks.has(g.block));
  if (unknown.length) throw new Error(`script names blocks not in the lesson: ${[...new Set(unknown.map((g) => g.block))].join(', ')}`);
  return { lessonId, beats: out, voice: script?.voice ?? null, voices: script?.voices ?? null, scripted: script ? script.segments.length : 0 };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [bundle, lessonFile] = process.argv.slice(2).filter(a => !a.startsWith('--'));
  if (!bundle || !lessonFile) { console.error('usage: node beats.mjs <bundleDir> <lessonFile>'); process.exit(2); }
  const flags = process.argv.slice(2).filter(a => a.startsWith('--'));
  const nd = process.argv.find(a => a.startsWith('--narr='))?.slice(7);
  process.stdout.write(JSON.stringify(loadBeats(bundle, lessonFile, { narrDir: nd, headings: flags.includes('--speak-headings') })));
}
