/**
 * BioreactorShowcaseScene.js - Flagship 680x520 Quill SimScene Bioreactor & Fermentation Lab:
 * - Beat 0: Live Cutaway Stirred-Tank vs Sparged Air-Lift Bioreactor (animated spinning
 *   flat-blade Rushton impeller or central draft-tube circulation, rising O2 sparger
 *   bubble plumes, cooling jacket, pH/temp probes, live RPM & aeration controls)
 * - Beat 1: Coupled Monod Batch Growth Kinetics ([X] Biomass rising sigmoidally as
 *   [S] Glucose drops across Lag -> Exponential -> Stationary phases; drag or scrub
 *   0..24 h to Harvest Peak -> celebrate()!)
 *
 * Closed resolved palette `c` only; zero hardcoded hex/rgb; 100% ASCII.
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { W, H, drawBackdrop, chipRow } from 'simulations/base/kit/SimLook.js';
import { bioreactorSpec } from 'simulations/base/kit/SimBioreactorSpec.js';
import {
  drawBioreactorVessel, drawMonodKinetics,
} from 'simulations/base/kit/SimBioreactorCanvas.js';

export class BioreactorShowcaseScene extends SimScene {
  static VISUAL_PROFILE = 'rich';
  static SETTING = 'lab';
  static CONTINUOUS = true;
  static DRAGGABLE = true;
  static BEAT_STEP_MAP = [[{ idx: 0 }], [{ idx: 1 }]];
  static ARIA_LABEL = 'Interactive industrial bioreactor laboratory: cutaway stirred-tank versus sparged air-lift bioreactor with impeller, O2 sparger, and cooling jacket coupled to Monod batch fermentation growth kinetics';

  static CONTROLS = [
    {
      id: 'reactorType', type: 'segmented', label: 'Bioreactor:', value: 'stirred-tank',
      options: [
        { value: 'stirred-tank', label: 'Stirred-Tank' },
        { value: 'air-lift', label: 'Sparged Air-Lift' },
      ],
    },
    { id: 'rpm', type: 'slider', label: 'Impeller RPM:', min: 60, max: 540, step: 60, value: 300 },
    { id: 'aeration', type: 'slider', label: 'O2 Sparger (vvm):', min: 0.4, max: 2.4, step: 0.2, value: 1.2 },
    { id: 'timeH', type: 'slider', label: 'Batch Time (h):', min: 0, max: 24, step: 0.5, value: 8 },
  ];

  enter() {
    if (!this._inited) {
      this._inited = true;
      this._reactorType = 'stirred-tank';
      this._rpm = 300;
      this._aeration = 1.2;
      this._timeH = 8;
      this._seenTypes = new Set(['stirred-tank']);
      this._found = {};
    }
    this._hits = [];
    this._plotRect = null;
    this._draggingTime = false;
  }

  isControlHidden(id) {
    const s = this.stage < 0 ? 0 : this.stage;
    if (id === 'reactorType') return false;
    if (id === 'rpm') return s !== 0 || this._reactorType !== 'stirred-tank';
    if (id === 'aeration') return s !== 0;
    if (id === 'timeH') return s !== 1;
    return true;
  }

  getControlValue(id) {
    if (id === 'reactorType') return this._reactorType;
    if (id === 'rpm') return this._rpm;
    if (id === 'aeration') return this._aeration;
    if (id === 'timeH') return this._timeH;
    return undefined;
  }

  onControlChange(id, v) {
    if (id === 'reactorType') {
      this._reactorType = String(v);
      this._seenTypes.add(this._reactorType);
    } else if (id === 'rpm') this._rpm = Number(v);
    else if (id === 'aeration') this._aeration = Number(v);
    else if (id === 'timeH') this._timeH = Number(v);
    this._checkFinds();
    this.requestUiUpdate?.();
  }

  _spec() {
    return bioreactorSpec({
      reactorType: this._reactorType,
      rpm: this._rpm,
      aerationVvm: this._aeration,
      tempC: 37,
      pH: 7.0,
      timeH: this._timeH,
    });
  }

  _checkFinds() {
    const s = this.stage < 0 ? 0 : this.stage;
    const sp = this._spec();
    if (s === 0 && this._seenTypes.size >= 2 && !this._found.compare) {
      this._found.compare = true;
      this.celebrate?.(240, 240);
    }
    if (s === 1 && sp.atHarvestPeak && !this._found.harvest) {
      this._found.harvest = true;
      this.celebrate?.(500, 210);
    }
  }

  _scrubFromX(px) {
    if (!this._plotRect) return false;
    const { x, w } = this._plotRect;
    const frac = Math.max(0, Math.min(1, (px - x) / Math.max(1, w)));
    const nextH = Math.round(frac * 48) / 2;
    if (nextH !== this._timeH) {
      this._timeH = nextH;
      this._checkFinds();
      this.requestUiUpdate?.();
    }
    return true;
  }

  pointerDown(pt) {
    const s = this.stage < 0 ? 0 : this.stage;
    if (s === 1) {
      for (const h of this._hits) {
        if (h.kind === 'scrubber' && pt.x >= h.x && pt.x <= h.x + h.w && pt.y >= h.y && pt.y <= h.y + h.h) {
          this._draggingTime = true;
          this._scrubFromX(pt.x);
          return true;
        }
      }
    }
    return false;
  }

  pointerMove(pt) {
    if (this._draggingTime && (this.stage < 0 ? 0 : this.stage) === 1) {
      this._scrubFromX(pt.x);
    }
    return false;
  }

  pointerUp() {
    if (!this._draggingTime) return false;
    this._draggingTime = false;
    this.requestUiUpdate?.();
    return true;
  }

  draw(ctx, c, t) {
    drawBackdrop(ctx, c, 'plain', { setting: 'lab' });
    const s = this.stage < 0 ? 0 : this.stage;
    const rect = { x: 10, y: 10, w: W - 20, h: H - 70 };
    const sp = this._spec();

    if (s === 0) {
      const res = drawBioreactorVessel(ctx, c, sp, rect, { t });
      this._hits = res.hits || [];
      chipRow(ctx, c, [
        { text: sp.reactorType === 'stirred-tank' ? `Stirred: ${sp.rpm} RPM` : 'Sparged Air-Lift', variant: 'outline', tone: c.s1 },
        { text: `O\u2082: ${Math.round(sp.current.O2)}%  \u00b7  kLa ${sp.kLa}/h`, variant: 'tint', tone: sp.current.O2 >= 60 ? c.good : c.warning },
      ], W / 2, H - 30, { align: 'center', size: 15, display: true, gap: 10 });
      return;
    }

    const res = drawMonodKinetics(ctx, c, sp, rect, { t });
    this._hits = res.hits || [];
    this._plotRect = res.plotRect || null;
    chipRow(ctx, c, [
      { text: `[X] ${sp.current.X.toFixed(1)} g/L  \u00b7  [S] ${sp.current.S.toFixed(1)} g/L`, variant: 'outline', tone: c.s1 },
      { text: sp.atHarvestPeak ? 'Harvest Peak Reached!' : `Phase: ${sp.current.phase}`, variant: 'tint', tone: sp.atHarvestPeak ? c.good : c.warning },
    ], W / 2, H - 30, { align: 'center', size: 15, display: true, gap: 10 });
  }
}

export default BioreactorShowcaseScene;
