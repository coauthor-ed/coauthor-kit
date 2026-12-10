#!/usr/bin/env node
// episode-verify - generic real-browser Playwright verifier + multi-theme/mobile screenshot shooter
// for any lesson containing a `socratic-episode@1` (v0.3) block.
//
// Usage:
//   node tools/episode-verify.mjs --bundle <dir> --lesson <L01|les-01> [--out <dir>] [--engine <dir>] [--approved]
//
// What it checks (automatically, zero hand-written test scripts needed):
//   1. Starts two local serve-local.py instances (--allow-http-sources --no-discovery) on free ports
//      and stops them cleanly on exit.
//   2. Classic Mode ALL-SLIDE walkthrough: visits every slide of les-NN.json; on socratic-episode@1
//      exercises the misconception/coaching path, intentionally submits a wrong answer on EVERY
//      post-observation graded check (choice, order, multi, numeric), asserts a diagnostic banner
//      appears and the episode routes into a coaching node (never advances past wrong answers!),
//      completes coaching, returns, and submits the right answer. Checks non-empty text, visible
//      MCQ options, non-zero canvas/SVG, Skip<->Next footer, 0 console/page errors, 0 overflow.
//   3. Focus Mode ALL-SLIDE walkthrough: exercises the clean/sound path + NARRATION-STRIP Skip<->Next
//      transitions across every episode step and every other slide in the lesson.
//   4. Mobile & Theme Matrix + PNG screenshots:
//        desktop 1280x720 (quill light, plain light, comic dark) + mobile 390x844 (quill dark).
//
// Exits 0 on PASS, 1 on any FAIL.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const KIT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const has = (k) => args.includes(k);

const bundleArg = opt('--bundle');
const lessonArg = opt('--lesson');
const outArg = opt('--out');
const engineArg = opt('--engine');
const isApprovedFlag = has('--approved');

if (!bundleArg || !lessonArg) {
  console.error('usage: node tools/episode-verify.mjs --bundle <dir> --lesson <L01|les-01> [--out <dir>] [--engine <dir>] [--approved]');
  process.exit(2);
}

const bundleDir = path.resolve(bundleArg);
const nn = String(lessonArg).replace(/^les-|^L/i, '').replace(/\.json$/i, '').padStart(2, '0');
const lessonRel = `lessons/les-${nn}.json`;
const lessonPath = path.join(bundleDir, lessonRel);
if (!fs.existsSync(lessonPath)) {
  console.error(`FAIL lesson not found: ${lessonPath}`);
  process.exit(1);
}

function findEngine() {
  const cands = [engineArg, process.env.COAUTHOR_ENGINE];
  for (const base of [KIT_ROOT, process.cwd(), bundleDir]) {
    for (let d = path.resolve(base), k = 0; k < 6; k++, d = path.dirname(d)) {
      cands.push(d, path.join(d, 'coauthor'));
    }
  }
  return [...new Set(cands.filter(Boolean).map((d) => path.resolve(d)))].find(
    (d) => fs.existsSync(path.join(d, 'tools', 'serve-local.py')) && fs.existsSync(path.join(d, 'src', 'core', 'metacog', 'socraticEpisode.js')),
  );
}

const engineDir = findEngine();
if (!engineDir) {
  console.error('FAIL engine repo not found (pass --engine <coauthor checkout> or set COAUTHOR_ENGINE)');
  process.exit(1);
}

async function loadPlaywright() {
  const tryPaths = [
    process.env.PLAYWRIGHT_PATH,
    'playwright',
    path.join(os.homedir(), '.local', 'lib', 'node_modules', 'playwright', 'index.mjs'),
    path.join(KIT_ROOT, 'node_modules', 'playwright', 'index.mjs'),
  ].filter(Boolean);
  for (const p of tryPaths) {
    try {
      const mod = await import(path.isAbsolute(p) ? pathToFileURL(p).href : p);
      if (mod?.chromium) return mod.chromium;
    } catch { /* try next */ }
  }
  throw new Error('Playwright not found (install playwright or set PLAYWRIGHT_PATH)');
}

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const port = srv.address().port;
      srv.close(() => resolve(port));
    });
  });
}

async function waitHttp(url, timeoutMs = 15000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

const rd = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const manifest = rd(path.join(bundleDir, 'manifest.json'));
const bundleId = manifest.bundleId || path.basename(bundleDir);
const lesson = rd(lessonPath);
const previewMode = !isApprovedFlag && lesson?.authoring?.status !== 'human-approved';

// Find all socratic-episode@1 blocks in this lesson
const episodeByBlockIndex = new Map();
for (let i = 0; i < (lesson.blocks || []).length; i++) {
  const b = lesson.blocks[i];
  const ref = typeof b === 'string' ? b : (b?.blockRef || b?.ref);
  if (!ref) continue;
  const bf = path.join(bundleDir, ref);
  if (!fs.existsSync(bf)) continue;
  const blk = rd(bf);
  if (blk?.type === 'socratic-episode@1') {
    const gf = path.join(bundleDir, blk.episodeRef);
    episodeByBlockIndex.set(i, { block: blk, graph: rd(gf) });
  }
}
if (!episodeByBlockIndex.size) {
  console.error(`FAIL no socratic-episode@1 block found in ${lessonRel}`);
  process.exit(1);
}

const outDir = path.resolve(outArg || path.join(KIT_ROOT, 'build', 'scratch', bundleId, 'verify'));
const shotsDir = path.join(outDir, 'shots');
fs.mkdirSync(shotsDir, { recursive: true });

// Compute nodes strictly after any observe node
function computePostObserveSet(graph) {
  const nodes = graph.nodes || {};
  const adj = (nid) => {
    const n = nodes[nid];
    if (!n) return [];
    const out = [];
    if (typeof n.next === 'string') out.push(n.next);
    if (typeof n.default === 'string') out.push(n.default);
    if (typeof n.onExhausted === 'string') out.push(n.onExhausted);
    for (const r of n.routes || []) if (typeof r?.next === 'string') out.push(r.next);
    return out;
  };
  const seen = new Set();
  const q = [];
  for (const [nid, n] of Object.entries(nodes)) {
    if (n?.kind === 'observe') {
      for (const nx of adj(nid)) if (!seen.has(nx)) { seen.add(nx); q.push(nx); }
    }
  }
  while (q.length) {
    const cur = q.shift();
    for (const nx of adj(cur)) if (!seen.has(nx)) { seen.add(nx); q.push(nx); }
  }
  return seen;
}

// Compute the "correct" target of a post-observation check's route node
function correctTargetOf(graph, nid) {
  const node = graph.nodes?.[nid];
  if (!node || typeof node.next !== 'string') return null;
  const nx = graph.nodes?.[node.next];
  if (!nx || nx.kind !== 'route') return node.next;
  for (const r of nx.routes || []) {
    if (r?.when?.[`@outcome.${nid}`] === 'correct') return r.next;
  }
  return null;
}

// ---------- Page Helpers ----------

async function getSlideDiag(page) {
  return page.evaluate(() => {
    const findDeep = (root, tag) => {
      for (const el of root.querySelectorAll('*')) {
        if (el.tagName === tag) return el;
        if (el.shadowRoot) { const r = findDeep(el.shadowRoot, tag); if (r) return r; }
      }
      return null;
    };
    const collectText = (root) => {
      if (!root) return '';
      let s = '';
      const walk = (n) => {
        if (n.nodeType === 3) s += n.textContent || '';
        else if (n.nodeType === 11) { for (const ch of n.childNodes) walk(ch); }
        else if (n.nodeType === 1) {
          if (n.hidden || getComputedStyle(n).display === 'none' || n.classList?.contains('ep-sr')) return;
          if (n.shadowRoot) walk(n.shadowRoot);
          for (const ch of n.childNodes) walk(ch);
        }
      };
      walk(root);
      return s.replace(/\s+/g, ' ').trim();
    };
    const ls = findDeep(document, 'LESSON-SESSION');
    const sr = ls?.shadowRoot;
    const bc = sr?.querySelector('#block-container');
    const boundary = bc?.firstElementChild;
    const plugin = boundary?.firstElementChild || boundary;
    const tag = plugin?.tagName || null;
    const pSr = plugin?.shadowRoot;
    const mcqOpts = [...(pSr?.querySelectorAll('li.option, button.option, label.option, button.ep-choice-btn') || [])].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });
    const media = [...(pSr?.querySelectorAll('canvas, svg') || [])];
    const hasVisual = media.some((m) => {
      const r = m.getBoundingClientRect();
      return r.width > 40 && r.height > 40;
    });
    const epNodeId = tag === 'SOCRATIC-EPISODE-V1'
      ? (pSr?.querySelector('section.ep-shell')?.getAttribute('data-node-id') || null)
      : null;
    const nextBtn = sr?.querySelector('button.nav-next');
    const narrGo = findDeep(document, 'NARRATION-STRIP')?.shadowRoot?.querySelector('button.go');
    const overflow = document.documentElement.scrollWidth > window.innerWidth + 1;
    const finishVisible = !!sr?.querySelector('.lesson-complete, .completion-card, [data-testid="lesson-complete"]');
    return {
      idx: ls?._currentBlockIndex ?? null,
      total: ls?._totalBlocks ?? null,
      tag,
      epNodeId,
      textLen: collectText(pSr || plugin).length,
      mcqOptCount: mcqOpts.length,
      hasVisual,
      nextLabel: nextBtn?.textContent?.trim() || null,
      narrGoLabel: narrGo?.textContent?.trim() || null,
      overflow,
      completed: !!ls?._engine?._completed || finishVisible,
    };
  });
}

async function footerLabel(page, mode) {
  const d = await getSlideDiag(page);
  return mode === 'focus' ? d.narrGoLabel : d.nextLabel;
}

async function dismissDialogIfOpen(page) {
  const clicked = await page.evaluate(() => {
    const dlg = document.querySelector('dialog[open]');
    if (!dlg) return false;
    const ok = [...dlg.querySelectorAll('button')].find((b) => /^(ok|skip|continue|yes|leave)$/i.test((b.textContent || '').trim()));
    if (ok) { ok.click(); return true; }
    return false;
  });
  if (clicked) await page.waitForTimeout(260);
}

async function advanceShell(page, mode) {
  if (mode === 'focus') {
    await page.evaluate(() => {
      const findDeep = (r, t) => { for (const e of r.querySelectorAll('*')) { if (e.tagName === t) return e; if (e.shadowRoot) { const x = findDeep(e.shadowRoot, t); if (x) return x; } } return null; };
      findDeep(document, 'NARRATION-STRIP')?.shadowRoot?.querySelector('button.go')?.click();
    });
  } else {
    await page.evaluate(() => {
      const findDeep = (r, t) => { for (const e of r.querySelectorAll('*')) { if (e.tagName === t) return e; if (e.shadowRoot) { const x = findDeep(e.shadowRoot, t); if (x) return x; } } return null; };
      findDeep(document, 'LESSON-SESSION')?.shadowRoot?.querySelector('button.nav-next')?.click();
    });
  }
  await page.waitForTimeout(260);
  await dismissDialogIfOpen(page);
}

async function enableFocusMode(page) {
  await page.evaluate(() => {
    const findDeep = (r, t) => { for (const e of r.querySelectorAll('*')) { if (e.tagName === t) return e; if (e.shadowRoot) { const x = findDeep(e.shadowRoot, t); if (x) return x; } } return null; };
    const sr = findDeep(document, 'LESSON-SESSION')?.shadowRoot;
    const btn = [...(sr?.querySelectorAll('button.focus-toggle') || [])].find((b) => b.offsetParent !== null)
      || sr?.querySelector('button.focus-toggle, button[aria-label*="Focus" i], button[title*="Focus" i]');
    if (btn && btn.getAttribute('aria-pressed') !== 'true') btn.click();
  });
  await page.waitForTimeout(380);
}

async function getEpState(page) {
  return page.evaluate(() => {
    const findDeep = (r, t) => { for (const e of r.querySelectorAll('*')) { if (e.tagName === t) return e; if (e.shadowRoot) { const x = findDeep(e.shadowRoot, t); if (x) return x; } } return null; };
    const collect = (n) => {
      if (!n) return '';
      if (n.nodeType === 3) return n.textContent || '';
      let s = '';
      if (n.shadowRoot) s += collect(n.shadowRoot);
      for (const ch of n.childNodes) s += collect(ch);
      return s;
    };
    const sr = findDeep(document, 'SOCRATIC-EPISODE-V1')?.shadowRoot;
    if (!sr) return null;
    const shell = sr.querySelector('section.ep-shell');
    const ack = sr.querySelector('[data-testid="ep-ack-banner"], [data-testid="ep-confirm-banner"], [data-testid="ep-inline-feedback"]');
    const contBtn = sr.querySelector('button[data-testid="ep-continue"]');
    const subBtn = sr.querySelector('button[data-testid="ep-submit"]');
    const exitBadge = sr.querySelector('[data-testid="ep-exit-badge"]');
    const obsReadout = sr.querySelector('[data-testid="ep-obs-readout"]');
    return {
      nodeId: shell?.getAttribute('data-node-id') || null,
      ackText: collect(ack).replace(/\s+/g, ' ').trim(),
      obsText: collect(obsReadout).replace(/\s+/g, ' ').trim(),
      hasContinue: !!contBtn && !contBtn.disabled,
      hasSubmit: !!subBtn,
      exitOutcome: exitBadge?.getAttribute('data-outcome') || null,
    };
  });
}

async function pickEpChoice(page, optId) {
  await page.evaluate((id) => {
    const findDeep = (r, t) => { for (const e of r.querySelectorAll('*')) { if (e.tagName === t) return e; if (e.shadowRoot) { const x = findDeep(e.shadowRoot, t); if (x) return x; } } return null; };
    const sr = findDeep(document, 'SOCRATIC-EPISODE-V1')?.shadowRoot;
    sr?.querySelector(`button[data-option-id="${CSS.escape(id)}"]`)?.click();
  }, optId);
  await page.waitForTimeout(80);
  await page.evaluate(() => {
    const findDeep = (r, t) => { for (const e of r.querySelectorAll('*')) { if (e.tagName === t) return e; if (e.shadowRoot) { const x = findDeep(e.shadowRoot, t); if (x) return x; } } return null; };
    findDeep(document, 'SOCRATIC-EPISODE-V1')?.shadowRoot?.querySelector('button[data-testid="ep-submit"]')?.click();
  });
  await page.waitForTimeout(260);
}

async function pickEpConfidence(page, level) {
  await page.evaluate((lvl) => {
    const findDeep = (r, t) => { for (const e of r.querySelectorAll('*')) { if (e.tagName === t) return e; if (e.shadowRoot) { const x = findDeep(e.shadowRoot, t); if (x) return x; } } return null; };
    const sr = findDeep(document, 'SOCRATIC-EPISODE-V1')?.shadowRoot;
    const cSr = sr?.querySelector('stake-chip')?.shadowRoot;
    const map = { low: 0, medium: 1, high: 2 };
    const btns = [...(cSr?.querySelectorAll('button') || [])];
    if (btns[map[lvl]]) btns[map[lvl]].click();
    else sr?.querySelector(`button[data-confidence="${lvl}"]`)?.click();
  }, level);
  await page.waitForTimeout(90);
  await page.evaluate(() => {
    const findDeep = (r, t) => { for (const e of r.querySelectorAll('*')) { if (e.tagName === t) return e; if (e.shadowRoot) { const x = findDeep(e.shadowRoot, t); if (x) return x; } } return null; };
    findDeep(document, 'SOCRATIC-EPISODE-V1')?.shadowRoot?.querySelector('button[data-testid="ep-submit"]')?.click();
  });
  await page.waitForTimeout(260);
}

async function triggerObservation(page, control, value) {
  const ok = await page.evaluate(({ ctl, val }) => {
    const findDeep = (r, t) => { for (const e of r.querySelectorAll('*')) { if (e.tagName === t) return e; if (e.shadowRoot) { const x = findDeep(e.shadowRoot, t); if (x) return x; } } return null; };
    const sr = findDeep(document, 'SOCRATIC-EPISODE-V1')?.shadowRoot;
    if (!sr) return false;
    // 1. Segmented button
    const seg = sr.querySelector(`button.ep-sim-seg-btn[data-control="${CSS.escape(ctl)}"][data-value="${CSS.escape(String(val))}"]`);
    if (seg) { seg.click(); return true; }
    // 2. Select
    const sel = sr.querySelector(`select#ep-ctl-${CSS.escape(ctl)}`);
    if (sel) {
      sel.value = String(val);
      sel.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
      return true;
    }
    // 3. Slider / range
    const rng = sr.querySelector(`input#ep-ctl-${CSS.escape(ctl)}[type="range"]`);
    if (rng) {
      rng.value = String(val);
      rng.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
      rng.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
      return true;
    }
    // 4. Checkbox / toggle
    const chk = sr.querySelector('input[type="checkbox"]');
    if (chk && (val === true || val === false || val === 'true' || val === 'false')) {
      chk.checked = (val === true || val === 'true');
      chk.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
      return true;
    }
    return false;
  }, { ctl: control, val: value });
  assert.equal(ok, true, `Could not find simulation control "${control}" with value "${value}" in episodeSimHost`);
  await page.waitForTimeout(450);
}

async function clickEpContinue(page, mode) {
  if (mode === 'focus') {
    await advanceShell(page, 'focus');
  } else {
    await page.evaluate(() => {
      const findDeep = (r, t) => { for (const e of r.querySelectorAll('*')) { if (e.tagName === t) return e; if (e.shadowRoot) { const x = findDeep(e.shadowRoot, t); if (x) return x; } } return null; };
      findDeep(document, 'SOCRATIC-EPISODE-V1')?.shadowRoot?.querySelector('button[data-testid="ep-continue"]')?.click();
    });
    await page.waitForTimeout(260);
  }
}

async function submitOrder(page, targetOrder) {
  for (let i = 0; i < targetOrder.length; i++) {
    const want = targetOrder[i];
    for (let guard = 0; guard < 12; guard++) {
      const curIds = await page.evaluate(() => {
        const findDeep = (r, t) => { for (const e of r.querySelectorAll('*')) { if (e.tagName === t) return e; if (e.shadowRoot) { const x = findDeep(e.shadowRoot, t); if (x) return x; } } return null; };
        const rows = [...(findDeep(document, 'SOCRATIC-EPISODE-V1')?.shadowRoot?.querySelectorAll('li.ep-order-row[data-item-id]') || [])];
        return rows.map((r) => r.getAttribute('data-item-id'));
      });
      const cur = curIds.indexOf(want);
      if (cur === i || cur < 0) break;
      await page.evaluate(({ idx, dir }) => {
        const findDeep = (r, t) => { for (const e of r.querySelectorAll('*')) { if (e.tagName === t) return e; if (e.shadowRoot) { const x = findDeep(e.shadowRoot, t); if (x) return x; } } return null; };
        const rows = [...(findDeep(document, 'SOCRATIC-EPISODE-V1')?.shadowRoot?.querySelectorAll('li.ep-order-row[data-item-id]') || [])];
        rows[idx]?.querySelector(`button[data-move="${dir}"]`)?.click();
      }, { idx: cur, dir: cur > i ? 'up' : 'down' });
      await page.waitForTimeout(40);
    }
  }
  await page.evaluate(() => {
    const findDeep = (r, t) => { for (const e of r.querySelectorAll('*')) { if (e.tagName === t) return e; if (e.shadowRoot) { const x = findDeep(e.shadowRoot, t); if (x) return x; } } return null; };
    findDeep(document, 'SOCRATIC-EPISODE-V1')?.shadowRoot?.querySelector('button[data-testid="ep-submit"]')?.click();
  });
  await page.waitForTimeout(280);
}

async function submitMulti(page, wantIds) {
  await page.evaluate((ids) => {
    const findDeep = (r, t) => { for (const e of r.querySelectorAll('*')) { if (e.tagName === t) return e; if (e.shadowRoot) { const x = findDeep(e.shadowRoot, t); if (x) return x; } } return null; };
    const sr = findDeep(document, 'SOCRATIC-EPISODE-V1')?.shadowRoot;
    for (const b of sr?.querySelectorAll('button[data-option-id]') || []) {
      const id = b.getAttribute('data-option-id');
      const on = b.getAttribute('aria-pressed') === 'true' || b.classList.contains('is-selected');
      const should = ids.includes(id);
      if (on !== should) b.click();
    }
  }, wantIds);
  await page.waitForTimeout(90);
  await page.evaluate(() => {
    const findDeep = (r, t) => { for (const e of r.querySelectorAll('*')) { if (e.tagName === t) return e; if (e.shadowRoot) { const x = findDeep(e.shadowRoot, t); if (x) return x; } } return null; };
    findDeep(document, 'SOCRATIC-EPISODE-V1')?.shadowRoot?.querySelector('button[data-testid="ep-submit"]')?.click();
  });
  await page.waitForTimeout(280);
}

async function submitNumeric(page, rawValue, unit) {
  await page.evaluate(({ val, u }) => {
    const findDeep = (r, t) => { for (const e of r.querySelectorAll('*')) { if (e.tagName === t) return e; if (e.shadowRoot) { const x = findDeep(e.shadowRoot, t); if (x) return x; } } return null; };
    const sr = findDeep(document, 'SOCRATIC-EPISODE-V1')?.shadowRoot;
    const inp = sr?.querySelector('input.ep-numeric-input, input[type="text"], input[type="number"]');
    if (!inp) throw new Error('Numeric input not found');
    inp.value = String(val);
    inp.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    inp.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
    if (u) {
      const uSel = sr.querySelector('select.ep-unit-select, select');
      if (uSel) {
        uSel.value = u;
        uSel.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
      }
      const uBtn = [...(sr.querySelectorAll('button[data-unit]') || [])].find((b) => b.getAttribute('data-unit') === u);
      if (uBtn) uBtn.click();
    }
  }, { val: rawValue, u: unit });
  await page.waitForTimeout(90);
  await page.evaluate(() => {
    const findDeep = (r, t) => { for (const e of r.querySelectorAll('*')) { if (e.tagName === t) return e; if (e.shadowRoot) { const x = findDeep(e.shadowRoot, t); if (x) return x; } } return null; };
    findDeep(document, 'SOCRATIC-EPISODE-V1')?.shadowRoot?.querySelector('button[data-testid="ep-submit"]')?.click();
  });
  await page.waitForTimeout(280);
}

// Drive any socratic-episode@1 graph cleanly
async function driveEpisode(page, graph, mode, opts = {}) {
  const postObs = computePostObserveSet(graph);
  const testedMistake = new Set();
  const visited = [];
  const coachingLoops = [];
  let tookEntryShot = false;
  let tookObsShot = false;
  let tookCoachShot = false;

  for (let step = 0; step < 50; step++) {
    const st = await getEpState(page);
    assert.ok(st && st.nodeId, `Episode shell missing at step ${step}`);
    const nid = st.nodeId;
    const node = graph.nodes[nid];
    assert.ok(node, `Unknown nodeId "${nid}"`);
    visited.push(nid);

    const diag = await getSlideDiag(page);
    assert.ok(diag.textLen > 10, `Empty prompt text on episode node "${nid}"`);
    assert.equal(diag.overflow, false, `Horizontal overflow on episode node "${nid}" (${mode})`);
    if (node.simulationState) {
      assert.equal(diag.hasVisual, true, `Simulation canvas/SVG missing or zero-size on "${nid}"`);
    }

    if (opts.shotPrefix && !tookEntryShot) {
      await page.waitForTimeout(850);
      await page.screenshot({ path: path.join(shotsDir, `${opts.shotPrefix}-entry.png`) });
      tookEntryShot = true;
    }

    if (node.kind === 'exit') {
      const fl = await footerLabel(page, mode);
      assert.ok(/next|finish|done/i.test(fl || ''), `Expected Next/Finish footer on exit "${nid}" in ${mode}, got "${fl}"`);
      if (opts.shotPrefix) {
        await page.screenshot({ path: path.join(shotsDir, `${opts.shotPrefix}-exit.png`) });
      }
      return { visited, exitNodeId: nid, exitOutcome: st.exitOutcome, coachingLoops };
    }

    if (node.kind === 'explain') {
      const fl = await footerLabel(page, mode);
      if (mode === 'focus') {
        assert.ok(/next|continue/i.test(fl || ''), `Focus explain "${nid}" should show Next/Continue, got "${fl}"`);
      }
      await clickEpContinue(page, mode);
      continue;
    }

    if (node.kind === 'observe') {
      if (opts.shotPrefix && !tookObsShot && !(node.scaffold && node.scaffold.length)) {
        await page.waitForTimeout(850);
        await page.screenshot({ path: path.join(shotsDir, `${opts.shotPrefix}-observe.png`) });
        tookObsShot = true;
      }
      if (mode === 'classic' && !(node.scaffold && node.scaffold.length)) {
        const clip = await page.evaluate(() => {
          const findDeep = (r, t) => { for (const e of r.querySelectorAll('*')) { if (e.tagName === t) return e; if (e.shadowRoot) { const x = findDeep(e.shadowRoot, t); if (x) return x; } } return null; };
          if (window.innerWidth < 1000) return null;
          const lsSr = findDeep(document, 'LESSON-SESSION')?.shadowRoot;
          const nextBtn = lsSr?.querySelector('button.nav-next');
          const footer = nextBtn?.closest('footer, .lesson-footer, .nav-bar, .session-footer') || nextBtn?.parentElement;
          const footerTop = footer ? footer.getBoundingClientRect().top : window.innerHeight;
          const epSr = findDeep(document, 'SOCRATIC-EPISODE-V1')?.shadowRoot;
          const ctls = [...(epSr?.querySelectorAll('button.ep-sim-seg-btn, select[id^="ep-ctl-"], input[id^="ep-ctl-"]') || [])]
            .filter((el) => el.getBoundingClientRect().height > 0);
          if (!ctls.length) return null;
          const maxBottom = Math.max(...ctls.map((el) => el.getBoundingClientRect().bottom));
          const maxRight = Math.max(...ctls.map((el) => el.getBoundingClientRect().right));
          return {
            maxBottom: Math.round(maxBottom),
            maxRight: Math.round(maxRight),
            footerTop: Math.round(footerTop),
            vw: window.innerWidth,
            vh: window.innerHeight,
            belowFoldPx: Math.max(0, Math.round(maxBottom - footerTop)),
          };
        });
        if (clip) {
          if (clip.maxRight > clip.vw + 2) {
            throw new Error(`CONTROL BAR HORIZONTALLY CLIPPED ON "${nid}": right=${clip.maxRight}px > viewport=${clip.vw}px`);
          }
          if (clip.belowFoldPx > 180) {
            throw new Error(`SCENE TOO TALL ON "${nid}": interactive control sits ${clip.belowFoldPx}px below desktop footer (${clip.maxBottom}px vs ${clip.footerTop}px). Compact scene height (SimScene H/W<=0.68; SvgScene stageHeight(st)<=340 landscape).`);
          }
          if (clip.belowFoldPx > 0) {
            console.log(`  WARN observe control bar on "${nid}" sits ${clip.belowFoldPx}px below 1280x720 fold (${clip.maxBottom}px vs footer ${clip.footerTop}px); consider compacting height slightly`);
          }
        }
      }
      if (opts.shotPrefix && !tookCoachShot && node.scaffold && node.scaffold.length) {
        await page.waitForTimeout(850);
        await page.screenshot({ path: path.join(shotsDir, `${opts.shotPrefix}-coaching.png`) });
        tookCoachShot = true;
      }
      const reqs = [];
      if (node.requiredObservation) reqs.push(node.requiredObservation);
      if (Array.isArray(node.requiredObservations)) reqs.push(...node.requiredObservations);
      for (const rq of reqs) {
        await triggerObservation(page, rq.control, rq.value);
      }
      await page.waitForTimeout(250);
      if (mode === 'focus') {
        const fl = await footerLabel(page, mode);
        assert.ok(/next|continue/i.test(fl || ''), `Focus satisfied observe "${nid}" should show Next, got "${fl}"`);
      }
      await clickEpContinue(page, mode);
      continue;
    }

    if (node.kind === 'confidence') {
      const fl = await footerLabel(page, mode);
      assert.ok(/skip/i.test(fl || ''), `Expected Skip footer on confidence "${nid}" in ${mode}, got "${fl}"`);
      await pickEpConfidence(page, opts.preferMisconception ? 'high' : 'medium');
      continue;
    }

    const isGraded = (node.kind === 'choice' && !!node.correctOptionId)
      || node.kind === 'order' || node.kind === 'multi' || node.kind === 'numeric';

    // Pre-observation choice (ungraded)
    if (node.kind === 'choice' && !node.correctOptionId) {
      const fl = await footerLabel(page, mode);
      assert.ok(/skip/i.test(fl || ''), `Expected Skip footer on pre-obs choice "${nid}" in ${mode}, got "${fl}"`);
      const optsArr = node.options || [];
      let pick = optsArr[0]?.id;
      if (opts.preferMisconception) {
        const mcOpt = optsArr.find((o) => !!o.misconception);
        if (mcOpt) pick = mcOpt.id;
      } else {
        let soundId = null;
        if (node.storeAs) {
          for (const rn of Object.values(graph.nodes || {})) {
            if (rn?.kind !== 'route') continue;
            for (const r of rn.routes || []) {
              const want = r?.when?.[node.storeAs];
              const tgt = graph.nodes?.[r?.next];
              if (typeof want === 'string' && tgt && !tgt.scaffold && optsArr.some((o) => o.id === want)) {
                soundId = want;
                break;
              }
            }
            if (soundId) break;
          }
        }
        const cleanOpt = (soundId && optsArr.find((o) => o.id === soundId))
          || optsArr.find((o) => !o.misconception && !/don'?t know|not sure|unsure|guessing/i.test(o.text?.en || ''));
        if (cleanOpt) pick = cleanOpt.id;
      }
      await pickEpChoice(page, pick);
      continue;
    }

    // Post-observation graded checks: test mastery-gated coaching on 1st visit when opts.testCoaching is on!
    if (isGraded && postObs.has(nid) && opts.testCoaching && !testedMistake.has(nid)) {
      testedMistake.add(nid);
      const corrTarget = correctTargetOf(graph, nid);

      if (node.kind === 'choice') {
        const wrong = (node.options || []).find((o) => o.id !== node.correctOptionId && o.misconception)
          || (node.options || []).find((o) => o.id !== node.correctOptionId);
        assert.ok(wrong, `No wrong option found on graded choice "${nid}"`);
        await pickEpChoice(page, wrong.id);
      } else if (node.kind === 'order') {
        const rev = [...(node.correctOrder || [])].reverse();
        await submitOrder(page, rev);
      } else if (node.kind === 'multi') {
        const trap = (node.options || []).find((o) => !(node.correctOptionIds || []).includes(o.id) && o.misconception)
          || (node.options || []).find((o) => !(node.correctOptionIds || []).includes(o.id));
        const wrongIds = trap ? [trap.id] : [];
        await submitMulti(page, wrongIds);
      } else if (node.kind === 'numeric') {
        const wv = (node.wrongValues || [])[0];
        const val = wv ? wv.value : (Number(node.answer) + 999);
        await submitNumeric(page, val, node.units?.[0]);
      }

      const after = await getEpState(page);
      assert.ok(after && after.nodeId, `Missing shell after wrong submit on "${nid}"`);
      if (corrTarget && after.nodeId === corrTarget) {
        throw new Error(`MASTERY GATE VIOLATION: wrong answer on "${nid}" advanced directly to correct target "${corrTarget}"!`);
      }
      assert.ok(after.ackText.length > 0, `Expected diagnostic feedback banner after wrong answer on "${nid}", got empty banner`);
      coachingLoops.push({ check: nid, coachedBy: after.nodeId, diagnostic: after.ackText.slice(0, 100) });
      continue;
    }

    // Submit the correct answer on graded checks
    if (node.kind === 'choice') {
      await pickEpChoice(page, node.correctOptionId);
    } else if (node.kind === 'order') {
      await submitOrder(page, node.correctOrder);
      // Order nodes show in-place green confirmation before continuing!
      await page.waitForFunction(() => {
        const findDeep = (r, t) => { for (const e of r.querySelectorAll('*')) { if (e.tagName === t) return e; if (e.shadowRoot) { const x = findDeep(e.shadowRoot, t); if (x) return x; } } return null; };
        return !!findDeep(document, 'SOCRATIC-EPISODE-V1')?.shadowRoot?.querySelector('[data-testid="ep-confirm-banner"]');
      }, { timeout: 8000 });
      const fl = await footerLabel(page, mode);
      assert.ok(/next/i.test(fl || ''), `Confirmed order "${nid}" should flip footer to Next in ${mode}, got "${fl}"`);
      await clickEpContinue(page, mode);
    } else if (node.kind === 'multi') {
      await submitMulti(page, node.correctOptionIds);
    } else if (node.kind === 'numeric') {
      await submitNumeric(page, node.answer, node.units?.[0]);
    }
  }
  throw new Error('Episode did not reach an exit node within 50 steps');
}

async function openLesson(context, appBase, courseManifestUrl, opts = {}) {
  const page = await context.newPage();
  const errors = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`); });
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));

  if (opts.viewport) await page.setViewportSize(opts.viewport);
  await page.emulateMedia({ colorScheme: opts.theme === 'dark' ? 'dark' : 'light' });

  await page.addInitScript(({ look, theme }) => {
    try {
      const l = look || 'quill';
      const t = theme || 'light';
      for (const k of ['coauthor:look', 'coauthor_look', 'coauthor-look', 'coauthor:preferredLook']) localStorage.setItem(k, l);
      for (const k of ['coauthor:theme', 'coauthor_theme', 'coauthor-theme', 'coauthor:preferredTheme', 'theme']) localStorage.setItem(k, t);
      document.documentElement.setAttribute('data-look', l);
      document.documentElement.setAttribute('data-theme', t);
    } catch { /* ignore */ }
  }, { look: opts.look || 'quill', theme: opts.theme || 'light' });

  const q = new URLSearchParams();
  if (previewMode) q.set('preview', 'true');
  q.set('remoteManifestUrl', courseManifestUrl);
  const url = `${appBase}/?${q.toString()}#/lesson/courses/${bundleId}/${lessonRel}`;
  await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });

  await page.waitForFunction(() => {
    const findDeep = (r, t) => { for (const e of r.querySelectorAll('*')) { if (e.tagName === t) return e; if (e.shadowRoot) { const x = findDeep(e.shadowRoot, t); if (x) return x; } } return null; };
    const ls = findDeep(document, 'LESSON-SESSION');
    const bc = ls?.shadowRoot?.querySelector('#block-container');
    return !!(bc && bc.firstElementChild);
  }, { timeout: 25000 });
  await page.waitForTimeout(450);

  if (opts.look || opts.theme) {
    await page.evaluate(({ look, theme }) => {
      if (look) document.documentElement.setAttribute('data-look', look);
      if (theme) document.documentElement.setAttribute('data-theme', theme);
    }, { look: opts.look, theme: opts.theme });
    await page.waitForTimeout(200);
  }
  return { page, errors };
}

async function walkAllSlides(context, appBase, courseManifestUrl, mode, opts = {}) {
  const { page, errors } = await openLesson(context, appBase, courseManifestUrl, opts);
  if (mode === 'focus') await enableFocusMode(page);

  const slideLog = [];
  let epResult = null;
  const totalExpected = (lesson.blocks || []).length;

  for (let guard = 0; guard < totalExpected + 15; guard++) {
    let d = await getSlideDiag(page);
    if (d.completed) break;
    assert.ok(d.tag, `Missing plugin element at slide ${d.idx}`);
    assert.ok(d.textLen > 0 || d.hasVisual, `Empty slide ${d.idx} (${d.tag})`);
    assert.equal(d.overflow, false, `Horizontal overflow on slide ${d.idx} (${d.tag}) in ${mode}`);

    // Stepped POE/MCQ slides reveal options only after clicking "Show full" (ProgressiveDisclosureMixin)
    if ((d.tag === 'MCQ-SINGLE-V2' || d.tag === 'POE-PREDICT-V1') && d.mcqOptCount < 2) {
      await page.evaluate(() => {
        const findDeep = (r, t) => { for (const e of r.querySelectorAll('*')) { if (e.tagName === t) return e; if (e.shadowRoot) { const x = findDeep(e.shadowRoot, t); if (x) return x; } } return null; };
        const ls = findDeep(document, 'LESSON-SESSION');
        const p = ls?.shadowRoot?.querySelector('#block-container')?.firstElementChild?.firstElementChild;
        const btn = [...(p?.shadowRoot?.querySelectorAll('button') || [])].find((b) => /^show full$/i.test((b.textContent || '').trim()));
        btn?.click();
      });
      await page.waitForTimeout(350);
      d = await getSlideDiag(page);
    }

    if (d.tag === 'MCQ-SINGLE-V2' || d.tag === 'POE-PREDICT-V1') {
      assert.ok(d.mcqOptCount >= 2, `Slide ${d.idx} (${d.tag}) rendered only ${d.mcqOptCount} clickable options`);
      await page.evaluate(() => {
        const findDeep = (r, t) => { for (const e of r.querySelectorAll('*')) { if (e.tagName === t) return e; if (e.shadowRoot) { const x = findDeep(e.shadowRoot, t); if (x) return x; } } return null; };
        const ls = findDeep(document, 'LESSON-SESSION');
        const p = ls?.shadowRoot?.querySelector('#block-container')?.firstElementChild?.firstElementChild;
        p?.shadowRoot?.querySelector('li.option, button.option')?.click();
      });
      await page.waitForTimeout(100);
      await page.evaluate(() => {
        const findDeep = (r, t) => { for (const e of r.querySelectorAll('*')) { if (e.tagName === t) return e; if (e.shadowRoot) { const x = findDeep(e.shadowRoot, t); if (x) return x; } } return null; };
        findDeep(document, 'LESSON-SESSION')?.shadowRoot?.querySelector('button.nav-check')?.click();
      });
      await page.waitForTimeout(200);
    }

    if (d.tag === 'SOCRATIC-EPISODE-V1') {
      const epInfo = episodeByBlockIndex.get(d.idx) || [...episodeByBlockIndex.values()][0];
      epResult = await driveEpisode(page, epInfo.graph, mode, {
        preferMisconception: mode === 'classic',
        testCoaching: mode === 'classic',
        shotPrefix: mode === 'classic' ? 'desktop-quill-light' : null,
      });
    }

    slideLog.push({ idx: d.idx, tag: d.tag, textLen: d.textLen, mcqOptCount: d.mcqOptCount, hasVisual: d.hasVisual });

    const prevIdx = d.idx;
    await advanceShell(page, mode);
    await page.waitForTimeout(250);
    const after = await getSlideDiag(page);
    if (after.completed) break;
    // In Focus mode, multi-beat content blocks need extra Next clicks to finish beats before changing slide
    if (after.idx === prevIdx) {
      for (let b = 0; b < 12; b++) {
        await advanceShell(page, mode);
        const cur = await getSlideDiag(page);
        if (cur.completed || cur.idx !== prevIdx) break;
      }
    }
  }

  await page.close();
  assert.equal(errors.length, 0, `${mode} mode console/page errors: ${errors.join(' | ')}`);
  const uniqueSlides = new Set(slideLog.map((s) => s.idx)).size;
  assert.ok(uniqueSlides >= totalExpected, `${mode} mode visited ${uniqueSlides}/${totalExpected} slides`);
  return { slidesVisited: uniqueSlides, totalSlides: totalExpected, epResult };
}

// ---------- Main Runner ----------

const appPort = await freePort();
const coursePort = await freePort();
const serveScript = path.join(engineDir, 'tools', 'serve-local.py');
const courseServeRoot = path.dirname(bundleDir);
const bundleFolder = path.basename(bundleDir);

const appProc = spawn('python3', [serveScript, '--host', '127.0.0.1', '--port', String(appPort), '--root', engineDir, '--allow-http-sources', '--no-discovery'], {
  cwd: engineDir, stdio: 'ignore',
});
const courseProc = spawn('python3', [serveScript, '--host', '127.0.0.1', '--port', String(coursePort), '--root', courseServeRoot, '--allow-http-sources', '--no-discovery'], {
  cwd: courseServeRoot, stdio: 'ignore',
});

let browser;
const report = { bundleId, lesson: lessonRel, previewMode, checks: {}, status: 'FAIL' };

try {
  const appBase = `http://127.0.0.1:${appPort}`;
  const manifestUrl = `http://127.0.0.1:${coursePort}/${bundleFolder}/manifest.json`;
  await Promise.all([waitHttp(`${appBase}/index.html`), waitHttp(manifestUrl)]);

  const chromium = await loadPlaywright();
  browser = await chromium.launch({ headless: true });

  // 1. Classic Mode ALL-SLIDE + Mastery-Gated Coaching
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    report.checks.classic = await walkAllSlides(ctx, appBase, manifestUrl, 'classic', { look: 'quill', theme: 'light' });
    await ctx.close();
    const cOut = report.checks.classic?.epResult?.exitOutcome;
    assert.ok(cOut === 'supported' || cOut === 'complete', `Classic coached walk exited with "${cOut}" (${report.checks.classic?.epResult?.exitNodeId}) instead of "supported"/"complete" - check route @outcome.<nodeId> keys and coaching loops!`);
  }

  // 2. Focus Mode ALL-SLIDE + Sound Path + Skip<->Next
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    report.checks.focus = await walkAllSlides(ctx, appBase, manifestUrl, 'focus', { look: 'quill', theme: 'light' });
    await ctx.close();
    const fOut = report.checks.focus?.epResult?.exitOutcome;
    assert.equal(fOut, 'complete', `Focus sound happy-path walk exited with "${fOut}" (${report.checks.focus?.epResult?.exitNodeId}) instead of "complete" - a correct answer failed to match its route (check @outcome.<nodeId> vs storeAs!)`);
  }

  // 3. Mobile & Theme Matrix (plain light, comic dark, mobile 390x844 quill dark)
  const matrix = [
    { name: 'desktop-plain-light', viewport: { width: 1280, height: 720 }, look: 'plain', theme: 'light' },
    { name: 'desktop-comic-dark', viewport: { width: 1280, height: 720 }, look: 'comic', theme: 'dark' },
    { name: 'mobile-quill-dark', viewport: { width: 390, height: 844 }, look: 'quill', theme: 'dark' },
  ];
  report.checks.matrix = [];
  const epIdx = [...episodeByBlockIndex.keys()][0];
  for (const m of matrix) {
    const ctx = await browser.newContext({ viewport: m.viewport });
    const { page, errors } = await openLesson(ctx, appBase, manifestUrl, m);
    // Walk beat-by-beat until the episode slide is active (handles multi-beat & stepped POE/MCQ slides before it)
    for (let s = 0; s < 80; s++) {
      const cur = await getSlideDiag(page);
      if (cur.tag === 'SOCRATIC-EPISODE-V1' || cur.completed) break;
      if (cur.tag === 'MCQ-SINGLE-V2' || cur.tag === 'POE-PREDICT-V1') {
        if (cur.mcqOptCount < 2) {
          await page.evaluate(() => {
            const findDeep = (r, t) => { for (const e of r.querySelectorAll('*')) { if (e.tagName === t) return e; if (e.shadowRoot) { const x = findDeep(e.shadowRoot, t); if (x) return x; } } return null; };
            const ls = findDeep(document, 'LESSON-SESSION');
            const p = ls?.shadowRoot?.querySelector('#block-container')?.firstElementChild?.firstElementChild;
            const btn = [...(p?.shadowRoot?.querySelectorAll('button') || [])].find((b) => /^show full$/i.test((b.textContent || '').trim()));
            btn?.click();
          });
          await page.waitForTimeout(260);
        }
        const now = await getSlideDiag(page);
        if (now.mcqOptCount >= 2) {
          await page.evaluate(() => {
            const findDeep = (r, t) => { for (const e of r.querySelectorAll('*')) { if (e.tagName === t) return e; if (e.shadowRoot) { const x = findDeep(e.shadowRoot, t); if (x) return x; } } return null; };
            const ls = findDeep(document, 'LESSON-SESSION');
            const p = ls?.shadowRoot?.querySelector('#block-container')?.firstElementChild?.firstElementChild;
            p?.shadowRoot?.querySelector('li.option, button.option')?.click();
          });
          await page.waitForTimeout(100);
          await page.evaluate(() => {
            const findDeep = (r, t) => { for (const e of r.querySelectorAll('*')) { if (e.tagName === t) return e; if (e.shadowRoot) { const x = findDeep(e.shadowRoot, t); if (x) return x; } } return null; };
            findDeep(document, 'LESSON-SESSION')?.shadowRoot?.querySelector('button.nav-check')?.click();
          });
          await page.waitForTimeout(200);
        }
      }
      await advanceShell(page, 'classic');
      await page.waitForTimeout(200);
    }
    await page.waitForTimeout(850);
    const d = await getSlideDiag(page);
    assert.equal(d.tag, 'SOCRATIC-EPISODE-V1', `Did not reach episode slide in ${m.name} (got ${d.tag})`);
    assert.equal(d.overflow, false, `Overflow in ${m.name}`);
    assert.ok(d.textLen > 10, `Empty episode text in ${m.name}`);
    assert.equal(d.hasVisual, true, `Simulation missing in ${m.name}`);
    await page.screenshot({ path: path.join(shotsDir, `${m.name}-entry.png`) });
    await page.close();
    await ctx.close();
    assert.equal(errors.length, 0, `${m.name} console/page errors: ${errors.join(' | ')}`);
    report.checks.matrix.push({ name: m.name, overflow: false, errors: 0, shot: `shots/${m.name}-entry.png` });
  }

  // 4. "I don't know" never asks confidence + multi-wrong-answer distinct tailored feedback check
  {
    const epInfo = [...episodeByBlockIndex.values()][0];
    const graph = epInfo.graph;
    const DK_RE = /(?:dont|don'?t)[-_ ]?know|not[-_ ]?sure|unsure|no[-_ ]?idea/i;
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const { page, errors } = await openLesson(ctx, appBase, manifestUrl, { look: 'quill', theme: 'light' });
    for (let s = 0; s < 80; s++) {
      const cur = await getSlideDiag(page);
      if (cur.tag === 'SOCRATIC-EPISODE-V1' || cur.completed) break;
      if (cur.tag === 'MCQ-SINGLE-V2' || cur.tag === 'POE-PREDICT-V1') {
        if (cur.mcqOptCount < 2) {
          await page.evaluate(() => {
            const findDeep = (r, t) => { for (const e of r.querySelectorAll('*')) { if (e.tagName === t) return e; if (e.shadowRoot) { const x = findDeep(e.shadowRoot, t); if (x) return x; } } return null; };
            const ls = findDeep(document, 'LESSON-SESSION');
            const p = ls?.shadowRoot?.querySelector('#block-container')?.firstElementChild?.firstElementChild;
            const btn = [...(p?.shadowRoot?.querySelectorAll('button') || [])].find((b) => /^show full$/i.test((b.textContent || '').trim()));
            btn?.click();
          });
          await page.waitForTimeout(240);
        }
        const now = await getSlideDiag(page);
        if (now.mcqOptCount >= 2) {
          await page.evaluate(() => {
            const findDeep = (r, t) => { for (const e of r.querySelectorAll('*')) { if (e.tagName === t) return e; if (e.shadowRoot) { const x = findDeep(e.shadowRoot, t); if (x) return x; } } return null; };
            const ls = findDeep(document, 'LESSON-SESSION');
            const p = ls?.shadowRoot?.querySelector('#block-container')?.firstElementChild?.firstElementChild;
            p?.shadowRoot?.querySelector('li.option, button.option')?.click();
          });
          await page.waitForTimeout(90);
          await page.evaluate(() => {
            const findDeep = (r, t) => { for (const e of r.querySelectorAll('*')) { if (e.tagName === t) return e; if (e.shadowRoot) { const x = findDeep(e.shadowRoot, t); if (x) return x; } } return null; };
            findDeep(document, 'LESSON-SESSION')?.shadowRoot?.querySelector('button.nav-check')?.click();
          });
          await page.waitForTimeout(180);
        }
      }
      await advanceShell(page, 'classic');
      await page.waitForTimeout(180);
    }

    // 4a. Select "I don't know" / "not sure" if present on entry choice (or next choice) and assert NO confidence node appears!
    let pickedDk = false;
    const dkTrail = [];
    for (let step = 0; step < 10; step++) {
      const st = await getEpState(page);
      if (!st?.nodeId) break;
      const node = graph.nodes[st.nodeId];
      dkTrail.push(`${st.nodeId}[${node?.kind}]`);
      if (pickedDk && node?.kind === 'confidence') {
        throw new Error(`DONT-KNOW CONFIDENCE BUG: after picking "I don't know", episode still asked confidence node "${st.nodeId}"! Trail: ${dkTrail.join(' -> ')}`);
      }
      if (node?.kind === 'observe') break;
      if (node?.kind === 'explain') { await clickEpContinue(page, 'classic'); continue; }
      if (node?.kind === 'choice' && !node.correctOptionId) {
        const dkOpt = (node.options || []).find((o) => DK_RE.test(String(o?.id || '')) || DK_RE.test(o?.text?.en || ''));
        if (dkOpt) {
          pickedDk = true;
          await pickEpChoice(page, dkOpt.id);
          continue;
        }
        await pickEpChoice(page, node.options[0].id);
        continue;
      }
      break;
    }

    // 4b. Complete observe, then on the first post-observation choice check with >=2 wrong options,
    // verify 2 consecutive different wrong answers produce 2 distinct diagnostic banners and STILL loop back!
    let distinctChecks = null;
    for (let step = 0; step < 12; step++) {
      const st = await getEpState(page);
      if (!st?.nodeId) break;
      const node = graph.nodes[st.nodeId];
      if (!node || node.kind === 'exit') break;
      if (node.kind === 'observe') {
        const reqs = [];
        if (node.requiredObservation) reqs.push(node.requiredObservation);
        if (Array.isArray(node.requiredObservations)) reqs.push(...node.requiredObservations);
        for (const rq of reqs) await triggerObservation(page, rq.control, rq.value);
        await clickEpContinue(page, 'classic');
        continue;
      }
      if (node.kind === 'explain') { await clickEpContinue(page, 'classic'); continue; }
      if (node.kind === 'choice' && node.correctOptionId) {
        const wrongs = (node.options || []).filter((o) => o.id !== node.correctOptionId);
        if (wrongs.length >= 2) {
          const checkId = st.nodeId;
          // Wrong #1
          await pickEpChoice(page, wrongs[0].id);
          const after1 = await getEpState(page);
          const diag1 = after1?.ackText || '';
          const coach1 = after1?.nodeId;
          assert.ok(diag1.length > 0, `Missing diagnostic feedback on wrong option "${wrongs[0].id}" of "${checkId}"`);
          // Complete coaching #1 until back at checkId
          for (let h = 0; h < 6; h++) {
            const cur = await getEpState(page);
            if (cur?.nodeId === checkId) break;
            const cn = graph.nodes[cur?.nodeId];
            if (cn?.kind === 'observe') {
              const reqs = [];
              if (cn.requiredObservation) reqs.push(cn.requiredObservation);
              if (Array.isArray(cn.requiredObservations)) reqs.push(...cn.requiredObservations);
              for (const rq of reqs) await triggerObservation(page, rq.control, rq.value);
              await clickEpContinue(page, 'classic');
            } else if (cn?.kind === 'explain') {
              await clickEpContinue(page, 'classic');
            } else break;
          }
          assert.equal((await getEpState(page))?.nodeId, checkId, `Coaching "${coach1}" did not return to "${checkId}"`);
          // Wrong #2 (different option)
          await pickEpChoice(page, wrongs[1].id);
          const after2 = await getEpState(page);
          const diag2 = after2?.ackText || '';
          const coach2 = after2?.nodeId;
          assert.ok(diag2.length > 0, `Missing diagnostic feedback on wrong option "${wrongs[1].id}" of "${checkId}"`);
          assert.notEqual(diag1, diag2, `Canned duplicate diagnostic feedback on "${checkId}" for "${wrongs[0].id}" vs "${wrongs[1].id}": "${diag1}"`);
          distinctChecks = { checkId, wrong1: wrongs[0].id, coach1, wrong2: wrongs[1].id, coach2 };
          break;
        }
      }
      break;
    }

    await page.close();
    await ctx.close();
    assert.equal(errors.length, 0, `dont-know/tailored check console errors: ${errors.join(' | ')}`);
    report.checks.pedagogyGuards = { pickedDk, dkTrail, distinctChecks };
  }

  report.status = 'PASS';
  fs.writeFileSync(path.join(outDir, 'verify-report.json'), JSON.stringify(report, null, 2) + '\n');

  const c = report.checks.classic;
  const f = report.checks.focus;
  console.log(`PASS episode-verify: ${bundleId} ${lessonRel}`);
  console.log(`  Classic: ${c.slidesVisited}/${c.totalSlides} slides, exit=${c.epResult?.exitNodeId} (${c.epResult?.exitOutcome}), coachedChecks=${c.epResult?.coachingLoops?.length || 0}`);
  for (const cl of c.epResult?.coachingLoops || []) {
    console.log(`    mastery-gate verified: ${cl.check} -> ${cl.coachedBy} ("${cl.diagnostic}")`);
  }
  console.log(`  Focus:   ${f.slidesVisited}/${f.totalSlides} slides, exit=${f.epResult?.exitNodeId} (${f.epResult?.exitOutcome})`);
  console.log(`  Guards:  dont-know->no-confidence=${report.checks.pedagogyGuards?.pickedDk ? 'PASS' : 'N/A'}, tailored-multi-wrong=${report.checks.pedagogyGuards?.distinctChecks ? `${report.checks.pedagogyGuards.distinctChecks.checkId} (${report.checks.pedagogyGuards.distinctChecks.coach1} vs ${report.checks.pedagogyGuards.distinctChecks.coach2})` : 'N/A'}`);
  console.log(`  Matrix:  ${report.checks.matrix.map((x) => x.name).join(', ')} (0 errors, 0 overflow)`);
  console.log(`  Shots:   ${shotsDir}`);
} catch (err) {
  report.error = String(err?.stack || err);
  fs.writeFileSync(path.join(outDir, 'verify-report.json'), JSON.stringify(report, null, 2) + '\n');
  console.error(`FAIL episode-verify: ${err?.message || err}`);
  process.exitCode = 1;
} finally {
  try { await browser?.close(); } catch { /* ignore */ }
  try { appProc.kill('SIGTERM'); } catch { /* ignore */ }
  try { courseProc.kill('SIGTERM'); } catch { /* ignore */ }
}
