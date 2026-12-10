/**
 * StatsChartsShowcaseScene - reference for kit/SimChart.js + SimChartSpec.js
 * School statistics charts (SVG, DOM):
 *   Beat 0: Unequal-width density histogram + histogram mode diagonals + frequency polygon
 *   Beat 1: Dual less-than / more-than ogives + median drop-line & quartiles
 *   Beat 2: Box-and-whisker comparison across 3 sections (vertical / horizontal)
 *   Beat 3: Scatter cloud + OLS regression line + live r / R^2 + influential point slider
 * Portrait (390px): reading card moves beneath the chart cleanly.
 */
import { SvgScene, chip, cardHtml } from 'simulations/base/kit/SimSvg.js';
import {
  chartFrame, axesSvg, densityHistogramSpec, densityHistogramSvg,
  ogiveSpec, ogiveSvg, boxplotSpec, boxplotSvg,
  scatterStats, scatterCloudSvg, CHART_CSS,
} from 'simulations/base/kit/SimChart.js';
import { join } from 'simulations/base/kit/SimNumberLine.js';
import { fmtNum } from 'simulations/base/kit/SimText.js';

const MAP = [0, 1, 2, 3].map((i) => [{ idx: i, dwellMs: null }]);

// Textbook-style unequal class intervals (marks out of 100)
const UNEQUAL_CLASSES = [
  { lo: 0, hi: 20, freq: 8 },
  { lo: 20, hi: 30, freq: 10 },
  { lo: 30, hi: 40, freq: 15 },
  { lo: 40, hi: 50, freq: 22 },
  { lo: 50, hi: 70, freq: 24 },
  { lo: 70, hi: 100, freq: 15 },
];

// Grouped distribution for Ogives (N = 60 students)
const OGIVE_CLASSES = [
  { lo: 0, hi: 10, freq: 4 },
  { lo: 10, hi: 20, freq: 8 },
  { lo: 20, hi: 30, freq: 14 },
  { lo: 30, hi: 40, freq: 18 },
  { lo: 40, hi: 50, freq: 10 },
  { lo: 50, hi: 60, freq: 6 },
];

// Section scores for Boxplot comparison (Sec B has an outlier at 24)
const BOX_GROUPS = [
  { label: 'Sec A', tone: 1, values: [52, 58, 61, 64, 66, 68, 71, 74, 77, 81, 86] },
  { label: 'Sec B', tone: 3, values: [24, 56, 63, 68, 72, 75, 78, 80, 82, 85, 89] },
  { label: 'Sec C', tone: 2, values: [44, 49, 53, 55, 59, 62, 65, 70, 74, 79, 88] },
];

// Base scatter points: study hours vs quiz score (last point is interactive)
const BASE_SCATTER = [
  { x: 1.0, y: 36 }, { x: 1.8, y: 42 }, { x: 2.4, y: 49 }, { x: 3.1, y: 54 },
  { x: 3.8, y: 61 }, { x: 4.5, y: 66 }, { x: 5.2, y: 71 }, { x: 6.0, y: 78 },
  { x: 6.7, y: 82 }, { x: 7.4, y: 88 }, { x: 8.2, y: 92 },
];

export class StatsChartsShowcaseScene extends SvgScene {
  static SETTING = 'none';
  static PAPER = 'graph';
  static BEAT_STEP_MAP = MAP;
  static ARIA_LABEL = 'Statistics charts: unequal-width density histogram with mode diagonals and frequency polygon, dual less-than and more-than ogives with median drop, boxplot group comparison, and a scatter cloud with live correlation and regression.';
  static CONTROLS = [
    {
      type: 'select', id: 'histOverlay', label: 'Overlay:', value: 'both',
      options: [
        { value: 'none', label: 'Histogram only' },
        { value: 'mode', label: 'Mode diagonals' },
        { value: 'poly', label: 'Freq. polygon' },
        { value: 'both', label: 'Mode + Polygon' },
      ],
    },
    {
      type: 'select', id: 'ogiveKind', label: 'Curves:', value: 'both',
      options: [
        { value: 'both', label: 'Less + More' },
        { value: 'less', label: 'Less-than only' },
        { value: 'more', label: 'More-than only' },
      ],
    },
    { type: 'button', id: 'toggleOrient', label: 'Flip Horizontal / Vertical' },
    { type: 'slider', id: 'outlierY', label: 'High-hr score:', min: 30, max: 98, step: 2, value: 92 },
    {
      type: 'select', id: 'scatterOpt', label: 'Guides:', value: 'resid',
      options: [
        { value: 'line', label: 'Regression only' },
        { value: 'resid', label: 'Show residuals' },
        { value: 'quad', label: 'Mean quadrants' },
      ],
    },
  ];

  css() { return CHART_CSS; }

  enter() {
    this.histOverlay = this.histOverlay ?? 'both';
    this.ogiveKind = this.ogiveKind ?? 'both';
    this.boxOrient = this.boxOrient ?? 'vertical';
    this.outlierY = this.outlierY ?? 92;
    this.scatterOpt = this.scatterOpt ?? 'resid';
    this.fresh = true;
  }

  isControlHidden(id) {
    const s = this.stepIndex;
    if (id === 'histOverlay') return s !== 0;
    if (id === 'ogiveKind') return s !== 1;
    if (id === 'toggleOrient') return s !== 2;
    if (id === 'outlierY' || id === 'scatterOpt') return s !== 3;
    return true;
  }

  stageHeight(st) { return st.portrait ? [550, 550, 550, 560][this.stepIndex ?? 0] : 440; }

  getControlValue(id) {
    if (id === 'histOverlay') return this.histOverlay;
    if (id === 'ogiveKind') return this.ogiveKind;
    if (id === 'outlierY') return this.outlierY;
    if (id === 'scatterOpt') return this.scatterOpt;
    return undefined;
  }

  onControlChange(id, v) {
    if (this.isControlHidden(id)) return;
    if (id === 'histOverlay') this.histOverlay = String(v);
    if (id === 'ogiveKind') this.ogiveKind = String(v);
    if (id === 'toggleOrient') this.boxOrient = this.boxOrient === 'vertical' ? 'horizontal' : 'vertical';
    if (id === 'outlierY') this.outlierY = Number(v);
    if (id === 'scatterOpt') this.scatterOpt = String(v);
    this.fresh = false;
    this.repaint();
  }

  areas(st, cardW = 188) {
    return st.portrait
      ? { chart: { x: 0, y: 0, w: st.W, h: st.H - 178 }, card: { x: 0, y: st.H - 166, w: st.W } }
      : { chart: { x: 0, y: 0, w: st.W - cardW - 14, h: st.H }, card: { x: st.W - cardW, y: 8, w: cardW } };
  }

  paint(st) {
    const out = [this.densityHist, this.ogives, this.boxplots, this.scatter][this.stepIndex].call(this, st);
    this.fresh = false;
    return out;
  }

  densityHist(st) {
    const A = this.areas(st);
    const spec = densityHistogramSpec(UNEQUAL_CLASSES);
    const f = chartFrame({
      rect: A.chart,
      x: { min: 0, max: 100, ticks: [0, 20, 40, 60, 80, 100], label: 'Marks (unequal widths)' },
      y: { min: 0, max: 26, ticks: [0, 5, 10, 15, 20, 25], label: 'Adj. freq (per 10)' },
    });
    const showMode = this.histOverlay === 'mode' || this.histOverlay === 'both';
    const showPoly = this.histOverlay === 'poly' || this.histOverlay === 'both';
    const out = join(
      axesSvg(f),
      densityHistogramSvg(f, spec, { tone: 1, grow: this.fresh, showModeDiagonals: showMode, showPolygon: showPoly }),
    );
    const modal = spec.bins[spec.modalClassIndex];
    out.over += cardHtml(A.card.x, A.card.y, A.card.w, 'Density', [
      { label: 'Base width', value: `${spec.baseWidth} marks`, tone: 1 },
      { label: 'Modal class', value: `${modal.x0}\u2013${modal.x1}`, tone: 2 },
      { label: 'Peak height', value: fmtNum(modal.height, { dp: 1 }), tone: 2 },
      { label: 'Mode est.', value: fmtNum(spec.modeEstimate, { dp: 1 }), tone: 'accent' },
    ], { tone: 1 });
    return { ...out, head: chip('Unequal-width density histogram & mode', 0, 0, { tone: 'plain', size: 'big', static: true }) };
  }

  ogives(st) {
    const A = this.areas(st);
    const spec = ogiveSpec(OGIVE_CLASSES, { kind: this.ogiveKind });
    const f = chartFrame({
      rect: A.chart,
      x: { min: 0, max: 60, ticks: [0, 10, 20, 30, 40, 50, 60], label: 'Marks' },
      y: { min: 0, max: 65, ticks: [0, 15, 30, 45, 60], label: 'Cumulative freq.' },
    });
    const out = join(
      axesSvg(f),
      ogiveSvg(f, spec, { lessTone: 1, moreTone: 2, showMedian: true, showQuartiles: true, draw: this.fresh }),
    );
    out.over += cardHtml(A.card.x, A.card.y, A.card.w, 'Ogive (N=60)', [
      { label: 'Q1 (25%)', value: fmtNum(spec.q1.x, { dp: 1 }), tone: 5 },
      { label: 'Median', value: fmtNum(spec.median.x, { dp: 1 }), tone: 'accent' },
      { label: 'Q3 (75%)', value: fmtNum(spec.q3.x, { dp: 1 }), tone: 5 },
      { label: 'IQR', value: fmtNum(spec.q3.x - spec.q1.x, { dp: 1 }), tone: 3 },
    ], { tone: 2 });
    return { ...out, head: chip('Less-than & more-than ogives meet at the median', 0, 0, { tone: 'plain', size: 'big', static: true }) };
  }

  boxplots(st) {
    const A = this.areas(st);
    const specs = boxplotSpec(BOX_GROUPS);
    const horiz = this.boxOrient === 'horizontal';
    const f = horiz
      ? chartFrame({
        rect: A.chart,
        x: { min: 20, max: 100, ticks: [20, 40, 60, 80, 100], label: 'Score (%)' },
        y: { min: 0, max: specs.length, cats: specs.map((s) => s.label) },
      })
      : chartFrame({
        rect: A.chart,
        x: { cats: specs.map((s) => s.label), label: 'Class Section' },
        y: { min: 20, max: 100, ticks: [20, 40, 60, 80, 100], label: 'Score (%)' },
      });
    const out = join(axesSvg(f), boxplotSvg(f, specs, { orient: this.boxOrient, showOutliers: true }));
    out.over += cardHtml(A.card.x, A.card.y, A.card.w, 'Summary', [
      { label: 'Sec A med', value: `${fmtNum(specs[0].median, { dp: 1 })} (IQR ${fmtNum(specs[0].iqr)})`, tone: 1 },
      { label: 'Sec B med', value: `${fmtNum(specs[1].median, { dp: 1 })} (IQR ${fmtNum(specs[1].iqr)})`, tone: 3 },
      { label: 'Sec B outlier', value: specs[1].outliers.join(', ') || 'none', tone: 'bad' },
      { label: 'Sec C med', value: `${fmtNum(specs[2].median, { dp: 1 })} (IQR ${fmtNum(specs[2].iqr)})`, tone: 2 },
    ], { tone: 3 });
    return { ...out, head: chip('Box-and-whisker comparison across sections', 0, 0, { tone: 'plain', size: 'big', static: true }) };
  }

  scatter(st) {
    const A = this.areas(st);
    const pts = BASE_SCATTER.map((p, i) => (i === BASE_SCATTER.length - 1 ? { x: p.x, y: this.outlierY, tone: 6 } : { ...p, tone: 1 }));
    const stats = scatterStats(pts);
    const f = chartFrame({
      rect: A.chart,
      x: { min: 0, max: 9, ticks: [0, 2, 4, 6, 8], label: 'Study hours / week' },
      y: { min: 20, max: 105, ticks: [20, 40, 60, 80, 100], label: 'Quiz score' },
    });
    const out = join(
      axesSvg(f),
      scatterCloudSvg(f, pts, {
        stats,
        showLine: true,
        showResiduals: this.scatterOpt === 'resid',
        showQuadrants: this.scatterOpt === 'quad',
        hitIdPrefix: 'pt-',
        tone: 1,
        lineTone: 2,
      }),
    );
    const sign = stats.intercept >= 0 ? '+' : '\u2212';
    out.over += cardHtml(A.card.x, A.card.y, A.card.w, 'Regression', [
      { label: 'Pearson r', value: `${stats.r < 0 ? '\u2212' : ''}${Math.abs(stats.r).toFixed(2)}`, tone: stats.r > 0.8 ? 'good' : 'warning' },
      { label: 'R\u00b2', value: stats.r2.toFixed(2), tone: 2 },
      { label: 'Slope m', value: stats.slope.toFixed(2), tone: 1 },
      { label: 'Line', value: `${stats.slope.toFixed(1)}x ${sign} ${Math.abs(stats.intercept).toFixed(0)}`, tone: 2 },
    ], { tone: 2 });
    return { ...out, head: chip('Scatter cloud: drag slider to test an influential point', 0, 0, { tone: 'plain', size: 'big', static: true }) };
  }
}
