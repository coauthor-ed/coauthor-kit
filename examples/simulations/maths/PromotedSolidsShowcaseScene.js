/**
 * PromotedSolidsShowcaseScene - showcases promoted kit/SimSolidsSvg.js (3D paper solids,
 * fixed-scale dimension exploration, smooth continuous unfolding nets, and vessel liquid fill).
 *
 * Beats:
 *   0: Cone (coneSvg with fixed world scale k so Radius r changes width only and Height h changes height only)
 *   1: Smooth Unfolding Nets (Cylinder via continuous rollSvg, Cuboid via continuous cuboidFoldSvg across 0..100%)
 *   2: Conical Cup & Sphere / Hemisphere (cupSvg, sphereSvg, hemisphereSvg, liquid level + capVolume/capDepth)
 *
 * Responsive at 390px portrait. Strictly ASCII-only, closed var(--sim-*) tokens, fully deterministic.
 */
import { SvgScene, chip, cardHtml } from 'simulations/base/kit/SimSvg.js';
import {
  SOLID_CAST_CSS, paper,
  coneFor, coneSvg, slantOf, thetaOf,
  rollFor, rollSvg,
  cuboidNetFor, cuboidFoldSvg,
  cupFor, cupSvg, sphereFor, sphereSvg, hemisphereSvg,
  capVolume, capDepth, numText, degText, PI_CH, THETA_CH,
} from 'simulations/base/kit/SimSolidsSvg.js';

const MAP = [0, 1, 2].map((i) => [{ idx: i, dwellMs: null }]);
const SQ = '\u00b2', CU = '\u00b3', TIMES = '\u00d7', DASH = '\u2014';

const CONE_MAX_R = 6;
const CONE_MAX_H = 8;

const fmt1 = (v) => numText(v);

export class PromotedSolidsShowcaseScene extends SvgScene {
  static SETTING = 'none';
  static PAPER = 'graph';
  static WIDTH = 680;
  static HEIGHT = 460;
  static PORTRAIT_WIDTH = 390;
  static PORTRAIT_HEIGHT = 600;
  static BEAT_STEP_MAP = MAP;
  static ARIA_LABEL = '3D paper solids showcase: fixed-scale right circular cone with independent radius and height sliders, smooth continuous unfolding cylinder and cuboid nets onto graph paper, and conical cup and hemisphere bowl liquid fill with spherical cap volume.';

  static CONTROLS = [
    { type: 'slider', id: 'coneR', label: 'Radius r:', min: 2, max: CONE_MAX_R, step: 0.5, value: 3 },
    { type: 'slider', id: 'coneH', label: 'Height h:', min: 2, max: CONE_MAX_H, step: 0.5, value: 5 },
    {
      type: 'select', id: 'netSolid', label: 'Solid:', value: 'cylinder',
      options: [
        { value: 'cylinder', label: 'Cylinder' },
        { value: 'cuboid', label: 'Cuboid' },
      ],
    },
    { type: 'slider', id: 'unfold', label: 'Unfold %:', min: 0, max: 100, step: 2, value: 50 },
    {
      type: 'select', id: 'vesselMode', label: 'Vessels:', value: 'cup-bowl',
      options: [
        { value: 'cup-bowl', label: 'Cup + Hemisphere' },
        { value: 'sphere', label: 'Sphere + Bowl' },
      ],
    },
    { type: 'slider', id: 'fillLevel', label: 'Fill %:', min: 0, max: 100, step: 5, value: 60 },
  ];

  css() { return SOLID_CAST_CSS; }

  stageHeight(st) { return st.portrait ? [530, 540, 540][this.stepIndex ?? 0] : 420; }

  enter() {
    this.coneR = this.coneR ?? 3;
    this.coneH = this.coneH ?? 5;
    this.netSolid = this.netSolid ?? 'cylinder';
    this.unfold = this.unfold ?? 50;
    this.vesselMode = this.vesselMode ?? 'cup-bowl';
    this.fillLevel = this.fillLevel ?? 60;
  }

  isControlHidden(id) {
    const s = this.stepIndex;
    if (id === 'coneR' || id === 'coneH') return s !== 0;
    if (id === 'netSolid' || id === 'unfold') return s !== 1;
    if (id === 'vesselMode' || id === 'fillLevel') return s !== 2;
    return true;
  }

  getControlValue(id) {
    if (id === 'coneR') return this.coneR;
    if (id === 'coneH') return this.coneH;
    if (id === 'netSolid') return this.netSolid;
    if (id === 'unfold') return this.unfold;
    if (id === 'vesselMode') return this.vesselMode;
    if (id === 'fillLevel') return this.fillLevel;
    return undefined;
  }

  onControlChange(id, v) {
    if (this.isControlHidden(id)) return;
    if (id === 'coneR') this.coneR = Number(v);
    if (id === 'coneH') this.coneH = Number(v);
    if (id === 'netSolid') this.netSolid = String(v);
    if (id === 'unfold') this.unfold = Number(v);
    if (id === 'vesselMode') this.vesselMode = String(v);
    if (id === 'fillLevel') this.fillLevel = Number(v);
    this.repaint();
  }

  areas(st, cardW = 216, cardH = 178) {
    return st.portrait
      ? { fig: { x: 8, y: 8, w: st.W - 16, h: st.H - cardH - 18 }, card: { x: 8, y: st.H - cardH - 4, w: st.W - 16 } }
      : { fig: { x: 8, y: 8, w: st.W - cardW - 24, h: st.H - 16 }, card: { x: st.W - cardW - 8, y: 16, w: cardW } };
  }

  paint(st) {
    return [this.paintCone, this.paintNets, this.paintVessels][this.stepIndex].call(this, st);
  }

  paintCone(st) {
    const r = this.coneR, h = this.coneH, l = slantOf(h, r);
    const csa = Math.PI * r * l;
    const tsa = Math.PI * r * (r + l);
    const vol = (Math.PI * r * r * h) / 3;
    const theta = thetaOf(r, l);
    const A = this.areas(st, 224, 186);

    // Fix pixel scale k and base centre O to max slider bounds so r only changes width and h only changes height
    const pad = st.portrait ? 34 : 40;
    const ref = coneFor(A.fig, { r: CONE_MAX_R, h: CONE_MAX_H, pad });
    const g = coneFor(A.fig, { r, h, k: ref.k, anchor: { world: [0, 0, 0], at: ref.O } });
    const svg = paper(st) + coneSvg(g);
    const over = cardHtml(A.card.x, A.card.y, A.card.w, 'Right Circular Cone', [
      { label: 'Slant l', value: `${fmt1(l)} cm`, tone: 4 },
      { label: `CSA (${PI_CH}rl)`, value: `${fmt1(csa)} cm${SQ}`, tone: 8 },
      { label: `TSA (${PI_CH}r(r+l))`, value: `${fmt1(tsa)} cm${SQ}`, tone: 5 },
      { label: `Volume (1/3 ${PI_CH}r${SQ}h)`, value: `${fmt1(vol)} cm${CU}`, tone: 1 },
      { label: `Net sector ${THETA_CH}`, value: degText(theta), tone: 6 },
    ], { tone: 8 });

    return {
      svg,
      over,
      head: chip(`Cone: r = ${fmt1(r)} cm, h = ${fmt1(h)} cm ${DASH} fixed scale (width = 2r, height = h)`, 0, 0, { tone: 'plain', static: true }),
    };
  }

  paintNets(st) {
    const f = Math.max(0, Math.min(1, this.unfold / 100));
    const A = this.areas(st, 224, 182);
    let svg = paper(st);
    let cardTitle, rows, headText;

    if (this.netSolid === 'cylinder') {
      const r = 2, h = 4;
      const circ = 2 * Math.PI * r;
      const csa = circ * h;
      const ends = 2 * Math.PI * r * r;
      const tsa = csa + ends;
      // One continuous coordinate frame from 0% (closed 3D) to 100% (settled flat rectangle on grid)
      const rg = rollFor(A.fig, { w: circ, h, pad: st.portrait ? 26 : 34, foot: 36 });
      svg += rollSvg(rg, 1 - f, { grid: true });
      const state = f <= 0.001 ? '3D Cylinder' : f >= 0.999 ? 'Flat 2D Sheet' : `Unrolling ${Math.round(f * 100)}%`;
      cardTitle = 'Cylinder Net';
      rows = [
        { label: 'State', value: state, tone: 8 },
        { label: 'r, h', value: `${r} cm, ${h} cm`, tone: 5 },
        { label: `Width (2${PI_CH}r)`, value: `${fmt1(circ)} cm`, tone: 7 },
        { label: 'Curved CSA', value: `${fmt1(csa)} cm${SQ}`, tone: 8 },
        { label: 'Total TSA', value: `${fmt1(tsa)} cm${SQ}`, tone: 1 },
      ];
      headText = `Cylinder (${state}): curved face unrolls smoothly to a 2${PI_CH}r ${TIMES} h rectangle`;
    } else {
      const l = 3, w = 2, h = 2;
      const tsa = 2 * (l * w + l * h + w * h);
      const lsa = 2 * h * (l + w);
      const vol = l * w * h;
      // One continuous rigid fold from 0% (closed 3D cuboid) to 100% (settled flat cross net on grid)
      const net = cuboidNetFor(A.fig, { l, w, h, pad: st.portrait ? 24 : 32 });
      svg += cuboidFoldSvg(net, 1 - f, { pairs: f >= 0.75 ? 'num' : false, grid: true });
      const state = f <= 0.001 ? '3D Cuboid' : f >= 0.999 ? 'Flat Cross Net' : `Unfolding ${Math.round(f * 100)}%`;
      cardTitle = 'Cuboid Net';
      rows = [
        { label: 'State', value: state, tone: 8 },
        { label: 'l x w x h', value: `${l} ${TIMES} ${w} ${TIMES} ${h} cm`, tone: 5 },
        { label: 'Lateral LSA', value: `${fmt1(lsa)} cm${SQ}`, tone: 3 },
        { label: 'Total TSA', value: `${fmt1(tsa)} cm${SQ}`, tone: 8 },
        { label: 'Volume', value: `${fmt1(vol)} cm${CU}`, tone: 1 },
      ];
      headText = `Cuboid (${state}): 6 faces fold smoothly from one rigid cross net`;
    }

    return {
      svg,
      over: cardHtml(A.card.x, A.card.y, A.card.w, cardTitle, rows, { tone: 8 }),
      head: chip(headText, 0, 0, { tone: 'plain', static: true }),
    };
  }

  paintVessels(st) {
    const level = Math.max(0, Math.min(1, this.fillLevel / 100));
    const A = this.areas(st, 224, 186);
    const gap = st.portrait ? 6 : 12;
    const halfW = (A.fig.w - gap) / 2;
    const leftBox = { x: A.fig.x, y: A.fig.y, w: halfW, h: A.fig.h };
    const rightBox = { x: A.fig.x + halfW + gap, y: A.fig.y, w: halfW, h: A.fig.h };
    const r = 3, h = 4;
    const pad = st.portrait ? 20 : 30;
    let svg = paper(st);

    const bowl = sphereFor(rightBox, { r, half: true, up: 'bowl', pad });
    const dCap = level * r;
    const vCap = capVolume(r, dCap);
    const dCheck = capDepth(r, vCap);
    const vHemi = (2 * Math.PI * r * r * r) / 3;

    let rows, cardTitle, headText;
    if (this.vesselMode === 'cup-bowl') {
      const cup = cupFor(leftBox, { r, h, d: level, pad });
      svg += cupSvg(cup, { depth: false, letters: !st.portrait })
        + hemisphereSvg(bowl, { level, letters: !st.portrait });
      const vCupTotal = (Math.PI * r * r * h) / 3;
      const vCupWater = vCupTotal * (level ** 3);
      const vFrustum = vCupTotal - vCupWater;
      cardTitle = 'Cup & Cap Fill';
      rows = [
        { label: 'Cup depth d', value: `${fmt1(level * h)} cm`, tone: 1 },
        { label: 'Cup liquid V', value: `${fmt1(vCupWater)} cm${CU}`, tone: 1 },
        { label: 'Upper frustum', value: `${fmt1(vFrustum)} cm${CU}`, tone: 8 },
        { label: 'Bowl cap V', value: `${fmt1(vCap)} cm${CU}`, tone: 5 },
        { label: 'capDepth(V)', value: `${fmt1(dCheck)} cm`, tone: 3 },
      ];
      headText = `Fill ${Math.round(level * 100)}%: conical cup water + spherical cap volume`;
    } else {
      const sph = sphereFor(leftBox, { r, pad });
      svg += sphereSvg(sph, { grid: 8, letters: !st.portrait })
        + hemisphereSvg(bowl, { level, letters: !st.portrait });
      const vSph = (4 * Math.PI * r * r * r) / 3;
      const saSph = 4 * Math.PI * r * r;
      cardTitle = 'Sphere & Bowl';
      rows = [
        { label: 'Radius r', value: `${r} cm`, tone: 5 },
        { label: `Sphere SA (4${PI_CH}r${SQ})`, value: `${fmt1(saSph)} cm${SQ}`, tone: 8 },
        { label: 'Sphere V', value: `${fmt1(vSph)} cm${CU}`, tone: 1 },
        { label: 'Bowl cap V', value: `${fmt1(vCap)} / ${fmt1(vHemi)}`, tone: 1 },
        { label: 'capDepth(V)', value: `${fmt1(dCheck)} cm`, tone: 3 },
      ];
      headText = `Sphere (r = ${r} cm) and hemisphere bowl filled to ${Math.round(level * 100)}% depth`;
    }

    return {
      svg,
      over: cardHtml(A.card.x, A.card.y, A.card.w, cardTitle, rows, { tone: 1 }),
      head: chip(headText, 0, 0, { tone: 'plain', static: true }),
    };
  }
}
