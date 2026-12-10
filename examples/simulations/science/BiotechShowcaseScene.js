/**
 * BiotechShowcaseScene.js - Wave 4C-1 N10 flagship 680x520 Quill SimScene
 * showcase: every beat is a wet-lab apparatus the learner operates (zero static figures):
 *
 *   Beat 0: pBR322 digest -> agarose gel. A twisted double-helix plasmid (or a linear helix) with
 *           restriction enzymes on a bench ring; tap one and it docks, snaps and opens the ring. The
 *           gel tank sits at 0 V: flip the lever on the power supply to run the bands and match the
 *           Target lane (celebrate once). Circular gives n bands, linear n + 1.
 *   Beat 1: Sticky ends + ligase. The cut vector (5' AATT overhang) and a draggable insert (3' overhang)
 *           meet as one ladder; A-T hydrogen bonds snap in, a mismatched overhang refuses (oops), then
 *           DNA ligase glides down the joint and seals both nicks (celebrate once).
 *   Beat 2: Live PCR thermal cycler. A rotary temperature knob (94 / 55 / 72 C, synced to the host
 *           step buttons) or Run Cycle drives the tube: the helix unzips, primers anneal, Taq extends;
 *           the DNA pool doubles and the log fluorescence curve climbs to the Ct line (celebrate once).
 *
 * Closed resolved palette `c` only; zero hardcoded hex/rgb; ASCII-only JS.
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { W, H, pill, chipRow, clamp01, clamp, drawBackdrop } from 'simulations/base/kit/SimLook.js';
import { springStep, follow } from 'simulations/base/kit/SimAnim.js';
import { ENZYME_DB, plasmidSpec, digestSpec, gelSpec, pcrSpec } from 'simulations/base/kit/SimBiotechSpec.js';
import {
  paintBiotechBench, drawPlasmidMap, drawElectrophoresisGel, drawPowerSupply, drawStickyEndDock,
  drawLivePcrChamber, PCR_PHASES, phaseAngle, fmtCount,
} from 'simulations/base/kit/SimBiotech.js';

const BENCH_Y = 440;
const TAU = Math.PI * 2;
const ENZYMES = ['EcoRI', 'BamHI', 'SalI', 'PstI'];
const SEQ = Object.fromEntries(ENZYMES.map((e) => [e, (ENZYME_DB[e]?.seq ?? '').slice(3, -3)]));
const PHASE_DUR = { denature: 1.25, anneal: 1.35, extend: 1.5 };
const GEL_RECT = { x: 396, y: 80, w: 268, h: 244 };
const SPRING = () => ({ x: 0, v: 0 });

export class BiotechShowcaseScene extends SimScene {
  static VISUAL_PROFILE = 'rich';
  static SETTING = 'lab';
  // The helix twist, electrode bubbles, drifting nucleotides and thermal wobble never come to rest.
  static CONTINUOUS = true;
  static DRAGGABLE = true;
  static BEAT_STEP_MAP = [[{ idx: 0 }], [{ idx: 1 }], [{ idx: 2 }]];
  static ARIA_LABEL = 'Biotechnology lab: tap restriction enzymes on a plasmid to cut it, flip the power lever to run an agarose gel, drag a gene insert into a cut vector and seal it with DNA ligase, and turn a thermal cycler knob through 94, 55 and 72 degrees to amplify DNA.';

  static CONTROLS = [
    {
      type: 'segmented', id: 'dnaForm', label: 'DNA:', value: 'circular',
      options: [
        { value: 'circular', label: 'Circular (n cuts \u2192 n)' },
        { value: 'linear', label: 'Linear (n cuts \u2192 n+1)' },
      ],
    },
    { type: 'button', id: 'clearEnz', label: 'Reseal (0 cuts)' },
    { type: 'toggle', id: 'power', label: 'Gel power 100 V', value: false },
    {
      type: 'segmented', id: 'stickyMode', label: 'Enzymes:', value: 'same',
      options: [
        { value: 'same', label: 'Same (EcoRI + EcoRI)' },
        { value: 'diff', label: 'Different (EcoRI + SalI)' },
        { value: 'blunt', label: 'Blunt (SmaI + SmaI)' },
      ],
    },
    { type: 'button', id: 'ligateBtn', label: 'Run DNA Ligase' },
    { type: 'button', id: 'pcrRunCycle', label: 'Run 1 PCR Cycle' },
    { type: 'button', id: 'pcrJump5', label: '+4 Cycles (x16)' },
    { type: 'button', id: 'pcrReset', label: 'Reset (1 copy)' },
    {
      type: 'segmented', id: 'pcrTemp', label: 'Inspect Step:', value: 'denature',
      options: [
        { value: 'denature', label: '94\u00b0C Unzip' },
        { value: 'anneal', label: '55\u00b0C Anneal' },
        { value: 'extend', label: '72\u00b0C Taq Extend' },
      ],
    },
  ];

  constructor(container, config) {
    super(container, config);
    this._resetDigest();
    this._resetSticky();
    this._resetPcr();
    this._found = { digest: false, sticky: false, pcr: false };
    this._geo = {};
    this._hits = [];
  }

  // -- state -----------------------------------------------------------------------

  _resetDigest() {
    this.dnaForm = 'circular';
    this.activeEnzymes = [];
    this.powerOn = false;
    this.gelProg = 0;
    this.enzK = Object.fromEntries(ENZYMES.map((e) => [e, SPRING()]));
    this.enzOpen = Object.fromEntries(ENZYMES.map((e) => [e, SPRING()]));
    this.hitAt = {};
    this.lever = SPRING();
    this.leverDrag = false;
    this._digestMoving = false;
  }

  _resetSticky() {
    this.stickyMode = 'same';
    this.insert = { x: 0, y: 0 };
    this.insX = SPRING();
    this.insTarget = 0;
    this.docked = false;
    this.flush = false;
    this.sealT = 0;
    this.sealTarget = 0;
    this.pairT = 0;
    this.refuseT = -1;
    this.dragIns = false;
    this.refused = false;
    this.grab = { x: 0, y: 0 };
    this._sealMark = 0;
    this._stickyMoving = false;
  }

  _resetPcr() {
    this.pcrCycles = 0;
    this.pcrPhase = 'denature';
    this.pcrPhaseT = 0;
    this.pcrRunning = false;
    this.pcrQueue = 0;
    this.pcrSpeed = 1;
    this.pcrRunClock = 0;
    this.primersDocked = false;
    this.knobA = phaseAngle('denature');
    this.knobDrag = false;
    this.curveK = 0;
    this.poolAge = 9;
    this.poolFrom = 99;
    this._pcrMoving = false;
  }

  enter(stage) {
    const s = stage ?? 0;
    this._found = { digest: false, sticky: false, pcr: false };
    if (s === 0) this._resetDigest();
    else if (s === 1) this._resetSticky();
    else this._resetPcr();
    this._geo = {};
    this._hits = [];
    this.animateFor(900);
  }

  isControlHidden(id) {
    const s = this.stage;
    if (id === 'dnaForm' || id === 'clearEnz' || id === 'power') return s !== 0;
    if (id === 'stickyMode' || id === 'ligateBtn') return s !== 1;
    return s !== 2;
  }

  getControlValue(id) {
    if (id === 'dnaForm') return this.dnaForm;
    if (id === 'power') return this.powerOn;
    if (id === 'stickyMode') return this.stickyMode;
    if (id === 'pcrTemp') return this.pcrPhase;
    return undefined;
  }

  onControlChange(id, v) {
    if (id === 'dnaForm') {
      this.dnaForm = String(v);
      this.gelProg = 0;
    } else if (id === 'clearEnz') {
      this.activeEnzymes = [];
      this.gelProg = 0;
    } else if (id === 'power') {
      this._setPower(!!v);
    } else if (id === 'stickyMode') {
      this._resetSticky();
      this.stickyMode = String(v);
    } else if (id === 'ligateBtn') {
      this._ligate();
    } else if (id === 'pcrRunCycle') {
      this._startRun(1, 1);
    } else if (id === 'pcrJump5') {
      this._startRun(4, 3.2);
    } else if (id === 'pcrReset') {
      this._resetPcr();
    } else if (id === 'pcrTemp') {
      this._inspect(String(v));
    }
    this.requestUiUpdate?.();
  }

  // -- beat 0: digest -> gel --------------------------------------------------------

  _setPower(on) {
    if (on === this.powerOn) return;
    this.powerOn = on;
    this.animateFor(600);
  }

  _toggleEnzyme(name) {
    this.activeEnzymes = this.activeEnzymes.includes(name)
      ? this.activeEnzymes.filter((e) => e !== name)
      : [...this.activeEnzymes, name];
    this.gelProg = 0;
    this.animateFor(900);
  }

  _digestState() {
    const vec = plasmidSpec({ preset: 'pBR322', circular: this.dnaForm === 'circular' });
    const dig = digestSpec(vec, this.activeEnzymes);
    const matched = this.dnaForm === 'circular' && dig.fragmentsBp.length === 2
      && dig.fragmentsBp[0] === 3986 && dig.fragmentsBp[1] === 375;
    return { vec, dig, matched };
  }

  _updateDigest(dt) {
    let moving = false;
    for (const name of ENZYMES) {
      const on = this.activeEnzymes.includes(name);
      const k = this.enzK[name], op = this.enzOpen[name];
      const prev = k.x;
      if (springStep(k, on ? 1 : 0, dt, 'snappy')) moving = true;
      if (on && prev < 0.9 && k.x >= 0.9) this.hitAt[name] = 0;
      if (this.hitAt[name] != null && this.hitAt[name] < 9) this.hitAt[name] += dt;
      if (springStep(op, on ? 1 : 0, dt, 'smooth')) moving = true;
    }
    if (springStep(this.lever, this.powerOn ? 1 : 0, dt, 'snappy')) moving = true;
    if (this.powerOn && this.gelProg < 1) {
      this.gelProg = Math.min(1, this.gelProg + dt / 3.4);
      moving = true;
    }
    const { matched } = this._digestState();
    const found = matched && this.powerOn && this.gelProg >= 0.92;
    if (found && !this._found.digest) {
      this._found.digest = true;
      const ly = this._geo.gel?.laneY?.[1] ?? 232;
      this.celebrate(548, ly, 28);
    } else if (!matched) {
      this._found.digest = false;
    }
    this._digestMoving = moving;
  }

  // -- beat 1: sticky ends + ligase -------------------------------------------------

  _ligate() {
    const joint = this._geo.sticky?.joint ?? { x: 420, y: 254 };
    if (this.docked && this.stickyMode === 'same') {
      this.sealTarget = 1;
      this.animateFor(2200);
    } else {
      this.oops(joint.x, joint.y);
    }
  }

  _updateSticky(dt) {
    let moving = false;
    if (!this.dragIns) {
      if (springStep(this.insX, this.insTarget, dt, this.docked ? 'playful' : 'smooth')) moving = true;
      const ny = follow(this.insert.y, 0, dt, 0.12);
      if (ny !== this.insert.y) moving = true;
      this.insert.y = ny;
      this.insert.x = this.insX.x;
    }
    if (this.docked) this.pairT += dt;
    if (this.refuseT >= 0) {
      this.refuseT += dt;
      moving = true;
      if (this.refuseT > 0.9) this.refuseT = -1;
    }
    if (this.sealT !== this.sealTarget) {
      const dir = this.sealTarget > this.sealT ? 1 : -1;
      this.sealT = clamp01(this.sealT + dir * dt * 0.7);
      moving = true;
      if (dir > 0) {
        for (const [at, nx, ny] of [[0.3, 380, 226], [0.72, 468, 282]]) {
          if (this.sealT >= at && this._sealMark < at) {
            this._sealMark = at;
            this.floatText('nick sealed', nx, ny - 30, { bg: c0(this, 'gold') });
          }
        }
      } else if (this.sealT < 0.3) {
        this._sealMark = 0;
      }
      if (this.sealT >= 1 && !this._found.sticky) {
        this._found.sticky = true;
        const joint = this._geo.sticky?.joint ?? { x: 420, y: 254 };
        this.celebrate(joint.x, joint.y, 28);
      }
    }
    this._stickyMoving = moving;
  }

  _releaseInsert() {
    const dock = this._geo.sticky?.dockDx ?? 0;
    const d = Math.hypot(this.insert.x - dock, this.insert.y);
    this.docked = false;
    this.flush = false;
    this.insX.x = this.insert.x;
    this.insX.v = 0;
    if (this.stickyMode === 'same' && d < 48) {
      this.docked = true;
      this.pairT = 0;
      this.insTarget = dock;
      this.sealTarget = 0;
    } else if (this.stickyMode === 'blunt' && d < 14) {
      this.flush = true;
      this.insTarget = dock;
    } else {
      this.insTarget = this.stickyMode === 'diff' && this.refused ? Math.max(-20, this.insert.x - 90) : this.insert.x;
    }
    this.animateFor(900);
  }

  // -- beat 2: PCR thermal cycler ---------------------------------------------------

  _startRun(n, speed) {
    this.pcrQueue = n;
    this.pcrSpeed = speed;
    this.pcrRunning = true;
    this.pcrRunClock = 0;
    this.pcrPhase = 'denature';
    this.pcrPhaseT = 0;
    this.primersDocked = false;
  }

  _inspect(phase) {
    if (!PHASE_DUR[phase]) return;
    this.pcrRunning = false;
    this.pcrQueue = 0;
    if (this.pcrPhase !== phase) this.pcrPhaseT = 0;
    this.pcrPhase = phase;
  }

  _knobTo(p) {
    const kb = this._geo.pcr?.knob;
    if (!kb) return;
    const a = Math.atan2(p.y - kb.y, p.x - kb.x);
    this.knobA = a;
    let best = null, bd = Infinity;
    for (const ph of PCR_PHASES) {
      const d = Math.abs(a - ph.a), dd = Math.min(d, TAU - d);
      if (dd < bd) { bd = dd; best = ph; }
    }
    if (best && bd <= 0.85 && best.id !== this.pcrPhase) this._inspect(best.id);
  }

  _checkPcrCt() {
    const pcr = pcrSpec({ cycles: this.pcrCycles, templateCopies: 1, thresholdCopies: 1024 });
    if (pcr.crossedCt && !this._found.pcr) {
      this._found.pcr = true;
      this.celebrate(572, 250, 28);
    }
  }

  _updatePcr(dt) {
    let moving = false;
    if (this.pcrRunning) {
      this.pcrRunClock += dt * this.pcrSpeed;
      const clock = this.pcrRunClock;
      const d0 = PHASE_DUR.denature, d1 = PHASE_DUR.anneal, d2 = PHASE_DUR.extend;
      let phase, pt;
      if (clock < d0) { phase = 'denature'; pt = clock / d0; }
      else if (clock < d0 + d1) { phase = 'anneal'; pt = (clock - d0) / d1; }
      else if (clock < d0 + d1 + d2) { phase = 'extend'; pt = (clock - d0 - d1) / d2; }
      else {
        this.pcrCycles = Math.min(20, this.pcrCycles + 1);
        this.poolFrom = Math.min(10, Math.max(0, Math.pow(2, this.pcrCycles - 1) - 1));
        this.poolAge = 0;
        this.floatText(`${fmtCount(Math.pow(2, this.pcrCycles))} copies`, 249, 150, { bg: c0(this, 'good') });
        this._checkPcrCt();
        this.pcrQueue -= 1;
        if (this.pcrQueue > 0) { this.pcrRunClock = 0; phase = 'denature'; pt = 0; }
        else { this.pcrRunning = false; phase = 'extend'; pt = 1; }
      }
      if (phase !== this.pcrPhase) {
        if (phase === 'denature') this.primersDocked = false;
        this.pcrPhase = phase;
        this.requestUiUpdate?.();
      }
      this.pcrPhaseT = pt;
      if (phase === 'anneal' && pt >= 0.7) this.primersDocked = true;
      moving = true;
    } else if (this.pcrPhaseT < 1) {
      this.pcrPhaseT = Math.min(1, this.pcrPhaseT + dt * 0.8);
      if (this.pcrPhase === 'anneal' && this.pcrPhaseT >= 0.7) this.primersDocked = true;
      moving = true;
    }
    if (!this.knobDrag) {
      const before = this.knobA;
      this.knobA = follow(this.knobA, phaseAngle(this.pcrPhase), dt, 0.12);
      if (before !== this.knobA) moving = true;
    }
    this.poolAge += dt;
    if (this.curveK !== this.pcrCycles) {
      this.curveK = follow(this.curveK, this.pcrCycles, dt, 0.3);
      moving = true;
    }
    this._pcrMoving = moving;
  }

  // -- hooks ------------------------------------------------------------------------

  update(dt) {
    const s = this.stage;
    if (s === 0) this._updateDigest(dt);
    else if (s === 1) this._updateSticky(dt);
    else this._updatePcr(dt);
  }

  busy() {
    const s = this.stage;
    if (s === 0) return !!this._digestMoving;
    if (s === 1) return this.dragIns || !!this._stickyMoving;
    return !!this._pcrMoving;
  }

  pointerDown(p) {
    const s = this.stage;
    if (s === 0) {
      for (const ht of this._hits) {
        if (Math.hypot(p.x - ht.cx, p.y - ht.cy) <= 32) {
          this._toggleEnzyme(ht.enzyme);
          return true;
        }
      }
      const lv = this._geo.lever;
      if (lv && p.x >= lv.x && p.x <= lv.x + lv.w && p.y >= lv.y && p.y <= lv.y + lv.h) {
        this.leverDrag = true;
        this._setPower(!this.powerOn);
        return true;
      }
      return false;
    }
    if (s === 1) {
      const ib = this._geo.sticky?.insert;
      if (!ib || this.sealT >= 1) return false;
      if (p.x >= ib.x && p.x <= ib.x + ib.w && p.y >= ib.y && p.y <= ib.y + ib.h) {
        this.dragIns = true;
        this.docked = false;
        this.pairT = 0;
        this.refused = false;
        this.grab = { x: p.x - this.insert.x, y: p.y - this.insert.y };
        return true;
      }
      return false;
    }
    const kb = this._geo.pcr?.knob;
    if (kb && Math.hypot(p.x - kb.x, p.y - kb.y) <= kb.r + 8) {
      this.knobDrag = true;
      this._knobTo(p);
      return true;
    }
    return false;
  }

  pointerMove(p) {
    if (this.leverDrag && this.stage === 0) {
      const lv = this._geo.lever;
      if (lv) this._setPower(p.x > lv.x + lv.w / 2);
      return true;
    }
    if (this.dragIns && this.stage === 1) {
      const dock = this._geo.sticky?.dockDx ?? 0;
      this.insert.x = clamp(p.x - this.grab.x, -40, dock + 60);
      this.insert.y = clamp(p.y - this.grab.y, -80, 80);
      this.insX.x = this.insert.x;
      if (this.stickyMode === 'diff' && !this.refused && Math.hypot(this.insert.x - dock, this.insert.y) < 46) {
        this.refused = true;
        this.refuseT = 0;
        const joint = this._geo.sticky?.joint ?? { x: 420, y: 254 };
        this.oops(joint.x, joint.y);
        this.insert.x = dock - 80;
        this.grab.x = p.x - this.insert.x;
      }
      return true;
    }
    if (this.knobDrag && this.stage === 2) {
      this._knobTo(p);
      return true;
    }
    return false;
  }

  pointerUp() {
    if (this.leverDrag) {
      this.leverDrag = false;
      this.requestUiUpdate?.();
    }
    if (this.dragIns) {
      this.dragIns = false;
      this._releaseInsert();
      this.requestUiUpdate?.();
    }
    if (this.knobDrag) {
      this.knobDrag = false;
      this.requestUiUpdate?.();
    }
  }

  // -- drawing ----------------------------------------------------------------------

  draw(ctx, c, t) {
    const s = this.stage;
    if (s === 0) this.drawDigest(ctx, c, t);
    else if (s === 1) this.drawSticky(ctx, c, t);
    else this.drawPcr(ctx, c, t);
  }

  drawDigest(ctx, c, t) {
    paintBiotechBench(ctx, c, t, { benchY: BENCH_Y, seed: 5 });
    const { vec, dig, matched } = this._digestState();
    const run = matched && this.gelProg >= 0.92;
    const title = matched
      ? (run ? 'Target lane matched: 3986 + 375 bp' : 'Matched! Flip the lever to 100 V')
      : 'Cut pBR322 to match the TARGET lane';
    pill(ctx, c, title, W / 2, 30, { variant: 'outline', tone: matched ? c.good : c.accent, size: 16, display: true });

    const dockK = Object.fromEntries(ENZYMES.map((e) => [e, this.enzK[e].x]));
    const openK = Object.fromEntries(ENZYMES.map((e) => [e, this.enzOpen[e].x]));
    const map = drawPlasmidMap(ctx, c, vec, dig, { x: 16, y: 58, w: 372, h: 386 }, {
      activeEnzymes: this.activeEnzymes, t, dock: dockK, open: openK, hitAge: this.hitAt, seq: SEQ, benchY: BENCH_Y,
    });
    this._hits = map.hits;

    const gel = gelSpec({
      lanes: [
        { label: 'Ladder', ladder: true, bandsBp: [5000, 3000, 1500, 500] },
        { label: 'Yours', bandsBp: dig.fragmentsBp },
        { label: 'Target', target: true, bandsBp: [3986, 375] },
      ],
    });
    const gelGeo = drawElectrophoresisGel(ctx, c, gel, GEL_RECT, { runProgress: this.gelProg, t, powerOn: this.powerOn, match: run });
    this._geo.gel = gelGeo;
    this._geo.lever = drawPowerSupply(ctx, c, { x: 404, y: 348, w: 248, h: 88 }, {
      k: this.lever.x, on: this.powerOn, t, posts: gelGeo.posts,
    }).lever;

    const disTxt = dig.disrupted.length ? `${dig.disrupted[0].marker} inactivated!` : 'Markers intact';
    const powerTxt = this.powerOn ? `${Math.round(this.gelProg * 100)}% run` : 'Power off: flip the lever';
    chipRow(ctx, c, [
      { text: dig.expectedRule, variant: matched ? 'tint' : 'outline', tone: matched ? c.good : c.stroke },
      { text: `${dig.fragmentsBp.join(' + ')} bp`, variant: 'outline', tone: c.stroke },
      { text: disTxt, variant: dig.disrupted.length ? 'tint' : 'outline', tone: dig.disrupted.length ? c.s6 : c.stroke },
      { text: powerTxt, variant: this.powerOn ? 'tint' : 'outline', tone: this.powerOn ? c.accent : c.stroke },
    ], W / 2, H - 28, { align: 'center', size: 15, display: true });
  }

  drawSticky(ctx, c, t) {
    drawBackdrop(ctx, c, 'plain', { setting: 'lab' });
    const mode = this.stickyMode;
    const sealed = this.sealT >= 1;
    const title = mode === 'diff'
      ? 'Overhangs do not pair: AATT vs AGCT'
      : mode === 'blunt'
        ? 'Blunt ends: no overhang to hold the pieces'
        : sealed ? 'Recombinant DNA sealed' : this.docked ? 'Paired! Now run DNA ligase' : 'Drag the insert into the cut vector';
    pill(ctx, c, title, W / 2, 30, { variant: 'outline', tone: sealed || this.docked ? c.good : mode === 'diff' ? c.s6 : c.accent, size: 16, display: true });
    const refuseK = this.refuseT >= 0 ? 1 - this.refuseT / 0.9 : 0;
    const geo = drawStickyEndDock(ctx, c, { x: 18, y: 60, w: 644, h: 388 }, {
      t, mode, insertX: this.insert.x, insertY: this.insert.y, docked: this.docked,
      pairT: this.pairT, sealT: this.sealT, dragging: this.dragIns, refuse: refuseK,
    });
    this._geo.sticky = geo;
    const pairTxt = mode === 'diff' ? '0/4 bases pair' : mode === 'blunt' ? 'no overhang' : this.docked ? '4/4 paired: 8 H-bonds' : '0/4 paired';
    const hint = mode === 'diff' ? 'Try Same (EcoRI + EcoRI)'
      : mode === 'blunt' ? 'Ligase has nothing to hold'
        : sealed ? 'Ligase sealed both nicks' : this.docked ? 'Run DNA Ligase' : 'Drag the insert';
    chipRow(ctx, c, [
      { text: pairTxt, variant: this.docked || mode === 'diff' ? 'tint' : 'outline', tone: this.docked ? c.good : mode === 'diff' ? c.s6 : c.stroke },
      { text: hint, variant: 'outline', tone: c.stroke },
    ], W / 2, H - 28, { align: 'center', size: 15, display: true });
  }

  drawPcr(ctx, c, t) {
    paintBiotechBench(ctx, c, t, { benchY: BENCH_Y, seed: 9 });
    const pcr = pcrSpec({ cycles: this.pcrCycles, templateCopies: 1, thresholdCopies: 1024 });
    const copyStr = fmtCount(pcr.copies);
    const phaseTxt = {
      denature: '94 \u00b0C: hydrogen bonds break, the helix unzips',
      anneal: '55 \u00b0C: primers anneal to their complementary ends',
      extend: '72 \u00b0C: Taq extends the new strand 5\' to 3\'',
    }[this.pcrPhase];
    const title = pcr.crossedCt ? `Ct ${pcr.ctCycle} crossed: ${copyStr} copies`
      : this.pcrRunning ? `Cycle ${this.pcrCycles + 1}: ${phaseTxt}` : phaseTxt;
    pill(ctx, c, title, W / 2, 30, { variant: 'outline', tone: pcr.crossedCt ? c.good : c.accent, size: 16, display: true });
    this._geo.pcr = drawLivePcrChamber(ctx, c, {
      phase: this.pcrPhase, phaseT: this.pcrPhaseT, cycles: this.pcrCycles, copies: pcr.copies, ctCycle: pcr.ctCycle,
    }, { x: 16, y: 54, w: 648, h: BENCH_Y - 54 }, {
      t, knobAngle: this.knobA, dragging: this.knobDrag, primersDocked: this.primersDocked,
      curve: pcr.curve, curveK: this.curveK, poolAge: this.poolAge, poolFrom: this.poolFrom,
    });
    chipRow(ctx, c, [
      { text: `Cycle ${this.pcrCycles}`, variant: 'outline', tone: c.stroke },
      { text: `Copies: 2^${this.pcrCycles} = ${copyStr}`, variant: 'tint', tone: pcr.crossedCt ? c.good : c.warning },
      { text: pcr.crossedCt ? `Ct threshold crossed at cycle ${pcr.ctCycle}` : 'Turn the knob, or Run 1 PCR Cycle', variant: 'outline', tone: c.stroke },
    ], W / 2, H - 28, { align: 'center', size: 15, display: true });
  }
}

/** A palette colour by token from the scene (for floatText backgrounds). */
function c0(scene, tok) {
  return scene.colors?.[tok] ?? scene.colors?.warning;
}
