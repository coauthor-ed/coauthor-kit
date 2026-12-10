/**
 * MembraneShowcaseScene.js - Flagship 680x520 Quill SimScene Membrane Transport & Bioenergetics Lab:
 * - Beat 0: Fluid-Mosaic Phospholipid Bilayer (simple diffusion vs channel facilitated
 *   vs ATP-powered uphill active transport)
 * - Beat 1: Interactive 3 Na+ / 2 K+ ATPase Pump Stepper (6-state Post-Albers cycle
 *   enforcing 3 Na+ OUT / 2 K+ IN / 1 ATP -> ADP + Pi -> celebrate())
 * - Beat 2: Chemiosmotic F0-F1 ATP Synthase Rotor (protons H+ streaming down Delta pH
 *   gradient spinning F0-F1 turbine synthesizing glowing ATP!)
 *
 * Closed resolved palette `c` only; zero hardcoded hex/rgb; 100% ASCII.
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { W, H, chipRow, drawBackdrop } from 'simulations/base/kit/SimLook.js';
import {
  membraneTransportSpec, naKPumpSpec, atpSynthaseSpec,
} from 'simulations/base/kit/SimMembraneSpec.js';
import {
  drawFluidMosaic, drawNaKPump, drawAtpSynthase,
} from 'simulations/base/kit/SimMembraneCanvas.js';

export class MembraneShowcaseScene extends SimScene {
  static VISUAL_PROFILE = 'rich';
  static SETTING = 'water';
  static CONTINUOUS = true;
  static DRAGGABLE = true;
  static BEAT_STEP_MAP = [[{ idx: 0 }], [{ idx: 1 }], [{ idx: 2 }]];
  static ARIA_LABEL = 'Interactive cell membrane lab: fluid-mosaic phospholipid bilayer with passive and active transport, electrogenic 3 Na+ / 2 K+ ATPase pump stepper, and chemiosmotic F0-F1 ATP synthase rotor';

  static CONTROLS = [
    {
      id: 'transportMode', type: 'segmented', label: 'Pathway:', value: 'simple',
      options: [
        { value: 'simple', label: 'Simple' },
        { value: 'facilitated', label: 'Channel' },
        { value: 'active', label: 'Active (ATP)' },
      ],
    },
    { id: 'outerConc', type: 'slider', label: 'Outer [Solute]:', min: 10, max: 90, step: 10, value: 80 },
    {
      id: 'atpSupply', type: 'segmented', label: 'ATP:', value: 'on',
      options: [
        { value: 'on', label: 'ATP Available' },
        { value: 'off', label: 'Depleted' },
      ],
    },
    { id: 'pumpNext', type: 'button', label: 'Next Pump Step ->' },
    { id: 'pumpReset', type: 'button', label: 'Reset Cycle' },
    { id: 'deltaPh', type: 'slider', label: 'Delta pH:', min: 0, max: 2.0, step: 0.2, value: 1.0 },
    {
      id: 'f0Block', type: 'segmented', label: 'F0 Channel:', value: 'open',
      options: [
        { value: 'open', label: 'Open (Active)' },
        { value: 'blocked', label: 'Oligomycin Block' },
      ],
    },
  ];

  enter() {
    if (!this._inited) {
      this._inited = true;
      this._mode = 'simple';
      this._outerConc = 80;
      this._innerConc = 30;
      this._atpOn = true;
      this._pumpStep = 0;
      this._deltaPh = 1.0;
      this._f0Blocked = false;
      this._found = {};
    }
    this._hits = [];
  }

  isControlHidden(id) {
    const s = this.stage < 0 ? 0 : this.stage;
    if (id === 'transportMode' || id === 'outerConc' || id === 'atpSupply') return s !== 0;
    if (id === 'pumpNext' || id === 'pumpReset') return s !== 1;
    if (id === 'deltaPh' || id === 'f0Block') return s !== 2;
    return true;
  }

  getControlValue(id) {
    if (id === 'transportMode') return this._mode;
    if (id === 'outerConc') return this._outerConc;
    if (id === 'atpSupply') return this._atpOn ? 'on' : 'off';
    if (id === 'deltaPh') return this._deltaPh;
    if (id === 'f0Block') return this._f0Blocked ? 'blocked' : 'open';
    return undefined;
  }

  onControlChange(id, v) {
    if (id === 'transportMode') this._mode = String(v);
    else if (id === 'outerConc') this._outerConc = Number(v);
    else if (id === 'atpSupply') this._atpOn = String(v) === 'on';
    else if (id === 'pumpNext') this._pumpStep = (this._pumpStep + 1) % 6;
    else if (id === 'pumpReset') this._pumpStep = 0;
    else if (id === 'deltaPh') this._deltaPh = Number(v);
    else if (id === 'f0Block') this._f0Blocked = String(v) === 'blocked';
    this._checkFinds();
    this.requestUiUpdate?.();
  }

  _checkFinds() {
    const s = this.stage < 0 ? 0 : this.stage;
    if (s === 0 && this._mode === 'active' && this._atpOn && !this._found.active) {
      this._found.active = true;
      this.celebrate?.(460, 260);
    }
    if (s === 1 && this._pumpStep === 5 && !this._found.pump) {
      this._found.pump = true;
      this.celebrate?.(340, 260);
    }
    if (s === 2 && !this._f0Blocked && this._deltaPh >= 1.4 && !this._found.atp) {
      this._found.atp = true;
      this.celebrate?.(380, 320);
    }
  }

  pointerDown(pt) {
    const s = this.stage < 0 ? 0 : this.stage;
    for (const h of this._hits) {
      if (pt.x >= h.x && pt.x <= h.x + h.w && pt.y >= h.y && pt.y <= h.y + h.h) {
        if (s === 0 && h.kind === 'mode') {
          this._mode = h.value;
          this._checkFinds();
          this.requestUiUpdate?.();
          return true;
        }
        if (s === 1 && h.kind === 'pump-step') {
          this._pumpStep = h.index;
          this._checkFinds();
          this.requestUiUpdate?.();
          return true;
        }
      }
    }
    return false;
  }

  draw(ctx, c, t) {
    drawBackdrop(ctx, c, 'plain', { setting: 'water' });
    const s = this.stage < 0 ? 0 : this.stage;
    const rect = { x: 10, y: 12, w: W - 20, h: H - 72 };

    if (s === 0) {
      const sp = membraneTransportSpec({
        mode: this._mode,
        outerConc: this._outerConc,
        innerConc: this._innerConc,
        atpAvailable: this._atpOn,
      });
      const res = drawFluidMosaic(ctx, c, sp, rect, { t });
      this._hits = res.hits || [];
      chipRow(ctx, c, [
        { text: `Gradient: ${sp.outerConc} vs ${sp.innerConc} mM`, variant: 'outline', tone: c.stroke },
        {
          text: sp.requiresAtp ? (sp.atpAvailable ? 'ATP: Hydrolyzed' : 'ATP: Depleted!') : 'ATP: 0 Required',
          variant: 'tint',
          tone: sp.requiresAtp ? (sp.atpAvailable ? c.warning : c.s6) : c.good,
        },
        { text: `Flow: ${sp.direction}`, variant: 'outline', tone: c.accent },
      ], W / 2, H - 28, { align: 'center', size: 15, display: true });
      return;
    }

    if (s === 1) {
      const sp = naKPumpSpec({ stepIndex: this._pumpStep });
      const res = drawNaKPump(ctx, c, sp, rect, { t });
      this._hits = res.hits || [];
      chipRow(ctx, c, [
        { text: `Step ${sp.stepIndex + 1}/${sp.totalSteps}: ${sp.state.code}`, variant: 'outline', tone: c.stroke },
        { text: '3 Na+ OUT / 2 K+ IN', variant: 'tint', tone: c.warning },
        { text: '1 ATP \u2192 Net -1 Inside', variant: sp.complete ? 'tint' : 'outline', tone: sp.complete ? c.good : c.accent },
      ], W / 2, H - 28, { align: 'center', size: 15, display: true });
      return;
    }

    const matrixPh = 8.0;
    const imsPh = Number((matrixPh - this._deltaPh).toFixed(2));
    const sp = atpSynthaseSpec({ imsPh, matrixPh, blocked: this._f0Blocked });
    const res = drawAtpSynthase(ctx, c, sp, rect, { t });
    this._hits = res.hits || [];
    chipRow(ctx, c, [
      { text: `\u0394pH = ${sp.deltaPh.toFixed(1)} (${sp.protonRatio}x [H+])`, variant: 'outline', tone: c.stroke },
      { text: `PMF: ${sp.pmfMv} mV`, variant: 'tint', tone: c.warning },
      { text: `ATP Yield: ${sp.atpPerSec} /s`, variant: 'tint', tone: sp.flowing ? c.good : c.s6 },
    ], W / 2, H - 28, { align: 'center', size: 15, display: true });
  }
}

export default MembraneShowcaseScene;
