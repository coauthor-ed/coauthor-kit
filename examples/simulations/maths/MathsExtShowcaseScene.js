/**
 * MathsExtShowcaseScene - interactive showcase for Wave 4A E6 Maths extensions:
 *   Beat 0: Unit Circle (direct-drag point P on rim + synced sine/cosine wave + inverse-trig branch lock)
 *   Beat 1: LPP Quadrant I Feasible Region + iso-profit objective Z = 3x + 4y corner sweep
 *   Beat 2: Linear Inequalities open/closed interval rays + derivative wavy-curve sign bands
 *   Beat 3: Circle Theorems & Chord (direct-drag P, A, B, M via SimCircleSvg) / Draggable Tangents & Sector
 *           / Bayes Partition / 6x6 Two-Dice Outcome Grid & Spinner (reusing SimChance.js)
 *
 * Crisp flat maths graph paper; closed var(--sim-*) tokens; responsive 390px portrait; ASCII only.
 */
import { SvgScene, chip, cardHtml } from 'simulations/base/kit/SimSvg.js';
import {
  planeFrame, planeSvg, fmtCoord,
  feasibleRegionSpec, halfPlaneSvg, feasibleRegionSvg, objectiveSweepSvg,
} from 'simulations/base/kit/SimPlaneSvg.js';
import { unitCircleSpec, unitCircleSvg } from 'simulations/base/kit/SimUnitCircleSvg.js';
import {
  numberLine, numberLineSvg, NUMBER_LINE_CSS,
  intervalRaySpec, intervalRaySvg, signBandsSpec, signBandsSvg, dotStackSpec, dotStackSvg,
} from 'simulations/base/kit/SimNumberLine.js';
import {
  CIRCLE_CAST_CSS, TONE, paper, cmText, degText,
  circleFor, circleSvg, centreSvg, dot, letter, outSpot, segSvg,
  chordByAngles, chordAtDistance, chordSvg, perpSvg, radiiSvg,
  arcSvg, angleSvg, angleOf, castFigure, rimHandles, gripSvg,
  sectorSpec, sectorSvg, segmentSvg, tangentFromPoint, tangentFromPointSvg,
} from 'simulations/base/kit/SimCircleSvg.js';
import { sightRaySpec, sightRaySvg } from 'simulations/base/kit/SimGeom.js';
import { partitionSvg } from 'simulations/base/kit/SimVenn.js';
import { outcomeGrid, outcomeGridSvg, spinnerSvg, spinnerSector } from 'simulations/base/kit/SimChance.js';
import { withoutReplacementDraw } from 'simulations/base/kit/SimChanceTrials.js';

const MAP = [0, 1, 2, 3].map((idx) => [{ idx, dwellMs: null }]);
const MINUS = '\u2212';
const DEG = '\u00b0';
const THETA = '\u03b8';
const RAD = Math.PI / 180;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const norm360 = (d) => ((d % 360) + 360) % 360;

const fmt2 = (v) => {
  if (v == null || !Number.isFinite(v)) return 'undef';
  const s = Math.abs(v) < 1e-6 ? '0.00' : Math.abs(v).toFixed(2);
  return (v < -1e-6 ? MINUS : '') + s;
};

// Beat 1 LPP constraints: x + y <= 6, x + 2y <= 8, x >= 0, y >= 0 with Z = 3x + 4y
// Corners: (0,0)->0, (6,0)->18, (4,2)->20 (MAX!), (0,4)->16.
const LPP_CONSTRAINTS = [
  { a: 1, b: 1, c: 6, op: '<=', tone: 1, label: 'x + y \u2264 6' },
  { a: 1, b: 2, c: 8, op: '<=', tone: 5, label: 'x + 2y \u2264 8' },
  { a: 1, b: 0, c: 0, op: '>=', tone: 1 },
  { a: 0, b: 1, c: 0, op: '>=', tone: 1 },
];

const BAYES_EVENTS = [
  { id: 'E1', label: 'Bag 1', p: 0.5, pGiven: 0.6, tone: 1 },
  { id: 'E2', label: 'Bag 2', p: 0.3, pGiven: 0.3, tone: 4 },
  { id: 'E3', label: 'Bag 3', p: 0.2, pGiven: 0.8, tone: 3 },
];

const SPINNER_SECTORS = [
  { text: 'Red', w: 2, tone: 6 },
  { text: 'Blue', w: 3, tone: 1 },
  { text: 'Gold', w: 1, tone: 2 },
  { text: 'Green', w: 2, tone: 3 },
];

/** Check if angle `deg` lies strictly on the clockwise sweep from `start` to `end` (all 0..360). */
function cwSpan(start, end) {
  return norm360(end - start);
}

export class MathsExtShowcaseScene extends SvgScene {
  static SETTING = 'none';
  static PAPER = 'graph';
  static DRAGGABLE = true;
  static BEAT_STEP_MAP = MAP;
  static ARIA_LABEL = 'Maths extensions showcase: draggable unit circle with synced sine and cosine waves and inverse-trig branch locks, linear programming Quadrant I feasible region with objective sweep, linear inequality rays with derivative wavy-curve sign bands, and interactive draggable circle chords, inscribed angles, tangents, Bayes partition, and two-dice outcome grid.';
  static CSS = NUMBER_LINE_CSS + CIRCLE_CAST_CSS;
  css() { return NUMBER_LINE_CSS + CIRCLE_CAST_CSS; }

  static CONTROLS = [
    { type: 'slider', id: 'angleDeg', label: 'Angle \u03b8 (\u00b0):', min: -90, max: 360, step: 1, value: 45 },
    {
      type: 'select', id: 'branch', label: 'Branch:', value: 'free',
      options: [
        { value: 'free', label: 'Free (0..2\u03c0)' },
        { value: 'asin', label: 'sin\u207b\u00b9 [-\u03c0/2, \u03c0/2]' },
        { value: 'acos', label: 'cos\u207b\u00b9 [0, \u03c0]' },
        { value: 'atan', label: 'tan\u207b\u00b9 (-\u03c0/2, \u03c0/2)' },
      ],
    },
    { type: 'slider', id: 'zVal', label: 'Objective Z:', min: 4, max: 24, step: 1, value: 14 },
    { type: 'slider', id: 'boundA', label: 'Right root a:', min: 1, max: 4, step: 0.5, value: 2 },
    {
      type: 'select', id: 'ineqOpen', label: 'Endpoint:', value: 'open',
      options: [
        { value: 'open', label: 'Open (<)' },
        { value: 'closed', label: 'Closed (\u2264)' },
      ],
    },
    {
      type: 'select', id: 'beat3View', label: 'Diagram:', value: 'circle-drag',
      options: [
        { value: 'circle-drag', label: 'Circle & Chord (Drag Dots)' },
        { value: 'tangents', label: 'Tangents & Sector (Drag P)' },
        { value: 'bayes', label: 'Bayes Partition' },
        { value: 'grid', label: '6x6 Dice Grid + Spinner' },
      ],
    },
    { type: 'slider', id: 'diceSum', label: 'Target sum:', min: 2, max: 12, step: 1, value: 7 },
  ];

  enter() {
    this.angleDeg = this.angleDeg ?? 45;
    this.branch = this.branch ?? 'free';
    this.zVal = this.zVal ?? 14;
    this.boundA = this.boundA ?? 2;
    this.ineqOpen = this.ineqOpen ?? 'open';
    this.beat3View = this.beat3View ?? 'circle-drag';
    this.diceSum = this.diceSum ?? 7;
    this.hitOpt = false;
    // Beat 3 draggable circle-theorem state (SVG degrees: 0=E, 90=S, 180=W, 270=N)
    this.degA = this.degA ?? 142;
    this.degB = this.degB ?? 38;
    this.degP = this.degP ?? 252;
    // Beat 3 draggable external tangent point offset (in multiples of radius r)
    this.tanPx = this.tanPx ?? 2.15;
    this.tanPy = this.tanPy ?? 0.0;
    this._dragInfo = null;
  }

  isControlHidden(id) {
    const s = this.stepIndex;
    if (id === 'angleDeg' || id === 'branch') return s !== 0;
    if (id === 'zVal') return s !== 1;
    if (id === 'boundA' || id === 'ineqOpen') return s !== 2;
    if (id === 'beat3View') return s !== 3;
    if (id === 'diceSum') return s !== 3 || this.beat3View !== 'grid';
    return true;
  }

  stageHeight(st) { return st.portrait ? [540, 560, 520, 560][this.stepIndex ?? 0] : 440; }

  getControlValue(id) {
    if (id === 'angleDeg') return this.angleDeg;
    if (id === 'branch') return this.branch;
    if (id === 'zVal') return this.zVal;
    if (id === 'boundA') return this.boundA;
    if (id === 'ineqOpen') return this.ineqOpen;
    if (id === 'beat3View') return this.beat3View;
    if (id === 'diceSum') return this.diceSum;
    return undefined;
  }

  onControlChange(id, v) {
    if (this.isControlHidden(id)) return;
    if (id === 'angleDeg') this.angleDeg = Number(v);
    if (id === 'branch') this.branch = String(v);
    if (id === 'zVal') {
      this.zVal = Number(v);
      if (Math.abs(this.zVal - 20) < 0.1 && !this.hitOpt) {
        this.hitOpt = true;
        this.after(0.15, () => this.celebrate());
      }
    }
    if (id === 'boundA') this.boundA = Number(v);
    if (id === 'ineqOpen') this.ineqOpen = String(v);
    if (id === 'beat3View') this.beat3View = String(v);
    if (id === 'diceSum') this.diceSum = Math.round(Number(v));
    this.repaint();
    if (id === 'beat3View') this.requestUiUpdate?.();
  }

  // -- Direct SVG dot-dragging (Unit Circle point P, Circle chord/angle points P, A, B, M, and Tangent point P) --

  _updateUnitCircleAngle(p) {
    const c = this._ucCircle;
    if (!c) return false;
    const rawRad = Math.atan2(-(p.y - c.y), p.x - c.x);
    let deg = Math.round((rawRad * 180) / Math.PI);
    if (this.branch === 'asin') deg = clamp(deg, -90, 90);
    else if (this.branch === 'acos') deg = clamp(deg < 0 ? (Math.abs(deg) > 90 ? 180 : 0) : deg, 0, 180);
    else if (this.branch === 'atan') deg = clamp(deg, -88, 88);
    else deg = norm360(deg);
    if (deg === this.angleDeg) return false;
    this.angleDeg = deg;
    return true;
  }

  pointerDown(p) {
    // Beat 0: Unit Circle direct drag on dot P (or near rim)
    if (this.stepIndex === 0 && this._ucCircle && this._ucPoint) {
      const dP = Math.hypot(p.x - this._ucPoint.x, p.y - this._ucPoint.y);
      const dRim = Math.abs(Math.hypot(p.x - this._ucCircle.x, p.y - this._ucCircle.y) - this._ucCircle.r);
      if (dP <= 34 || dRim <= 22) {
        this._dragInfo = { kind: 'uc-P' };
        this._updateUnitCircleAngle(p);
        this.repaint();
        return true;
      }
      return false;
    }

    // Beat 3: Circle & Chord direct drag on P, A, B (rimHandles) or M (chord midpoint)
    if (this.stepIndex === 3 && this.beat3View === 'circle-drag' && this._circleDrag) {
      const { handles, chord } = this._circleDrag;
      const hitRim = handles.hit(p);
      if (hitRim) {
        this._dragInfo = { kind: 'circle-rim', id: hitRim };
        return true;
      }
      if (Math.hypot(p.x - chord.M.x, p.y - chord.M.y) <= 30) {
        this._dragInfo = { kind: 'circle-M' };
        return true;
      }
      return false;
    }

    // Beat 3: External Tangent point P direct drag
    if (this.stepIndex === 3 && this.beat3View === 'tangents' && this._tanGeom) {
      const { P } = this._tanGeom;
      if (Math.hypot(p.x - P.x, p.y - P.y) <= 34) {
        this._dragInfo = { kind: 'tan-P' };
        return true;
      }
      return false;
    }

    return false;
  }

  pointerMove(p) {
    const d = this._dragInfo;
    if (!d) return false;

    if (d.kind === 'uc-P') {
      return this._updateUnitCircleAngle(p);
    }

    if (d.kind === 'circle-rim' && this._circleDrag) {
      const { c, fig, handles } = this._circleDrag;
      handles.move(d.id, p);
      const pt = fig.pt(d.id);
      const deg = norm360((Math.atan2(pt.y - c.y, pt.x - c.x) * 180) / Math.PI);
      if (d.id === 'P') {
        // Keep P on the major arc between A and B (clockwise from A to B in SVG coords)
        const spanAB = cwSpan(this.degA, this.degB);
        const rel = cwSpan(this.degA, deg);
        if (rel >= 14 && rel <= spanAB - 14) {
          this.degP = deg;
          return true;
        }
        return false;
      }
      if (d.id === 'A') {
        // Keep A in lower-left/left arc cleanly separated from B and P
        const nextA = clamp(deg, 95, 175);
        if (Math.abs(nextA - this.degA) > 0.2) {
          this.degA = nextA;
          return true;
        }
        return false;
      }
      if (d.id === 'B') {
        const nextB = clamp(deg > 270 ? deg - 360 : deg, 5, 85);
        if (Math.abs(nextB - this.degB) > 0.2) {
          this.degB = nextB;
          return true;
        }
        return false;
      }
      return false;
    }

    if (d.kind === 'circle-M' && this._circleDrag) {
      const { c } = this._circleDrag;
      // Drag chord midpoint M vertically below O to change |OM| (and chord length |AB|)
      const dy = clamp(p.y - c.y, c.px(0.5), c.px(c.rCm - 0.55));
      const dCm = c.cm(dy);
      const nextCh = chordAtDistance(c, dCm, 90);
      if (!nextCh) return false;
      this.degA = Math.max(nextCh.aDeg, nextCh.bDeg);
      this.degB = Math.min(nextCh.aDeg, nextCh.bDeg);
      return true;
    }

    if (d.kind === 'tan-P' && this._tanGeom) {
      const { circ, plot } = this._tanGeom;
      const x = clamp(p.x, circ.x + circ.r * 1.25, plot.x + plot.w - 22);
      const y = clamp(p.y, plot.y + 24, plot.y + plot.h - 24);
      const nx = (x - circ.x) / circ.r;
      const ny = (y - circ.y) / circ.r;
      if (Math.hypot(nx, ny) < 1.25) return false;
      this.tanPx = nx;
      this.tanPy = ny;
      return true;
    }

    return false;
  }

  pointerUp() {
    const wasUc = this._dragInfo?.kind === 'uc-P';
    this._dragInfo = null;
    if (wasUc) this.requestUiUpdate?.();
  }

  areas(st, cardW = 192) {
    return st.portrait
      ? { plot: { x: 4, y: 4, w: st.W - 8, h: st.H - 180 }, card: { x: 4, y: st.H - 168, w: st.W - 8 } }
      : { plot: { x: 4, y: 4, w: st.W - cardW - 16, h: st.H - 8 }, card: { x: st.W - cardW - 4, y: 12, w: cardW } };
  }

  paint(st) {
    return [this.unitCircle, this.lpp, this.ineqSign, this.geomBayesGrid][this.stepIndex].call(this, st);
  }

  unitCircle(st) {
    const A = this.areas(st, 184);
    const br = this.branch === 'free' ? null : this.branch;
    const spec = unitCircleSpec(this.angleDeg * RAD, { branch: br });
    const res = unitCircleSvg(A.plot, spec, {
      showWave: !st.portrait, showCosWave: true, showTan: true, showAstc: true, drag: true,
    });
    this._ucCircle = { x: res.circle.cx, y: res.circle.cy, r: res.circle.r };
    this._ucPoint = res.point;
    const rows = [
      { label: `${THETA} (active)`, value: `${Math.round(spec.angleDeg)}${DEG}`, tone: 'accent' },
      { label: 'Quadrant', value: `${spec.quadrant} (${spec.astc})`, tone: 5 },
      { label: `sin ${THETA}`, value: fmt2(spec.sin), tone: 6 },
      { label: `cos ${THETA}`, value: fmt2(spec.cos), tone: 1 },
      { label: `tan ${THETA}`, value: fmt2(spec.tan), tone: 3 },
    ];
    if (spec.branchRange) rows.push({ label: 'Lock', value: spec.branchRange.label, tone: 'accent' });
    const over = res.over + cardHtml(A.card.x, A.card.y, A.card.w, 'Unit Circle', rows, { tone: 1 });
    return { svg: res.svg, over, head: chip('Drag point P on the unit circle (or use slider)', 0, 0, { tone: 1, size: 'big', static: true }) };
  }

  lpp(st) {
    const A = this.areas(st, 196);
    const f = planeFrame(A.plot, [-0.5, 8.5], [-0.5, 7], { size: st.portrait ? 15 : 16, unitRatio: 'fill' });
    const poly = feasibleRegionSpec(LPP_CONSTRAINTS, { x0: 0, x1: 8.5, y0: 0, y1: 7 });
    const cv = poly.cornerValues(3, 4);
    let svg = planeSvg(f, { arrows: 'positive' });
    svg += halfPlaneSvg(f, LPP_CONSTRAINTS[0], { shade: 'none', tone: 1, labelAt: 'start' });
    svg += halfPlaneSvg(f, LPP_CONSTRAINTS[1], { shade: 'none', tone: 5, labelAt: 'end' });
    svg += feasibleRegionSvg(f, poly, { tone: 3, opacity: 0.24, label: 'Feasible' });
    svg += objectiveSweepSvg(f, { c1: 3, c2: 4, z: this.zVal }, {
      poly, goal: 'max', tone: 2, alwaysShowOpt: true, label: `Z = ${this.zVal}`,
    });
    const atOpt = Math.abs(this.zVal - cv.max.z) < 0.1;
    const rows = [
      { label: 'Objective', value: 'Z = 3x + 4y', tone: 2 },
      { label: 'Current Z', value: String(this.zVal), tone: atOpt ? 'good' : 2 },
      { label: 'Corners', value: `${poly.vertices.length} (${poly.bounded ? 'bounded' : 'unbounded'})`, tone: 3 },
      { label: 'Max Corner', value: `(${fmtCoord(cv.max.x)}, ${fmtCoord(cv.max.y)})`, tone: 'good' },
      { label: 'Max Z', value: fmtCoord(cv.max.z), tone: 'good' },
    ];
    const over = cardHtml(A.card.x, A.card.y, A.card.w, 'LPP Sweep', rows, { tone: 3 });
    const headTxt = atOpt ? 'Optimal corner reached: Max Z = 20 at (4, 2)!' : 'Sweep Z = 3x + 4y to hit the optimal corner';
    return { svg, over, head: chip(headTxt, 0, 0, { tone: 'plain', size: 'big', static: true }) };
  }

  ineqSign(st) {
    const pad = 12, w = st.W - 2 * pad;
    const topH = Math.round(st.H * 0.44);
    const botY = topH + 14, botH = st.H - botY - 8;

    const nlTop = numberLine({ rect: { x: pad, y: 12, w, h: topH - 12 }, min: -4, max: 5, step: 1, at: 0.62 });
    const isOpen = this.ineqOpen === 'open';
    const ray = intervalRaySpec({ from: -2, to: this.boundA, openFrom: false, openTo: isOpen, tone: 1 });
    const baseTop = numberLineSvg(nlTop);
    const rayPart = intervalRaySvg(nlTop, ray, { lift: 22, text: `${ray.inequality}  |  ${ray.notation}` });

    const nlBot = numberLine({ rect: { x: pad, y: botY, w, h: botH }, min: -4, max: 5, step: 1, at: 0.7 });
    const bands = signBandsSpec([-1, this.boundA], ['+', '-', '+'], { label: "f'(x)" });
    const dots = dotStackSpec([-2, -1, -1, 0, 1, 1, 1, 2, 3]);
    const baseBot = numberLineSvg(nlBot);
    const bandPart = signBandsSvg(nlBot, bands, { lift: 56, amp: 20 });
    const dotPart = dotStackSvg(nlBot, dots, { tone: 5, r: 4.5, gap: 11, baseLift: 12 });

    const svg = baseTop.svg + rayPart.svg + baseBot.svg + bandPart.svg + dotPart.svg;
    const over = baseTop.over + rayPart.over + baseBot.over + bandPart.over;
    return {
      svg, over,
      head: chip('Linear inequality interval rays & wavy-curve sign bands', 0, 0, { tone: 'plain', size: 'big', static: true }),
    };
  }

  geomBayesGrid(st) {
    const A = this.areas(st, 192);

    if (this.beat3View === 'circle-drag') {
      const c = circleFor(st, { box: A.plot, rCm: 5, frac: 0.39, pad: st.portrait ? 34 : 40 });
      const fig = castFigure(c, { A: this.degA, B: this.degB, P: this.degP });
      const handles = rimHandles(fig, ['P', 'A', 'B'], { r: 34 });
      const ptA = fig.pt('A'), ptB = fig.pt('B'), ptP = fig.pt('P');
      const ch = chordByAngles(c, this.degB, this.degA);
      this._circleDrag = { c, fig, handles, chord: ch, P: ptP, A: ptA, B: ptB };

      const angO = angleOf(c, ptA, ptB);
      const angP = angleOf(ptP, ptA, ptB);
      const backing = `<rect x="${A.plot.x}" y="${A.plot.y}" width="${A.plot.w}" height="${A.plot.h}" rx="12" style="fill:var(--sim-bg-surface);stroke:var(--sim-stroke);stroke-width:1.8;stroke-opacity:0.45"/>`;
      let svg = paper(st) + backing;
      svg += circleSvg(c, { width: 3 });
      svg += arcSvg(c, this.degB, this.degA, { tone: TONE.arc, width: 7.5 });
      svg += radiiSvg(ch, { ticks: false });
      svg += segSvg(ptP, ptA, { tone: TONE.angle2, width: 3.2 }) + segSvg(ptP, ptB, { tone: TONE.angle2, width: 3.2 });
      svg += angleSvg(c, ptA, ptB, { radius: 26, tone: TONE.angle, size: 15, labelR: 46 });
      svg += angleSvg(ptP, ptA, ptB, { radius: 28, tone: TONE.angle2, size: 15, labelR: 48 });
      svg += chordSvg(ch, { names: ['B', 'A'], ticks: true, letterSize: 20 });
      svg += perpSvg(ch, { markSize: 13, letterSize: 18 });
      svg += centreSvg(c, { avoid: [[c, ptA], [c, ptB], [c, ch.M]] });
      // Breathing drag handles on P, A, B (rim) and M (chord midpoint)
      svg += gripSvg(ptP, { r: 17, tone: TONE.angle2 }) + dot(ptP, { r: 7.5, tone: TONE.angle2 })
        + letter(outSpot(c, ptP, { gap: 22 }), 'P', { size: 20, tone: `var(--sim-series-${TONE.angle2})` });
      svg += gripSvg(ptA, { r: 15, tone: TONE.chord }) + dot(ptA, { r: 6.5, tone: TONE.chord });
      svg += gripSvg(ptB, { r: 15, tone: TONE.chord }) + dot(ptB, { r: 6.5, tone: TONE.chord });
      svg += gripSvg(ch.M, { r: 14, tone: TONE.perp }) + dot(ch.M, { r: 6, tone: TONE.perp });

      const over = cardHtml(A.card.x, A.card.y, A.card.w, 'Circle & Chord', [
        { label: 'Radius r', value: cmText(c.rCm), tone: 5 },
        { label: 'Chord AB', value: cmText(ch.lenCm), tone: 1 },
        { label: 'Dist OM', value: cmText(ch.dCm), tone: 3 },
        { label: 'Central AOB', value: degText(angO), tone: 8 },
        { label: 'Inscribed APB', value: degText(angP), tone: 6 },
      ], { tone: 1 });
      return { svg, over, head: chip('Drag P along the arc, or drag A, B, M to move chord AB', 0, 0, { tone: 'plain', size: 'big', static: true }) };
    }

    if (this.beat3View === 'bayes') {
      const res = partitionSvg(A.plot, BAYES_EVENTS, { eventLabel: 'Red', eventTone: 'gold', focus: 0 });
      const rows = res.slices.map((s) => ({
        label: `P(${s.label}|Red)`,
        value: `${(s.posterior * 100).toFixed(1)}%`,
        tone: s.id === 'E1' ? 1 : s.id === 'E2' ? 4 : 3,
      }));
      rows.unshift({ label: 'P(Red)', value: `${(res.totalPA * 100).toFixed(1)}%`, tone: 'gold' });
      const over = res.over + cardHtml(A.card.x, A.card.y, A.card.w, 'Bayes Shares', rows, { tone: 'gold' });
      return { svg: res.svg, over, head: chip("Bayes' Theorem partitioned sample space", 0, 0, { tone: 'plain', size: 'big', static: true }) };
    }

    if (this.beat3View === 'grid') {
      const target = this.diceSum;
      const gridW = st.portrait ? A.plot.w : Math.round(A.plot.w * 0.64);
      const g = outcomeGrid({ x: A.plot.x + 6, y: A.plot.y + 8, w: gridW - 12, h: A.plot.h - 16 }, 6, 6);
      let hiCount = 0;
      const faces = ['1', '2', '3', '4', '5', '6'];
      const gridRes = outcomeGridSvg(g, {
        label: (i, j) => String(i + j + 2),
        tone: (i, j) => {
          if (i + j + 2 === target) { hiCount++; return 'good'; }
          return null;
        },
        heads: [faces, faces],
      });
      let svg = gridRes.svg, over = gridRes.over;
      if (!st.portrait) {
        const spX = A.plot.x + gridW + (A.plot.w - gridW) / 2;
        const spY = A.plot.y + A.plot.h / 2 - 6;
        const spR = Math.min((A.plot.w - gridW) * 0.42, A.plot.h * 0.34, 72);
        const angle = (target * 47) % 360;
        const spRes = spinnerSvg(spX, spY, spR, SPINNER_SECTORS, angle);
        const landed = SPINNER_SECTORS[spinnerSector(SPINNER_SECTORS, angle)];
        svg += spRes.svg;
        over += spRes.over + (landed ? chip(landed.text, spX, spY + spR + 24, { tone: landed.tone, size: 'sm' }) : '');
      }
      const draw = withoutReplacementDraw({ Red: 4, Blue: 3, Gold: 2 }, 3, target + 7);
      over += cardHtml(A.card.x, A.card.y, A.card.w, 'Sample Space', [
        { label: `Sum = ${target}`, value: `${hiCount} / 36`, tone: 'good' },
        { label: 'P(sum)', value: `${((hiCount / 36) * 100).toFixed(1)}%`, tone: 1 },
        { label: 'Urn draw(3)', value: draw.drawn.join(', '), tone: 2 },
      ], { tone: 1 });
      return { svg, over, head: chip('Two-dice 6x6 outcome grid, spinner & urn draw', 0, 0, { tone: 'plain', size: 'big', static: true }) };
    }

    // 'tangents': Draggable external point P with tangent PA = PB (90 deg marks) + Sector & Segment + Sight Ray
    const cx = A.plot.x + A.plot.w * 0.32, cy = A.plot.y + A.plot.h * 0.44;
    const r = Math.min(A.plot.w * 0.21, A.plot.h * 0.30, 72);
    const circ = { x: cx, y: cy, r };
    const P = { x: cx + r * this.tanPx, y: cy + r * this.tanPy };
    this._tanGeom = { circ, P, plot: A.plot };
    const tSpec = tangentFromPoint(circ, P);
    const sec = sectorSpec(circ, 130, 215);
    const sRes = sectorSvg(sec, { showCircle: false, tone: 3, arcLabel: 'arc', showAngle: false });
    const segRes = segmentSvg(sec, { showCircle: false, tone: 2, fillOpacity: 0.35 });
    const tanRes = tangentFromPointSvg(tSpec, { tone: 1, radiusTone: 5 });

    const sr = sightRaySpec({ eye: { x: A.plot.x + 26, y: A.plot.y + A.plot.h - 18 }, target: { x: A.plot.x + 124, y: A.plot.y + A.plot.h - 66 }, kind: 'elevation' });
    const srRes = sightRaySvg(sr, { angleLabel: `${Math.round(sr.angleDeg)}${DEG}` });

    const backing = `<rect x="${A.plot.x}" y="${A.plot.y}" width="${A.plot.w}" height="${A.plot.h}" rx="12" style="fill:var(--sim-bg-surface);stroke:var(--sim-stroke);stroke-width:1.8;stroke-opacity:0.45"/>`;
    const svg = paper(st) + backing + sRes.svg + segRes.svg + tanRes.svg + gripSvg(P, { r: 16, tone: 1 }) + dot(P, { r: 7, tone: 1 }) + srRes.svg;
    const over = sRes.over + segRes.over + tanRes.over + srRes.over + cardHtml(A.card.x, A.card.y, A.card.w, 'Circle Tangents', [
      { label: 'PA = PB', value: `${tSpec.tangentLength.toFixed(1)} px`, tone: 1 },
      { label: 'Angle OAP', value: `90${DEG}`, tone: 5 },
      { label: 'Sector', value: `${Math.round(sec.spanDeg)}${DEG}`, tone: 3 },
      { label: 'Arc len', value: `${sec.arcLength.toFixed(1)} px`, tone: 3 },
      { label: 'Elevation', value: `${Math.round(sr.angleDeg)}${DEG}`, tone: 2 },
    ], { tone: 1 });
    return { svg, over, head: chip('Drag external point P: PA = PB & Angle OAP = 90\u00b0', 0, 0, { tone: 'plain', size: 'big', static: true }) };
  }
}
