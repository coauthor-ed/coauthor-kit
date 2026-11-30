/**
 * PathGardenScene - q-l07-p01, the park with a path, a tiled path and a round pond (P-140 decision problem).
 * A park L m by B m has a path w m wide all round it, inside the boundary, paved with square tiles of side
 * tile cm. A pond of radius r m sits at the centre; the rest inside the path is lawn. pi = piN / piD.
 * The decision-problem@1 plugin drives it by a plain state: applyState({ params, upTo, run, compare, play }).
 *   plan (left)     the park to scale: path ring, inner rectangle, pond; given sizes as pills on it
 *   column (right)  the working of the method being played, one pill per line ("really" pills outlined)
 *   inset (s2)      one square metre zoomed, cut into tiles (kit areaGridCanvas)
 *   ledger (bottom) the park's area split into path | inner, then path | pond | lawn; a sum past the
 *                   whole park runs over the mark, hatched
 * run.method plays THAT method; the true answer is drawn outlined (dashed) beside it. A step never shows a
 * later step's answer: the ledger and plan answers fill only up to the solved step.
 * compare (what-if) outlines that world's inner rectangle and pond in --sim-series-5-ink.
 * Structure after motion-and-forces BusJourneyScene (P-135).
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { drawBackdrop, pill, chipSize, rr, font, alpha, inkOn, darken } from 'simulations/base/kit/SimLook.js';
import { areaGridCanvas } from 'simulations/base/kit/SimGeomCanvas.js';
import { areaModel } from 'simulations/base/kit/SimGeomSpec.js';
import { reducedMotion } from 'simulations/base/kit/SimAnim.js';
import { stateKey, emitState } from 'simulations/base/SceneWorlds.js';

const SQ = String.fromCharCode(178);
const TIMES = ' ' + String.fromCharCode(215) + ' ';
const MINUS = ' ' + String.fromCharCode(8722) + ' ';
const DIV = ' ' + String.fromCharCode(247) + ' ';
const NB = String.fromCharCode(160);                 // no-break space between a number and its unit
const M2 = NB + 'm' + SQ;   // no-break space: wrap() never parts a number from its unit
const STEPS = ['start', 's1', 's2', 's3', 'end'];
const RIGHT = { s1: 'rightOuterInner', s2: 'tileM2', s3: 'innerMinusPond', end: 'innerMinusPond' };

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const r9 = (x) => (typeof x === 'number' ? Math.round(x * 1e9) / 1e9 : x);
/** Pill number format: up to 4 decimals (0.0575 stays 0.0575), trailing zeros dropped. */
const fmt = (x) => { const r = Math.round(Number(x) * 1e4) / 1e4; return String(Object.is(r, -0) ? 0 : r); };

export class PathGardenScene extends SimScene {
  static CONTINUOUS = false;
  static BEAT_STEP_MAP = [[{ idx: 0, dwellMs: null }]];
  static DRAGGABLE = false;
  static NOTE_STAGE = -1;
  static CONTROLS = [];
  static ARIA_LABEL = 'A plan of a rectangular park drawn to scale. A path runs all round it just inside the boundary, and inside the path is a smaller rectangle with a round pond at its centre; the rest of that rectangle is lawn. The given sizes sit on the plan. On the right, the working of the chosen method appears line by line. When a method is wrong, a dashed outline marked really shows the true size beside it. For the tiles, a box shows one square metre cut into tiles. A bar at the bottom splits the whole park into path, pond and lawn as each part is found; a wrong split runs past the end of the park. A what-if choice outlines that park in the what-if colour.';

  static METHODS = {
    perimW: { step: 's1' }, rightOuterInner: { step: 's1' }, once: { step: 's1' },
    cmAsM: { step: 's2' }, hundred: { step: 's2' }, tileM2: { step: 's2' },
    innerMinusPond: { step: 's3' }, bigPond: { step: 's3' }, circA: { step: 's3' }, fromOuter: { step: 's3' },
  };

  static PARAMS = { L: 28, B: 20, w: 2, r: 7, tile: 40, piN: 22, piD: 7, cmPerM: 100 };

  static UNITS = {
    outer: 'm^2', perim: 'm', twoW: 'm', iL: 'm', iB: 'm', iMin: 'm', inner: 'm^2', path: 'm^2',
    corner: 'm^2', corners: 'm^2', tileCm2: 'cm^2', cm2PerM2: 'cm^2', tileM: 'm', tileArea: 'm^2',
    perM2: 'tiles', tiles: 'tiles', d: 'm', rUsed: 'm', across: 'm', circ: 'm', pond: 'm^2', gap: 'm', lawn: 'm^2',
  };

  static LABELS = {
    outer: 'whole park', inner: 'inner rectangle', path: 'path area', tiles: 'tiles', pond: 'pond', lawn: 'lawn',
    d: 'pond across', iMin: 'inner width', gap: 'space each side',
  };

  /**
   * Pure. No method: the true park. method: what that method claims (same keys, its own world; keys the method
   * does not touch copy the truth). from: { path } runs the tiles from the learner's path (ECF); from.tiles is
   * ignored (the lawn does not use the tiles). Throws when a side or the inner rectangle is not positive.
   */
  static outcome(params = {}) {
    const p = { ...PathGardenScene.PARAMS, ...(params || {}) };
    const method = typeof p.method === 'string' ? p.method : null;
    const from = isObj(p.from) ? p.from : {};
    const n = (k) => {
      const v = Number(p[k]);
      if (!Number.isFinite(v)) throw new Error('path garden outcome: param ' + k + ' is not a number');
      return v;
    };
    const L = n('L'), B = n('B'), w = n('w'), r = n('r'), tile = n('tile'), piN = n('piN'), piD = n('piD'), cmPerM = n('cmPerM');
    if (!(L > 0) || !(B > 0) || !(w > 0) || !(r > 0) || !(tile > 0) || !(piN > 0) || !(piD > 0) || !(cmPerM > 0)) throw new Error('path garden outcome: sizes must be positive');
    if (method && !PathGardenScene.METHODS[method]) throw new Error('path garden outcome: unknown method ' + method);
    const fin = (k) => (from[k] !== null && from[k] !== '' && from[k] !== undefined && Number.isFinite(Number(from[k])) ? Number(from[k]) : null);

    const t = {};
    t.outer = L * B; t.perim = 2 * (L + B); t.twoW = 2 * w;
    t.iL = L - 2 * w; t.iB = B - 2 * w;
    if (!(t.iL > 0) || !(t.iB > 0)) throw new Error('path garden outcome: the path leaves no inner rectangle');
    t.iMin = Math.min(t.iL, t.iB);
    t.inner = t.iL * t.iB;
    t.path = t.outer - t.inner;
    const fp = fin('path');
    if (fp != null) t.path = fp;
    t.corner = w * w; t.corners = 4 * t.corner;
    t.tileCm2 = tile * tile; t.cm2PerM2 = cmPerM * cmPerM;
    t.tileM = tile / cmPerM; t.tileArea = t.tileM * t.tileM;
    t.perM2 = t.cm2PerM2 / t.tileCm2;
    t.tiles = (t.path * t.cm2PerM2) / t.tileCm2;            // exact: never path / 0.16
    t.d = 2 * r; t.rUsed = r; t.across = 2 * t.rUsed;
    t.circ = (2 * piN * r) / piD;
    t.pond = (piN * r * r) / piD;
    t.fits = t.d <= t.iMin + 1e-9;
    t.touches = t.fits && Math.abs(t.d - t.iMin) < 1e-9 ? true : null;
    t.gap = t.fits ? (t.iMin - t.d) / 2 : null;
    t.lawn = t.fits ? t.inner - t.pond : null;

    const c = { ...t };
    if (method === 'perimW') c.path = t.perim * w;                                   // strips, corners twice
    else if (method === 'once') {                                                    // takes w off each side once
      c.iL = L - w; c.iB = B - w; c.inner = c.iL * c.iB; c.path = t.outer - c.inner;
      if (fp != null) c.path = fp;
    } else if (method === 'cmAsM') {                                                 // the cm number taken as m
      c.tileArea = t.tileCm2; c.tileM = tile; c.tiles = t.path / t.tileCm2;
    } else if (method === 'hundred') {                                               // divides cm^2 by 100 once
      c.tileArea = t.tileCm2 / cmPerM; c.tileM = Math.sqrt(c.tileArea); c.tiles = t.path / c.tileArea;
    } else if (method === 'bigPond') {                                               // the diameter used as r
      c.rUsed = t.d; c.across = 2 * t.d; c.pond = (piN * t.d * t.d) / piD;
      c.lawn = c.pond <= t.inner ? t.inner - c.pond : null;
    } else if (method === 'circA') {                                                 // the edge taken as area
      c.pond = t.circ; c.lawn = t.inner - t.circ;
    } else if (method === 'fromOuter') {                                             // the path counted as lawn
      c.lawn = t.outer - t.pond;
    }
    const out = {};
    for (const k of Object.keys(c)) out[k] = r9(c[k]);
    return out;
  }

  constructor(container, config) {
    super(container, config);
    this._pgView = buildView(null);
    this._pgT = this._pgView.dur;
    this._pgKey = null;
    this._pgSent = true;
    this._pgLay = null;
  }

  /** Deterministic: the frame after applyState(S) depends on S only. */
  applyState(state) {
    const v = buildView(state);
    this._pgView = v;
    const play = !!state?.play && !reducedMotion() && v.dur > 0;
    this._pgT = play ? 0 : v.dur;
    this._pgKey = stateKey(state || {});
    this._pgSent = false;
    if (!play) this._pgSettle();
    this.animateFor?.(play ? v.dur * 1000 + 600 : 400);
  }

  busy() { return !!this._pgView && this._pgT < this._pgView.dur; }

  /** The ledger's lawn segment (else the park centre), in scene units, for the plugin's celebrate ring. */
  heroPoint() {
    const l = this._pgLay;
    if (l && l.lawnX != null) return { x: l.lawnX, y: l.barY + l.barH / 2 };
    const v = this._pgView;
    if (l && v) return { x: l.x0 + (v.P.L * l.S) / 2, y: l.y0 + (v.P.B * l.S) / 2 };
    return { x: 220, y: 236 };
  }

  update(d) {
    if (!this._pgView || this._pgT >= this._pgView.dur) return;
    this._pgT = Math.min(this._pgView.dur, this._pgT + d);
    if (this._pgT >= this._pgView.dur) this._pgSettle();
  }

  _pgSettle() {
    if (this._pgSent || this._pgKey == null) return;
    this._pgSent = true;
    emitState(this, this._pgKey);
  }

  // -- drawing ---------------------------------------------------------------------------

  /** Layout for this screen: landscape (1280) or narrow (portrait / phone, the 680 frame shown at about 390). */
  _pgLayout(v) {
    const shownW = this._canvas?.clientWidth || 680;
    const narrow = !!this.portrait || shownW < 460;
    const s2 = v.shown === 's2';
    const { L, B } = v.P;
    // scene px so the SHOWN text is >= 13 px: 13.5 x 680 / shown width
    const need = Math.ceil((13.5 * 680) / Math.max(200, shownW));
    if (narrow) {
      const px = Math.min(30, Math.max(24, need));
      const empty = !pillsFor(v).length && !s2;
      // no working yet (start, answering): the plan alone, centred and a little larger
      const S = empty ? Math.min(14, 560 / L, 250 / B) : Math.min(12, 336 / L, 240 / B);
      const x0 = empty ? Math.round((680 - L * S) / 2) : 16, y0 = 64;
      return { narrow, px, lab: px - 1, S, x0, y0, planR: empty ? 680 : 356, planB: 412, circY: 22,
        col: { x: 368, w: 304, y0: 24, lim: 410 }, inset: { x: 240, y: y0 + B * S + 8, s: 96 },
        bar: { x: 16, w: 648, y: 420, h: 26, rows: [474, 502] }, s2 };
    }
    const px = Math.min(22, Math.max(16, need));
    const S = Math.min(14, 392 / L, 280 / B);
    return { narrow, px, lab: px, S, x0: 24, y0: 96, planR: 428, planB: 432, circY: 14,
      col: { x: 436, w: 228, y0: s2 ? 200 : 24, lim: 426 }, inset: { x: 452, y: 24, s: 160 },
      bar: { x: 24, w: 632, y: 436, h: 22, rows: [483, 507] }, s2 };
  }

  draw(ctx, c) {
    const v = this._pgView;
    const u = v.dur > 0 ? Math.min(1, this._pgT / v.dur) : 1;
    const done = u >= 1;
    const Ly = this._pgLayout(v);
    this._pgLay = Ly;
    drawBackdrop(ctx, c, 'dots');
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, Ly.planR, Ly.planB); ctx.clip();
    this._pgPlan(ctx, c, v, Ly, u);
    this._pgMethod(ctx, c, v, Ly, u, done);
    if (v.cmp) this._pgCompare(ctx, c, v, Ly);
    ctx.restore();
    this._pgGiven(ctx, c, v, Ly);
    this._pgStrip(ctx, c, v, Ly, u, done);
    if (v.shown === 's2') this._pgInset(ctx, c, v, Ly);
    this._pgColumn(ctx, c, v, Ly, u);
    this._pgLedger(ctx, c, v, Ly, done ? 1 : Math.max(0, (u - 0.6) / 0.4));
  }

  /** The park to scale: path ring, inner rectangle (lawn tone), pond. Solved parts fill stronger. */
  _pgPlan(ctx, c, v, Ly, u) {
    const { P, truth: t } = v, { S, x0, y0 } = Ly;
    const W = P.L * S, H = P.B * S;
    let w = P.w * S;
    if (v.draw === 'rightOuterInner' && v.method) w *= u;        // the inner rectangle shrinks in from every edge
    const pathDone = v.solved >= 1 || (v.draw === 'rightOuterInner' && u >= 1);
    ctx.fillStyle = alpha(c.s2, pathDone ? 0.55 : 0.28);
    ctx.fillRect(x0, y0, W, H);
    ctx.fillStyle = c.bgSurface;
    ctx.fillRect(x0 + w, y0 + w, W - 2 * w, H - 2 * w);
    const lawnDone = v.solved >= 3 && t.fits && !(v.method && v.mstep !== 's3');
    ctx.fillStyle = alpha(c.s3, lawnDone ? 0.5 : 0.16);
    ctx.fillRect(x0 + w, y0 + w, W - 2 * w, H - 2 * w);
    ctx.lineWidth = 1.5; ctx.strokeStyle = alpha(c.label, 0.55);
    ctx.strokeRect(x0 + w, y0 + w, W - 2 * w, H - 2 * w);
    ctx.lineWidth = 2.5; ctx.strokeStyle = c.stroke;
    ctx.strokeRect(x0, y0, W, H);
    // pond (the true one), at the centre
    const cx = x0 + W / 2, cy = y0 + H / 2;
    let rp = P.r * S;
    if (v.draw === 'innerMinusPond' && v.method) rp *= Math.min(1, 0.2 + u);
    ctx.beginPath(); ctx.arc(cx, cy, rp, 0, Math.PI * 2);
    ctx.fillStyle = alpha(c.s7, 0.6); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = darken(c.s7, 0.25); ctx.stroke();
  }

  /** The chosen method's drawing (no method: the true drawing of the shown step, settled). */
  _pgMethod(ctx, c, v, Ly, u, done) {
    const { P, truth: t, claim: cl } = v, { S, x0, y0 } = Ly;
    const W = P.L * S, H = P.B * S, w = P.w * S, cx = x0 + W / 2, cy = y0 + H / 2;
    const ring = () => { ctx.beginPath(); ctx.rect(x0, y0, W, H); ctx.rect(x0 + w, y0 + w, W - 2 * w, H - 2 * w); };
    const dashedRing = () => { dashRect(ctx, c.label, x0, y0, W, H); dashRect(ctx, c.label, x0 + w, y0 + w, W - 2 * w, H - 2 * w); };
    switch (v.draw) {
      case 'perimW': {
        // four full-side strips slide in; the four corner squares are covered twice
        const off = (1 - u) * w * 1.5, a = Math.min(1, u * 1.4);
        const strips = [[x0, y0 - off, W, w], [x0, y0 + H - w + off, W, w], [x0 - off, y0, w, H], [x0 + W - w + off, y0, w, H]];
        ctx.save(); ctx.globalAlpha = a;
        for (const [x, y, sw, sh] of strips) {
          ctx.fillStyle = alpha(c.s2, 0.45); ctx.fillRect(x, y, sw, sh);
          ctx.lineWidth = 1.5; ctx.strokeStyle = darken(c.s2, 0.3); ctx.strokeRect(x, y, sw, sh);
        }
        ctx.restore();
        if (u > 0.7) {
          for (const [x, y] of [[x0, y0], [x0 + W - w, y0], [x0, y0 + H - w], [x0 + W - w, y0 + H - w]]) {
            ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, w); ctx.clip();
            ctx.fillStyle = alpha(c.bad, 0.3); ctx.fillRect(x, y, w, w); hatch(ctx, c.bad, x, y, w, w, 6); ctx.restore();
            ctx.lineWidth = 2; ctx.strokeStyle = c.bad; ctx.strokeRect(x, y, w, w);
          }
        }
        if (done) dashedRing();
        break;
      }
      case 'once': {
        // the claimed inner rectangle grows from the top-left inner corner and covers the path on two sides
        const iw = cl.iL * S * u, ih = cl.iB * S * u, ix = x0 + w, iy = y0 + w;
        ctx.fillStyle = alpha(c.s3, 0.3); ctx.fillRect(ix, iy, iw, ih);
        ctx.save(); ctx.beginPath(); ctx.rect(ix, iy, iw, ih); ctx.clip();
        ctx.beginPath(); ctx.rect(0, 0, 680, 520); ctx.rect(x0 + w, y0 + w, W - 2 * w, H - 2 * w); ctx.clip('evenodd');
        ctx.fillStyle = alpha(c.bad, 0.3); ctx.fillRect(ix, iy, iw, ih); hatch(ctx, c.bad, ix, iy, iw, ih, 7);
        ctx.restore();
        ctx.lineWidth = 2.5; ctx.strokeStyle = c.bad; ctx.strokeRect(ix, iy, iw, ih);
        if (done) dashRect(ctx, c.label, x0 + w, y0 + w, W - 2 * w, H - 2 * w);
        break;
      }
      case 'tileM2': {
        // tiles laid along the path ring, left to right
        const tp = t.tileM * S;
        ctx.save(); ring(); ctx.clip('evenodd');
        ctx.beginPath(); ctx.rect(x0, y0, W * u, H); ctx.clip();
        ctx.fillStyle = alpha(c.s2, 0.75); ctx.fillRect(x0, y0, W, H);
        if (tp >= 3) {
          ctx.beginPath();
          for (let x = x0; x <= x0 + W + 0.5; x += tp) { ctx.moveTo(x, y0); ctx.lineTo(x, y0 + H); }
          for (let y = y0; y <= y0 + H + 0.5; y += tp) { ctx.moveTo(x0, y); ctx.lineTo(x0 + W, y); }
          ctx.lineWidth = 1; ctx.strokeStyle = darken(c.s2, 0.45); ctx.stroke();
        }
        ctx.restore();
        break;
      }
      case 'cmAsM': {
        // the claimed tile: tile metres on a side, from the park's top-left corner (clipped by the plan box)
        const sd = cl.tileM * S * u;
        ctx.fillStyle = alpha(c.bad, 0.12); ctx.fillRect(x0, y0, sd, sd);
        dashRect(ctx, c.bad, x0, y0, sd, sd, 3);
        break;
      }
      case 'hundred': {
        // the claimed tile on the top path, left of the L pill: sticks out of the path where it is wider
        const sd = cl.tileM * S * Math.min(1, 0.3 + u), tx = x0 + W * 0.25 - sd / 2, ty = y0 + w / 2 - sd / 2;
        ctx.fillStyle = alpha(c.s2, 0.55); ctx.fillRect(tx, ty, sd, sd);
        ctx.save(); ctx.beginPath(); ctx.rect(tx, ty, sd, sd); ctx.clip();
        ctx.beginPath(); ctx.rect(0, 0, 680, 520); ring(); ctx.clip('evenodd');
        ctx.fillStyle = alpha(c.bad, 0.3); ctx.fillRect(tx, ty, sd, sd); hatch(ctx, c.bad, tx, ty, sd, sd, 6);
        ctx.restore();
        ctx.lineWidth = 2.5; ctx.strokeStyle = c.bad; ctx.strokeRect(tx, ty, sd, sd);
        break;
      }
      case 'innerMinusPond': {
        if (!t.fits) {
          // the pond runs over the path: that part hatched
          ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, P.r * S, 0, Math.PI * 2); ctx.clip();
          ring(); ctx.clip('evenodd');
          ctx.fillStyle = alpha(c.bad, 0.35); ctx.fillRect(x0, y0, W, H); hatch(ctx, c.bad, x0, y0, W, H, 7);
          ctx.restore();
        } else if (done) {
          ctx.save(); ctx.beginPath(); ctx.rect(x0 + w, y0 + w, W - 2 * w, H - 2 * w); ctx.arc(cx, cy, P.r * S, 0, Math.PI * 2); ctx.clip('evenodd');
          ctx.fillStyle = alpha(c.s3, 0.55); ctx.fillRect(x0, y0, W, H); ctx.restore();
        }
        // the pond across and the inner width, both lengths
        if (done) {
          ctx.lineWidth = 2; ctx.strokeStyle = c.s1; ctx.setLineDash([5, 4]);
          ctx.beginPath(); ctx.moveTo(cx - P.r * S, cy); ctx.lineTo(cx + P.r * S, cy); ctx.stroke(); ctx.setLineDash([]);
        }
        break;
      }
      case 'bigPond': {
        const rr2 = cl.rUsed * S * Math.min(1, 0.4 + u);
        ctx.beginPath(); ctx.arc(cx, cy, rr2, 0, Math.PI * 2);
        ctx.fillStyle = alpha(c.bad, 0.12); ctx.fill();
        ctx.setLineDash([8, 5]); ctx.lineWidth = 3; ctx.strokeStyle = c.bad; ctx.stroke(); ctx.setLineDash([]);
        if (done) { ctx.beginPath(); ctx.arc(cx, cy, P.r * S, 0, Math.PI * 2); ctx.setLineDash([6, 4]); ctx.lineWidth = 2; ctx.strokeStyle = c.label; ctx.stroke(); ctx.setLineDash([]); }
        break;
      }
      case 'circA': {
        // the pond's edge unrolls into a straight bar under the plan: a length, no area
        const rp = P.r * S, a0 = -Math.PI / 2;
        ctx.lineWidth = 5; ctx.strokeStyle = c.bad; ctx.lineCap = 'round';
        if (u < 1) { ctx.beginPath(); ctx.arc(cx, cy, rp, a0 + u * Math.PI * 2, a0 + Math.PI * 2); ctx.stroke(); }
        const bl = circBar(v, Ly) * u, by = y0 + H + Ly.circY;
        if (bl > 0) { ctx.beginPath(); ctx.moveTo(x0, by); ctx.lineTo(x0 + bl, by); ctx.stroke(); }
        ctx.lineCap = 'butt';
        break;
      }
      case 'fromOuter': {
        // the lawn spread over the whole park, path ring too
        ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, W * u, H); ctx.clip();
        ctx.beginPath(); ctx.rect(x0, y0, W, H); ctx.arc(cx, cy, P.r * S, 0, Math.PI * 2); ctx.clip('evenodd');
        ctx.fillStyle = alpha(c.s3, 0.5); ctx.fillRect(x0, y0, W, H);
        ring(); ctx.clip('evenodd');
        hatch(ctx, c.bad, x0, y0, W, H, 8);
        ctx.restore();
        if (done) dashRect(ctx, c.label, x0 + w, y0 + w, W - 2 * w, H - 2 * w);
        break;
      }
      default: break;
    }
  }

  /** What-if. Lever world: the scene already draws that world; the GIVEN park's inner rectangle and pond are a
   *  dashed ghost (no numbers). Another option: its claim outlined in the what-if colour. */
  _pgCompare(ctx, c, v, Ly) {
    const { S, x0, y0 } = Ly, cm = v.cmp;
    ctx.save(); ctx.lineWidth = 2; ctx.setLineDash([7, 5]);
    if (v.ghost) {
      const Pg = v.ghost.P, tg = v.ghost.t, cx = x0 + (Pg.L * S) / 2, cy = y0 + (Pg.B * S) / 2;
      ctx.strokeStyle = alpha(c.label, 0.8);
      if (v.changed.L || v.changed.B) ctx.strokeRect(x0, y0, Pg.L * S, Pg.B * S);
      ctx.strokeRect(x0 + Pg.w * S, y0 + Pg.w * S, tg.iL * S, tg.iB * S);
      ctx.beginPath(); ctx.arc(cx, cy, Pg.r * S, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      return;
    }
    const Pc = cm.P, tc = cm.t, W = Pc.L * S, H = Pc.B * S, cx = x0 + W / 2, cy = y0 + H / 2;
    ctx.strokeStyle = c.s5ink; ctx.lineWidth = 3; ctx.setLineDash([9, 5]);
    if (cm.step === 's1') {
      ctx.strokeRect(x0 + Pc.w * S, y0 + Pc.w * S, tc.iL * S, tc.iB * S);
    } else if (cm.step === 's2') {
      const sd = tc.tileM * S; ctx.strokeRect(x0 + W * 0.25 - sd / 2, y0 + (Pc.w * S) / 2 - sd / 2, sd, sd);
    } else {
      ctx.beginPath(); ctx.arc(cx, cy, tc.rUsed * S, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  /** Given sizes on the plan: L above, B on the left edge, w on the top path band, r by the pond, the tile below.
   *  A what-if lever's changed size is coloured the what-if colour. Records the row under the plan in Ly.row. */
  _pgGiven(ctx, c, v, Ly) {
    const { P } = v, { S, x0, y0, lab } = Ly;
    const W = P.L * S, H = P.B * S, w = P.w * S, cx = x0 + W / 2, cy = y0 + H / 2;
    const h = chipSize(ctx, c, 'M', lab).h;
    const bgOf = (k, base) => (v.changed && v.changed[k] ? c.s5ink : base);
    pill(ctx, c, P.L + NB + 'm', cx, y0 - h / 2 - 8, { bg: bgOf('L', c.s1), size: lab });
    const bw = chipSize(ctx, c, P.B + NB + 'm', lab).w;
    pill(ctx, c, P.B + NB + 'm', Math.max(4, x0 - bw / 2), cy, { bg: bgOf('B', c.s1), size: lab, align: 'left' });
    // w: a dimension tick (end caps) across the top path near the right corner, its pill on the path band left of it
    const wx = x0 + W - w - 10;
    ctx.lineWidth = 2.5; ctx.strokeStyle = c.s1ink;
    ctx.beginPath(); ctx.moveTo(wx, y0); ctx.lineTo(wx, y0 + w);
    ctx.moveTo(wx - 5, y0); ctx.lineTo(wx + 5, y0); ctx.moveTo(wx - 5, y0 + w); ctx.lineTo(wx + 5, y0 + w); ctx.stroke();
    const wt = 'path ' + P.w + NB + 'm', ww = chipSize(ctx, c, wt, lab).w;
    pill(ctx, c, wt, wx - 7 - ww, y0 + w / 2, { bg: bgOf('w', c.s1), size: lab, align: 'left' });
    // r on a radius line; a pill wider than the radius goes outside the pond on a leader line
    const rp = P.r * S, rt = 'r = ' + P.r + NB + 'm', rw = chipSize(ctx, c, rt, lab).w;
    ctx.lineWidth = 2.5; ctx.strokeStyle = c.s1ink;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + rp, cy); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2); ctx.fillStyle = c.s1ink; ctx.fill();
    const rbg = bgOf('r', c.s1), innerR = x0 + W - w - 4;
    if (rw <= rp) {
      pill(ctx, c, rt, cx + rp / 2, cy - h / 2 - 6, { bg: rbg, size: lab });
    } else if (cx + rp + 12 + rw <= innerR) {
      ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(cx + rp, cy); ctx.lineTo(cx + rp + 12, cy); ctx.stroke();
      pill(ctx, c, rt, cx + rp + 12, cy, { bg: rbg, size: lab, align: 'left' });
    } else {
      const ex = cx + rp * 0.71, ey = cy + rp * 0.71;
      const lx = Math.min(innerR - rw, ex + 12), ly = ey + h / 2 + 8;
      ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(lx + 6, ly - h / 2); ctx.stroke();
      pill(ctx, c, rt, lx, ly, { bg: rbg, size: lab, align: 'left' });
    }
    // one tile (a 12 px swatch at least) beside its size (the circumference bar takes that row while it plays)
    if (v.draw !== 'circA') {
      const tp = Math.max(12, (P.tile / P.cmPerM) * S), ty = y0 + H + h / 2 + 10;
      ctx.fillStyle = c.s2; ctx.fillRect(x0, ty - tp / 2, tp, tp);
      ctx.lineWidth = 1; ctx.strokeStyle = darken(c.s2, 0.4); ctx.strokeRect(x0, ty - tp / 2, tp, tp);
      const tt = 'tile ' + P.tile + NB + 'cm';
      pill(ctx, c, tt, x0 + tp + 6, ty, { bg: bgOf('tile', c.s2), size: lab, align: 'left' });
      Ly.row = { y: ty, right: x0 + tp + 6 + chipSize(ctx, c, tt, lab).w, h };
    } else {
      const bl = circBar(v, Ly), by = y0 + H + Ly.circY;
      const ct = fmt(v.truth.circ) + NB + 'm: a length', cw = chipSize(ctx, c, ct, lab).w, ccx = x0 + Math.min(bl, 260) / 2 + 40;
      pill(ctx, c, ct, ccx, by + h / 2 + 6, { bg: c.bad, size: lab });
      Ly.row = { y: by + h / 2 + 6, right: ccx + cw / 2, h };
    }
  }

  /** The tile count chip, in its own place under the plan (next row on a phone, beside the tile at 1280):
   *  once the tiles are solved, or while a tiles method plays. */
  _pgStrip(ctx, c, v, Ly, u, done) {
    const { truth: t, claim: cl } = v, { x0, lab } = Ly;
    const s2play = v.method && v.mstep === 's2';
    if (!s2play && v.solved < 2) return;
    const n = s2play ? cl.tiles : t.tiles;
    const shownN = s2play && v.method === 'tileM2' && !done ? Math.round(n * u) : n;
    if (s2play && v.method !== 'tileM2' && u < 0.6) return;
    const bg = s2play && v.wrong ? c.bad : c.s2;
    const row = Ly.row || { y: Ly.y0 + v.P.B * Ly.S + 30, right: x0, h: 34 };
    if (Ly.narrow) pill(ctx, c, fmt(shownN) + NB + 'tiles', x0, row.y + row.h + 8, { bg, size: lab, align: 'left' });
    else pill(ctx, c, fmt(shownN) + NB + 'tiles', row.right + 16, row.y, { bg, size: lab, align: 'left' });
  }

  /** One square metre zoomed and cut into tiles (kit area grid); outlined "really" when a wrong method plays. */
  _pgInset(ctx, c, v, Ly) {
    const { P } = v, { x, y, s } = Ly.inset;
    rr(ctx, x, y, s, s, 12); ctx.fillStyle = c.raised; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = c.stroke; ctx.stroke();
    const n = Math.floor(P.cmPerM / P.tile + 1e-9), restCm = P.cmPerM - n * P.tile;
    const cols = [];
    for (let i = 0; i < n; i++) cols.push(P.tile / P.cmPerM);
    if (restCm > 1e-9) cols.push(restCm / P.cmPerM);
    const pad = Ly.narrow ? 6 : 8;
    if (cols.length && cols.length <= 12) areaGridCanvas(ctx, c, { x: x + pad, y: y + pad, w: s - 2 * pad, h: s - 2 * pad }, areaModel({ cols, rows: cols }), { tones: [[2]] });
    if (v.wrong) dashRect(ctx, c.label, x - 4, y - 4, s + 8, s + 8, 2);
  }

  /** The working column: one pill per line, wrapped to the column; "really" pills dropped first when it is full. */
  _pgColumn(ctx, c, v, Ly, u) {
    let items = pillsFor(v);
    if (!items.length) return;
    const size = Ly.px, { x, w: cw, lim } = Ly.col;
    const y0 = Ly.col.y0;
    const pad = chipSize(ctx, c, '', size);
    const lineH = size + 5, gap = 10;
    ctx.save(); ctx.font = font(c, 800, size);
    for (const it of items) { it.lines = wrap(ctx, it.t, cw - pad.w); it.h = (it.lines.length - 1) * lineH + pad.h; }
    ctx.restore();
    const total = (list) => list.reduce((s, it) => s + it.h + gap, 0);
    while (items.length > 1 && total(items) > lim - y0) {
      const low = Math.min(...items.map((it) => it.prio));
      let i = -1;
      for (let j = items.length - 1; j >= 0; j--) if (items[j].prio === low) { i = j; break; }
      items = items.filter((_, j) => j !== i);
    }
    let y = y0;
    const n = items.length, playing = v.dur > 0 && u < 1;
    items.forEach((it, i) => {
      const a = playing ? Math.max(0, Math.min(1, (u - (0.3 + (0.6 * i) / n)) / 0.1)) : 1;
      if (a > 0) drawBox(ctx, c, it, x, y, size, lineH, pad, a);
      y += it.h + gap;
    });
  }

  /** The ledger bar: the park's area split by the solved steps (or the method's split, the true one dashed under it). */
  _pgLedger(ctx, c, v, Ly, a) {
    const { truth: t } = v, bar = Ly.bar;
    const L = ledgerOf(v, c);
    const sum = L.segs.reduce((s, q) => s + q.val, 0);
    const tsum = L.trueSegs ? L.trueSegs.reduce((s, q) => s + q.val, 0) : 0;
    const k = bar.w / Math.max(t.outer, sum, tsum);
    ctx.save(); ctx.globalAlpha *= a;
    let x = bar.x;
    const labels = [];
    Ly.lawnX = null; Ly.barY = bar.y; Ly.barH = bar.h;
    for (const q of L.segs) {
      const sw = q.val * k;
      if (q.hair) {
        ctx.fillStyle = q.col; ctx.fillRect(x - 1.5, bar.y - 4, 3, bar.h + 8);
      } else {
        ctx.fillStyle = q.col; ctx.fillRect(x, bar.y, sw, bar.h);
        ctx.lineWidth = 1.5; ctx.strokeStyle = darken(q.col, 0.3); ctx.strokeRect(x, bar.y, sw, bar.h);
      }
      if (q.key === 'lawn') Ly.lawnX = x + sw / 2;
      labels.push({ t: q.label, x: x + sw / 2 });
      x += sw;
    }
    if (sum > t.outer + 1e-9) {
      // the claimed split runs past the whole park: the extra hatched
      const xo = bar.x + t.outer * k, xe = bar.x + sum * k;
      ctx.save(); ctx.beginPath(); ctx.rect(xo, bar.y, xe - xo, bar.h); ctx.clip();
      ctx.fillStyle = alpha(c.bad, 0.35); ctx.fillRect(xo, bar.y, xe - xo, bar.h); hatch(ctx, c.bad, xo, bar.y, xe - xo, bar.h, 7);
      ctx.restore();
      labels.push({ t: '+' + fmt(sum - t.outer) + M2 + ' more than the park' + (v.method === 'fromOuter' ? ' (path twice)' : ''), x: (xo + xe) / 2, bad: true });
    }
    if (L.trueSegs) {
      let tx = bar.x;
      for (const q of L.trueSegs) { dashRect(ctx, c.label, tx, bar.y + bar.h + 5, q.val * k, 7, 1.5); tx += q.val * k; }
    }
    // the whole park mark
    const xm = bar.x + t.outer * k;
    ctx.lineWidth = 2.5; ctx.strokeStyle = c.label;
    ctx.beginPath(); ctx.moveTo(xm, bar.y - 7); ctx.lineTo(xm, bar.y + bar.h + 14); ctx.stroke();
    // labels on two rows, in x order, no overlaps, inside the frame
    ctx.font = font(c, 800, Ly.lab); ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    const ends = [-1e9, -1e9];
    labels.sort((p, q) => p.x - q.x);
    for (const lb of labels) {
      const tw = ctx.measureText(lb.t).width;
      let l = Math.max(6, Math.min(674 - tw, lb.x - tw / 2));
      let row = l >= ends[0] + 12 ? 0 : 1;
      if (row === 1 && l < ends[1] + 12) l = Math.min(674 - tw, ends[1] + 12);
      ends[row] = l + tw;
      ctx.fillStyle = lb.bad ? c.bad : c.label;
      ctx.fillText(lb.t, l, bar.rows[row]);
    }
    ctx.restore();
  }
}

/** The ledger segments for a view: values, colours, labels (answers only for solved or played steps). */
function ledgerOf(v, c) {
  const { truth: t, claim: cl, method, mstep, solved } = v;
  const seg = (key, val, col, name) => ({ key, val, col, label: name + ' ' + fmt(val) + M2 });
  const split2 = (o) => [seg('path', o.path, c.s2, 'path'), seg('inner', o.inner, c.raised, 'inner')];
  const split3 = (o, m) => {
    if (o.lawn == null && m !== 'bigPond') return [seg('path', o.path, c.s2, 'path'), { ...seg('inner', o.inner, c.raised, 'inner'), label: 'inner ' + fmt(o.inner) + M2 + ': the pond does not fit' }];
    const out = [seg('path', o.path, c.s2, 'path')];
    if (m === 'circA') out.push({ key: 'pond', val: 0, col: c.bad, hair: true, label: fmt(o.pond) + ' m is not an area' });
    else out.push(seg('pond', o.pond, c.s7, 'pond'));
    if (o.lawn != null) out.push(seg('lawn', o.lawn, c.s3, 'lawn'));
    return out;
  };
  if (method && mstep === 's1') return { segs: split2(cl), trueSegs: v.wrong ? split2(t) : null };
  if ((method && mstep === 's3') || (!method && solved >= 3)) return { segs: split3(method ? cl : t, method), trueSegs: v.wrong ? split3(t, null) : null };
  if (solved >= 1) return { segs: split2(t), trueSegs: null };
  return { segs: [{ key: 'outer', val: t.outer, col: c.raised, label: 'whole park ' + v.P.L + TIMES + v.P.B + ' = ' + fmt(t.outer) + M2 }], trueSegs: null };
}

/** The working lines for a view, in order: { t, k: colour role, prio (lowest dropped first) }. */
function pillsFor(v) {
  const { P, truth: t, claim: c, draw } = v;
  const out = [];
  const add = (text, k, prio = 2) => out.push({ t: text, k, prio });
  const m = (x) => fmt(x) + M2;
  const pi = P.piN + '/' + P.piD;
  if (v.cmp) {
    const cm = v.cmp, tc = cm.t;
    const lawnTxt = (o) => (o.lawn == null ? (cm.method === 'bigPond' ? 'pond ' + m(o.pond) : 'the pond does not fit') : 'lawn ' + m(o.lawn) + (o.touches ? ', the pond touches the path' : ''));
    // a lever world: the column re-works the shown step in that world, so only the EARLIER steps get a summary
    const steps = !cm.method ? (v.shown === 'end' ? ['s1', 's2'] : []) : [cm.step === 'end' ? 's3' : cm.step];
    for (const s of steps) add('what if: ' + (s === 's1' ? 'path ' + m(tc.path) : s === 's2' ? fmt(tc.tiles) + ' tiles' : lawnTxt(tc)), 'cmp', 9);
  }
  switch (draw) {
    case 'perimW':
      add('perimeter 2' + TIMES + '(' + P.L + ' + ' + P.B + ') = ' + fmt(t.perim) + ' m', 's1');
      add(fmt(t.perim) + TIMES + P.w + ' = ' + m(c.path), 'bad');
      add('one corner ' + P.w + TIMES + P.w + ' = ' + m(t.corner), 'bad');
      add('four corners: ' + m(t.corners) + ' counted twice', 'bad');
      add('really ' + fmt(t.outer) + MINUS + fmt(t.inner) + ' = ' + m(t.path), 'really', 1);
      break;
    case 'rightOuterInner':
      add('park ' + P.L + TIMES + P.B + ' = ' + m(t.outer), 'muted');
      add(P.L + MINUS + '2' + TIMES + P.w + ' = ' + fmt(t.iL) + ' m', 's1');
      add(P.B + MINUS + '2' + TIMES + P.w + ' = ' + fmt(t.iB) + ' m', 's1');
      add('inner ' + fmt(t.iL) + TIMES + fmt(t.iB) + ' = ' + m(t.inner), 'muted');
      add('path ' + fmt(t.outer) + MINUS + fmt(t.inner) + ' = ' + m(t.path), 's2');
      break;
    case 'once':
      add(P.L + MINUS + P.w + ' = ' + fmt(c.iL) + ' m', 'bad');
      add(P.B + MINUS + P.w + ' = ' + fmt(c.iB) + ' m', 'bad');
      add(fmt(c.iL) + TIMES + fmt(c.iB) + ' = ' + m(c.inner), 'bad');
      add(fmt(t.outer) + MINUS + fmt(c.inner) + ' = ' + m(c.path), 'bad');
      add('really ' + fmt(t.iL) + TIMES + fmt(t.iB) + ' = ' + m(t.inner), 'really', 1);
      add('really path ' + m(t.path), 'really', 1);
      break;
    case 'tileM2':
      add(P.tile + ' cm = ' + P.tile + DIV + P.cmPerM + ' = ' + fmt(t.tileM) + ' m', 's1');
      add('one tile ' + fmt(t.tileM) + TIMES + fmt(t.tileM) + ' = ' + m(t.tileArea), 's2');
      add(fmt(t.path) + DIV + fmt(t.tileArea) + ' = ' + fmt(t.tiles) + ' tiles', 's2');
      break;
    case 'cmAsM':
      add('one tile ' + P.tile + TIMES + P.tile + ' = ' + fmt(c.tileArea) + ', taken as' + M2, 'bad');
      add(fmt(t.path) + DIV + fmt(c.tileArea) + ' = ' + fmt(c.tiles) + ' tiles', 'bad');
      if (c.tileArea > t.outer) add('one such tile is bigger than the whole park (' + m(t.outer) + ')', 'bad');
      add('really one tile = ' + m(t.tileArea), 'really', 1);
      break;
    case 'hundred':
      add(fmt(t.tileCm2) + DIV + P.cmPerM + ' = ' + m(c.tileArea), 'bad');
      add('a side of ' + String.fromCharCode(8730) + fmt(c.tileArea) + ' = ' + fmt(c.tileM) + ' m', 'bad');
      add(fmt(t.path) + DIV + fmt(c.tileArea) + ' = ' + fmt(c.tiles) + ' tiles', 'bad');
      if (c.tileM > P.w) add(fmt(c.tileM) + ' m: wider than the ' + P.w + ' m path', 'bad');
      add('really 1' + M2 + ' = ' + P.cmPerM + TIMES + P.cmPerM + ' = ' + fmt(t.cm2PerM2) + ' cm' + SQ, 'really', 1);
      break;
    case 'innerMinusPond':
      add('pond ' + pi + TIMES + P.r + TIMES + P.r + ' = ' + m(t.pond), 'pond');
      add('across 2' + TIMES + P.r + ' = ' + fmt(t.d) + ' m, inner width ' + fmt(t.iMin) + ' m', 's1');
      if (!t.fits) add(fmt(t.d) + ' m > ' + fmt(t.iMin) + ' m: the pond does not fit', 'bad', 3);
      else if (t.touches) add(fmt(t.d) + ' m = ' + fmt(t.iMin) + ' m: the pond touches the path', 's1');
      else add('(' + fmt(t.iMin) + MINUS + fmt(t.d) + ')' + DIV + '2 = ' + fmt(t.gap) + ' m to spare each side', 's1');
      if (t.fits) add('lawn ' + fmt(t.inner) + MINUS + fmt(t.pond) + ' = ' + m(t.lawn), 'lawn', 3);
      break;
    case 'bigPond':
      add('r taken as ' + fmt(c.rUsed) + ' m', 'bad');
      add(pi + TIMES + fmt(c.rUsed) + TIMES + fmt(c.rUsed) + ' = ' + m(c.pond), 'bad');
      add('2' + TIMES + P.r + ' = ' + fmt(t.d) + ' m is the diameter; the radius is ' + P.r + ' m', 'bad');
      if (c.pond > t.inner) add('more than the inner rectangle (' + m(t.inner) + ')', 'bad');
      if (c.across > P.B) add(fmt(c.across) + ' m across: wider than the park (' + P.B + ' m)', 'bad');
      add('really r = ' + P.r + ' m, pond ' + m(t.pond), 'really', 1);
      break;
    case 'circA':
      add('2' + TIMES + pi + TIMES + P.r + ' = ' + fmt(t.circ) + ' m', 'bad');
      add(fmt(t.circ) + ' m is a length, not an area', 'bad');
      add(fmt(t.inner) + MINUS + fmt(t.circ) + ' = ' + fmt(c.lawn), 'bad');
      add('really pond ' + pi + TIMES + P.r + TIMES + P.r + ' = ' + m(t.pond), 'really', 1);
      break;
    case 'fromOuter':
      add(fmt(t.outer) + MINUS + fmt(t.pond) + ' = ' + m(c.lawn), 'bad');
      add('the path (' + m(t.path) + ') is not lawn', 'bad');
      add(t.fits ? 'really lawn ' + fmt(t.inner) + MINUS + fmt(t.pond) + ' = ' + m(t.lawn) : 'really: the pond does not fit', 'really', 1);
      break;
    default: break;
  }
  if (v.shown === 's2') add('(' + P.cmPerM + DIV + P.tile + ')' + SQ + ' = ' + fmt(t.perM2) + ' tiles in one m' + SQ, 'muted', 1);
  return out;
}

/** Draw one working box: the kit pill for one line, else a wrapped box with the same lip; "really" outlined dashed. */
function drawBox(ctx, c, it, x, y, size, lineH, pad, a) {
  const bg = { s1: c.s1, s2: c.s2, pond: c.s7, lawn: c.s3, bad: c.bad, muted: c.raised, cmp: c.s5ink, really: c.bgSurface }[it.k] || c.raised;
  ctx.save(); ctx.globalAlpha *= a;
  ctx.font = font(c, 800, size);
  const tw = Math.max(...it.lines.map((l) => ctx.measureText(l).width));
  const bw = tw + pad.w, bh = it.h;
  if (it.k !== 'really' && it.lines.length === 1) {
    pill(ctx, c, it.lines[0], x, y + bh / 2, { bg, size, align: 'left' });
    ctx.restore();
    return;
  }
  if (it.k === 'really') {
    rr(ctx, x, y, bw, bh, 12); ctx.fillStyle = bg; ctx.fill();
    ctx.setLineDash([7, 4]); ctx.lineWidth = 2; ctx.strokeStyle = c.label; ctx.stroke(); ctx.setLineDash([]);
  } else {
    rr(ctx, x, y + 4.5, bw, bh, 12); ctx.fillStyle = darken(bg, 0.38); ctx.fill();
    rr(ctx, x, y, bw, bh, 12); ctx.fillStyle = bg; ctx.fill();
  }
  ctx.fillStyle = it.k === 'really' ? c.label : inkOn(c, bg);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  it.lines.forEach((l, i) => ctx.fillText(l, x + pad.w / 2, y + pad.h / 2 + i * lineH + 1));
  ctx.restore();
}

/** Greedy word wrap to maxW at the current ctx font. */
function wrap(ctx, text, maxW) {
  const words = String(text).replace(/(\d) (m|cm|tiles)\b/g, '$1' + NB + '$2').split(' ');
  const lines = [];
  let cur = '';
  for (const wd of words) {
    const tryL = cur ? cur + ' ' + wd : wd;
    if (cur && ctx.measureText(tryL).width > maxW) { lines.push(cur); cur = wd; } else cur = tryL;
  }
  if (cur) lines.push(cur);
  return lines;
}

/** 45-degree hatch over a box (the caller clips). */
function hatch(ctx, col, x, y, w, h, gap = 8) {
  ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.beginPath();
  for (let s = -h; s < w; s += gap) { ctx.moveTo(x + s, y + h); ctx.lineTo(x + s + h, y); }
  ctx.stroke(); ctx.restore();
}

function dashRect(ctx, col, x, y, w, h, lw = 2) {
  ctx.save(); ctx.setLineDash([7, 5]); ctx.lineWidth = lw; ctx.strokeStyle = col; ctx.strokeRect(x, y, w, h); ctx.restore();
}

/** The unrolled pond edge's length on screen: to the plan scale, clamped to the plan box. */
function circBar(v, Ly) {
  return Math.min(v.truth.circ * Ly.S, (Ly.narrow ? 336 : 392));
}

// -- pure helpers ----------------------------------------------------------------------------

function worldOf(params) {
  const P = { ...PathGardenScene.PARAMS };
  if (isObj(params)) for (const k of Object.keys(PathGardenScene.PARAMS)) if (Number.isFinite(Number(params[k]))) P[k] = Number(params[k]);
  return P;
}
function safe(p) { try { return PathGardenScene.outcome(p); } catch (e) { return null; } }
const idx = (s) => STEPS.indexOf(s);

/** The whole view for one state (layout-free; draw() lays it out for the screen). */
function buildView(S) {
  const st = isObj(S) ? S : {};
  let P = worldOf(st.params);
  let truth = safe(P);
  if (!truth) { P = worldOf(null); truth = safe(P); }
  const upTo = STEPS.includes(st.upTo) ? st.upTo : 'start';
  const method = isObj(st.run) && PathGardenScene.METHODS[st.run.method] ? st.run.method : null;
  const mstep = method ? PathGardenScene.METHODS[method].step : null;
  // the step this frame shows: the method's step, else the steps solved so far
  const shown = mstep || ({ start: null, s1: null, s2: 's1', s3: 's2', end: 'end' })[upTo];
  // steps solved: before upTo; a method replayed on an earlier step shows nothing past its own step
  const solved = Math.max(0, method ? Math.min(idx(upTo) - 1, idx(mstep) - 1) : idx(upTo) - 1);
  const draw = method || (shown ? RIGHT[shown] : null);   // the drawing played (no method: the true one, settled)
  const wrong = !!method && !['rightOuterInner', 'tileM2', 'innerMinusPond'].includes(method);

  // what-if: a lever world is drawn AS the scene's world (plan, pills, ledger all in that world; the given world
  // only as a dashed ghost outline, never a given number); another option's method is outlined in the what-if colour
  let cmp = null, ghost = null, changed = {};
  const cs = isObj(st.compare) ? st.compare : null;
  const cstep = shown || 's1';
  if (cs && PathGardenScene.METHODS[cs.method]) {
    const cl = safe({ ...P, method: cs.method });
    if (cl) cmp = { method: cs.method, P, t: cl, step: PathGardenScene.METHODS[cs.method].step };
  } else if (cs && isObj(cs.params)) {
    const Pc = worldOf({ ...P, ...cs.params });
    const tc = safe(Pc);
    if (tc) {
      ghost = { P, t: truth };
      for (const k of Object.keys(Pc)) if (Pc[k] !== P[k]) changed[k] = true;
      P = Pc; truth = tc;
      cmp = { method: null, P: Pc, t: tc, step: cstep };
    }
  }
  const claim = method ? safe({ ...P, method }) || truth : truth;
  const dur = method ? (method === 'tileM2' ? 3 : method === 'circA' ? 2 : 1.6) : 0;
  return { P, truth, upTo, method, mstep, shown, solved, draw, claim, wrong, cmp, ghost, changed, dur };
}
