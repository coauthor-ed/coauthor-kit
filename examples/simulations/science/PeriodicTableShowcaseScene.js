/**
 * PeriodicTableShowcaseScene - Full-Stage Interactive 680x520 SimScene:
 * - Beat 0: Live 18-Column Periodic Table Heatmap (Blocks s/p/d/f | Atomic Radius |
 *           Ionization Energy | Electronegativity) with a LIVE 4-layer SimAtom Bohr
 *           atom + readouts morphing in real time inside the central pocket as the
 *           learner clicks or drags across periods & groups!
 * - Beat 1: Interactive Ionization Anomaly & Electron-Pull Lab (Be > B, N > O in
 *           Period 2; Mg > Al, P > S in Period 3) with SimAtom extraction rig,
 *           2s/2p (3s/3p) orbital subshell chambers, and scrubbable IE1 staircase!
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { W, H, chipRow, drawBackdrop } from 'simulations/base/kit/SimLook.js';
import { periodicTableSpec, elementByZ } from 'simulations/base/kit/SimPeriodicTableSpec.js';
import { drawPeriodicTableStage, drawIonizationTugStage } from 'simulations/base/kit/SimPeriodicTable.js';

const PERIOD2_ZS = [3, 4, 5, 6, 7, 8, 9, 10];
const PERIOD3_ZS = [11, 12, 13, 14, 15, 16, 17, 18];

export class PeriodicTableShowcaseScene extends SimScene {
  static VISUAL_PROFILE = 'rich';
  static SETTING = 'none';
  static CONTINUOUS = true;
  static DRAGGABLE = true;
  static BEAT_STEP_MAP = [[{ idx: 0 }], [{ idx: 1 }]];
  static ARIA_LABEL = 'Interactive 118-element periodic table with live morphing Bohr atom and Period 2/3 ionization anomaly electron-extraction lab';

  static CONTROLS = [
    {
      id: 'heatmap', type: 'segmented', label: 'Heatmap:', value: 'block',
      options: [
        { value: 'block', label: 'Blocks s/p/d/f' },
        { value: 'radius', label: 'Atomic Radius' },
        { value: 'ie', label: 'IE1 Energy' },
        { value: 'en', label: 'Electroneg.' },
      ],
    },
    {
      id: 'trendSet', type: 'segmented', label: 'Period:', value: 'period2',
      options: [
        { value: 'period2', label: 'Period 2 (Be>B, N>O)' },
        { value: 'period3', label: 'Period 3 (Mg>Al, P>S)' },
      ],
    },
    { id: 'elemIdx', type: 'slider', label: 'Element Scrub:', min: 0, max: 7, step: 1, value: 1 },
  ];

  enter(stage) {
    if (!this._inited) {
      this._inited = true;
      this._heatmap = 'block';
      this._selectedZ = 6; // Carbon in Period 2 for Beat 0 start
      this._trendSet = 'period2';
      this._elemIdx = 1;   // Be (Z=4) in Beat 1 -> right beside B dip!
      this._dispRad = elementByZ(6)?.rad ?? 77;
      this._dragging = false;
      this._dragOrigin = null;
      this._dragVisitedCols = new Set();
      this._dragVisitedPers = new Set();
      this._trendHint = '';
      this._found = {};
    }
    this._dragging = false;
    this._hits = [];
    if (stage === 1) {
      const zs = this._trendSet === 'period3' ? PERIOD3_ZS : PERIOD2_ZS;
      const el = elementByZ(zs[this._elemIdx] ?? zs[1]);
      if (el) this._dispRad = el.rad;
    }
  }

  isControlHidden(id) {
    const s = this.stage < 0 ? 0 : this.stage;
    if (id === 'heatmap') return s !== 0;
    if (id === 'trendSet' || id === 'elemIdx') return s !== 1;
    return true;
  }

  onControlChange(id, value) {
    if (id === 'heatmap') {
      this._heatmap = String(value);
    } else if (id === 'trendSet') {
      this._trendSet = String(value) === 'period3' ? 'period3' : 'period2';
      this._checkAnomalyFind();
    } else if (id === 'elemIdx') {
      this._elemIdx = Math.max(0, Math.min(7, Math.round(Number(value) || 0)));
      this._checkAnomalyFind();
    }
    this.requestUiUpdate?.();
  }

  getControlValue(id) {
    if (id === 'heatmap') return this._heatmap;
    if (id === 'trendSet') return this._trendSet;
    if (id === 'elemIdx') return this._elemIdx;
    return undefined;
  }

  _activeZ() {
    const s = this.stage < 0 ? 0 : this.stage;
    if (s === 0) return this._selectedZ;
    const zs = this._trendSet === 'period3' ? PERIOD3_ZS : PERIOD2_ZS;
    return zs[this._elemIdx] ?? zs[0];
  }

  _spec() {
    return periodicTableSpec({
      heatmap: this._heatmap,
      selectedZ: this._activeZ(),
      trendSet: this._trendSet,
    });
  }

  update(d) {
    const el = elementByZ(this._activeZ());
    const targetRad = el?.rad ?? 100;
    const k = Math.min(1, d * 12);
    this._dispRad += (targetRad - this._dispRad) * k;
  }

  _checkAnomalyFind(cx = W * 0.7, cy = 220) {
    const z = this._activeZ();
    if ((z === 5 || z === 8 || z === 13 || z === 16) && !this._found.anomaly) {
      this._found.anomaly = true;
      this.celebrate?.(cx, cy);
    }
  }

  _selectCellFromPoint(pt, isDrag) {
    const hit = this._hits.find(
      (h) => h.kind === 'cell' && pt.x >= h.x && pt.x <= h.x + h.w && pt.y >= h.y && pt.y <= h.y + h.h,
    );
    if (!hit) return false;
    const prevZ = this._selectedZ;
    this._selectedZ = hit.z;
    const el = elementByZ(hit.z);
    if (!el) return true;

    if (!isDrag) {
      this._dragOrigin = { per: el.per, grp: el.grp, z: el.z };
      this._dragVisitedCols = new Set([el.col]);
      this._dragVisitedPers = new Set([el.per]);
    } else if (this._dragOrigin) {
      if (el.per === this._dragOrigin.per) {
        this._dragVisitedCols.add(el.col);
        if (this._dragVisitedCols.size >= 3) {
          this._trendHint = `Period ${el.per}: higher +Z pulls shells tighter!`;
          if (!this._found.trendDrag) {
            this._found.trendDrag = true;
            this.celebrate?.(hit.cx, hit.cy);
          }
        }
      }
      if (el.grp === this._dragOrigin.grp) {
        this._dragVisitedPers.add(el.per);
        if (this._dragVisitedPers.size >= 3) {
          this._trendHint = `Group ${el.grp}: each period adds a new shell!`;
          if (!this._found.trendDrag) {
            this._found.trendDrag = true;
            this.celebrate?.(hit.cx, hit.cy);
          }
        }
      }
    }
    return prevZ !== this._selectedZ || !isDrag;
  }

  _scrubIeFromPoint(pt) {
    const bar = this._hits.find(
      (h) => h.kind === 'ie-bar' && pt.x >= h.x && pt.x <= h.x + h.w && pt.y >= h.y - 12 && pt.y <= h.y + h.h + 10,
    );
    if (bar) {
      const changed = this._elemIdx !== bar.idx;
      this._elemIdx = bar.idx;
      this._checkAnomalyFind(bar.cx, bar.topY);
      return changed || true;
    }
    const scrub = this._hits.find((h) => h.kind === 'ie-scrub');
    if (scrub && pt.x >= scrub.x && pt.x <= scrub.x + scrub.w && pt.y >= scrub.y - 12 && pt.y <= scrub.y + scrub.h + 10) {
      const u = (pt.x - scrub.x) / Math.max(1, scrub.w);
      const idx = Math.max(0, Math.min(scrub.count - 1, Math.floor(u * scrub.count)));
      const changed = this._elemIdx !== idx;
      this._elemIdx = idx;
      this._checkAnomalyFind(pt.x, scrub.y + 80);
      return changed;
    }
    return false;
  }

  pointerDown(pt) {
    const s = this.stage < 0 ? 0 : this.stage;
    if (s === 0) {
      const ok = this._selectCellFromPoint(pt, false);
      if (ok) {
        this._dragging = true;
        this.requestUiUpdate?.();
      }
      return ok;
    }
    const ok = this._scrubIeFromPoint(pt);
    if (ok) {
      this._dragging = true;
      this.requestUiUpdate?.();
    }
    return ok;
  }

  pointerMove(pt) {
    if (!this._dragging) return false;
    const s = this.stage < 0 ? 0 : this.stage;
    if (s === 0) return this._selectCellFromPoint(pt, true);
    return this._scrubIeFromPoint(pt);
  }

  pointerUp() {
    this._dragging = false;
  }

  draw(ctx, c, t) {
    drawBackdrop(ctx, c, 'plain', { setting: 'none' });
    const s = this.stage < 0 ? 0 : this.stage;
    const sp = this._spec();

    const stageRect = { x: 8, y: 10, w: W - 16, h: H - 68 };
    const drawn = s === 0
      ? drawPeriodicTableStage(ctx, c, sp, stageRect, { t, dispRad: this._dispRad, trendHint: this._trendHint })
      : drawIonizationTugStage(ctx, c, sp, stageRect, { t, dispRad: this._dispRad });
    this._hits = drawn.hits || [];

    const sel = sp.selected;
    let chips;
    if (s === 0) {
      const tBg = this._found.trendDrag ? c.good : c.accent;
      chips = [
        { text: `${sel.sym} (Z=${sel.z}) ${sel.config}`, variant: 'outline', tone: c.stroke },
        { text: `r=${sel.rad} pm \u00b7 IE1=${sel.ie}`, variant: 'outline', tone: c.good },
        {
          text: this._found.trendDrag ? 'Trend Compared!' : 'Drag Across Period or Group',
          variant: 'tint',
          tone: tBg,
        },
      ];
    } else {
      const selTrend = sp.trendItems.find((e) => e.z === sel.z) || sp.trendItems[0];
      const isAnom = !!selTrend?.anomaly;
      const aBg = isAnom ? c.warning : this._found.anomaly ? c.good : c.accent;
      chips = [
        { text: `${sel.sym}: ${sel.config}`, variant: 'outline', tone: c.stroke },
        { text: `IE1=${sel.ie} \u00b7 r=${sel.rad} pm`, variant: 'outline', tone: c.accent },
        {
          text: isAnom ? `Anomaly Dip: ${selTrend.anomaly.pair}!` : 'Inspect Amber DIP Bars',
          variant: 'tint',
          tone: aBg,
        },
      ];
    }
    chipRow(ctx, c, chips, W / 2, H - 28, { align: 'center', size: 15, display: true });
  }
}
export default PeriodicTableShowcaseScene;
