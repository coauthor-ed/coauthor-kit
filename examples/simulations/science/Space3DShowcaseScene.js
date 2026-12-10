/**
 * Space3DShowcaseScene.js - Wave 4C-1 N1 showcase for Sim3DCore +
 * {SimSolids3D, SimMol3D, SimSpace3D}.
 *
 *   Beat 0: Double-Cone Conic Slicer (starts at oblique 54 deg Ellipse; learner
 *           tilts cutting plane to exact generator angle 35 deg -> Parabola to
 *           trigger celebrate() once, or steeper -> Hyperbola).
 *   Beat 1: VSEPR & Lone-Pair Compression (discrete -/+ steric & lone-pair
 *           steppers starting from tetrahedral CH4 109.5 deg -> NH3 107 deg ->
 *           H2O 104.5 deg / SF4 see-saw).
 *   Beat 2: 3D Skew Lines & Shortest Distance (textbook +X/+Y/+Z axes, glowing
 *           common perpendicular P1-P2; learner brings gap to 0 for d = 0 hit).
 *
 * Orbitable Three.js WebGL with projected DOM HUD chips; zero hardcoded hex/rgb;
 * ASCII-only JS.
 */
import { Sim3DCore } from 'simulations/base/kit/Sim3DCore.js';
import { conicSectionSpec, vseprSpec, skewLinesSpec } from 'simulations/base/kit/Sim3DSpec.js';
import { doubleConeSection } from 'simulations/base/kit/SimSolids3D.js';
import { vseprGeometry } from 'simulations/base/kit/SimMol3D.js';
import { skewLines3D, octants3D } from 'simulations/base/kit/SimSpace3D.js';

const SLIDER_IDS = new Set(['planeDeg', 'lineGap']);

const SUB = { 0: '\u2080', 1: '\u2081', 2: '\u2082', 3: '\u2083', 4: '\u2084', 5: '\u2085', 6: '\u2086', 7: '\u2087', 8: '\u2088', 9: '\u2089' };
const SUP = { 0: '\u2070', 1: '\u00b9', 2: '\u00b2', 3: '\u00b3', 4: '\u2074', 5: '\u2075', 6: '\u2076', 7: '\u2077', 8: '\u2078', 9: '\u2079' };

/** Chemical formula: digits following an element/bracket become subscripts (H2O -> H\u2082O). */
export function fmtFormula(str) {
  return String(str ?? '').replace(/([A-Za-z\])])(\d+)/g, (m, el, d) => el + [...d].map((c) => SUB[c]).join(''));
}

/** Hybridization: orbital-count digits become superscripts (sp3d2 -> sp\u00b3d\u00b2). */
export function fmtHybrid(str) {
  return String(str ?? '').replace(/([spd])(\d+)/g, (m, orb, d) => orb + [...d].map((c) => SUP[c]).join(''));
}

export class Space3DShowcaseScene extends Sim3DCore {
  static BEAT_STEP_MAP = [[{ idx: 0 }], [{ idx: 1 }], [{ idx: 2 }]];
  static ARIA_LABEL = 'Interactive 3D STEM showcase: double-cone conic section slicer, VSEPR lone-pair molecular geometry, and 3D skew lines shortest perpendicular distance.';
  static SHOTS = {
    conic: { pos: [1.2, 1.9, 9.2], look: [0, 0.15, 0] },
    vsepr: { pos: [3.4, 2.4, 4.6], look: [0, -0.1, 0] },
    skew:  { pos: [5.4, 3.6, 5.8], look: [0, 0.2, 0] },
  };

  static CONTROLS = [
    { type: 'slider', id: 'planeDeg', label: 'Plane angle \u03b2 (\u00b0):', min: 10, max: 90, step: 1, value: 54 },
    {
      type: 'segmented', id: 'conicPreset', label: 'Quick tilt:', value: 'custom',
      options: [
        { value: '90', label: '90\u00b0 Circle' },
        { value: '54', label: '54\u00b0 Ellipse' },
        { value: '35', label: '35\u00b0 Parabola' },
        { value: '16', label: '16\u00b0 Hyperbola' },
      ],
    },
    { type: 'button', id: 'stericDown', label: 'Steric -' },
    { type: 'button', id: 'stericUp', label: 'Steric +' },
    { type: 'button', id: 'lpDown', label: 'Lone pair -' },
    { type: 'button', id: 'lpUp', label: 'Lone pair +' },
    { type: 'slider', id: 'lineGap', label: 'Z-offset (gap):', min: 0, max: 2.4, step: 0.2, value: 1.8 },
  ];

  build(T) {
    this.lights({ fill: 1.25, key: 2.6, rim: 1.5, keyPos: [4, 8, 6], rimPos: [-6, 4, -5] });
    this._root = new T.Group();
    this.scene.add(this._root);

    this.planeDeg = this.planeDeg ?? 54;
    this.conicPreset = this.conicPreset ?? '54';
    this.steric = this.steric ?? 4;
    this.lonePairs = this.lonePairs ?? 0;
    this.lineGap = this.lineGap ?? 1.8;
    this._found = { parabola: false, bent: false, intersect: false };
  }

  enter(stage) {
    if (!this._root) return;
    if (stage === 0) this.shot('conic', 0.8);
    else if (stage === 1) this.shot('vsepr', 0.8);
    else this.shot('skew', 0.8);
    this._rebuild();
  }

  isControlHidden(id) {
    const s = this.stage < 0 ? 0 : this.stage;
    if (id === 'planeDeg' || id === 'conicPreset') return s !== 0;
    if (id === 'stericDown' || id === 'stericUp' || id === 'lpDown' || id === 'lpUp') return s !== 1;
    if (id === 'lineGap') return s !== 2;
    return true;
  }

  getControlValue(id) {
    if (id === 'planeDeg') return this.planeDeg;
    if (id === 'conicPreset') return this.conicPreset;
    if (id === 'lineGap') return this.lineGap;
    return undefined;
  }

  onControlChange(id, v) {
    if (id === 'planeDeg') {
      this.planeDeg = Number(v);
      this.conicPreset = String(this.planeDeg);
    } else if (id === 'conicPreset') {
      this.conicPreset = String(v);
      this.planeDeg = Number(v);
    } else if (id === 'stericDown') {
      this.steric = Math.max(2, (this.steric ?? 4) - 1);
      const sp = vseprSpec({ steric: this.steric, lonePairs: this.lonePairs });
      this.lonePairs = sp.lonePairs;
    } else if (id === 'stericUp') {
      this.steric = Math.min(6, (this.steric ?? 4) + 1);
    } else if (id === 'lpDown') {
      this.lonePairs = Math.max(0, (this.lonePairs ?? 0) - 1);
    } else if (id === 'lpUp') {
      const sp = vseprSpec({ steric: this.steric, lonePairs: (this.lonePairs ?? 0) + 1 });
      this.lonePairs = sp.lonePairs;
    } else if (id === 'lineGap') {
      this.lineGap = Number(v);
    }
    this._rebuild();
    this.animateFor(400);
    if (!SLIDER_IDS.has(id)) this.requestUiUpdate?.();
  }

  _rebuild() {
    if (!this._root || !this.THREE) return;
    this.clearGroup(this._root);
    this.clearLabels();
    const s = this.stage < 0 ? 0 : this.stage;

    if (s === 0) {
      const sp = conicSectionSpec({ halfApexDeg: 35, planeDeg: this.planeDeg, offsetY: 0.9 });
      this._root.add(doubleConeSection(this, sp));
      this.hud('tl', `Cone \u03b1 = 35\u00b0 | Plane \u03b2 = ${sp.planeDeg}\u00b0`);
      this.hud('tr', `${sp.kind.toUpperCase()}  e = ${sp.eccentricity.toFixed(2)}`);
      this.hud('bl', sp.kind === 'parabola'
        ? 'Exact generator match (\u03b2 = \u03b1): Parabola!'
        : 'Goal: tilt plane to \u03b2 = 35\u00b0 for a Parabola (drag to orbit)');
      this.hud('br', 'Drag to orbit 3D');
      if (sp.kind === 'parabola' && !this._found.parabola) {
        this._found.parabola = true;
        this.celebrate([0, 0.9, 0]);
      } else if (sp.kind !== 'parabola') {
        this._found.parabola = false;
      }
    } else if (s === 1) {
      const sp = vseprSpec({ steric: this.steric, lonePairs: this.lonePairs });
      this._root.add(vseprGeometry(this, sp));
      this.hud('tl', `Steric ${sp.steric} (${sp.bondPairs} BP + ${sp.lonePairs} LP) | ${fmtHybrid(sp.hybridization)}`);
      this.hud('tr', `${sp.molecularShape} (${fmtFormula(sp.example)})`);
      this.hud('bl', `Bond angle: ${sp.angleDeg}\u00b0  |  ${sp.repulsionOrder}`);
      this.hud('br', 'Drag to orbit 3D');
      const isBent = sp.steric === 4 && sp.lonePairs === 2;
      if (isBent && !this._found.bent) {
        this._found.bent = true;
        this.celebrate([0, 0, 0]);
      } else if (!isBent) {
        this._found.bent = false;
      }
    } else {
      this._root.add(octants3D(this, { size: 4.2, opacity: 0.06 }));
      this._root.add(this.axes3D({ len: 2.3, negLen: 1.2, textbookAxes: true }));
      const sp = skewLinesSpec({
        a1: [-0.2, -0.4, 0.2 + this.lineGap * 0.5],
        b1: [1, 0.45, 0],
        a2: [-0.2, -0.4, 0.2 - this.lineGap * 0.5],
        b2: [0.25, -0.95, 0],
      });
      this._root.add(skewLines3D(this, sp, { textbookAxes: true }));
      this.hud('tl', sp.kind === 'intersecting' ? 'Intersecting Lines (coplanar)' : 'Skew Lines in 3D Space');
      this.hud('tr', `d = ${sp.distance.toFixed(2)} units`);
      this.hud('bl', sp.kind === 'intersecting'
        ? 'Shortest distance d = 0: lines meet at a point!'
        : 'Goal: reduce Z-offset to 0 to collapse d \u2192 0');
      this.hud('br', '+X fwd-left, +Y right, +Z up');
      if (sp.kind === 'intersecting' && !this._found.intersect) {
        this._found.intersect = true;
        this.celebrate([0, 0, 0]);
      } else if (sp.kind !== 'intersecting') {
        this._found.intersect = false;
      }
    }
    this.renderFrame();
  }

  buildFallbackSvg() {
    return `<svg viewBox="0 0 680 420" xmlns="http://www.w3.org/2000/svg"><rect width="680" height="420" fill="var(--sim-bg-surface)"/><text x="340" y="210" text-anchor="middle" fill="var(--sim-label)" font-size="18" font-weight="700">3D WebGL Preview (Software GL Fallback)</text></svg>`;
  }
}
