/**
 * ChemLabShowcaseScene - Wave 4A E4 showcase for SimChemLab.js + SimGlass.js.
 *
 * Beats (4):
 *   0 Acid-Base Titration: Retort stand + graduated Burette (live meniscus, stopcock tap,
 *     falling drops) into a conical flask with pH colour shift & live titration S-curve.
 *   1 Fractional Distillation: Bunsen burner (blue vs yellow flame) under wire gauze tripod,
 *     retort stand + round-bottom flask (boiling bubbles/fumes), thermometer, cork delivery
 *     head, slanted Liebig condenser (counter-current water flow), and receiver flask.
 *   2 TLC Chromatography & Osmometer: Interactive TLC plate (draggable solvent front + tap
 *     spots for live Rf caliper) beside thistle-funnel Osmometer with SPM & osmotic pressure.
 *   3 Biotech Bench: Petri dish (disc-diffusion zones of inhibition / streak), spinning
 *     Centrifuge with stratified spun-tube inset, and 96-well ELISA microplate (click-to-read
 *     wells via microplateHit) / MF-UF-NF-RO Pressure Filter switcher.
 *   4 Column Chromatography & Canal-Ray Discharge Tube: Promoted gravity-fed column
 *     chromatography (silica packing, separating pigment bands, rotatable stopcock, flask)
 *     beside canal-ray glass discharge tube with mass-dependent electric plate deflection.
 *
 * ASCII only. Zero hardcoded hex/rgb colours; closed SimTheme tokens + lookOf() only.
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import {
  W, H, alpha, mix, darken, chipRow, pill, drawCard, rr, font, drawBackdrop, drawFloor, clamp, clamp01, lerp,
} from 'simulations/base/kit/SimLook.js';
import { glassBox, drawGlass, drawGlassLiquid, drawGlassFront } from 'simulations/base/kit/SimGlass.js';
import {
  drawBurner, drawRetortStand, drawWireGauzeTripod, drawCorkTube, drawLiebigCondenser,
  drawBurette, drawThermometer, drawOsmometer, drawTlcPlate, drawPetriDish,
  drawMicroplate96, drawCentrifuge, drawPressureFilter, drawReactionState,
  drawChromatoColumn, drawDischargeTube, CANAL_GASES,
} from 'simulations/base/kit/SimChemLab.js';

const B_TITR = 0, B_DIST = 1, B_TLC = 2, B_BIO = 3, B_PROM = 4;
const SLIDER_IDS = new Set(['naoh', 'heat', 'front', 'sucrose', 'rpm', 'elute', 'voltage']);
const BENCH_Y = 448;

const TLC_SPOTS = [
  { rf: 0.26, lane: 0.24, tone: 3, label: 'Chl b' },
  { rf: 0.54, lane: 0.50, tone: 2, label: 'Xanth' },
  { rf: 0.84, lane: 0.76, tone: 8, label: 'Carot' },
];

/** Exact strong-acid / strong-base titration pH for 25 mL of 0.1 M HCl + v mL of 0.1 M NaOH. */
function titrationPh(volMl) {
  const v = clamp(volMl, 0, 50);
  if (Math.abs(v - 25) < 0.08) return 7.0;
  if (v < 25) {
    const h = ((25 - v) * 0.1) / (25 + v);
    return clamp(-Math.log10(Math.max(1e-7, h)), 1, 6.9);
  }
  const oh = ((v - 25) * 0.1) / (25 + v);
  return clamp(14 + Math.log10(Math.max(1e-7, oh)), 7.1, 13.0);
}

/** Smooth closed-token pH indicator colour across acidic -> neutral -> alkaline. */
function phTint(c, ph) {
  if (ph < 6.2) return mix(c.s6, c.s2, clamp01((ph - 1) / 5.2) * 0.45);
  if (ph < 7.8) return mix(c.s2, c.s4, clamp01((ph - 6.2) / 1.6));
  return mix(c.s4, c.s5, clamp01((ph - 7.8) / 4.8));
}

export class ChemLabShowcaseScene extends SimScene {
  static ARIA_LABEL =
    'Interactive high-school chemistry and biotechnology bench: acid-base burette titration with pH curve; ' +
    'fractional distillation with Bunsen burner, round flask, thermometer and Liebig condenser; ' +
    'TLC chromatogram with draggable solvent front and osmometer; biotech bench with Petri disc-diffusion, ' +
    '96-well ELISA microplate, pressure filter, and spinning centrifuge; and gravity-fed column chromatography ' +
    'with a canal-ray glass discharge tube.';
  static BEAT_STEP_MAP = [[{ idx: B_TITR }], [{ idx: B_DIST }], [{ idx: B_TLC }], [{ idx: B_BIO }], [{ idx: B_PROM }]];
  static SETTING = 'lab';
  static CONTROLS = [
    // Beat 0: Titration
    { type: 'slider', id: 'naoh', label: 'NaOH Added (mL):', min: 0, max: 50, step: 0.5, value: 12, suffix: ' mL' },
    { type: 'toggle', id: 'tap', label: 'Open Stopcock', value: false },
    { type: 'button', id: 'resetTitr', label: 'Reset' },
    // Beat 1: Distillation
    { type: 'slider', id: 'heat', label: 'Burner Heat:', min: 0, max: 1, step: 0.05, value: 0.75 },
    {
      type: 'segmented', id: 'airHole', label: 'Air Hole:', value: 'open',
      options: [{ value: 'open', label: 'Open (Blue)' }, { value: 'closed', label: 'Closed (Yellow)' }],
    },
    // Beat 2: TLC + Osmometer
    { type: 'slider', id: 'front', label: 'Solvent Front:', min: 0.3, max: 0.92, step: 0.02, value: 0.82 },
    { type: 'slider', id: 'sucrose', label: 'Sucrose (M):', min: 0.1, max: 1.0, step: 0.05, value: 0.6, suffix: ' M' },
    // Beat 3: Biotech Bench
    { type: 'slider', id: 'rpm', label: 'Centrifuge:', min: 500, max: 6000, step: 250, value: 3200, suffix: ' RPM' },
    {
      type: 'segmented', id: 'petriMode', label: 'Petri:', value: 'disc-diffusion',
      options: [{ value: 'disc-diffusion', label: 'Antibiotic Zones' }, { value: 'streak', label: '4-Quad Streak' }],
    },
    {
      type: 'segmented', id: 'bioBottom', label: 'Assay:', value: 'elisa',
      options: [{ value: 'elisa', label: '96-Well ELISA' }, { value: 'UF', label: 'UF Filter' }, { value: 'RO', label: 'RO Filter' }],
    },
    // Beat 4: Column Chromatography + Canal-Ray Discharge Tube
    { type: 'slider', id: 'elute', label: 'Elution:', min: 0, max: 1, step: 0.02, value: 0.56 },
    { type: 'toggle', id: 'stopcock', label: 'Column Tap', value: true },
    {
      type: 'segmented', id: 'gas', label: 'Gas:', value: 'H2',
      options: [{ value: 'H2', label: 'H2 (H+)' }, { value: 'Ne', label: 'Ne (Ne+)' }, { value: 'N2', label: 'N2 (N2+)' }],
    },
    { type: 'slider', id: 'voltage', label: 'Plate Voltage:', min: 0, max: 1, step: 0.05, value: 0.85 },
  ];

  constructor(container, config) {
    super(container, config);
    // Beat 0 state
    this.volMl = 12;
    this.tapOpen = false;
    this.eqCelebrated = false;
    // Beat 1 state
    this.heat = 0.75;
    this.airHole = 'open';
    this.distTemp = 78.4;
    this.distillate = 0.25;
    // Beat 2 state
    this.solventFront = 0.82;
    this.activeSpot = 1;
    this.sucroseM = 0.6;
    this.tlcBox = { x: 64, y: 120, w: 196, h: 272 };
    this.tlcGeom = null;
    this.dragFront = false;
    // Beat 3 state
    this.rpm = 3200;
    this.petriMode = 'disc-diffusion';
    this.bioBottom = 'elisa';
    this.selectedWell = { r: 1, c: 2 };
    this.plateGeom = null;
    // Beat 4 state
    this.elute = 0.56;
    this.stopcock = true;
    this.gas = 'H2';
    this.voltage = 0.85;
  }

  enter(stage) {
    if (stage === B_TITR) {
      this.tapOpen = false;
      this.eqCelebrated = false;
    }
    this.animateFor(1500);
  }

  isControlHidden(id) {
    const s = this.stage;
    if (id === 'naoh' || id === 'tap' || id === 'resetTitr') return s !== B_TITR;
    if (id === 'heat' || id === 'airHole') return s !== B_DIST;
    if (id === 'front' || id === 'sucrose') return s !== B_TLC;
    if (id === 'rpm' || id === 'petriMode' || id === 'bioBottom') return s !== B_BIO;
    if (id === 'elute' || id === 'stopcock' || id === 'gas' || id === 'voltage') return s !== B_PROM;
    return false;
  }

  getControlValue(id) {
    if (id === 'naoh') return Math.round(this.volMl * 2) / 2;
    if (id === 'tap') return this.tapOpen;
    if (id === 'heat') return this.heat;
    if (id === 'airHole') return this.airHole;
    if (id === 'front') return Math.round(this.solventFront * 100) / 100;
    if (id === 'sucrose') return this.sucroseM;
    if (id === 'rpm') return this.rpm;
    if (id === 'petriMode') return this.petriMode;
    if (id === 'bioBottom') return this.bioBottom;
    if (id === 'elute') return Math.round(this.elute * 100) / 100;
    if (id === 'stopcock') return this.stopcock;
    if (id === 'gas') return this.gas;
    if (id === 'voltage') return Math.round(this.voltage * 100) / 100;
    return undefined;
  }

  onControlChange(id, v) {
    if (!this._guard(id)) return;
    if (id === 'naoh') {
      const prev = this.volMl;
      this.volMl = clamp(Number(v), 0, 50);
      if (!this.eqCelebrated && prev < 24.6 && this.volMl >= 24.6 && this.volMl <= 26) {
        this.eqCelebrated = true;
        this.celebrate(246, 378, 22);
      }
    } else if (id === 'tap') {
      this.tapOpen = !!v;
    } else if (id === 'resetTitr') {
      this.volMl = 0; this.tapOpen = false; this.eqCelebrated = false;
    } else if (id === 'heat') {
      this.heat = clamp01(Number(v));
    } else if (id === 'airHole') {
      this.airHole = String(v);
    } else if (id === 'front') {
      this.solventFront = clamp(Number(v), 0.3, 0.92);
    } else if (id === 'sucrose') {
      this.sucroseM = clamp(Number(v), 0.1, 1.0);
    } else if (id === 'rpm') {
      this.rpm = clamp(Number(v), 500, 6000);
    } else if (id === 'petriMode') {
      this.petriMode = String(v);
    } else if (id === 'bioBottom') {
      this.bioBottom = String(v);
    } else if (id === 'elute') {
      this.elute = clamp01(Number(v));
    } else if (id === 'stopcock') {
      this.stopcock = !!v;
    } else if (id === 'gas') {
      this.gas = CANAL_GASES[v] ? String(v) : 'H2';
    } else if (id === 'voltage') {
      this.voltage = clamp01(Number(v));
    }
    this.animateFor(800);
    if (!SLIDER_IDS.has(id)) this.requestUiUpdate?.();
  }

  busy() {
    if (this.stage === B_TITR) return this.tapOpen && this.volMl < 50;
    if (this.stage === B_DIST) return this.heat > 0.05;
    if (this.stage === B_BIO || this.stage === B_PROM) return true;
    return this.dragFront;
  }

  update(d) {
    if (this.stage === B_TITR && this.tapOpen && this.volMl < 50) {
      const prev = this.volMl;
      this.volMl = Math.min(50, this.volMl + d * 3.8);
      if (!this.eqCelebrated && prev < 25 && this.volMl >= 25) {
        this.eqCelebrated = true;
        this.celebrate(246, 378, 24);
      }
      if (this.volMl >= 50) {
        this.tapOpen = false;
        this.requestUiUpdate?.();
      }
    }
    if (this.stage === B_DIST) {
      const targetTemp = 24 + this.heat * (this.airHole === 'open' ? 76 : 58);
      this.distTemp += (targetTemp - this.distTemp) * Math.min(1, d * 1.8);
      if (this.distTemp > 74) {
        this.distillate = clamp01(this.distillate + d * 0.03 * this.heat);
        if (this.distillate >= 0.82) this.distillate = 0.22;
      }
    }
  }

  pointerDown(p) {
    if (this.stage === B_TLC && this.tlcGeom) {
      // Check spot clicks first
      for (let i = 0; i < this.tlcGeom.spots.length; i++) {
        const sp = this.tlcGeom.spots[i];
        if (Math.hypot(p.x - sp.x, p.y - sp.y) < 18) {
          this.activeSpot = i;
          this.animateFor(300);
          return;
        }
      }
      // Drag solvent front line vertically inside plate
      const b = this.tlcBox;
      if (p.x >= b.x - 10 && p.x <= b.x + b.w + 10 && p.y >= b.y && p.y <= b.y + b.h) {
        this.dragFront = true;
        this.updateFrontFromY(p.y);
      }
    } else if (this.stage === B_BIO && this.bioBottom === 'elisa' && this.plateGeom) {
      const hit = this.plateGeom.hit(p.x, p.y);
      if (hit) {
        this.selectedWell = { r: hit.r, c: hit.c };
        this.animateFor(300);
      }
    }
  }

  pointerMove(p) {
    if (this.dragFront && this.stage === B_TLC) {
      this.updateFrontFromY(p.y);
      return true;
    }
    return false;
  }

  pointerUp() {
    this.dragFront = false;
  }

  updateFrontFromY(py) {
    const b = this.tlcBox;
    const frac = 1 - (py - b.y) / b.h;
    this.solventFront = clamp(frac, 0.3, 0.92);
    this.animateFor(200);
  }

  draw(ctx, c, t) {
    drawBackdrop(ctx, c, 'plain', { setting: 'lab' });
    if (this.stage !== B_BIO) drawFloor(ctx, c, BENCH_Y, {});
    if (this.stage === B_TITR) this.drawTitrationBeat(ctx, c, t);
    else if (this.stage === B_DIST) this.drawDistillationBeat(ctx, c, t);
    else if (this.stage === B_TLC) this.drawTlcOsmometerBeat(ctx, c, t);
    else if (this.stage === B_BIO) this.drawBiotechBeat(ctx, c, t);
    else this.drawColumnAndTubeBeat(ctx, c, t);
  }

  drawTitrationBeat(ctx, c, t) {
    const ph = titrationPh(this.volMl);
    const liqCol = phTint(c, ph);
    const atEq = Math.abs(this.volMl - 25) < 0.8;

    chipRow(ctx, c, [
      { text: `pH ${ph.toFixed(2)}`, variant: 'tint', tone: liqCol },
      { text: atEq ? 'Equivalence Point!' : `NaOH: ${this.volMl.toFixed(1)} mL`, variant: atEq ? 'tint' : 'outline', tone: atEq ? c.good : c.s1 },
    ], W / 2, 30, { align: 'center', size: 15, display: true, gap: 10 });

    // Retort stand + Burette + Conical Flask
    const standX = 166;
    const burX = 246;
    drawRetortStand(ctx, c, standX, BENCH_Y, 356, { dir: 1, baseW: 132, clampYs: [152, 238], clampLen: burX - standX });
    const flask = glassBox('flask', burX - 54, BENCH_Y - 122, 108, 122);
    const liqLevel = clamp01(0.32 + (this.volMl / 50) * 0.42);
    drawGlass(ctx, c, flask);
    drawGlassLiquid(ctx, c, flask, { level: liqLevel, fill: liqCol, opacity: 0.82 });
    if (this.tapOpen) {
      drawReactionState(ctx, c, flask, { level: liqLevel, bubbles: 0.35, t, seed: 11 });
    }
    drawGlassFront(ctx, c, flask, { shade: 0.16 });
    drawBurette(ctx, c, burX, 82, 224, {
      volMl: this.volMl,
      maxMl: 50,
      tapOpen: this.tapOpen,
      fill: c.water,
      t,
      dropTargetY: flask.floor - flask.inner.h * liqLevel,
    });

    // Live Titration S-Curve card on the right
    const card = { x: 370, y: 98, w: 282, h: 286 };
    drawCard(ctx, c, card.x, card.y, card.w, card.h, 1, { accent: c.accent });

    const px0 = card.x + 44, py0 = card.y + 44, pw = card.w - 62, phH = card.h - 98;
    const xOfV = (v) => px0 + (v / 50) * pw;
    const yOfP = (p) => py0 + phH * (1 - p / 14);

    ctx.save();
    ctx.font = font(c, 800, 15, true);
    ctx.fillStyle = c.label;
    ctx.textAlign = 'center';
    ctx.fillText('Titration Curve (0.1 M)', card.x + card.w / 2, card.y + 26);

    // Axes + equivalence dashed crosshairs
    ctx.strokeStyle = c.stroke;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(px0, py0); ctx.lineTo(px0, py0 + phH); ctx.lineTo(px0 + pw, py0 + phH);
    ctx.stroke();

    ctx.strokeStyle = alpha(c.good, 0.45);
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(xOfV(25), py0); ctx.lineTo(xOfV(25), py0 + phH);
    ctx.moveTo(px0, yOfP(7)); ctx.lineTo(px0 + pw, yOfP(7));
    ctx.stroke();
    ctx.setLineDash([]);

    // Full faint S-curve + drawn solid progress
    const traceCurve = (vMax) => {
      ctx.beginPath();
      for (let i = 0; i <= 100; i++) {
        const v = (i / 100) * vMax;
        const x = xOfV(v), y = yOfP(titrationPh(v));
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
    };
    traceCurve(50);
    ctx.strokeStyle = alpha(c.labelMuted, 0.3);
    ctx.lineWidth = 2;
    ctx.stroke();

    traceCurve(this.volMl);
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Live operating marker dot
    const mx = xOfV(this.volMl), my = yOfP(ph);
    ctx.beginPath();
    ctx.arc(mx, my, 6, 0, Math.PI * 2);
    ctx.fillStyle = liqCol;
    ctx.fill();
    ctx.strokeStyle = c.label;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Axis ticks
    ctx.font = font(c, 700, 14);
    ctx.fillStyle = c.labelMuted;
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    for (const pVal of [0, 7, 14]) ctx.fillText(String(pVal), px0 - 6, yOfP(pVal));
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (const vVal of [0, 25, 50]) ctx.fillText(`${vVal}`, xOfV(vVal), py0 + phH + 5);
    ctx.fillText('NaOH (mL)', px0 + pw / 2, py0 + phH + 24);
    ctx.restore();

    pill(ctx, c, '25 mL HCl reaches neutral pH 7.0 at 25 mL NaOH', W / 2, H - 28, {
      variant: 'outline', tone: atEq ? c.good : c.stroke, size: 15, display: true,
    });
  }

  drawDistillationBeat(ctx, c, t) {
    const boiling = this.distTemp > 72;
    chipRow(ctx, c, [
      { text: this.airHole === 'open' ? 'Blue Flame (Complete)' : 'Yellow Flame (Luminous)', variant: 'tint', tone: this.airHole === 'open' ? c.s1 : c.warning },
      { text: `Head: ${this.distTemp.toFixed(1)} \u00b0C`, variant: boiling ? 'tint' : 'outline', tone: boiling ? c.bad : c.stroke },
    ], W / 2, 30, { align: 'center', size: 15, display: true, gap: 10 });

    // Retort stand + Burner + Wire Gauze Tripod + Round-Bottom Flask
    const flaskX = 192;
    const tripodTop = BENCH_Y - 88;
    drawRetortStand(ctx, c, 92, BENCH_Y, 342, { dir: 1, baseW: 122, clampYs: [224], clampLen: flaskX - 92 });
    drawBurner(ctx, c, flaskX, BENCH_Y, { flame: this.heat, airHole: this.airHole, t, h: 66 });
    drawWireGauzeTripod(ctx, c, flaskX, tripodTop, 92, { h: 88 });

    const rFlask = glassBox('round', flaskX - 48, tripodTop - 134, 96, 130, { neck: 0.3 });
    drawGlass(ctx, c, rFlask, { shadow: false });
    drawGlassLiquid(ctx, c, rFlask, { level: 0.44, fill: c.s2, opacity: 0.78 });
    drawReactionState(ctx, c, rFlask, {
      level: 0.44,
      bubbles: boiling ? clamp01(this.heat * 0.9) : this.heat * 0.2,
      fumes: boiling ? 0.55 : 0,
      t,
      seed: 19,
    });
    drawGlassFront(ctx, c, rFlask, { shade: 0.16 });

    // Cork stopper + sidearm tube into Liebig condenser
    const condStart = [flaskX + 44, tripodTop - 134];
    const condEnd = [488, tripodTop - 32];
    drawCorkTube(ctx, c, rFlask, {
      kind: 'rubber',
      pathPts: [[flaskX + 4, tripodTop - 132], [flaskX + 4, tripodTop - 152], condStart],
    });
    drawThermometer(ctx, c, flaskX - 4, tripodTop - 224, 152, {
      tempC: this.distTemp, minC: 0, maxC: 110, w: 11, pillSide: 'left',
    });

    // Liebig condenser + receiving conical flask
    const cond = drawLiebigCondenser(ctx, c, condStart[0], condStart[1], condEnd[0], condEnd[1], {
      t, drip: boiling, dropFall: 52, waterTone: c.water,
    });

    const recv = glassBox('flask', condEnd[0] - 44, BENCH_Y - 118, 88, 118);
    drawGlass(ctx, c, recv);
    drawGlassLiquid(ctx, c, recv, { level: this.distillate, fill: c.water, opacity: 0.72 });
    drawGlassFront(ctx, c, recv, { shade: 0.14 });

    // Clear water-in / water-out labels
    pill(ctx, c, 'Water IN', cond.inlet[0] + 10, cond.inlet[1] + 12, { align: 'left', variant: 'outline', tone: c.water, size: 14, display: true });
    pill(ctx, c, 'Water OUT', cond.outlet[0] + 6, cond.outlet[1] - 12, { align: 'left', variant: 'outline', tone: c.accent, size: 14, display: true });

    pill(ctx, c, 'Counter-current water enters below to condense vapour', W / 2, H - 28, {
      variant: 'outline', tone: c.water, size: 15, display: true,
    });
  }

  drawTlcOsmometerBeat(ctx, c, t) {
    const active = TLC_SPOTS[this.activeSpot] ?? TLC_SPOTS[0];
    // Van 't Hoff osmotic pressure pi = C * R * T (T = 298 K, R = 0.0821)
    const piAtm = this.sucroseM * 0.0821 * 298;

    chipRow(ctx, c, [
      { text: `TLC ${active.label}: Rf = ${active.rf.toFixed(2)}`, variant: 'tint', tone: c.good },
      { text: `Osmotic \u03c0 = ${piAtm.toFixed(1)} atm`, variant: 'tint', tone: c.s4 },
    ], W / 2, 30, { align: 'center', size: 15, display: true, gap: 10 });

    // Left: TLC Plate with draggable solvent front & clickable spots
    this.tlcGeom = drawTlcPlate(ctx, c, this.tlcBox.x, this.tlcBox.y, this.tlcBox.w, this.tlcBox.h, {
      solventFront: this.solventFront,
      spots: TLC_SPOTS,
      activeSpot: this.activeSpot,
      showCaliper: true,
    });
    pill(ctx, c, 'Drag front / tap spot', this.tlcBox.x + this.tlcBox.w / 2, this.tlcBox.y + this.tlcBox.h + 26, {
      variant: 'outline', tone: c.stroke, size: 14, display: true,
    });

    // Right: Thistle-funnel Osmometer with rising sucrose solution
    const osmLevel = clamp01(0.22 + (this.sucroseM / 1.0) * 0.72);
    drawOsmometer(ctx, c, 396, BENCH_Y - 178, 178, 178, {
      level: osmLevel,
      initialLevel: 0.22,
      soluteTone: c.s4,
      solventTone: c.water,
      t,
    });
    pill(ctx, c, `${this.sucroseM.toFixed(2)} M Sucrose`, 485, BENCH_Y + 18, {
      variant: 'outline', tone: c.s4, size: 14, display: true,
    });

    pill(ctx, c, 'Rf = d(spot) / d(front) stays constant as solvent rises', W / 2, H - 24, {
      variant: 'outline', tone: c.good, size: 15, display: true,
    });
  }

  drawBiotechBeat(ctx, c, t) {
    const wellVal = (r, col) => clamp01((1 - col / 11) * (0.4 + 0.6 * (1 - r / 7)) + 0.08 * Math.sin(r * 1.4 + col * 0.7));
    const sw = this.selectedWell;
    const wellName = String.fromCharCode(65 + sw.r) + String(sw.c + 1);
    const od = (wellVal(sw.r, sw.c) * 1.8).toFixed(2);

    chipRow(ctx, c, [
      { text: `Centrifuge ${this.rpm} RPM`, variant: 'outline', tone: c.accent },
      { text: this.bioBottom === 'elisa' ? `ELISA ${wellName}: OD ${od}` : `Membrane: ${this.bioBottom}`, variant: 'tint', tone: c.s2 },
    ], W / 2, 28, { align: 'center', size: 15, display: true, gap: 10 });

    // Top-left: Petri dish (disc diffusion / streak)
    drawPetriDish(ctx, c, 152, 152, 82, { mode: this.petriMode, seed: 17 });
    pill(ctx, c, 'Petri Assay', 152, 250, { variant: 'outline', tone: c.s3, size: 14, display: true });

    // Top-right: Spinning Centrifuge + supernatant/pellet tube inset
    const pelProg = clamp01((this.rpm - 500) / 5500);
    drawCentrifuge(ctx, c, 466, 150, 74, {
      rpm: this.rpm, t, tubes: 6, progress: 0.25 + pelProg * 0.75, showInset: true,
    });

    // Bottom panel: 96-well ELISA Microplate OR MF/UF/RO Pressure Filter
    if (this.bioBottom === 'elisa') {
      this.plateGeom = drawMicroplate96(ctx, c, 64, 282, 552, 186, {
        values: wellVal,
        tone: c.s2,
        selected: this.selectedWell,
      });
      pill(ctx, c, `Tap ELISA wells (${wellName}: OD450 = ${od})`, W / 2, H - 24, {
        variant: 'outline', tone: c.s2, size: 15, display: true,
      });
    } else {
      this.plateGeom = null;
      const pBar = this.bioBottom === 'RO' ? 28 : 4;
      drawPressureFilter(ctx, c, 84, 300, 512, 148, {
        mode: this.bioBottom,
        pressureBar: pBar,
        t,
        seed: 29,
      });
      pill(ctx, c, 'Compare solute cutoff: UF vs RO membranes', W / 2, H - 24, {
        variant: 'outline', tone: c.accent, size: 15, display: true,
      });
    }
  }

  drawColumnAndTubeBeat(ctx, c, t) {
    const gas = CANAL_GASES[this.gas] ?? CANAL_GASES.H2;
    const e = this.elute;
    chipRow(ctx, c, [
      { text: `Canal Rays: ${gas.ion} (${gas.massAmu} u)`, variant: 'tint', tone: c[gas.glowKey] ?? c.s4 },
      { text: `Plates: ${Math.round(this.voltage * 100)}%`, variant: this.voltage > 0.02 ? 'tint' : 'outline', tone: c.accent },
    ], W / 2, 30, { align: 'center', size: 15, display: true, gap: 10 });

    // Left: Gravity-fed Column Chromatography
    const fastY = clamp01(0.10 + e * 0.88);
    const midY = clamp01(0.08 + e * 0.54);
    const slowY = clamp01(0.06 + e * 0.24);
    const flaskFill = clamp01(0.08 + e * 0.62);
    const dropCol = e > 0.72 ? c.s8 : c.water;
    drawChromatoColumn(ctx, c, 20, 68, 246, 386, {
      packingHeight: 'tall',
      eluentLevel: clamp01(0.88 - e * 0.64),
      bands: [
        { yFrac: slowY, thickness: 0.11, tone: 3, label: 'Chl b' },
        { yFrac: midY,  thickness: 0.12, tone: 2, label: 'Xanth' },
        { yFrac: fastY, thickness: 0.12, tone: 8, label: 'Carot' },
      ],
      stopcockOpen: this.stopcock,
      dropPhase: (t * 0.85) % 1,
      dropColor: dropCol,
      flaskFill,
      flaskColor: e > 0.72 ? mix(c.water, c.s8, 0.55) : c.water,
      flaskLabel: e > 0.72 ? 'Eluate 1' : 'Solvent',
      showStand: true,
      labelSize: 14,
    });

    // Right: Canal-Ray Glass Discharge Tube
    const tube = drawDischargeTube(ctx, c, 274, 118, 390, 274, {
      gas: this.gas,
      streamPhase: (t * 0.68) % 1,
      platesOn: this.voltage > 0.02,
      showPlates: true,
      deflectProgress: this.voltage,
      showReference: true,
      showPumpPort: true,
      labels: true,
      labelSize: 17,
    });

    pill(
      ctx, c,
      `${gas.name} (${gas.ion}): m = ${gas.massAmu} u, bend = ${Math.round(tube.bendPx)} px`,
      469, 416,
      { variant: 'outline', tone: c[gas.glowKey] ?? c.s4, size: 14, display: true }
    );

    pill(
      ctx, c,
      'Lighter ions (H+) bend most toward the (-) plate',
      W / 2, H - 26,
      { variant: 'outline', tone: c.s3, size: 15, display: true }
    );
  }
}
