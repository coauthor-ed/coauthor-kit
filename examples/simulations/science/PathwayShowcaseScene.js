/**
 * PathwayShowcaseScene.js - Wave 4C-1 N4 full-stage 680x520 Quill SimScene showcase for the
 * SimPathway kit module: three living organelle cut-aways, each run by a step stepper and
 * a hands-on enzyme blockade.
 *
 *   Beat 0: Glycolysis in the cytosol. Glucose enters through a GLUT transporter, rides a winding
 *           track past enzyme stations whose clefts close on it, is snapped by aldolase into two
 *           3C tokens on forked tracks, and pays out ATP / NADH coins to the ledger.
 *   Beat 1: The Krebs cycle in a mitochondrion. Pyruvate arrives through a pore, acetyl-CoA docks
 *           on a waiting OAA, and the citrate token runs a ring of six stations, losing CO2 and
 *           bursting NADH / FADH2 / ATP coins.
 *   Beat 2: The Calvin cycle in a chloroplast. ATP and NADPH coins arrive from the lit grana, CO2
 *           enters, the sugar leaves through a pore. Darkness (tap the grana) starves it.
 *
 * Every beat starts at step 0 with an empty ledger (the problem state). Tap any enzyme station
 * to park a wedge in its active site: the token queues behind it (a buildup meter rises), the
 * path downstream starves and the ledger stalls; tap again to release. The host segmented
 * control follows the canvas (and drives it). celebrate() fires once per completed pathway.
 *
 * Closed resolved palette `c` only; zero hardcoded hex/rgb; ASCII-only JS.
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import {
  W, H, pill, chipRow, alpha, clamp01, inOutSine, mulberry32, drawBackdrop, drawVignette, drawMotes, MIN_PX,
} from 'simulations/base/kit/SimLook.js';
import { drawBall } from 'simulations/base/kit/SimAtom.js';
import { kick, reducedMotion } from 'simulations/base/kit/SimAnim.js';
import { pathwaySpec } from 'simulations/base/kit/SimPathwaySpec.js';
import {
  drawPathwayStage, pathwayLayout, drawPathwayCoin, pathwayCoinColor, PATHWAY_INTRO_S,
} from 'simulations/base/kit/SimPathway.js';

const PRESET_BY_BEAT = ['glycolysis', 'krebs', 'calvin'];
const RECT = { x: 8, y: 50, w: 664, h: 394 };
const LEDGER_Y = 466;
const COIN_R = 11;
const CHIP = 15;
const FOLLOW = 5.5;               // how fast the token follows the step (per second)
const head = (s) => String(s ?? '').replace(/\s*\(.*\)$/, '');

export class PathwayShowcaseScene extends SimScene {
  static VISUAL_PROFILE = 'rich';
  static SETTING = 'water';
  // CONTINUOUS: the membrane breathes, cytosol motes drift, the grana shimmer and (Calvin, lit)
  // coins keep leaving the grana: idle motion never ends, so the loop never parks.
  static CONTINUOUS = true;
  static DRAGGABLE = true;
  static BEAT_STEP_MAP = [[{ idx: 0 }], [{ idx: 1 }], [{ idx: 2 }]];
  static NOTE_STAGE = 0;
  static ARIA_LABEL = 'Living metabolic organelles: glycolysis in a cell, the Krebs cycle in a mitochondrion and the Calvin cycle in a chloroplast. Step through each reaction as metabolite tokens run past enzyme stations, watch ATP, NADH, FADH2 and NADPH coins land in the ledger, and tap any enzyme to block it and see the pathway stall upstream.';

  static CONTROLS = [
    { type: 'button', id: 'stepBack', label: 'Step -' },
    { type: 'button', id: 'stepNext', label: 'Step +' },
    { type: 'button', id: 'resetPath', label: 'Reset (Step 0)' },
    {
      type: 'segmented', id: 'inhibitor', label: 'Control:', value: 'active',
      options: [
        { value: 'active', label: 'Normal Flow' },
        { value: 'blocked', label: 'Inhibitor / Dark' },
      ],
    },
  ];

  constructor(container, config) {
    super(container, config);
    this.activeStep = 0;
    this.smoothStep = 0;
    this.wedge = -1;              // the station a wedge is parked in (-1: none)
    this.dark = false;            // Calvin: the grana are unlit
    this.buildup = 0;
    this.coins = [];
    this.fx = { flashes: [], puffs: [] };
    this.shown = {};              // ledger values as the learner sees them land
    this._chips = {};             // ledger chip icon centres, where coins land
    this._kickAt = {};
    this._fired = new Set();
    this._doneBeat = new Set();
    this._hits = [];
    this._L = null;
    this._introAt = 0;
    this._rnd = mulberry32(11);
  }

  enter(stage) {
    this.activeStep = 0;
    this.smoothStep = 0;
    this.wedge = -1;
    this.dark = false;
    this.buildup = 0;
    this.coins = [];
    this.fx = { flashes: [], puffs: [] };
    this.shown = {};
    this._fired = new Set();
    this._introAt = this.clock;
    this._rnd = mulberry32(11 + (stage < 0 ? 0 : stage) * 13);
  }

  get _idx() { return this.stage < 0 ? 0 : this.stage; }
  get _preset() { return PRESET_BY_BEAT[this._idx] ?? 'glycolysis'; }

  _spec() {
    const cfg = { preset: this._preset, activeStep: this.activeStep, inhibited: this.wedge >= 0 || this.dark };
    if (this.wedge >= 0) cfg.inhibitorStep = this.wedge;
    return pathwaySpec(cfg);
  }

  /** Krebs opens with pyruvate arriving; any step skips to the running cycle. */
  _intro() {
    if (this._preset !== 'krebs' || reducedMotion()) return 1;
    return clamp01((this.clock - this._introAt) / PATHWAY_INTRO_S);
  }

  _skipIntro() { this._introAt = -1e9; }

  noteRows() {
    const tap = this._preset === 'calvin' ? 'Tap an enzyme to block it, or tap the grana for darkness.' : 'Tap an enzyme to block it, tap again to release.';
    return [{ text: `${tap} Step + runs the next reaction.` }];
  }

  getControlValue(id) {
    if (id === 'inhibitor') return this.wedge >= 0 || this.dark ? 'blocked' : 'active';
    return undefined;
  }

  onControlChange(id, v) {
    if (id === 'stepNext') { this.activeStep = Math.min(this._spec().maxStep, (this.activeStep ?? 0) + 1); this._skipIntro(); }
    else if (id === 'stepBack') { this.activeStep = Math.max(0, (this.activeStep ?? 0) - 1); this._skipIntro(); }
    else if (id === 'resetPath') this.enter(this.stage);
    else if (id === 'inhibitor') {
      if (String(v) === 'blocked') {
        this.wedge = this._spec().inhibitorStep ?? 1;
        this.dark = this._preset === 'calvin';
      } else {
        this.wedge = -1;
        this.dark = false;
      }
    }
    this.requestUiUpdate?.();
  }

  pointerDown(p) {
    for (const h of this._hits) {
      if (Math.hypot(p.x - h.cx, p.y - h.cy) > h.r + 4) continue;
      if (h.kind === 'grana') {
        this.dark = !this.dark;
        if (this.dark) this.wedge = -1;
        this.floatText(this.dark ? 'lights off' : 'lights on', h.cx, h.cy - 80, { bg: this.dark ? this.colors.bad : this.colors.good });
      } else {
        this.wedge = this.wedge === h.index ? -1 : h.index;
        this.dark = false;
      }
      this.animateFor?.(700);
      return true;
    }
    return false;
  }

  pointerUp() {
    this.requestUiUpdate?.();     // the host segmented control follows the canvas
  }

  busy() {
    return this.coins.length > 0 || this.fx.flashes.length > 0 || this.fx.puffs.length > 0 || this._intro() < 1;
  }

  update(dt) {
    const sp = this._spec();
    const diff = sp.effectiveStep - this.smoothStep;
    this.smoothStep = Math.abs(diff) > 0.004 ? this.smoothStep + diff * Math.min(1, dt * FOLLOW) : sp.effectiveStep;

    // reaction events: inputs get swallowed as the token nears a station, outputs burst at the grip
    for (let k = 0; k < sp.steps.length; k++) {
      for (const [tag, th] of [['in', k + 0.25], ['out', k + 0.5]]) {
        const id = `${k}${tag}`;
        if (this.smoothStep >= th && !this._fired.has(id)) { this._fired.add(id); this._fire(k, tag, sp); }
        else if (this.smoothStep < th - 0.02) this._fired.delete(id);
      }
    }

    // a blocked station with the token waiting: substrate piles up
    const queued = sp.blocked && this.smoothStep > sp.effectiveStep - 0.05;
    this.buildup = queued ? Math.min(1, this.buildup + dt / 2.5) : this.buildup * Math.exp(-dt * 6);

    for (const cn of this.coins) {
      cn.age += dt;
      if (!cn.landed && cn.age >= cn.dur) { cn.landed = true; this._kickAt[cn.key] = this.clock; }
    }
    this.coins = this.coins.filter((cn) => cn.age < cn.dur + 0.05);
    for (const f of this.fx.flashes) f.age += dt;
    for (const p of this.fx.puffs) p.age += dt;
    this.fx.flashes = this.fx.flashes.filter((f) => f.age < 0.55);
    this.fx.puffs = this.fx.puffs.filter((p) => p.age < 0.75);

    // the ledger counts to its value as coins fly
    for (const k of sp.ledgerKeys) {
      const target = sp.ledger[k] ?? 0;
      this.shown[k] = (this.shown[k] ?? 0) + (target - (this.shown[k] ?? 0)) * Math.min(1, dt * 6);
    }

    // the find: the pathway completed, once, when the product actually arrives
    if (sp.complete && !this._doneBeat.has(this._idx) && this.smoothStep > sp.maxStep - 0.08) {
      this._doneBeat.add(this._idx);
      const L = this._L ?? pathwayLayout(sp, RECT);
      this.celebrate(L.celebrate.x, L.celebrate.y, 28);
    } else if (!sp.complete) {
      this._doneBeat.delete(this._idx);
    }
  }

  _fire(k, tag, sp) {
    const st = sp.steps[k];
    const L = this._L ?? pathwayLayout(sp, RECT);
    const at = L.sOf(k);
    const rnd = this._rnd;
    const chip = (key) => this._chips[key] ?? { x: W / 2, y: LEDGER_Y };
    const c = this.colors;
    let row = 0;
    const float = (text, col) => { this.floatText(text, at.x, at.y - 62 - 22 * row++, { bg: col, size: CHIP }); };
    const control = (x0, y0, x1, y1) => {
      const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, s = (rnd() < 0.5 ? -1 : 1) * (30 + rnd() * 50);
      return { x: (x0 + x1) / 2 - (dy / len) * s, y: (y0 + y1) / 2 + (dx / len) * s };
    };
    if (tag === 'in') {
      for (const inp of st.inputs) {
        const n = Math.min(inp.n, 6);
        for (let i = 0; i < n; i++) {
          const src = this._source(inp.sym, L, rnd);
          this.coins.push({ key: inp.sym, x0: src.x, y0: src.y, x1: at.x, y1: at.y, ...control(src.x, src.y, at.x, at.y), age: -i * 0.06, dur: 0.6, into: true });
        }
        float(`${inp.n} ${inp.sym} in`, pathwayCoinColor(c, inp.sym));
      }
      return;
    }
    for (const out of st.outputs) {
      const n = Math.min(out.n, 6);
      for (let i = 0; i < n; i++) {
        const to = chip(out.sym);
        this.coins.push({ key: out.sym, x0: at.x, y0: at.y, x1: to.x, y1: to.y, ...control(at.x, at.y, to.x, to.y), age: -i * 0.06, dur: 0.75, into: false, r: COIN_R });
      }
      if (sp.id === 'calvin' && out.sym === 'Glucose') {
        const to = chip('Glucose');
        this.coins[this.coins.length - 1].via = L.poreOut;
        this.coins[this.coins.length - 1].dur = 1.1;
        this.coins[this.coins.length - 1].r = 14;
        this.coins[this.coins.length - 1].x1 = to.x;
      }
      float(`+${out.n} ${out.sym}`, pathwayCoinColor(c, out.sym));
    }
    // the beat's own flourishes
    if (sp.id === 'glycolysis' && k === 2) this.fx.flashes.push({ x: at.x, y: at.y, age: 0 });
    if (sp.id === 'krebs' && st.outputs.some((o) => o.sym === 'CO2') && L.ring) {
      this.fx.puffs.push({ x: at.x, y: at.y, age: 0, a: Math.atan2(at.y - L.ring.y, at.x - L.ring.x) });
    }
  }

  /** Where an input comes from: the grana (Calvin's ATP / NADPH), a pore (CO2) or the ledger. */
  _source(sym, L, rnd) {
    if (L.grana && (sym === 'ATP' || sym === 'NADPH')) {
      const g = L.grana[Math.floor(rnd() * L.grana.length) % L.grana.length];
      return { x: g.x + 26, y: g.y + (rnd() - 0.5) * 40 };
    }
    if (sym === 'CO2' && L.poreIn) return { x: L.poreIn.x, y: L.poreIn.y };
    return this._chips[sym] ?? { x: W / 2, y: LEDGER_Y };
  }

  draw(ctx, c, t) {
    const sp = this._spec();
    const L = this._L = pathwayLayout(sp, RECT);
    const tt = reducedMotion() ? 0 : t;
    drawBackdrop(ctx, c, 'plain', { setting: 'water' });
    const drawn = drawPathwayStage(ctx, c, sp, RECT, {
      t: tt, smoothStep: this.smoothStep, wedge: this.wedge, dark: this.dark, buildup: this.buildup, intro: this._intro(), fx: this.fx,
    });
    this._hits = drawn.hits;
    drawVignette(ctx, c, 0.75);
    drawMotes(ctx, c, tt, { x: RECT.x + 24, y: RECT.y + 24, w: RECT.w - 48, h: RECT.h - 48 }, { n: 12, seed: 5 });

    // the head: title, step and the state of the pathway
    const bg = sp.blocked ? c.bad : sp.complete ? c.good : c.accent;
    pill(ctx, c, sp.title, W / 2, 30, { variant: 'outline', tone: bg, display: true, size: 16 });
    pill(ctx, c, `Step ${sp.activeStep} / ${sp.maxStep}`, W - 12, 30, { align: 'right', variant: 'outline', tone: c.stroke, size: 15, display: true });
    if (sp.blocked) pill(ctx, c, `stalled at step ${sp.inhibitorStep + 1}`, 12, 30, { align: 'left', variant: 'tint', tone: c.bad, size: MIN_PX, display: true });
    else if (sp.complete) pill(ctx, c, 'complete', 12, 30, { align: 'left', variant: 'tint', tone: c.good, size: MIN_PX, display: true });

    this._drawLedger(ctx, c, sp);
    this._drawCoins(ctx, c);
  }

  /** Coin slots along the bottom: each fills as its coins land, with a spring kick per landing. */
  _drawLedger(ctx, c, sp) {
    const items = sp.ledgerKeys.map((k) => {
      const v = Math.round(this.shown[k] ?? 0);
      const col = pathwayCoinColor(c, k);
      const age = this.clock - (this._kickAt[k] ?? -9);
      const filled = Math.abs(this.shown[k] ?? 0) > 0.05;
      return {
        text: `${k} ${v > 0 ? '+' : ''}${v}`, variant: filled ? 'tint' : 'outline', tone: filled ? col : c.stroke, size: CHIP, display: true,
        scale: age < 1 ? 1 + 0.22 * kick(age, 'playful') : 1,
        icon: (g, x, y, r) => {
          if (filled) drawBall(g, c, x, y, r, col, { rimDark: true });
          else { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.setLineDash([3, 3]); g.strokeStyle = alpha(c.stroke, 0.9); g.lineWidth = 1.5; g.stroke(); g.setLineDash([]); }
        },
      };
    });
    const boxes = chipRow(ctx, c, items, W / 2, LEDGER_Y, { align: 'center', size: CHIP });
    boxes.forEach((b, i) => { this._chips[sp.ledgerKeys[i]] = { x: b.x0 + 13 + CHIP / 2, y: b.y0 + b.h / 2 }; });
  }

  _drawCoins(ctx, c) {
    for (const cn of this.coins) {
      if (cn.age < 0) continue;
      const u = clamp01(cn.age / cn.dur);
      const e = cn.into ? inOutSine(u) : 1 - Math.pow(1 - u, 2.5);
      let x, y;
      if (cn.via) {
        // two legs: out through the pore, then on to the ledger
        if (u < 0.4) {
          const a = 1 - Math.pow(1 - u / 0.4, 2);
          ({ x, y } = bez(cn.x0, cn.y0, cn.x, cn.y, cn.via.x, cn.via.y, a));
        } else {
          ({ x, y } = bez(cn.via.x, cn.via.y, (cn.via.x + cn.x1) / 2, Math.min(cn.via.y, cn.y1) - 70, cn.x1, cn.y1, inOutSine((u - 0.4) / 0.6)));
        }
      } else {
        ({ x, y } = bez(cn.x0, cn.y0, cn.x, cn.y, cn.x1, cn.y1, e));
      }
      const fade = cn.into ? 1 : u > 0.82 ? (1 - u) / 0.18 : 1;
      drawPathwayCoin(ctx, c, x, y, (cn.r ?? COIN_R) * (cn.into ? 1 - 0.4 * e : 1), cn.key, { sx: Math.cos(cn.age * 14), alpha: fade * Math.min(1, (cn.age + 0.06) * 12) });
    }
  }
}

function bez(x0, y0, cx, cy, x1, y1, u) {
  const v = 1 - u;
  return { x: v * v * x0 + 2 * v * u * cx + u * u * x1, y: v * v * y0 + 2 * v * u * cy + u * u * y1 };
}
