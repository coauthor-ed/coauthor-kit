/**
 * MolBioShowcaseScene.js - Flagship 680x520 Quill SimScene Molecular Biology Lab:
 * - Beat 0: Live DNA Replication Fork (gliding Helicase wedge, continuous 5'->3'
 *   Leading strand vs discontinuous 5'->3' Lagging Okazaki fragments + DNA Ligase)
 * - Beat 1: Interactive lac Operon Switch (toggle Lactose Inducer to detach LacI
 *   repressor from Operator O + Low Glucose cAMP-CAP maximal boost!)
 * - Beat 2: Live Sanger Capillary Chromatogram (4-colour ddNTP peaks with
 *   clickable/draggable base-call cursor reading exact DNA sequence + FASTA)
 *
 * Closed resolved palette `c` only; zero hardcoded hex/rgb; 100% ASCII.
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { W, H, chipRow } from 'simulations/base/kit/SimLook.js';
import { drawDepthField } from 'simulations/base/kit/SimAtom.js';
import {
  replicationForkSpec, lacOperonSpec, sangerTraceSpec,
} from 'simulations/base/kit/SimMolBioSpec.js';
import {
  drawReplicationFork, drawLacOperon, drawSangerChromatogram,
} from 'simulations/base/kit/SimMolBioCanvas.js';

export class MolBioShowcaseScene extends SimScene {
  static VISUAL_PROFILE = 'rich';
  static SETTING = 'lab';
  static CONTINUOUS = true;
  static DRAGGABLE = true;
  static BEAT_STEP_MAP = [[{ idx: 0 }], [{ idx: 1 }], [{ idx: 2 }]];
  static ARIA_LABEL = 'Interactive molecular biology lab: antiparallel DNA replication fork with Okazaki fragments and ligase, E. coli lac operon inducible switch, and 4-colour Sanger sequencing chromatogram';

  static CONTROLS = [
    { id: 'forkProg', type: 'slider', label: 'Fork Progress:', min: 25, max: 100, step: 5, value: 55 },
    {
      id: 'ligaseMode', type: 'segmented', label: 'DNA Ligase:', value: 'off',
      options: [
        { value: 'off', label: 'Unsealed Nicks' },
        { value: 'on', label: 'Seal Okazaki' },
      ],
    },
    {
      id: 'lactose', type: 'segmented', label: 'Lactose Inducer:', value: 'off',
      options: [
        { value: 'off', label: 'Absent (Repressed)' },
        { value: 'on', label: 'Present (+Allolactose)' },
      ],
    },
    {
      id: 'glucose', type: 'segmented', label: 'Glucose:', value: 'high',
      options: [
        { value: 'high', label: 'High (Low cAMP)' },
        { value: 'low', label: 'Low (+cAMP-CAP)' },
      ],
    },
    {
      id: 'sangerPreset', type: 'segmented', label: 'DNA Read:', value: 'brca',
      options: [
        { value: 'brca', label: 'BRCA1' },
        { value: 'insulin', label: 'Insulin' },
        { value: 'gfp', label: 'GFP' },
      ],
    },
    { id: 'baseCursor', type: 'slider', label: 'Base Cursor:', min: 1, max: 16, step: 1, value: 1 },
  ];

  enter() {
    if (!this._inited) {
      this._inited = true;
      this._forkProg = 55;
      this._ligaseOn = false;
      this._lactose = false;
      this._glucose = 'high';
      this._sangerPreset = 'brca';
      this._cursorIdx = 0;
      this._inspectedSet = new Set([0]);
      this._found = {};
    }
    this._hits = [];
    this._plotRect = null;
    this._draggingCursor = false;
  }

  isControlHidden(id) {
    const s = this.stage < 0 ? 0 : this.stage;
    if (id === 'forkProg' || id === 'ligaseMode') return s !== 0;
    if (id === 'lactose' || id === 'glucose') return s !== 1;
    if (id === 'sangerPreset' || id === 'baseCursor') return s !== 2;
    return true;
  }

  getControlValue(id) {
    if (id === 'forkProg') return this._forkProg;
    if (id === 'ligaseMode') return this._ligaseOn ? 'on' : 'off';
    if (id === 'lactose') return this._lactose ? 'on' : 'off';
    if (id === 'glucose') return this._glucose;
    if (id === 'sangerPreset') return this._sangerPreset;
    if (id === 'baseCursor') return this._cursorIdx + 1;
    return undefined;
  }

  onControlChange(id, v) {
    if (id === 'forkProg') this._forkProg = Number(v);
    else if (id === 'ligaseMode') this._ligaseOn = String(v) === 'on';
    else if (id === 'lactose') this._lactose = String(v) === 'on';
    else if (id === 'glucose') this._glucose = String(v);
    else if (id === 'sangerPreset') {
      this._sangerPreset = String(v);
      this._cursorIdx = 0;
    } else if (id === 'baseCursor') {
      this._cursorIdx = Math.max(0, Math.min(15, Number(v) - 1));
      this._inspectedSet.add(this._cursorIdx);
    }
    this._checkFinds();
    this.requestUiUpdate?.();
  }

  _checkFinds() {
    const s = this.stage < 0 ? 0 : this.stage;
    if (s === 0 && this._forkProg >= 90 && this._ligaseOn && !this._found.fork) {
      this._found.fork = true;
      this.celebrate?.(340, 260);
    }
    if (s === 1 && this._lactose && this._glucose === 'low' && !this._found.lac) {
      this._found.lac = true;
      this.celebrate?.(460, 250);
    }
    if (s === 2 && this._inspectedSet.size >= 4 && !this._found.sanger) {
      this._found.sanger = true;
      this.celebrate?.(340, 220);
    }
  }

  _pickCursorFromX(px) {
    if (!this._plotRect) return false;
    const { x, w } = this._plotRect;
    const frac = Math.max(0, Math.min(0.999, (px - x) / Math.max(1, w)));
    const idx = Math.floor(frac * 16);
    if (idx !== this._cursorIdx) {
      this._cursorIdx = idx;
      this._inspectedSet.add(idx);
      this._checkFinds();
      this.requestUiUpdate?.();
    }
    return true;
  }

  pointerDown(pt) {
    const s = this.stage < 0 ? 0 : this.stage;
    if (s === 1) {
      for (const h of this._hits) {
        if (pt.x >= h.x && pt.x <= h.x + h.w && pt.y >= h.y && pt.y <= h.y + h.h) {
          if (h.kind === 'toggle-lactose') this._lactose = !this._lactose;
          else if (h.kind === 'toggle-glucose') this._glucose = this._glucose === 'low' ? 'high' : 'low';
          this._checkFinds();
          this.requestUiUpdate?.();
          return true;
        }
      }
    }
    if (s === 2) {
      for (const h of this._hits) {
        if (h.kind === 'base' && pt.x >= h.x && pt.x <= h.x + h.w && pt.y >= h.y && pt.y <= h.y + h.h) {
          this._draggingCursor = true;
          this._cursorIdx = h.index;
          this._inspectedSet.add(h.index);
          this._checkFinds();
          this.requestUiUpdate?.();
          return true;
        }
      }
    }
    return false;
  }

  pointerMove(pt) {
    if (this._draggingCursor && (this.stage < 0 ? 0 : this.stage) === 2) {
      this._pickCursorFromX(pt.x);
    }
    return false;
  }

  pointerUp() {
    if (!this._draggingCursor) return false;
    this._draggingCursor = false;
    this.requestUiUpdate?.();
    return true;
  }

  draw(ctx, c, t) {
    drawDepthField(ctx, c, { seed: 41 });
    const s = this.stage < 0 ? 0 : this.stage;
    const rect = { x: 10, y: 12, w: W - 20, h: H - 72 };

    if (s === 0) {
      const sp = replicationForkSpec({
        forkProgress: this._forkProg / 100,
        ligaseSealed: this._ligaseOn,
      });
      const res = drawReplicationFork(ctx, c, sp, rect, { t });
      this._hits = res.hits || [];
      chipRow(ctx, c, [
        { text: `Unzipped: ${sp.unzippedBp}/${sp.totalBp} bp`, variant: 'outline', tone: c.stroke },
        { text: `Okazaki: ${sp.okazakiFragments.length}`, variant: 'tint', tone: c.warning },
        {
          text: sp.unsealedNicks === 0 && sp.ligaseSealed ? 'Ligase: 0 Nicks!' : `Nicks Open: ${sp.unsealedNicks}`,
          variant: sp.fullySealed ? 'tint' : 'outline',
          tone: sp.fullySealed ? c.good : c.accent,
        },
      ], W / 2, H - 28, { align: 'center', size: 15, display: true });
      return;
    }

    if (s === 1) {
      const sp = lacOperonSpec({ lactose: this._lactose, glucose: this._glucose });
      const res = drawLacOperon(ctx, c, sp, rect, { t });
      this._hits = res.hits || [];
      chipRow(ctx, c, [
        { text: sp.repressorBound ? 'LacI: Bound on O' : 'LacI: Detached', variant: 'tint', tone: sp.repressorBound ? c.s6 : c.good },
        { text: sp.capBound ? 'cAMP-CAP: Boost ON' : 'cAMP-CAP: Idle', variant: 'outline', tone: sp.capBound ? c.s5 : c.stroke },
        { text: sp.rnaPolActive ? 'mRNA: lacZ-lacY-lacA' : 'mRNA: None', variant: 'outline', tone: c.accent },
      ], W / 2, H - 28, { align: 'center', size: 15, display: true });
      return;
    }

    const sp = sangerTraceSpec({ preset: this._sangerPreset, cursorIndex: this._cursorIdx });
    const res = drawSangerChromatogram(ctx, c, sp, rect, { t });
    this._hits = res.hits || [];
    this._plotRect = res.plotRect || null;
    chipRow(ctx, c, [
      { text: `5'-${sp.sequence}-3'`, variant: 'outline', tone: c.stroke },
      { text: `Call #${sp.selected.position}: ${sp.selected.ddNTP}`, variant: 'tint', tone: c.warning },
      { text: `GC: ${sp.gcPercent}%`, variant: 'outline', tone: c.accent },
    ], W / 2, H - 28, { align: 'center', size: 15, display: true });
  }
}

export default MolBioShowcaseScene;
