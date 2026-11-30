// blind-dp - decision-problem@1 for tools/blind-solve.mjs (P-136).
// blindText(item): what a blind solver may see: the stem, each step's story, ask and option labels (shuffled under
// letters), the final stem and parts, and the answer form. Never kind, misconception, methodMark, proveWith, work,
// result, contradiction, hints, whatIf, method, explanation or any outcome value. Slots fill from params only.
// gradeDp(item, outcomeFn, DP, answers): every answer against the scene's static outcome(): the right method per
// step, the value EVERY option's method gives for the step's part (claim = outcome({ ...params, method }), "dead"
// when the method cannot give one), the part values of the problem and of the final (new numbers).
// Answer keys: "<id>#<step>" label | "<id>#<step>:<label>" number or "dead" | "<id>#<part>" | "<id>#final.<part>".
// Numbers are in the part's unit; tolerance = the part's tol (absolute), at least 1e-6 relative.
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const en = (x) => (x && typeof x === 'object' ? x.en : x) ?? '';
const fill = (s, P) => String(en(s)).replace(/\{\{\s*([A-Za-z]+)\.([A-Za-z0-9_]+)\s*\}\}/g, (raw, ns, k) => (ns === 'p' && P[k] !== undefined ? String(P[k]) : '?'));

function seedOf(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function shuffled(arr, key) { const r = rng(seedOf(`blind-solve:${key}`)); const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

export const isDp = (j) => /^decision-problem@/.test(String(j?.type || ''));
const steps = (item) => (Array.isArray(item?.steps) ? item.steps.filter((s) => isObj(s) && s.id) : []);
const parts = (item) => (Array.isArray(item?.final?.parts) ? item.final.parts.filter((p) => isObj(p) && p.id) : []);
const opts = (s) => (Array.isArray(s?.options) ? s.options.filter((o) => isObj(o) && o.id) : []);
const partOfStep = (item, s) => parts(item).find((p) => p.step === s.id) || parts(item).find((p) => p.id === s.part) || null;
/** Shown order of one step's options: [option id] (A, B, C, ...). Deterministic, so grade needs no saved map. */
export const stepLabels = (item, s) => shuffled(opts(s).map((o) => o.id), `${item.id}#${s.id}`);
const unitOf = (p) => (p?.unit ? String(p.unit) : '');

const stripTags = (s) => String(s).replace(/<[^>]+>/g, '');
/**
 * The Find list (and, for option-3 items, the givens / assumption / symbols) that the plugin draws around the stem
 * (P-152): the stem no longer holds the asks. DP = the engine's decisionPath.js (findList, givensOf); without it a
 * plain fallback reads final.parts labels. [] lines when the stem already carries its own "Find".
 */
function stemExtras(item, P, DP) {
  const L = [];
  const given = Array.isArray(item.given) ? item.given.filter(isObj) : [];
  if (given.length) {
    L.push('Given:');
    const rows = DP?.givensOf ? DP.givensOf(item, 'first') : given.map((g) => ({ label: en(g.label), unit: g.unit || '', param: g.param, value: P[g.param], fixed: en(g.value) }));
    for (const r of rows) L.push(`  - ${stripTags(fill(r.label, P))}: ${r.param != null ? String(r.value) : stripTags(fill(r.fixed || '', P))}${r.unit ? ` ${stripTags(fill(r.unit, P))}` : ''}`);
  }
  if (item.assume) L.push(`Assume: ${fill(item.assume, P)}`);
  const find = DP?.findList ? DP.findList(item, null).map((r) => stripTags(r.label)) : (/(^|\n)\s*(\*\*)?Find\b|\bFind \(a\)/.test(String(en(item.stem))) ? [] : parts(item).map((p) => fill(p.label, P)));
  if (find.length) { L.push('Find:'); find.forEach((t) => L.push(`  ${t}`)); }
  const sym = Array.isArray(item.symbols) ? item.symbols.filter((x) => isObj(x) && x.sym) : [];
  if (sym.length) L.push(`Symbols: ${sym.map((x) => `${x.sym} ${fill(x.meaning, P)}`).join('; ')}`);
  return L;
}

/** The blind text of one decision problem (ASCII apart from what the author wrote). DP: engine decisionPath.js, optional. */
export function blindText(item, DP = null) {
  const P = isObj(item.params) ? item.params : {};
  const F = { ...P, ...(isObj(item.final?.params) ? item.final.params : {}) };
  const id = item.id;
  const L = [`${id}  [${item.type}]`];
  if (item.title) L.push(`Title: ${fill(item.title, P)}`);
  L.push(fill(item.stem, P));
  L.push(...stemExtras(item, P, DP), '');
  for (const s of steps(item)) {
    const p = partOfStep(item, s);
    L.push(`Step ${s.id}${p ? ` (part ${p.id})` : ''}`);
    if (s.story) L.push(`  ${fill(s.story, P)}`);
    if (s.ask) L.push(`  ${fill(s.ask, P)}`);
    const labels = stepLabels(item, s);
    labels.forEach((oid, i) => L.push(`  ${LETTERS[i]}) ${fill(opts(s).find((o) => o.id === oid).label, P)}`));
    L.push(`  answer "${id}#${s.id}": the label of the right method`);
    L.push(`  answer "${id}#${s.id}:<label>" for EVERY label ${labels.map((_, i) => LETTERS[i]).join(', ')}: the value that method gives${p ? ` for part ${p.id}${unitOf(p) ? ` in ${unitOf(p)}` : ''}` : ''}, or "dead" when it cannot give one`);
    L.push('');
  }
  const ps = parts(item);
  if (ps.length) {
    L.push('Part answers, this problem (the numbers above):');
    for (const p of ps) L.push(`  answer "${id}#${p.id}": ${fill(p.label, P) || p.id}, a number${unitOf(p) ? ` in ${unitOf(p)}` : ''}`);
    L.push('');
  }
  if (item.final) {
    L.push('Final (new numbers):');
    if (item.final.stem) L.push(fill(item.final.stem, F));
    for (const p of ps) L.push(`  answer "${id}#final.${p.id}": ${fill(p.label, F) || p.id}, a number${unitOf(p) ? ` in ${unitOf(p)}` : ''}`);
  }
  return L.join('\n');
}

/** Field names that must never reach the blind text (the P-135 solver saw them). */
export const HIDDEN_FIELDS = ['kind', 'misconception', 'methodMark', 'proveWith', 'work', 'result', 'contradiction', 'outcome'];

const num = (a) => { if (typeof a === 'number') return a; const m = /^\s*(-?\d+(?:\.\d+)?(?:e-?\d+)?)/i.exec(String(a ?? '')); return m ? Number(m[1]) : NaN; };
const near = (a, e, tol) => Number.isFinite(a) && Number.isFinite(e) && Math.abs(a - e) <= Math.max(Number(tol) || 0, Math.abs(e) * 1e-6, 1e-9);

/**
 * Every expected answer of one item, from outcome(). -> [{ key, want, tol, unit, what }]; want = label, number or "dead".
 * DP = the engine's decisionPath.js module (optionContext, safeOutcome, finalParams).
 */
export function dpKey(item, outcomeFn, DP) {
  const out = [];
  const id = item.id;
  const P = isObj(item.params) ? item.params : {};
  const truth = DP.safeOutcome(outcomeFn, { ...P }) || {};
  for (const s of steps(item)) {
    const p = partOfStep(item, s);
    const labels = stepLabels(item, s);
    const right = labels.map((oid, i) => [oid, LETTERS[i]]).filter(([oid]) => opts(s).find((o) => o.id === oid)?.kind === 'right').map(([, l]) => l);
    out.push({ key: `${id}#${s.id}`, want: right.join('/') || '?', what: `step ${s.id} method` });
    labels.forEach((oid, i) => {
      const ctx = DP.optionContext(item, outcomeFn, s.id, oid, P);
      const c = ctx?.claim;
      const want = isObj(c) && typeof c.dead === 'string' ? 'dead' : (isObj(c) && p ? Number(c[p.of]) : NaN);
      out.push({ key: `${id}#${s.id}:${LETTERS[i]}`, want, tol: p?.tol, unit: unitOf(p), what: `step ${s.id} option ${oid} claim${p ? ` (${p.of})` : ''}` });
    });
  }
  const FT = DP.safeOutcome(outcomeFn, DP.finalParams(item)) || {};
  for (const p of parts(item)) {
    out.push({ key: `${id}#${p.id}`, want: Number(truth[p.of]), tol: p.tol, unit: unitOf(p), what: `part ${p.id} (${p.of}), problem numbers` });
    if (item.final) out.push({ key: `${id}#final.${p.id}`, want: Number(FT[p.of]), tol: p.tol, unit: unitOf(p), what: `part ${p.id} (${p.of}), final numbers` });
  }
  return out;
}

/** -> { lines: [str], bad, missing, total } */
export function gradeDp(item, outcomeFn, DP, answers) {
  const lines = []; let bad = 0, missing = 0;
  const key = dpKey(item, outcomeFn, DP);
  for (const k of key) {
    if (!(k.key in answers)) { missing++; lines.push(`MISSING ${k.key} (${k.what})`); continue; }
    const a = answers[k.key];
    let ok;
    if (typeof k.want === 'string') ok = k.want === 'dead' ? /^dead$/i.test(String(a).trim()) : k.want.split('/').includes(String(a).trim().toUpperCase());
    else if (!Number.isFinite(k.want)) ok = false;
    else ok = near(num(a), k.want, k.tol);
    if (!ok) { bad++; lines.push(`MISMATCH ${k.key} (${k.what}): you answered ${JSON.stringify(a)}; outcome() says ${typeof k.want === 'number' ? `${k.want}${k.unit ? ` ${k.unit}` : ''}` : k.want}`); }
  }
  return { lines, bad, missing, total: key.length };
}
