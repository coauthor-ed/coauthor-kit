/**
 * PromotedForceBohrShowcaseScene - Wave 4A Reuse Track P2 showcase for SimForce.js
 * and promoted Bohr/Photon helpers in SimAtom.js.
 *
 * Beats (3):
 *   0 Symplectic Velocity-Verlet Orbit & Force Vectors: launch v/v_c slider sweeps
 *     inner ellipse -> exact circle (1.00) -> closed Kepler ellipse -> escape (>= 1.414),
 *     with live tangentFlyOff toggle and zero-overlap chunky Quill force/velocity arrows.
 *   1 Torque Balance Beam & Spanner: interactive slotted lever beam balanced against a
 *     fixed left load with live F * d * sin(theta) torque calculation, live theta angle arc,
 *     and a coupled nut-and-spanner torque gauge.
 *   2 Quantized Bohr 1 - 1/n^2 Energy Ladder & Balmer Photons: side-by-side quantized
 *     Bohr orbits and true-proportion 1 - 1/n^2 energy ladder emitting colour-matched
 *     Balmer series photon waves (656 nm, 486 nm, 434 nm, 410 nm).
 *
 * ASCII only. Zero hardcoded hex/rgb colours; closed SimTheme tokens + lookOf() only.
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import {
  W, H, alpha, chipRow, pill, drawCard, font, drawBackdrop, drawFloor, clamp, clamp01,
} from 'simulations/base/kit/SimLook.js';
import { reducedMotion } from 'simulations/base/kit/SimAnim.js';
import {
  ESCAPE_RATIO, orbitStep, tangentFlyOff, gravityAtHeight,
  drawSpaceBackdrop, drawSun, drawSatellite, drawForceArrow, drawAngleArc,
  computeTorque, beamTipAngle, wrenchTurnStep, drawTorqueBeam, drawNutAndSpanner,
} from 'simulations/base/kit/SimForce.js';
import {
  BALMER_JUMPS, wavelengthColor, drawDepthField, drawBohrOrbits, drawBohrLadder,
} from 'simulations/base/kit/SimAtom.js';

const B_ORBIT = 0, B_TORQUE = 1, B_BOHR = 2;
const SLIDER_IDS = new Set(['speedRatio', 'pullForce', 'pullSlot', 'pullAngle']);
const LEFT_LOAD_N = 20;
const LEFT_LOAD_SLOT = -2;

export class PromotedForceBohrShowcaseScene extends SimScene {
  static ARIA_LABEL =
    'Promoted physics and atomic helpers showcase: symplectic Velocity-Verlet Kepler orbits with ' +
    'tangential fly-off and rimmed force vectors; slotted torque lever beam with angled pull and spanner; ' +
    'and quantized Bohr 1 - 1/n^2 energy ladder with Balmer photon emission.';
  static BEAT_STEP_MAP = [[{ idx: B_ORBIT }], [{ idx: B_TORQUE }], [{ idx: B_BOHR }]];
  static CONTROLS = [
    // Beat 0: Velocity-Verlet Orbit
    { type: 'slider', id: 'speedRatio', label: 'Launch v / v_c:', min: 0.75, max: 1.55, step: 0.05, value: 1.15 },
    { type: 'toggle', id: 'cutGravity', label: 'Cut Gravity (Tangent)', value: false },
    // Beat 1: Torque Beam
    { type: 'slider', id: 'pullForce', label: 'Pull Force F:', min: 5, max: 30, step: 1, value: 20, suffix: ' N' },
    { type: 'slider', id: 'pullSlot', label: 'Lever Slot d:', min: 1, max: 4, step: 1, value: 2 },
    { type: 'slider', id: 'pullAngle', label: 'Pull Angle \u03b8:', min: 15, max: 165, step: 5, value: 90, suffix: '\u00b0' },
    // Beat 2: Bohr Ladder & Balmer Photons
    {
      type: 'segmented', id: 'balmerJump', label: 'Balmer Jump:', value: '3-2',
      options: [
        { value: '3-2', label: '3\u21922 (656 nm)' },
        { value: '4-2', label: '4\u21922 (486 nm)' },
        { value: '5-2', label: '5\u21922 (434 nm)' },
        { value: '6-2', label: '6\u21922 (410 nm)' },
      ],
    },
    { type: 'button', id: 'emitPhoton', label: 'Emit Photon' },
  ];

  constructor(container, config) {
    super(container, config);
    // Beat 0 state
    this.speedRatio = 1.15;
    this.cutGravity = false;
    this.orbitClock = 0;
    this.cutAt = 0;
    this.cutState = null;
    // Beat 1 state
    this.pullForce = 20;
    this.pullSlot = 2;
    this.pullAngle = 90;
    this.torqueAge = 1.2;
    this.balCelebrated = false;
    // Beat 2 state
    this.balmerJump = '3-2';
    this.jumpAge = 0;
  }

  enter(stage) {
    if (stage === B_ORBIT) {
      this.orbitClock = 0;
      this.cutGravity = false;
      this.cutState = null;
    } else if (stage === B_TORQUE) {
      this.torqueAge = 0;
      this.balCelebrated = false;
    } else if (stage === B_BOHR) {
      this.jumpAge = 0;
    }
    this.animateFor(1800);
  }

  isControlHidden(id) {
    const s = this.stage;
    if (id === 'speedRatio' || id === 'cutGravity') return s !== B_ORBIT;
    if (id === 'pullForce' || id === 'pullSlot' || id === 'pullAngle') return s !== B_TORQUE;
    if (id === 'balmerJump' || id === 'emitPhoton') return s !== B_BOHR;
    return false;
  }

  getControlValue(id) {
    if (id === 'speedRatio') return Math.round(this.speedRatio * 100) / 100;
    if (id === 'cutGravity') return this.cutGravity;
    if (id === 'pullForce') return this.pullForce;
    if (id === 'pullSlot') return this.pullSlot;
    if (id === 'pullAngle') return this.pullAngle;
    if (id === 'balmerJump') return this.balmerJump;
    return undefined;
  }

  onControlChange(id, v) {
    if (!this._guard(id)) return;
    if (id === 'speedRatio') {
      this.speedRatio = clamp(Number(v), 0.75, 1.55);
      this.orbitClock = 0;
      this.cutGravity = false;
      this.cutState = null;
    } else if (id === 'cutGravity') {
      this.cutGravity = !!v;
      if (this.cutGravity) {
        const st = orbitStep(this.speedRatio, this.orbitClock, { cx: 290, cy: 274, r0: 94, rBody: 28, omega0: 1.05, trailSteps: 80 });
        this.cutAt = this.orbitClock;
        this.cutState = {
          ang: Math.atan2(st.y - 274, st.x - 290),
          r: st.r,
          speed: Math.max(60, st.speed),
        };
      } else {
        this.cutState = null;
      }
    } else if (id === 'pullForce') {
      this.pullForce = clamp(Number(v), 5, 30);
      this.torqueAge = 0;
      this.checkTorqueBalance();
    } else if (id === 'pullSlot') {
      this.pullSlot = clamp(Math.round(Number(v)), 1, 4);
      this.torqueAge = 0;
      this.checkTorqueBalance();
    } else if (id === 'pullAngle') {
      this.pullAngle = clamp(Number(v), 15, 165);
      this.torqueAge = 0;
      this.checkTorqueBalance();
    } else if (id === 'balmerJump') {
      this.balmerJump = String(v);
      this.jumpAge = 0;
    } else if (id === 'emitPhoton') {
      this.jumpAge = 0;
    }
    this.animateFor(1500);
    if (!SLIDER_IDS.has(id)) this.requestUiUpdate?.();
  }

  checkTorqueBalance() {
    const cw = computeTorque(this.pullForce, this.pullSlot, this.pullAngle);
    const ccw = LEFT_LOAD_N * Math.abs(LEFT_LOAD_SLOT);
    if (!this.balCelebrated && Math.abs(cw - ccw) < 1.5) {
      this.balCelebrated = true;
      this.celebrate(340, 290, 22);
    } else if (Math.abs(cw - ccw) >= 3) {
      this.balCelebrated = false;
    }
  }

  busy() {
    if (this.stage === B_ORBIT) return !reducedMotion();
    if (this.stage === B_TORQUE) return this.torqueAge < 1.25;
    if (this.stage === B_BOHR) return !reducedMotion();
    return false;
  }

  update(d) {
    if (this.stage === B_ORBIT && !reducedMotion()) {
      this.orbitClock += d;
      const limit = this.cutGravity ? this.cutAt + 2.8 : (this.speedRatio >= ESCAPE_RATIO ? 4.4 : 18);
      if (this.orbitClock > limit) {
        this.orbitClock = 0;
        if (this.cutGravity) {
          this.cutGravity = false;
          this.cutState = null;
          this.requestUiUpdate?.();
        }
      }
    } else if (this.stage === B_TORQUE) {
      this.torqueAge = Math.min(2, this.torqueAge + d);
    } else if (this.stage === B_BOHR) {
      this.jumpAge = reducedMotion() ? 1.4 : (this.jumpAge + d) % 2.6;
    }
  }

  draw(ctx, c, t) {
    if (this.stage === B_ORBIT) this.drawOrbitBeat(ctx, c, t);
    else if (this.stage === B_TORQUE) this.drawTorqueBeat(ctx, c, t);
    else this.drawBohrBeat(ctx, c, t);
  }

  drawOrbitBeat(ctx, c, t) {
    drawSpaceBackdrop(ctx, c, { seed: 37, stars: 56 });
    const cx = 290;
    const cy = 274;
    const r0 = 94;
    const simT = reducedMotion() ? 2.1 : this.orbitClock;

    const regime = this.cutGravity
      ? 'Tangential Inertia'
      : this.speedRatio >= ESCAPE_RATIO - 1e-3
        ? 'Escape Trajectory'
        : Math.abs(this.speedRatio - 1.0) < 0.03
          ? 'Circular Orbit'
          : 'Closed Kepler Ellipse';

    chipRow(ctx, c, [
      { text: 'Velocity-Verlet Orbit', variant: 'outline', tone: c.accent },
      { text: `v / v_c = ${this.speedRatio.toFixed(2)}`, variant: 'outline', tone: c.s7 },
      { text: regime, variant: 'tint', tone: this.speedRatio >= ESCAPE_RATIO - 1e-3 ? c.warning : c.good },
    ], W / 2, 30, { align: 'center', size: 15, display: true });

    // Full preview path so ellipse/escape curve is immediately legible
    const previewDur = this.speedRatio >= ESCAPE_RATIO - 1e-3 ? 3.8 : 11.5;
    const preview = orbitStep(this.speedRatio, previewDur, { cx, cy, r0, rBody: 28, omega0: 1.05, trailSteps: 110 });
    if (preview.trail.length > 1) {
      ctx.save();
      ctx.beginPath();
      preview.trail.forEach((pt, idx) => (idx ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y)));
      ctx.strokeStyle = alpha(c.s7, 0.34);
      ctx.lineWidth = 2.4;
      ctx.setLineDash([6, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    drawSun(ctx, c, { cx, cy, r: 28, rot: t * 0.25 });

    // Active satellite position (orbiting OR tangential fly-off)
    const st = orbitStep(this.speedRatio, this.cutGravity ? this.cutAt : simT, {
      cx, cy, r0, rBody: 28, omega0: 1.05, trailSteps: 80,
    });
    if (st.trail.length > 1) {
      ctx.save();
      ctx.beginPath();
      st.trail.forEach((pt, idx) => (idx ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y)));
      ctx.strokeStyle = alpha(c.s7, 0.85);
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }

    let satX = st.x;
    let satY = st.y;
    let velAng = Math.atan2(st.vy, st.vx);
    let velLen = clamp(st.speed * 0.56, 38, 86);

    if (this.cutGravity && this.cutState) {
      const fly = tangentFlyOff(cx, cy, this.cutState.r, this.cutState.ang, this.cutState.speed, simT - this.cutAt, true);
      satX = fly.x;
      satY = fly.y;
      velAng = fly.angle;
      // Straight tangent dashed path
      ctx.save();
      ctx.strokeStyle = alpha(c.warning, 0.8);
      ctx.lineWidth = 2.6;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(fly.start.x, fly.start.y);
      ctx.lineTo(satX, satY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    const used = [];
    // Velocity vector (teal)
    const vArr = drawForceArrow(ctx, c, {
      x: satX, y: satY, angle: velAng, length: velLen, kind: 'velocity', width: 9,
      label: 'v', labelAt: 'tip', labelSize: 16, avoid: used,
    });
    if (vArr.labelBox) used.push(vArr.labelBox);

    // Gravitational pull vector (gold) pointing toward Sun center unless gravity is cut
    if (!this.cutGravity) {
      const gAng = Math.atan2(cy - satY, cx - satX);
      const gLen = clamp((r0 / Math.max(36, st.r)) ** 2 * 58, 28, 78);
      const fArr = drawForceArrow(ctx, c, {
        x: satX, y: satY, angle: gAng, length: gLen, kind: 'gravity', width: 9,
        label: 'F_g', labelSide: -1, labelSize: 16, avoid: used,
      });
      if (fArr.labelBox) used.push(fArr.labelBox);
      if (Math.abs(Math.abs(((velAng - gAng + Math.PI * 3) % (Math.PI * 2)) - Math.PI) - Math.PI / 2) < 0.14) {
        drawAngleArc(ctx, c, { cx: satX, cy: satY, r: 24, startAngle: gAng, endAngle: velAng, col: c.annot });
      }
    }

    drawSatellite(ctx, c, { cx: satX, cy: satY, scale: 0.82, angle: velAng });

    // Right info card: inverse-square g(h) + escape condition
    const g800 = gravityAtHeight(800);
    pill(ctx, c, `g(800 km) = ${g800.toFixed(2)} m/s\u00b2`, 558, 118, { variant: 'outline', tone: c.accent, size: 15, display: true });
    pill(ctx, c, 'v_esc = \u221a2 v_c (1.41)', 558, 160, { variant: 'tint', tone: c.s7, size: 15, display: true });

    pill(
      ctx, c,
      'Velocity-Verlet conserves energy; cut gravity to fly off tangentially.',
      W / 2, H - 24,
      { size: 14, variant: 'outline', tone: c.stroke }
    );
  }

  drawTorqueBeat(ctx, c) {
    drawBackdrop(ctx, c, 'plain', { setting: 'none' });
    drawFloor(ctx, c, 412, {});

    const ccwTorque = LEFT_LOAD_N * Math.abs(LEFT_LOAD_SLOT);
    const cwTorque = computeTorque(this.pullForce, this.pullSlot, this.pullAngle);
    const netTorque = cwTorque - ccwTorque;
    const balanced = Math.abs(netTorque) < 1.5;

    chipRow(ctx, c, [
      { text: `Left CCW: ${ccwTorque.toFixed(1)} N\u00b7m`, variant: 'outline', tone: c.s1 },
      { text: `Right CW: ${cwTorque.toFixed(1)} N\u00b7m`, variant: 'outline', tone: c.gold },
      { text: balanced ? 'Balanced (\u03a3\u03c4 = 0)' : `Net \u03c4 = ${netTorque > 0 ? '+' : ''}${netTorque.toFixed(1)}`, variant: 'tint', tone: balanced ? c.good : c.warning },
    ], W / 2, 30, { align: 'center', size: 15, display: true });

    // Compact nut & spanner torque gauge inset top-left
    const wr = wrenchTurnStep(cwTorque, ccwTorque * 0.95, this.torqueAge, { turnDeg: 42 });
    drawCard(ctx, c, 20, 62, 188, 92, 1, { accent: wr.stuck ? c.stroke : c.good, r: 12 });
    drawNutAndSpanner(ctx, c, { cx: 60, cy: 114, len: 108, nutR: 13, angle: -0.22 + wr.angle });
    ctx.save();
    ctx.font = font(c, 700, 14);
    ctx.fillStyle = c.labelMuted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(wr.stuck ? 'Nut: Stuck' : 'Nut: Turning!', 32, 74);
    ctx.restore();

    // Hero slotted torque beam
    const tipAng = beamTipAngle(netTorque, this.torqueAge, { maxDeg: 16, scale: 22 });
    drawTorqueBeam(ctx, c, {
      cx: 348,
      pivotY: 284,
      groundY: 410,
      halfLen: 224,
      slots: 4,
      angle: tipAng,
      weights: [{ slot: LEFT_LOAD_SLOT, forceN: LEFT_LOAD_N, label: `${LEFT_LOAD_N} N`, tone: 1 }],
      pull: {
        slot: this.pullSlot,
        forceN: this.pullForce,
        angleDeg: this.pullAngle,
        label: `${this.pullForce} N`,
        showAngle: true,
        angleLabel: `${this.pullAngle}\u00b0`,
        labelSize: 16,
      },
    });

    pill(
      ctx, c,
      'Torque \u03c4 = F \u00b7 d \u00b7 sin(\u03b8): balance 20 N at slot 2 (40 N\u00b7m).',
      W / 2, H - 24,
      { size: 14, variant: 'outline', tone: c.stroke }
    );
  }

  drawBohrBeat(ctx, c) {
    drawDepthField(ctx, c, { x: 200, y: 256, seed: 13 });
    const jumpSpec = BALMER_JUMPS.find((j) => `${j.from}-${j.to}` === this.balmerJump) ?? BALMER_JUMPS[0];
    const pCol = wavelengthColor(c, jumpSpec.nm);
    const jumpProg = clamp01(this.jumpAge / 0.85);
    const photonT = clamp01((this.jumpAge - 0.35) / 1.45);

    chipRow(ctx, c, [
      { text: `Bohr ${jumpSpec.series}: n=${jumpSpec.from} \u2192 n=${jumpSpec.to}`, variant: 'tint', tone: pCol },
      { text: `\u03bb = ${jumpSpec.nm.toFixed(1)} nm`, variant: 'outline', tone: pCol },
      { text: `\u0394E = ${jumpSpec.dE.toFixed(2)} eV`, variant: 'outline', tone: c.accent },
    ], W / 2, 30, { align: 'center', size: 15, display: true });

    // Left: Quantized Bohr Orbits + Jumping Electron + Outgoing Photon Wave
    drawBohrOrbits(ctx, c, { x: 20, y: 70, w: 326, h: 374 }, {
      mode: 'bohr',
      maxN: Math.max(4, jumpSpec.from),
      shellLabels: 'letter',
      angle: -0.52,
      jumpFrom: jumpSpec.from,
      jumpTo: jumpSpec.to,
      jumpT: jumpProg,
      photon: { dir: 'out', nm: jumpSpec.nm, t: photonT },
      labelSize: 14,
    });

    // Right: True 1 - 1/n^2 Energy-Level Ladder + Emitted Photon Wave
    drawCard(ctx, c, 362, 72, 298, 372, 1, { accent: pCol, r: 14 });

    drawBohrLadder(ctx, c, { x: 374, y: 86, w: 274, h: 344 }, {
      maxN: 6,
      showInfinity: true,
      showEv: true,
      jump: {
        from: jumpSpec.from,
        to: jumpSpec.to,
        progress: jumpProg,
        nm: jumpSpec.nm,
        badgeText: `${jumpSpec.label}`,
        emitPhoton: true,
        phase: this.jumpAge * 5,
      },
      labelSize: 14,
    });

    pill(
      ctx, c,
      'Rungs follow 1 \u2212 1/n\u00b2 spacing; larger drops emit shorter-wavelength photons.',
      W / 2, H - 24,
      { size: 14, variant: 'outline', tone: c.stroke }
    );
  }
}
