#!/usr/bin/env node
// export-plugin-schemas - snapshot each question plugin's `static schema` into validators/plugin-schemas.json, so
// validate.mjs and bank-lint can check shapes in a course repo that has no engine (src/plugins/questions).
//
//   node tools/export-plugin-schemas.mjs [--engine <coauthor checkout>]          write the snapshot
//   node tools/export-plugin-schemas.mjs --check [--engine <dir>]                compare only; exit 1 when stale
//
// Engine: --engine, $COAUTHOR_ENGINE, $COAUTHOR_ENGINE_DIR, or a coauthor checkout next to or above the kit (as mw-lint).
// Not found: --check prints a note and exits 0 (a course repo cannot tell; the snapshot ships with the kit).
// How: the plugin is never imported (it imports lit and needs a DOM). The `static schema = { ... }` literal is cut out
// by brace matching (strings and comments skipped) and evaluated alone in an empty node:vm context. Also recorded per
// plugin: the data fields its source reads (`data.x`, `itemData.x`, `this._data.x`), so a key the plugin reads but its
// schema omits is not "unknown". Each entry keeps a sha1 of its plugin's .js files; --check compares those.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(KIT, 'validators', 'plugin-schemas.json');
const argv = process.argv.slice(2);
const CHECK = argv.includes('--check');
const ei = argv.indexOf('--engine');
const engineArg = ei >= 0 ? argv[ei + 1] : null;

function findEngine() {
  const c = [engineArg, process.env.COAUTHOR_ENGINE, process.env.COAUTHOR_ENGINE_DIR];
  for (const base of [KIT, process.cwd()]) for (let d = path.resolve(base), k = 0; k < 4; k++, d = path.dirname(d)) c.push(d, path.join(d, 'coauthor'));
  return [...new Set(c.filter(Boolean).map((d) => path.resolve(d)))].find((d) => fs.existsSync(path.join(d, 'src', 'plugins', 'questions')));
}

/** The text of the object literal after `static schema =`, brace matched; null when absent. */
export function cutSchema(src) {
  const m = /static\s+(?:get\s+schema\s*\(\s*\)\s*\{\s*return|schema\s*=)\s*\{/.exec(src);
  if (!m) return null;
  let i = m.index + m[0].length - 1, depth = 0;
  const start = i;
  for (; i < src.length; i++) {
    const ch = src[i], nx = src[i + 1];
    if (ch === '/' && nx === '/') { i = src.indexOf('\n', i); if (i < 0) return null; continue; }
    if (ch === '/' && nx === '*') { i = src.indexOf('*/', i + 2) + 1; if (i <= 0) return null; continue; }
    if (ch === '"' || ch === "'" || ch === '`') { const q = ch; for (i++; i < src.length && src[i] !== q; i++) if (src[i] === '\\') i++; continue; }
    if (ch === '{') depth++;
    else if (ch === '}' && --depth === 0) return src.slice(start, i + 1);
  }
  return null;
}

function readsOf(srcs) {
  const out = new Set();
  for (const s of srcs) for (const m of s.matchAll(/\b(?:data|itemData|_data|question)\??\.([A-Za-z_$][\w$]*)/g)) out.add(m[1]);
  return [...out].sort();
}

const engine = findEngine();
if (!engine) {
  console.log('note: engine not found (pass --engine <coauthor checkout> or set COAUTHOR_ENGINE): snapshot not checked');
  process.exit(0);
}
const PQ = path.join(engine, 'src', 'plugins', 'questions');
const types = {};
const problems = [];
for (const name of fs.readdirSync(PQ).sort()) {
  const pd = path.join(PQ, name);
  if (!fs.statSync(pd).isDirectory()) continue;
  for (const v of fs.readdirSync(pd).filter((x) => /^v\d+$/.test(x)).sort()) {
    const dir = path.join(pd, v);
    const idx = path.join(dir, 'index.js');
    if (!fs.existsSync(idx)) continue;
    const jsFiles = walk(dir).filter((f) => f.endsWith('.js') && !f.includes(`${path.sep}_dev${path.sep}`)).sort();
    const srcs = jsFiles.map((f) => fs.readFileSync(f, 'utf8'));
    const sha = crypto.createHash('sha1').update(srcs.join('\n')).digest('hex').slice(0, 12);
    const type = `${name}@${v.slice(1)}`;
    const lit = cutSchema(fs.readFileSync(idx, 'utf8'));
    let schema = null;
    if (lit) {
      try { schema = vm.runInNewContext(`(${lit})`, Object.create(null), { timeout: 500 }); } catch (e) { problems.push(`${type}: schema literal did not evaluate (${e.message})`); }
    }
    const ext = (/class\s+\w+\s+extends\s+([\w$]+(?:\([^)]*\))*)/.exec(srcs[jsFiles.indexOf(idx)] || '') || [])[1] || null;
    types[type] = { schema, reads: readsOf(srcs), extends: ext && /QuestionBase/.test(ext) ? 'QuestionBase' : ext && /MCQSingle/.test(ext) ? 'mcq-single@2' : null, sha, file: path.relative(engine, idx).split(path.sep).join('/') };
  }
}
function walk(d) { return fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])); }

if (CHECK) {
  let old = null;
  try { old = JSON.parse(fs.readFileSync(OUT, 'utf8')); } catch { /* none */ }
  if (!old) { console.log(`STALE: no snapshot at ${path.relative(process.cwd(), OUT)}: run node tools/export-plugin-schemas.mjs`); process.exit(1); }
  const diff = [];
  for (const [t, e] of Object.entries(types)) if (!old.types?.[t]) diff.push(`${t} new`); else if (old.types[t].sha !== e.sha) diff.push(`${t} changed`);
  for (const t of Object.keys(old.types || {})) if (!types[t]) diff.push(`${t} removed`);
  if (diff.length) { console.log(`STALE: plugin-schemas.json (${old.generated}) is older than the plugins: ${diff.join(', ')}; run node tools/export-plugin-schemas.mjs`); process.exit(1); }
  console.log(`plugin-schemas.json current (${old.generated}, ${Object.keys(types).length} plugin versions)`);
  process.exit(0);
}
for (const p of problems) console.log(`warn: ${p}`);
const snap = { note: 'Generated by tools/export-plugin-schemas.mjs from the engine question plugins. Do not hand-edit.', generated: new Date().toISOString().slice(0, 10), types };
fs.writeFileSync(OUT, `${JSON.stringify(snap, null, 1)}\n`);
console.log(`wrote ${path.relative(process.cwd(), OUT)}: ${Object.keys(types).length} plugin versions, ${Object.values(types).filter((e) => e.schema).length} with a static schema`);
