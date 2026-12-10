/**
 * VectorShowcaseScene - 3-Beat Vector Algebra & 3D Torque showcase aligned
 * with the lesson look (flat graph paper, >= 16px Fredoka/Nunito type,
 * tinted/outlined chips, zero double-box framing, full-stage hero breathing room):
 * - Beat 0: Draggable 2D Vector Parallelogram (discover 90 deg Pythagorean resultant -> celebrate!)
 * - Beat 1: Scalar Projection & Dot Product (A . B = |A||B| cos(theta) zero at 90 deg -> celebrate!)
 * - Beat 2: 3D Right-Hand Rule Torque / Cross Product (r x F rotating wrench +z Out vs -z Into!)
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { W, H, drawBackdrop, chipRow } from 'simulations/base/kit/SimLook.js';
import { vectorSpec } from 'simulations/base/kit/SimVectorSpec.js';
import { drawVectorStage, checkIcon } from 'simulations/base/kit/SimVectorCanvas.js';

const DEG_TO_RAD = Math.PI / 180;

export class VectorShowcaseScene extends SimScene {
  static VISUAL_PROFILE = 'lite';
  static SETTING = 'none';
  static CONTINUOUS = true;
  static DRAGGABLE = true;
  static BEAT_STEP_MAP = [[{ idx: 0 }], [{ idx: 1 }], [{ idx: 2 }]];
  static ARIA_LABEL = 'Interactive 2D vector parallelogram addition, scalar dot product projection, and 3D right-hand rule torque cross product lab';

  static CONTROLS = [
    {
      id: 'sumView', type: 'segmented', label: 'Rule:', value: 'parallelogram',
      options: [
        { value: 'parallelogram', label: 'Parallelogram' },
        { value: 'triangle', label: 'Tip-to-Tail' },
      ],
    },
    { id: 'sumAngleB', type: 'slider', label: 'Angle B (deg):', min: 15, max: 150, step: 5, value: 65 },
    { id: 'dotTheta', type: 'slider', label: 'Angle \u03b8 (deg):', min: 0, max: 180, step: 5, value: 40 },
    { id: 'torqueAngle', type: 'slider', label: 'Force Angle (deg):', min: -150, max: 150, step: 5, value: 60 },
    {
      id: 'torquePreset', type: 'segmented', label: 'Direction:', value: 'ccw',
      options: [
        { value: 'ccw', label: '+z Out (CCW)' },
        { value: 'cw', label: '-z Into (CW)' },
      ],
    },
  ];

  enter() {
    if (!this._inited) {
      this._inited = true;
      this._sumView = 'parallelogram';
      this._vecA = { x: 4.0, y: 0.0 };
      this._sumAngleB = 65;
      this._vecB = {
        x: +(3.5 * Math.cos(65 * DEG_TO_RAD)).toFixed(2),
        y: +(3.5 * Math.sin(65 * DEG_TO_RAD)).toFixed(2),
      };

      this._dotTheta = 40;
      this._dotMagA = 3.8;
      this._dotB = { x: 4.0, y: 0.0 };

      this._torqueR = { x: 3.6, y: 0.0 };
      this._torqueAngle = 60;
      this._torqueMagF = 3.2;
      this._torquePreset = 'ccw';

      this._found = {};
    }
    this._drag = null;
    this._layout = null;
    this._hits = [];
  }

  isControlHidden(id) {
    const s = this.stage < 0 ? 0 : this.stage;
    if (id === 'sumView' || id === 'sumAngleB') return s !== 0;
    if (id === 'dotTheta') return s !== 1;
    if (id === 'torqueAngle' || id === 'torquePreset') return s !== 2;
    return true;
  }

  onControlChange(id, value) {
    if (id === 'sumView') {
      this._sumView = String(value);
    } else if (id === 'sumAngleB') {
      this._sumAngleB = Number(value);
      const rA = Math.atan2(this._vecA.y, this._vecA.x);
      const magB = Math.max(1.8, Math.hypot(this._vecB.x, this._vecB.y));
      const angB = rA + this._sumAngleB * DEG_TO_RAD;
      this._vecB = { x: +(magB * Math.cos(angB)).toFixed(2), y: +(magB * Math.sin(angB)).toFixed(2) };
    } else if (id === 'dotTheta') {
      this._dotTheta = Number(value);
    } else if (id === 'torqueAngle') {
      this._torqueAngle = Number(value);
      this._torquePreset = this._torqueAngle >= 0 ? 'ccw' : 'cw';
    } else if (id === 'torquePreset') {
      this._torquePreset = String(value);
      this._torqueAngle = this._torquePreset === 'ccw' ? 90 : -90;
    }
    this._checkFinds();
    this.requestUiUpdate?.();
  }

  getControlValue(id) {
    if (id === 'sumView') return this._sumView;
    if (id === 'sumAngleB') return Math.round(this._sumAngleB);
    if (id === 'dotTheta') return Math.round(this._dotTheta);
    if (id === 'torqueAngle') return Math.round(this._torqueAngle);
    if (id === 'torquePreset') return this._torquePreset;
    return undefined;
  }

  _spec() {
    const s = this.stage < 0 ? 0 : this.stage;
    if (s === 0) {
      return vectorSpec({
        mode: 'sum',
        a: this._vecA,
        b: this._vecB,
        showTriangle: this._sumView === 'triangle',
      });
    }
    if (s === 1) {
      const rad = this._dotTheta * DEG_TO_RAD;
      return vectorSpec({
        mode: 'dot',
        a: { x: this._dotMagA * Math.cos(rad), y: this._dotMagA * Math.sin(rad) },
        b: this._dotB,
      });
    }
    const radF = this._torqueAngle * DEG_TO_RAD;
    return vectorSpec({
      mode: 'cross',
      a: this._torqueR,
      b: { x: this._torqueMagF * Math.cos(radF), y: this._torqueMagF * Math.sin(radF) },
    });
  }

  _checkFinds() {
    const s = this.stage < 0 ? 0 : this.stage;
    const sp = this._spec();
    if (s === 0 && sp.sum.isOrthogonal && !this._found.orthoSum) {
      this._found.orthoSum = true;
      this.celebrate?.(W * 0.48, H * 0.45);
    } else if (s === 1 && sp.dot.isPerpendicular && !this._found.zeroDot) {
      this._found.zeroDot = true;
      this.celebrate?.(W * 0.44, H * 0.56);
    } else if (s === 2 && sp.cross.cz < -1.0 && !this._found.negTorque) {
      this._found.negTorque = true;
      this.celebrate?.(W * 0.25, H * 0.50);
    }
  }

  pointerDown(pt) {
    for (const h of this._hits) {
      if (Math.hypot(pt.x - h.x, pt.y - h.y) <= h.r + 8) {
        this._drag = h.kind;
        return true;
      }
    }
    return false;
  }

  pointerMove(pt) {
    if (!this._drag || !this._layout) return false;
    const s = this.stage < 0 ? 0 : this.stage;
    if (s === 0 && this._layout.origin) {
      const { x: ox, y: oy, scale } = this._layout.origin;
      const vx = Math.max(-2.5, Math.min(8.5, (pt.x - ox) / scale));
      const vy = Math.max(-1.6, Math.min(6.4, (oy - pt.y) / scale));
      if (Math.hypot(vx, vy) > 0.6) {
        if (this._drag === 'tipA') this._vecA = { x: +vx.toFixed(2), y: +vy.toFixed(2) };
        else if (this._drag === 'tipB') this._vecB = { x: +vx.toFixed(2), y: +vy.toFixed(2) };
        const sp = this._spec();
        this._sumAngleB = Math.max(15, Math.min(150, Math.round(sp.sum.thetaDeg)));
      }
    } else if (s === 1 && this._layout.origin) {
      const { x: ox, y: oy, scale } = this._layout.origin;
      const vx = (pt.x - ox) / scale;
      const vy = (oy - pt.y) / scale;
      const m = Math.hypot(vx, vy);
      if (m > 0.6) {
        this._dotMagA = Math.max(1.5, Math.min(4.6, +m.toFixed(2)));
        let deg = Math.atan2(vy, vx) * (180 / Math.PI);
        if (deg < 0) deg = Math.abs(deg);
        this._dotTheta = Math.max(0, Math.min(180, Math.round(deg)));
      }
    } else if (s === 2 && this._layout.rEnd) {
      const { rEnd, scale } = this._layout;
      const fx = (pt.x - rEnd.x) / scale;
      const fy = (rEnd.y - pt.y) / scale;
      const m = Math.hypot(fx, fy);
      if (m > 0.5) {
        this._torqueMagF = Math.max(1.5, Math.min(4.5, +m.toFixed(2)));
        const deg = Math.atan2(fy, fx) * (180 / Math.PI);
        this._torqueAngle = Math.max(-150, Math.min(150, Math.round(deg)));
        this._torquePreset = this._torqueAngle >= 0 ? 'ccw' : 'cw';
      }
    }
    this._checkFinds();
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
    // Clean flat maths graph paper (identical to linear-polynomials & quadrilaterals)
    drawBackdrop(ctx, c, 'grid', { paper: 'graph', profile: 'lite' });
    const s = this.stage < 0 ? 0 : this.stage;
    const sp = this._spec();

    // Full-stage hero canvas (no top title banner pill, no inner double-box!)
    const rect = { x: 8, y: 8, w: W - 16, h: H - 68 };
    const drawn = drawVectorStage(ctx, c, sp, rect, { t, dragId: this._drag });
    this._layout = drawn;
    this._hits = drawn.hits || [];

    // Single concise lesson-style status bar at the bottom (outlined/tinted, >= 16px, verdict icon)
    let chips;
    if (s === 0) {
      const ok = sp.sum.isOrthogonal;
      chips = [
        {
          text: ok ? '90\u00b0 Right Triangle (Pythagoras)' : 'Drag A or B to \u03b8 = 90\u00b0',
          variant: ok ? 'tint' : 'outline',
          tone: ok ? c.good : c.s1,
          icon: ok ? checkIcon(c.good) : null,
        },
      ];
    } else if (s === 1) {
      const ok = sp.dot.isPerpendicular;
      chips = [
        {
          text: ok ? 'Perpendicular (A \u00b7 B = 0)' : 'Drag A to 90\u00b0 for zero projection',
          variant: ok ? 'tint' : 'outline',
          tone: ok ? c.good : c.s8,
          icon: ok ? checkIcon(c.good) : null,
        },
      ];
    } else {
      const ok = !!this._found.negTorque;
      chips = [
        {
          text: ok ? 'Reversed to -z Into Page (CW)' : 'Drag F downward to flip torque to -z',
          variant: ok ? 'tint' : 'outline',
          tone: ok ? c.good : c.s6,
          icon: ok ? checkIcon(c.good) : null,
        },
      ];
    }
    chipRow(ctx, c, chips, W / 2, H - 30, { align: 'center', size: 16, display: true });
  }
}
export default VectorShowcaseScene;
