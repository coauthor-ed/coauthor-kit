#!/usr/bin/env node
// episode-dump - headless route walker, structural & scene validator, and readable teaching-walk dump
// for `socratic-episode@1` (v0.3). Modeled on tools/dp-dump.mjs.
//
// Usage:
//   node tools/episode-dump.mjs --bundle <dir> [--lesson <L01|les-01|path>] [--out <dir>] [--fixtures <json>] [--engine <dir>]
//
// Exits 0 with "SKIP no socratic-episode@1" when the lesson/bundle has no episode blocks.
// Exits 1 on any FAIL; 0 otherwise.

import fs from 'node:fs';
import path from 'node:path';
import {
  loadTeachQuill,
  loadSceneClass,
  MISCONCEPTION_IDS,
  bundleMisconceptionIds,
} from '../validators/thinking-lint.mjs';

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const bundleArg = opt('--bundle');
const lessonArg = opt('--lesson');
const outDir = opt('--out');
const fixturesPath = opt('--fixtures');
const engineArg = opt('--engine');

if (!bundleArg) {
  console.error('usage: node tools/episode-dump.mjs --bundle <dir> [--lesson <L01|les-01|path>] [--out <dir>] [--fixtures <json>]');
  process.exit(2);
}

const bundleDir = path.resolve(bundleArg);
const rd = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const locText = (v) => (typeof v === 'string' ? v : (v && typeof v === 'object' ? String(v.en ?? '') : ''));

const { T, note } = await loadTeachQuill(engineArg ? [engineArg] : []);
const SE = T?.socraticEpisode;
const SW = T?.sceneWorlds;
if (!SE?.episodeProblems || !SE?.walkEpisodeRoutes) {
  console.log(`FAIL engine socraticEpisode.js not found (${note || 'older engine'})`);
  process.exit(1);
}

function resolveLessonFile(bDir, les) {
  if (les.endsWith('.json')) {
    return path.isAbsolute(les) || fs.existsSync(les) ? path.resolve(les) : path.join(bDir, les);
  }
  const nn = String(les).replace(/^les-|^L/i, '').padStart(2, '0');
  return path.join(bDir, 'lessons', `les-${nn}.json`);
}

function findEpisodeBlocks(bDir, les) {
  const found = [];
  if (les) {
    const lf = resolveLessonFile(bDir, les);
    if (!fs.existsSync(lf)) {
      console.log(`FAIL lesson file not found: ${lf}`);
      process.exit(1);
    }
    const lesson = rd(lf);
    const isApprovedLesson = lesson?.authoring?.status === 'human-approved';
    for (const b of lesson.blocks || []) {
      const ref = typeof b === 'string' ? b : (b?.blockRef || b?.ref);
      if (!ref) continue;
      const bf = path.join(bDir, ref);
      if (!fs.existsSync(bf)) continue;
      try {
        const blk = rd(bf);
        if (blk?.type === 'socratic-episode@1') {
          found.push({ blockFile: bf, block: blk, isApprovedLesson });
        }
      } catch { /* validate.mjs reports unreadable JSON */ }
    }
  } else {
    const bRoot = path.join(bDir, 'blocks');
    const walk = (d) => {
      if (!fs.existsSync(d)) return;
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) walk(p);
        else if (e.name.endsWith('.json')) {
          try {
            const blk = rd(p);
            if (blk?.type === 'socratic-episode@1') found.push({ blockFile: p, block: blk, isApprovedLesson: false });
          } catch { /* ignore */ }
        }
      }
    };
    walk(bRoot);
  }
  return found;
}

const episodes = findEpisodeBlocks(bundleDir, lessonArg);
if (!episodes.length) {
  console.log('SKIP no socratic-episode@1');
  process.exit(0);
}

// Load bundle catalogs
let skillCatalogIds = null;
const skillsPath = path.join(bundleDir, 'skills.json');
let skillsJsonObj = null;
if (fs.existsSync(skillsPath)) {
  try {
    skillsJsonObj = rd(skillsPath);
    skillCatalogIds = new Set((skillsJsonObj.skills || []).map((s) => s?.id).filter(Boolean));
  } catch { /* reported below */ }
}
const mcIds = new Set(MISCONCEPTION_IDS);
const localMc = bundleMisconceptionIds(bundleDir);
if (localMc) for (const id of localMc) mcIds.add(id);

let nFail = 0;
let nWarn = 0;
const findings = [];
const say = (lvl, msg) => {
  if (lvl === 'FAIL') nFail++;
  else nWarn++;
  if (findings.length < 40) findings.push(`${lvl} ${msg}`);
};

function checkTextHygiene(epId, where, txt) {
  if (typeof txt !== 'string') return;
  if (/\bundefined\b|\bNaN\b/.test(txt)) {
    say('FAIL', `${epId} ${where}: contains literal undefined or NaN`);
  }
  const dollarCount = (txt.replace(/\\\$/g, '').match(/\$/g) || []).length;
  if (dollarCount % 2 === 1) {
    say('FAIL', `${epId} ${where}: unbalanced $ (${dollarCount})`);
  }
  const JARGON = [
    [/\btwo learners can pick\b/i, 'meta phrasing "two learners can pick"'],
    [/\bstake your confidence\b/i, 'meta phrasing "stake your confidence"'],
    [/\bsocratic episode\b/i, 'internal phrasing "socratic episode"'],
    [/\bpaper graph\b/i, 'internal phrasing "paper graph"'],
    [/\brevision check\b/i, 'meta phrasing "revision check"'],
    [/\bwith guidance\b/i, 'rubric phrasing "with guidance"'],
    [/\bcommitments?\b/i, 'meta phrasing "commitment(s)"'],
    [/\bstrongest conclusion supported by\b/i, 'rubric phrasing "strongest conclusion supported by"'],
  ];
  for (const [re, label] of JARGON) {
    if (re.test(txt)) say('WARN', `${epId} ${where}: learner copy has ${label}; rewrite in plain student voice`);
  }
}

// Compute nodes reachable strictly after any `observe` node
function postObserveNodes(graph) {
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

function canReachWithin(graph, startId, targetId, maxHops = 4) {
  const nodes = graph.nodes || {};
  const q = [[startId, 0]];
  const seen = new Set([startId]);
  while (q.length) {
    const [cur, d] = q.shift();
    if (cur === targetId && d > 0) return true;
    if (d >= maxHops) continue;
    const n = nodes[cur];
    if (!n) continue;
    const outs = [];
    if (typeof n.next === 'string') outs.push(n.next);
    if (typeof n.default === 'string') outs.push(n.default);
    for (const r of n.routes || []) if (typeof r?.next === 'string') outs.push(r.next);
    for (const nx of outs) {
      if (nx === targetId) return true;
      if (!seen.has(nx)) { seen.add(nx); q.push([nx, d + 1]); }
    }
  }
  return false;
}

function checkEpisodeQuality(epId, block, graph, bDir, SceneClass) {
  const nodes = graph.nodes || {};
  const postObs = postObserveNodes(graph);
  const onLimit = graph.limits?.onLimit;
  const triggeredMc = new Set();

  // Check skills.json schema (title.en required by validate.mjs)
  if (skillsJsonObj && Array.isArray(skillsJsonObj.skills)) {
    for (const s of skillsJsonObj.skills) {
      const t = typeof s?.title === 'string' ? s.title : s?.title?.en;
      if (typeof t !== 'string' || !t.trim()) {
        say('FAIL', `${epId} skills.json: skill "${s?.id}" missing required "title": { "en": "..." } (do not use "label")`);
      }
    }
  }

  // Build map of multi storeAs -> declared option component names
  const multiComponents = new Map();
  for (const node of Object.values(nodes)) {
    if (node?.kind === 'multi' && typeof node.storeAs === 'string') {
      const comps = new Set();
      for (const o of node.options || []) {
        if (typeof o?.component === 'string' && o.component) comps.add(o.component);
      }
      multiComponents.set(node.storeAs, comps);
    }
  }
  const storeAsToNodeId = new Map();
  const allStoreAs = new Set();
  for (const [nid, node] of Object.entries(nodes)) {
    if (node?.storeAs) {
      allStoreAs.add(node.storeAs);
      if (!storeAsToNodeId.has(node.storeAs)) storeAsToNodeId.set(node.storeAs, nid);
    }
  }

  // Check route when clauses for bare JSON arrays, invalid @outcome.<nodeId>, @first/@last.<storeAs>, and @component.<storeAs>.<comp> keys
  const VALID_COMP_STATES = new Set(['extra', 'missing', 'correct']);
  const checkWhenObj = (nid, obj) => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return;
    for (const [k, v] of Object.entries(obj)) {
      if (k === 'all' || k === 'any') {
        if (Array.isArray(v)) for (const sub of v) checkWhenObj(nid, sub);
      } else if (k === 'not') {
        checkWhenObj(nid, v);
      } else {
        if (Array.isArray(v)) {
          say('FAIL', `${epId} ${nid}: ep-route-bare-array: "${k}": ${JSON.stringify(v)} is a bare array and will never match; use "${k}": { "in": ${JSON.stringify(v)} }`);
        }
        if (k.startsWith('@outcome.')) {
          const target = k.slice(9);
          if (!nodes[target]) {
            const hint = storeAsToNodeId.has(target)
              ? ` (you used storeAs "${target}" instead of nodeId "${storeAsToNodeId.get(target)}" - @outcome is ALWAYS keyed by nodeId!)`
              : '';
            say('FAIL', `${epId} ${nid}: ep-outcome-unknown: "${k}" references unknown nodeId "${target}"${hint}`);
          }
        } else if (k.startsWith('@first.') || k.startsWith('@last.')) {
          const target = k.slice(k.indexOf('.') + 1);
          if (!allStoreAs.has(target)) {
            const hint = nodes[target]?.storeAs
              ? ` (you used nodeId "${target}" instead of storeAs "${nodes[target].storeAs}" - @first/@last are keyed by storeAs!)`
              : '';
            say('FAIL', `${epId} ${nid}: ep-storeas-unknown: "${k}" references unknown storeAs "${target}"${hint}`);
          }
        } else if (k.startsWith('@component.')) {
          const rest = k.slice(11);
          const dot = rest.indexOf('.');
          const storeAs = dot > 0 ? rest.slice(0, dot) : rest;
          const compName = dot > 0 ? rest.slice(dot + 1) : '';
          const validSet = multiComponents.get(storeAs);
          if (!validSet) {
            say('FAIL', `${epId} ${nid}: ep-component-unknown: "${k}" references unknown multi storeAs "${storeAs}"`);
          } else if (!validSet.has(compName)) {
            say('FAIL', `${epId} ${nid}: ep-component-unknown: "${k}" uses "${compName}" which is not in options[].component for "${storeAs}" (valid components: ${JSON.stringify([...validSet])}; note @component uses options[].component, NOT options[].id!)`);
          }
          if (typeof v === 'string' && !VALID_COMP_STATES.has(v)) {
            say('FAIL', `${epId} ${nid}: ep-component-value: "${k}": "${v}" is invalid (must be "extra", "missing", or "correct")`);
          }
        }
      }
    }
  };
  for (const [nid, node] of Object.entries(nodes)) {
    if (node?.kind === 'route') {
      for (const r of node.routes || []) checkWhenObj(nid, r?.when);
    }
  }

  // Check compact SimScene/SvgScene aspect ratio for 1280x720 desktop episode right column (~520px wide)
  if (SceneClass && Number(SceneClass.WIDTH) > 0 && Number(SceneClass.HEIGHT) > 0) {
    const ratio = Number(SceneClass.HEIGHT) / Number(SceneClass.WIDTH);
    if (ratio > 0.78) {
      say('WARN', `${epId} scene: ep-scene-tall: ${SceneClass.WIDTH}x${SceneClass.HEIGHT} (H/W=${ratio.toFixed(2)}) may clip bottom pills/controls below the fold on 1280x720; compact aspect ratio to H/W<=0.78 (e.g. 560x380)`);
    }
  }

  // Helper: evaluate a route chain from targetId under a synthetic state
  const resolveSynthRoute = (startTarget, synthState) => {
    let cur = startTarget;
    for (let hop = 0; hop < 8; hop++) {
      const n = nodes[cur];
      if (!n || n.kind !== 'route') return cur;
      let matched = null;
      for (const r of n.routes || []) {
        if (r?.when && SE.evalCondition?.(r.when, synthState)) { matched = r.next; break; }
      }
      cur = matched ?? n.default;
    }
    return cur;
  };

  // Rule A: "I don't know" / "not sure" on pre-observation choices MUST NEVER reach a confidence node!
  const DK_RE = /(?:dont|don'?t)[-_ ]?know|not[-_ ]?sure|unsure|no[-_ ]?idea/i;
  for (const [nid, node] of Object.entries(nodes)) {
    if (!node || node.kind !== 'choice' || postObs.has(nid)) continue;
    const storeAs = node.storeAs;
    if (!storeAs) continue;
    for (const o of node.options || []) {
      const isDk = DK_RE.test(String(o?.id || '')) || DK_RE.test(locText(o?.text));
      if (!isDk) continue;
      const synth = {
        responses: { [storeAs]: o.id },
        firstResponses: { [storeAs]: o.id },
        nodeLastOutcome: { [nid]: { performance: 'recorded' } },
        scaffolding: [],
        flags: {},
        components: {},
        observations: {},
        attempts: { [nid]: 1 },
        priorMisconceptions: {},
      };
      const nextId = resolveSynthRoute(node.next, synth);
      const nextNode = nodes[nextId];
      if (nextNode?.kind === 'confidence') {
        say('FAIL', `${epId} ${nid}: ep-dontknow-to-confidence: selecting "${o.id}" ("${locText(o.text)}") leads to confidence node "${nextId}"; route uncertainty directly to minimal setup / observe so learners are never asked "How sure are you?" after saying "I don't know"`);
      } else if (nextNode?.kind === 'choice' && !nextNode.correctOptionId && !postObs.has(nextId)) {
        // e.g. predict "not-sure" went straight into reason instead of skipping reason + confidence
        const afterNext = resolveSynthRoute(nextNode.next, synth);
        if (nodes[afterNext]?.kind === 'confidence') {
          say('FAIL', `${epId} ${nid}: ep-dontknow-to-confidence: selecting "${o.id}" ("${locText(o.text)}") continues into "${nextId}" -> confidence "${afterNext}"; add a route node after "${nid}" sending "${o.id}" directly to minimal setup / observe`);
        }
      }
    }
  }

  let postObsCheckCount = 0;
  const resolvedMc = new Set();

  for (const [nid, node] of Object.entries(nodes)) {
    if (!node) continue;
    for (const o of node.options || []) if (o?.misconception) triggeredMc.add(o.misconception);
    for (const w of node.wrongValues || []) if (w?.misconception) triggeredMc.add(w.misconception);
    for (const r of node.resolvesMisconceptions || []) resolvedMc.add(r);

    // Human-readable observe requiredObservation values
    if (node.kind === 'observe') {
      const reqs = [];
      if (node.requiredObservation) reqs.push(node.requiredObservation);
      if (Array.isArray(node.requiredObservations)) reqs.push(...node.requiredObservations);
      for (const rq of reqs) {
        const val = String(rq?.value ?? '');
        if (/^[a-z]+_[a-z0-9_]+$/.test(val) || /^[a-z]{1,2}\d+[a-z]\d+$/.test(val) || /^(?:opt|val|ctl|obs|st)[-_]?\d+$/i.test(val)) {
          say('WARN', `${epId} ${nid}: requiredObservation value "${val}" looks like an internal code; use a human-readable label`);
        }
      }
    }

    const isGraded = (node.kind === 'choice' && !!node.correctOptionId)
      || node.kind === 'order' || node.kind === 'multi' || node.kind === 'numeric';

    // Pre-observation non-spoiling check
    if (node.kind === 'choice' && !node.correctOptionId && node.confirmFeedback) {
      say('WARN', `${epId} ${nid}: ungraded pre-observation choice should not declare confirmFeedback`);
    }

    if (isGraded && postObs.has(nid)) {
      postObsCheckCount++;
      if (!node.confirmFeedback) {
        say('WARN', `${epId} ${nid}: post-observation check missing confirmFeedback`);
      }
      const allWrongHaveFb = node.kind === 'choice'
        && (node.options || []).filter((o) => o.id !== node.correctOptionId).every((o) => !!locText(o.feedback).trim());
      if (!node.incorrectFeedback && !allWrongHaveFb) {
        say('WARN', `${epId} ${nid}: post-observation check missing incorrectFeedback`);
      }
      if (node.onExhausted && !node.exhaustedFeedback) {
        say('WARN', `${epId} ${nid}: post-observation check with onExhausted missing exhaustedFeedback`);
      }

      // Rule B: Tailored per-wrong-answer diagnostic feedback (no empty or duplicate canned responses!)
      if (node.kind === 'choice' || node.kind === 'multi') {
        const corrSet = node.kind === 'choice' ? new Set([node.correctOptionId]) : new Set(node.correctOptionIds || []);
        const wrongOpts = (node.options || []).filter((o) => !corrSet.has(o.id));
        const seenFb = new Map();
        for (const o of wrongOpts) {
          const fb = locText(o.feedback).trim();
          if (!fb) {
            say('FAIL', `${epId} ${nid}: ep-missing-option-feedback: wrong option "${o.id}" has no tailored feedback.en (never fall back to a generic canned message)`);
          } else if (seenFb.has(fb)) {
            say('FAIL', `${epId} ${nid}: ep-duplicate-option-feedback: wrong options "${seenFb.get(fb)}" and "${o.id}" share identical canned feedback; tailor each to that specific wrong answer`);
          } else {
            seenFb.set(fb, o.id);
          }
        }
      } else if (node.kind === 'numeric') {
        const wvs = Array.isArray(node.wrongValues) ? node.wrongValues : [];
        if (wvs.length < 2) {
          say('WARN', `${epId} ${nid}: numeric check has only ${wvs.length} wrongValues[] entry (recommend >= 2 targeting realistic calculation/formula mistakes)`);
        }
        const seenFb = new Map();
        for (const w of wvs) {
          const fb = locText(w.feedback).trim();
          if (!fb) {
            say('FAIL', `${epId} ${nid}: ep-missing-wrongvalue-feedback: wrongValues value=${w.value} is missing tailored feedback.en`);
          } else if (seenFb.has(fb)) {
            say('FAIL', `${epId} ${nid}: ep-duplicate-option-feedback: wrongValues ${seenFb.get(fb)} and ${w.value} share identical canned feedback`);
          } else {
            seenFb.set(fb, w.value);
          }
        }
      }

      // Strict mastery-gated route-first check + Rule C: distinct coaching per distinct misconception!
      if (node.retryMode === 'inline') {
        say('WARN', `${epId} ${nid}: uses retryMode "inline"; prefer strict mastery-gated retryMode "route" with interactive coaching labs`);
      } else if (typeof node.next === 'string' && nodes[node.next]?.kind === 'route') {
        const rt = nodes[node.next];
        const correctTargets = new Set();
        for (const r of rt.routes || []) {
          const w = r?.when || {};
          if (w[`@outcome.${nid}`] === 'correct' && typeof r.next === 'string') correctTargets.add(r.next);
        }
        if (correctTargets.size && rt.default && correctTargets.has(rt.default)) {
          say('FAIL', `${epId} ${nid} -> ${node.next}: ep-permissive-default: route.default ("${rt.default}") matches the correct target, pushing learners past wrong answers; route wrong answers to a coaching lab/explainer that loops back to ${nid}`);
        } else if (correctTargets.size && rt.default && rt.default !== onLimit && rt.default !== node.onExhausted && nodes[rt.default]?.kind !== 'exit') {
          if (!canReachWithin(graph, rt.default, nid, 4)) {
            say('WARN', `${epId} ${nid} -> ${node.next}: default branch ("${rt.default}") does not loop back to ${nid} within 4 hops (verify mastery gating)`);
          }
        }

        // Check allowDontKnow cannot bypass a graded check
        if (node.allowDontKnow && node.storeAs) {
          const dkSynth = {
            responses: { [node.storeAs]: 'dont-know' },
            firstResponses: { [node.storeAs]: 'dont-know' },
            nodeLastOutcome: { [nid]: { performance: 'dont-know' } },
            scaffolding: [], flags: {}, components: {}, observations: {}, attempts: { [nid]: 1 }, priorMisconceptions: {},
          };
          const dkTgt = resolveSynthRoute(node.next, dkSynth);
          if (correctTargets.has(dkTgt)) {
            say('FAIL', `${epId} ${nid} -> ${node.next}: ep-dontknow-bypass: allowDontKnow advances directly to "${dkTgt}" without answering correctly`);
          }
        }

        // Check that distinct misconceptions on choice/multi route to distinct coaching nodes
        if ((node.kind === 'choice' || node.kind === 'multi') && node.storeAs && SE.evalCondition) {
          const corrSet = node.kind === 'choice' ? new Set([node.correctOptionId]) : new Set(node.correctOptionIds || []);
          const mcToCoach = new Map();
          for (const o of node.options || []) {
            if (corrSet.has(o.id) || !o.misconception) continue;
            const synth = {
              responses: { [node.storeAs]: node.kind === 'multi' ? [o.id] : o.id },
              firstResponses: { [node.storeAs]: node.kind === 'multi' ? [o.id] : o.id },
              nodeLastOutcome: { [nid]: { performance: 'incorrect' } },
              components: (node.kind === 'multi' && o.component)
                ? { [node.storeAs]: { [o.component]: 'extra' } }
                : {},
              scaffolding: [], flags: {}, observations: {}, attempts: { [nid]: 1 }, priorMisconceptions: {},
            };
            const dest = resolveSynthRoute(node.next, synth);
            if (!mcToCoach.has(o.misconception)) mcToCoach.set(o.misconception, dest);
          }
          const coachToMcs = new Map();
          for (const [mc, dest] of mcToCoach.entries()) {
            if (!coachToMcs.has(dest)) coachToMcs.set(dest, []);
            coachToMcs.get(dest).push(mc);
          }
          for (const [dest, mcs] of coachToMcs.entries()) {
            if (mcs.length >= 2) {
              say('FAIL', `${epId} ${nid} -> ${node.next}: ep-shared-misconception-coach: distinct misconceptions ${JSON.stringify(mcs)} all collapse into the same coaching node "${dest}"; give each misconception its own tailored coaching lab or explainer`);
            }
          }
        }
      }
    }
  }

  // Rule D: Generous mastery-gating budget so learners are not kicked out to fallback-summary early
  const maxAtt = graph.limits?.maxAttemptsPerProbe ?? 2;
  const maxLoops = graph.limits?.maxCoachingLoops ?? 2;
  const minLoops = Math.max(10, postObsCheckCount * 3);
  if (postObsCheckCount > 0 && (maxAtt < 5 || maxLoops < minLoops)) {
    say('WARN', `${epId} limits: ep-mastery-budget-low: maxAttemptsPerProbe=${maxAtt}, maxCoachingLoops=${maxLoops} for ${postObsCheckCount} checks may close the episode before misconceptions are cleared (recommend maxAttemptsPerProbe >= 6, maxCoachingLoops >= ${Math.max(14, postObsCheckCount * 4)})`);
  }
  for (const mc of triggeredMc) {
    if (!resolvedMc.has(mc)) {
      say('WARN', `${epId} misconceptions: ep-unresolved-misconception: "${mc}" is triggered in the episode but never listed in resolvesMisconceptions[] on any downstream graded check`);
    }
  }

  // Companion scene source lints (SvgScene breakpoint, SimLook c-first, hardcoded colors)
  if (block.simulation?.src) {
    const scenePath = path.join(bDir, block.simulation.src);
    if (fs.existsSync(scenePath)) {
      const src = fs.readFileSync(scenePath, 'utf8');
      const noComments = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
      if (/\bextends\s+(?:SvgScene|DomSimulation)\b/.test(noComments)) {
        const m = noComments.match(/static\s+PORTRAIT_BREAKPOINT_PX\s*=\s*(\d+)/);
        if (!m || Number(m[1]) > 450) {
          say('FAIL', `${epId} scene ${block.simulation.src}: SvgScene/DomSimulation episode companion must set static PORTRAIT_BREAKPOINT_PX = 420 (<= 450) so desktop 520px right column stays landscape`);
        }
      }
      if (/\bextends\s+SvgScene\b/.test(noComments)) {
        const sh = noComments.match(/stageHeight\s*\([^)]*\)\s*\{[^}]*return\s+([^;}\n]+)/);
        if (!sh) {
          say('WARN', `${epId} scene ${block.simulation.src}: ep-svg-stage-tall: SvgScene ignores static HEIGHT and defaults stageHeight(st) to 430px landscape, clipping the episode control bar behind the desktop footer; override stageHeight(st) { return st.portrait ? 400 : 340; } (<= 360 landscape)`);
        } else {
          const expr = sh[1].trim();
          const tern = expr.match(/^(?:st\.portrait|portrait|P)\s*\?\s*(\d+)\s*:\s*(\d+)$/);
          const numOnly = expr.match(/^(\d+)$/);
          const landH = tern ? Number(tern[2]) : (numOnly ? Number(numOnly[1]) : null);
          if (landH !== null && landH > 360) {
            say('WARN', `${epId} scene ${block.simulation.src}: ep-svg-stage-tall: SvgScene stageHeight(st) returns ${landH}px in landscape (> 360), which clips the episode control bar behind the fixed desktop footer on 1280x720; compact landscape stageHeight to <= 340`);
          }
        }
      }
      if (/static\s+EPISODE_STATES\b/.test(noComments) && /interactiveControls\s*:\s*\[\s*\]/.test(noComments)) {
        const paintIdx = noComments.search(/\b(?:paint|draw)\s*\([^)]*\)\s*\{/);
        const paintSlice = paintIdx >= 0 ? noComments.slice(paintIdx, paintIdx + 450) : '';
        if (paintSlice && /Array\.isArray\s*\(\s*this\._episodeInteractiveControls\s*\)/.test(paintSlice)
            && !/this\._episodeInteractiveControls\s*(?:\?\.)?(?:length|includes)|this\._guard\s*\(|_episodeStateId/.test(paintSlice)) {
          say('WARN', `${epId} scene ${block.simulation.src}: ep-setup-spoiler-guard: paint()/draw() branches on bare Array.isArray(this._episodeInteractiveControls) which is true for BOTH setup (interactiveControls: []) and observe states, risking a visual spoiler on predict; branch on this._guard(id), this.stepIndex (inside the episode branch), or _episodeInteractiveControls.length > 0`);
        }
      }
      if (/\binkOn\s*\(\s*(?:['"`]|\d)/.test(noComments)) {
        say('FAIL', `${epId} scene ${block.simulation.src}: inkOn(...) missing resolved palette c as FIRST argument (use inkOn(c, bg))`);
      }
      if (/\bfont\s*\(\s*(?:['"`]|\d)/.test(noComments)) {
        say('FAIL', `${epId} scene ${block.simulation.src}: font(...) missing resolved palette c as FIRST argument (use font(c, weight, px, display))`);
      }
      if (/(?:#[0-9a-fA-F]{3,8}\b|\brgba?\s*\()/.test(noComments)) {
        say('WARN', `${epId} scene ${block.simulation.src}: contains hardcoded hex/rgb color literal; use SimLook / --sim-* theme tokens`);
      }
    }
  }

  // Delayed Daily Practice bank coverage & mirroring check
  const banksDir = path.join(bDir, 'banks');
  if (fs.existsSync(banksDir)) {
    const bankFiles = fs.readdirSync(banksDir).filter((f) => f.endsWith('.json'));
    if (bankFiles.length) {
      const dailySkillCount = new Map();
      const bankMcCovered = new Set();
      for (const bf of bankFiles) {
        let bk;
        try { bk = rd(path.join(banksDir, bf)); } catch { continue; }
        for (const entry of bk.questions || []) {
          const ref = entry?.ref || entry?.questionRef;
          const qPath = ref ? path.join(bDir, ref) : null;
          let qj = null;
          if (qPath && fs.existsSync(qPath)) {
            try { qj = rd(qPath); } catch { /* ignore */ }
          }
          const idxSkills = Array.isArray(entry?.skills) ? entry.skills : [];
          const qSkills = Array.isArray(qj?.skills) ? qj.skills : [];
          if (qSkills.length && JSON.stringify([...idxSkills].sort()) !== JSON.stringify([...qSkills].sort())) {
            say('WARN', `${epId} bank ${bf}: ${ref} skills[] not mirrored on bank index (ep-bank-skills-drift)`);
          }
          const effPractice = ['daily', 'weekly', 'test'].includes(entry?.practice)
            ? entry.practice
            : (/^(hard|olympiad)$/.test(entry?.difficulty || qj?.difficulty || '') ? 'weekly' : 'daily');
          if (effPractice === 'daily') {
            for (const sk of new Set([...idxSkills, ...qSkills])) {
              dailySkillCount.set(sk, (dailySkillCount.get(sk) || 0) + 1);
            }
          }
          if (qj) {
            for (const o of qj.options || []) if (o?.misconception) bankMcCovered.add(o.misconception);
            for (const w of qj.wrongValues || []) if (w?.misconception) bankMcCovered.add(w.misconception);
          }
        }
      }
      for (const sk of graph.skills || []) {
        const cnt = dailySkillCount.get(sk) || 0;
        if (cnt < 2) {
          say('WARN', `${epId} bank: skill "${sk}" has only ${cnt} practice:"daily" bank question(s) (recommend >= 2-3 for delayed Level 4 mastery)`);
        }
      }
      for (const mc of triggeredMc) {
        if (!bankMcCovered.has(mc)) {
          say('WARN', `${epId} bank: episode misconception "${mc}" has no distractor/wrongValues tag in banks/ (delayed daily practice lift will not target it)`);
        }
      }
    }
  }
}

for (const { blockFile, block, isApprovedLesson } of episodes) {
  const graphFile = path.join(bundleDir, block.episodeRef || '');
  if (!block.episodeRef || !fs.existsSync(graphFile)) {
    say('FAIL', `${block.id || path.basename(blockFile)}: missing episodeRef "${block.episodeRef}"`);
    continue;
  }
  const graph = rd(graphFile);
  const epId = graph.id || path.basename(graphFile, '.json');

  // Load prompts
  const promptsMap = new Map();
  for (const [nid, node] of Object.entries(graph.nodes || {})) {
    for (const fKey of ['promptRef', 'summaryRef']) {
      const ref = node?.[fKey];
      if (typeof ref === 'string' && ref.trim()) {
        const p = path.join(bundleDir, ref);
        const content = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '';
        promptsMap.set(ref, content);
        if (content) checkTextHygiene(epId, `${nid}.${fKey}(${ref})`, content);
      }
    }
    for (const o of node?.options || []) {
      checkTextHygiene(epId, `${nid}.option(${o?.id}).text`, locText(o?.text));
      if (o?.feedback) checkTextHygiene(epId, `${nid}.option(${o?.id}).feedback`, locText(o?.feedback));
    }
    for (const it of node?.items || []) {
      checkTextHygiene(epId, `${nid}.item(${it?.id}).text`, locText(it?.text));
    }
  }

  // Load companion SceneClass
  let SceneClass = null;
  if (block.simulation?.src) {
    const sc = await loadSceneClass(block, T, blockFile);
    if (!sc.cls) {
      say('FAIL', `${epId}: scene did not load (${sc.note})`);
    } else {
      SceneClass = sc.cls;
    }
  }

  // 1. Structural & contract checks
  const epProblems = SE.episodeProblems(block, graph, {
    skillCatalogIds,
    misconceptionIds: mcIds,
    SceneClass,
    promptsMap,
    isApprovedLesson,
  });
  for (const p of epProblems) say(p.level, `${epId}: ${p.code}: ${p.msg}`);

  if (SceneClass && SW?.episodeSceneProblems) {
    const scProblems = SW.episodeSceneProblems(SceneClass, graph);
    for (const p of scProblems) say(p.level, `${epId} scene: ${p.code}: ${p.detail}`);
    const VALID_CTL = new Set(['segmented', 'select', 'slider', 'range', 'toggle', 'checkbox']);
    for (const ctl of SceneClass.CONTROLS || []) {
      if (ctl && !VALID_CTL.has(ctl.type)) {
        say('FAIL', `${epId} scene: control "${ctl.id}" has unsupported type "${ctl.type}" (episodeSimHost renders only: segmented, select, slider, toggle)`);
      }
    }
  }

  // 1b. Mastery-gating, feedback hygiene, scene static checks & delayed bank loop checks
  checkEpisodeQuality(epId, block, graph, bundleDir, SceneClass);

  // 2. Bounded DFS + 300 seeded PRNG random runs
  const walk = SE.walkEpisodeRoutes(graph, { SceneClass, maxPaths: 4000, randomRuns: 300, seed: 2026 });
  for (const p of walk.problems) say(p.level, `${epId} walk: ${p.code}: ${p.msg}`);

  const graphHash = SE.computeGraphHash(graph, SceneClass);

  // 3. Optional fixtures check
  if (fixturesPath && fs.existsSync(fixturesPath)) {
    const fixtures = rd(fixturesPath);
    for (const fx of Array.isArray(fixtures) ? fixtures : []) {
      let st = SE.initEpisodeState(graph, { episodeRunId: `fx_${fx.id}`, graphHash });
      for (const act of fx.actions || []) {
        const resolved = act.nodeId === undefined && act.type !== 'skip' && !act.type.startsWith('review-')
          ? { ...act, nodeId: st.nodeId }
          : act;
        st = SE.reduceEpisode(graph, st, resolved).state;
      }
      if (fx.expectExit && st.nodeId !== fx.expectExit) {
        say('FAIL', `${epId} fixture ${fx.id}: expected exit ${fx.expectExit}, got ${st.nodeId}`);
      }
    }
  }

  // 4. Write readable dump + JSON summary when --out is given
  if (outDir) {
    fs.mkdirSync(outDir, { recursive: true });
    const txt = [
      `# Episode Route Dump: ${epId} (${locText(graph.title)})`,
      `Graph Hash: ${graphHash}`,
      `Scene: ${block.simulation?.src || 'none'}`,
      `Walk Stats: dfsPaths=${walk.stats.dfsPaths} (truncated=${walk.stats.dfsTruncated}), randomRuns=${walk.stats.randomRuns}, maxTurns=${walk.stats.maxTurns}`,
      `Exits Hit: ${JSON.stringify(walk.stats.exitsHit)}`,
      `Unvisited Nodes: ${JSON.stringify(walk.stats.unvisitedNodes)}`,
      '',
      '## All Learner-Facing & Exit Nodes (Readable Copy Check)',
    ];

    const epStates = SceneClass?.EPISODE_STATES || {};
    for (const [nid, node] of Object.entries(graph.nodes || {})) {
      if (node.kind === 'route') continue;
      txt.push('', `### [${node.kind}] ${nid}${node.simulationState ? ` (sim: ${node.simulationState})` : ''}${node.scaffold ? ` [scaffold: ${[].concat(node.scaffold).join(', ')}]` : ''}`);
      if (node.promptRef && promptsMap.has(node.promptRef)) {
        txt.push(promptsMap.get(node.promptRef).trim());
      }
      if (node.summaryRef && promptsMap.has(node.summaryRef)) {
        txt.push(promptsMap.get(node.summaryRef).trim());
      }
      if (node.simulationState && epStates[node.simulationState]) {
        const st = epStates[node.simulationState];
        txt.push(`  [Scene ariaLabel]: ${locText(st.ariaLabel)}`);
        if (st.observations) {
          for (const [ctl, map] of Object.entries(st.observations)) {
            for (const [val, obsTxt] of Object.entries(map || {})) {
              txt.push(`  [Observation ${ctl}=${val}]: ${locText(obsTxt)}`);
            }
          }
        }
      }
      for (const o of node.options || []) {
        const mark = node.correctOptionId === o.id || (node.correctOptionIds || []).includes(o.id) ? '*' : '-';
        txt.push(`  ${mark} (${o.id}) ${locText(o.text)}${o.misconception ? `  [mc: ${o.misconception}]` : ''}`);
      }
      for (const it of node.items || []) {
        txt.push(`  - (${it.id}) ${locText(it.text)}`);
      }
    }

    txt.push('', '## Sample Canonical Routes');
    for (const [i, sp] of walk.samplePaths.entries()) {
      txt.push(
        '',
        `### Route ${i + 1}: ${sp.exitNodeId} (${sp.outcome}, ${sp.turns} turns)`,
        `  Path: ${sp.learnerPath.join(' -> ')}`,
        `  Choices: ${sp.choices.join(' | ')}`,
        `  Scaffolding: ${JSON.stringify(sp.scaffolding)}`,
        `  Evidence: ${JSON.stringify(sp.evidence)}`,
        `  Misconceptions: ${JSON.stringify(sp.misconceptionSignals)}`,
      );
    }

    fs.writeFileSync(path.join(outDir, `${epId}-routes.txt`), txt.join('\n') + '\n');
    fs.writeFileSync(
      path.join(outDir, `${epId}-summary.json`),
      JSON.stringify({
        episodeId: epId,
        graphHash,
        scene: block.simulation?.src || null,
        stats: walk.stats,
        problems: [...epProblems, ...walk.problems],
        samplePaths: walk.samplePaths,
      }, null, 2) + '\n'
    );
  }
}

const head = nFail ? 'FAIL' : nWarn ? 'WARN' : 'PASS';
console.log(`${head} episode-dump: ${episodes.length} episode(s), fail=${nFail} warn=${nWarn}${outDir ? `; wrote ${outDir}` : ''}`);
for (const line of findings) console.log('  ' + line);
process.exit(nFail ? 1 : 0);
