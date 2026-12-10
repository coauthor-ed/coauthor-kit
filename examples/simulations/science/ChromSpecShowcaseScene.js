/**
 * ChromSpecShowcaseScene - Analytical Chemistry & Bioseparation Lab:
 * - Beat 0: Live Column / His-Tag Affinity Elution Bench + Imidazole Trigger
 * - Beat 1: Beer-Lambert Spectrophotometer (c & l sliders -> A & %T)
 * - Beat 2: Live 90-Degree Magnetic-Sector Mass Spectrometer + Painted m/z Spectrum
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { W, H, drawBackdrop, chipRow, clamp01 } from 'simulations/base/kit/SimLook.js';
import {
  columnElutionSpec,
  beerLambertSpec,
  massSpecStickSpec,
  bFieldForMz,
} from 'simulations/base/kit/SimChromSpecSpec.js';
import { drawChromSpec } from 'simulations/base/kit/SimChromSpecCanvas.js';

export class ChromSpecShowcaseScene extends SimScene {
  static VISUAL_PROFILE = 'rich';
  static SETTING = 'lab';
  static CONTINUOUS = true;
  static DRAGGABLE = true;
  static BEAT_STEP_MAP = [[{ idx: 0 }], [{ idx: 1 }], [{ idx: 2 }]];
  static ARIA_LABEL = 'Interactive analytical chemistry lab: His-tag column chromatography elution, Beer-Lambert spectrophotometer, and live 90-degree magnetic-sector mass spectrometer';

  static CONTROLS = [
    { id: 'elutePct', type: 'slider', label: 'Elution Volume (%):', min: 0, max: 100, step: 2, value: 36 },
    {
      id: 'buffer', type: 'segmented', label: 'Mobile Phase:', value: 'wash',
      options: [
        { value: 'wash', label: 'Wash (20 mM Imid.)' },
        { value: 'elute', label: 'Elute (250 mM Imid.)' },
      ],
    },
    { id: 'conc', type: 'slider', label: 'Conc. c (mM):', min: 0.1, max: 2.0, step: 0.1, value: 0.6 },
    { id: 'pathL', type: 'slider', label: 'Path l (cm):', min: 0.5, max: 2.0, step: 0.5, value: 1.0 },
    {
      id: 'molecule', type: 'segmented', label: 'Analyte:', value: 'ethanol',
      options: [
        { value: 'ethanol', label: 'Ethanol (46)' },
        { value: 'acetone', label: 'Acetone (58)' },
        { value: 'benzene', label: 'Benzene (78)' },
      ],
    },
    { id: 'bField', type: 'slider', label: 'Magnetic Field B (mT):', min: 110, max: 305, step: 1, value: 178 },
  ];

  enter() {
    if (!this._inited) {
      this._inited = true;
      this._elutePct = 36;
      this._buffer = 'wash';
      this._conc = 0.6;
      this._pathL = 1.0;
      this._molecule = 'ethanol';
      this._bFieldMt = bFieldForMz(31);
      this._dragMode = null;
      this._found = {};
    }
    this._hits = [];
  }

  isControlHidden(id) {
    const s = this.stage < 0 ? 0 : this.stage;
    if (id === 'elutePct' || id === 'buffer') return s !== 0;
    if (id === 'conc' || id === 'pathL') return s !== 1;
    if (id === 'molecule' || id === 'bField') return s !== 2;
    return true;
  }

  onControlChange(id, value) {
    if (id === 'elutePct') {
      this._elutePct = Number(value);
      this._checkColFind();
    } else if (id === 'buffer') {
      this._buffer = String(value);
      if (this._buffer === 'elute' && this._elutePct < 88) {
        this._elutePct = 92;
      }
      this._checkColFind();
    } else if (id === 'conc') {
      this._conc = Number(value);
      this._checkBeerFind();
    } else if (id === 'pathL') {
      this._pathL = Number(value);
      this._checkBeerFind();
    } else if (id === 'molecule') {
      this._molecule = String(value);
      const baseMz = this._molecule === 'ethanol' ? 31 : this._molecule === 'acetone' ? 43 : 78;
      this._bFieldMt = bFieldForMz(baseMz);
      if (this._molecule === 'benzene' && !this._found.benzene) {
        this._found.benzene = true;
        this.celebrate?.(290, 228);
      }
    } else if (id === 'bField') {
      this._bFieldMt = Number(value);
      this._checkMsFind();
    }
    this.requestUiUpdate?.();
  }

  getControlValue(id) {
    if (id === 'elutePct') return this._elutePct;
    if (id === 'buffer') return this._buffer;
    if (id === 'conc') return this._conc;
    if (id === 'pathL') return this._pathL;
    if (id === 'molecule') return this._molecule;
    if (id === 'bField') return Math.round(this._bFieldMt);
    return undefined;
  }

  _checkColFind() {
    const sp = this._spec();
    if (sp.kind === 'column' && sp.pureEluted && !this._found.histag) {
      this._found.histag = true;
      this.celebrate?.(185, 360);
    }
  }

  _checkBeerFind() {
    const sp = this._spec();
    if (sp.kind === 'beer-lambert' && sp.A >= 1.0 && !this._found.beer) {
      this._found.beer = true;
      this.celebrate?.(240, 200);
    }
  }

  _checkMsFind(cx = 290, cy = 228) {
    const sp = this._spec();
    if (sp.kind === 'mass-spec' && sp.detectedPeak?.isMolecularIon && !this._found.mPlus) {
      this._found.mPlus = true;
      this.celebrate?.(cx, cy);
    }
  }

  _spec() {
    const s = this.stage < 0 ? 0 : this.stage;
    if (s === 0) {
      return columnElutionSpec({
        mode: 'histag',
        eluteFrac: this._elutePct / 100,
        imidazole: this._buffer === 'elute' ? 250 : 20,
      });
    }
    if (s === 1) {
      return beerLambertSpec({
        eps: 0.85,
        c: this._conc,
        l: this._pathL,
        wavelengthNm: 525,
        analyte: 'KMnO4',
      });
    }
    return massSpecStickSpec({
      molecule: this._molecule,
      bFieldMt: this._bFieldMt,
    });
  }

  _tuneFromSpectrumX(x) {
    const drag = this._hits.find((h) => h.kind === 'spectrum-drag');
    if (!drag) return false;
    const u = clamp01((x - drag.x) / Math.max(1, drag.w));
    const targetMz = Math.max(12, Math.min(drag.maxMz, u * drag.maxMz));
    this._bFieldMt = Math.max(110, Math.min(305, bFieldForMz(targetMz)));
    this._checkMsFind();
    return true;
  }

  _tuneFromKnob(pt, knob) {
    const aStart = Math.PI * 0.78;
    const aSpan = Math.PI * 1.44;
    let ang = Math.atan2(pt.y - knob.y, pt.x - knob.x);
    if (ang < aStart - 0.35) ang += Math.PI * 2;
    const u = clamp01((ang - aStart) / aSpan);
    this._bFieldMt = +(knob.minB + u * (knob.maxB - knob.minB)).toFixed(1);
    this._checkMsFind();
    return true;
  }

  pointerDown(pt) {
    const s = this.stage < 0 ? 0 : this.stage;
    if (s !== 2) return false;

    // 1. Rotary Magnet Sweep Knob
    const knob = this._hits.find((h) => h.kind === 'magnet-knob' && Math.hypot(pt.x - h.x, pt.y - h.y) <= h.r);
    if (knob) {
      this._dragMode = 'knob';
      this._tuneFromKnob(pt, knob);
      this.requestUiUpdate?.();
      return true;
    }

    // 2. Direct click on a stick peak -> snap B cleanly to that exact m/z
    let best = null;
    let bestDist = 18;
    for (const h of this._hits) {
      if (h.kind !== 'peak') continue;
      if (pt.y < h.topY - 22 || pt.y > h.botY + 14) continue;
      const dx = Math.abs(pt.x - h.x);
      if (dx < bestDist) { bestDist = dx; best = h; }
    }
    if (best) {
      this._bFieldMt = best.bFieldMt;
      this._dragMode = 'spectrum';
      this._checkMsFind(best.x, best.topY);
      this.requestUiUpdate?.();
      return true;
    }

    // 3. Drag anywhere inside the spectrum plot to sweep B continuously
    const specBox = this._hits.find((h) => h.kind === 'spectrum-drag');
    if (specBox && pt.x >= specBox.x - 10 && pt.x <= specBox.x + specBox.w + 10
      && pt.y >= specBox.y && pt.y <= specBox.y + specBox.h) {
      this._dragMode = 'spectrum';
      this._tuneFromSpectrumX(pt.x);
      this.requestUiUpdate?.();
      return true;
    }
    return false;
  }

  pointerMove(pt) {
    if ((this.stage < 0 ? 0 : this.stage) !== 2 || !this._dragMode) return false;
    if (this._dragMode === 'knob') {
      const knob = this._hits.find((h) => h.kind === 'magnet-knob');
      if (knob) return this._tuneFromKnob(pt, knob);
    } else if (this._dragMode === 'spectrum') {
      return this._tuneFromSpectrumX(pt.x);
    }
    return false;
  }

  pointerUp() {
    this._dragMode = null;
  }

  draw(ctx, c, t) {
    drawBackdrop(ctx, c, 'plain', { setting: 'lab' });
    const s = this.stage < 0 ? 0 : this.stage;
    const sp = this._spec();

    const drawn = drawChromSpec(ctx, c, sp, { x: 10, y: 10, w: W - 20, h: H - 70 }, { t });
    this._hits = drawn.hits || [];

    let chips;
    if (s === 0) {
      const colTone = sp.pureEluted ? c.good : sp.imidazoleActive ? c.s4 : c.warning;
      chips = [
        { text: `Imidazole: ${sp.imidazoleMm} mM  \u00b7  Vol: ${this._elutePct}%`, variant: 'outline', tone: c.s1 },
        { text: sp.pureEluted ? 'Pure His-Tag Collected!' : 'Switch to 250 mM Imidazole', variant: 'tint', tone: colTone },
      ];
    } else if (s === 1) {
      chips = [
        { text: `A = ${sp.A.toFixed(2)}  \u00b7  %T = ${sp.pctT.toFixed(1)}%`, variant: 'tint', tone: sp.A >= 1.0 ? c.good : c.accent },
        { text: `l = ${sp.l.toFixed(1)} cm  \u00b7  c = ${sp.c.toFixed(1)} mM`, variant: 'outline', tone: c.s4 },
      ];
    } else {
      const hit = sp.detectedPeak;
      const mTone = hit
        ? (hit.isBase && hit.isMolecularIon ? c.good : hit.isMolecularIon ? c.s4 : hit.isBase ? c.accent : c.good)
        : c.warning;
      chips = [
        { text: `B = ${sp.bFieldMt.toFixed(1)} mT  \u00b7  Base ${sp.basePeak.mz} / M+ ${sp.molecularIonPeak.mz}`, variant: 'outline', tone: c.s5 },
        {
          text: hit ? `Hit m/z ${hit.mz} (${hit.ion})` : `m/z ${sp.focusedMz.toFixed(1)} (Off-Peak)`,
          variant: 'tint',
          tone: mTone,
        },
      ];
    }
    chipRow(ctx, c, chips, W / 2, H - 30, { align: 'center', size: 15, display: true, gap: 10 });
  }
}
export default ChromSpecShowcaseScene;
