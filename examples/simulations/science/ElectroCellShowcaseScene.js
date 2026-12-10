/**
 * ElectroCellShowcaseScene - Interactive Galvanic, Nernst & Electrode Pair Lab:
 * - Beat 0: Daniell Cell (Zn|Zn2+ || Cu2+|Cu) with opposing E_ext switching
 *           Galvanic -> Equilibrium -> Electrolytic!
 * - Beat 1: Nernst Concentration Cell ([Zn2+] vs [Cu2+] live E_cell shift)
 * - Beat 2: Electrode Pair Builder (swap anode/cathode metals from ELECTRODE_DB)
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { W, H, drawBackdrop, chipRow } from 'simulations/base/kit/SimLook.js';
import { electroCellSpec } from 'simulations/base/kit/SimElectroCellSpec.js';
import { drawElectroCell } from 'simulations/base/kit/SimElectroCellCanvas.js';

const CONC_STEPS = [0.01, 0.05, 0.1, 0.5, 1.0, 2.0, 5.0, 10.0];

export class ElectroCellShowcaseScene extends SimScene {
  static VISUAL_PROFILE = 'rich';
  static SETTING = 'lab';
  static CONTINUOUS = true;
  static DRAGGABLE = true;
  static BEAT_STEP_MAP = [[{ idx: 0 }], [{ idx: 1 }], [{ idx: 2 }]];
  static ARIA_LABEL = 'Interactive electrochemical cell lab: Daniell galvanic versus electrolytic cell, Nernst concentration cell, and standard electrode pair builder';

  static CONTROLS = [
    { id: 'eExt', type: 'slider', label: 'Opposing E_ext (V):', min: 0, max: 2.0, step: 0.05, value: 0 },
    {
      id: 'extPreset', type: 'segmented', label: 'Regime:', value: 'galvanic',
      options: [
        { value: 'galvanic', label: '0 V Galvanic' },
        { value: 'eq', label: '1.10 V Equil.' },
        { value: 'electrolytic', label: '1.60 V Reverse' },
      ],
    },
    { id: 'cLeftIdx', type: 'slider', label: '[Zn2+] Anode (step):', min: 0, max: 7, step: 1, value: 4 },
    { id: 'cRightIdx', type: 'slider', label: '[Cu2+] Cathode (step):', min: 0, max: 7, step: 1, value: 4 },
    {
      id: 'anodeMetal', type: 'segmented', label: 'Left Metal:', value: 'Zn',
      options: [
        { value: 'Mg', label: 'Mg (-2.36)' },
        { value: 'Zn', label: 'Zn (-0.76)' },
        { value: 'Fe', label: 'Fe (-0.44)' },
        { value: 'Cu', label: 'Cu (+0.34)' },
      ],
    },
    {
      id: 'cathodeMetal', type: 'segmented', label: 'Right Metal:', value: 'Cu',
      options: [
        { value: 'Zn', label: 'Zn (-0.76)' },
        { value: 'Fe', label: 'Fe (-0.44)' },
        { value: 'Cu', label: 'Cu (+0.34)' },
        { value: 'Ag', label: 'Ag (+0.80)' },
      ],
    },
  ];

  enter() {
    if (!this._inited) {
      this._inited = true;
      this._eExt = 0;
      this._cLeftIdx = 4;  // 1.0 M
      this._cRightIdx = 4; // 1.0 M
      this._anodeMetal = 'Zn';
      this._cathodeMetal = 'Cu';
      this._found = {};
    }
    this._hits = [];
  }

  isControlHidden(id) {
    const s = this.stage < 0 ? 0 : this.stage;
    if (id === 'eExt' || id === 'extPreset') return s !== 0;
    if (id === 'cLeftIdx' || id === 'cRightIdx') return s !== 1;
    if (id === 'anodeMetal' || id === 'cathodeMetal') return s !== 2;
    return true;
  }

  onControlChange(id, value) {
    if (id === 'eExt') {
      this._eExt = Number(value);
      if (this._eExt > 1.13 && !this._found.electrolytic) {
        this._found.electrolytic = true;
        this.celebrate?.(W / 2, 130);
      }
    } else if (id === 'extPreset') {
      const v = String(value);
      this._eExt = v === 'eq' ? 1.10 : v === 'electrolytic' ? 1.60 : 0;
      if (v === 'electrolytic' && !this._found.electrolytic) {
        this._found.electrolytic = true;
        this.celebrate?.(W / 2, 130);
      }
    } else if (id === 'cLeftIdx') {
      this._cLeftIdx = Number(value);
      this._checkNernstFind();
    } else if (id === 'cRightIdx') {
      this._cRightIdx = Number(value);
      this._checkNernstFind();
    } else if (id === 'anodeMetal') {
      this._anodeMetal = String(value);
      this._checkPairFind();
    } else if (id === 'cathodeMetal') {
      this._cathodeMetal = String(value);
      this._checkPairFind();
    }
    this.requestUiUpdate?.();
  }

  getControlValue(id) {
    if (id === 'eExt') return this._eExt;
    if (id === 'extPreset') {
      if (Math.abs(this._eExt - 1.10) <= 0.03) return 'eq';
      return this._eExt > 1.13 ? 'electrolytic' : 'galvanic';
    }
    if (id === 'cLeftIdx') return this._cLeftIdx;
    if (id === 'cRightIdx') return this._cRightIdx;
    if (id === 'anodeMetal') return this._anodeMetal;
    if (id === 'cathodeMetal') return this._cathodeMetal;
    return undefined;
  }

  _checkNernstFind() {
    const sp = this._spec();
    if (sp.E_cell >= 1.15 && !this._found.nernstBoost) {
      this._found.nernstBoost = true;
      this.celebrate?.(W / 2, 130);
    }
  }

  _checkPairFind() {
    if (this._anodeMetal === 'Mg' && this._cathodeMetal === 'Ag' && !this._found.maxPair) {
      this._found.maxPair = true;
      this.celebrate?.(W / 2, 130);
    }
  }

  _spec() {
    const s = this.stage < 0 ? 0 : this.stage;
    if (s === 0) {
      return electroCellSpec({ left: 'Zn', right: 'Cu', cLeft: 1.0, cRight: 1.0, E_ext: this._eExt });
    }
    if (s === 1) {
      return electroCellSpec({
        left: 'Zn',
        right: 'Cu',
        cLeft: CONC_STEPS[this._cLeftIdx] ?? 1.0,
        cRight: CONC_STEPS[this._cRightIdx] ?? 1.0,
        E_ext: 0,
      });
    }
    return electroCellSpec({
      left: this._anodeMetal,
      right: this._cathodeMetal,
      cLeft: 1.0,
      cRight: 1.0,
      E_ext: 0,
    });
  }

  pointerDown(pt) {
    const s = this.stage < 0 ? 0 : this.stage;
    if (s !== 2) return false;
    const hit = this._hits.find((h) => h.kind === 'electrode' && Math.hypot(pt.x - h.x, pt.y - h.y) <= h.r);
    if (!hit) return false;
    if (hit.side === 'left') {
      const opts = ['Mg', 'Zn', 'Fe', 'Cu'];
      this._anodeMetal = opts[(opts.indexOf(this._anodeMetal) + 1) % opts.length];
    } else {
      const opts = ['Zn', 'Fe', 'Cu', 'Ag'];
      this._cathodeMetal = opts[(opts.indexOf(this._cathodeMetal) + 1) % opts.length];
    }
    this._checkPairFind();
    this.requestUiUpdate?.();
    return true;
  }

  draw(ctx, c, t) {
    drawBackdrop(ctx, c, 'plain', { setting: 'lab' });
    const s = this.stage < 0 ? 0 : this.stage;
    const sp = this._spec();

    const drawn = drawElectroCell(ctx, c, sp, { x: 10, y: 10, w: W - 20, h: H - 70 }, { t });
    this._hits = drawn.hits || [];

    let chips;
    if (s === 0) {
      const rTone = sp.regime === 'electrolytic' ? c.s4 : sp.regime === 'equilibrium' ? c.warning : c.good;
      chips = [
        { text: `E\u2070 = +${sp.E0_cell.toFixed(2)} V  \u00b7  E_ext = ${sp.E_ext.toFixed(2)} V`, variant: 'outline', tone: c.s1 },
        { text: sp.regime === 'electrolytic' ? 'Electrolytic (Reversed!)' : sp.regime === 'equilibrium' ? 'Equilibrium (I = 0)' : 'Raise E_ext > 1.10 V', variant: 'tint', tone: rTone },
      ];
    } else if (s === 1) {
      const nTone = sp.E_cell > 1.12 ? c.good : sp.E_cell < 1.08 ? c.warning : c.accent;
      chips = [
        { text: `Q = ${sp.Q < 0.01 ? sp.Q.toExponential(1) : sp.Q.toFixed(2)}  \u00b7  \u0394G = ${sp.deltaG_kJ.toFixed(0)} kJ/mol`, variant: 'outline', tone: c.s1 },
        { text: `E_cell = +${sp.E_cell.toFixed(3)} V`, variant: 'tint', tone: nTone },
      ];
    } else {
      const pTone = sp.isMaxPair ? c.good : sp.E0_cell < 0 ? c.warning : c.accent;
      chips = [
        { text: `E\u2070_cell = ${sp.E0_cell >= 0 ? '+' : ''}${sp.E0_cell.toFixed(2)} V`, variant: 'tint', tone: pTone },
        { text: sp.isMaxPair ? 'Max Pair Mg | Ag (+3.16 V)!' : 'Tap electrodes for Max E\u2070', variant: 'outline', tone: sp.isMaxPair ? c.good : c.s8 },
      ];
    }
    chipRow(ctx, c, chips, W / 2, H - 30, { align: 'center', size: 15, display: true, gap: 10 });
  }
}
export default ElectroCellShowcaseScene;
