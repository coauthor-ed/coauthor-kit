/**
 * socratic-pack-validate.mjs — Shared Socratic pack + cross-bundle referential
 * integrity validator for CoAuthor's `validate.mjs` and `bundle-integrity.mjs`.
 *
 * Automatically validates:
 *  1. All `socratic-graph@1` pack invariants via `tools/socratic-graph-lint.mjs`
 *     (static schema, rubric hygiene, federated imports, and R1-R7 trajectories).
 *  2. Cross-bundle referential integrity for `socratic-tutor@1` blocks and
 *     question `socraticRemediation` hooks: `packRef`, `targetSkillId` /
 *     `targetSkills[]`, `defaultMisconceptionId`, `optionMisconceptions`,
 *     `returnCheckCellId`, and mapped `SceneClass` workbench preset parity.
 *
 * Strictly domain-agnostic (zero subject-specific branches).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const KIT_ROOT = path.resolve(HERE, '..');

let linterPromise = null;
let sceneLoaderRegistered = false;
const lintCache = new Map();
const sceneModuleCache = new Map();

function isPlainObj(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function findEngineDir() {
  const candidates = [process.env.COAUTHOR_ENGINE];
  for (const base of [KIT_ROOT, process.cwd()]) {
    for (let d = path.resolve(base), k = 0; k < 5; k += 1, d = path.dirname(d)) {
      candidates.push(d, path.join(d, 'coauthor'));
    }
  }
  const unique = [...new Set(candidates.filter(Boolean).map((d) => path.resolve(d)))];
  return unique.find((d) => fs.existsSync(path.join(d, 'tools', 'socratic-graph-lint.mjs'))) || null;
}

async function getLinterModule() {
  if (!linterPromise) {
    linterPromise = (async () => {
      const engineDir = findEngineDir();
      if (!engineDir) return null;
      const lintFile = path.join(engineDir, 'tools', 'socratic-graph-lint.mjs');
      return import(pathToFileURL(lintFile).href);
    })();
  }
  return linterPromise;
}

async function ensureSceneLoader() {
  if (sceneLoaderRegistered) return;
  sceneLoaderRegistered = true;
  const candidates = [
    path.join(KIT_ROOT, 'tools', 'sim-test', 'loader.mjs'),
  ];
  const engineDir = findEngineDir();
  if (engineDir) {
    candidates.push(path.join(engineDir, 'content-repo-template', 'tools', 'sim-test', 'loader.mjs'));
  }
  const hook = candidates.find((p) => fs.existsSync(p));
  if (!hook) return;
  try {
    const mod = await import('node:module');
    if (typeof mod.register === 'function') {
      mod.register(pathToFileURL(hook).href);
    }
  } catch { /* older Node fallback */ }
}

export function clearSocraticValidationCache() {
  lintCache.clear();
  sceneModuleCache.clear();
}

export function isValidBundleRelativeRef(ref, extRe = null) {
  if (typeof ref !== 'string' || !ref.trim()) return false;
  const clean = ref.trim();
  if (clean.startsWith('/') || /^([a-z][a-z0-9+.-]*:)?\/\//i.test(clean) || /^[a-z][a-z0-9+.-]*:/i.test(clean)) {
    return false;
  }
  if (clean.includes('\\') || clean.split('/').includes('..')) return false;
  if (extRe && !extRe.test(clean)) return false;
  return true;
}

/**
 * Runs `socratic-graph-lint.mjs` on `packDirOrManifest` with per-process caching.
 */
export async function lintPackCached(packDirOrManifest) {
  const absRaw = path.resolve(packDirOrManifest);
  const packDir = absRaw.endsWith('.json') ? path.dirname(absRaw) : absRaw;
  if (lintCache.has(packDir)) return lintCache.get(packDir);

  const linter = await getLinterModule();
  if (!linter || typeof linter.lintPackBundle !== 'function') {
    const fallback = {
      ok: false,
      unavailable: true,
      packDir,
      pack: null,
      errors: [{ code: 'linter-unavailable', message: 'tools/socratic-graph-lint.mjs not found (set COAUTHOR_ENGINE to coauthor repo)' }],
      warnings: [],
    };
    lintCache.set(packDir, fallback);
    return fallback;
  }

  let res;
  try {
    res = await linter.lintPackBundle(packDir);
  } catch (err) {
    res = {
      ok: false,
      packDir,
      pack: null,
      errors: [{ code: 'pack-load-error', message: `Failed to load Socratic pack at ${packDir}: ${err.message}` }],
      warnings: [],
    };
  }
  lintCache.set(packDir, res);
  return res;
}

async function loadWorkbenchSceneClass(absScenePath) {
  const key = path.resolve(absScenePath);
  if (sceneModuleCache.has(key)) return sceneModuleCache.get(key);
  await ensureSceneLoader();
  let result;
  try {
    const mod = await import(pathToFileURL(key).href);
    const isScene = (v) => typeof v === 'function' && (
      isPlainObj(v.WORKBENCH_PRESETS)
      || isPlainObj(v.EPISODE_STATES)
      || Array.isArray(v.CONTROLS)
    );
    const exportedClasses = Object.values(mod).filter(isScene);
    const cls = isScene(mod.default)
      ? mod.default
      : (exportedClasses.length === 1 ? exportedClasses[0] : exportedClasses[0] || null);
    result = cls
      ? { cls, error: null }
      : { cls: null, error: 'module does not export a SceneClass with WORKBENCH_PRESETS / EPISODE_STATES' };
  } catch (err) {
    result = { cls: null, error: String(err.message || err).split('\n')[0] };
  }
  sceneModuleCache.set(key, result);
  return result;
}

async function validateWorkbenchesMap(workbenchesMap, pack, bundleRoot, label, errors, warnings) {
  if (workbenchesMap === undefined) return;
  if (!isPlainObj(workbenchesMap)) {
    errors.push(`${label}.workbenches must be an object mapping workbenchId -> bundle-relative .js path`);
    return;
  }
  for (const [wbId, relSrc] of Object.entries(workbenchesMap)) {
    const wbDef = pack?.workbenchesById?.get(wbId);
    if (pack && !wbDef) {
      errors.push(`${label}.workbenches["${wbId}"] references unknown workbench "${wbId}" not declared in workbenches.json`);
    }
    if (!isValidBundleRelativeRef(relSrc, /\.m?js$/i)) {
      errors.push(`${label}.workbenches["${wbId}"] must be a bundle-relative .js path (got ${JSON.stringify(relSrc)})`);
      continue;
    }
    if (!bundleRoot) continue;
    const absSrc = path.join(bundleRoot, relSrc);
    if (!fs.existsSync(absSrc)) {
      errors.push(`${label}.workbenches["${wbId}"] "${relSrc}" does not resolve to a file on disk`);
      continue;
    }
    const { cls, error } = await loadWorkbenchSceneClass(absSrc);
    if (!cls) {
      errors.push(`${label}.workbenches["${wbId}"] "${relSrc}" failed SceneClass validation: ${error}`);
      continue;
    }
    const exportedPresets = isPlainObj(cls.WORKBENCH_PRESETS)
      ? cls.WORKBENCH_PRESETS
      : (isPlainObj(cls.EPISODE_STATES) ? cls.EPISODE_STATES : null);
    if (!exportedPresets) {
      errors.push(`${label}.workbenches["${wbId}"] SceneClass "${cls.name || wbId}" must export static WORKBENCH_PRESETS or EPISODE_STATES`);
      continue;
    }
    if (wbDef && isPlainObj(wbDef.presets)) {
      for (const presetId of Object.keys(wbDef.presets)) {
        if (!Object.prototype.hasOwnProperty.call(exportedPresets, presetId)) {
          errors.push(
            `${label}.workbenches["${wbId}"] SceneClass "${cls.name || wbId}" is missing preset "${presetId}" required by workbenches.json`,
          );
        }
      }
    }
  }
}

/**
 * Validates a `socratic-pack@1` manifest file directly (runs `socratic-graph-lint`).
 */
export async function validateSocraticPackFile(packJsonPath) {
  const errors = [];
  const warnings = [];
  const res = await lintPackCached(packJsonPath);
  if (res.unavailable) {
    warnings.push(`socratic-graph-lint: ${res.errors[0]?.message}`);
  } else {
    for (const e of (res.errors || [])) errors.push(`socratic-graph-lint [${e.code}]: ${e.message}`);
    for (const w of (res.warnings || [])) warnings.push(`socratic-graph-lint [${w.code}]: ${w.message}`);
  }
  return { errors, warnings, pack: res.pack || null };
}

/**
 * Validates a `socratic-tutor@1` block + its referenced pack and SceneClass workbenches.
 */
export async function validateSocraticTutorBlock(blockData, bundleRoot) {
  const errors = [];
  const warnings = [];
  const label = 'socratic-tutor@1';

  if (!isValidBundleRelativeRef(blockData.packRef, /\.json$/i)) {
    errors.push(`${label} needs a bundle-relative .json "packRef"`);
    return { errors, warnings };
  }
  if (blockData.mode !== undefined && !['mastery', 'remediation'].includes(blockData.mode)) {
    errors.push(`${label} "mode" must be "mastery" or "remediation" (got ${JSON.stringify(blockData.mode)})`);
  }
  if (!bundleRoot) {
    warnings.push(`${label}: could not determine bundle root to resolve packRef "${blockData.packRef}"`);
    return { errors, warnings };
  }

  const packAbs = path.join(bundleRoot, blockData.packRef);
  if (!fs.existsSync(packAbs)) {
    errors.push(`${label} packRef "${blockData.packRef}" does not resolve to a file on disk`);
    return { errors, warnings };
  }

  const lintRes = await lintPackCached(packAbs);
  if (lintRes.unavailable) {
    warnings.push(`socratic-graph-lint: ${lintRes.errors[0]?.message}`);
  } else {
    for (const e of (lintRes.errors || [])) errors.push(`socratic-graph-lint [${e.code}]: ${e.message}`);
    for (const w of (lintRes.warnings || [])) warnings.push(`socratic-graph-lint [${w.code}]: ${w.message}`);
  }

  const pack = lintRes.pack;
  if (pack) {
    if (blockData.targetSkillId !== undefined && !pack.skillsById.has(blockData.targetSkillId)) {
      errors.push(`${label} targetSkillId "${blockData.targetSkillId}" does not exist in pack skills.json`);
    }
    if (blockData.targetSkills !== undefined) {
      if (!Array.isArray(blockData.targetSkills) || !blockData.targetSkills.length) {
        errors.push(`${label} targetSkills must be a non-empty array of skill IDs`);
      } else {
        for (const sid of blockData.targetSkills) {
          if (!pack.skillsById.has(sid)) {
            errors.push(`${label} targetSkills entry "${sid}" does not exist in pack skills.json`);
          }
        }
      }
    }
    if (blockData.defaultMisconceptionId !== undefined && blockData.defaultMisconceptionId !== null) {
      if (!pack.misconceptionsById.has(blockData.defaultMisconceptionId)) {
        errors.push(`${label} defaultMisconceptionId "${blockData.defaultMisconceptionId}" does not exist in pack misconceptions.json`);
      }
    }
    if (blockData.returnCheckCellId !== undefined && blockData.returnCheckCellId !== null) {
      if (!pack.cellsById.has(blockData.returnCheckCellId)) {
        errors.push(`${label} returnCheckCellId "${blockData.returnCheckCellId}" does not exist in pack cells/*.json`);
      }
    }
  }

  await validateWorkbenchesMap(blockData.workbenches, pack, bundleRoot, label, errors, warnings);
  return { errors, warnings, pack };
}

/**
 * Validates a question's optional `socraticRemediation` hook + pack invariants
 * + cross-bundle referential integrity + SceneClass preset parity.
 */
export async function validateQuestionSocraticRemediation(questionData, bundleRoot) {
  const errors = [];
  const warnings = [];
  const rem = questionData?.socraticRemediation;
  if (rem === undefined) return { errors, warnings, pack: null };
  const label = 'socraticRemediation';

  if (!isPlainObj(rem)) {
    errors.push(`${label} must be an object`);
    return { errors, warnings, pack: null };
  }
  if (!isValidBundleRelativeRef(rem.packRef, /\.json$/i)) {
    errors.push(`${label} needs a bundle-relative .json "packRef"`);
    return { errors, warnings, pack: null };
  }
  if (typeof rem.targetSkillId !== 'string' || !rem.targetSkillId.trim()) {
    errors.push(`${label} needs a non-empty "targetSkillId"`);
  }
  if (rem.repairMode !== undefined && !['socratic', 'direct-baseline'].includes(rem.repairMode)) {
    errors.push(`${label}.repairMode must be "socratic" or "direct-baseline" (got ${JSON.stringify(rem.repairMode)})`);
  }
  if (!bundleRoot) {
    warnings.push(`${label}: could not determine bundle root to resolve packRef "${rem.packRef}"`);
    return { errors, warnings, pack: null };
  }

  const packAbs = path.join(bundleRoot, rem.packRef);
  if (!fs.existsSync(packAbs)) {
    errors.push(`${label}.packRef "${rem.packRef}" does not resolve to a file on disk`);
    return { errors, warnings, pack: null };
  }

  const lintRes = await lintPackCached(packAbs);
  if (lintRes.unavailable) {
    warnings.push(`socratic-graph-lint: ${lintRes.errors[0]?.message}`);
  } else {
    for (const e of (lintRes.errors || [])) errors.push(`socratic-graph-lint [${e.code}]: ${e.message}`);
    for (const w of (lintRes.warnings || [])) warnings.push(`socratic-graph-lint [${w.code}]: ${w.message}`);
  }

  const pack = lintRes.pack;
  if (pack) {
    if (rem.targetSkillId && !pack.skillsById.has(rem.targetSkillId)) {
      errors.push(`${label}.targetSkillId "${rem.targetSkillId}" does not exist in pack skills.json`);
    }
    if (rem.defaultMisconceptionId !== undefined && rem.defaultMisconceptionId !== null) {
      if (!pack.misconceptionsById.has(rem.defaultMisconceptionId)) {
        errors.push(`${label}.defaultMisconceptionId "${rem.defaultMisconceptionId}" does not exist in pack misconceptions.json`);
      }
    }
    if (rem.optionMisconceptions !== undefined) {
      if (!isPlainObj(rem.optionMisconceptions)) {
        errors.push(`${label}.optionMisconceptions must be an object mapping optionId -> misconceptionId`);
      } else {
        const optionIds = Array.isArray(questionData.options)
          ? new Set(questionData.options.map((o) => o?.id).filter(Boolean))
          : null;
        for (const [optId, mcId] of Object.entries(rem.optionMisconceptions)) {
          if (optionIds && !optionIds.has(optId)) {
            errors.push(`${label}.optionMisconceptions key "${optId}" does not match any question option id`);
          }
          if (!pack.misconceptionsById.has(mcId)) {
            errors.push(`${label}.optionMisconceptions["${optId}"] misconception "${mcId}" does not exist in pack misconceptions.json`);
          }
        }
      }
    }
    if (rem.valueMisconceptions !== undefined) {
      if (!isPlainObj(rem.valueMisconceptions)) {
        errors.push(`${label}.valueMisconceptions must be an object mapping value -> misconceptionId`);
      } else {
        for (const [val, mcId] of Object.entries(rem.valueMisconceptions)) {
          if (!pack.misconceptionsById.has(mcId)) {
            errors.push(`${label}.valueMisconceptions["${val}"] misconception "${mcId}" does not exist in pack misconceptions.json`);
          }
        }
      }
    }
    if (rem.returnCheckCellId !== undefined && rem.returnCheckCellId !== null) {
      if (!pack.cellsById.has(rem.returnCheckCellId)) {
        errors.push(`${label}.returnCheckCellId "${rem.returnCheckCellId}" does not exist in pack cells/*.json`);
      }
    }
  }

  await validateWorkbenchesMap(rem.workbenches, pack, bundleRoot, label, errors, warnings);
  return { errors, warnings, pack };
}
