/**
 * EnergyDiagramShowcaseScene.js - Wave 4C-1 N5 full-stage 680x520 Quill
 * SimScene showcase (zero cramped dashboard sidebars; physical causal
 * apparatus on every single beat!):
 *
 *   Beat 0: Quantum Filling, Live 3d Orbital Cloud & Deflecting Magnetometer
 *           (starts at naive Cr 4s2 3d4; promote 4s -> 3d to ignite all 5 lobes,
 *           jump Exchange Pairs 6 -> 10, and swing compass needle 4.90 -> 6.93 BM!).
 *   Beat 1: LCAO Molecular Orbitals + Physical Liquid-O2 Magnet Pole Test
 *           (switch N2 <-> O2 to watch paramagnetic O2 droplets hang suspended
 *           between N and S magnet poles while diamagnetic N2 falls straight through!).
 *   Beat 2: Dynamic CFT Splitting (Oh vs Td) + Live Color-Shifting Solution Cuvette
 *           (drag Delta handle or slide Delta_o / P past 1.0 to flip High -> Low Spin!).
 *   Beat 3: Live Molecular Collision Reaction Hill (glowing molecules physically
 *           roll back off high uncatalyzed Ea vs crest the lowered Catalyst tunnel!).
 *
 * Closed resolved palette `c` only; zero hardcoded hex/rgb; ASCII-only JS.
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import {
  W, H, pill, chipRow, clamp,
} from 'simulations/base/kit/SimLook.js';
import { drawDepthField } from 'simulations/base/kit/SimAtom.js';
import { energyDiagramSpec } from 'simulations/base/kit/SimEnergyDiagramSpec.js';
import { drawEnergyDiagram, prettyConfig } from 'simulations/base/kit/SimEnergyDiagram.js';

const SLIDER_IDS = new Set(['fieldRatio', 'eaVal']);

export class EnergyDiagramShowcaseScene extends SimScene {
  static VISUAL_PROFILE = 'rich';
  static SETTING = 'lab';
  static CONTINUOUS = true;
  static DRAGGABLE = true;
  static BEAT_STEP_MAP = [[{ idx: 0 }], [{ idx: 1 }], [{ idx: 2 }], [{ idx: 3 }]];
  static ARIA_LABEL = 'Full-stage quantum and chemistry apparatus: clickable Aufbau orbital chambers with live 3d orbital cloud and magnetometer, LCAO molecular orbitals with physical liquid-oxygen magnet pole rig, dynamic CFT splitting with color-shifting cuvette, and animated molecular-collision activation energy hill.';

  static CONTROLS = [
    { type: 'button', id: 'zDown', label: 'Z -' },
    { type: 'button', id: 'zUp', label: 'Z +' },
    { type: 'button', id: 'promote4s', label: 'Promote 4s \u2192 3d' },
    {
      type: 'segmented', id: 'moSpecies', label: 'Diatomic:', value: 'N2',
      options: [
        { value: 'B2', label: 'B2' },
        { value: 'C2', label: 'C2' },
        { value: 'N2', label: 'N2' },
        { value: 'O2', label: 'O2' },
        { value: 'O2-', label: 'O2-' },
        { value: 'F2', label: 'F2' },
      ],
    },
    {
      type: 'segmented', id: 'cftGeom', label: 'Geometry:', value: 'octahedral',
      options: [
        { value: 'octahedral', label: 'Octahedral (Oh)' },
        { value: 'tetrahedral', label: 'Tetrahedral (Td)' },
      ],
    },
    { type: 'slider', id: 'fieldRatio', label: 'Ligand \u0394o / P:', min: 0.5, max: 1.6, step: 0.1, value: 0.7 },
    { type: 'slider', id: 'eaVal', label: 'Barrier Ea (kJ):', min: 28, max: 100, step: 2, value: 84 },
    {
      type: 'segmented', id: 'catToggle', label: 'Pathway:', value: 'uncat',
      options: [
        { value: 'uncat', label: 'Uncatalyzed' },
        { value: 'cat', label: 'Catalyzed' },
      ],
    },
  ];

  enter() {
    this.Z = 24;
    this.custom4s = [2];
    this.custom3d = [1, 1, 1, 1, 0];
    this.moSpecies = 'N2';
    this.cftGeom = 'octahedral';
    this.fieldRatio = 0.7;
    this.eaVal = 84;
    this.catToggle = 'uncat';
    this._hits = [];
    this._dragHit = null;
    this._found = { cr: false, o2: false, lowSpin: false, cat: false };
    this._muDisp = null;
    this._s4Disp = null;
  }

  isControlHidden(id) {
    const s = this.stage < 0 ? 0 : this.stage;
    if (id === 'zDown' || id === 'zUp' || id === 'promote4s') return s !== 0;
    if (id === 'moSpecies') return s !== 1;
    if (id === 'cftGeom' || id === 'fieldRatio') return s !== 2;
    if (id === 'eaVal' || id === 'catToggle') return s !== 3;
    return true;
  }

  getControlValue(id) {
    if (id === 'moSpecies') return this.moSpecies;
    if (id === 'cftGeom') return this.cftGeom;
    if (id === 'fieldRatio') return this.fieldRatio;
    if (id === 'eaVal') return this.eaVal;
    if (id === 'catToggle') return this.catToggle;
    return undefined;
  }

  onControlChange(id, v) {
    if (id === 'zDown') {
      this.Z = Math.max(19, this.Z - 1);
      this._resetBoxesForZ(this.Z);
    } else if (id === 'zUp') {
      this.Z = Math.min(30, this.Z + 1);
      this._resetBoxesForZ(this.Z);
    } else if (id === 'promote4s') {
      if (this.custom4s[0] > 0) {
        let targetIdx = this.custom3d.findIndex((x) => x === 0);
        if (targetIdx < 0) targetIdx = this.custom3d.findIndex((x) => x < 2);
        if (targetIdx >= 0) {
          this.custom4s[0] -= 1;
          this.custom3d[targetIdx] += 1;
        }
      }
    } else if (id === 'moSpecies') {
      this.moSpecies = String(v);
      if (this.moSpecies === 'O2' && !this._found.o2) {
        this._found.o2 = true;
        this.celebrate?.(550, 240);
      }
    } else if (id === 'cftGeom') {
      this.cftGeom = String(v);
    } else if (id === 'fieldRatio') {
      this.fieldRatio = Number(v);
      this._checkCft();
    } else if (id === 'eaVal') {
      this.eaVal = Number(v);
    } else if (id === 'catToggle') {
      this.catToggle = String(v);
      if (this.catToggle === 'cat' && !this._found.cat) {
        this._found.cat = true;
        this.celebrate?.(340, 220);
      }
    }
    this._checkOrbitalFound();
    if (!SLIDER_IDS.has(id)) this.requestUiUpdate?.();
  }

  _resetBoxesForZ(Z) {
    const sp = energyDiagramSpec({ kind: 'orbital-boxes', Z, applyException: false });
    this.custom4s = [...sp.subshells[0].boxes];
    this.custom3d = [...sp.subshells[1].boxes];
  }

  _checkOrbitalFound() {
    if ((this.stage < 0 ? 0 : this.stage) !== 0) return;
    const sp = energyDiagramSpec({ kind: 'orbital-boxes', Z: this.Z, custom4s: this.custom4s, custom3d: this.custom3d });
    if (sp.isGroundCrCu && !this._found.cr) {
      this._found.cr = true;
      this.celebrate?.(460, 210);
    } else if (!sp.isGroundCrCu) {
      this._found.cr = false;
    }
  }

  _checkCft() {
    if (this.cftGeom === 'octahedral' && this.fieldRatio > 1.0 && !this._found.lowSpin) {
      this._found.lowSpin = true;
      this.celebrate?.(320, 260);
    } else if (this.fieldRatio <= 1.0) {
      this._found.lowSpin = false;
    }
  }

  pointerDown(pt) {
    const s = this.stage < 0 ? 0 : this.stage;
    if (s === 0) {
      for (const h of this._hits) {
        if (h.kind === 'box' && pt.x >= h.x && pt.x <= h.x + h.w && pt.y >= h.y && pt.y <= h.y + h.h) {
          const arr = h.subshell === '4s' ? this.custom4s : this.custom3d;
          arr[h.boxIdx] = (arr[h.boxIdx] + 1) % 3;
          this._checkOrbitalFound();
          this.requestUiUpdate?.();
          return true;
        }
      }
    } else if (s === 2 || s === 3) {
      const lig = s === 2 && this._hits.find((h) => h.kind === 'ligand' && pt.x >= h.x && pt.x <= h.x + h.w && pt.y >= h.y && pt.y <= h.y + h.h);
      if (lig) {
        this.fieldRatio = lig.ratio;
        this._checkCft();
        this.requestUiUpdate?.();
        return true;
      }
      const hit = this._hits.find((h) => (h.kind === 'cft' || h.kind === 'peak') && Math.hypot(pt.x - h.x, pt.y - h.y) <= h.r);
      if (hit) {
        this._dragHit = hit;
        return true;
      }
    }
    return false;
  }

  pointerMove(pt) {
    if (!this._dragHit) return false;
    if (this._dragHit.kind === 'peak') {
      const pk = this._dragHit;
      const frac = clamp((pk.y0 - pt.y) / (pk.y0 - pk.y1), 0, 1);
      this.eaVal = clamp(Math.round((frac * pk.maxE - pk.eReact) / 2) * 2, 28, 100);
    } else if (this._dragHit.kind === 'cft') {
      const raw = typeof this._dragHit.ratioAt === 'function'
        ? this._dragHit.ratioAt(pt.y)
        : clamp(this._dragHit.cy - pt.y, 26, 95) / 58;
      this.fieldRatio = Math.round(clamp(raw, 0.5, 1.6) * 10) / 10;
      this._checkCft();
    }
    return false;
  }

  pointerUp() {
    if (!this._dragHit) return false;
    const kind = this._dragHit.kind;
    this._dragHit = null;
    if (kind === 'peak' && this.eaVal <= 48 && !this._found.cat) {
      this._found.cat = true;
      this.celebrate?.(340, 220);
    }
    this.requestUiUpdate?.();
    return true;
  }

  draw(ctx, c, t) {
    drawDepthField(ctx, c, { seed: 43 });
    const s = this.stage < 0 ? 0 : this.stage;
    const stageRect = { x: 18, y: 58, w: 644, h: 392 };

    let spec, headTitle, headCol, chips;
    const drawOpts = { t };

    if (s === 0) {
      spec = energyDiagramSpec({ kind: 'orbital-boxes', Z: this.Z, custom4s: this.custom4s, custom3d: this.custom3d });
      headTitle = `Aufbau & Hund  \u00b7  ${spec.symbol} (Z = ${spec.Z})`;
      headCol = spec.hundViolation ? c.s6 : spec.isGroundCrCu ? c.good : c.accent;
      chips = [
        { text: prettyConfig(spec.configStr), variant: 'outline', tone: c.accent },
        { text: `${spec.unpaired} unpaired  \u00b7  \u03bc = ${spec.muBM} BM`, variant: 'outline', tone: c.s5 },
        { text: spec.hundViolation ? 'Hund violation!' : spec.isGroundCrCu ? 'Peak 3d stability!' : 'Promote 4s \u2192 3d', variant: 'tint', tone: headCol },
      ];
    } else if (s === 1) {
      spec = energyDiagramSpec({ kind: 'lcao-mo', species: this.moSpecies });
      headTitle = `LCAO Molecular Orbitals & Magnet Test  \u00b7  ${spec.species}`;
      headCol = spec.magnetic === 'Paramagnetic' ? c.warning : c.accent;
      chips = [
        { text: `Bond Order = ${spec.bondOrder}`, variant: 'outline', tone: c.accent },
        { text: spec.mixing ? 'Z \u2264 7: \u03c02p < \u03c32pz' : 'Z \u2265 8: \u03c32pz < \u03c02p', variant: 'outline', tone: c.stroke },
        { text: `${spec.magnetic} (${spec.unpaired} e\u207b)`, variant: 'tint', tone: headCol },
      ];
    } else if (s === 2) {
      spec = energyDiagramSpec({ kind: 'cft-split', geometry: this.cftGeom, dCount: 6, fieldRatio: this.fieldRatio });
      headTitle = `Crystal Field Splitting & Complex Colour  \u00b7  d\u2076 ${spec.geometry === 'octahedral' ? 'Oh' : 'Td'}`;
      headCol = spec.isLowSpin ? c.good : c.accent;
      chips = [
        { text: prettyConfig(spec.configLabel), variant: 'outline', tone: c.accent },
        { text: `\u03bc = ${spec.muBM} BM (${spec.unpaired} unpaired)`, variant: 'outline', tone: c.s5 },
        { text: spec.geometry === 'tetrahedral' ? 'Td: e & t\u2082 (no g!), \u0394t = 4/9 \u0394o' : spec.isLowSpin ? 'Low Spin (\u0394o > P)' : 'Drag \u0394o handle up past P!', variant: 'tint', tone: headCol },
      ];
    } else {
      spec = energyDiagramSpec({ kind: 'rxn-profile', eaUncat: this.eaVal, eaCat: Math.min(42, this.eaVal - 16), catalyzed: this.catToggle === 'cat' });
      headTitle = 'Live Molecular Collisions & Catalyst Activation Barrier';
      headCol = spec.catalyzed ? c.good : c.accent;
      const passing = [50, 62, 74, 90, 56].filter((k) => k >= spec.activeEa).length;
      chips = [
        { text: `Active Ea = ${spec.activeEa} kJ/mol`, variant: 'tint', tone: spec.catalyzed ? c.good : c.warning },
        { text: `\u0394H = ${spec.deltaH} kJ (unchanged)`, variant: 'outline', tone: c.s4 },
        { text: `${passing}/5 molecules crest barrier`, variant: 'outline', tone: passing >= 4 ? c.good : c.stroke },
      ];
    }

    pill(ctx, c, headTitle, W / 2, 32, { variant: 'outline', tone: headCol, size: 16, display: true });
    if (s === 0) {
      const s4 = spec.subshells.find((sh) => sh.name === '4s')?.boxes.reduce((a, b) => a + b, 0) ?? 0;
      this._muDisp = this._muDisp == null ? spec.muBM : this._muDisp + (spec.muBM - this._muDisp) * 0.08;
      this._s4Disp = this._s4Disp == null ? s4 : this._s4Disp + (s4 - this._s4Disp) * 0.06;
      drawOpts.muDisplay = this._muDisp;
      drawOpts.s4Display = this._s4Disp;
    }
    const drawn = drawEnergyDiagram(ctx, c, spec, stageRect, drawOpts);
    this._hits = drawn.hits;

    chipRow(ctx, c, chips, W / 2, H - 28, { align: 'center', size: 15, display: true });
  }
}
