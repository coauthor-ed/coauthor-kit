/**
 * OpticsBenchShowcaseScene - Wave 4B N17 Quill-grade showcase:
 *   Beat 0: Grounded Optical Bench (direct-drag Object carrier on rail + 4-layer lens/mirror stands + New Cartesian sign ruler)
 *   Beat 1: Full Promoted SpectrumApparatus Prism Bench (Lamp -> Slit -> Prism -> 14-band VIBGYOR / Gas Spectra -> Spectroscope Screen)
 *   Beat 2: Anatomical Human Eye Cross-Section (Cornea, Iris, Crystalline Lens, Retina, Optic Nerve + Snap-On Spectacle Lens)
 *
 * Full 680x520 Quill world; segmented controls; celebrate() on finds; closed c.* tokens; ASCII only.
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { clamp } from 'simulations/base/kit/SimLook.js';
import { reducedMotion } from 'simulations/base/kit/SimAnim.js';
import { opticsBenchSpec } from 'simulations/base/kit/SimOpticsSpec.js';
import { drawOpticsBench, drawPrismBench, drawHumanEye } from 'simulations/base/kit/SimOpticsCanvas.js';

const SLIDER_IDS = new Set(['objDist', 'focalLen', 'incDeg']);

export class OpticsBenchShowcaseScene extends SimScene {
  static DRAGGABLE = true;
  static BEAT_STEP_MAP = [[{ idx: 0 }], [{ idx: 1 }], [{ idx: 2 }]];
  static ARIA_LABEL = 'Quill ray optics showcase: grounded optical bench with direct-drag object carrier for lenses and mirrors under New Cartesian sign convention, lamp-slit-prism spectroscopy apparatus with continuous and gas emission spectra, and anatomical human eye defect correction.';
  static CONTROLS = [
    {
      type: 'segmented', id: 'elemKind', label: 'Element:', value: 'convex-lens',
      options: [
        { value: 'convex-lens', label: 'Convex Lens' },
        { value: 'concave-lens', label: 'Concave Lens' },
        { value: 'concave-mirror', label: 'Concave Mirror' },
        { value: 'convex-mirror', label: 'Convex Mirror' },
      ],
    },
    { type: 'slider', id: 'objDist', label: 'Object |u|:', min: 45, max: 240, step: 5, value: 155 },
    { type: 'slider', id: 'focalLen', label: 'Focal |f|:', min: 55, max: 115, step: 5, value: 85 },
    {
      type: 'segmented', id: 'specSource', label: 'Light Source:', value: 'white',
      options: [
        { value: 'white', label: 'White' },
        { value: 'hydrogen', label: 'H (Balmer)' },
        { value: 'sodium', label: 'Na (D-line)' },
        { value: 'mercury', label: 'Hg' },
      ],
    },
    { type: 'slider', id: 'incDeg', label: 'Incidence i (\u00b0):', min: 28, max: 72, step: 1, value: 36 },
    {
      type: 'segmented', id: 'eyeDefect', label: 'Eye:', value: 'myopia',
      options: [
        { value: 'normal', label: 'Normal' },
        { value: 'myopia', label: 'Myopia' },
        { value: 'hypermetropia', label: 'Hypermetropia' },
      ],
    },
    { type: 'toggle', id: 'corrected', label: 'Wear Corrective Lens', value: false },
  ];

  constructor(container, config) {
    super(container, config);
    this.elemKind = 'convex-lens';
    this.objDist = 155;
    this.focalLen = 85;
    this.specSource = 'white';
    this.incDeg = 36;
    this.eyeDefect = 'myopia';
    this.corrected = false;
    this._draggingObj = false;
    this._draggingInc = false;
    this._objHandle = null;
    this._elemX = 355;
    this._found2f = false;
    this._foundDm = false;
    this._foundEye = false;
  }

  enter() {
    this._draggingObj = false;
    this._draggingInc = false;
  }

  isControlHidden(id) {
    const s = this.stage;
    if (id === 'elemKind' || id === 'objDist' || id === 'focalLen') return s !== 0;
    if (id === 'specSource' || id === 'incDeg') return s !== 1;
    if (id === 'eyeDefect' || id === 'corrected') return s !== 2;
    return true;
  }

  getControlValue(id) { return this[id]; }

  onControlChange(id, v) {
    if (!this._guard(id)) return;
    if (id === 'objDist' || id === 'focalLen' || id === 'incDeg') {
      this[id] = Number(v);
      if (id === 'incDeg' && Math.abs(this.incDeg - 49) <= 1 && !this._foundDm) {
        this._foundDm = true;
        this.celebrate?.(320, 240);
      }
      if (id === 'objDist' && this.elemKind === 'convex-lens' && Math.abs(this.objDist - 2 * this.focalLen) <= 5 && !this._found2f) {
        this._found2f = true;
        this.celebrate?.();
      }
    } else if (id === 'corrected') {
      this.corrected = !!v;
      if (this.corrected && this.eyeDefect !== 'normal' && !this._foundEye) {
        this._foundEye = true;
        this.celebrate?.();
      }
    } else {
      this[id] = String(v);
      if (id === 'eyeDefect') this._foundEye = false;
    }
    if (!SLIDER_IDS.has(id)) this.requestUiUpdate?.();
  }

  busy() { return !reducedMotion() && this.stage === 0; }

  pointerDown(p) {
    if (this.stage === 0 && this._objHandle) {
      const h = this._objHandle;
      const near = Math.abs(p.x - h.x) <= 32 && p.y >= Math.min(h.yTip, h.yBase) - 24 && p.y <= 392;
      if (near) {
        this._draggingObj = true;
        return true;
      }
    } else if (this.stage === 1 && p.x >= 40 && p.x <= 310 && p.y >= 110 && p.y <= 380) {
      this._draggingInc = true;
      this._setIncFromPointer(p);
      return true;
    } else if (this.stage === 2 && this.eyeDefect !== 'normal' && p.x >= 90 && p.x <= 310 && p.y >= 120 && p.y <= 370) {
      this.corrected = !this.corrected;
      if (this.corrected && !this._foundEye) {
        this._foundEye = true;
        this.celebrate?.(460, 250);
      }
      this.animateFor?.();
      this.requestUiUpdate?.();
      return true;
    }
    return false;
  }

  _setIncFromPointer(p) {
    const next = clamp(Math.round(28 + ((p.y - 130) / 220) * 44), 28, 72);
    if (next !== this.incDeg) {
      this.incDeg = next;
      if (Math.abs(this.incDeg - 49) <= 1 && !this._foundDm) {
        this._foundDm = true;
        this.celebrate?.(320, 240);
      }
    }
  }

  pointerMove(p) {
    if (this._draggingObj && this.stage === 0) {
      const next = clamp(Math.round((this._elemX - p.x) / 5) * 5, 45, 240);
      if (next !== this.objDist) {
        this.objDist = next;
        if (this.elemKind === 'convex-lens' && Math.abs(this.objDist - 2 * this.focalLen) <= 5 && !this._found2f) {
          this._found2f = true;
          this.celebrate?.();
        }
        return true;
      }
    } else if (this._draggingInc && this.stage === 1) {
      this._setIncFromPointer(p);
      return true;
    }
    return false;
  }

  pointerUp() {
    if (this._draggingObj || this._draggingInc) {
      this._draggingObj = false;
      this._draggingInc = false;
      this.requestUiUpdate?.();
    }
  }

  draw(ctx, c, t) {
    const tt = reducedMotion() ? 0 : t;
    if (this.stage === 0) {
      const elemX = (this.elemKind === 'concave-mirror' || this.elemKind === 'convex-mirror') ? 458 : 355;
      this._elemX = elemX;
      const spec = opticsBenchSpec({
        elements: [{ id: 'E1', kind: this.elemKind, x: elemX, f: this.focalLen, h: 186 }],
        object: { x: elemX - this.objDist, h: 56 },
        axisY: 222,
        bounds: { xMin: 26, xMax: 654 },
      });
      const out = drawOpticsBench(ctx, c, spec, { draggable: true, railY: 378, t: tt });
      this._objHandle = out.objectHandle;
    } else if (this.stage === 1) {
      const spec = opticsBenchSpec({
        elements: [{ id: 'P1', kind: 'prism', apexDeg: 60, n: 1.52 }],
        incidentDeg: this.incDeg,
      });
      drawPrismBench(ctx, c, spec.prism, { x: 0, y: 50, w: 680, h: 460 }, { source: this.specSource });
    } else {
      const spec = opticsBenchSpec({
        elements: [{ id: 'EYE', kind: 'eye' }],
        eyeDefect: this.eyeDefect,
        corrected: this.corrected,
      });
      drawHumanEye(ctx, c, spec.eye, { x: 0, y: 50, w: 680, h: 460 });
    }
  }
}
