#!/usr/bin/env node
// Flag stale narration: beats whose current speakable text no longer matches
// the sidecar's textHash, beats with no audio yet, and orphaned segments.
// Also META (cue marks / await / hint differ from the script) and DEICTIC (a beat that points at the screen or
// asks the learner to act, with no cue and no await: spec W1 Q-41).
// usage: node check-narration.mjs <bundleDir> <lessonFile> [narrationDir] [--verbose]
// exit 0 = fresh, 1 = any problem found.
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadBeats } from './beats.mjs';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const { diffNarration } = await import(pathToFileURL(resolve(HERE, './vendor/narrationModel.js')).href);

const [bundle, lessonFile, nDir] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!bundle || !lessonFile) { console.error('usage: node check-narration.mjs <bundleDir> <lessonFile> [narrationDir]'); process.exit(2); }
const dir = resolve(nDir ?? resolve(bundle, 'narration'));
// a <lessonId>.script.json in the narration dir counts: its `say` text is the beat text, so editing the script makes the beat STALE
const { lessonId, beats, voices: scriptVoices } = loadBeats(bundle, lessonFile, { narrDir: dir });
const sidePath = resolve(dir, `${lessonId}.narration.json`);
if (!existsSync(sidePath)) { console.error(`no sidecar: ${sidePath}`); process.exit(1); }
const side = JSON.parse(readFileSync(sidePath, 'utf8'));
// The diff itself is shared with the engine (narrationModel.js diffNarration).
const problems = diffNarration(beats, side.segments);
const listed = new Set(problems.map(p => p.key));
for (const s of side.segments || []) {
  const k = `${s.block}#${s.step}`;
  if (!listed.has(k) && (!s.audio || !existsSync(resolve(dir, s.audio)))) problems.push({ kind: 'NO-AUDIO', key: k, seg: s });
}
// META: the words are unchanged but the cue marks, await, hint, free or closed differ from the script (the build refreshes them
// without new audio). Cue ids are compared in order; cue char offsets follow the text, so ids are enough.
const segBy = new Map((side.segments || []).map((s) => [`${s.block}#${s.step}`, s]));
for (const b of beats) {
  const k = `${b.block}#${b.step}`, s = segBy.get(k);
  if (!s || listed.has(k)) continue;
  const ids = (x) => (x.cues || []).map((c) => c.id).join(',');
  const diff = [];
  if (ids(b) !== ids(s)) diff.push(`cues ${ids(s) || '-'} -> ${ids(b) || '-'}`);
  if ((b.await || '') !== (s.await || '')) diff.push(`await ${s.await || '-'} -> ${b.await || '-'}`);
  if ((b.hint || '') !== (s.hint || '')) diff.push('hint');
  if (!!b.free !== !!s.free) diff.push('free');
  if (!!b.closed !== !!s.closed) diff.push('closed');
  if (diff.length) { problems.push({ kind: 'META', key: k, note: diff.join('; ') }); listed.add(k); }
}
// VOICES (Q-43): every voice the script lists must be in the sidecar, with audio for every beat, built from the
// same words and settings, and the same cue marks. The first voice is the segment's own top-level fields (checked above).
if (scriptVoices?.length > 1 || side.voices?.length > 1) {
  const want = (scriptVoices || []).map((v) => ({ rate: '-2%', pitch: '-2Hz', ...v }));
  const have = (side.voices || []).map((v) => v.id);
  if (want.length && want.map((v) => v.id).join(',') !== have.join(',')) {
    problems.push({ kind: 'VOICES', key: lessonId, note: `script voices ${want.map((v) => v.id).join(',')} but sidecar ${have.join(',') || '(one voice)'}: rebuild` });
  }
  const ids = want.length ? want : (side.voices || []);
  const beatBy = new Map(beats.map((b) => [`${b.block}#${b.step}`, b]));
  for (const s of side.segments || []) {
    const k = `${s.block}#${s.step}`, b = beatBy.get(k);
    if (!b || listed.has(k)) continue;
    ids.forEach((v, i) => {
      const r = i === 0 ? s : s.voices?.[v.id];
      if (!r?.audio) { problems.push({ kind: 'MISSING', key: k, note: `voice ${v.id}` }); return; }
      if (!existsSync(resolve(dir, r.audio))) { problems.push({ kind: 'NO-AUDIO', key: k, seg: r, note: `voice ${v.id}` }); return; }
      if (i > 0 && r.textHash !== b.textHash) { problems.push({ kind: 'STALE', key: k, note: `voice ${v.id}` }); return; }
      if (v.name && (r.voice !== v.name || r.rate !== v.rate || (r.pitch || '+0Hz') !== v.pitch)) { problems.push({ kind: 'STALE', key: k, note: `voice ${v.id}: settings changed` }); return; }
      const cid = (x) => (x.cues || []).map((c) => c.id).join(',');
      if (i > 0 && cid(r) !== cid(b)) problems.push({ kind: 'META', key: k, note: `voice ${v.id}: cues ${cid(r) || '-'} -> ${cid(b) || '-'}` });
    });
  }
}
// DEICTIC (spec W1, Q-41): a beat that points at something on screen or tells the learner to act must either
// drive it ([[cue]] marks: the scene does it in sync) or wait for it (await interact / answer). A presenter never
// talks past the screen. Opt out per beat with "noScreenRef": "<reason>" in the script.
const DEICTIC = [
  /\b(?:look|looking) at\b/i, /\b(?:tap|tapping|click|drag|dragging|flip|flipping|toggle|press)\b/i,
  /\b(?:pick|choose|select|try)\b/i, /\b(?:watch|notice)\b/i, /\bon (?:the )?screen\b/i, /\bhere (?:is|are)\b/i,
  /\b(?:look|looking) (?:through|into|closely)\b/i,
  /\b(?:the|this|these) (?:(?:first|second|third|last|left|right|top|bottom|empty) )?(?:bars?|table|columns?|rows?|list|board|picture|drawing|image|photo|figure|lens|chart|graph|diagram|map|slider|handle|switch|dots?|arrows?|strip|register|chips?|cards?|scene|simulation)\b/i,
];
const deictic = [];
for (const b of beats) {
  const hits = DEICTIC.map((re) => b.text.match(re)?.[0]).filter(Boolean);
  if (!hits.length || (b.cues || []).length || b.await) continue;
  const k = `${b.block}#${b.step}`;
  if (b.noScreenRef) { deictic.push({ kind: 'deictic-ok', key: k, note: `"${hits.join('", "')}" opted out: ${b.noScreenRef}` }); continue; }
  problems.push({ kind: 'DEICTIC', key: k, note: `"${hits.join('", "')}" with no cue and no await: add a [[cue]], await interact, or noScreenRef with a reason` });
}
if (process.argv.includes('--verbose')) for (const d of deictic) console.log(`ok       ${d.key} ${d.note}`);
for (const p of problems) console.log(`${p.kind.padEnd(8)} ${p.key}${p.kind === 'NO-AUDIO' ? ` (${p.seg.audio || 'none'})` : ''}${p.note ? `  ${p.note}` : ''}`);
const bad = problems.length;
console.log(bad ? `${bad} problem(s) in ${lessonId}` : `${lessonId}: ${beats.length} beats fresh`);
process.exit(bad ? 1 : 0);
