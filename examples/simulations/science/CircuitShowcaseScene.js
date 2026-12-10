/**
 * CircuitShowcaseScene - Wave 4B N8 Quill-grade showcase:
 *   Beat 0: Wheatstone Bridge on 4-layer lab breadboard (ceramic banded resistors, sliding rheostat wiper,
 *           analog galvanometer dial with zero-deflection glow, DC bench pack, conventional vs electron drift)
 *   Beat 1: AC Series LCR Circuit (4-layer Phasor Scope + live v(t)/i(t) CRT oscilloscope + Impedance Triangle)
 *   Beat 2: Class 10 220 V Domestic Distribution Board (analog load ammeter, glass cartridge fuse, rocker appliances)
 *
 * Full 680x520 Quill world; segmented controls; celebrate() on balance/resonance; closed c.* tokens; ASCII only.
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { drawBackdrop, pill, chipRow } from 'simulations/base/kit/SimLook.js';
import { reducedMotion } from 'simulations/base/kit/SimAnim.js';
import { circuitSpec, solveAcLcr, solveDomestic220v } from 'simulations/base/kit/SimCircuitSpec.js';
import { drawCircuit, drawPhasorWheel, drawDomesticPanel } from 'simulations/base/kit/SimCircuitCanvas.js';

const SLIDER_IDS = new Set(['r4', 'acFreq', 'acR']);

export class CircuitShowcaseScene extends SimScene {
  static SETTING = 'lab';
  static BEAT_STEP_MAP = [[{ idx: 0 }], [{ idx: 1 }], [{ idx: 2 }]];
  static ARIA_LABEL = 'Quill electric circuits showcase: Wheatstone bridge breadboard with ceramic banded resistors, sliding rheostat, analog galvanometer dial and DC power pack; AC series LCR rotating phasor scope with live waveform oscilloscope and impedance triangle; and 220 volt domestic distribution board with analog ammeter and glass cartridge fuse.';
  static CONTROLS = [
    { type: 'slider', id: 'r4', label: 'Rheostat R\u2084 (\u03a9):', min: 10, max: 60, step: 2, value: 18 },
    {
      type: 'segmented', id: 'currentMode', label: 'Flow:', value: 'conventional',
      options: [
        { value: 'conventional', label: 'Conventional (+ \u2192 \u2212)' },
        { value: 'electron', label: 'Electron Drift (\u2212 \u2192 +)' },
      ],
    },
    { type: 'slider', id: 'acFreq', label: 'Frequency f (Hz):', min: 20, max: 110, step: 2, value: 40 },
    { type: 'slider', id: 'acR', label: 'Resistance R (\u03a9):', min: 15, max: 80, step: 5, value: 35 },
    { type: 'toggle', id: 'geyserOn', label: 'Switch ON 2200 W Geyser (Overload)', value: false },
  ];

  constructor(container, config) {
    super(container, config);
    this.r4 = 18;
    this.currentMode = 'conventional';
    this.acFreq = 40;
    this.acR = 35;
    this.appliances = { lamp: true, fan: true, iron: true, geyser: false };
    this.geyserOn = false;
    this._balCelebrated = false;
    this._resCelebrated = false;
    this._dragRheostat = false;
  }

  enter() {
    this._dragRheostat = false;
  }

  pointerDown(p) {
    if (this.stage === 0) {
      // Rheostat R4 lies along D(340, 297) -> C(464, 200)
      const dx = 464 - 340, dy = 200 - 297;
      const len2 = dx * dx + dy * dy;
      const t = Math.max(0, Math.min(1, ((p.x - 340) * dx + (p.y - 297) * dy) / len2));
      const px = 340 + dx * t, py = 297 + dy * t;
      if (Math.hypot(p.x - px, p.y - py) <= 44) {
        this._dragRheostat = true;
        this._setR4FromPointer(p);
        return true;
      }
    } else if (this.stage === 2) {
      // 4 clickable appliance cards on domestic board (y: 256..420, x: 40..640)
      if (p.y >= 252 && p.y <= 426 && p.x >= 38 && p.x <= 642) {
        const idx = Math.max(0, Math.min(3, Math.floor((p.x - 38) / ((642 - 38) / 4))));
        const keys = ['lamp', 'fan', 'iron', 'geyser'];
        const k = keys[idx];
        this.appliances[k] = !this.appliances[k];
        this.geyserOn = this.appliances.geyser;
        this.animateFor?.();
        this.requestUiUpdate?.();
        return true;
      }
    }
    return false;
  }

  pointerMove(p) {
    if (!this._dragRheostat) return false;
    this._setR4FromPointer(p);
    return true;
  }

  pointerUp() {
    if (this._dragRheostat) {
      this._dragRheostat = false;
      this.requestUiUpdate?.();
    }
  }

  _setR4FromPointer(p) {
    const dx = 464 - 340, dy = 200 - 297;
    const t = Math.max(0, Math.min(1, ((p.x - 340) * dx + (p.y - 297) * dy) / (dx * dx + dy * dy)));
    const next = Math.max(10, Math.min(60, Math.round((10 + t * 50) / 2) * 2));
    if (next !== this.r4) {
      this.r4 = next;
      if (this.r4 === 30 && !this._balCelebrated) {
        this._balCelebrated = true;
        this.celebrate?.(340, 200);
      } else if (this.r4 !== 30) {
        this._balCelebrated = false;
      }
    }
  }

  isControlHidden(id) {
    const s = this.stage;
    if (id === 'r4' || id === 'currentMode') return s !== 0;
    if (id === 'acFreq' || id === 'acR') return s !== 1;
    if (id === 'geyserOn') return s !== 2;
    return true;
  }

  getControlValue(id) { return this[id]; }

  onControlChange(id, v) {
    if (!this._guard(id)) return;
    if (id === 'r4' || id === 'acFreq' || id === 'acR') {
      this[id] = Number(v);
      if (id === 'r4' && this.r4 === 30 && !this._balCelebrated) {
        this._balCelebrated = true;
        this.celebrate?.();
      } else if (id === 'r4' && this.r4 !== 30) {
        this._balCelebrated = false;
      }
      if (id === 'acFreq' && Math.abs(this.acFreq - 50) <= 1 && !this._resCelebrated) {
        this._resCelebrated = true;
        this.celebrate?.();
      } else if (id === 'acFreq' && Math.abs(this.acFreq - 50) > 2) {
        this._resCelebrated = false;
      }
    } else if (id === 'geyserOn') {
      this.geyserOn = !!v;
      this.appliances.geyser = this.geyserOn;
    } else {
      this[id] = String(v);
    }
    if (!SLIDER_IDS.has(id)) this.requestUiUpdate?.();
  }

  busy() { return !reducedMotion() && (this.stage === 0 || this.stage === 1 || (this.stage === 2 && this.geyserOn)); }

  draw(ctx, c, t) {
    const tt = reducedMotion() ? 0.5 : t;
    drawBackdrop(ctx, c, 'plain', { setting: 'lab' });

    if (this.stage === 0) {
      const spec = circuitSpec({
        mode: 'dc',
        grid: [5, 4],
        nodes: [
          { id: 'P', gx: 0, gy: 1 },
          { id: 'A', gx: 1, gy: 1, label: 'A' },
          { id: 'B', gx: 2, gy: 0, label: 'B' },
          { id: 'D', gx: 2, gy: 2, label: 'D' },
          { id: 'C', gx: 3, gy: 1, label: 'C' },
          { id: 'N', gx: 4, gy: 1 },
          { id: 'P2', gx: 0, gy: 3 },
          { id: 'N2', gx: 4, gy: 3, ground: true },
        ],
        components: [
          { id: 'V1', kind: 'battery', from: 'P2', to: 'N2', value: 12, unit: 'V' },
          { id: 'wPL', kind: 'wire', from: 'P2', to: 'P' },
          { id: 'wL', kind: 'wire', from: 'P', to: 'A' },
          { id: 'wR', kind: 'wire', from: 'C', to: 'N' },
          { id: 'wNR', kind: 'wire', from: 'N', to: 'N2' },
          { id: 'R1', kind: 'resistor', from: 'A', to: 'B', value: 10, label: 'R\u2081 = 10\u03a9', labelOffset: [-34, -22], showI: true },
          { id: 'R2', kind: 'resistor', from: 'B', to: 'C', value: 20, label: 'R\u2082 = 20\u03a9', labelOffset: [34, -22], showI: true },
          { id: 'R3', kind: 'resistor', from: 'A', to: 'D', value: 15, label: 'R\u2083 = 15\u03a9', labelOffset: [-34, 24], showI: true },
          { id: 'R4', kind: 'rheostat', from: 'D', to: 'C', value: this.r4, label: `R\u2084 = ${this.r4}\u03a9`, labelOffset: [34, 24], showI: true },
          { id: 'G', kind: 'galvanometer', from: 'B', to: 'D', value: 20, label: 'G' },
        ],
      });
      drawCircuit(ctx, c, spec, tt, {
        rect: { x: 24, y: 60, w: 632, h: 376 },
        padY: 42,
        currentMode: this.currentMode,
      });
      const ig = spec.dc.galvCurrent ?? 0;
      const bal = spec.dc.bridgeBalanced;
      pill(ctx, c, bal ? 'Balanced! I_g = 0 A' : `I_g = ${(ig * 1000).toFixed(1)} mA`, 656, 30, {
        align: 'right', variant: 'tint', tone: bal ? c.good : c.warning, size: 16, display: true,
      });
      chipRow(ctx, c, [
        { text: `R\u2081/R\u2082 = 0.50  \u00b7  R\u2083/R\u2084 = ${(15 / this.r4).toFixed(2)}`, variant: 'outline', tone: bal ? c.good : c.s1 },
        { text: bal ? 'Null Deflection Achieved' : 'Drag R\u2084 wiper to 30 \u03a9', variant: bal ? 'tint' : 'outline', tone: bal ? c.good : c.s8 },
      ], 340, 480, { align: 'center', size: 15, display: true, gap: 10 });
    } else if (this.stage === 1) {
      const acSol = solveAcLcr({ vRms: 220, freqHz: this.acFreq, r: this.acR, lMh: 200, cUf: 50 });
      drawPhasorWheel(ctx, c, acSol, { x: 18, y: 58, w: 644, h: 382 }, tt);
      pill(ctx, c, acSol.isResonant ? 'Resonance! Z = R' : acSol.nature, 656, 30, {
        align: 'right', variant: 'tint', tone: acSol.isResonant ? c.good : c.s5, size: 16, display: true,
      });
      chipRow(ctx, c, [
        { text: `I_rms = ${acSol.iRms.toFixed(2)} A  \u00b7  cos\u03c6 = ${acSol.powerFactor.toFixed(2)}`, variant: 'outline', tone: c.s1 },
        { text: `\u03c6 = ${acSol.phiDeg.toFixed(1)}\u00b0  \u00b7  f\u2080 = ${acSol.f0.toFixed(1)} Hz`, variant: acSol.isResonant ? 'tint' : 'outline', tone: acSol.isResonant ? c.good : c.s8 },
      ], 340, 480, { align: 'center', size: 15, display: true, gap: 10 });
    } else {
      const domSol = solveDomestic220v({
        vRms: 220,
        fuseRatingA: 15,
        appliances: [
          { id: 'lamp', name: 'LED Lamp', powerW: 60, on: this.appliances.lamp },
          { id: 'fan', name: 'Ceiling Fan', powerW: 110, on: this.appliances.fan },
          { id: 'iron', name: 'Steam Iron', powerW: 1500, on: this.appliances.iron },
          { id: 'geyser', name: 'Geyser', powerW: 2200, on: this.appliances.geyser },
        ],
      });
      drawDomesticPanel(ctx, c, domSol, { x: 24, y: 60, w: 632, h: 376 }, tt);
      pill(ctx, c, domSol.fuseTripped ? 'OVERLOAD \u2014 FUSE BLOWN' : 'Safe Parallel Load', 656, 30, {
        align: 'right', variant: 'tint', tone: domSol.fuseTripped ? c.s6 : c.good, size: 16, display: true,
      });
      chipRow(ctx, c, [
        { text: `Total: ${domSol.totalW} W  \u00b7  ${domSol.totalI.toFixed(1)} A`, variant: domSol.fuseTripped ? 'tint' : 'outline', tone: domSol.fuseTripped ? c.s6 : c.s1 },
        { text: `Fuse Limit: ${domSol.fuseRatingA} A`, variant: 'outline', tone: c.s2 },
      ], 340, 480, { align: 'center', size: 15, display: true, gap: 10 });
    }
  }
}
