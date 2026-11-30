// Adapted from huashu-art-motion@64cb272 scripts/engine/lib/palettes.js (MIT, (c) 2026 alchaincyf)
// The luminance/contrast idea is huashu's (lines 27-30); our WCAG maths is color.mjs, the rest is original.
// contrast-lint - does every c.* colour a scene can use clear its contrast floor against the
// backgrounds it is drawn on, in BOTH themes? Static, no browser.
//
//   node tools/sim-test/contrast-lint.mjs [--palette]                 whole closed palette
//   node tools/sim-test/contrast-lint.mjs <scene> [--bundle <b>]      only the keys the scene uses
//   --look <id>   check that look's values (simulations-kit/src/core/looks/look-tokens.css, as the app paints them)
//
// Backgrounds: bgDeep (canvas), bgSurface and raised (cards). Floors: text roles (label,
// labelMuted, s1ink..s8ink) 4.5:1; graphic roles (everything else except track) 3:1 (WCAG 1.4.11).
// track is a recessed rail on purpose and is not checked. A scene mode also reads the scene's own
// COLOR_MAP extension entries and flags any key it uses that no map defines.
// SVG / DOM scenes paint with var(--sim-*) instead: a scene mode also collects every var(--sim-x) in the scene and
// the bundle files it imports (a shared cast), resolves SimUi's .sim-dom-root tokens (--sim-border -> its stroke
// colour) and the SimUi classes the scene names, and checks each colour token on the same backgrounds. Text floor
// for label / label-muted / *-ink and any token set as a CSS `color:`; a templated --sim-series-${n} counts as
// all 8. A scene with 0 checked pairs prints a NOTE, never a silent pass.
// WARN only; exit 1 on a usage error or an undefined key. check-scene may call contrastLint().
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { toRgb, contrastRatio } from './color.mjs';
import { KIT_SIMS, resolveTarget, describeMiss, bundleFromArg, stripComments } from './lib/bundle.mjs';
import { parseArgs } from './lib/args.mjs';

const THEME_CSS = path.join(KIT_SIMS, 'base', 'sim-theme.css');
const LOOK_CSS = path.join(KIT_SIMS, '..', 'core', 'looks', 'look-tokens.css');
const SIM_LOOK = path.join(KIT_SIMS, 'base', 'kit', 'SimLook.js');
const SIM_UI = path.join(KIT_SIMS, 'base', 'SimUi.js');
const BG_TOKENS = { bgDeep: '--sim-bg-deep', bgSurface: '--sim-bg-surface', raised: '--sim-surface-raised' };
// var() tokens that are backgrounds, settings, rails or tints by role: not checked (as SKIP for c.* keys).
const VAR_SKIP = /^--sim-(bg-|surface-raised|set-|track$|deep$|panel$|label-bg$|annot-tint$|font|space-|radius-|text-|lift$|card-pad$|border-width$|ink-on-|map-ocean$|map-land$|sky-|elev-|ice$|cytoplasm$|.*-glow$|.*-tint$)/;
const isTextVar = (t) => /^--sim-(label|label-muted|series-\d-ink)$/.test(t);
const BACKGROUNDS = ['bgDeep', 'bgSurface', 'raised'];
const TEXT_FLOOR = 4.5;
const GRAPHIC_FLOOR = 3;
// The setting tokens (set*) are the world behind a scene, backgrounds themselves: not checked either.
const SKIP = new Set([...BACKGROUNDS, 'track', 'fontBody', 'fontDisplay']);
const isSetting = (k) => /^set[A-Z]/.test(k);
// c is sometimes a point, a pixel or a canvas in older scenes: these names are never colour keys.
const NOT_COLOURS = /^(cx|cy|x|y|r|g|b|a|w|h|width|height|length|getContext|getContex)$/;
const isText = (k) => k === 'label' || k === 'labelMuted' || /^s\dink$/.test(k);

/** { dark: {--sim-x: '#hex'}, light: {...} } read straight out of sim-theme.css (var() chains resolved). With a look
 *  other than quill, its html[data-look] block then its [data-theme] twin go on top, as in the app. */
export function loadThemes(css = fs.readFileSync(THEME_CSS, 'utf8'), look = null) {
  const out = { dark: {}, light: {} };
  const decls = (body, t) => { for (const d of body.matchAll(/(--sim-[a-z0-9-]+)\s*:\s*([^;]+);/gi)) out[t][d[1]] = d[2].trim(); };
  for (const m of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    const sel = m[1].trim();
    if (/data-look=/.test(sel)) continue;
    const theme = /data-theme="light"/.test(sel) ? 'light' : (/data-theme="dark"|:root/.test(sel) ? 'dark' : null);
    if (!theme) continue;
    decls(m[2], theme);
  }
  if (look && look !== 'quill') {
    const lc = fs.existsSync(LOOK_CSS) ? fs.readFileSync(LOOK_CSS, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '') : '';
    const blocks = [...lc.matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => ({ sel: m[1].trim(), body: m[2] })).filter((b) => b.sel.includes(`data-look="${look}"`));
    if (!blocks.length) throw new Error(`contrast-lint: no look "${look}" in ${path.relative(process.cwd(), LOOK_CSS)} (run the kit sync, or check the id)`);
    for (const t of ['dark', 'light']) {
      for (const b of blocks) if (!/data-theme=/.test(b.sel)) decls(b.body, t);
      for (const b of blocks) if (b.sel.includes(`data-theme="${t}"`)) decls(b.body, t);
    }
  }
  const resolve = (t, name, depth = 0) => {
    const v = out[t][name];
    const ref = v && /^var\((--sim-[a-z0-9-]+)\)$/i.exec(v);
    return ref && depth < 5 ? resolve(t, ref[1], depth + 1) : v;
  };
  for (const t of ['dark', 'light']) for (const k of Object.keys(out[t])) out[t][k] = resolve(t, k);
  return out;
}

/** { key: '--sim-token' } from the kit's COLOR_TOKEN_MAP, or from any map-shaped entries in `src`. */
export function loadKeyMap(src = fs.readFileSync(SIM_LOOK, 'utf8')) {
  const map = {};
  for (const m of src.matchAll(/\b([A-Za-z_$][\w$]*)\s*:\s*\[\s*['"`](--sim-[a-z0-9-]+)['"`]/g)) map[m[1]] = m[2];
  return map;
}

/** Failing pairs for the given keys (all palette keys when omitted). */
export function checkPairs(keys, keyMap = loadKeyMap(), themes = loadThemes()) {
  const warn = [];
  const list = (keys || Object.keys(keyMap)).filter((k) => keyMap[k] && !(SKIP.has(k) || isSetting(k)));
  for (const theme of ['dark', 'light']) {
    for (const k of list) {
      const fg = toRgb(themes[theme][keyMap[k]]);
      if (!fg) continue;
      const floor = isText(k) ? TEXT_FLOOR : GRAPHIC_FLOOR;
      for (const bg of BACKGROUNDS) {
        const bgTok = themes[theme][keyMap[bg] || ''];
        const r = contrastRatio(fg, toRgb(bgTok));
        if (r != null && r < floor) warn.push(`${theme} ${k} on ${bg} ${r.toFixed(2)}:1 < ${floor} (${isText(k) ? 'text' : 'graphic'})`);
      }
    }
  }
  return warn;
}

/** The c.* keys a scene source references. `strict` = false when no c-alias of colors was seen (c.x then only counts if defined). */
export function keysUsed(src) {
  const code = stripComments(src);
  const keys = new Set();
  for (const m of code.matchAll(/\b(?:this\.colors|colors)\.([A-Za-z_$][\w$]*)/g)) keys.add(m[1]);
  for (const m of code.matchAll(/\{([^{}]*)\}\s*=\s*(?:this\.)?(?:colors|c)\b/g)) {
    for (const p of m[1].split(',')) { const n = p.split(':')[0].trim().replace(/=.*$/, '').trim(); if (/^[A-Za-z_$][\w$]*$/.test(n)) keys.add(n); }
  }
  const alias = /\b(?:const|let|var)\s+c\s*=\s*(?:this\.)?colors\b/.test(code) || (/kit\/SimScene\.js/.test(code) && /\(\s*(?:ctx|g)\s*,\s*c\s*[,)]/.test(code));
  const loose = new Set();
  for (const m of code.matchAll(/(?<![\w$.])c\.([A-Za-z_$][\w$]*)(?!\s*\()/g)) { if (!NOT_COLOURS.test(m[1])) (alias ? keys : loose).add(m[1]); }
  return { keys, loose };
}

// Colour maps declared in the scene and in the local files it imports (a course's shared draw kit), not the kit.
function localMaps(file, seen = new Set()) {
  if (seen.has(file) || seen.size > 40 || !fs.existsSync(file)) return {};
  seen.add(file);
  const src = stripComments(fs.readFileSync(file, 'utf8'));
  let map = {};
  for (const m of src.matchAll(/\bfrom\s*['"](\.{1,2}\/[^'"]+)['"]/g)) map = { ...map, ...localMaps(path.resolve(path.dirname(file), m[1]), seen) };
  return { ...map, ...loadKeyMap(src) };
}

/** SimUi's .sim-dom-root tokens ({ '--sim-border': 'var(--sim-border-width) solid var(--sim-stroke)' }) and its
 *  class rules ([{ classes: ['sim-card'], body }]): a DOM / SVG scene paints through both. */
export function loadSimUi(src = fs.existsSync(SIM_UI) ? fs.readFileSync(SIM_UI, 'utf8') : '') {
  const m = /SIM_UI_CSS\s*=\s*`([\s\S]*?)`/.exec(src);
  const css = (m ? m[1] : '').replace(/\/\*[\s\S]*?\*\//g, '');
  const tokens = {}, rules = [];
  for (const r of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const sel = r[1].trim();
    if (/^\.sim-dom-root\s*$/.test(sel)) for (const d of r[2].matchAll(/(--sim-[a-z0-9-]+)\s*:\s*([^;]+);/gi)) tokens[d[1]] = d[2].trim();
    const classes = [...sel.matchAll(/\.(sim-[a-z0-9_-]+)/gi)].map((c) => c[1]).filter((c) => !/^sim-dom-root/.test(c));
    if (classes.length) rules.push({ classes, body: r[2] });
  }
  return { tokens, rules };
}

/** A colour for token t in theme: SimUi's root value first (a compound value resolves to the colour token inside). */
function colourOf(t, theme, themes, ui, depth = 0) {
  if (depth > 5) return null;
  const v = ui.tokens[t] ?? themes[theme][t];
  if (v == null) return null;
  if (toRgb(v)) return /^#[0-9a-f]{8}$/i.test(v.trim()) && !/ff$/i.test(v.trim()) ? null : v; // a see-through tint: no fixed pair
  for (const r of v.matchAll(/var\((--sim-[a-z0-9-]+)/gi)) { if (r[1] === t) continue; const c = colourOf(r[1], theme, themes, ui, depth + 1); if (c) return c; }
  return null;
}

/** var(--sim-*) tokens a source paints with: { tokens: Set, text: Set (seen as a CSS color:), dynamic: bool }. */
export function varTokensUsed(code, ui = { rules: [] }) {
  const tokens = new Set(), text = new Set();
  let dynamic = false;
  const add = (t, isTxt) => { tokens.add(t); if (isTxt) text.add(t); };
  for (const m of code.matchAll(/(?<![\w-])(--sim-[a-z0-9]+(?:-[a-z0-9]+)*)(-?\$\{)?/gi)) {
    const t = m[1].replace(/-$/, '');
    if (m[2] && /^--sim-series$/.test(t)) {
      const ink = /^[^}]*\}-ink\b/.test(code.slice(m.index + m[0].length, m.index + m[0].length + 60));
      dynamic = true; for (let i = 1; i <= 8; i++) add(`--sim-series-${i}${ink ? '-ink' : ''}`); continue;
    }
    if (m[2]) continue;
    const before = code.slice(Math.max(0, m.index - 40), m.index);
    add(t, /(?<![\w-])color\s*:\s*(?:var\(\s*)?$/.test(before.replace(/var\($/, '')) || /(?<![\w-])color\s*:\s*var\($/.test(before));
  }
  // kit tone(n) -> --sim-series-n; a non-literal tone(x) can be any of the 8
  for (const m of code.matchAll(/(?<![\w$.])tone\(\s*([^)]*)\)/g)) {
    if (/^\d+$/.test(m[1].trim())) add(`--sim-series-${((Math.max(1, +m[1]) - 1) % 8) + 1}`);
    else if (m[1].trim()) { dynamic = true; for (let i = 1; i <= 8; i++) add(`--sim-series-${i}`); }
  }
  for (const r of ui.rules) {
    if (!r.classes.some((c) => new RegExp(`(?<![\\w-])${c.replace(/[-]/g, '\\-')}(?![\\w-])`).test(code))) continue;
    for (const d of r.body.matchAll(/([a-z-]+)\s*:\s*([^;]+);/gi)) {
      for (const v of d[2].matchAll(/var\((--sim-[a-z0-9-]+)/gi)) add(v[1], d[1].toLowerCase() === 'color');
    }
  }
  return { tokens, text, dynamic };
}

// The scene file plus the bundle files it imports (relative paths only: the kit's own files are the kit's job).
function localSources(file, seen = new Set()) {
  if (seen.has(file) || seen.size > 40 || !fs.existsSync(file)) return [];
  seen.add(file);
  const src = stripComments(fs.readFileSync(file, 'utf8'));
  const out = [{ file, src }];
  for (const m of src.matchAll(/\bfrom\s*['"](\.{1,2}\/[^'"]+)['"]/g)) out.push(...localSources(path.resolve(path.dirname(file), m[1]), seen));
  return out;
}

/** Failing var(--sim-*) pairs: { warn, checked (token x theme x bg pairs), tokens }. */
export function checkVarPairs(sceneFile, themes = loadThemes(), ui = loadSimUi()) {
  const all = new Set(), text = new Set();
  let dynamic = false;
  for (const { src } of localSources(sceneFile)) {
    const r = varTokensUsed(src, ui);
    for (const t of r.tokens) all.add(t);
    for (const t of r.text) text.add(t);
    dynamic = dynamic || r.dynamic;
  }
  const warn = [], unknown = [];
  let checked = 0;
  const list = [...all].filter((t) => !VAR_SKIP.test(t)).sort();
  for (const theme of ['dark', 'light']) {
    for (const t of list) {
      const fg = toRgb(colourOf(t, theme, themes, ui));
      if (!fg) { if (theme === 'dark' && !(t in themes.dark) && !(t in ui.tokens)) unknown.push(t); continue; }
      const txt = isTextVar(t) || text.has(t);
      const floor = txt ? TEXT_FLOOR : GRAPHIC_FLOOR;
      for (const [bg, bt] of Object.entries(BG_TOKENS)) {
        const r = contrastRatio(fg, toRgb(colourOf(bt, theme, themes, ui)));
        if (r == null) continue;
        checked++;
        if (r < floor) warn.push(`${theme} var(${t}) on ${bg} ${r.toFixed(2)}:1 < ${floor} (${txt ? 'text' : 'graphic'})`);
      }
    }
  }
  return { warn, checked, tokens: list, unknown, dynamic };
}

export function contrastLint(sceneFile, opts = {}) {
  const warn = [], fail = [];
  const src = fs.readFileSync(sceneFile, 'utf8');
  const keyMap = { ...loadKeyMap(), ...localMaps(sceneFile) };
  const { keys, loose } = keysUsed(src);
  for (const k of loose) if (keyMap[k]) keys.add(k);
  const themes = loadThemes(undefined, opts.look);
  // keys the scene derives itself (c.chipBg = mix(...), this.colors.x = ..., { ...c, x: ... }) are defined, not tokens
  const code = stripComments(src);
  const derived = new Set([...code.matchAll(/(?<![\w$])(?:c|colors|this\.colors)\.([A-Za-z_$][\w$]*)\s*(?:=(?!=)|\?\?=|\|\|=)/g)].map((m) => m[1]));
  for (const m of code.matchAll(/\{\s*\.\.\.(?:c|colors|this\.colors)\s*,([^}]*)\}/g)) for (const k of m[1].matchAll(/([A-Za-z_$][\w$]*)\s*[:,]/g)) derived.add(k[1]);
  for (const k of [...keys].sort()) {
    if (derived.has(k) && !keyMap[k]) continue;
    if (!keyMap[k]) { fail.push(`undefined colour key c.${k}: not in COLOR_TOKEN_MAP or the scene's own map`); continue; }
    if (!(keyMap[k] in themes.dark)) warn.push(`c.${k}: token ${keyMap[k]} is not in sim-theme.css (alias or fallback hex; contrast not checked)`);
  }
  const usable = [...keys].filter((k) => keyMap[k] && keyMap[k] in themes.dark);
  const keyWarn = checkPairs(usable, keyMap, themes);
  warn.push(...keyWarn);
  let checked = 0;
  for (const k of usable) for (const t of ['dark', 'light']) if (toRgb(themes[t][keyMap[k]])) checked += BACKGROUNDS.length;
  const v = checkVarPairs(sceneFile, themes);
  warn.push(...v.warn);
  for (const t of v.unknown) warn.push(`var(${t}) is not in sim-theme.css or SimUi (fallback only; contrast not checked)`);
  checked += v.checked;
  const note = [];
  if (!checked) note.push('0 colour pairs checked (no c.* key or var(--sim-*) colour token found statically): contrast NOT verified, check a light + dark shot by eye');
  if (v.dynamic) note.push('templated series token (--sim-series-${n} or tone(x)): all 8 series checked');
  return { warn, fail, note, keys: [...keys].sort(), vars: v.tokens, checked };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const USAGE = 'node tools/sim-test/contrast-lint.mjs [--palette | <scene.js | L0N/Scene | Scene> [--bundle <id|dir>]] [--look <id>]';
  const A = parseArgs(process.argv.slice(2), { tool: 'contrast-lint', file: import.meta.url, usage: USAGE, val: ['bundle', 'look'], bool: ['palette'] });
  const look = A.val('look') || null;
  if (A.has('palette') || !A.pos.length) {
    let themes;
    try { themes = loadThemes(undefined, look); } catch (e) { console.error(e.message); process.exit(2); }
    const warn = checkPairs(undefined, loadKeyMap(), themes);
    for (const w of warn) console.log('WARN  ' + w);
    console.log(`contrast-lint palette${look ? ` (look ${look})` : ''}: ${warn.length} failing pair(s) (floors: text ${TEXT_FLOOR}, graphic ${GRAPHIC_FLOOR}; WARN only)`);
    process.exit(0);
  }
  const bundle = bundleFromArg(A.val('bundle'));
  let bad = 0;
  for (const target of A.pos) {
    const t = fs.existsSync(target) && fs.statSync(target).isFile() ? { kind: 'scene', file: path.resolve(target) } : resolveTarget(target, bundle);
    if (!t || t.kind !== 'scene') { console.error(describeMiss(target, bundle)); process.exit(2); }
    let r;
    try { r = contrastLint(t.file, { look }); } catch (e) { console.error(e.message); process.exit(2); }
    for (const w of r.warn) console.log(`WARN  ${path.basename(t.file)}: ${w}`);
    for (const f of r.fail) console.log(`FAIL  ${path.basename(t.file)}: ${f}`);
    for (const n of r.note) console.log(`NOTE  ${path.basename(t.file)}: ${n}`);
    console.log(`contrast-lint ${path.basename(t.file)}: ${r.keys.length} key(s), ${r.vars.length} var token(s), ${r.checked} pair(s) checked, ${r.warn.length} warn, ${r.fail.length} fail`);
    bad += r.fail.length;
  }
  process.exit(bad ? 1 : 0);
}
