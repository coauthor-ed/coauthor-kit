/**
 * ParticleBoxShowcaseScene.js - Wave 4C-1 N9 full-bleed 680x520 Quill SimScene
 * showcase for SimParticleBoxSpec + SimParticleBoxCanvas.
 *
 *   Beat 0: Ideal Gas (PV=nRT + Maxwell-Boltzmann) - starts expanded at low
 *           pressure (V=88%, P=1.14 atm). Drag the piston handle directly on
 *           canvas (synced to host slider on pointerUp) or heat T to reach
 *           target P >= 2.2 atm (celebrate() once!).
 *   Beat 1: Osmosis & Reverse Osmosis (SPM) - starts at 0 atm back-pressure
 *           (spontaneous forward osmosis). Raise back-pressure above Pi=2.0 atm
 *           to reverse water flux into RO (celebrate() once!).
 *   Beat 2: p-n Junction Depletion + Drude / Magnetic Domains / Soap Micelle -
 *           starts in reverse-bias cut-off (V = -1.0 V); slide bias past the
 *           0.7 V Si knee to collapse the barrier and conduct (celebrate() once!).
 *
 * Closed resolved palette `c` only; zero hardcoded hex/rgb; ASCII-only JS.
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { W, H, drawBackdrop, chipRow, drawCard, font, wrapText, clamp } from 'simulations/base/kit/SimLook.js';
import { particleBoxSpec, stepParticleBox, updateReadouts } from 'simulations/base/kit/SimParticleBoxSpec.js';
import { drawParticleBox } from 'simulations/base/kit/SimParticleBoxCanvas.js';

const SLIDER_IDS = new Set(['volPct', 'tempK', 'backP', 'biasV']);

export class ParticleBoxShowcaseScene extends SimScene {
  static SETTING = 'lab';
  static CONTINUOUS = true;
  static DRAGGABLE = true;
  static BEAT_STEP_MAP = [[{ idx: 0 }], [{ idx: 1 }], [{ idx: 2 }]];
  static ARIA_LABEL = 'Interactive 2D particle physics bench: draggable ideal-gas piston with Maxwell-Boltzmann speed histogram, semi-permeable osmosis and reverse osmosis, and p-n junction bias depletion with Drude, magnetic domain, and micelle modes.';

  static CONTROLS = [
    { type: 'slider', id: 'volPct', label: 'Volume V (%):', min: 34, max: 100, step: 2, value: 88 },
    { type: 'slider', id: 'tempK', label: 'Temp T (K):', min: 180, max: 540, step: 20, value: 300 },
    { type: 'slider', id: 'backP', label: 'Back-pressure (atm):', min: 0, max: 3.6, step: 0.2, value: 0 },
    {
      type: 'segmented', id: 'solidPreset', label: 'Model:', value: 'pn-junction',
      options: [
        { value: 'pn-junction', label: 'p-n Junction' },
        { value: 'drude-lattice', label: 'Drude Drift' },
        { value: 'mag-domains', label: 'Mag Domains' },
        { value: 'micelle', label: 'Soap Micelle' },
      ],
    },
    { type: 'slider', id: 'biasV', label: 'Bias V / Field:', min: -1.4, max: 1.2, step: 0.1, value: -1.0 },
  ];

  enter(stage) {
    this.volPct = this.volPct ?? 88;
    this.tempK = this.tempK ?? 300;
    this.backP = this.backP ?? 0;
    this.solidPreset = this.solidPreset ?? 'pn-junction';
    this.biasV = this.biasV ?? -1.0;
    this._drag = null;
    this._pistonRect = null;
    this._found = this._found ?? { gas: false, ro: false, pn: false };
    this._initPreset(stage);
  }

  _initPreset(stage) {
    const s = stage ?? (this.stage < 0 ? 0 : this.stage);
    if (s === 0) {
      this._box = particleBoxSpec({ preset: 'ideal-gas', volumeFrac: this.volPct / 100, tempK: this.tempK, seed: 101 });
    } else if (s === 1) {
      this._box = particleBoxSpec({ preset: 'osmosis', backPressureAtm: this.backP, osmoticPiAtm: 2.0, seed: 202 });
    } else {
      this._box = particleBoxSpec({
        preset: this.solidPreset,
        biasV: this.biasV,
        eField: this.biasV + 1.5,
        bField: clamp(this.biasV, -1, 1),
        aboveCmc: this.biasV >= 0,
        seed: 303,
      });
    }
  }

  isControlHidden(id) {
    const s = this.stage < 0 ? 0 : this.stage;
    if (id === 'volPct' || id === 'tempK') return s !== 0;
    if (id === 'backP') return s !== 1;
    if (id === 'solidPreset' || id === 'biasV') return s !== 2;
    return true;
  }

  getControlValue(id) { return this[id]; }

  onControlChange(id, v) {
    if (id === 'solidPreset') {
      this.solidPreset = String(v);
      this._initPreset(2);
    } else {
      this[id] = Number(v);
      this._syncBoxParams();
    }
    this._checkMilestones();
    if (!SLIDER_IDS.has(id)) this.requestUiUpdate?.();
  }

  _syncBoxParams() {
    if (!this._box) return;
    const s = this.stage < 0 ? 0 : this.stage;
    if (s === 0) {
      this._box.volumeFrac = this.volPct / 100;
      this._box.tempK = this.tempK;
    } else if (s === 1) {
      this._box.backPressureAtm = this.backP;
    } else {
      this._box.biasV = this.biasV;
      this._box.eField = this.biasV + 1.5;
      this._box.bField = clamp(this.biasV, -1, 1);
      this._box.aboveCmc = this.biasV >= 0;
    }
    updateReadouts(this._box);
  }

  _checkMilestones() {
    if (!this._box) return;
    const s = this.stage < 0 ? 0 : this.stage;
    if (s === 0 && this._box.readouts.pressureAtm >= 2.2 && !this._found.gas) {
      this._found.gas = true;
      this.celebrate?.(320, 240);
    } else if (s === 0 && this._box.readouts.pressureAtm < 2.2) {
      this._found.gas = false;
    }
    if (s === 1 && this._box.readouts.isRO && !this._found.ro) {
      this._found.ro = true;
      this.celebrate?.(320, 220);
    } else if (s === 1 && !this._box.readouts.isRO) {
      this._found.ro = false;
    }
    if (s === 2 && this.solidPreset === 'pn-junction' && this._box.readouts.conducting && !this._found.pn) {
      this._found.pn = true;
      this.celebrate?.(320, 240);
    } else if (s === 2 && this.solidPreset === 'pn-junction' && !this._box.readouts.conducting) {
      this._found.pn = false;
    }
  }

  pointerDown(pt) {
    const pr = this._pistonRect;
    if ((this.stage < 0 ? 0 : this.stage) === 0 && pr) {
      if (pt.x >= pr.x && pt.x <= pr.x + pr.w && pt.y >= pr.y && pt.y <= pr.y + pr.h) {
        this._drag = { kind: 'piston', bx: pr.bx, bw: pr.bw };
        return true;
      }
    }
    return false;
  }

  pointerMove(pt) {
    if (!this._drag) return false;
    const frac = clamp((pt.x - this._drag.bx) / this._drag.bw, 0.34, 1.0);
    this.volPct = Math.round((frac * 100) / 2) * 2;
    this._syncBoxParams();
    this._checkMilestones();
    return true;
  }

  pointerUp() {
    if (!this._drag) return false;
    this._drag = null;
    this.requestUiUpdate?.();
    return true;
  }

  update(dt) {
    if (!this._box) this._initPreset();
    stepParticleBox(this._box, dt);
  }

  draw(ctx, c) {
    drawBackdrop(ctx, c, 'plain', { setting: 'lab' });
    if (!this._box) this._initPreset();
    const s = this.stage < 0 ? 0 : this.stage;
    const r = this._box.readouts;

    // Main particle chamber (keep x=18, w=454 so piston starts at x=408 for Beat 0 drag) + right readout card
    const chamberRect = { x: 18, y: 12, w: 454, h: 444 };
    const meta = drawParticleBox(ctx, c, this._box, chamberRect, { showHistogram: s === 0 });
    this._pistonRect = meta.pistonRect;

    const cardRect = { x: 484, y: 12, w: 184, h: 444 };
    const cardAccent = s === 0
      ? (r.pressureAtm >= 2.2 ? c.good : c.accent)
      : s === 1
        ? (r.isRO ? c.good : c.accent)
        : (this.solidPreset === 'pn-junction' && r.conducting ? c.good : c.s5);
    drawCard(ctx, c, cardRect.x, cardRect.y, cardRect.w, cardRect.h, 1, { accent: cardAccent });

    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const tx = cardRect.x + 14;
    const maxW = cardRect.w - 28;
    let ty = cardRect.y + 22;
    const writeKV = (k, v, col = c.label) => {
      ctx.font = font(c, 700, 14);
      ctx.fillStyle = c.labelMuted;
      ctx.fillText(k, tx, ty);
      ty += 22;
      ctx.font = font(c, 800, 20, true);
      ctx.fillStyle = col;
      ctx.fillText(String(v), tx, ty);
      ty += 34;
    };

    if (s === 0) {
      writeKV('Pressure P', `${r.pressureAtm.toFixed(2)} atm`, r.pressureAtm >= 2.2 ? c.good : c.warning);
      writeKV('Volume V', `${r.volumePct}%`);
      writeKV('Temp T', `${r.tempK} K`);
      writeKV('v_rms (N\u2082)', `${r.vRmsMs} m/s`, c.s1);
      ctx.font = font(c, 700, 14);
      ctx.fillStyle = r.pressureAtm >= 2.2 ? c.good : c.labelMuted;
      wrapText(ctx, r.pressureAtm >= 2.2 ? 'Target P >= 2.2 atm reached!' : 'Compress V or heat T to P >= 2.2 atm.', tx, ty + 8, maxW, { lineH: 19, maxLines: 3 });
    } else if (s === 1) {
      writeKV('Regime', r.isRO ? 'Reverse RO' : 'Osmosis', r.isRO ? c.good : c.accent);
      writeKV('Osmotic \u03c0', `${r.osmoticPiAtm.toFixed(1)} atm`);
      writeKV('Back-P', `${r.backPressureAtm.toFixed(1)} atm`, r.isRO ? c.good : c.warning);
      writeKV('Water L / R', `${r.waterLeft} / ${r.waterRight}`);
      ctx.font = font(c, 700, 14);
      ctx.fillStyle = r.isRO ? c.good : c.labelMuted;
      wrapText(ctx, r.isRO ? 'Pure water forced right \u2192 left!' : 'Raise P > 2.0 atm to trigger RO.', tx, ty + 8, maxW, { lineH: 19, maxLines: 3 });
    } else if (this.solidPreset === 'pn-junction') {
      writeKV('Regime', r.conducting ? 'Forward ON' : 'Blocked', r.conducting ? c.good : c.s6);
      writeKV('Bias V', `${r.biasV >= 0 ? '+' : ''}${r.biasV.toFixed(1)} V`);
      writeKV('Barrier V_b', `${r.barrierV.toFixed(2)} V`, c.warning);
      writeKV('Current I', `${r.currentMa.toFixed(1)} mA`, r.conducting ? c.good : c.labelMuted);
      ctx.font = font(c, 700, 14);
      ctx.fillStyle = r.conducting ? c.good : c.labelMuted;
      wrapText(ctx, r.conducting ? 'Si 0.7 V knee crossed!' : 'Raise bias V >= +0.7 V.', tx, ty + 8, maxW, { lineH: 19, maxLines: 3 });
    } else if (this.solidPreset === 'drude-lattice') {
      writeKV('E-Field', `${r.eField.toFixed(1)} V/m`, c.accent);
      writeKV('Drift Speed', `${r.driftSpeed.toFixed(2)} mm/s`, c.s1);
    } else if (this.solidPreset === 'mag-domains') {
      writeKV('External B', `${r.bField.toFixed(2)} T`, c.accent);
      writeKV('Alignment', `${r.alignmentPct}%`, c.good);
    } else {
      writeKV('State', r.state, this._box.aboveCmc ? c.good : c.warning);
    }
    ctx.restore();

    // Concise bottom status chips
    const modelLabel = this.solidPreset === 'pn-junction'
      ? r.regime
      : this.solidPreset === 'drude-lattice'
        ? 'Drude Electron Drift'
        : this.solidPreset === 'mag-domains'
          ? 'Ferromagnetic Weiss Domains'
          : 'Soap Micelle (CMC)';
    const chips = s === 0
      ? [
          { text: `V = ${r.volumePct}%  \u00b7  P = ${r.pressureAtm.toFixed(2)} atm`, variant: 'tint', tone: r.pressureAtm >= 2.2 ? c.good : c.warning },
          { text: 'Drag piston on canvas', variant: 'outline', tone: c.s1 },
        ]
      : s === 1
        ? [
            { text: 'Blue: Water (passes SPM)', variant: 'outline', tone: c.s1 },
            { text: 'Pink: Solute (blocked)', variant: 'outline', tone: c.s4 },
          ]
        : [
            { text: modelLabel, variant: 'tint', tone: cardAccent },
          ];
    chipRow(ctx, c, chips, W / 2, H - 30, { align: 'center', size: 15, display: true, gap: 10 });
  }
}
