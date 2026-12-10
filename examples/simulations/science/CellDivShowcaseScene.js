/**
 * CellDivShowcaseScene.js - Wave 4C-1 N7 full-stage 680x520 Quill SimScene
 * showcase (zero cramped sidebar tables, real animated phase transitions,
 * stretching kinetochore spindle fibers, draggable X-chiasma crossover, and
 * interactive Nondisjunction kinetochore jam!):
 *
 *   Beat 0: Meiosis & Crossing-Over - starts in Prophase I (Pachytene, pre-swap).
 *           Drag the glowing golden X-chiasma to bend & swap non-sister arms,
 *           then step or Auto-Play through M1->A1->T1->P2->M2->A2->T2 watching
 *           4 gametes emerge across the full stage (2 Parental + 2 Recombinant!).
 *   Beat 1: Mitosis Cytokinesis (Animal Cleavage Furrow vs Plant Cell Plate)
 *           with animated Anaphase separation & Telophase division.
 *   Beat 2: Interactive Nondisjunction Fault Lab - starts at Metaphase I; tap
 *           the right coral (paternal) homologue to JAM its spindle fiber to the left pole,
 *           then click Pull Anaphase -> Gametes to watch n+1 & n-1 form live!
 *
 * Closed resolved palette `c` only; zero hardcoded hex/rgb; ASCII-only JS.
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import {
  W, H, pill, chipRow, clamp, drawBackdrop,
} from 'simulations/base/kit/SimLook.js';
import {
  cellDivSpec, MEIOSIS_PHASES, MITOSIS_PHASES,
} from 'simulations/base/kit/SimCellDivSpec.js';
import { drawCellDivStage } from 'simulations/base/kit/SimCellDiv.js';

export class CellDivShowcaseScene extends SimScene {
  static VISUAL_PROFILE = 'rich';
  static SETTING = 'water';
  static CONTINUOUS = true;
  static DRAGGABLE = true;
  static BEAT_STEP_MAP = [[{ idx: 0 }], [{ idx: 1 }], [{ idx: 2 }]];
  static ARIA_LABEL = 'Full-stage animated cell division lab: meiosis with draggable X-shaped chiasma crossing-over and live ploidy/DNA pills, animal cleavage furrow vs plant cell-plate mitosis, and interactive nondisjunction spindle-jam simulation.';

  static CONTROLS = [
    { type: 'button', id: 'phasePrev', label: 'Phase -' },
    { type: 'button', id: 'phaseNext', label: 'Phase +' },
    { type: 'button', id: 'toggleSwap', label: 'Cross Over (X)' },
    {
      type: 'segmented', id: 'cellType', label: 'Cell:', value: 'animal',
      options: [
        { value: 'animal', label: 'Animal (Furrow)' },
        { value: 'plant', label: 'Plant (Cell Plate)' },
      ],
    },
    { type: 'button', id: 'jamToggle', label: 'Jam Homologue Spindle' },
    { type: 'button', id: 'pullAnaphase', label: 'Pull Anaphase \u2192 T2' },
    { type: 'button', id: 'resetNd', label: 'Reset to M1' },
  ];

  enter() {
    this.meiosisIdx = MEIOSIS_PHASES.indexOf('P1');
    this.mitosisIdx = MITOSIS_PHASES.indexOf('A');
    this.crossActive = false;
    this.locusFrac = 0.62;
    this.cellType = 'animal';
    this.ndPhase = 'M1'; // 'M1' -> 'A1' -> 'T2'
    this.ndJammed = false;
    this.animT = 1;
    this._chiasma = null;
    this._jamTarget = null;
    this._drag = false;
    this._found = { recomb: false, plantPlate: false, nd: false };
  }

  isControlHidden(id) {
    const s = this.stage < 0 ? 0 : this.stage;
    if (id === 'phasePrev' || id === 'phaseNext') return s === 2;
    if (id === 'toggleSwap') return s !== 0;
    if (id === 'cellType') return s !== 1;
    if (id === 'jamToggle' || id === 'pullAnaphase' || id === 'resetNd') return s !== 2;
    return true;
  }

  getControlValue(id) {
    if (id === 'cellType') return this.cellType;
    return undefined;
  }

  onControlChange(id, v) {
    const s = this.stage < 0 ? 0 : this.stage;
    if (id === 'phaseNext') {
      if (s === 0) this.meiosisIdx = Math.min(MEIOSIS_PHASES.length - 1, this.meiosisIdx + 1);
      else this.mitosisIdx = Math.min(MITOSIS_PHASES.length - 1, this.mitosisIdx + 1);
      this.animT = 0;
    } else if (id === 'phasePrev') {
      if (s === 0) this.meiosisIdx = Math.max(0, this.meiosisIdx - 1);
      else this.mitosisIdx = Math.max(0, this.mitosisIdx - 1);
      this.animT = 0;
    } else if (id === 'toggleSwap') {
      this.crossActive = !this.crossActive;
    } else if (id === 'cellType') {
      this.cellType = String(v);
      this.animT = 0;
    } else if (id === 'jamToggle') {
      this.ndJammed = !this.ndJammed;
      this.ndPhase = 'M1';
    } else if (id === 'pullAnaphase') {
      if (this.ndPhase === 'M1') this.ndPhase = 'A1';
      else if (this.ndPhase === 'A1') this.ndPhase = 'T2';
      else this.ndPhase = 'A1';
      this.animT = 0;
    } else if (id === 'resetNd') {
      this.ndPhase = 'M1';
      this.ndJammed = false;
      this.animT = 1;
    }
    this._checkCelebrations();
    this.requestUiUpdate?.();
  }

  _checkCelebrations() {
    const s = this.stage < 0 ? 0 : this.stage;
    if (s === 0 && MEIOSIS_PHASES[this.meiosisIdx] === 'T2' && this.crossActive && !this._found.recomb) {
      this._found.recomb = true;
      this.celebrate?.(W / 2, 240);
    }
    if (s === 1 && MITOSIS_PHASES[this.mitosisIdx] === 'T' && this.cellType === 'plant' && !this._found.plantPlate) {
      this._found.plantPlate = true;
      this.celebrate?.(W / 2, 240);
    }
    if (s === 2 && this.ndPhase === 'T2' && this.ndJammed && !this._found.nd) {
      this._found.nd = true;
      this.celebrate?.(W / 2, 240);
    }
  }

  pointerDown(pt) {
    const s = this.stage < 0 ? 0 : this.stage;
    if (s === 0 && this._chiasma && Math.hypot(pt.x - this._chiasma.x, pt.y - this._chiasma.y) <= this._chiasma.r + 8) {
      this._drag = true;
      this.crossActive = true;
      return true;
    }
    if (s === 2 && this._jamTarget && Math.hypot(pt.x - this._jamTarget.x, pt.y - this._jamTarget.y) <= this._jamTarget.r + 8) {
      this.ndJammed = !this.ndJammed;
      this.requestUiUpdate?.();
      return true;
    }
    return false;
  }

  pointerMove(pt) {
    if (!this._drag || !this._chiasma) return false;
    const ch = this._chiasma;
    const raw = (pt.y - (ch.bY + 5)) / (ch.bH * 0.48);
    this.locusFrac = Math.round(clamp(0.5 + (raw - 0.45) * 0.5, 0.34, 0.84) * 100) / 100;
    this.crossActive = true;
    return false;
  }

  pointerUp() {
    if (!this._drag) return false;
    this._drag = false;
    this.requestUiUpdate?.();
    return true;
  }

  update(dt) {
    if (this.animT < 1) this.animT = Math.min(1, this.animT + dt * 1.45);
  }

  draw(ctx, c, t) {
    drawBackdrop(ctx, c, 'plain', { setting: 'water' });
    const s = this.stage < 0 ? 0 : this.stage;
    const stageRect = { x: 18, y: 58, w: 644, h: 394 };

    const spec = s === 0
      ? cellDivSpec({ mode: 'meiosis', phase: MEIOSIS_PHASES[this.meiosisIdx], crossingOver: { active: this.crossActive, locusFrac: this.locusFrac } })
      : s === 1
        ? cellDivSpec({ mode: 'mitosis', phase: MITOSIS_PHASES[this.mitosisIdx], cellType: this.cellType })
        : cellDivSpec({ mode: 'meiosis', phase: this.ndPhase, aberration: this.ndJammed ? 'nondisjunction-m1' : 'none', crossingOver: { active: false } });

    const headCol = spec.aberration !== 'none' ? c.s6 : spec.hasRecomb && spec.phase === 'T2' ? c.good : c.accent;
    const headTitle = s === 2
      ? `Nondisjunction Lab  \u00b7  ${spec.phaseName}`
      : `${spec.mode === 'mitosis' ? 'Mitosis' : 'Meiosis'}  \u00b7  ${spec.phaseName}`;
    pill(ctx, c, headTitle, W / 2, 32, { variant: 'outline', tone: headCol, size: 16, display: true });

    const drawn = drawCellDivStage(ctx, c, spec, stageRect, { t, animT: this.animT, allowJam: s === 2 && this.ndPhase === 'M1' });
    this._chiasma = drawn.chiasmaHandle;
    this._jamTarget = drawn.jamTarget;

    chipRow(ctx, c, [
      { text: `${spec.cellCount} ${spec.cellCount === 1 ? 'Cell' : 'Cells'}`, variant: 'outline', tone: c.stroke },
      { text: `Ploidy: ${CellDivShowcaseScene.arrow(spec.ploidyLabel)}`, variant: 'tint', tone: spec.aberration !== 'none' ? c.s6 : c.good },
      { text: `DNA: ${CellDivShowcaseScene.arrow(spec.dnaLabel)}`, variant: 'tint', tone: c.warning },
      { text: `${spec.chromosomesPerCell} chr / ${spec.chromatidsPerCell} ctd`, variant: 'outline', tone: c.stroke },
    ], W / 2, H - 28, { align: 'center', size: 15, display: true });
  }

  static arrow(str) {
    return String(str ?? '').split('->').join('\u2192');
  }
}
