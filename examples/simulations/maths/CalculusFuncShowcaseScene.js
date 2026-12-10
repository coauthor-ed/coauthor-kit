/**
 * CalculusFuncShowcaseScene - reference for kit/SimFuncPlotSvg.js (calculus,
 * conics & ODEs on SimPlaneSvg crisp flat graph paper).
 * Beats:
 *   0: Piecewise limit, open/filled holes, vertical & horizontal asymptotes
 *   1: Secant-to-tangent live derivative explorer with h slider
 *   2: Signed Riemann sum & definite integral explorer with rule + n controls
 *   3: Conic sections (ellipse, hyperbola, parabola) & 1st-order ODE slope field
 * Portrait (390px): reading card stacks cleanly beneath the coordinate plane.
 */
import { SvgScene, chip, cardHtml } from 'simulations/base/kit/SimSvg.js';
import { planeFrame, planeSvg, fmtCoord } from 'simulations/base/kit/SimPlaneSvg.js';
import {
  funcCurveSvg, secantTangentSvg, areaUnderCurveSvg, conicSvg, slopeFieldSvg,
} from 'simulations/base/kit/SimFuncPlotSvg.js';

const MAP = [0, 1, 2, 3].map((i) => [{ idx: i, dwellMs: null }]);
const MINUS = '\u2212';
const fmt2 = (v) => {
  if (!Number.isFinite(v)) return 'undef';
  const s = Math.abs(v) < 1e-6 ? '0.00' : Math.abs(v).toFixed(2);
  return (v < -1e-6 ? MINUS : '') + s;
};

// Beat 1 function: f(x) = 0.25 x^2 + 0.5, f'(x) = 0.5 x
const FN1 = (x) => 0.25 * x * x + 0.5;
const DFN1 = (x) => 0.5 * x;

// Beat 2 function: f(x) = 0.3 x^2 - 1.5 on [-3, 3.5]
// Antiderivative F(x) = 0.1 x^3 - 1.5 x
const FN2 = (x) => 0.3 * x * x - 1.5;
const EXACT_AREA = (0.1 * (3.5 ** 3) - 1.5 * 3.5) - (0.1 * ((-3) ** 3) - 1.5 * (-3));

// Beat 3 ODE: dy/dx = 0.4 * (x - y)
const ODE_FN = (x, y) => 0.4 * (x - y);

export class CalculusFuncShowcaseScene extends SvgScene {
  static SETTING = 'none';
  static PAPER = 'graph';
  static BEAT_STEP_MAP = MAP;
  static ARIA_LABEL = 'Calculus and conics explorer: piecewise limits and asymptotes, secant to tangent derivative slider, signed Riemann sum and definite integral, and conic sections with an ODE slope field.';
  static CONTROLS = [
    {
      type: 'select', id: 'limitMode', label: 'Example:', value: 'piecewise',
      options: [
        { value: 'piecewise', label: 'Jump + Asymptote' },
        { value: 'rational', label: 'Removable Hole' },
      ],
    },
    { type: 'slider', id: 'x0', label: 'x\u2080:', min: -2, max: 2, step: 0.5, value: 1 },
    { type: 'slider', id: 'h', label: 'Step h:', min: -2.4, max: 2.4, step: 0.2, value: 1.8 },
    {
      type: 'select', id: 'rule', label: 'Method:', value: 'mid',
      options: [
        { value: 'left', label: 'Left Riemann' },
        { value: 'right', label: 'Right Riemann' },
        { value: 'mid', label: 'Midpoint' },
        { value: 'trap', label: 'Trapezoidal' },
        { value: 'exact', label: 'Exact Integral' },
      ],
    },
    { type: 'slider', id: 'n', label: 'Strips n:', min: 4, max: 28, step: 2, value: 8 },
    {
      type: 'select', id: 'conicKind', label: 'Plot:', value: 'ellipse',
      options: [
        { value: 'ellipse', label: 'Ellipse' },
        { value: 'hyperbola', label: 'Hyperbola' },
        { value: 'parabola', label: 'Parabola' },
        { value: 'ode', label: 'ODE Slope Field' },
      ],
    },
    { type: 'slider', id: 'y0', label: 'y(0):', min: -3, max: 3, step: 0.5, value: 1 },
  ];

  enter() {
    this.limitMode = this.limitMode ?? 'piecewise';
    this.x0 = this.x0 ?? 1;
    this.h = this.h ?? 1.8;
    this.rule = this.rule ?? 'mid';
    this.n = this.n ?? 8;
    this.conicKind = this.conicKind ?? 'ellipse';
    this.y0 = this.y0 ?? 1;
    this.hitTangent = false;
  }

  isControlHidden(id) {
    const s = this.stepIndex;
    if (id === 'limitMode') return s !== 0;
    if (id === 'x0' || id === 'h') return s !== 1;
    if (id === 'rule') return s !== 2;
    if (id === 'n') return s !== 2 || this.rule === 'exact';
    if (id === 'conicKind') return s !== 3;
    if (id === 'y0') return s !== 3 || this.conicKind !== 'ode';
    return true;
  }

  stageHeight(st) { return st.portrait ? [540, 560, 560, 560][this.stepIndex ?? 0] : 440; }

  getControlValue(id) {
    if (id === 'limitMode') return this.limitMode;
    if (id === 'x0') return this.x0;
    if (id === 'h') return this.h;
    if (id === 'rule') return this.rule;
    if (id === 'n') return this.n;
    if (id === 'conicKind') return this.conicKind;
    if (id === 'y0') return this.y0;
    return undefined;
  }

  onControlChange(id, v) {
    if (this.isControlHidden(id)) return;
    if (id === 'limitMode') this.limitMode = String(v);
    if (id === 'x0') this.x0 = Number(v);
    if (id === 'h') {
      this.h = Number(v);
      if (Math.abs(this.h) <= 0.21 && !this.hitTangent) {
        this.hitTangent = true;
        this.after(0.2, () => this.celebrate());
      }
    }
    if (id === 'rule') this.rule = String(v);
    if (id === 'n') this.n = Math.max(2, Math.round(Number(v)));
    if (id === 'conicKind') this.conicKind = String(v);
    if (id === 'y0') this.y0 = Number(v);
    this.repaint();
    if (id === 'rule' || id === 'conicKind') this.requestUiUpdate?.();
  }

  areas(st, cardW = 192) {
    return st.portrait
      ? { plot: { x: 4, y: 4, w: st.W - 8, h: st.H - 178 }, card: { x: 4, y: st.H - 166, w: st.W - 8 } }
      : { plot: { x: 4, y: 4, w: st.W - cardW - 18, h: st.H - 8 }, card: { x: st.W - cardW - 4, y: 12, w: cardW } };
  }

  paint(st) {
    return [this.limits, this.derivative, this.integral, this.conics][this.stepIndex].call(this, st);
  }

  limits(st) {
    const A = this.areas(st);
    const f = planeFrame(A.plot, [-5, 5], [-4, 5], { size: st.portrait ? 15 : 16, unitRatio: 'fill' });
    let svg = planeSvg(f), over = '';
    if (this.limitMode === 'rational') {
      const res = funcCurveSvg(f, [
        { fn: (x) => (x + 1) / (x - 2), domain: [-5, 5], tone: 1 },
      ], {
        asymptotes: [
          { x: 2, label: 'x = 2', tone: 6 },
          { y: 1, label: 'y = 1', tone: 5 },
        ],
        holes: [
          { x: -1, y: 0, filled: false, tone: 1, label: 'hole' },
          { x: -1, y: 2, filled: true, tone: 2, label: 'f(\u22121)' },
        ],
      });
      svg += res.svg; over += res.over;
      over += cardHtml(A.card.x, A.card.y, A.card.w, 'Limits', [
        { label: 'VA', value: 'x = 2', tone: 6 },
        { label: 'HA', value: 'y = 1', tone: 5 },
        { label: 'lim x\u2192\u22121', value: '0 (open)', tone: 1 },
        { label: 'f(\u22121)', value: '2 (filled)', tone: 2 },
      ], { tone: 1 });
    } else {
      const res = funcCurveSvg(f, [
        { fn: (x) => 1 / (x + 2) + 1, domain: [-5, 1], openEnd: true, tone: 1 },
        { fn: (x) => 0.45 * (x - 1) + 2.5, domain: [1, 5], openStart: false, tone: 3 },
      ], {
        asymptotes: [
          { x: -2, label: 'x = \u22122', tone: 6 },
          { y: 1, label: 'y = 1', tone: 5 },
        ],
        holes: [
          { x: 1, y: 4 / 3, filled: false, tone: 1 },
          { x: 1, y: 2.5, filled: true, tone: 3 },
        ],
      });
      svg += res.svg; over += res.over;
      over += cardHtml(A.card.x, A.card.y, A.card.w, 'Jump Limit', [
        { label: 'Asymptote', value: 'x = \u22122', tone: 6 },
        { label: 'LHL at 1', value: '1.33', tone: 1 },
        { label: 'RHL at 1', value: '2.50', tone: 3 },
        { label: 'Continuous?', value: 'No (jump)', tone: 'bad' },
      ], { tone: 1 });
    }
    return { svg, over, head: chip('Piecewise limits & asymptotes', 0, 0, { tone: 'plain', size: 'big', static: true }) };
  }

  derivative(st) {
    const A = this.areas(st);
    const f = planeFrame(A.plot, [-4, 5], [-1, 6], { size: st.portrait ? 15 : 16, unitRatio: 'fill' });
    const hVal = Math.abs(this.h) < 0.05 ? 0 : this.h;
    const res = secantTangentSvg(f, FN1, DFN1, {
      x0: this.x0, h: hVal, showTriangle: true, showTangent: true,
      secantTone: 2, tangentTone: 3, pointTone: 1,
    });
    const diff = Math.abs(res.mSec - res.mTan);
    const over = res.over + cardHtml(A.card.x, A.card.y, A.card.w, 'Slope', [
      { label: 'x\u2080', value: fmtCoord(this.x0), tone: 1 },
      { label: 'h', value: fmt2(hVal), tone: 2 },
      { label: 'm_sec', value: fmt2(res.mSec), tone: 2 },
      { label: "f'(x\u2080)", value: fmt2(res.mTan), tone: 3 },
      { label: '|diff|', value: fmt2(diff), tone: diff < 0.08 ? 'good' : 'warning' },
    ], { tone: 3 });
    const headline = Math.abs(hVal) <= 0.21
      ? 'h \u2192 0: secant meets tangent!'
      : 'Slide h toward 0 to match the tangent';
    return { svg: planeSvg(f) + res.svg, over, head: chip(headline, 0, 0, { tone: 'plain', size: 'big', static: true }) };
  }

  integral(st) {
    const A = this.areas(st);
    const f = planeFrame(A.plot, [-4, 4.5], [-2.5, 3.5], { size: st.portrait ? 15 : 16, unitRatio: 'fill' });
    const areaRes = areaUnderCurveSvg(f, {
      fn: FN2, from: -3, to: 3.5,
      rule: this.rule, n: this.rule === 'exact' ? 0 : this.n,
      signed: true, tone: 1, negTone: 6,
    });
    const curveRes = funcCurveSvg(f, [{ fn: FN2, domain: [-4, 4.5], tone: 1 }]);
    const err = Math.abs(areaRes.area - EXACT_AREA);
    const over = areaRes.over + cardHtml(A.card.x, A.card.y, A.card.w, 'Signed Area', [
      { label: 'Method', value: this.rule, tone: 1 },
      { label: 'Strips n', value: this.rule === 'exact' ? 'exact' : String(this.n), tone: 2 },
      { label: 'Approx', value: fmt2(areaRes.area), tone: 1 },
      { label: 'Exact', value: fmt2(EXACT_AREA), tone: 3 },
      { label: 'Error', value: fmt2(err), tone: err < 0.15 ? 'good' : 'warning' },
    ], { tone: 1 });
    return {
      svg: planeSvg(f) + areaRes.svg + curveRes.svg,
      over,
      head: chip('Riemann sum vs exact definite integral', 0, 0, { tone: 'plain', size: 'big', static: true }),
    };
  }

  conics(st) {
    const A = this.areas(st);
    const f = planeFrame(A.plot, [-6, 6], [-5, 5], { size: st.portrait ? 15 : 16 });
    let svg = planeSvg(f), over = '';
    if (this.conicKind === 'ode') {
      const res = slopeFieldSvg(f, ODE_FN, {
        nx: st.portrait ? 10 : 14, ny: 10,
        solutionFrom: [0, this.y0], tone: 5, solTone: 1,
      });
      svg += res.svg;
      over += cardHtml(A.card.x, A.card.y, A.card.w, 'ODE Field', [
        { label: 'Equation', value: 'y\' = 0.4(x\u2212y)', tone: 5 },
        { label: 'Initial', value: `(0, ${fmtCoord(this.y0)})`, tone: 1 },
        { label: 'Slope at 0', value: fmt2(ODE_FN(0, this.y0)), tone: 2 },
      ], { tone: 1 });
      return { svg, over, head: chip('1st-order ODE slope field + RK4 solution', 0, 0, { tone: 'plain', size: 'big', static: true }) };
    }
    const cfg = this.conicKind === 'ellipse'
      ? { kind: 'ellipse', center: [0, 0], a: 4.5, b: 2.8, orient: 'x', showFoci: true, showDirectrix: true, tone: 1, auxTone: 6 }
      : this.conicKind === 'hyperbola'
        ? { kind: 'hyperbola', center: [0, 0], a: 2.2, b: 1.8, orient: 'x', showFoci: true, showAsymptotes: true, showDirectrix: false, tone: 2, auxTone: 6 }
        : { kind: 'parabola', center: [-1, 0], a: 1.4, orient: 'x', showFoci: true, showDirectrix: true, tone: 3, auxTone: 6 };
    const res = conicSvg(f, cfg);
    svg += res.svg;
    const eqLabel = this.conicKind === 'ellipse'
      ? 'x\u00b2/a\u00b2 + y\u00b2/b\u00b2 = 1'
      : this.conicKind === 'hyperbola'
        ? 'x\u00b2/a\u00b2 \u2212 y\u00b2/b\u00b2 = 1'
        : 'y\u00b2 = 4a(x+1)';
    over += cardHtml(A.card.x, A.card.y, A.card.w, this.conicKind, [
      { label: 'Form', value: eqLabel, tone: cfg.tone },
      { label: 'Eccentricity e', value: res.eccentricity.toFixed(2), tone: 6 },
      { label: 'Foci count', value: String(res.foci.length), tone: 1 },
    ], { tone: cfg.tone });
    return { svg, over, head: chip(`Conic section: ${this.conicKind} (e = ${res.eccentricity.toFixed(2)})`, 0, 0, { tone: cfg.tone, size: 'big', static: true }) };
  }
}
