#!/usr/bin/env node
// scope-guard - did a build touch only what its brief allowed, and did it keep every key of the shared JSON files? Harness-agnostic.
//
//   node tools/scope-guard.mjs snapshot <dir> --out <file> [--ignore build,_work,node_modules,.git]
//   node tools/scope-guard.mjs check <dir> --snap <file> --allow "lessons/les-07.json,questions/L07/**,simulations/L07/**" [--ignore ...]
// snapshot: md5 of every file under <dir> (minus the ignored folders) and the top-level keys of every .json file.
// check: lists NEW / CHANGED / DELETED files outside the --allow globs (* = within a folder, ** = any depth) and, for ANY changed .json
// file, top-level keys that disappeared (DROPPED KEYS: the manifest.json regeneration found by the P-139 audit). Exit 1 on either.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { parseArgs } from './sim-test/lib/args.mjs';

const A = parseArgs(process.argv.slice(2), { tool: 'scope-guard', file: import.meta.url, usage: 'node tools/scope-guard.mjs snapshot|check <dir> --out|--snap <file> [--allow a,b] [--ignore a,b]', val: ['out', 'snap', 'allow', 'ignore'] });
const [mode, dir] = A.pos;
if (!['snapshot', 'check'].includes(mode) || !dir || !fs.existsSync(dir)) { console.error('scope-guard: usage: snapshot|check <dir> ...'); process.exit(2); }
const ignore = (A.val('ignore') || 'build,_work,node_modules,.git').split(',').filter(Boolean);
const rx = (g) => new RegExp('^' + g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\u0000/g, '.*') + '$');
const walk = (d, rel = '') => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
  const r = rel ? rel + '/' + e.name : e.name;
  if (e.isDirectory()) return ignore.includes(e.name) ? [] : walk(path.join(d, e.name), r);
  return e.isFile() ? [r] : [];
});
const keysOf = (f) => { try { const j = JSON.parse(fs.readFileSync(f, 'utf8')); return j && typeof j === 'object' && !Array.isArray(j) ? Object.keys(j) : null; } catch { return null; } };
const scan = () => Object.fromEntries(walk(dir).map((r) => {
  const f = path.join(dir, r), b = fs.readFileSync(f);
  return [r, { h: crypto.createHash('md5').update(b).digest('hex'), k: r.endsWith('.json') && b.length < 4e6 ? keysOf(f) : null }];
}));
if (mode === 'snapshot') {
  if (!A.val('out')) { console.error('scope-guard: --out needed'); process.exit(2); }
  const s = scan(); fs.writeFileSync(A.val('out'), JSON.stringify(s));
  console.log(`scope-guard: snapshot of ${Object.keys(s).length} files -> ${A.val('out')}`); process.exit(0);
}
if (!A.val('snap') || !fs.existsSync(A.val('snap'))) { console.error('scope-guard: --snap <file> needed'); process.exit(2); }
const before = JSON.parse(fs.readFileSync(A.val('snap'), 'utf8')), now = scan();
const allow = (A.val('allow') || '').split(',').filter(Boolean).map(rx);
const ok = (r) => allow.some((x) => x.test(r));
const out = []; let bad = 0;
for (const r of Object.keys(now)) {
  const b = before[r];
  if (!b) { if (!ok(r)) { out.push(`NEW      ${r}`); bad++; } continue; }
  if (b.h === now[r].h) continue;
  if (!ok(r)) { out.push(`CHANGED  ${r}`); bad++; }
  if (b.k && now[r].k) { const gone = b.k.filter((k) => !now[r].k.includes(k)); if (gone.length) { out.push(`DROPPED KEYS ${r}: ${gone.join(', ')}`); bad++; } }
}
for (const r of Object.keys(before)) if (!now[r] && !ok(r)) { out.push(`DELETED  ${r}`); bad++; }
console.log(`scope-guard ${dir}: ${bad ? bad + ' problem(s)' : 'clean'} (${Object.keys(now).length} files, allow ${allow.length} globs)`);
for (const l of out.slice(0, 28)) console.log(l);
if (out.length > 28) console.log(`... ${out.length - 28} more`);
process.exit(bad ? 1 : 0);
