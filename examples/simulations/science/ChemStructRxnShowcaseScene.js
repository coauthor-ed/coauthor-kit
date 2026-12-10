/**
 * ChemStructRxnShowcaseScene - Wave 4B N2 flagship Chemistry & SMILES showcase
 * built natively on SimScene (680x520 Canvas2D) using SimAtom's unified tactile
 * Quill material (drawDepthField, drawBall, drawBond, drawFocus, atomTone) +
 * SimBalance (physical tilting pan balance) + SimLook (pill, leader, drawCard,
 * chipRow, outBack) + vendored smiles-drawer layout (chemLayoutSpec) + SimChemStruct.
 *
 *   Beat 0: Hero SMILES Structures & Interactive Mechanisms - Aspirin & Paracetamol
 *           with live Skeletal <-> Ball & Stick toggle + click-to-focus functional
 *           groups, Benzene Kekule I <-> Kekule II (curved pi arrows) == Hybrid,
 *           and interactive SN2 reaction-progress scrubber/playback showing
 *           concerted backside attack, [TS] and Walden umbrella inversion.
 *   Beat 1: Interactive 3D Stereochemistry - directly draggable Butane Newman
 *           wheel synced to its authentic butane torsional energy curve
 *           (0 / 3.8 / 16.0 / 19.0 kJ/mol, celebrates finding Anti 180 deg),
 *           plus D-Glucose Fischer <-> perspective Haworth alpha/beta anomers.
 *   Beat 2: Physical Pan-Balance Stoichiometry (SimBalance.js) - starts unbalanced
 *           (1 Fe2O3 + 1 CO -> 1 Fe + 1 CO2) with a visibly tilted brass balance;
 *           learners tap direct -/+ coefficient steppers on the species cards to
 *           add/remove molecules and watch the pan balance spring-tilt until all
 *           3 elements (Fe, O, C) level out at 1 : 3 : 2 : 3 with celebrate().
 *
 * Zero hardcoded hex/rgb; closed palette tokens only; ASCII only.
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import {
  W, H, outBack, clamp01, pill, leader, drawCard, chipRow,
  alpha, mix, darken, lighten, luma, contrast, inkOn, font, rr,
} from 'simulations/base/kit/SimLook.js';
import { reducedMotion } from 'simulations/base/kit/SimAnim.js';
import { drawDepthField, drawBall, drawBond, drawFocus } from 'simulations/base/kit/SimAtom.js';
import { drawBalance, balanceTilt } from 'simulations/base/kit/SimBalance.js';
import {
  loadSmilesDrawer, chemLayoutSpec, newmanSpec, fischerSpec, haworthSpec,
  balanceCheckSpec,
} from 'simulations/base/kit/SimChemStructSpec.js';
import {
  chemAtomTone, drawSmilesMolecule, drawCurvedArrow,
  drawNewman, drawNewmanEnergyCurve, drawFischer, drawHaworth,
} from 'simulations/base/kit/SimChemStruct.js';

const SLIDER_IDS = new Set(['dihedral', 'sn2Prog']);
const POP_S = 0.55;

const HERO_MOLS = {
  aspirin: {
    title: 'Aspirin  \u00b7  C\u2089H\u2088O\u2084',
    mw: '180.2 g/mol',
    smiles: 'CC(=O)Oc1ccccc1C(=O)O',
    groups: [
      { id: 'ester', text: 'ester  \u2212OCOCH\u2083', atom: 2, lx: 556, ly: 130, bonds: [[3, 1], [1, 2], [1, 0]], toneKey: 's2', cue: 'hydrolyses \u2192 salicylic acid', note: 'Ester linkage (\u2212OCOCH\u2083) acetylates COX enzymes' },
      { id: 'acid',  text: 'carboxylic acid  \u2212COOH', atom: 11, lx: 152, ly: 410, bonds: [[9, 10], [10, 11], [10, 12]], toneKey: 's6', cue: 'pKa \u2248 3.5  \u00b7  most acidic site', note: 'Carboxylic acid (\u2212COOH) gives pKa \u2248 3.5' },
    ],
    chips: (c) => [
      { text: 'Formula: C\u2089H\u2088O\u2084', variant: 'outline', tone: c.stroke },
      { text: '13 heavy atoms', variant: 'outline', tone: c.s3 },
      { text: 'Tap a group or its atoms', variant: 'outline', tone: c.accent },
    ],
  },
  paracetamol: {
    title: 'Paracetamol  \u00b7  C\u2088H\u2089NO\u2082',
    mw: '151.2 g/mol',
    smiles: 'CC(=O)Nc1ccc(O)cc1',
    groups: [
      { id: 'phenol', text: 'phenol  \u2212OH', atom: 8, lx: 118, ly: 392, bonds: [[7, 8]], toneKey: 's6', cue: 'pKa \u2248 9.5  \u00b7  weak acid', note: 'Phenolic \u2212OH is weakly acidic & antioxidant' },
      { id: 'amide',  text: 'amide  \u2212NHCOCH\u2083', atom: 2, lx: 534, ly: 404, bonds: [[3, 1], [1, 2], [1, 0]], toneKey: 's1', cue: 'H-bond donor + acceptor', note: 'Amide (\u2212NHCOCH\u2083) stabilises the ring' },
    ],
    chips: (c) => [
      { text: 'Formula: C\u2088H\u2089NO\u2082', variant: 'outline', tone: c.stroke },
      { text: '11 heavy atoms', variant: 'outline', tone: c.s3 },
      { text: 'Tap a group or its atoms', variant: 'outline', tone: c.accent },
    ],
  },
};

function labelInk(c, bg) {
  const light = luma(c.label) > luma(c.bgDeep) ? c.label : c.bgDeep;
  return contrast(bg, light) >= 2.6 ? light : inkOn(c, bg);
}

/** Tactile SimAtom miniature molecule emblem for stoichiometry cards. */
function drawStoichMini(ctx, c, kind, cx, cy) {
  const FE = chemAtomTone(c, 'Fe');
  const O  = chemAtomTone(c, 'O');
  const C  = chemAtomTone(c, 'C');
  if (kind === 'Fe2O3') {
    drawBond(ctx, c, cx - 10, cy - 6, cx - 5, cy + 2, { order: 1, w: 3.5 });
    drawBond(ctx, c, cx + 10, cy - 6, cx + 5, cy + 2, { order: 1, w: 3.5 });
    drawBall(ctx, c, cx - 10, cy - 7, 5.2, O, { profile: 'rich' });
    drawBall(ctx, c, cx + 10, cy - 7, 5.2, O, { profile: 'rich' });
    drawBall(ctx, c, cx, cy + 8, 5.2, O, { profile: 'rich' });
    drawBall(ctx, c, cx - 6, cy + 1, 6.4, FE, { profile: 'rich' });
    drawBall(ctx, c, cx + 6, cy + 1, 6.4, FE, { profile: 'rich' });
    return;
  }
  if (kind === 'CO') {
    drawBond(ctx, c, cx - 8, cy, cx + 8, cy, { order: 3, w: 3.8 });
    drawBall(ctx, c, cx - 8, cy, 6.2, C, { profile: 'rich' });
    drawBall(ctx, c, cx + 8, cy, 5.8, O, { profile: 'rich' });
    return;
  }
  if (kind === 'Fe') {
    drawBall(ctx, c, cx, cy, 7.6, FE, { profile: 'rich' });
    return;
  }
  drawBond(ctx, c, cx - 12, cy, cx, cy, { order: 2, w: 3.6 });
  drawBond(ctx, c, cx, cy, cx + 12, cy, { order: 2, w: 3.6 });
  drawBall(ctx, c, cx - 12, cy, 5.4, O, { profile: 'rich' });
  drawBall(ctx, c, cx + 12, cy, 5.4, O, { profile: 'rich' });
  drawBall(ctx, c, cx, cy, 6.0, C, { profile: 'rich' });
}

export class ChemStructRxnShowcaseScene extends SimScene {
  static BEAT_STEP_MAP = [[{ idx: 0 }], [{ idx: 1 }], [{ idx: 2 }]];
  static VISUAL_PROFILE = 'rich';
  static ARIA_LABEL = 'Quill chemical structure, stereochemistry and physical pan-balance stoichiometry showcase: SMILES-driven Aspirin and Paracetamol with Skeletal and Ball-and-Stick toggle and clickable functional groups, Benzene resonance with curved pi arrows, interactive SN2 backside-attack and Walden inversion playback, draggable Butane Newman projection synced to its authentic torsional potential curve, D-glucose Fischer to perspective Haworth anomers, and a tilting brass pan balance for Fe2O3 + CO -> Fe + CO2.';

  static CONTROLS = [
    {
      type: 'segmented', id: 'heroMol', label: 'View:', value: 'aspirin',
      options: [
        { value: 'aspirin', label: 'Aspirin' },
        { value: 'paracetamol', label: 'Paracetamol' },
        { value: 'benzene', label: 'Benzene' },
        { value: 'sn2', label: 'SN2' },
      ],
    },
    {
      type: 'segmented', id: 'molStyle', label: 'Style:', value: 'quill',
      options: [
        { value: 'quill', label: 'Skeletal' },
        { value: 'ballStick', label: 'Ball & Stick' },
      ],
    },
    { type: 'slider', id: 'sn2Prog', label: 'Reaction progress:', min: 0, max: 100, step: 2, value: 0 },
    { type: 'button', id: 'sn2Play', label: 'Play SN2' },
    {
      type: 'segmented', id: 'projView', label: 'Projection:', value: 'newman',
      options: [
        { value: 'newman', label: 'Newman + Energy' },
        { value: 'sugar', label: 'Fischer \u2194 Haworth' },
      ],
    },
    { type: 'slider', id: 'dihedral', label: 'Dihedral \u03c6 (\u00b0):', min: 0, max: 360, step: 15, value: 60 },
    {
      type: 'segmented', id: 'anomer', label: 'Anomer:', value: 'alpha',
      options: [
        { value: 'alpha', label: '\u03b1-D-Glucose (OH down)' },
        { value: 'beta', label: '\u03b2-D-Glucose (OH up)' },
      ],
    },
    // Beat 2 discrete coefficient controls (mirrors direct stage -/+ steppers for keyboard/a11y)
    { type: 'button', id: 'addCO', label: '+1 CO' },
    { type: 'button', id: 'addFe', label: '+1 Fe' },
    { type: 'button', id: 'addCO2', label: '+1 CO\u2082' },
    { type: 'button', id: 'resetBal', label: 'Reset 1:1:1:1' },
  ];

  constructor(container, config) {
    super(container, config);
    this.heroMol = 'aspirin';
    this.molStyle = 'quill';
    this.focusGroup = null;
    this.benzSel = null;
    this.sn2Prog = 0;
    this._sn2Playing = false;
    this.projView = 'newman';
    this.dihedral = 60;
    this._antiFound = false;
    this.anomer = 'alpha';
    this.coeffs = { cFe2O3: 1, cCO: 1, cFe: 1, cCO2: 1 };
    this._tilt = -0.18;
    this._balCelebrated = false;
    this._newmanCenter = null;
    this._dragNewman = false;
    this._hitBoxes = [];
    this._specCache = new Map();
    this._switchAt = 0;
  }

  async setup() {
    await loadSmilesDrawer();
    await super.setup();
  }

  enter() {
    this._dragNewman = false;
    this._sn2Playing = false;
    this._switchAt = this.clock;
    if (this.stage === 2) {
      this._tilt = this._targetTilt();
    }
  }

  _balanceCheck() {
    return balanceCheckSpec(
      ['Fe2O3', 'CO'], ['Fe', 'CO2'],
      [this.coeffs.cFe2O3, this.coeffs.cCO, this.coeffs.cFe, this.coeffs.cCO2],
    );
  }

  _targetTilt() {
    const chk = this._balanceCheck();
    let lhsTotal = 0, rhsTotal = 0;
    for (const ec of chk.elementCounts) { lhsTotal += ec.lhs; rhsTotal += ec.rhs; }
    if (chk.balanced) return 0;
    if (lhsTotal !== rhsTotal) return balanceTilt(lhsTotal, rhsTotal, { max: 0.25, scale: 6 });
    // Total atom count ties, yet an element is still mismatched -> slight telltale tilt
    const firstBad = chk.elementCounts.find((e) => !e.ok);
    return firstBad && firstBad.rhs > firstBad.lhs ? 0.08 : -0.08;
  }

  busy() {
    if (this._sn2Playing) return true;
    if (this.stage === 2 && Math.abs(this._tilt - this._targetTilt()) > 0.002) return true;
    if (reducedMotion()) return false;
    return this.age < POP_S + 0.1 || (this.clock - this._switchAt) < POP_S + 0.1;
  }

  update(d) {
    if (this._sn2Playing) {
      this.sn2Prog = Math.min(100, this.sn2Prog + d * 42);
      if (this.sn2Prog >= 100) {
        this._sn2Playing = false;
        this.requestUiUpdate?.();
      }
    }
    if (this.stage === 2) {
      const target = this._targetTilt();
      this._tilt += (target - this._tilt) * Math.min(1, d * 7);
    }
  }

  _pop(delay = 0) {
    if (reducedMotion()) return 1;
    const elapsed = Math.min(this.age, Math.max(0, this.clock - this._switchAt));
    return outBack((elapsed - delay) / 0.45);
  }

  _at(ctx, x, y, s, fn) {
    if (s <= 0.01) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    fn();
    ctx.restore();
  }

  _getSpec(key, smiles, opts = {}) {
    const k = `${key}|${smiles}|${opts.rotateDeg || 0}`;
    let s = this._specCache.get(k);
    if (!s) {
      s = chemLayoutSpec(smiles, { id: key, bondLength: 44, padding: 20, showCarbons: 'terminal', compactDrawing: false, ...opts });
      this._specCache.set(k, s);
    }
    return s;
  }

  isControlHidden(id) {
    const s = this.stage ?? 0;
    if (id === 'heroMol') return s !== 0;
    if (id === 'molStyle') return s !== 0 || this.heroMol === 'sn2';
    if (id === 'sn2Prog' || id === 'sn2Play') return s !== 0 || this.heroMol !== 'sn2';
    if (id === 'projView') return s !== 1;
    if (id === 'dihedral') return s !== 1 || this.projView !== 'newman';
    if (id === 'anomer') return s !== 1 || this.projView !== 'sugar';
    if (id === 'addCO' || id === 'addFe' || id === 'addCO2' || id === 'resetBal') return s !== 2;
    return true;
  }

  getControlValue(id) {
    if (id === 'sn2Prog') return Math.round(this.sn2Prog);
    return this[id];
  }

  _bumpCoeff(key, delta) {
    const maxV = key === 'cFe2O3' ? 4 : 6;
    const next = Math.max(1, Math.min(maxV, (this.coeffs[key] || 1) + delta));
    if (next === this.coeffs[key]) return;
    this.coeffs[key] = next;
    const chk = this._balanceCheck();
    if (chk.balanced && !this._balCelebrated) {
      this._balCelebrated = true;
      this.after(0.35, () => this.celebrate(340, 210, 18));
    } else if (!chk.balanced) {
      this._balCelebrated = false;
    }
    this.animateFor?.();
    this.requestUiUpdate?.();
  }

  onControlChange(id, v) {
    if (id === 'sn2Play') {
      if (this.sn2Prog >= 98) this.sn2Prog = 0;
      this._sn2Playing = true;
      this.animateFor?.();
      return;
    }
    if (id === 'addCO') { this._bumpCoeff('cCO', 1); return; }
    if (id === 'addFe') { this._bumpCoeff('cFe', 1); return; }
    if (id === 'addCO2') { this._bumpCoeff('cCO2', 1); return; }
    if (id === 'resetBal') {
      this.coeffs = { cFe2O3: 1, cCO: 1, cFe: 1, cCO2: 1 };
      this._balCelebrated = false;
      this.animateFor?.();
      this.requestUiUpdate?.();
      return;
    }
    if (SLIDER_IDS.has(id)) {
      this[id] = Number(v);
      if (id === 'sn2Prog') this._sn2Playing = false;
      if (id === 'dihedral' && Math.abs(this.dihedral - 180) <= 5 && !this._antiFound) {
        this._antiFound = true;
        this.celebrate(176, 268, 12);
      }
    } else {
      this[id] = String(v);
      if (id === 'heroMol') {
        this.focusGroup = null;
        this.benzSel = null;
        this._sn2Playing = false;
      }
      this._switchAt = this.clock;
    }
    this.animateFor?.();
    if (!SLIDER_IDS.has(id)) this.requestUiUpdate?.();
  }

  pointerDown(p) {
    // Direct stage hit boxes (functional-group inspect pills on Beat 0, -/+ steppers on Beat 2)
    for (const hb of this._hitBoxes) {
      if (p.x >= hb.x && p.x <= hb.x + hb.w && p.y >= hb.y && p.y <= hb.y + hb.h) {
        hb.onClick();
        return true;
      }
    }
    if (this.stage === 1 && this.projView === 'newman' && this._newmanCenter) {
      const d = Math.hypot(p.x - this._newmanCenter.x, p.y - this._newmanCenter.y);
      if (d <= this._newmanCenter.hitR) {
        this._dragNewman = true;
        this._setAngleFromPointer(p);
        return true;
      }
    }
    return false;
  }

  pointerMove(p) {
    if (!this._dragNewman) return false;
    this._setAngleFromPointer(p);
    return true;
  }

  pointerUp() {
    if (this._dragNewman) {
      this._dragNewman = false;
      if (Math.abs(this.dihedral - 180) <= 8 && !this._antiFound) {
        this._antiFound = true;
        this.celebrate(176, 268, 12);
      }
      this.requestUiUpdate?.();
    }
  }

  _setAngleFromPointer(p) {
    const ctr = this._newmanCenter;
    if (!ctr) return;
    const rawDeg = (Math.atan2(p.y - ctr.y, p.x - ctr.x) * 180) / Math.PI + 90;
    this.dihedral = ((Math.round(rawDeg / 5) * 5) % 360 + 360) % 360;
  }

  draw(ctx, c, t) {
    this._hitBoxes = [];
    if (this.stage === 0) this._drawHeroMol(ctx, c, t);
    else if (this.stage === 1) this._drawProjections(ctx, c, t);
    else this._drawBalancer(ctx, c, t);
  }

  // ---------------------------------------------------------------- Beat 0: Hero SMILES & Mechanisms

  _drawHeroMol(ctx, c, t) {
    if (this.heroMol === 'benzene') return this._drawBenzene(ctx, c, t);
    if (this.heroMol === 'sn2') return this._drawSn2(ctx, c, t);

    drawDepthField(ctx, c, { x: 340, y: 262, t });
    const info = HERO_MOLS[this.heroMol] || HERO_MOLS.aspirin;
    const spec = this._getSpec(`hero_${this.heroMol}`, info.smiles);

    pill(ctx, c, info.title, 24, 38, { align: 'left', variant: 'outline', tone: c.stroke, size: 17, display: true });
    pill(ctx, c, info.mw, W - 24, 38, { align: 'right', variant: 'tint', tone: c.s1, size: 15, display: true });

    const activeGroups = this.focusGroup
      ? info.groups.filter((g) => g.id === this.focusGroup)
      : info.groups;
    const highlights = activeGroups.map((g) => ({
      bonds: g.bonds,
      atoms: this.focusGroup === g.id ? [g.atom] : [],
      color: c[g.toneKey],
    }));

    let layout = null;
    const molRect = { x: 82, y: 84, w: 516, h: 326 };
    this._at(ctx, 340, 248, this._pop(), () => {
      ctx.save();
      ctx.translate(-340, -248);
      layout = drawSmilesMolecule(ctx, c, spec, molRect, {
        style: this.molStyle,
        highlights,
        pad: 46,
        maxScale: 1.55,
      });
      ctx.restore();
    });

    if (layout && this._pop(0.12) > 0.2) {
      const orbR = this.molStyle === 'ballStick' ? 22 : 21;
      for (const g of info.groups) {
        const pt = layout.atomPt(g.atom);
        if (!pt) continue;
        const isSel = this.focusGroup === g.id;
        const isDim = this.focusGroup && !isSel;
        const tone = c[g.toneKey];
        const toggle = () => {
          this.focusGroup = this.focusGroup === g.id ? null : g.id;
          this.animateFor?.();
        };
        // Crisp focus ring + reactivity cue on the selected group's key atom
        if (isSel) {
          ctx.save();
          ctx.strokeStyle = tone;
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(pt.x, pt.y, orbR + 6, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
        ctx.save();
        if (isDim) ctx.globalAlpha = 0.45;
        // Leader starts just outside the atom orb (never pokes over the glyph)
        const dx = g.lx - pt.x, dy = g.ly - pt.y, dl = Math.hypot(dx, dy) || 1;
        const sx = pt.x + (dx / dl) * (orbR + 6), sy = pt.y + (dy / dl) * (orbR + 6);
        leader(ctx, sx, sy, g.lx, g.ly, c.labelMuted, 0.85, 0);
        const box = pill(ctx, c, g.text, g.lx, g.ly, { variant: isSel ? 'tint' : 'outline', tone, size: 15, display: true });
        if (isSel && g.cue) {
          pill(ctx, c, g.cue, g.lx, g.ly + (g.ly > 260 ? 32 : -32), { variant: 'outline', tone, size: 14, display: true });
        }
        ctx.restore();
        this._hitBoxes.push({
          x: g.lx - box.w / 2 - 6, y: g.ly - box.h / 2 - 6, w: box.w + 12, h: box.h + 12,
          onClick: toggle,
        });
        // Direct canvas click on the group's atoms & bonds themselves
        const ids = new Set([g.atom]);
        for (const b of g.bonds) { ids.add(b[0]); ids.add(b[1]); }
        const pts = [...ids].map((i) => layout.atomPt(i)).filter(Boolean);
        for (const b of g.bonds) { const m = layout.bondMidPt(b[0], b[1]); if (m) pts.push(m); }
        for (const q of pts) {
          this._hitBoxes.push({ x: q.x - 18, y: q.y - 18, w: 36, h: 36, onClick: toggle });
        }
      }
    }

    const sel = info.groups.find((g) => g.id === this.focusGroup);
    if (sel) {
      pill(ctx, c, sel.note, W / 2, H - 30, { variant: 'tint', tone: c[sel.toneKey], size: 15, display: true });
    } else {
      chipRow(ctx, c, info.chips(c), W / 2, H - 30, { align: 'center', size: 15, display: true });
    }
  }

  _drawBenzene(ctx, c, t) {
    drawDepthField(ctx, c, { x: 340, y: 256, t });
    pill(ctx, c, 'Benzene  \u00b7  C\u2086H\u2086', 24, 38, { align: 'left', variant: 'outline', tone: c.stroke, size: 17, display: true });
    pill(ctx, c, '6 delocalised \u03c0 e\u207b', W - 24, 38, { align: 'right', variant: 'tint', tone: c.s5, size: 15, display: true });

    const k1 = this._getSpec('kek1', 'C1=CC=CC=C1');
    const k2 = this._getSpec('kek2', 'C1=CC=CC=C1', { rotateDeg: 60 });
    const hyb = this._getSpec('hyb1', 'c1ccccc1');

    const r1 = { x: 24, y: 122, w: 186, h: 244 };
    const r2 = { x: 247, y: 122, w: 186, h: 244 };
    const r3 = { x: 470, y: 122, w: 186, h: 244 };

    const sel = this.benzSel;
    const piArrows = [
      { from: { bond: [0, 1] }, to: { bond: [1, 2] }, bend: 16, outward: true, lift: 13, color: c.s6, pad: 2, width: 3, headLen: 9 },
      { from: { bond: [2, 3] }, to: { bond: [3, 4] }, bend: 16, outward: true, lift: 13, color: c.s6, pad: 2, width: 3, headLen: 9 },
      { from: { bond: [4, 5] }, to: { bond: [5, 0] }, bend: 16, outward: true, lift: 13, color: c.s6, pad: 2, width: 3, headLen: 9 },
    ];
    const panels = [
      { id: 'k1', r: r1, spec: k1, delay: 0, opts: { brackets: { kind: 'resonance', pad: 26 }, curvedArrows: sel !== 'k2' ? piArrows : [] } },
      { id: 'k2', r: r2, spec: k2, delay: 0.08, opts: { brackets: { kind: 'resonance', pad: 26 }, curvedArrows: sel === 'k2' ? piArrows : [] } },
      { id: 'hyb', r: r3, spec: hyb, delay: 0.16, opts: { glowAromatic: !sel || sel === 'hyb' } },
    ];
    for (const pn of panels) {
      const { r } = pn;
      const pcx = r.x + r.w / 2, pcy = r.y + r.h / 2;
      if (sel === pn.id) drawCard(ctx, c, r.x + 4, r.y + 22, r.w - 8, r.h - 44, 0.5, { r: 18, accent: c.accent });
      this._at(ctx, pcx, pcy, this._pop(pn.delay), () => {
        ctx.save(); ctx.translate(-pcx, -pcy);
        if (sel && sel !== pn.id) ctx.globalAlpha = 0.42;
        drawSmilesMolecule(ctx, c, pn.spec, r, { style: this.molStyle, pad: 30, maxScale: 1.45, ...pn.opts });
        ctx.restore();
      });
      this._hitBoxes.push({
        x: r.x, y: r.y + 10, w: r.w, h: r.h + 50,
        onClick: () => { this.benzSel = this.benzSel === pn.id ? null : pn.id; this.animateFor?.(); },
      });
    }

    const midY = 244;
    ctx.save();
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const ax = 228;
    ctx.beginPath();
    ctx.moveTo(ax - 13, midY); ctx.lineTo(ax + 13, midY);
    ctx.moveTo(ax - 8, midY - 6); ctx.lineTo(ax - 15, midY); ctx.lineTo(ax - 8, midY + 6);
    ctx.moveTo(ax + 8, midY - 6); ctx.lineTo(ax + 15, midY); ctx.lineTo(ax + 8, midY + 6);
    ctx.stroke();

    ctx.strokeStyle = c.s5;
    const ex = 451;
    ctx.beginPath();
    for (const dy of [-7, 0, 7]) { ctx.moveTo(ex - 10, midY + dy); ctx.lineTo(ex + 10, midY + dy); }
    ctx.stroke();
    ctx.restore();

    pill(ctx, c, 'Kekul\u00e9 I', r1.x + r1.w / 2, 404, { variant: sel === 'k1' ? 'tint' : 'outline', tone: sel === 'k1' ? c.accent : c.stroke, size: 15, display: true });
    pill(ctx, c, 'Kekul\u00e9 II', r2.x + r2.w / 2, 404, { variant: sel === 'k2' ? 'tint' : 'outline', tone: sel === 'k2' ? c.accent : c.stroke, size: 15, display: true });
    pill(ctx, c, 'Resonance hybrid', r3.x + r3.w / 2, 404, { variant: 'tint', tone: sel === 'hyb' ? c.accent : c.s5, size: 15, display: true });

    const note = sel === 'k1' || sel === 'k2'
      ? 'Kekul\u00e9 form alone: 3 short C=C (134 pm) + 3 long C\u2212C (154 pm) \u2014 not observed'
      : sel === 'hyb'
        ? 'Real benzene: 6 identical C\u2212C bonds (139 pm), \u03c0 cloud above & below ring'
        : null;
    if (note) {
      pill(ctx, c, note, W / 2, H - 30, { variant: 'tint', tone: sel === 'hyb' ? c.s5 : c.s6, size: 15, display: true });
    } else {
      chipRow(ctx, c, [
        { text: 'All C\u2212C = 139 pm', variant: 'outline', tone: c.s1 },
        { text: 'Bond order = 1.5', variant: 'outline', tone: c.s5 },
        { text: 'Tap a structure to compare', variant: 'outline', tone: c.accent },
      ], W / 2, H - 30, { align: 'center', size: 15, display: true });
    }
  }

  _drawSn2(ctx, c, t) {
    drawDepthField(ctx, c, { x: 340, y: 254, t });
    const u = clamp01(this.sn2Prog / 100);
    const phaseLabel = u < 0.35 ? '1. Backside Attack (HO\u207b approaches)'
      : (u < 0.68 ? '2. Pentacoordinate Transition State [TS]\u2021' : '3. Walden Umbrella Inversion (Br\u207b leaves)');
    const phaseBg = u < 0.35 ? c.s6 : (u < 0.68 ? c.s2 : c.good);

    pill(ctx, c, 'SN2 Mechanism  \u00b7  HO\u207b + CH\u2083Br', 24, 38, { align: 'left', variant: 'outline', tone: c.stroke, size: 17, display: true });
    pill(ctx, c, `${Math.round(u * 100)}% progress`, W - 24, 38, { align: 'right', variant: 'tint', tone: phaseBg, size: 15, display: true });

    const cy = 250;
    const cx = 340;
    // Continuous animated positions driven by reaction coordinate u (0..1)
    const ox = cx - (206 - u * 114);   // HO- moves from 134 -> 248 (bonded at u=1)
    const brx = cx + (92 + u * 120);   // Br- departs from 432 -> 552
    // Umbrella flip of 3 H atoms: points left (-1) at u=0, vertical (0) at u=0.5, points right (+1) at u=1
    const umbrella = (u - 0.5) * 2;    // -1 -> 0 -> +1

    const OCol = chemAtomTone(c, 'O');
    const CCol = chemAtomTone(c, 'C');
    const HCol = chemAtomTone(c, 'H');
    const BrCol = chemAtomTone(c, 'Br');

    const drawNode = (x, y, r, col, txt) => {
      drawBall(ctx, c, x, y, r, col, { profile: 'rich' });
      ctx.save();
      ctx.font = font(c, 700, txt.length > 2 ? 14 : 15, true);
      ctx.fillStyle = labelInk(c, col);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(txt, x, y + 1);
      ctx.restore();
    };

    // TS glow peaking smoothly around u = 0.5
    const tsGlow = Math.max(0, 1 - Math.abs(u - 0.5) * 3.6);
    if (tsGlow > 0.05) {
      drawFocus(ctx, c, cx, cy, 78, tsGlow * 0.7);
      ctx.save();
      ctx.globalAlpha = tsGlow;
      ctx.strokeStyle = alpha(c.labelMuted, 0.9);
      ctx.lineWidth = 3.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 172, cy - 96); ctx.lineTo(cx - 186, cy - 96); ctx.lineTo(cx - 186, cy + 96); ctx.lineTo(cx - 172, cy + 96);
      ctx.moveTo(cx + 172, cy - 96); ctx.lineTo(cx + 186, cy - 96); ctx.lineTo(cx + 186, cy + 96); ctx.lineTo(cx + 172, cy + 96);
      ctx.stroke();
      ctx.font = font(c, 800, 22, true);
      ctx.fillStyle = c.accent;
      ctx.fillText('\u2021', cx + 198, cy - 82);
      ctx.restore();
    }

    // Forming C-O bond (dashed while forming, solid after u > 0.72)
    if (u > 0.12) {
      if (u < 0.72) {
        ctx.save();
        ctx.strokeStyle = alpha(c.s2, clamp01((u - 0.12) / 0.35));
        ctx.lineWidth = 4.5;
        ctx.setLineDash([7, 7]);
        ctx.beginPath(); ctx.moveTo(ox, cy); ctx.lineTo(cx, cy); ctx.stroke();
        ctx.restore();
      } else {
        drawBond(ctx, c, ox, cy, cx, cy, { order: 1, w: 9 });
      }
    }

    // Breaking C-Br bond (solid at u < 0.28, dashed while breaking, gone after u > 0.85)
    if (u < 0.28) {
      drawBond(ctx, c, cx, cy, brx, cy, { order: 1, w: 9 });
    } else if (u < 0.88) {
      ctx.save();
      ctx.strokeStyle = alpha(c.s2, clamp01((0.88 - u) / 0.4));
      ctx.lineWidth = 4.5;
      ctx.setLineDash([7, 7]);
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(brx, cy); ctx.stroke();
      ctx.restore();
    }

    // 3 umbrella H atoms: in-plane (top), bold front wedge, hashed back wedge.
    // Axial lean flips smoothly -1 -> +1 through the trigonal-planar [TS] at u = 0.5.
    const L = 92;
    const lean = 0.42 * umbrella;
    const ax = lean * L;
    const rho = L * Math.sqrt(1 - lean * lean);
    const hTop = { x: cx + ax, y: cy - rho };
    const hFront = { x: cx + ax + 0.42 * rho, y: cy + 0.55 * rho };
    const hBack = { x: cx + ax - 0.42 * rho, y: cy + 0.55 * rho };
    const bondInk = mix(c.label, c.bgSurface, 0.3);
    const wedge = (to, w0) => {
      const dx = to.x - cx, dy = to.y - cy, len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len;
      ctx.save();
      ctx.fillStyle = bondInk;
      ctx.beginPath();
      ctx.moveTo(cx + nx * 1.5, cy + ny * 1.5);
      ctx.lineTo(to.x + nx * w0, to.y + ny * w0);
      ctx.lineTo(to.x - nx * w0, to.y - ny * w0);
      ctx.lineTo(cx - nx * 1.5, cy - ny * 1.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };
    const hash = (to, w0) => {
      const dx = to.x - cx, dy = to.y - cy, len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len;
      ctx.save();
      ctx.strokeStyle = alpha(bondInk, 0.85);
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      for (let k = 2; k <= 7; k++) {
        const f = k / 7;
        const hw = 1.5 + (w0 - 1.5) * f;
        const mx = cx + dx * f, my = cy + dy * f;
        ctx.beginPath(); ctx.moveTo(mx + nx * hw, my + ny * hw); ctx.lineTo(mx - nx * hw, my - ny * hw); ctx.stroke();
      }
      ctx.restore();
    };
    // Back H first (behind carbon), slightly smaller for depth
    hash(hBack, 7);
    ctx.save(); ctx.globalAlpha = 0.85; drawNode(hBack.x, hBack.y, 13, HCol, 'H'); ctx.restore();

    // Core heavy spheres
    drawNode(ox, cy, 24, OCol, u < 0.45 ? 'HO\u207b' : 'HO');
    drawNode(cx, cy, 25, CCol, 'C');
    drawNode(brx, cy, 25, BrCol, u > 0.6 ? 'Br\u207b' : 'Br');
    // In-plane top H and front-wedge H on top of carbon
    drawBond(ctx, c, cx, cy - 22, hTop.x, hTop.y, { order: 1, w: 6.5 });
    drawNode(hTop.x, hTop.y, 15, HCol, 'H');
    wedge(hFront, 8);
    drawNode(hFront.x, hFront.y, 16, HCol, 'H');

    // Shared partial charges across both ends at the [TS]
    if (tsGlow > 0.05) {
      ctx.save();
      ctx.globalAlpha = tsGlow;
      ctx.font = font(c, 800, 16, true);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = c.accent;
      ctx.fillText('\u03b4\u2212', ox, cy - 40);
      ctx.fillText('\u03b4\u2212', brx, cy - 40);
      ctx.restore();
    }

    // Lone pair & curved electron-pushing arrows during initial approach
    if (u < 0.42) {
      const aFade = clamp01(1 - u / 0.42);
      ctx.save();
      ctx.globalAlpha = aFade;
      drawBall(ctx, c, ox + 30, cy - 7, 4, c.s2);
      drawBall(ctx, c, ox + 30, cy + 7, 4, c.s2);
      drawCurvedArrow(ctx, c, { x: ox + 34, y: cy - 12 }, { x: cx - 22, y: cy - 22 }, { bend: -36, color: c.s6, pad: 4 });
      drawCurvedArrow(ctx, c, { x: (cx + brx) / 2, y: cy + 8 }, { x: brx - 4, y: cy + 28 }, { bend: 30, color: c.s6, pad: 4 });
      ctx.font = font(c, 800, 16, true); ctx.textAlign = 'center';
      ctx.fillStyle = c.s6; ctx.fillText('\u03b4+', cx, cy - 38);
      ctx.fillStyle = c.accent; ctx.fillText('\u03b4\u2212', brx, cy - 38);
      ctx.restore();
    }

    pill(ctx, c, phaseLabel, W / 2, 412, { variant: 'tint', tone: phaseBg, size: 15, display: true });
    chipRow(ctx, c, [
      { text: 'Rate = k[CH\u2083Br][OH\u207b]', variant: 'outline', tone: c.s1 },
      { text: '2nd order', variant: 'outline', tone: c.s5 },
      { text: 'Press Play or scrub progress', variant: 'outline', tone: c.stroke },
    ], W / 2, H - 30, { align: 'center', size: 15, display: true });
  }

  // ---------------------------------------------------------------- Beat 1: Newman + Fischer/Haworth

  _drawProjections(ctx, c, t) {
    if (this.projView === 'newman') {
      drawDepthField(ctx, c, { x: 180, y: 268, t });
      const ns = newmanSpec({
        front: ['CH3', 'H', 'H'],
        back: ['CH3', 'H', 'H'],
        dihedralDeg: this.dihedral,
        r: 54,
        cx: 176,
        cy: 268,
      });
      this._newmanCenter = { x: ns.cx, y: ns.cy, hitR: ns.r * 2.2 };

      const confCol = ns.energyRel > 0.72 ? c.s6 : (ns.energyRel < 0.25 ? c.good : c.s2);
      pill(ctx, c, 'Butane Newman', 24, 38, { align: 'left', variant: 'outline', tone: c.stroke, size: 17, display: true });
      pill(ctx, c, `\u03c6 = ${Math.round(ns.dihedralDeg)}\u00b0  \u00b7  ${ns.conformation} (${ns.energyKj.toFixed(1)} kJ/mol)`, W - 24, 38, {
        align: 'right', variant: 'tint', tone: confCol, size: 15, display: true,
      });

      this._at(ctx, ns.cx, ns.cy, this._pop(0), () => {
        ctx.save(); ctx.translate(-ns.cx, -ns.cy);
        drawNewman(ctx, c, ns, { draggable: true, dragging: this._dragNewman });
        ctx.restore();
      });

      drawNewmanEnergyCurve(ctx, c, { x: 356, y: 92, w: 300, h: 352 }, ns);

      pill(ctx, c, 'Drag the Newman ring to find the lowest-energy Anti (180\u00b0) conformation', W / 2, H - 30, {
        variant: 'outline', tone: c.stroke, size: 15, display: true,
      });
      return;
    }

    this._newmanCenter = null;
    drawDepthField(ctx, c, { x: 340, y: 264, t });
    pill(ctx, c, 'D-Glucose Ring Closure', 24, 38, { align: 'left', variant: 'outline', tone: c.stroke, size: 17, display: true });
    pill(ctx, c, this.anomer === 'beta' ? '\u03b2-D-Glucopyranose (OH up)' : '\u03b1-D-Glucopyranose (OH down)', W - 24, 38, {
      align: 'right', variant: 'tint', tone: c.s3, size: 15, display: true,
    });

    const fSpec = fischerSpec({
      top: 'CHO',
      bottom: 'CH\u2082OH',
      centers: [
        { left: 'H', right: 'OH', label: 'C2' },
        { left: 'OH', right: 'H', label: 'C3' },
        { left: 'H', right: 'OH', label: 'C4' },
        { left: 'H', right: 'OH', label: 'C5' },
      ],
      cx: 164,
      topY: 132,
      stepY: 48,
      armW: 52,
    });

    const hSpec = haworthSpec({
      ring: 'pyranose',
      anomer: this.anomer,
      cx: 500,
      cy: 266,
      rx: 92,
      ry: 56,
      bondH: 34,
    });

    this._at(ctx, 164, 266, this._pop(0), () => {
      ctx.save(); ctx.translate(-164, -266);
      drawFischer(ctx, c, fSpec);
      ctx.restore();
    });
    for (const a of hSpec.anchors) {
      for (const k of ['up', 'down']) {
        if (a[k] && a[k].label) a[k].label = String(a[k].label).replace('CH2OH', 'CH\u2082OH');
      }
    }
    let hRes = null;
    this._at(ctx, 500, 266, this._pop(0.1), () => {
      ctx.save(); ctx.translate(-500, -266);
      hRes = drawHaworth(ctx, c, hSpec, { showNumbers: true });
      ctx.restore();
    });
    const hit = hRes && hRes.anomerHit;
    if (hit) {
      this._hitBoxes.push({
        x: hit.x - hit.r, y: hit.y - hit.r, w: hit.r * 2, h: hit.r * 2,
        onClick: () => {
          this.anomer = this.anomer === 'beta' ? 'alpha' : 'beta';
          this.animateFor?.();
          this.requestUiUpdate?.();
        },
      });
    }

    ctx.save();
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(298, 266); ctx.lineTo(352, 266);
    ctx.moveTo(306, 259); ctx.lineTo(296, 266); ctx.lineTo(306, 273);
    ctx.moveTo(344, 259); ctx.lineTo(354, 266); ctx.lineTo(344, 273);
    ctx.stroke();
    ctx.restore();

    pill(ctx, c, 'Fischer (open-chain D-glucose)', 164, 444, { variant: 'outline', tone: c.good, size: 15, display: true });
    pill(ctx, c, this.anomer === 'beta' ? 'Haworth: C1\u2212OH equatorial' : 'Haworth: C1\u2212OH axial', 500, 444, { variant: 'outline', tone: c.accent, size: 15, display: true });

    chipRow(ctx, c, [
      { text: 'C5\u2212OH right = D-series', variant: 'outline', tone: c.good },
      { text: '6-membered pyranose', variant: 'outline', tone: c.s1 },
      { text: 'Tap C1\u2212OH to flip \u03b1/\u03b2', variant: 'outline', tone: c.accent },
    ], W / 2, H - 28, { align: 'center', size: 15, display: true });
  }

  // ---------------------------------------------------------------- Beat 2: Physical Pan-Balance Stoichiometry (SimBalance)

  _drawBalancer(ctx, c, t) {
    this._newmanCenter = null;
    drawDepthField(ctx, c, { x: 340, y: 270, t });
    const chk = this._balanceCheck();
    const { cFe2O3, cCO, cFe, cCO2 } = this.coeffs;

    pill(ctx, c, 'Balance:  Fe\u2082O\u2083 + CO \u2192 Fe + CO\u2082', 24, 34, { align: 'left', variant: 'outline', tone: c.stroke, size: 16, display: true });
    pill(ctx, c, chk.balanced ? 'Level!  1 : 3 : 2 : 3' : 'Tipped \u2014 adjust coefficients', W - 24, 34, {
      align: 'right', variant: 'tint', tone: chk.balanced ? c.good : c.s6, size: 15, display: true,
    });

    // Top row: 4 direct-click -/+ species cards with live SimAtom mini-emblems
    const cards = [
      { key: 'cFe2O3', kind: 'Fe2O3', label: 'Fe\u2082O\u2083', val: cFe2O3, max: 4, col: c.s1, x: 20 },
      { key: 'cCO',    kind: 'CO',    label: 'CO',             val: cCO,    max: 6, col: c.s1, x: 180 },
      { key: 'cFe',    kind: 'Fe',    label: 'Fe',             val: cFe,    max: 6, col: c.s2, x: 364 },
      { key: 'cCO2',   kind: 'CO2',   label: 'CO\u2082',       val: cCO2,   max: 6, col: c.s2, x: 524 },
    ];
    const cw = 136, ch = 84, cy0 = 66;
    for (const cd of cards) {
      drawCard(ctx, c, cd.x, cy0, cw, ch, 0.94, { r: 14, accent: cd.col });
      drawStoichMini(ctx, c, cd.kind, cd.x + 28, cy0 + 28);
      ctx.save();
      ctx.font = font(c, 800, 16, true);
      ctx.fillStyle = c.label;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${cd.val} ${cd.label}`, cd.x + 54, cy0 + 28);
      ctx.restore();

      // Tactile direct-click [-] and [+] stepper buttons right on the card
      const drawBtn = (bx, by, sym, enabled, onClick) => {
        const bw = 46, bh = 26;
        ctx.save();
        if (!enabled) ctx.globalAlpha = 0.35;
        rr(ctx, bx, by + 2, bw, bh, 8);
        ctx.fillStyle = darken(cd.col, 0.35);
        ctx.fill();
        rr(ctx, bx, by, bw, bh, 8);
        ctx.fillStyle = enabled ? cd.col : c.raised;
        ctx.fill();
        ctx.font = font(c, 800, 17, true);
        ctx.fillStyle = enabled ? labelInk(c, cd.col) : c.labelMuted;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(sym, bx + bw / 2, by + bh / 2 + 1);
        ctx.restore();
        if (enabled) this._hitBoxes.push({ x: bx - 3, y: by - 3, w: bw + 6, h: bh + 6, onClick });
      };
      drawBtn(cd.x + 14, cy0 + 50, '\u2212', cd.val > 1, () => this._bumpCoeff(cd.key, -1));
      drawBtn(cd.x + cw - 60, cy0 + 50, '+', cd.val < cd.max, () => this._bumpCoeff(cd.key, 1));
    }

    // + and -> connectors between species cards
    ctx.save();
    ctx.font = font(c, 800, 20, true);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = c.labelMuted;
    ctx.fillText('+', 168, cy0 + ch / 2);
    ctx.fillText('+', 512, cy0 + ch / 2);
    ctx.restore();
    {
      const ay = cy0 + ch / 2, axs = 326, axe = 354;
      ctx.save();
      ctx.strokeStyle = c.accent;
      ctx.fillStyle = c.accent;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(axs, ay); ctx.lineTo(axe - 8, ay); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(axe + 2, ay); ctx.lineTo(axe - 11, ay - 9); ctx.lineTo(axe - 11, ay + 9);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Hero physical pan balance (SimBalance.js) tilting live with damped spring physics!
    // One SimBalance weight per species: the label carries the live count and the weight
    // grows taller with each molecule, so labels never clip or get squeezed into a pile.
    ctx.save();
    ctx.font = font(c, 800, 15, true);
    const wt = (n, label, tone) => {
      const text = `${n}\u2009${label}`;
      // Tall enough that the label (incl. subscripts) clears the pan's front rim
      return { kind: 'weight', text, tone, w: Math.ceil(ctx.measureText(text).width + 14), h: 36 + 4 * (n - 1) };
    };
    const lhsWeights = [wt(cFe2O3, 'Fe\u2082O\u2083', c.s6), wt(cCO, 'CO', c.s1)];
    const rhsWeights = [wt(cFe, 'Fe', c.s8), wt(cCO2, 'CO\u2082', c.s2)];
    ctx.restore();

    const pans = drawBalance(ctx, c, {
      x: 340,
      y: 254,
      w: 420,
      standH: 178,
      tilt: this._tilt,
      left: lhsWeights,
      right: rhsWeights,
      t,
    });

    // Pan total labels directly under each brass pan
    const lhsSum = chk.elementCounts.reduce((s, e) => s + e.lhs, 0);
    const rhsSum = chk.elementCounts.reduce((s, e) => s + e.rhs, 0);
    pill(ctx, c, `Reactants: ${lhsSum} atoms`, pans.left.x, pans.left.y + 30, { variant: 'outline', tone: c.s1, size: 14, display: true });
    pill(ctx, c, `Products: ${rhsSum} atoms`, pans.right.x, pans.right.y + 30, { variant: 'outline', tone: c.s2, size: 14, display: true });

    // Per-element audit pills at bottom (shows exact Fe, O, C counts & green check when matched)
    const auditChips = chk.elementCounts.map((ec) => ({
      text: `${ec.el}: ${ec.lhs} ${ec.ok ? '=' : '\u2260'} ${ec.rhs}`,
      variant: ec.ok ? 'tint' : 'outline',
      tone: ec.ok ? c.good : c.s6,
    }));
    chipRow(ctx, c, auditChips, W / 2, H - 30, { align: 'center', size: 15, display: true });
  }
}
