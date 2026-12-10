/**
 * FieldShowcaseScene - Full-stage RK4 Electric, Magnetic & Current-Wire Field Lab:
 * - Beat 1: Electric Dipole & Gauss's Law (drag charges or Gaussian surface -> Q_enc = 0!)
 * - Beat 2: Bar Magnet, Iron Filings & Plotting Compass (div B = 0 closed loops!)
 * - Beat 3: Current-Carrying Wire (Right-Hand Thumb Rule) & Amperian Loop
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { W, H, drawBackdrop, chipRow } from 'simulations/base/kit/SimLook.js';
import { fieldSpec } from 'simulations/base/kit/SimFieldSpec.js';
import { drawField } from 'simulations/base/kit/SimFieldCanvas.js';

export class FieldShowcaseScene extends SimScene {
  static VISUAL_PROFILE = 'rich';
  static SETTING = 'lab';
  static CONTINUOUS = true;
  static DRAGGABLE = true;
  static BEAT_STEP_MAP = [[{ idx: 0 }], [{ idx: 1 }], [{ idx: 2 }]];
  static ARIA_LABEL = 'Interactive 2D electric, magnetic, and current-wire vector fields with Gauss and Ampere closed surfaces and a plotting compass';

  static CONTROLS = [
    {
      id: 'dipoleMode', type: 'segmented', label: 'Charges:', value: 'dipole',
      options: [
        { value: 'dipole', label: 'Dipole (+q, -q)' },
        { value: 'like', label: 'Like (+q, +q)' },
      ],
    },
    { id: 'gaussR', type: 'slider', label: 'Gaussian Radius:', min: 55, max: 185, step: 10, value: 75 },
    {
      id: 'filings', type: 'segmented', label: 'Iron Filings:', value: 'on',
      options: [
        { value: 'off', label: 'Field Lines Only' },
        { value: 'on', label: 'Sprinkle Filings' },
      ],
    },
    {
      id: 'wireDir', type: 'segmented', label: 'Current I:', value: 'wire-out',
      options: [
        { value: 'wire-out', label: 'Out of Page (Dot)' },
        { value: 'wire-in', label: 'Into Page (Cross)' },
      ],
    },
    { id: 'wireCurr', type: 'slider', label: 'Current (A):', min: 1, max: 5, step: 1, value: 2 },
  ];

  enter() {
    if (!this._inited) {
      this._inited = true;
      this._dipoleMode = 'dipole';
      this._qPos = { x: 250, y: 248 };
      this._qNeg = { x: 430, y: 248 };
      this._probe = { x: 340, y: 148 };
      this._gauss = { kind: 'circle', x: 250, y: 248, r: 75 };
      this._filings = 'on';
      this._compass = { x: 340, y: 124 };
      this._wireDir = 'wire-out';
      this._wireCurr = 2;
      this._ampere = { kind: 'circle', x: 340, y: 252, r: 108 };
      this._found = {};
    }
    this._drag = null;
    this._hits = [];
  }

  isControlHidden(id) {
    const s = this.stage < 0 ? 0 : this.stage;
    if (id === 'dipoleMode' || id === 'gaussR') return s !== 0;
    if (id === 'filings') return s !== 1;
    if (id === 'wireDir' || id === 'wireCurr') return s !== 2;
    return true;
  }

  onControlChange(id, value) {
    if (id === 'dipoleMode') this._dipoleMode = String(value);
    else if (id === 'gaussR') {
      this._gauss.r = Number(value);
      if (this._gauss.r >= 160) this._gauss.x = (this._qPos.x + this._qNeg.x) * 0.5;
    } else if (id === 'filings') this._filings = String(value);
    else if (id === 'wireDir') {
      this._wireDir = String(value);
      if (!this._found.wireFlip) { this._found.wireFlip = true; this.celebrate?.(340, 252); }
    } else if (id === 'wireCurr') this._wireCurr = Number(value);
    this._checkFinds();
    this.requestUiUpdate?.();
  }

  getControlValue(id) {
    if (id === 'dipoleMode') return this._dipoleMode;
    if (id === 'gaussR') return this._gauss.r;
    if (id === 'filings') return this._filings;
    if (id === 'wireDir') return this._wireDir;
    if (id === 'wireCurr') return this._wireCurr;
    return undefined;
  }

  _spec() {
    const s = this.stage < 0 ? 0 : this.stage;
    const bounds = { x0: 10, y0: 10, x1: W - 10, y1: H - 60 };
    if (s === 0) {
      return fieldSpec({
        kind: 'electric',
        bounds,
        sources: [
          { id: 'q1', kind: 'charge', x: this._qPos.x, y: this._qPos.y, q: 1 },
          { id: 'q2', kind: 'charge', x: this._qNeg.x, y: this._qNeg.y, q: this._dipoleMode === 'dipole' ? -1 : 1 },
        ],
        closedSurface: this._gauss,
      });
    }
    if (s === 1) {
      return fieldSpec({
        kind: 'magnetic',
        bounds,
        sources: [{ id: 'mag', kind: 'bar-magnet', x: 340, y: 256, len: 148, thick: 44, angle: 0 }],
        showFilings: this._filings === 'on',
        compass: this._compass,
      });
    }
    return fieldSpec({
      kind: 'magnetic',
      bounds,
      sources: [{ id: 'w1', kind: this._wireDir === 'wire-out' ? 'wire-out' : 'wire-in', x: 340, y: 252, current: this._wireCurr }],
      closedSurface: this._ampere,
    });
  }

  _checkFinds() {
    const s = this.stage < 0 ? 0 : this.stage;
    const sp = this._spec();
    if (s === 0 && this._dipoleMode === 'dipole' && sp.surfaceAudit?.enclosedCount === 2 && Math.abs(sp.surfaceAudit.qEnc) < 0.01 && !this._found.gaussZero) {
      this._found.gaussZero = true;
      this.celebrate?.(this._gauss.x, this._gauss.y);
    }
  }

  pointerDown(pt) {
    const s = this.stage < 0 ? 0 : this.stage;
    const probe = this._hits.find((h) => h.kind === 'probe' && Math.hypot(pt.x - h.x, pt.y - h.y) <= h.r + 8);
    if (probe) { this._drag = 'probe'; return true; }
    const comp = this._hits.find((h) => h.kind === 'compass' && Math.hypot(pt.x - h.x, pt.y - h.y) <= h.r + 10);
    if (comp) { this._drag = 'compass'; return true; }
    const src = this._hits.find((h) => h.kind === 'source' && (h.id === 'q1' || h.id === 'q2') && Math.hypot(pt.x - h.x, pt.y - h.y) <= h.r);
    if (src) { this._drag = src.id; return true; }
    const surf = this._hits.find((h) => h.kind === 'surface' && Math.hypot(pt.x - h.x, pt.y - h.y) <= h.r + 14);
    if (surf) {
      this._drag = s === 0 ? 'gauss' : 'ampere';
      return true;
    }
    return false;
  }

  pointerMove(pt) {
    if (!this._drag) return false;
    const cx = Math.max(46, Math.min(634, pt.x));
    const cy = Math.max(40, Math.min(436, pt.y));
    if (this._drag === 'q1') this._qPos = { x: cx, y: cy };
    else if (this._drag === 'q2') this._qNeg = { x: cx, y: cy };
    else if (this._drag === 'probe') this._probe = { x: cx, y: cy };
    else if (this._drag === 'gauss') { this._gauss.x = cx; this._gauss.y = cy; }
    else if (this._drag === 'ampere') { this._ampere.x = cx; this._ampere.y = cy; }
    else if (this._drag === 'compass') {
      this._compass = { x: cx, y: cy };
      if (!this._found.compass && Math.abs(cx - 340) > 85) {
        this._found.compass = true;
        this.celebrate?.(cx, cy);
      }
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

    const drawn = drawField(ctx, c, sp, { x: 10, y: 10, w: W - 20, h: H - 70 }, { t, testProbe: s === 0 ? this._probe : null });
    this._hits = drawn.hits || [];

    let chips;
    if (s === 0) {
      const aud = sp.surfaceAudit;
      const zero = aud.enclosedCount === 2 && aud.qEnc === 0;
      chips = [
        { text: `Q_enc = ${aud.qEnc >= 0 ? '+' : ''}${aud.qEnc}q  \u00b7  \u03a6_E = ${aud.fluxUnit} q/\u03b5\u2080`, variant: zero ? 'tint' : 'outline', tone: zero ? c.good : c.warning },
        { text: zero ? 'Net Dipole Flux = 0!' : 'Enclose both +q & -q', variant: 'outline', tone: zero ? c.good : c.s1 },
      ];
    } else if (s === 1) {
      const deg = Math.round(((sp.compassAngle * 180) / Math.PI + 360) % 360);
      chips = [
        { text: 'N \u2192 S outside  \u00b7  S \u2192 N inside (div B = 0)', variant: 'outline', tone: c.warning },
        { text: `Compass: ${deg}\u00b0`, variant: this._found.compass ? 'tint' : 'outline', tone: this._found.compass ? c.good : c.s1 },
      ];
    } else {
      const aud = sp.surfaceAudit;
      chips = [
        { text: `${this._wireDir === 'wire-out' ? 'CCW B Loops' : 'CW B Loops'}  \u00b7  I_enc = ${aud.iEnc} A`, variant: 'outline', tone: c.s1 },
        { text: `\u222e B\u00b7dl = ${aud.circulationUnit} \u03bc\u2080`, variant: 'tint', tone: aud.iEnc !== 0 ? c.good : c.warning },
      ];
    }
    chipRow(ctx, c, chips, W / 2, H - 30, { align: 'center', size: 15, display: true, gap: 10 });
  }
}
export default FieldShowcaseScene;
