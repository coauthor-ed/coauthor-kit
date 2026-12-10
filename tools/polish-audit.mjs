#!/usr/bin/env node
// polish-audit - standalone pre-polish and post-polish static audit for a course bundle.
//
//   node tools/polish-audit.mjs --bundle <id|dir> [--lesson L0N] [--json] [--strict]
//
// Zero external dependencies. Exits 0 on pass/warn-only; exits 1 with --strict when any FAIL exists.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundleFromArg, defaultBundle } from './sim-test/lib/bundle.mjs';

const USAGE = 'Usage: node tools/polish-audit.mjs --bundle <id|dir> [--lesson L0N] [--json] [--strict]';

function parseCli(argv) {
  const out = { bundle: null, lesson: null, json: false, strict: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') out.help = true;
    else if (a === '--json') out.json = true;
    else if (a === '--strict') out.strict = true;
    else if (a === '--bundle' && argv[i + 1]) out.bundle = argv[++i];
    else if (a.startsWith('--bundle=')) out.bundle = a.slice(9);
    else if (a === '--lesson' && argv[i + 1]) out.lesson = argv[++i];
    else if (a.startsWith('--lesson=')) out.lesson = a.slice(9);
    else if (!a.startsWith('-') && !out.bundle) out.bundle = a;
    else {
      console.error(`Unknown argument: ${a}\n${USAGE}`);
      process.exit(2);
    }
  }
  return out;
}

function walk(dir, extFilter = null) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  const stack = [dir];
  while (stack.length) {
    const cur = stack.pop();
    for (const ent of fs.readdirSync(cur, { withFileTypes: true })) {
      const full = path.join(cur, ent.name);
      if (ent.isDirectory()) stack.push(full);
      else if (!extFilter || extFilter(ent.name)) out.push(full);
    }
  }
  return out.sort();
}

function relPosix(base, file) {
  return path.relative(base, file).split(path.sep).join('/');
}

function safeJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; }
}

function textOf(v) {
  if (typeof v === 'string') return v;
  if (v && typeof v === 'object' && typeof v.en === 'string') return v.en;
  return '';
}

function stripJsComments(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:\\])\/\/[^\n]*/g, '$1');
}

function stripMdCode(md) {
  return md
    .replace(/```[\s\S]*?```/g, '')
    .replace(/~~~[\s\S]*?~~~/g, '')
    .replace(/`[^`\n]+`/g, '');
}

function median(nums) {
  if (!nums.length) return 0;
  const s = [...nums].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function collectRefsFromObj(obj, set) {
  if (!obj) return;
  if (typeof obj === 'string') {
    if (/^(blocks|questions|simulations|detours|explanations|lessons|banks)\//.test(obj)) {
      set.add(obj.replace(/^\.\//, ''));
    }
    return;
  }
  if (Array.isArray(obj)) {
    for (const item of obj) collectRefsFromObj(item, set);
    return;
  }
  if (typeof obj === 'object') {
    for (const val of Object.values(obj)) collectRefsFromObj(val, set);
  }
}

function expandJsImports(bundleDir, refs) {
  const queue = [...refs].filter((r) => r.startsWith('simulations/') && r.endsWith('.js'));
  const seen = new Set(queue);
  const importRe = /(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?['"](\.[^'"]+)['"]|import\s*\(\s*['"](\.[^'"]+)['"]\s*\)/g;
  while (queue.length) {
    const rel = queue.pop();
    const abs = path.join(bundleDir, rel);
    if (!fs.existsSync(abs)) continue;
    const src = fs.readFileSync(abs, 'utf8');
    let m;
    while ((m = importRe.exec(src))) {
      const spec = m[1] || m[2];
      if (!spec) continue;
      let target = path.resolve(path.dirname(abs), spec);
      if (!fs.existsSync(target) && fs.existsSync(target + '.js')) target += '.js';
      if (!fs.existsSync(target)) continue;
      const targetRel = relPosix(bundleDir, target);
      if (!seen.has(targetRel)) {
        seen.add(targetRel);
        refs.add(targetRel);
        queue.push(targetRel);
      }
    }
  }
}

function matchesLesson(rel, lesson) {
  if (!lesson) return true;
  const esc = lesson.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|/)${esc}(/|$)`).test(rel)
    || path.basename(rel).toLowerCase().includes(`-${lesson.toLowerCase()}-`);
}

function readBundleContext(bundleDir) {
  const bundleMeta = bundleDir ? (safeJson(path.join(bundleDir, 'bundle.json')) || {}) : {};
  const repoDir = bundleDir ? path.dirname(path.dirname(bundleDir)) : null;
  const repoProfile = repoDir ? (safeJson(path.join(repoDir, 'profile.json')) || {}) : {};
  const bundleSubject = String(bundleMeta.subject || '').toLowerCase();
  const bundlePack = String(bundleMeta.subjectPack || '').toLowerCase();
  const bundleTags = Array.isArray(bundleMeta.tags) ? bundleMeta.tags.map((t) => String(t).toLowerCase()) : [];
  const SCI_SUBJECTS = new Set(['science', 'physics', 'chemistry', 'biology', 'biotechnology']);
  const isScienceBundle = SCI_SUBJECTS.has(bundleSubject) || SCI_SUBJECTS.has(bundlePack)
    || bundleTags.some((t) => SCI_SUBJECTS.has(t));
  const look = String(
    (typeof bundleMeta.look === 'string' && bundleMeta.look)
    || (typeof repoProfile.look === 'string' && repoProfile.look)
    || 'quill'
  ).toLowerCase();
  const isQuillLook = look === 'quill';
  const hasBundleSimSetting = typeof bundleMeta.simSetting === 'string' && bundleMeta.simSetting.trim().length > 0;
  return { isScienceBundle, isQuillLook, look, hasBundleSimSetting };
}

function countCssGridTracks(val) {
  let tracks = 0;
  const cleaned = val.replace(/repeat\(\s*(\d+)\s*,[^)]*\)/gi, (_, n) => {
    tracks += Number(n);
    return ' ';
  });
  let collapsed = '';
  let depth = 0;
  for (const ch of cleaned) {
    if (ch === '(') { depth++; continue; }
    if (ch === ')') { if (depth > 0) depth--; continue; }
    if (depth === 0) collapsed += ch;
  }
  const tokens = collapsed.trim().split(/\s+/).filter(Boolean);
  return tracks + tokens.length;
}

function maxGridTemplateColumns(code) {
  let maxCols = 0;
  const re = /grid-template-columns\s*:\s*([^;}`\n]+)/gi;
  let m;
  while ((m = re.exec(code))) {
    const n = countCssGridTracks(m[1]);
    if (n > maxCols) maxCols = n;
  }
  return maxCols;
}

function estimateDomChipsAndCells(code) {
  // Estimate clickable chip/selector count from static <button> tags and arrays mapped to <button>
  const staticButtons = (code.match(/<button\b/gi) || []).length;
  const arrayLengths = new Map();
  const arrDeclRe = /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*\[/g;
  let am;
  while ((am = arrDeclRe.exec(code))) {
    const name = am[1];
    let i = am.index + am[0].length;
    let depth = 1;
    let quote = null;
    while (i < code.length && depth > 0) {
      const ch = code[i];
      if (quote) {
        if (ch === '\\') { i += 2; continue; }
        if (ch === quote) quote = null;
      } else if (ch === '\'' || ch === '"' || ch === '`') {
        quote = ch;
      } else if (ch === '[') {
        depth++;
      } else if (ch === ']') {
        depth--;
      }
      i++;
    }
    const body = code.slice(am.index + am[0].length, Math.max(am.index + am[0].length, i - 1));
    // Count spread flat string arrays (e.g. ...['a','b'].map(...)) or top-level entries
    let count = 0;
    const subArrRe = /\.\.\.\s*\[([^\[\]]*)\]/g;
    let sm;
    let hadSpread = false;
    while ((sm = subArrRe.exec(body))) {
      hadSpread = true;
      const strs = sm[1].match(/['"][^'"\n]+['"]/g) || [];
      count += strs.length;
    }
    if (!hadSpread) {
      // Count top-level comma-separated elements in [...]
      let cur = '', d = 0, q = null, elems = 0;
      for (let k = 0; k < body.length; k++) {
        const ch = body[k];
        if (q) {
          cur += ch;
          if (ch === '\\' && k + 1 < body.length) { cur += body[++k]; continue; }
          if (ch === q) q = null;
        } else if (ch === '\'' || ch === '"' || ch === '`') {
          q = ch; cur += ch;
        } else if (ch === '[' || ch === '{' || ch === '(') {
          d++; cur += ch;
        } else if (ch === ']' || ch === '}' || ch === ')') {
          if (d > 0) d--;
          cur += ch;
        } else if (ch === ',' && d === 0) {
          if (cur.trim()) elems++;
          cur = '';
        } else {
          cur += ch;
        }
      }
      if (cur.trim()) elems++;
      count = elems;
    }
    if (count > 0) arrayLengths.set(name, count);
  }

  let mappedChips = 0;
  const seenMapped = new Set();
  const mapBtnRe = /\b([A-Za-z_$][\w$]*)\.map\s*\([^;\n]{0,220}<button\b/gi;
  let mb;
  while ((mb = mapBtnRe.exec(code))) {
    const name = mb[1];
    if (!seenMapped.has(name) && arrayLengths.has(name)) {
      seenMapped.add(name);
      mappedChips += arrayLengths.get(name);
    }
  }
  const chipCount = Math.max(staticButtons, mappedChips);

  // Estimate fillable cells: explicit "of N" counter with data-cell, or static data-cell attributes
  let cellCount = (code.match(/data-cell\s*=/gi) || []).length;
  if (cellCount > 0) {
    const ofRe = /\bof\s+(\d+)\b/gi;
    let om;
    while ((om = ofRe.exec(code))) {
      const n = Number(om[1]);
      if (n > cellCount && n <= 400) cellCount = n;
    }
  }
  return { chipCount, cellCount };
}

function inferBundleDir(filePath) {
  let dir = path.dirname(path.resolve(filePath));
  for (let i = 0; i < 6; i++) {
    if (fs.existsSync(path.join(dir, 'bundle.json'))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return null;
}

function isMiniGameInBundle(bundleDir, rel) {
  if (!bundleDir || !rel) return false;
  const blocksDir = path.join(bundleDir, 'blocks');
  if (!fs.existsSync(blocksDir)) return false;
  for (const f of walk(blocksDir, (n) => n.endsWith('.json'))) {
    const j = safeJson(f);
    if (j && j.type === 'mini-game@1' && typeof j.src === 'string' && j.src.replace(/^\.\//, '') === rel) {
      return true;
    }
  }
  return false;
}

function findEnterMethod(code) {
  const re = /(?:^|\n)\s*enter\s*\(([^)]*)\)\s*\{/g;
  const m = re.exec(code);
  if (!m) return null;
  const paramRaw = (m[1] || '').split(',')[0].replace(/=[\s\S]*$/, '').trim();
  const paramName = /^[A-Za-z_$][\w$]*$/.test(paramRaw) ? paramRaw : '';
  let i = m.index + m[0].length;
  let depth = 1;
  let quote = null;
  while (i < code.length && depth > 0) {
    const ch = code[i];
    if (quote) {
      if (ch === '\\') { i += 2; continue; }
      if (ch === quote) quote = null;
    } else if (ch === '\'' || ch === '"' || ch === '`') {
      quote = ch;
    } else if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
    }
    i++;
  }
  const body = code.slice(m.index + m[0].length, Math.max(m.index + m[0].length, i - 1));
  return { paramName, body };
}

function importedRelativeFiles(absFile, code) {
  const out = [];
  const re = /(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?['"](\.[^'"]+)['"]/g;
  let m;
  while ((m = re.exec(code))) {
    let target = path.resolve(path.dirname(absFile), m[1]);
    if (!fs.existsSync(target) && fs.existsSync(target + '.js')) target += '.js';
    if (fs.existsSync(target)) out.push(target);
  }
  return out;
}

export function auditSceneFile(sceneFilePath, { bundleDir, miniGameScenes, bundleContext } = {}) {
  const findings = [];
  const abs = path.resolve(sceneFilePath);
  if (!fs.existsSync(abs)) return findings;

  const resolvedBundle = bundleDir || inferBundleDir(abs);
  const rel = resolvedBundle ? relPosix(resolvedBundle, abs) : path.basename(abs);
  const ctx = bundleContext || readBundleContext(resolvedBundle);
  const { isScienceBundle, isQuillLook, hasBundleSimSetting } = ctx;

  const raw = fs.readFileSync(abs, 'utf8');
  const ignoredCodes = new Set();
  const ignoreRe = /\/\/\s*polish-ignore\s+([a-z0-9-]+)\s*:\s*\S/gi;
  let igm;
  while ((igm = ignoreRe.exec(raw))) {
    ignoredCodes.add(igm[1].toLowerCase());
  }

  const add = (level, category, code, file, message, fix) => {
    if (ignoredCodes.has(String(code).toLowerCase())) return;
    findings.push({ level, category, code, file, message, fix });
  };

  const code = stripJsComments(raw);

  const isMiniGame = (miniGameScenes ? miniGameScenes.has(rel) : isMiniGameInBundle(resolvedBundle, rel))
    || /extends\s+(?:withChallenge\s*\(|GameBoard\b|SortBoard\b|GameScene\b|MonsterScene\b|KeyBuilderScene\b|NameDecoderScene\b)/.test(code);
  const isWithChallenge = /\bwithChallenge\s*\(/.test(code);
  const isGameFrame = /GameFrame\.js/.test(code) || /extends\s+(?:GameBoard|SortBoard)\b/.test(code);
  const isArcade = /extends\s+Arcade\w*/.test(code) || /Arcade\w*\.js/.test(code);
  const isDom = /extends\s+(?:DomSimulation|withChallenge\s*\(\s*DomSimulation|withBeats\s*\(\s*DomSimulation|withClock\s*\(\s*DomSimulation|GameBoard|SortBoard|GameScene|MonsterScene|KeyBuilderScene|NameDecoderScene|SlotBoardScene|AllocBoard|SimPanel)\b/.test(code)
    || /\bDomSimulation\b/.test(code);
  const isCanvasOrSim = /extends\s+(?:SimScene|CanvasSimulation|(?:withChallenge|withBeats|withClock)\s*\(\s*(?:SimScene|CanvasSimulation))\b/.test(code);
  const isSceneClass = /\bclass\s+\w+\s+extends\b/.test(code);

  // 1. Tall / multi-screen DOM & mini-game walls
  if (isDom || isGameFrame || isMiniGame) {
    const hMatch = /static\s+HEIGHT\s*=\s*(\d+)/.exec(code);
    if (hMatch) {
      const h = Number(hMatch[1]);
      if (isMiniGame && h > 620) {
        add('FAIL', 'layout', 'tall-game', rel, `static HEIGHT = ${h} (> 620) on mini-game`, 'Split into 1 active round/puzzle per screen with progress pips (HEIGHT <= 540).');
      } else if (h > 620) {
        add('FAIL', 'layout', 'tall-dom', rel, `static HEIGHT = ${h} (> 620) on DOM scene`, 'Keep DOM scene single-screen (HEIGHT <= 560 landscape; > 620 overflows into a multi-screen wall).');
      } else if (h > 560) {
        add('WARN', 'layout', 'tall-dom', rel, `static HEIGHT = ${h} (> 560) on DOM scene`, 'Keep DOM scene single-screen (HEIGHT <= 560 landscape).');
      }
    }
    const phMatch = /static\s+PORTRAIT_HEIGHT\s*=\s*(\d+)/.exec(code);
    if (phMatch) {
      const ph = Number(phMatch[1]);
      if (ph > 820) {
        add('FAIL', 'layout', 'tall-dom', rel, `static PORTRAIT_HEIGHT = ${ph} (> 820)`, 'Compact portrait layout to <= 760 px (<= 660 px for mini-games; > 820 overflows portrait).');
      } else if (ph > 760) {
        add('WARN', 'layout', 'tall-dom', rel, `static PORTRAIT_HEIGHT = ${ph} (> 760)`, 'Compact portrait layout to <= 760 px (<= 660 px for mini-games).');
      }
    }
    const isKitGameBoard = /extends\s+(?:GameScene|MonsterScene|KeyBuilderScene|NameDecoderScene|SortBoard)\b/.test(code);
    if (!isArcade && !isKitGameBoard && /extends\s+(?:DomSimulation|withChallenge\s*\(\s*DomSimulation|withBeats\s*\(\s*DomSimulation|withClock\s*\(\s*DomSimulation)/.test(code)) {
      const hasGraphic = /<svg\b|<canvas\b|\biconSvg\s*\(|\bmonsterSvg\s*\(|\bdotsSvg\s*\(|SimIcons\.js/.test(code);
      if (!hasGraphic) {
        const level = (isScienceBundle || isQuillLook) ? 'FAIL' : 'WARN';
        add(level, 'layout', 'dom-no-graphic', rel, 'DomSimulation has neither <svg> nor <canvas> visual', 'Add a focal <svg> or <canvas> graphic instead of a pure text-card wall (or opt out with // polish-ignore dom-no-graphic: <reason>).');
        const gridCols = maxGridTemplateColumns(code);
        if (gridCols >= 4) {
          const { chipCount, cellCount } = estimateDomChipsAndCells(code);
          if (chipCount >= 10 || cellCount >= 16) {
            add('FAIL', 'layout', 'busywork-grid', rel, `DomSimulation without <svg>/<canvas> has ${gridCols}-track CSS grid with ${chipCount} chip controls / ${cellCount} fillable cells`, 'Replace the click-to-fill spreadsheet grid with a live physical apparatus (SimScene or focal <svg>) + compact summary (<= 3 rows).');
          }
        }
      }
    }
  }

  // 2. Mini-game UX & dark-mode traps
  if (isWithChallenge || isGameFrame) {
    const rendersOwnCheck = /data-act\s*=\s*["']check["']|>\s*Check(?:\s+(?:my\s+)?answer)?\s*<|\bbtn\s*\(\s*['"]Check/i.test(code);
    const hasSelfChecking = /static\s+SELF_CHECKING\s*=\s*true/.test(code);
    const hasCheckFalse = /\bcheck\s*:\s*false\b/.test(code);
    if (rendersOwnCheck && !hasSelfChecking && !(isGameFrame && hasCheckFalse)) {
      add('FAIL', 'minigame', 'dup-check-btn', rel, 'Renders own Check button without static SELF_CHECKING = true (or GameBoard check: false)', 'Add static SELF_CHECKING = true or pass check: false to mountGame().');
    }
  }
  if (isGameFrame) {
    const btnRe = /<button\b[^>]*\bclass\s*=\s*["']([^"']+)["'][^>]*>/gi;
    let bm;
    let badTap = false;
    while ((bm = btnRe.exec(code))) {
      const cls = bm[1].split(/\s+/);
      if (cls.includes('tap') && !cls.includes('btn')) { badTap = true; break; }
    }
    if (badTap) {
      add('FAIL', 'minigame', 'tap-no-btn', rel, 'GameFrame <button> has class "tap" without "btn" (breaks dark-mode surface)', 'Include both "tap" and "btn" classes on GameFrame buttons.');
    }
  }
  if (/\bfinishGame\s*\(/.test(code) && !/\bcheckObjective\s*\(/.test(code)) {
    add('FAIL', 'minigame', 'finish-no-check', rel, 'Calls finishGame() without defining checkObjective()', 'Implement checkObjective() returning { ok: true } when all rounds are cleared.');
  }
  if (isMiniGame || isWithChallenge || isGameFrame) {
    const zeroMatches = code.match(/\b(?:accept|correct|correctIndex|ans)\s*:\s*0\b/g) || [];
    const nonZeroMatches = code.match(/\b(?:accept|correct|correctIndex|ans)\s*:\s*[1-9]\d*\b/g) || [];
    if (zeroMatches.length >= 3 && nonZeroMatches.length === 0) {
      add('WARN', 'minigame', 'hardcoded-accept-0', rel, `Hardcoded accept/correct: 0 in ${zeroMatches.length} rounds (answer always first card)`, 'Vary or deterministically shuffle option order so the answer is not always index 0.');
    }
  }

  // 3. Visual, SVG & Canvas traps
  if (/(?:^|\n)\s*onStepChange\s*\(/.test(code)) {
    add('FAIL', 'visual', 'dead-hook', rel, 'Defines onStepChange(), which is not a CoAuthor scene lifecycle hook (beats will not transition)', 'Use enter(step) on SvgScene/SimScene or onStep(step) on DomSimulation instead of onStepChange().');
  }
  if (/extends\s+SimScene\b/.test(code) && /(?:^|\n)\s*render\s*\(/.test(code) && !/(?:^|\n)\s*(?:draw|paint)\s*\(/.test(code)) {
    add('FAIL', 'visual', 'dead-hook', rel, 'SimScene subclass defines render() without draw(ctx, c) (produces a blank scene)', 'Rename render(...) to draw(ctx, c) using SimScene lifecycle.');
  }
  if (/\bhead\s*:\s*chip\s*\(/.test(code)) {
    add('FAIL', 'visual', 'object-head', rel, 'Passes chip(...) object to head: (renders literally as "[object Object]")', 'Pass a plain string to head: instead of chip(...).');
  }
  const planeYMatch = /planeFrame\s*\(\s*\{[\s\S]{0,400}?\by\s*:\s*\[\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\]/.exec(code);
  if (planeYMatch) {
    const ySpan = Math.abs(Number(planeYMatch[2]) - Number(planeYMatch[1]));
    if (ySpan >= 10 && !/\bunitRatio\s*:/.test(code)) {
      add('WARN', 'visual', 'narrow-plane', rel, `planeFrame() has tall y-range (${planeYMatch[1]}..${planeYMatch[2]}) without unitRatio: 'fill' (graph shrinks to a narrow column)`, "Pass unitRatio: 'fill' to planeFrame(...) so the coordinate plane uses the full stage width.");
    }
  }
  if (/(?:stroke|fill)\s*=\s*["']var\(--sim-border\)["']|(?:stroke|fill)\s*:\s*var\(--sim-border\)/.test(code)) {
    add('FAIL', 'visual', 'svg-border-token', rel, 'var(--sim-border) used in SVG stroke/fill (CSS shorthand renders invisible in SVG)', 'Use var(--sim-stroke) or var(--sim-label) instead of var(--sim-border).');
  }
  if (/(?:box-shadow|drop-shadow|text-shadow)[^;\n`]*var\(--sim-label\)/.test(code)) {
    add('WARN', 'visual', 'label-shadow', rel, 'var(--sim-label) used in shadow (glows white in dark mode)', 'Use var(--sim-shadow) or a neutral dark shadow instead of var(--sim-label).');
  }
  if (isCanvasOrSim) {
    const ctrlMatch = /static\s+CONTROLS\s*=\s*\[([\s\S]*?)\]/.exec(code);
    if (ctrlMatch && ctrlMatch[1].trim().length > 0 && !/static\s+CONTROLS_IN_SIGHT\s*=\s*true/.test(code)) {
      add('WARN', 'visual', 'controls-tray', rel, 'Non-empty static CONTROLS without static CONTROLS_IN_SIGHT = true', 'Add static CONTROLS_IN_SIGHT = true so controls stay visible outside the tray.');
    }

    // Multi-stage BEAT_STEP_MAP / BEAT_MAPS enter() check
    if (/\bstatic\s+(?:BEAT_STEP_MAP|BEAT_MAPS)\s*=/.test(code)) {
      const stageIds = new Set();
      const idxRe = /\bidx\s*:\s*(\d+)/g;
      let im;
      while ((im = idxRe.exec(code))) stageIds.add(im[1]);
      if (stageIds.size > 1) {
        const ent = findEnterMethod(code);
        if (ent) {
          const usesThisStage = /\bthis\.stage\b/.test(ent.body);
          const usesParam = ent.paramName ? new RegExp(`\\b${ent.paramName}\\b`).test(ent.body) : false;
          if (!usesThisStage && !usesParam) {
            add('FAIL', 'visual', 'enter-ignores-stage', rel, `Multi-stage scene (${stageIds.size} stages) has enter(${ent.paramName}) that ignores stage`, "Populate each beat's settled visual state in enter(stage) so cold-start/resumed beats match their slide text.");
          }
        }
      }
    }

    // Canvas small font check (680 px default frame shrinks ~0.56x at 390 px portrait)
    const smallFonts = [];
    let hasTinyLabel = false;
    const ctxFontRe = /\bctx\.font\s*=\s*['"`][^'"`\n]*?\b(\d+(?:\.\d+)?)px\b/g;
    const fontHelperRe = /\bfont\s*\(\s*[^,)]+,\s*[^,)]+,\s*(\d+(?:\.\d+)?)\s*[,)]/g;
    const fontPropRe = /\bfont\s*:\s*['"`][^'"`\n]*?\b(\d+(?:\.\d+)?)px\b/g;
    const pillChipRe = /\b(?:pill|chip)\s*\([^;\n]*?\bsize\s*:\s*(\d+(?:\.\d+)?)\b/g;
    let fm;
    while ((fm = ctxFontRe.exec(code))) {
      const sz = Number(fm[1]);
      if (sz <= 14) smallFonts.push(sz);
      if (sz < 11 || (sz > 12 && sz <= 13)) hasTinyLabel = true;
    }
    while ((fm = fontHelperRe.exec(code))) {
      const sz = Number(fm[1]);
      if (sz <= 14) smallFonts.push(sz);
      if (sz < 11 || (sz > 12 && sz <= 13)) hasTinyLabel = true;
    }
    while ((fm = fontPropRe.exec(code))) {
      const sz = Number(fm[1]);
      if (sz <= 14) smallFonts.push(sz);
      if (sz < 11 || (sz > 12 && sz <= 13)) hasTinyLabel = true;
    }
    while ((fm = pillChipRe.exec(code))) {
      const sz = Number(fm[1]);
      if (sz <= 14) smallFonts.push(sz);
      if (sz <= 13) hasTinyLabel = true;
    }
    if (smallFonts.length >= 3 || hasTinyLabel) {
      const minPx = Math.min(...smallFonts);
      add('WARN', 'visual', 'canvas-small-font', rel, `Canvas uses tiny font size (${smallFonts.length}x <= 14px, min ${minPx}px; unreadable at 390px portrait)`, 'Bump main canvas labels/pills to >= 15-16px (keep 11-12px only for tiny subscripts/units).');
    }
  }
  if (isScienceBundle && !hasBundleSimSetting && !isArcade && isSceneClass && (isCanvasOrSim || isDom)) {
    if (!/\bstatic\s+SETTING\s*=/.test(code)) {
      add('WARN', 'visual', 'missing-lab-setting', rel, 'Science/chemistry scene missing static SETTING (defaults to outdoor sky)', "Add static SETTING = 'lab' (or 'casefile' for notebooks, or explicit 'sky' if outdoor) so indoor scenes do not render outdoor clouds/stars.");
    }
  }
  // Raw " -> " in learner-visible strings inside JS (excluding comments and ARIA_LABEL)
  const codeNoAria = code.replace(/static\s+ARIA_LABEL\s*=\s*['"`][^'"`\n]*['"`]/g, '');
  if (/['"`>][^'"`<>\n]* -> [^'"`<>\n]*['"`<]/.test(codeNoAria)) {
    add('WARN', 'visual', 'ascii-arrow', rel, 'Raw " -> " in learner-visible JS label/markup', 'Replace " -> " with "\\u2192" (or &rarr; in HTML).');
  }

  // 4. Arcade traps
  if (isArcade) {
    if (/extends\s+ArcadeOrderScene\b/.test(code) && !/\bmenuSample\s*\(/.test(code)) {
      add('WARN', 'arcade', 'order-menu-leak', rel, 'ArcadeOrderScene subclass missing menuSample() override (leaks answer order)', 'Override menuSample() to return a non-spoilering example order.');
    }
    const importedFiles = importedRelativeFiles(abs, code);
    const nameRe = /\bname\s*:\s*['"]([^'"\n]+)['"]/g;
    let nm;
    const longNames = [];
    const scanLong = (srcText) => {
      nameRe.lastIndex = 0;
      while ((nm = nameRe.exec(srcText))) {
        if (nm[1].length > 18) longNames.push(nm[1]);
      }
    };
    scanLong(code);
    const formulaRe = /(?:H2O|CO2|SO2|NO2|Fe2O3|CuSO4|NaCl|HCl|H2SO4|NaOH|CaCO3|CaO|MgO|ZnSO4|AgNO3|BaSO4|PbI2|KMnO4|→|\\u2192|\\u208[0-9]|<sub>|<sup>|\s\+\s|\s=\s)/;
    const artFalseRe = /\bart\s*:\s*false\b|static\s+ART\s*=\s*false/;
    const hasInlineItems = /\b(?:items|cards|deck|pairs|entries)\s*:\s*\[|\{\s*(?:name|formula|eq)\s*:/.test(code);
    let hasArtFalse = artFalseRe.test(code);
    let impHasFormula = false;
    for (const imp of importedFiles) {
      const impCode = stripJsComments(fs.readFileSync(imp, 'utf8'));
      scanLong(impCode);
      if (artFalseRe.test(impCode)) hasArtFalse = true;
      if (formulaRe.test(impCode)) impHasFormula = true;
    }
    if (longNames.length) {
      add('WARN', 'arcade', 'arcade-long-label', rel, `Arcade item name > 18 chars (${longNames.length}x, e.g. "${longNames[0]}" len=${longNames[0].length})`, 'Shorten arcade deck item names to <= 18 chars to avoid preview card clipping.');
    }
    const needsArtFalse = (hasInlineItems && formulaRe.test(code)) || (!hasInlineItems && impHasFormula) || (importedFiles.length === 0 && formulaRe.test(code));
    if (needsArtFalse && !hasArtFalse) {
      add('WARN', 'arcade', 'arcade-missing-art-false', rel, 'Arcade deck with chemical/math/text items missing art: false', 'Set art: false on text/formula arcade deck items.');
    }
  }

  return findings;
}

export function auditStage2Lesson(bundleDir, lessonId, { stackedH2Level = 'FAIL' } = {}) {
  const findings = [];
  const add = (level, category, code, file, message, fix) => {
    findings.push({ level, category, code, file, message, fix });
  };

  const blockMds = walk(path.join(bundleDir, 'blocks'), (n) => n.endsWith('.md'))
    .filter((f) => matchesLesson(relPosix(bundleDir, f), lessonId));

  for (const abs of blockMds) {
    const rel = relPosix(bundleDir, abs);
    const md = fs.readFileSync(abs, 'utf8').replace(/^\uFEFF/, '');
    const firstLine = md.split(/\r?\n/)[0] || '';
    if (/^##\s+/.test(firstLine)) {
      add(stackedH2Level, 'pedagogy', 'stacked-h2', rel, 'Block markdown starts line 1 with "## " instead of "# " (causes stacked <h2> on Beat 0)', 'Change line 1 heading from "## " to "# ".');
    }
    if (/ -> /.test(stripMdCode(md))) {
      add('WARN', 'visual', 'ascii-arrow', rel, 'Raw " -> " in learner-visible block prose', 'Replace " -> " with Unicode arrow "\u2192".');
    }
  }

  const blockJsons = walk(path.join(bundleDir, 'blocks'), (n) => n.endsWith('.json'))
    .filter((f) => matchesLesson(relPosix(bundleDir, f), lessonId));
  const questionJsons = walk(path.join(bundleDir, 'questions'), (n) => n.endsWith('.json'))
    .filter((f) => matchesLesson(relPosix(bundleDir, f), lessonId));

  // Check poe-predict across blocks & questions
  for (const abs of [...blockJsons, ...questionJsons]) {
    const rel = relPosix(bundleDir, abs);
    const j = safeJson(abs);
    if (!j) continue;
    if (typeof j.type === 'string' && j.type.startsWith('poe-predict') && Array.isArray(j.options)) {
      for (const opt of j.options) {
        if (opt && opt.text !== null && typeof opt.text === 'object') {
          add('FAIL', 'pedagogy', 'poe-option-obj', rel, `poe-predict option "${opt.id || '?'}" has object text instead of plain string`, 'Change poe-predict option.text from { en: ... } to a plain string.');
          break;
        }
      }
    }
  }

  // Group MCQs by scope (questions/L0N or questions/bank) for bias checks
  const mcqByScope = new Map();
  const reasonByScope = new Map();

  for (const abs of questionJsons) {
    const rel = relPosix(bundleDir, abs);
    const j = safeJson(abs);
    if (!j) continue;

    // fill-blank@2 marker check
    if (j.type === 'fill-blank@2' && Array.isArray(j.blanks)) {
      const tmpl = textOf(j.template);
      const missing = j.blanks
        .map((b) => b && b.id)
        .filter((id) => id && !tmpl.includes(`{${id}}`));
      if (missing.length) {
        add('FAIL', 'pedagogy', 'fill-blank-marker', rel, `fill-blank@2 template missing marker(s): ${missing.map((id) => `{${id}}`).join(', ')}`, 'Insert every {id} blank marker into template.en.');
      }
    }

    // semantic-descriptive level3 rubric check
    if (typeof j.type === 'string' && j.type.startsWith('semantic-descriptive')) {
      const rubricIds = new Set((Array.isArray(j.rubric) ? j.rubric : []).map((r) => r && r.id).filter(Boolean));
      const segs = Array.isArray(j.coach?.level3) ? j.coach.level3 : (Array.isArray(j.level3) ? j.level3 : []);
      for (let i = 0; i < segs.length; i++) {
        const seg = segs[i];
        if (!seg || seg.rubricId == null) continue;
        if (!rubricIds.has(seg.rubricId)) {
          add('FAIL', 'pedagogy', 'semantic-rubric', rel, `level3[${i}] references unknown rubricId "${seg.rubricId}"`, 'Set rubricId to an id defined in rubric[].');
        }
        const segText = textOf(seg.text);
        if (!segText.includes('___')) {
          add('FAIL', 'pedagogy', 'semantic-rubric', rel, `level3[${i}] (rubricId="${seg.rubricId}") missing "___" blank`, 'Include "___" in the level3 segment text.');
        }
      }
    }

    // Collect MCQ stats by scope
    const parts = rel.split('/');
    const scope = parts.length >= 2 ? `${parts[0]}/${parts[1]}` : parts[0];

    if (Array.isArray(j.reasons) && j.reasons.length > 0 && j.correctReasonId) {
      const idx = j.reasons.findIndex((r) => r && r.id === j.correctReasonId);
      if (idx >= 0) {
        if (!reasonByScope.has(scope)) reasonByScope.set(scope, []);
        reasonByScope.get(scope).push(idx);
        if (j.reasons.length >= 2) {
          const rKeyLen = textOf(j.reasons[idx].text).trim().length;
          const otherLens = j.reasons
            .filter((_, ri) => ri !== idx)
            .map((r) => textOf(r?.text).trim().length);
          const maxOther = Math.max(...otherLens);
          if (maxOther > 0 && rKeyLen > maxOther * 1.25) {
            add('WARN', 'pedagogy', 'longest-key-item', rel, `Correct reason (${rKeyLen} chars) is >25% longer than longest other reason (${maxOther} chars)`, 'Balance reason lengths so correctReasonId is not telegraphed by length.');
          }
        }
      }
    }

    if (Array.isArray(j.options) && j.options.length >= 2) {
      const correctOpts = j.options.filter((o) => o && (o.isCorrect === true || (j.correctOptionId && o.id === j.correctOptionId)));
      if (correctOpts.length === 1) {
        const keyLen = textOf(correctOpts[0].text).trim().length;
        const distLens = j.options
          .filter((o) => o !== correctOpts[0])
          .map((o) => textOf(o?.text).trim().length);
        const maxDist = Math.max(...distLens);
        const medDist = median(distLens);
        if (maxDist > 0 && keyLen > maxDist * 1.15 && (keyLen - maxDist) >= 15) {
          add('WARN', 'pedagogy', 'longest-key-item', rel, `Correct option (${keyLen} chars) is >15% and >=15 chars longer than longest distractor (${maxDist} chars)`, 'Trim the correct option or expand distractors so length does not telegraph the answer.');
        }
        const strictlyLongestBy15 = keyLen > maxDist && medDist > 0 && keyLen > medDist * 1.15;
        if (!mcqByScope.has(scope)) mcqByScope.set(scope, []);
        mcqByScope.get(scope).push(strictlyLongestBy15);
      }
    }
  }

  for (const [scope, indices] of reasonByScope.entries()) {
    if (indices.length < 4) continue;
    const counts = new Map();
    for (const idx of indices) counts.set(idx, (counts.get(idx) || 0) + 1);
    let bestIdx = 0, bestCount = 0;
    for (const [idx, c] of counts.entries()) {
      if (c > bestCount) { bestCount = c; bestIdx = idx; }
    }
    const ratio = bestCount / indices.length;
    if (ratio >= 0.75) {
      add('WARN', 'pedagogy', 'reason-index-bias', scope, `${bestCount}/${indices.length} (${Math.round(ratio * 100)}%) MCQs place correctReasonId at index ${bestIdx}`, 'Shuffle reasons[] order so correctReasonId is spread across indices.');
    }
  }

  for (const [scope, flags] of mcqByScope.entries()) {
    if (flags.length < 5) continue;
    const hits = flags.filter(Boolean).length;
    const ratio = hits / flags.length;
    if (ratio >= 0.65) {
      add('WARN', 'pedagogy', 'longest-key-bias', scope, `${hits}/${flags.length} (${Math.round(ratio * 100)}%) MCQs have correct option >15% longer than median distractor`, 'Balance distractor lengths so the correct option is not consistently longest.');
    }
  }

  // Scan Stage 2 simulation stubs for click-to-fill spreadsheet grids
  const stubFiles = walk(path.join(bundleDir, 'simulations'), (n) => n.endsWith('.stub.md'))
    .filter((f) => matchesLesson(relPosix(bundleDir, f), lessonId));

  for (const abs of stubFiles) {
    const rel = relPosix(bundleDir, abs);
    const fullText = fs.readFileSync(abs, 'utf8').replace(/^\uFEFF/, '');
    const verbatimIdx = fullText.search(/^##\s+Verbatim\s+slide\s+markdown\b/im);
    const stubBody = verbatimIdx >= 0 ? fullText.slice(0, verbatimIdx) : fullText;

    if (!/^\s*Base\s+class\s*:\s*DomSimulation\b/im.test(stubBody)) continue;
    const hasDrawnVisual = /<svg\b|\bsvg\b|\bcanvas\b|\bapparatus\b|\bspot[\s-]plate\b|\bbeaker\b|\btube\b/i.test(stubBody);
    if (hasDrawnVisual) continue;

    let gridReason = '';
    const rowColRe = /\b(\d+)\s*(?:-\s*row|rows?)\s*(?:by|x|\u00d7)\s*(\d+)\s*(?:-\s*col(?:umn)?|col(?:umn)?s?)\b/gi;
    let m;
    while ((m = rowColRe.exec(stubBody))) {
      const r = Number(m[1]), c = Number(m[2]);
      if (r * c >= 16) { gridReason = `${r}x${c} (${r * c} cells) grid`; break; }
    }
    if (!gridReason) {
      const nxmRe = /\b(\d+)\s*[x\u00d7]\s*(\d+)\b/gi;
      while ((m = nxmRe.exec(stubBody))) {
        const r = Number(m[1]), c = Number(m[2]);
        if (r >= 2 && c >= 2 && r <= 30 && c <= 30 && r * c >= 16) {
          gridReason = `${r}x${c} (${r * c} cells) grid`;
          break;
        }
      }
    }
    let maxCells = 0;
    const cellsRe = /\b(\d+)\s+cells?\b/gi;
    while ((m = cellsRe.exec(stubBody))) {
      const n = Number(m[1]);
      if (n > maxCells) maxCells = n;
    }
    if (!gridReason && maxCells >= 16) {
      gridReason = `${maxCells} cells`;
    }

    if (!gridReason) {
      const hasFillPhrase = /\b(?:fill\s+a\s+cell|fills?\s+one\s+at\s+a\s+time|observation\s+grid|filling\s+grid)\b/i.test(stubBody);
      if (hasFillPhrase) {
        let chipTotal = 0;
        const chipRe = /\b(\d+)\s+(?:[\w-]+\s+)?chips?\b/gi;
        const seenChipMatches = new Set();
        while ((m = chipRe.exec(stubBody))) {
          const key = m[0].toLowerCase();
          if (!seenChipMatches.has(key)) {
            seenChipMatches.add(key);
            chipTotal += Number(m[1]);
          }
        }
        if (maxCells >= 16 || chipTotal >= 10) {
          gridReason = `cell-filling grid with ${chipTotal >= 10 ? `${chipTotal} chips` : `${maxCells} cells`}`;
        }
      }
    }

    if (gridReason) {
      add(
        'FAIL',
        'layout',
        'stub-spreadsheet-grid',
        rel,
        `DomSimulation stub specifies a click-to-fill spreadsheet (${gridReason}) without a drawn visual`,
        'Redesign stub from a cell-filling spreadsheet into a live physical apparatus (SimScene or focal <svg>) where 1 tap tests a case visually + compact summary (<= 3 rows).'
      );
    }
  }

  return findings;
}

function runAudit(bundleDir, lessonFilter) {
  const findings = [];
  const pushFinding = (f) => {
    findings.push({ severity: f.level, category: f.category, code: f.code, file: f.file, message: f.message, fix: f.fix });
  };
  const add = (severity, category, code, file, message, fix) => {
    findings.push({ severity, category, code, file, message, fix });
  };

  const bundleContext = readBundleContext(bundleDir);

  // Gather manifest references and mini-game scene paths across the whole bundle
  const referenced = new Set();
  const miniGameScenes = new Set();
  const jsonDirs = ['lessons', 'banks', 'detours', 'modules', 'blocks', 'questions', 'explanations'];
  const topJsons = ['manifest.json', 'bundle.json'];
  for (const name of topJsons) {
    const f = path.join(bundleDir, name);
    if (fs.existsSync(f)) collectRefsFromObj(safeJson(f), referenced);
  }
  for (const d of jsonDirs) {
    for (const f of walk(path.join(bundleDir, d), (n) => n.endsWith('.json'))) {
      const j = safeJson(f);
      if (!j) continue;
      collectRefsFromObj(j, referenced);
      if (j.type === 'mini-game@1' && typeof j.src === 'string') {
        miniGameScenes.add(j.src.replace(/^\.\//, ''));
      }
    }
  }
  expandJsImports(bundleDir, referenced);

  // 1-4: Scan simulation JS files
  const simFiles = walk(path.join(bundleDir, 'simulations'), (n) => n.endsWith('.js'))
    .filter((f) => matchesLesson(relPosix(bundleDir, f), lessonFilter));

  for (const abs of simFiles) {
    for (const f of auditSceneFile(abs, { bundleDir, miniGameScenes, bundleContext })) {
      pushFinding(f);
    }
  }

  // 5. Pedagogy, Markdown & Question traps
  for (const f of auditStage2Lesson(bundleDir, lessonFilter, { stackedH2Level: 'WARN' })) {
    pushFinding(f);
  }

  // Orphan file check (simulations/*.js, questions/*.json, blocks/*.json)
  const blockJsons = walk(path.join(bundleDir, 'blocks'), (n) => n.endsWith('.json'))
    .filter((f) => matchesLesson(relPosix(bundleDir, f), lessonFilter));
  const questionJsons = walk(path.join(bundleDir, 'questions'), (n) => n.endsWith('.json'))
    .filter((f) => matchesLesson(relPosix(bundleDir, f), lessonFilter));

  for (const abs of [...simFiles, ...questionJsons, ...blockJsons]) {
    const rel = relPosix(bundleDir, abs);
    if (!referenced.has(rel)) {
      add('WARN', 'pedagogy', 'orphan-file', rel, 'File is not referenced by any lesson, detour, block, or bank manifest', 'Wire into a lesson/bank manifest or remove the unused file.');
    }
  }

  return findings;
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isDirectRun) {
  const args = parseCli(process.argv.slice(2));
  if (args.help) {
    console.log(USAGE);
    process.exit(0);
  }
  const bundleDir = args.bundle ? bundleFromArg(args.bundle) : defaultBundle();
  if (!bundleDir) {
    console.error(`No bundle specified and could not auto-detect one.\n${USAGE}`);
    process.exit(2);
  }

  const findings = runAudit(bundleDir, args.lesson);
  const failCount = findings.filter((f) => f.severity === 'FAIL').length;
  const warnCount = findings.filter((f) => f.severity === 'WARN').length;
  const status = failCount > 0 ? 'FAIL' : (warnCount > 0 ? 'WARN' : 'PASS');

  if (args.json) {
    console.log(JSON.stringify({
      bundle: path.basename(bundleDir),
      lesson: args.lesson || null,
      status,
      counts: { fail: failCount, warn: warnCount },
      findings,
    }, null, 2));
  } else {
    const order = ['layout', 'minigame', 'visual', 'arcade', 'pedagogy'];
    console.log(`polish-audit: ${path.basename(bundleDir)}${args.lesson ? ` (${args.lesson})` : ''}`);
    for (const cat of order) {
      const items = findings.filter((f) => f.category === cat);
      if (!items.length) continue;
      const cf = items.filter((f) => f.severity === 'FAIL').length;
      const cw = items.filter((f) => f.severity === 'WARN').length;
      console.log(`\n[${cat}] (${cf} fail, ${cw} warn)`);
      for (const f of items) {
        console.log(`  ${f.severity} [${f.code}] ${f.file}: ${f.message}`);
        console.log(`    fix: ${f.fix}`);
      }
    }
    console.log(`\nPOLISH-AUDIT: ${status} fail=${failCount} warn=${warnCount}`);
  }

  process.exit(args.strict && failCount > 0 ? 1 : 0);
}
