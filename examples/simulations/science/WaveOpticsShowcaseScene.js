/**
 * WaveOpticsShowcaseScene - 3-Beat Flagship Wave Optics & Polarization Lab:
 * - Beat 0: Young's Double-Slit Ripple Tank + Screen Fringe Pattern (beta = lambda D / d)
 * - Beat 1: Single-Slit Diffraction Central Maximum (2 lambda D / a wide central peak vs sinc^2)
 * - Beat 2: Interactive Malus's Law Polaroid Bench (rotate Analyzer to 90 deg crossed -> 0% celebrate!)
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { W, H, drawBackdrop, chipRow } from 'simulations/base/kit/SimLook.js';
import { ydseSpec, singleSlitSpec, malusSpec } from 'simulations/base/kit/SimWaveOpticsSpec.js';
import { drawYdse, drawSingleSlit, drawMalusBench } from 'simulations/base/kit/SimWaveOpticsCanvas.js';

export class WaveOpticsShowcaseScene extends SimScene {
  static VISUAL_PROFILE = 'rich';
  static SETTING = 'lab';
  static CONTINUOUS = true;
  static DRAGGABLE = true;
  static BEAT_STEP_MAP = [[{ idx: 0 }], [{ idx: 1 }], [{ idx: 2 }]];
  static ARIA_LABEL = 'Interactive Young double-slit ripple tank interference, single-slit Fraunhofer diffraction, and rotatable Malus law polaroid bench';

  static CONTROLS = [
    { id: 'ydseLambda', type: 'slider', label: 'Wavelength \u03bb (nm):', min: 400, max: 680, step: 10, value: 530 },
    { id: 'ydseD', type: 'slider', label: 'Slit Spacing d (mm):', min: 0.20, max: 0.80, step: 0.05, value: 0.40 },
    { id: 'slitLambda', type: 'slider', label: 'Wavelength \u03bb (nm):', min: 400, max: 680, step: 10, value: 540 },
    { id: 'slitA', type: 'slider', label: 'Slit Width a (mm):', min: 0.10, max: 0.40, step: 0.02, value: 0.22 },
    { id: 'malusAngle', type: 'slider', label: 'Analyzer \u03b8 (deg):', min: 0, max: 180, step: 5, value: 30 },
    {
      id: 'malusPreset', type: 'segmented', label: 'Quick Set:', value: 'free',
      options: [
        { value: 'parallel', label: '0\u00b0 Parallel' },
        { value: 'free', label: '30\u00b0 Open' },
        { value: 'crossed', label: '90\u00b0 Crossed' },
      ],
    },
  ];

  enter() {
    if (!this._inited) {
      this._inited = true;
      this._ydseLambda = 530;
      this._ydseD = 0.40;
      this._slitLambda = 540;
      this._slitA = 0.22;
      this._malusAngle = 30;
      this._malusPreset = 'free';
      this._found = {};
    }
    this._drag = null;
    this._layout = null;
    this._hits = [];
  }

  isControlHidden(id) {
    const s = this.stage < 0 ? 0 : this.stage;
    if (id === 'ydseLambda' || id === 'ydseD') return s !== 0;
    if (id === 'slitLambda' || id === 'slitA') return s !== 1;
    if (id === 'malusAngle' || id === 'malusPreset') return s !== 2;
    return true;
  }

  onControlChange(id, value) {
    if (id === 'ydseLambda') this._ydseLambda = Number(value);
    else if (id === 'ydseD') this._ydseD = Number(value);
    else if (id === 'slitLambda') this._slitLambda = Number(value);
    else if (id === 'slitA') this._slitA = Number(value);
    else if (id === 'malusAngle') {
      this._malusAngle = Number(value);
      this._malusPreset = Math.abs(this._malusAngle - 90) <= 2 ? 'crossed' : (this._malusAngle <= 2 ? 'parallel' : 'free');
    } else if (id === 'malusPreset') {
      this._malusPreset = String(value);
      if (this._malusPreset === 'parallel') this._malusAngle = 0;
      else if (this._malusPreset === 'crossed') this._malusAngle = 90;
      else this._malusAngle = 30;
    }
    this._checkFinds();
    this.requestUiUpdate?.();
  }

  getControlValue(id) {
    if (id === 'ydseLambda') return Math.round(this._ydseLambda);
    if (id === 'ydseD') return +this._ydseD.toFixed(2);
    if (id === 'slitLambda') return Math.round(this._slitLambda);
    if (id === 'slitA') return +this._slitA.toFixed(2);
    if (id === 'malusAngle') return Math.round(this._malusAngle);
    if (id === 'malusPreset') return this._malusPreset;
    return undefined;
  }

  _spec() {
    const s = this.stage < 0 ? 0 : this.stage;
    if (s === 0) return ydseSpec({ lambdaNm: this._ydseLambda, dMm: this._ydseD, screenM: 1.2 });
    if (s === 1) return singleSlitSpec({ lambdaNm: this._slitLambda, aMm: this._slitA, screenM: 1.2 });
    return malusSpec({ angleDeg: this._malusAngle, i0: 100 });
  }

  _checkFinds() {
    const s = this.stage < 0 ? 0 : this.stage;
    const sp = this._spec();
    if (s === 0 && (sp.betaMm >= 2.25 || sp.betaMm <= 1.0) && !this._found.ydseFringe) {
      this._found.ydseFringe = true;
      this.celebrate?.(W * 0.72, H * 0.48);
    } else if (s === 1 && sp.aMm <= 0.14 && !this._found.wideCentral) {
      this._found.wideCentral = true;
      this.celebrate?.(W * 0.72, H * 0.48);
    } else if (s === 2 && sp.isCrossed && !this._found.malusZero) {
      this._found.malusZero = true;
      this.celebrate?.(W * 0.56, H * 0.44);
    }
  }

  pointerDown(pt) {
    for (const h of this._hits) {
      if (Math.hypot(pt.x - h.x, pt.y - h.y) <= h.r + 8) {
        this._drag = 'analyzer';
        return true;
      }
    }
    return false;
  }

  pointerMove(pt) {
    if (this._drag === 'analyzer' && this._layout?.analyzer) {
      const { cx, cy } = this._layout.analyzer;
      // Handle at -90 deg corresponds to theta = 0 deg, clockwise rotation increases theta to 180 deg!
      let deg = (Math.atan2(pt.y - cy, pt.x - cx) * (180 / Math.PI) + 90 + 360) % 360;
      if (deg > 180) deg = 360 - deg;
      this._malusAngle = Math.max(0, Math.min(180, Math.round(deg)));
      this._malusPreset = Math.abs(this._malusAngle - 90) <= 2 ? 'crossed' : (this._malusAngle <= 2 ? 'parallel' : 'free');
      this._checkFinds();
    }
    return false;
  }

  pointerUp() {
    if (!this._drag) return false;
    this._drag = null;
    this._checkFinds();
    this.requestUiUpdate?.();
    return true;
  }

  draw(ctx, c, t) {
    drawBackdrop(ctx, c, 'plain', { setting: 'lab' });
    const s = this.stage < 0 ? 0 : this.stage;
    const sp = this._spec();

    const rect = { x: 10, y: 10, w: W - 20, h: H - 70 };
    let drawn;
    if (s === 0) drawn = drawYdse(ctx, c, sp, rect, { t });
    else if (s === 1) drawn = drawSingleSlit(ctx, c, sp, rect, { t });
    else drawn = drawMalusBench(ctx, c, sp, rect, { t });
    this._layout = drawn;
    this._hits = drawn?.hits || [];

    let chips;
    if (s === 0) {
      chips = [
        { text: `\u03b2 = ${sp.betaMm.toFixed(2)} mm`, variant: this._found.ydseFringe ? 'tint' : 'outline', tone: this._found.ydseFringe ? c.good : c.warning },
        { text: `\u03bb = ${sp.lambdaNm} nm  \u00b7  d = ${sp.dMm.toFixed(2)} mm`, variant: 'outline', tone: c.s1 },
      ];
    } else if (s === 1) {
      const ok = sp.aMm <= 0.14;
      chips = [
        { text: `Central Max = ${sp.centralWidthMm.toFixed(1)} mm`, variant: ok ? 'tint' : 'outline', tone: ok ? c.good : c.warning },
        { text: ok ? 'Narrow slit \u2192 Wide spread!' : `Slit a = ${sp.aMm.toFixed(2)} mm (try <= 0.14)`, variant: 'outline', tone: c.s1 },
      ];
    } else {
      chips = [
        { text: `\u03b8 = ${Math.round(sp.angleDeg)}\u00b0  \u00b7  I/I\u2081 = ${Math.round(sp.pctOfPolarized)}%`, variant: sp.isCrossed ? 'tint' : 'outline', tone: sp.isCrossed ? c.good : c.warning },
        { text: sp.isCrossed ? 'Crossed Polaroids: 0% Light!' : 'Rotate Analyzer to 90\u00b0', variant: sp.isCrossed ? 'tint' : 'outline', tone: sp.isCrossed ? c.good : c.s1 },
      ];
    }
    chipRow(ctx, c, chips, W / 2, H - 30, { align: 'center', size: 15, display: true, gap: 10 });
  }
}
export default WaveOpticsShowcaseScene;
