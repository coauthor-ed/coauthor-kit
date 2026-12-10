/**
 * PromotedBondingShowcaseScene - Wave 4A Reuse Track P2 SVG showcase for SimBondingSvg.js.
 *
 * Beats (2):
 *   0 Lewis Dot-and-Cross <-> Covalent Dash Morph: switch among H2O, CH4, O2, and N2 and
 *     scrub the Dots <-> Dash slider to smoothly morph shared electron pairs into single,
 *     double, or triple covalent dashes while gold lone pairs stay intact.
 *   1 Valence Shells, Empty Seats & Octet Exceptions: inspect Bohr valence rings with
 *     dashed empty seats (H + F), electron-deficient BF3 with gap-edge park (6 e-), and
 *     odd-electron nitric oxide NO with a pulsing unpaired radical dot (7 e-).
 *
 * ASCII only. Zero hardcoded hex/rgb colours; CSS --sim-* tokens + lookOf() only.
 */
import { SvgScene, chip } from 'simulations/base/kit/SimSvg.js';
import {
  ATOM_META, BOND_CSS, depthFieldSvg, atomDiscSvg, atomRingSvg,
  morphBondSvg, bondingPairSvg, lonePairSvg, unpairedDotSvg,
  emptySeatSvg, gapParkSvg, countBadgeSvg,
} from 'simulations/base/kit/SimBondingSvg.js';

const B_MORPH = 0, B_SHELLS = 1;
const SLIDER_IDS = new Set(['bondMorph']);
const clamp01 = (v) => (v <= 0 ? 0 : v >= 1 ? 1 : v);

const MOL_INFO = {
  H2O: { label: 'H2O (Bent, 2 single bonds + 2 lone pairs)', order: 1 },
  CH4: { label: 'CH4 (4 single bonds, 0 lone pairs)', order: 1 },
  O2:  { label: 'O2 (1 double bond + 4 lone pairs)', order: 2 },
  N2:  { label: 'N2 (1 triple bond + 2 lone pairs)', order: 3 },
};

export class PromotedBondingShowcaseScene extends SvgScene {
  static SETTING = 'none';
  static ARIA_LABEL =
    'Quill SVG chemical bonding showcase: smooth Lewis dot-and-cross to covalent dash morph ' +
    'for H2O, CH4, O2, and N2, plus Bohr valence shell rings with dashed empty seats, ' +
    'BF3 electron-deficient gap park, and NO unpaired radical dot.';
  static BEAT_STEP_MAP = [[{ idx: B_MORPH }], [{ idx: B_SHELLS }]];
  static CONTROLS = [
    // Beat 0: Lewis Dot-and-Cross <-> Dash Morph
    {
      type: 'segmented', id: 'molecule', label: 'Molecule:', value: 'H2O',
      options: [
        { value: 'H2O', label: 'H2O' },
        { value: 'CH4', label: 'CH4' },
        { value: 'O2',  label: 'O2' },
        { value: 'N2',  label: 'N2' },
      ],
    },
    { type: 'slider', id: 'bondMorph', label: 'Dots \u2194 Dash:', min: 0, max: 1, step: 0.05, value: 0 },
    { type: 'toggle', id: 'dotCross', label: 'Dot-and-Cross Marks', value: true },
    // Beat 1: Valence Shells & Octet Exceptions
    {
      type: 'segmented', id: 'shellCase', label: 'Model:', value: 'HF',
      options: [
        { value: 'HF',  label: 'H + F Shells' },
        { value: 'BF3', label: 'BF3 (6 e\u2212)' },
        { value: 'NO',  label: 'NO (7 e\u2212)' },
      ],
    },
  ];

  constructor(container, config) {
    super(container, config);
    this.molecule = 'H2O';
    this.bondMorph = 0;
    this.dotCross = true;
    this.shellCase = 'HF';
  }

  css() { return BOND_CSS; }

  stageHeight(st) { return st.portrait ? 440 : 390; }

  enter() {
    this.repaint();
  }

  isControlHidden(id) {
    const s = this.stepIndex ?? 0;
    if (id === 'molecule' || id === 'bondMorph' || id === 'dotCross') return s !== B_MORPH;
    if (id === 'shellCase') return s !== B_SHELLS;
    return false;
  }

  getControlValue(id) {
    if (id === 'molecule') return this.molecule;
    if (id === 'bondMorph') return Math.round(this.bondMorph * 100) / 100;
    if (id === 'dotCross') return this.dotCross;
    if (id === 'shellCase') return this.shellCase;
    return undefined;
  }

  onControlChange(id, v) {
    if (id === 'molecule') this.molecule = MOL_INFO[v] ? String(v) : 'H2O';
    else if (id === 'bondMorph') this.bondMorph = clamp01(Number(v));
    else if (id === 'dotCross') this.dotCross = !!v;
    else if (id === 'shellCase') this.shellCase = String(v);
    this.repaint();
    if (!SLIDER_IDS.has(id)) this.requestUiUpdate?.();
  }

  paint(st) {
    const W = st.W;
    const H = st.H;
    const s = this.stepIndex ?? 0;
    if (s === B_MORPH) return this._paintMorphBeat(W, H);
    return this._paintShellsBeat(W, H);
  }

  _paintMorphBeat(W, H) {
    const cx = W * 0.5;
    const cy = H * 0.52;
    const m = this.bondMorph;
    const cross = this.dotCross;
    const parts = [depthFieldSvg(W, H, { pad: 8 })];
    const modeTag = m < 0.15 ? 'Lewis Dots' : m > 0.85 ? 'Covalent Dash' : `Morph ${Math.round(m * 100)}%`;

    if (this.molecule === 'H2O') {
      const ox = cx;
      const oy = cy - 12;
      const h1 = { x: cx - 96, y: cy + 56 };
      const h2 = { x: cx + 96, y: cy + 56 };
      parts.push(morphBondSvg(ox, oy, h1.x, h1.y, m, { order: 1, cross }));
      parts.push(morphBondSvg(ox, oy, h2.x, h2.y, m, { order: 1, cross }));
      parts.push(lonePairSvg(ox, oy, -Math.PI * 0.72, 46));
      parts.push(lonePairSvg(ox, oy, -Math.PI * 0.28, 46));
      parts.push(atomDiscSvg(ox, oy, 'O', { r: 30 }));
      parts.push(atomDiscSvg(h1.x, h1.y, 'H', { r: 22 }));
      parts.push(atomDiscSvg(h2.x, h2.y, 'H', { r: 22 }));
      parts.push(countBadgeSvg(ox, oy - 74, '8', { prefix: 'O: ', status: 'ok' }));
      parts.push(countBadgeSvg(h1.x, h1.y + 48, '2', { prefix: 'H: ', status: 'ok', fontSize: 15 }));
      parts.push(countBadgeSvg(h2.x, h2.y + 48, '2', { prefix: 'H: ', status: 'ok', fontSize: 15 }));
    } else if (this.molecule === 'CH4') {
      const d = 104;
      const hs = [
        { x: cx, y: cy - d },
        { x: cx + d, y: cy },
        { x: cx, y: cy + d },
        { x: cx - d, y: cy },
      ];
      for (const h of hs) parts.push(morphBondSvg(cx, cy, h.x, h.y, m, { order: 1, cross }));
      parts.push(atomDiscSvg(cx, cy, 'C', { r: 30 }));
      for (const h of hs) parts.push(atomDiscSvg(h.x, h.y, 'H', { r: 21 }));
      parts.push(countBadgeSvg(cx + 150, cy - 72, '8', { prefix: 'C: ', status: 'ok' }));
      parts.push(countBadgeSvg(cx + 150, cy - 30, '2 each', { prefix: 'H: ', status: 'ok', fontSize: 15 }));
    } else if (this.molecule === 'O2') {
      const gap = 74;
      const o1 = { x: cx - gap, y: cy };
      const o2 = { x: cx + gap, y: cy };
      parts.push(morphBondSvg(o1.x, o1.y, o2.x, o2.y, m, { order: 2, cross }));
      parts.push(lonePairSvg(o1.x, o1.y, -Math.PI * 0.72, 46));
      parts.push(lonePairSvg(o1.x, o1.y, Math.PI * 0.72, 46));
      parts.push(lonePairSvg(o2.x, o2.y, -Math.PI * 0.28, 46));
      parts.push(lonePairSvg(o2.x, o2.y, Math.PI * 0.28, 46));
      parts.push(atomDiscSvg(o1.x, o1.y, 'O', { r: 30 }));
      parts.push(atomDiscSvg(o2.x, o2.y, 'O', { r: 30 }));
      parts.push(countBadgeSvg(o1.x, o1.y + 72, '8', { prefix: 'O: ', status: 'ok' }));
      parts.push(countBadgeSvg(o2.x, o2.y + 72, '8', { prefix: 'O: ', status: 'ok' }));
    } else {
      const gap = 76;
      const n1 = { x: cx - gap, y: cy };
      const n2 = { x: cx + gap, y: cy };
      parts.push(morphBondSvg(n1.x, n1.y, n2.x, n2.y, m, { order: 3, cross }));
      parts.push(lonePairSvg(n1.x, n1.y, 'left', 46));
      parts.push(lonePairSvg(n2.x, n2.y, 'right', 46));
      parts.push(atomDiscSvg(n1.x, n1.y, 'N', { r: 30 }));
      parts.push(atomDiscSvg(n2.x, n2.y, 'N', { r: 30 }));
      parts.push(countBadgeSvg(n1.x, n1.y + 70, '8', { prefix: 'N: ', status: 'ok' }));
      parts.push(countBadgeSvg(n2.x, n2.y + 70, '8', { prefix: 'N: ', status: 'ok' }));
    }

    const head = chip(MOL_INFO[this.molecule].label, 0, 0, { tone: 'accent', static: true })
      + chip(modeTag, 0, 0, { tone: m > 0.5 ? 7 : 2, static: true });
    return { svg: parts.join(''), over: '', head };
  }

  _paintShellsBeat(W, H) {
    const cx = W * 0.5;
    const cy = H * 0.52;
    const parts = [depthFieldSvg(W, H, { pad: 8 })];
    let head = '';

    if (this.shellCase === 'HF') {
      const hx = cx - Math.min(130, W * 0.24);
      const fx = cx + Math.min(120, W * 0.22);
      const hRing = atomRingSvg(hx, cy, 'H', {
        nucleusR: 22, shellGap: 32, emptySeats: 1, focusOuter: true, startAng: Math.PI,
      });
      const fRing = atomRingSvg(fx, cy, 'F', {
        nucleusR: 22, shellGap: 30, emptySeats: 1, focusOuter: true, startAng: Math.PI / 8,
      });
      parts.push(hRing.svg, fRing.svg);
      parts.push(countBadgeSvg(hx, cy + hRing.outerR + 30, `${ATOM_META.H.valence}/2`, { prefix: 'H: ', status: 'short', fontSize: 15 }));
      parts.push(countBadgeSvg(fx, cy + fRing.outerR + 30, `${ATOM_META.F.valence}/8`, { prefix: 'F: ', status: 'short', fontSize: 15 }));
      head = chip('Valence Rings & Dashed Empty Seats', 0, 0, { tone: 'accent', static: true })
        + chip('Each atom needs 1 e- to complete its shell', 0, 0, { tone: 'plain', static: true });
    } else if (this.shellCase === 'BF3') {
      const bx = cx;
      const by = cy + 12;
      const rad = 108;
      const angs = [Math.PI * 0.16, Math.PI * 0.84, Math.PI * 0.5];
      const fs = angs.map((a) => ({ x: bx + Math.cos(a) * rad, y: by + Math.sin(a) * rad, a }));
      for (const f of fs) parts.push(bondingPairSvg(bx, by, f.x, f.y, { order: 1, mode: 'dots' }));
      // Boron's 2 dashed empty seats at the top + F gap-edge park example
      parts.push(emptySeatSvg(bx, by - 46, { count: 2, spread: 18, ang: 0 }));
      parts.push(gapParkSvg({ x: fs[0].x - 24, y: fs[0].y - 38 }, { x: bx + 44, y: by - 46 }, { progress: 0.92, label: 'F stays at 8' }));
      for (const f of fs) {
        parts.push(lonePairSvg(f.x, f.y, f.a, 42));
        parts.push(lonePairSvg(f.x, f.y, f.a + Math.PI * 0.5, 42));
        parts.push(lonePairSvg(f.x, f.y, f.a - Math.PI * 0.5, 42));
      }
      parts.push(atomDiscSvg(bx, by, 'B', { r: 28, focus: true }));
      for (const f of fs) parts.push(atomDiscSvg(f.x, f.y, 'F', { r: 25 }));
      parts.push(countBadgeSvg(bx - 134, by - 78, '6', { prefix: 'B: ', status: 'short' }));
      parts.push(countBadgeSvg(bx + 150, by - 78, '8', { prefix: 'Each F: ', status: 'ok' }));
      head = chip('BF3: Incomplete Octet (6 e-)', 0, 0, { tone: 'warning', static: true })
        + chip('2 dashed empty seats remain on Boron', 0, 0, { tone: 'plain', static: true });
    } else {
      const gap = 76;
      const nx = cx - gap;
      const ox = cx + gap;
      parts.push(bondingPairSvg(nx, cy, ox, cy, { order: 2, mode: 'dots' }));
      parts.push(lonePairSvg(nx, cy, -Math.PI * 0.72, 46));
      parts.push(unpairedDotSvg(nx, cy, Math.PI * 0.72, 46, { pulse: true }));
      parts.push(lonePairSvg(ox, cy, -Math.PI * 0.28, 46));
      parts.push(lonePairSvg(ox, cy, Math.PI * 0.28, 46));
      parts.push(atomDiscSvg(nx, cy, 'N', { r: 30 }));
      parts.push(atomDiscSvg(ox, cy, 'O', { r: 30 }));
      parts.push(countBadgeSvg(nx, cy + 74, '7', { prefix: 'N: ', status: 'odd' }));
      parts.push(countBadgeSvg(ox, cy + 74, '8', { prefix: 'O: ', status: 'ok' }));
      head = chip('NO: Odd-Electron Molecule (11 valence e-)', 0, 0, { tone: 4, static: true })
        + chip('Pulsing unpaired dot on Nitrogen', 0, 0, { tone: 'plain', static: true });
    }

    return { svg: parts.join(''), over: '', head };
  }
}
