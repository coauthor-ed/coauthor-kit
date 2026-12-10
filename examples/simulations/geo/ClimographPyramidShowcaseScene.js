/**
 * ClimographPyramidShowcaseScene - reference for Geography & Demography charts
 * in kit/SimChart.js (SVG, DOM):
 *   Beat 0: Indian city climograph (dual-axis rainfall bars + temperature line)
 *   Beat 1: Age-sex population pyramid (India 1971 vs India 2021 vs Japan 2021)
 *   Beat 2: Demographic Transition Model (DTM) with natural-increase gap fill
 *   Beat 3: Exploded pie (% labels) paired with stacked / grouped sector bars
 * Portrait (390px): reading cards and side-by-side panels stack cleanly.
 */
import { SvgScene, chip, cardHtml } from 'simulations/base/kit/SimSvg.js';
import {
  chartFrame, axesSvg, barsSvg, pieSvg,
  climographSvg, pyramidBarsSvg, dtmSvg, CHART_CSS,
} from 'simulations/base/kit/SimChart.js';
import { join } from 'simulations/base/kit/SimNumberLine.js';
import { fmtNum } from 'simulations/base/kit/SimText.js';

const MAP = [0, 1, 2, 3].map((i) => [{ idx: i, dwellMs: null }]);

const CITIES = {
  mumbai: {
    name: 'Mumbai (Coastal SW Monsoon)',
    months: [
      { m: 'Jan', rainMm: 1, tempC: 24 }, { m: 'Feb', rainMm: 1, tempC: 25 }, { m: 'Mar', rainMm: 1, tempC: 27 },
      { m: 'Apr', rainMm: 2, tempC: 29 }, { m: 'May', rainMm: 18, tempC: 30 }, { m: 'Jun', rainMm: 523, tempC: 29 },
      { m: 'Jul', rainMm: 840, tempC: 27 }, { m: 'Aug', rainMm: 585, tempC: 27 }, { m: 'Sep', rainMm: 341, tempC: 27 },
      { m: 'Oct', rainMm: 89, tempC: 28 }, { m: 'Nov', rainMm: 10, tempC: 27 }, { m: 'Dec', rainMm: 2, tempC: 25 },
    ],
  },
  jaipur: {
    name: 'Jaipur (Semi-Arid)',
    months: [
      { m: 'Jan', rainMm: 7, tempC: 15 }, { m: 'Feb', rainMm: 11, tempC: 18 }, { m: 'Mar', rainMm: 6, tempC: 24 },
      { m: 'Apr', rainMm: 7, tempC: 30 }, { m: 'May', rainMm: 18, tempC: 34 }, { m: 'Jun', rainMm: 62, tempC: 33 },
      { m: 'Jul', rainMm: 215, tempC: 30 }, { m: 'Aug', rainMm: 205, tempC: 28 }, { m: 'Sep', rainMm: 76, tempC: 29 },
      { m: 'Oct', rainMm: 19, tempC: 26 }, { m: 'Nov', rainMm: 4, tempC: 21 }, { m: 'Dec', rainMm: 4, tempC: 16 },
    ],
  },
  chennai: {
    name: 'Chennai (Retreating NE Monsoon)',
    months: [
      { m: 'Jan', rainMm: 26, tempC: 25 }, { m: 'Feb', rainMm: 13, tempC: 26 }, { m: 'Mar', rainMm: 15, tempC: 28 },
      { m: 'Apr', rainMm: 18, tempC: 31 }, { m: 'May', rainMm: 45, tempC: 33 }, { m: 'Jun', rainMm: 56, tempC: 32 },
      { m: 'Jul', rainMm: 100, tempC: 31 }, { m: 'Aug', rainMm: 139, tempC: 30 }, { m: 'Sep', rainMm: 147, tempC: 30 },
      { m: 'Oct', rainMm: 278, tempC: 28 }, { m: 'Nov', rainMm: 377, tempC: 26 }, { m: 'Dec', rainMm: 158, tempC: 25 },
    ],
  },
  leh: {
    name: 'Leh (Cold Desert)',
    months: [
      { m: 'Jan', rainMm: 10, tempC: -8 }, { m: 'Feb', rainMm: 9, tempC: -5 }, { m: 'Mar', rainMm: 11, tempC: 1 },
      { m: 'Apr', rainMm: 6, tempC: 6 }, { m: 'May', rainMm: 7, tempC: 10 }, { m: 'Jun', rainMm: 5, tempC: 15 },
      { m: 'Jul', rainMm: 15, tempC: 18 }, { m: 'Aug', rainMm: 16, tempC: 17 }, { m: 'Sep', rainMm: 9, tempC: 13 },
      { m: 'Oct', rainMm: 4, tempC: 7 }, { m: 'Nov', rainMm: 3, tempC: 1 }, { m: 'Dec', rainMm: 6, tempC: -5 },
    ],
  },
};

const PYRAMIDS = {
  india2021: {
    title: 'India 2021 (Stabilising)',
    shape: 'Bell / Demographic dividend',
    cohorts: [
      { age: '0\u201314', left: 13.5, right: 12.3 },
      { age: '15\u201329', left: 14.1, right: 12.9 },
      { age: '30\u201344', left: 11.4, right: 10.9 },
      { age: '45\u201359', left: 7.9, right: 7.8 },
      { age: '60\u201374', left: 3.8, right: 3.9 },
      { age: '75+', left: 0.7, right: 0.8 },
    ],
  },
  india1971: {
    title: 'India 1971 (Expanding)',
    shape: 'Broad-base triangle',
    cohorts: [
      { age: '0\u201314', left: 21.6, right: 20.4 },
      { age: '15\u201329', left: 12.8, right: 12.2 },
      { age: '30\u201344', left: 9.0, right: 8.5 },
      { age: '45\u201359', left: 5.2, right: 4.7 },
      { age: '60\u201374', left: 2.4, right: 2.3 },
      { age: '75+', left: 0.5, right: 0.4 },
    ],
  },
  japan2021: {
    title: 'Japan 2021 (Constrictive)',
    shape: 'Narrow base, ageing top',
    cohorts: [
      { age: '0\u201314', left: 6.1, right: 5.8 },
      { age: '15\u201329', left: 7.4, right: 7.0 },
      { age: '30\u201344', left: 9.2, right: 8.9 },
      { age: '45\u201359', left: 10.7, right: 10.5 },
      { age: '60\u201374', left: 9.5, right: 10.2 },
      { age: '75+', left: 5.9, right: 8.8 },
    ],
  },
};

const DTM_STAGES = [
  { name: 'Stage 1', sub: 'High Stationary', br: 38, dr: 36, pop: 12, note: 'High BR & DR, slow growth' },
  { name: 'Stage 2', sub: 'Early Expanding', br: 37, dr: 18, pop: 32, note: 'DR falls fast, rapid boom' },
  { name: 'Stage 3', sub: 'Late Expanding', br: 21, dr: 9, pop: 68, note: 'BR falls, growth slows' },
  { name: 'Stage 4', sub: 'Low Stationary', br: 11, dr: 9, pop: 92, note: 'Low BR & DR, stable pop.' },
  { name: 'Stage 5', sub: 'Declining', br: 7, dr: 11, pop: 86, note: 'DR > BR, natural decline' },
];

const SECTORS = [
  { text: 'Primary', v: 18, tone: 3 },
  { text: 'Secondary', v: 28, tone: 2 },
  { text: 'Tertiary', v: 54, tone: 1 },
];

export class ClimographPyramidShowcaseScene extends SvgScene {
  static SETTING = 'none';
  static BEAT_STEP_MAP = MAP;
  static ARIA_LABEL = 'Geography and demography charts: Indian city dual-axis climographs, age-sex population pyramids, Demographic Transition Model with natural increase fill, and exploded sector pie with stacked or grouped bars.';
  static CONTROLS = [
    {
      type: 'select', id: 'city', label: 'City:', value: 'mumbai',
      options: [
        { value: 'mumbai', label: 'Mumbai (SW Monsoon)' },
        { value: 'jaipur', label: 'Jaipur (Semi-Arid)' },
        { value: 'chennai', label: 'Chennai (NE Monsoon)' },
        { value: 'leh', label: 'Leh (Cold Desert)' },
      ],
    },
    {
      type: 'select', id: 'pyrKey', label: 'Profile:', value: 'india2021',
      options: [
        { value: 'india2021', label: 'India 2021' },
        { value: 'india1971', label: 'India 1971' },
        { value: 'japan2021', label: 'Japan 2021' },
      ],
    },
    { type: 'slider', id: 'stage', label: 'Stage:', min: 1, max: 5, step: 1, value: 2 },
    { type: 'button', id: 'cycleExplode', label: 'Explode Next Sector' },
    {
      type: 'select', id: 'barMode', label: 'Bar mode:', value: 'stacked',
      options: [
        { value: 'stacked', label: 'Stacked' },
        { value: 'grouped', label: 'Grouped' },
      ],
    },
  ];

  css() { return CHART_CSS; }

  enter() {
    this.city = this.city ?? 'mumbai';
    this.pyrKey = this.pyrKey ?? 'india2021';
    this.stage = this.stage ?? 2;
    this.explodeIdx = this.explodeIdx ?? 2;
    this.barMode = this.barMode ?? 'stacked';
    this.fresh = true;
  }

  isControlHidden(id) {
    const s = this.stepIndex;
    if (id === 'city') return s !== 0;
    if (id === 'pyrKey') return s !== 1;
    if (id === 'stage') return s !== 2;
    if (id === 'cycleExplode' || id === 'barMode') return s !== 3;
    return true;
  }

  stageHeight(st) { return st.portrait ? [560, 560, 560, 620][this.stepIndex ?? 0] : 440; }

  getControlValue(id) {
    if (id === 'city') return this.city;
    if (id === 'pyrKey') return this.pyrKey;
    if (id === 'stage') return this.stage;
    if (id === 'barMode') return this.barMode;
    return undefined;
  }

  onControlChange(id, v) {
    if (this.isControlHidden(id)) return;
    if (id === 'city') this.city = String(v);
    if (id === 'pyrKey') this.pyrKey = String(v);
    if (id === 'stage') this.stage = Math.max(1, Math.min(5, Math.round(Number(v))));
    if (id === 'cycleExplode') this.explodeIdx = (this.explodeIdx + 1) % SECTORS.length;
    if (id === 'barMode') this.barMode = String(v);
    this.fresh = true;
    this.repaint();
  }

  areas(st, cardW = 186) {
    return st.portrait
      ? { chart: { x: 0, y: 0, w: st.W, h: st.H - 178 }, card: { x: 0, y: st.H - 166, w: st.W } }
      : { chart: { x: 0, y: 0, w: st.W - cardW - 14, h: st.H }, card: { x: st.W - cardW, y: 8, w: cardW } };
  }

  paint(st) {
    const out = [this.climograph, this.pyramid, this.dtm, this.sectors][this.stepIndex].call(this, st);
    this.fresh = false;
    return out;
  }

  climograph(st) {
    const A = this.areas(st);
    const city = CITIES[this.city] ?? CITIES.mumbai;
    const out = climographSvg(A.chart, city.months, { rainTone: 1, tempTone: 6, grow: this.fresh, draw: this.fresh });
    const annual = city.months.reduce((s, d) => s + d.rainMm, 0);
    const tMin = Math.min(...city.months.map((d) => d.tempC));
    const tMax = Math.max(...city.months.map((d) => d.tempC));
    const peakM = city.months.reduce((a, b) => (b.rainMm > a.rainMm ? b : a), city.months[0]);
    out.over += cardHtml(A.card.x, A.card.y, A.card.w, 'Climate', [
      { label: 'Annual rain', value: `${fmtNum(annual)} mm`, tone: 1 },
      { label: 'Wettest', value: `${peakM.m} (${peakM.rainMm})`, tone: 1 },
      { label: 'Temp range', value: `${tMin}\u00b0 to ${tMax}\u00b0C`, tone: 6 },
      { label: 'Spread', value: `${tMax - tMin}\u00b0C`, tone: 2 },
    ], { tone: 1 });
    return { ...out, head: chip(city.name, 0, 0, { tone: 'plain', size: 'big', static: true }) };
  }

  pyramid(st) {
    const A = this.areas(st);
    const p = PYRAMIDS[this.pyrKey] ?? PYRAMIDS.india2021;
    const out = pyramidBarsSvg(A.chart, p.cohorts, { leftLabel: 'Male', rightLabel: 'Female', leftTone: 1, rightTone: 4, max: 24 });
    const youth = p.cohorts[0].left + p.cohorts[0].right;
    const work = p.cohorts.slice(1, 4).reduce((s, c) => s + c.left + c.right, 0);
    const elder = p.cohorts.slice(4).reduce((s, c) => s + c.left + c.right, 0);
    out.over += cardHtml(A.card.x, A.card.y, A.card.w, 'Age Share', [
      { label: '0\u201314 yrs', value: `${youth.toFixed(1)}%`, tone: 2 },
      { label: '15\u201359 yrs', value: `${work.toFixed(1)}%`, tone: 1 },
      { label: '60+ yrs', value: `${elder.toFixed(1)}%`, tone: 4 },
      { label: 'Profile', value: p.shape, tone: 3 },
    ], { tone: 4 });
    return { ...out, head: chip(p.title, 0, 0, { tone: 'plain', size: 'big', static: true }) };
  }

  dtm(st) {
    const A = this.areas(st);
    const idx = this.stage - 1;
    const active = DTM_STAGES[idx];
    const out = dtmSvg(A.chart, DTM_STAGES, { brTone: 6, drTone: 1, popTone: 3, activeStage: idx });
    const ni = active.br - active.dr;
    out.over += cardHtml(A.card.x, A.card.y, A.card.w, `${active.name}`, [
      { label: 'Phase', value: active.sub, tone: 'accent' },
      { label: 'Birth rate', value: `${active.br} / 1k`, tone: 6 },
      { label: 'Death rate', value: `${active.dr} / 1k`, tone: 1 },
      { label: 'Nat. inc.', value: `${ni >= 0 ? '+' : '\u2212'}${Math.abs(ni)} / 1k`, tone: ni >= 0 ? 'good' : 'bad' },
    ], { tone: 6 });
    return { ...out, head: chip(`DTM ${active.name}: ${active.note}`, 0, 0, { tone: 'plain', size: 'big', static: true }) };
  }

  sectors(st) {
    const pieRect = st.portrait
      ? { x: 8, y: 0, w: st.W - 16, h: 270 }
      : { x: 0, y: 12, w: Math.round(st.W * 0.44), h: st.H - 24 };
    const barRect = st.portrait
      ? { x: 0, y: 282, w: st.W, h: st.H - 286 }
      : { x: Math.round(st.W * 0.46), y: 12, w: st.W - Math.round(st.W * 0.46), h: st.H - 24 };

    const pie = pieSvg(pieRect, SECTORS, {
      explode: [this.explodeIdx], showPct: true, startDeg: -90,
    });
    const isGrouped = this.barMode === 'grouped';
    const f = chartFrame({
      rect: barRect,
      x: { cats: ['1973\u201374', '2023\u201324'], label: 'India GVA Share (%)' },
      y: { min: 0, max: isGrouped ? 68 : 112, ticks: isGrouped ? [0, 20, 40, 60] : [0, 25, 50, 75, 100], label: 'Share (%)' },
    });
    const barData = [
      { x: 0, vs: [43, 22, 35], tones: [3, 2, 1], text: '100%' },
      { x: 1, vs: [18, 28, 54], tones: [3, 2, 1], text: '100%' },
    ];
    const bars = join(
      axesSvg(f),
      barsSvg(f, barData, {
        mode: this.barMode,
        grow: this.fresh,
        labels: !isGrouped,
        fmt: (v) => `${v}%`,
        legend: [
          { label: 'Prim.', tone: 3 },
          { label: 'Sec.', tone: 2 },
          { label: 'Tert.', tone: 1 },
        ],
      }),
    );
    const focus = SECTORS[this.explodeIdx];
    return {
      ...join(pie, bars),
      head: chip(`Exploded: ${focus.text} (${focus.v}%) | ${this.barMode} bars`, 0, 0, { tone: focus.tone, size: 'big', static: true }),
    };
  }
}
