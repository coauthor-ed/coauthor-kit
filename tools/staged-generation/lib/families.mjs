import fs from 'node:fs';
import path from 'node:path';

// The Stage 3 guide family of a stub: which briefs/stage3/*.md guide(s) its scene needs. One source of truth for
// next.mjs (which bundle a unit gets) and build-bundles.mjs (what each bundle holds). Mirrors briefs/stage3/INDEX.md.
export const FAMILIES = ['canvas', 'svg', 'dom', 'boards', 'game', 'geo', 'arcade'];

// Guides already bundled into each family's stage3-build-<family>.md (no extra Guide: line needed for these).
const BUNDLED_GUIDES = new Set([
  'briefs/stage3/canvas.md', 'briefs/stage3/svg.md', 'briefs/stage3/geom.md',
  'briefs/stage3/dom.md', 'briefs/stage3/boards.md', 'briefs/stage3/game.md',
  'briefs/stage3/geo.md', 'briefs/stage3/arcade.md',
]);

const indexCache = new Map();
function componentGuideMap(repoPath) {
  if (!repoPath) return new Map();
  if (indexCache.has(repoPath)) return indexCache.get(repoPath);
  const map = new Map();
  const idxPath = path.join(repoPath, 'briefs', 'stage3', 'INDEX.md');
  if (fs.existsSync(idxPath)) {
    for (const line of fs.readFileSync(idxPath, 'utf8').split(/\r?\n/)) {
      if (!line.startsWith('|')) continue;
      const g = /`(briefs\/stage3\/[a-z0-9-]+\.md)`/.exec(line);
      if (!g) continue;
      for (const m of line.matchAll(/`(?:Component:\s*)?([A-Z][A-Za-z0-9]+)`/g)) {
        map.set(m[1].toLowerCase(), g[1]);
      }
    }
  }
  indexCache.set(repoPath, map);
  return map;
}

/**
 * If a stub names a domain `Component: <Name>` (e.g. `Component: Optics`) whose guide card
 * is listed in briefs/stage3/INDEX.md and NOT already bundled in stage3-build-<family>.md,
 * return that guide's repo-relative path (e.g. 'briefs/stage3/optics.md'); otherwise null.
 */
export function componentGuideForStub(repoPath, text) {
  const s = text || '';
  const m = /^[-*]?\s*Component:[ \t]*([^\n]*)/mi.exec(s) || /\bComponent:[ \t]*([A-Za-z][A-Za-z0-9]*)/i.exec(s);
  if (!m) return null;
  const comp = m[1].trim().split(/[\s(,;:/]/)[0].toLowerCase();
  if (!comp || comp === 'none') return null;
  const guide = componentGuideMap(repoPath).get(comp) || null;
  if (!guide || BUNDLED_GUIDES.has(guide)) return null;
  return guide;
}

export function familyForStubText(text) {
  // Only the first word of each field: the rest of a Base class line is a reason and may name other classes.
  const first = (re) => (((re.exec(text) || [])[1] || '').trim().split(/[\s(,;:]/)[0]);
  const base = first(/^Base class:[ \t]*([^\n]*)/mi);
  const compM = /^[-*]?\s*Component:[ \t]*([^\n]*)/mi.exec(text) || /\bComponent:[ \t]*([A-Za-z][A-Za-z0-9]*)/i.exec(text);
  const comp = ((compM && compM[1]) || '').trim().split(/[\s(,;:/]/)[0];
  const head = `${base} ${comp}`;
  if (/\bArcade\w*Scene\b/.test(head)) return 'arcade';
  if (/\b(Timeline|FlowBoard|AllocBoard|SlotBoard)\b/.test(comp)) return 'boards';
  // `Base class: SimScene + GeoMap` is a map scene, and 3D WebGL components (`Space3D`, `Mol3D`, `Solids3D`)
  // extend Sim3DCore/GeoScene and need the `geo` bundle (WebGL context-restore + orbit rules) plus `Guide: 3d.md`.
  const baseLine = (/^Base class:[ \t]*([^\n]*)/mi.exec(text) || [])[1] || '';
  if (/\b(GeoScene|WebGLSimulation|Sim3DCore)\b/.test(base) || /\b(GeoMap|SimGeo|Space3D|Mol3D|Solids3D)\b/.test(comp) || /^[^()]*\bGeoMap\b/.test(baseLine)) return 'geo';
  if (/\bSvgScene\b/.test(base)) return 'svg';
  if (/\bDomSimulation\b/.test(base)) return 'dom';
  if (/\b(MonsterScene|KeyBuilderScene|NameDecoderScene|withChallenge)\b/.test(head) || /mini-game@1/.test(head)) return 'game';
  if (/\b(SimScene|CanvasSimulation)\b/.test(base)) return 'canvas';
  return null;
}
