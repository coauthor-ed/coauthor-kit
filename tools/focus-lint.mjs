#!/usr/bin/env node
// focus-lint - Focus reading (no audio) readiness of slide prose. Needs no narration script.
//
//   node tools/focus-lint.mjs --bundle <id|dir> [L0N ...] [--full]
//   node tools/focus-lint.mjs --tree <dir> [--full] [--summary]     every bundle under <dir> (read only)
//
// Focus reads a slide's own prose one phrase at a time. A scene part lights when the prose has a
// <!-- CUE:focus.<id> --> anchor before the word that names it and the scene tags the part data-narr="<id>"
// (docs/narration.md 8c). A beat that points at the picture with neither stays at beat level.
// All findings are WARN (exit 0); counts per bundle on the last lines. A narrated lesson (narrationRef) is skipped:
// Focus reads its script there (narration-lint).
// WARN DEICTIC-NOCUE    a picture beat points ("look at", "here", "the red ball", "this arrow") with no CUE anchor;
//                       the scene has data-narr tags (or the picture is a figure/graph with item ids): cue the prose.
// WARN DEICTIC-UNTAGGED the same, and the scene tags no part: tag the parts first, then cue.
// WARN CUE-UNKNOWN      a prose focus/show id that is not a data-narr id of the scene, nor a figure/graph item.
//                       Ids built in template strings count: data-narr="opt-${o.id}" / "${key}-dial" match when the
//                       varying part is a string literal of the scene (a const id list); data-narr="${id}" alone
//                       matches any literal. Ids a shared cast the scene imports builds in kit narr() calls count
//                       too (narr(`bar-${i}`), `${o.ids ?? 'slot'}-${i}`: default literal, index part any number).
//                       An id only a template could build, but not from a literal, is
// WARN CUE-UNRESOLVED   (not CUE-UNKNOWN): it may be right; check it by eye or drive the scene.
// Rules: docs/narration.md 8a, 8c. Beat splitting is the engine's own splitSteps (tools/narration/vendor).
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from './sim-test/lib/args.mjs';
import { bundleFromArg } from './sim-test/lib/bundle.mjs';
import { lessonFiles, lessonCodeOf } from './operator/lib/units.mjs';
import { splitSteps } from './narration/vendor/splitSteps.js';

const USAGE = 'node tools/focus-lint.mjs --bundle <id|dir> [L0N ...] | --tree <dir> [--full] [--summary]';
const A = parseArgs(process.argv.slice(2), { tool: 'focus-lint', file: import.meta.url, usage: USAGE, val: ['bundle', 'tree'], bool: ['full', 'summary'] });
if (!A.val('bundle') && !A.val('tree')) { console.error(`usage: ${USAGE}`); process.exit(2); }

const readJ = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const en = (v) => (v && typeof v === 'object' ? v.en ?? '' : v ?? '');

// Pointing words only (no act verbs: Focus holds at each beat end, so "tap", "drag" need no cue).
// Picture nouns point with "the"; subject nouns (cell, area, line, point...) only with this/these/that/those
// or a colour/look word ("the red ball"), since "the cell" is usually the topic, not the screen.
const PIC = 'bars?|table|columns?|rows?|list|board|picture|drawing|image|photo|figure|lens|chart|graph|diagram|map|slider|handle|switch|dots?|arrows?|strip|register|chips?|cards?|scene|simulation|panel|labels?|buttons?|tabs?|markers?';
const SUBJ = 'ball|box|boxes|circles?|points?|shapes?|blocks?|cells?|regions?|areas?|parts?|layers?|lines?|curves?|axis|axes|marks?|tiles?|beads?|counters?|blobs?|tubes?|beakers?';
const POS = '(?:(?:first|second|third|last|left|right|top|bottom|empty|middle|big|small|tall|short) )?';
const DEICTIC = [
  /\b(?:look|looking) at\b/i, /\b(?:watch|notice)\b/i, /\bon (?:the )?screen\b/i, /\bhere\b/i,
  /\b(?:look|looking) (?:through|into|closely)\b/i,
  new RegExp(`\\b(?:the|this|these|that|those) ${POS}(?:${PIC})\\b`, 'i'),
  new RegExp(`\\b(?:this|these|that|those) ${POS}(?:${SUBJ})\\b`, 'i'),
  new RegExp(`\\bthe (?:red|blue|green|yellow|orange|purple|pink|grey|gray|black|white|brown|dark|light|bright|shaded|dotted|dashed|glowing|lit) (?:\\w+ )?(?:${PIC}|${SUBJ}|\\w+)\\b`, 'i'),
];
const CUE_RE = /<!--\s*CUE:([A-Za-z0-9_.+-]+)\s*-->/g;
const RESERVED = new Set(['focus.none', 'focus.rest', 'focus.all']);

const proseText = (md) => String(md ?? '').replace(/<!--[\s\S]*?-->/g, ' ').replace(/\$\$[\s\S]*?\$\$|\$[^$\n]*\$/g, ' ')
  .split('\n').filter((l) => !/^\s{0,3}#{1,6}\s/.test(l)).join(' ').replace(/!\[[^\]]*\]\([^)]*\)/g, ' ').replace(/[\s*_>|`]+/g, ' ').trim();

function collectIds(o, set = new Set()) {
  if (Array.isArray(o)) o.forEach((x) => collectIds(x, set));
  else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (k === 'id' && typeof v === 'string') set.add(v); else collectIds(v, set); }
  return set;
}

// Scene facts: does it tag parts (data-narr, SimNarration helpers), and which ids it names.
const sceneCache = new Map();
function sceneFacts(B, src) {
  const key = B + '|' + src;
  if (sceneCache.has(key)) return sceneCache.get(key);
  let facts = { found: false, tagged: false, tokens: new Set(), patterns: [] };
  const f = src.startsWith('/') ? null : path.join(B, src);
  if (f && fs.existsSync(f) && fs.statSync(f).isFile()) {
    const read = (p) => { try { return fs.readFileSync(p, 'utf8'); } catch { return ''; } };
    const s = read(f);
    const TAG = /data-narr(?![\w-])|\b(?:na|tagFirst|tagTop|tagEach|tagEl|tagLive)\s*\(|narrationFocus\s*\(|\bnarrParts\s*\(/;
    let tagged = TAG.test(s);
    const tokens = new Set();
    const patterns = [];   // data-narr values built in a template string: { re, text }
    // helper: a shared cast's generic data-narr="${esc(o.narr)}" takes its ids from the scene's literals, so only its
    // prefix/suffix patterns count; a bare ${...} pattern counts only in the scene file itself.
    const lits = (code, helper = false) => {
      for (const m of code.matchAll(/['"`]([A-Za-z0-9_-]+)['"`]/g)) tokens.add(m[1]);
      for (const m of code.matchAll(/data-narr\s*=\s*\\?["']([^"'$]*)/g)) m[1].split(/\s+/).filter(Boolean).forEach((x) => tokens.add(x));
      // data-narr="len-${b.key}" -> /^len-([A-Za-z0-9_-]+)$/ (each ${...} one id-ish part)
      for (const m of code.matchAll(/data-narr\s*=\s*\\?["']((?:[^"'$]|\$(?!\{))*\$\{[^"']*?)\\?["']/g)) {
        const parts = m[1].split(/\$\{(?:[^{}]|\{[^{}]*\})*\}/);
        if (parts.some((x) => /[\s{}]/.test(x)) || (helper && parts.every((x) => !x))) continue;
        const re = new RegExp('^' + parts.map((x) => x.replace(/[.*+?^$()|[\]\\]/g, '\\$&')).join('([A-Za-z0-9_-]+)') + '$');
        if (!patterns.some((q) => q.re.source === re.source)) patterns.push({ re, text: m[1] });
      }
      if (helper) castIds(code);
    };
    // P-095: a shared cast that builds ids in kit narr(id, svg) calls: narr('answer', ...), narr(`bar-${i}`, ...),
    // narr(s.narr ?? `${o.ids ?? 'slot'}-${i}`, ...). A `${x ?? 'lit'}` part is its default literal (or any scene
    // literal, for an ids: override); an index part (${i}, ${k}, ...) is any number.
    const INDEX = /^(i|j|k|n|ix|idx|index|row|col|r|c)$/;
    const castIds = (code) => {
      for (const call of code.matchAll(/\bnarr\s*\(([^;]*?)(?:,\s*(?:one|svg|body|tk|toks|wells|fly|card|pop|\w+\()|\))/g)) {
        for (const t of call[1].matchAll(/`([^`]*\$\{[^`]*)`/g)) {
          const segs = [...t[1].matchAll(/\$\{((?:[^{}]|\{[^{}]*\})*)\}/g)];
          if (!segs.length) continue;
          const lit = t[1].split(/\$\{(?:[^{}]|\{[^{}]*\})*\}/);
          if (lit.some((x) => /[^A-Za-z0-9_-]/.test(x))) continue;
          if (lit.every((x) => !x) && segs.length === 1) continue; // a bare ${...}: the caller's id, counted where it is written
          const esc = (x) => x.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
          for (const useDefault of [true, false]) {
            const num = [];
            let src = '^' + esc(lit[0]);
            segs.forEach((g, i) => {
              const dflt = /\?\?\s*['"]([A-Za-z0-9_-]+)['"]\s*$/.exec(g[1]);
              if (dflt && useDefault) src += esc(dflt[1]);
              else { src += '([A-Za-z0-9_-]+)'; num.push(INDEX.test(g[1].trim())); }
              src += esc(lit[i + 1]);
            });
            const re = new RegExp(src + '$');
            if (!patterns.some((q) => q.re.source === re.source)) patterns.push({ re, text: t[1], num });
          }
        }
      }
    };
    lits(s);
    for (const m of s.matchAll(/from\s+['"](\.{1,2}\/[^'"]+)['"]/g)) {
      const hs = read(path.resolve(path.dirname(f), m[1]));
      if (/data-narr(?![\w-])|\bnarr\s*\(/.test(hs)) { tagged = true; lits(hs, true); }
    }
    facts = { found: true, tagged, tokens, patterns };
  }
  sceneCache.set(key, facts);
  return facts;
}

function loadBlock(B, ref) {
  if (!ref.blockRef) return ref;
  const p = path.join(B, ref.blockRef);
  try { return readJ(p); } catch { return null; }
}
function blockProse(B, b) {
  let md = en(b.markdown);
  if (!md && b.markdownRef) { try { md = fs.readFileSync(path.join(B, b.markdownRef), 'utf8'); } catch { md = ''; } }
  return md;
}

function lintBundle(B, only) {
  const res = { bundle: path.basename(B), lessons: 0, narrated: 0, beats: 0, picBeats: 0, cued: 0, nocue: 0, untagged: 0, unknown: 0, lines: [] };
  const files = lessonFiles(B).filter((f) => !only.length || only.includes(lessonCodeOf(f)));
  for (const file of files) {
    let lesson; try { lesson = readJ(file); } catch { continue; }
    res.lessons++;
    const code = lessonCodeOf(file);
    // a narrated lesson: Focus reads its script (words and [[cues]]), not the prose: narration-lint's job
    if (lesson.narrationRef) { res.narrated++; continue; }
    (lesson.blocks || []).forEach((ref, si) => {
      const b = loadBlock(B, ref);
      if (!b || !/^content-block@/.test(b.type || '')) return;
      const md = blockProse(B, b);
      if (!md) return;
      const sim = typeof b.simulation?.src === 'string' ? b.simulation.src : null;
      const figIds = collectIds([b.figure, b.graph, b.diagram]);
      const hasPic = !!(sim || b.figure || b.graph || b.diagram);
      const facts = sim ? sceneFacts(B, sim) : null;
      const targets = (facts && (facts.tagged || !facts.found)) || figIds.size > 0;
      splitSteps(md).steps.forEach((st, bi) => {
        res.beats++;
        if (!hasPic) return;
        res.picBeats++;
        const key = `${code}S${String(si + 1).padStart(2, '0')} b${bi + 1}`;
        const cues = [...st.md.matchAll(CUE_RE)].map((m) => m[1]);
        if (cues.length) res.cued++;
        for (const id of cues) {
          if (RESERVED.has(id)) continue;
          const m = /^(focus|show)\.(.+)$/.exec(id);
          if (!m || !facts?.found) continue;
          // A template-built id resolves when its varying parts are literals of the scene; else it is unresolved, not unknown.
          const built = (x) => facts.patterns.some((q) => { const g = q.re.exec(x); return g && g.slice(1).every((v, i) => facts.tokens.has(v) || (q.num?.[i] && /^\d+$/.test(v))); });
          const bad = m[2].split('+').filter((x) => !facts.tokens.has(x) && !figIds.has(x) && !built(x));
          const maybe = bad.filter((x) => facts.patterns.some((q) => q.re.test(x)));
          const unknownIds = bad.filter((x) => !maybe.includes(x));
          if (unknownIds.length) { res.unknown++; res.lines.push(`WARN ${key} CUE-UNKNOWN ${id}: ${unknownIds.join(', ')} is not a data-narr id of ${sim}, nor a figure item`); }
          if (maybe.length) { res.unresolved = (res.unresolved || 0) + 1; res.lines.push(`WARN ${key} CUE-UNRESOLVED ${id}: ${maybe.join(', ')} could be built by ${sim}'s template data-narr ${facts.patterns.filter((q) => maybe.some((x) => q.re.test(x))).map((q) => `"${q.text}"`).join(', ')}, not from a literal: check by eye`); }
        }
        if (cues.length) return;
        const text = proseText(st.md);
        const hits = [...new Set(DEICTIC.map((re) => text.match(re)?.[0]).filter(Boolean))];
        if (!hits.length) return;
        if (targets) { res.nocue++; res.lines.push(`WARN ${key} DEICTIC-NOCUE "${hits.join('", "')}": add <!-- CUE:focus.<id> --> before the word that names the part`); }
        else { res.untagged++; res.lines.push(`WARN ${key} DEICTIC-UNTAGGED "${hits.join('", "')}": ${sim} tags no part; tag it data-narr="<id>", then cue the prose`); }
      });
    });
  }
  return res;
}

function bundlesUnder(dir) {
  const out = [];
  const walk = (d, depth) => {
    if (depth > 5) return;
    let ents; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    if (ents.some((e) => e.isDirectory() && e.name === 'lessons') && ents.some((e) => ['manifest.json', 'bundle.json', 'blocks'].includes(e.name))) { out.push(d); return; }
    for (const e of ents) if (e.isDirectory() && !/^(\.|node_modules$)/.test(e.name)) walk(path.join(d, e.name), depth + 1);
  };
  walk(path.resolve(dir), 0);
  return out.sort();
}

const bundles = A.val('tree') ? bundlesUnder(A.val('tree')) : [bundleFromArg(A.val('bundle'))];
const only = A.pos.map((x) => x.toUpperCase());
const results = bundles.map((B) => lintBundle(B, only));
const lines = [];
if (!A.has('summary')) for (const r of results) for (const l of r.lines) lines.push(results.length > 1 ? `${r.bundle} ${l}` : l);
const cap = A.has('full') ? lines.length : 100;
lines.slice(0, cap).forEach((l) => console.log(l));
if (lines.length > cap) console.log(`note: ${lines.length - cap} more lines hidden (--full shows all)`);
let t = { lessons: 0, narrated: 0, picBeats: 0, cued: 0, nocue: 0, untagged: 0, unknown: 0, unresolved: 0 };
for (const r of results) {
  console.log(`focus-lint: ${r.bundle}: ${r.lessons} lessons${r.narrated ? ` (${r.narrated} narrated, skipped)` : ''}, ${r.picBeats} picture beats, ${r.cued} cued, WARN ${r.nocue} DEICTIC-NOCUE, ${r.untagged} DEICTIC-UNTAGGED, ${r.unknown} CUE-UNKNOWN${r.unresolved ? `, ${r.unresolved} CUE-UNRESOLVED` : ''}`);
  for (const k of Object.keys(t)) t[k] += r[k] || 0;
}
if (results.length > 1) console.log(`focus-lint: total ${results.length} bundles, ${t.lessons} lessons (${t.narrated} narrated, skipped), ${t.picBeats} picture beats, ${t.cued} cued, WARN ${t.nocue} DEICTIC-NOCUE, ${t.untagged} DEICTIC-UNTAGGED, ${t.unknown} CUE-UNKNOWN${t.unresolved ? `, ${t.unresolved} CUE-UNRESOLVED` : ''}`);
process.exit(0);
