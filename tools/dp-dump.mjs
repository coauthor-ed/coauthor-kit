#!/usr/bin/env node
// dp-dump - every decision-problem@1 text filled at every world, so you can READ it (briefs/decision-problem.md, gate 1).
//
//   node tools/dp-dump.mjs --bundle <dir> --lesson <les-NN | path> [--out <dir>] [--tag now]
//   node tools/dp-dump.mjs <item.json> [--out <dir>]
//
// Worlds: item params, final (params + final.params), every whatIf lever value, every option proveWith world.
// Per world it runs the scene's static outcome(), fills every slot of ask, story, option result / contradiction /
// work (with the line's `when`), final part work and hints, stem and explanation, and checks:
//   FAIL  engine itemProblems (the dp-* lint rules), unfilled slot, NaN / undefined / null / Infinity / raw {{ in text,
//         a claim that is null for a non-dead option, a `when` key that is no outcome key, a scene that does not load.
//   WARN  label-words  an option label names the insight or the error ("both", "once", "twice", "wrong"...):
//                      a label says the move, the work lines carry the reasoning (P-140).
//         stem-long    more than 3 sentences before the first list of the stem (or of final.stem): scene 1-2 sentences, then the list.
//         stem-find    the stem carries its own ask ("Find (a) ..."): asks live in final.parts[].label, the plugin draws Find.
//         stem-symbols a "$X$ is the ..." / "In the working ..." sentence outside a "> **Symbols:**" note.
//         stem-slot-prose  a {{p.x}} in the scene sentences before the first list when a givens list exists: numbers live in the list.
//                      (stem-* check stem and final.stem; lines after the list are allowed.)  P-152
//         null-part    a final part's value is null in a world and the right option of its step shows no `when`
//                      line there: the learner sees "?" with no words. Write a regime line that says why.
// --out writes <out>/<item>-<tag>.json (all worlds) and <item>-<tag>.txt (the filled text, one block per world):
// read the .txt for the teaching check; grep it, never paste it whole.
// No item in the lesson: prints SKIP and exits 0. Exit 1 on any FAIL. Engine: --engine <dir>, $COAUTHOR_ENGINE,
// or a coauthor checkout next to or above the kit (same search as thinking-lint).
import fs from 'node:fs';
import path from 'node:path';
import { loadTeachQuill, loadSceneClass } from '../validators/thinking-lint.mjs';
import { bundleFromArg } from './sim-test/lib/bundle.mjs';

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const valued = new Set(['--bundle', '--lesson', '--out', '--tag', '--engine']);
const pos = args.filter((a, i) => !a.startsWith('--') && !valued.has(args[i - 1]));
const outDir = opt('--out');
const tag = opt('--tag') || 'now';
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const rd = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));

const { T, note } = await loadTeachQuill(opt('--engine') ? [opt('--engine')] : []);
const DP = T?.decisionPath;
if (!DP?.itemProblems || !DP?.fillSlots) { console.log(`FAIL engine decisionPath.js not found (${note || 'older engine'})`); process.exit(1); }

const items = [];
if (pos[0] && pos[0].endsWith('.json') && !opt('--lesson')) {
  items.push({ file: path.resolve(pos[0]), data: rd(pos[0]) });
} else {
  const bundleArg = opt('--bundle');
  const les = opt('--lesson') || pos[0];
  if (!bundleArg || !les) { console.error('usage: node tools/dp-dump.mjs --bundle <id|dir> --lesson <les-NN | path> [--out <dir>] | <item.json>'); process.exit(2); }
  const bundle = bundleFromArg(bundleArg);
  const lf = les.endsWith('.json') ? (path.isAbsolute(les) || fs.existsSync(les) ? les : path.join(bundle, les)) : path.join(bundle, 'lessons', `${les}.json`);
  const lesson = rd(lf);
  for (const b of lesson.blocks || []) {
    const ref = b.blockRef || b.ref;
    if (!ref) continue;
    const f = path.join(bundle, ref);
    try { const j = rd(f); if (/^decision-problem@/.test(String(j.type))) items.push({ file: f, data: j }); } catch { /* validate.mjs reports it */ }
  }
}
if (!items.length) { console.log('SKIP no decision-problem@1 item'); process.exit(0); }

const GIVEAWAY = /\b(both|once|twice|correct(ly)?|wrong(ly)?|mistakes?|forg[eo]t|properly|careful(ly)?|actual(ly)?|real(ly)?|true|trick)\b/i;
// P-152 stem shape. md = raw markdown of stem / final.stem; hasList = a givens list (bullet lines) or item.given exists.
const LIST_LINE = /^\s*[-*+]\s+\S/;
const FIND_RES = DP.FIND_RE || [/(^|\n)\s*(\*\*)?Find\b/, /\bFind \(a\)/];
const sentencesOf = (t) => t.replace(/\$[^$]*\$/g, ' M ').replace(/\{\{[^}]*\}\}/g, ' S ').split(/[.?!:](?:\s+|$)/).map((x) => x.trim()).filter((x) => x.length > 1);
function lintStem(id, where, md, hasGivenField) {
  if (!md || !String(md).trim()) return;
  const ls = String(md).split('\n');
  const firstList = ls.findIndex((l) => LIST_LINE.test(l));
  const hasList = hasGivenField || firstList >= 0;
  const prose = (firstList >= 0 ? ls.slice(0, firstList) : ls).filter((l) => !/^\s*>/.test(l)).join(' ');
  const n = sentencesOf(prose).length;
  if (n > 3) say('WARN', `${id} ${where}: stem-long: ${n} sentences before the first list: scene in 1-2 sentences, then one given per line`);
  if (FIND_RES.some((r) => r.test(md))) say('WARN', `${id} ${where}: stem-find: the stem carries its own ask: put each ask in final.parts[].label (the plugin draws Find)`);
  const noNote = ls.filter((l) => !/^\s*>/.test(l)).join('\n').replace(/\$[^$]*\$/g, (m) => m.replace(/./g, '_'));
  if (/\$[^$]+\$\s+(is|are) the\b/.test(ls.filter((l) => !/^\s*>/.test(l)).join('\n')) || /\bIn the working\b/.test(noNote)) say('WARN', `${id} ${where}: stem-symbols: symbol meanings sit in prose: move them to a "> **Symbols:**" note (or the symbols field)`);
  if (hasList && /\{\{\s*p\./.test(prose)) say('WARN', `${id} ${where}: stem-slot-prose: a {{p.x}} sits in the scene sentences: put the number in the givens list`);
}
let nFail = 0, nWarn = 0, nWorlds = 0;
const lines = [];
const say = (lvl, m) => { if (lvl === 'FAIL') nFail++; else nWarn++; if (lines.length < 20) lines.push(`${lvl} ${m}`); };

for (const { file, data: item } of items) {
  const id = item.id || path.basename(file);
  const sc = await loadSceneClass(item, T, file);
  if (!sc.cls) { say('FAIL', `${id}: scene did not load: ${sc.note}`); continue; }
  for (const p of DP.itemProblems(item, sc.cls, {})) say(/warn/i.test(p.level) ? 'WARN' : 'FAIL', `${id}: ${p.code}: ${p.msg}`);
  for (const s of item.steps || []) for (const o of s.options || []) {
    const m = DP.text(o.label).replace(/\$[^$]*\$/g, ' ').match(GIVEAWAY);
    if (m) say('WARN', `${id} ${s.id}/${o.id}: label-words "${m[0]}": say the move, not the insight or the error`);
  }
  lintStem(id, 'stem', DP.text(item.stem), Array.isArray(item.given) && item.given.length > 0);
  lintStem(id, 'final.stem', DP.text(item.final?.stem), false);
  const outcome = (q) => sc.cls.outcome(q);
  const out = (P) => DP.safeOutcome(outcome, P);
  const base = { ...(item.params || {}) };
  const worlds = [{ id: 'item', P: base }, { id: 'final', P: { ...base, ...(item.final?.params || {}) } }];
  for (const lv of item.whatIf?.levers || []) for (const v of lv.values || []) worlds.push({ id: `${lv.id}=${v}`, P: { ...base, [lv.param]: v }, lever: true });
  for (const s of item.steps || []) for (const o of s.options || []) if (isObj(o.proveWith)) worlds.push({ id: `prove:${s.id}/${o.id}`, P: { ...base, ...o.proveWith } });
  const keys = new Set();
  const whens = [];
  const dump = { item: id, scene: item.simulation?.src, worlds: [] };
  const txt = [`# ${id} (${item.simulation?.src || 'no scene'}): filled text at every world. Hidden lines (when false) are marked [hidden].`];
  for (const w of worlds) {
    nWorlds++;
    const truth = out(w.P);
    if (!truth) { say('FAIL', `${id} ${w.id}: outcome(params) returned nothing`); continue; }
    Object.keys(truth).forEach((k) => keys.add(k));
    const fill = (ctx, where, v) => {
      const r = DP.fillSlots(DP.text(v), ctx);
      if (r.missing.length) say('FAIL', `${id} ${w.id} ${where}: unfilled ${r.missing.join(' ')}`);
      if (/\bNaN\b|\bundefined\b|\bnull\b|Infinity/.test(r.text)) say('FAIL', `${id} ${w.id} ${where}: NaN/undefined/null in text`);
      if (/\{\{/.test(r.text)) say('FAIL', `${id} ${w.id} ${where}: raw braces`);
      return r.text;
    };
    const wd = { id: w.id, params: w.P, truth, steps: [] };
    txt.push('', `## world ${w.id}  params ${JSON.stringify(w.P)}`, `truth ${JSON.stringify(truth)}`);
    const tctx = { p: w.P, truth };
    if (w.id === 'final') txt.push(`final.stem: ${fill(tctx, 'final.stem', item.final?.stem)}`);
    else txt.push(`stem: ${fill(tctx, 'stem', item.stem)}`);
    for (const s of item.steps || []) {
      const sd = { step: s.id, ask: fill(tctx, `${s.id}.ask`, s.ask), options: {} };
      txt.push(`### ${s.id} ask: ${sd.ask}`);
      if (s.story) txt.push(`story: ${fill(tctx, `${s.id}.story`, s.story)}`);
      for (const o of s.options || []) {
        const ctx = DP.optionContext(item, outcome, s.id, o.id, w.P);
        if (ctx.claim && ctx.claim.dead) { sd.options[o.id] = { kind: o.kind, dead: ctx.claim.dead }; txt.push(`- [${o.kind}] ${o.id}: dead (${ctx.claim.dead})`); continue; }
        if (o.method && !ctx.claim) say('FAIL', `${id} ${w.id} ${s.id}/${o.id}: claim is null`);
        const od = { kind: o.kind, claim: ctx.claim, label: fill(ctx, `${s.id}/${o.id}.label`, o.label), result: fill(ctx, `${s.id}/${o.id}.result`, o.result), contradiction: fill(ctx, `${s.id}/${o.id}.contradiction`, o.contradiction), work: [] };
        txt.push(`- [${o.kind}] ${o.id}: ${od.label}`);
        for (const l of o.work || []) {
          if (isObj(l) && l.when) l.when.split('&').map((x) => x.trim().replace(/^!/, '')).filter(Boolean).forEach((k) => whens.push(`${s.id}/${o.id}|${k}`));
          const shown = DP.lineHolds(l, truth);
          const t = fill(ctx, `${s.id}/${o.id}.work`, l);
          od.work.push({ shown, text: t });
          txt.push(`    ${shown ? '' : '[hidden] '}${t}`);
        }
        if (od.result) txt.push(`    result: ${od.result}`);
        if (od.contradiction) txt.push(`    contradiction: ${od.contradiction}`);
        sd.options[o.id] = od;
      }
      wd.steps.push(sd);
    }
    const pctx = { p: w.P, truth, claim: truth };
    for (const part of item.final?.parts || []) {
      if (w.id === 'final') {
        for (const h of part.hints || []) txt.push(`part ${part.id} hint: ${fill(pctx, `part ${part.id}.hint`, h)}`);
        for (const l of part.work || []) txt.push(`part ${part.id} work: ${fill(pctx, `part ${part.id}.work`, l)}`);
      }
      const v = part.of ? truth[part.of] : undefined;
      if (v == null && part.of) {
        const step = (item.steps || []).find((x) => x.id === part.step);
        const right = step && (step.options || []).find((o) => o.kind === 'right');
        const regime = right && (right.work || []).some((l) => isObj(l) && l.when && DP.lineHolds(l, truth));
        if (w.id === 'item' || w.id === 'final') say('FAIL', `${id} ${w.id}: part ${part.id} (${part.of}) has no value`);
        else if (!regime) say('WARN', `${id} ${w.id}: null-part ${part.id} (${part.of}) is null and ${part.step || '?'}'s right option shows no when line: say why in words`);
      }
    }
    txt.push(`explanation: ${fill(pctx, 'explanation', item.explanation)}`);
    dump.worlds.push(wd);
  }
  for (const k of new Set(whens)) { const [where, key] = k.split('|'); if (!keys.has(key)) say('FAIL', `${id} ${where}: when key "${key}" is not an outcome key`); }
  if (outDir) {
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, `${id}-${tag}.json`), JSON.stringify(dump, null, 1));
    fs.writeFileSync(path.join(outDir, `${id}-${tag}.txt`), txt.join('\n') + '\n');
  }
}
const head = nFail ? 'FAIL' : nWarn ? 'WARN' : 'PASS';
console.log(`${head} dp-dump: ${items.length} item(s), ${nWorlds} worlds, ${nFail} fail, ${nWarn} warn${outDir ? `; read ${outDir}/<item>-${tag}.txt` : ''}`);
for (const l of lines) console.log('  ' + l);
process.exit(nFail ? 1 : 0);
