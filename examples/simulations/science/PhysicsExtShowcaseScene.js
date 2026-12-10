/**
 * PhysicsExtShowcaseScene - interactive showcase for Wave 4A E7 Physics & Atom extensions:
 *   Beat 0: Inclined-Plane Rotated FBD Decomposer + Pure Rolling Body (v_top = 2v, v_bot = 0)
 *   Beat 1: Kepler Equal-Area Elliptical Orbit + SHM Reference Circle synced to spring-mass
 *   Beat 2: Standing Wave Harmonics (n = 1..4, fixed-fixed / closed-open / open-open) + Beats Envelope
 *   Beat 3: Rutherford Alpha-Scattering Hyperbolas + Lewis Dot Structure & Nuclear Decay Ledger
 *
 * Chunky Quill material grammar; resolved c.* tokens only; ASCII only.
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { drawBackdrop, pill, alpha } from 'simulations/base/kit/SimLook.js';
import { reducedMotion } from 'simulations/base/kit/SimAnim.js';
import {
  drawFbd, drawRollingBody, keplerOrbitSpec, drawKeplerOrbit, drawShmRefCircle,
} from 'simulations/base/kit/SimProps.js';
import {
  standingWaveMode, drawStandingWave, drawBeatWave,
} from 'simulations/base/kit/SimWave.js';
import {
  drawDepthField, drawLewisStruct, alphaScatterPath, drawAlphaScatter,
  nuclideLedgerSpec, drawNuclideLedger,
} from 'simulations/base/kit/SimAtom.js';

const CAPTIONS = [
  'Inclined-plane FBD resolves mg into mg sin \u03b8 & mg cos \u03b8; pure rolling gives v_top = 2v, v_bot = 0.',
  'Kepler equal-area wedges sweep A\u2081 = A\u2082 in equal time; UCM projects horizontally onto SHM.',
  'Standing waves lock nodes (N) & antinodes (A) to boundary conditions; close frequencies create beats.',
  'Rutherford scattering bends with impact parameter b; Lewis dots & A/Z nuclide ledgers balance.',
];

const LEWIS_H2O = {
  atoms: [
    { sym: 'O', x: 0, y: -0.2, lonePairs: [-130, -50], mark: 'dot' },
    { sym: 'H', x: -1.35, y: 0.72, mark: 'cross' },
    { sym: 'H', x: 1.35, y: 0.72, mark: 'cross' },
  ],
  bonds: [
    { from: 0, to: 1, order: 1 },
    { from: 0, to: 2, order: 1 },
  ],
};

const NUCLIDE_PARENTS = {
  alpha: { sym: 'U', Z: 92, A: 238, QMeV: 4.27 },
  'beta-': { sym: 'C', Z: 6, A: 14, QMeV: 0.16 },
  'beta+': { sym: 'Na', Z: 11, A: 22, QMeV: 1.82 },
  gamma: { sym: 'Ni', Z: 28, A: 60, QMeV: 1.33 },
};

export class PhysicsExtShowcaseScene extends SimScene {
  static BEAT_STEP_MAP = CAPTIONS.map((_, idx) => [{ idx, dwellMs: null }]);
  static ARIA_LABEL = 'Physics and Atom extensions showcase: inclined-plane free-body diagram with rolling body contact velocities, Kepler equal-area orbit with SHM reference circle, standing wave harmonics with acoustic beats envelope, and Rutherford alpha-scattering with Lewis dot structure and nuclear decay ledger.';
  static CONTROLS = [
    { type: 'slider', id: 'inclineDeg', label: 'Incline \u03b8 (\u00b0):', min: 10, max: 50, step: 5, value: 30 },
    {
      type: 'select', id: 'rollKind', label: 'Body:', value: 'disc',
      options: [
        { value: 'disc', label: 'Solid Disc (1/2 MR\u00b2)' },
        { value: 'ring', label: 'Thin Ring (MR\u00b2)' },
        { value: 'sphere', label: 'Solid Sphere (2/5 MR\u00b2)' },
        { value: 'cylinder', label: 'Cylinder (1/2 MR\u00b2)' },
      ],
    },
    { type: 'slider', id: 'ecc', label: 'Eccentricity e:', min: 0, max: 0.7, step: 0.1, value: 0.5 },
    { type: 'slider', id: 'harmonicN', label: 'Mode n:', min: 1, max: 4, step: 1, value: 2 },
    {
      type: 'select', id: 'boundary', label: 'Boundary:', value: 'fixed-fixed',
      options: [
        { value: 'fixed-fixed', label: 'Fixed-Fixed String' },
        { value: 'closed-open', label: 'Closed-Open Pipe' },
        { value: 'open-open', label: 'Open-Open Pipe' },
      ],
    },
    { type: 'slider', id: 'dfBeat', label: 'Beat \u0394f (Hz):', min: 0.5, max: 3.0, step: 0.5, value: 1.5 },
    { type: 'slider', id: 'impactB', label: 'Impact b:', min: 0, max: 55, step: 5, value: 15 },
    {
      type: 'select', id: 'decayMode', label: 'Decay:', value: 'alpha',
      options: [
        { value: 'alpha', label: '\u03b1-decay (U-238)' },
        { value: 'beta-', label: '\u03b2\u207b-decay (C-14)' },
        { value: 'beta+', label: '\u03b2\u207a-decay (Na-22)' },
        { value: 'gamma', label: '\u03b3-decay (Ni-60)' },
      ],
    },
  ];

  constructor(container, config) {
    super(container, config);
    this.inclineDeg = 30;
    this.rollKind = 'disc';
    this.ecc = 0.5;
    this.harmonicN = 2;
    this.boundary = 'fixed-fixed';
    this.dfBeat = 1.5;
    this.impactB = 15;
    this.decayMode = 'alpha';
  }

  enter() {}

  isControlHidden(id) {
    const s = this.stage;
    if (id === 'inclineDeg' || id === 'rollKind') return s !== 0;
    if (id === 'ecc') return s !== 1;
    if (id === 'harmonicN' || id === 'boundary' || id === 'dfBeat') return s !== 2;
    if (id === 'impactB' || id === 'decayMode') return s !== 3;
    return true;
  }

  getControlValue(id) {
    return this[id];
  }

  onControlChange(id, v) {
    if (!this._guard(id)) return;
    if (id === 'inclineDeg' || id === 'ecc' || id === 'harmonicN' || id === 'dfBeat' || id === 'impactB') {
      this[id] = Number(v);
    } else {
      this[id] = String(v);
    }
  }

  busy() { return !reducedMotion() && (this.stage === 0 || this.stage === 1 || this.stage === 2); }

  draw(ctx, c, t) {
    const tt = reducedMotion() ? 0.45 : t;
    if (this.stage === 0) this._drawMechanics(ctx, c, tt);
    else if (this.stage === 1) this._drawKeplerShm(ctx, c, tt);
    else if (this.stage === 2) this._drawWaves(ctx, c, tt);
    else this._drawAtom(ctx, c, tt);
  }

  _drawMechanics(ctx, c, t) {
    drawBackdrop(ctx, c, 'plain', { setting: 'none' });

    // Left: Inclined plane surface guide + Rotated FBD Decomposer
    const fx = 188, fy = 236;
    const rad = (this.inclineDeg * Math.PI) / 180;
    ctx.save();
    ctx.strokeStyle = alpha(c.stroke, 0.55); ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(fx - Math.cos(rad) * 145, fy + Math.sin(rad) * 145 + 24);
    ctx.lineTo(fx + Math.cos(rad) * 145, fy - Math.sin(rad) * 145 + 24);
    ctx.stroke();
    ctx.restore();

    const mg = 92;
    const normalMag = mg * Math.cos(rad);
    const fricMag = mg * Math.sin(rad) * 0.65;
    drawFbd(ctx, c, fx, fy, [
      { label: 'mg', mag: mg, angleDeg: -90, tone: 6, gravity: true, decompose: true },
      { label: 'N', mag: normalMag, angleDeg: 90 + this.inclineDeg, tone: 3 },
      { label: 'f', mag: fricMag, angleDeg: this.inclineDeg, tone: 5 },
    ], { inclineDeg: this.inclineDeg, decompose: true, axisLen: 98, bodyTone: 1 });
    pill(ctx, c, `Incline \u03b8 = ${this.inclineDeg}\u00b0`, 188, 466, { variant: 'outline', tone: c.s1, size: 16, display: true });

    // Right: Pure Rolling Body with contact velocity vectors
    const rx = 492, ry = 250, r = 62;
    ctx.save();
    ctx.strokeStyle = c.stroke; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(390, ry + r + 2); ctx.lineTo(650, ry + r + 2); ctx.stroke();
    ctx.restore();
    const res = drawRollingBody(ctx, c, this.rollKind, rx, ry, r, t * 1.4, {
      tone: 1, showContactVel: true, vLen: 46,
    });
    pill(ctx, c, `${this.rollKind}: I = ${res.inertiaFactor} MR\u00b2`, rx, 466, { variant: 'tint', tone: c.s1, size: 16, display: true });
  }

  _drawKeplerShm(ctx, c, t) {
    drawBackdrop(ctx, c, 'plain', { setting: 'none' });

    // Left: Kepler Equal-Area Orbit
    const orbit = keplerOrbitSpec(this.ecc, 1);
    const orbitRect = { x: 18, y: 36, w: 320, h: 392 };
    const kRes = drawKeplerOrbit(ctx, c, orbit, orbitRect, { M: t * 0.9, showDefaultWedges: true });
    pill(ctx, c, `e = ${this.ecc.toFixed(1)} | v_rel = ${kRes.state.speedRatio.toFixed(2)}`, 178, 466, { variant: 'outline', tone: c.s1, size: 16, display: true });

    // Right: SHM Reference Circle synced to spring-mass
    const shmRect = { x: 354, y: 52, w: 312, h: 372 };
    const sRes = drawShmRefCircle(ctx, c, shmRect, t * 1.8, { tone: 1, massTone: 2, showWave: true });
    pill(ctx, c, `SHM y/A = ${sRes.displacement.toFixed(2)}`, 510, 466, { variant: 'tint', tone: c.s2, size: 16, display: true });
  }

  _drawWaves(ctx, c, t) {
    drawBackdrop(ctx, c, 'grid', { paper: 'graph', profile: 'lite' });

    // Top: Standing Wave Harmonics
    const mode = standingWaveMode(this.harmonicN, 1, this.boundary);
    drawStandingWave(ctx, c, { x: 24, y: 28, w: 632, h: 196 }, mode, t, { freq: 1.2, tone: 1, envTone: 5 });
    pill(ctx, c, `${this.boundary}: harmonic ${mode.harmonic} (\u03bb = ${mode.wavelength.toFixed(2)} L)`, 340, 248, { variant: 'outline', tone: c.s5, size: 16, display: true });

    // Bottom: Beats Envelope
    const f1 = 10, f2 = 10 + this.dfBeat;
    drawBeatWave(ctx, c, { x: 24, y: 280, w: 632, h: 212 }, f1, f2, t * 0.25, { span: 1.6, tone: 1, envTone: 2 });
  }

  _drawAtom(ctx, c, t) {
    drawDepthField(ctx, c, { x: 340, y: 240, t });

    // Top: Rutherford Alpha-Scattering Hyperbolas
    const paths = [
      alphaScatterPath(this.impactB, 1, { k: 34, xSpan: 220 }),
      alphaScatterPath(-36, 1, { k: 34, xSpan: 220 }),
      alphaScatterPath(52, 1, { k: 34, xSpan: 220 }),
    ];
    drawAlphaScatter(ctx, c, { x: 24, y: 24, w: 632, h: 210 }, paths, { activeIndex: 0 });

    // Bottom-Left: Lewis Dot-and-Cross Structure (H2O)
    drawLewisStruct(ctx, c, 124, 356, LEWIS_H2O, { scale: 46, fontSize: 20 });
    pill(ctx, c, 'H\u2082O Lewis Dot', 124, 474, { variant: 'outline', tone: c.accent, size: 16, display: true });

    // Bottom-Right: Nuclide Decay Conservation Ledger
    const ledger = nuclideLedgerSpec(NUCLIDE_PARENTS[this.decayMode], this.decayMode);
    drawNuclideLedger(ctx, c, { x: 232, y: 262, w: 424, h: 232 }, ledger);
  }
}
