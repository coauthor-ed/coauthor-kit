/**
 * GeneticsShowcaseScene.js - Flagship 680x520 Quill SimScene Living Biology Genetics Lab:
 * - Beat 0: Living Pea-Seed & Snapdragon Flower Punnett Cross Lab (4-layer shaded
 *   Round/Wrinkled peas & Crimson/Pink/White 5-petal blossoms, animated gamete
 *   drop-in, clickable parent specimen chips & live horizontal phenotype bars)
 * - Beat 1: Draggable Banded Chromosome Linkage Map (cM) (paired homologous banded
 *   chromatids with directly draggable glowing gene pins B & C, live crossing-over
 *   chiasma sparks & Parental vs Recombinant gamete gauges capping at 50% RF)
 * - Beat 2: Interactive 3-Generation Pedigree Detective (tap any person on the tree
 *   to reveal deduced genotypes & glowing allele transmission arrows; test hypotheses
 *   to highlight exact contradicting edges in crimson or confirm all in emerald)
 *
 * Closed resolved palette `c` only; zero hardcoded hex/rgb; 100% ASCII.
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { W, H, chipRow, clamp, drawBackdrop } from 'simulations/base/kit/SimLook.js';
import {
  punnettSpec,
  linkageMapSpec,
  pedigreeSpec,
  drawPunnettLab,
  drawLinkageLab,
  drawPedigreeLab,
} from 'simulations/base/kit/SimGenetics.js';

const MONO_CYCLE = ['RR', 'Rr', 'rr'];
const DI_CYCLE = ['RrYy', 'RRYy', 'rryy'];

export class GeneticsShowcaseScene extends SimScene {
  static VISUAL_PROFILE = 'rich';
  static SETTING = 'none';
  static CONTINUOUS = true;
  static DRAGGABLE = true;
  static BEAT_STEP_MAP = [[{ idx: 0 }], [{ idx: 1 }], [{ idx: 2 }]];
  static ARIA_LABEL = 'Interactive genetics laboratory: living pea-seed and snapdragon flower Punnett cross lab, draggable banded chromosome linkage map with chiasma sparks, and 3-generation interactive pedigree detective';

  static CONTROLS = [
    {
      id: 'crossMode', type: 'segmented', label: 'Cross:', value: 'monohybrid',
      options: [
        { value: 'monohybrid', label: 'Pea 2x2 (3:1)' },
        { value: 'incomplete', label: 'Flower (1:2:1)' },
        { value: 'dihybrid', label: 'Dihybrid 4x4' },
      ],
    },
    {
      id: 'p1Mono', type: 'segmented', label: 'P1:', value: 'Rr',
      options: [
        { value: 'RR', label: 'RR' },
        { value: 'Rr', label: 'Rr' },
        { value: 'rr', label: 'rr' },
      ],
    },
    {
      id: 'p2Mono', type: 'segmented', label: 'P2:', value: 'Rr',
      options: [
        { value: 'RR', label: 'RR' },
        { value: 'Rr', label: 'Rr' },
        { value: 'rr', label: 'rr' },
      ],
    },
    {
      id: 'p1Di', type: 'segmented', label: 'P1:', value: 'RrYy',
      options: [
        { value: 'RrYy', label: 'RrYy' },
        { value: 'RRYy', label: 'RRYy' },
        { value: 'rryy', label: 'rryy' },
      ],
    },
    {
      id: 'p2Di', type: 'segmented', label: 'P2:', value: 'RrYy',
      options: [
        { value: 'RrYy', label: 'RrYy' },
        { value: 'RRYy', label: 'RRYy' },
        { value: 'rryy', label: 'rryy' },
      ],
    },
    { id: 'rfAB', type: 'slider', label: 'Pin B (cM):', min: 5, max: 50, step: 1, value: 18 },
    { id: 'rfBC', type: 'slider', label: 'B-C Gap (cM):', min: 5, max: 24, step: 1, value: 14 },
    { id: 'unlinkedBtn', type: 'button', label: 'Test 50 cM Unlinked' },
    {
      id: 'pedCase', type: 'segmented', label: 'Pedigree:', value: 'autosomal-recessive',
      options: [
        { value: 'autosomal-recessive', label: 'Case A (CF)' },
        { value: 'autosomal-dominant', label: 'Case B (Poly)' },
        { value: 'x-linked-recessive', label: 'Case C (Color)' },
      ],
    },
    {
      id: 'pedHyp', type: 'segmented', label: 'Hypothesis:', value: 'autosomal-dominant',
      options: [
        { value: 'autosomal-recessive', label: 'Autosomal Rec' },
        { value: 'autosomal-dominant', label: 'Autosomal Dom' },
        { value: 'x-linked-recessive', label: 'X-Linked Rec' },
      ],
    },
    { id: 'revealAll', type: 'button', label: 'Reveal Genotypes' },
  ];

  enter(stage) {
    if (!this._inited) {
      this._inited = true;
      this._crossMode = 'monohybrid';
      this._p1 = 'Rr';
      this._p2 = 'Rr';
      this._dropPhase = 0;
      this._selCell = null;

      this._posB = 18;
      this._posC = 32;
      this._draggingPin = null;

      this._pedCase = 'autosomal-recessive';
      this._pedHyp = 'autosomal-dominant';
      this._revealedIds = new Set(['II-1']);
      this._selectedPerson = null;
      this._found = {};
    }
    this._hits = [];
    this._linkAxis = null;
    this._violatingPt = null;
    this._draggingPin = null;
    if (stage === 0) {
      this._dropPhase = 0;
    }
  }

  isControlHidden(id) {
    const s = this.stage < 0 ? 0 : this.stage;
    if (s === 0) {
      if (id === 'crossMode') return false;
      const isDi = this._crossMode === 'dihybrid';
      if (id === 'p1Mono' || id === 'p2Mono') return isDi;
      if (id === 'p1Di' || id === 'p2Di') return !isDi;
      return true;
    }
    if (s === 1) {
      return !(id === 'rfAB' || id === 'rfBC' || id === 'unlinkedBtn');
    }
    return !(id === 'pedCase' || id === 'pedHyp' || id === 'revealAll');
  }

  getControlValue(id) {
    if (id === 'crossMode') return this._crossMode;
    if (id === 'p1Mono' || id === 'p1Di') return this._p1;
    if (id === 'p2Mono' || id === 'p2Di') return this._p2;
    if (id === 'rfAB') return this._posB;
    if (id === 'rfBC') return Math.max(5, Math.min(24, Math.abs(this._posC - this._posB)));
    if (id === 'pedCase') return this._pedCase;
    if (id === 'pedHyp') return this._pedHyp;
    return undefined;
  }

  onControlChange(id, v) {
    if (id === 'crossMode') {
      this._crossMode = String(v);
      if (this._crossMode === 'dihybrid') {
        this._p1 = 'RrYy';
        this._p2 = 'RrYy';
      } else {
        this._p1 = 'Rr';
        this._p2 = 'Rr';
      }
      this._selCell = null;
      this._dropPhase = 0;
      this._checkPunnettFinds();
    } else if (id === 'p1Mono' || id === 'p1Di') {
      this._p1 = String(v);
      this._dropPhase = 0;
      this._checkPunnettFinds();
    } else if (id === 'p2Mono' || id === 'p2Di') {
      this._p2 = String(v);
      this._dropPhase = 0;
      this._checkPunnettFinds();
    } else if (id === 'rfAB') {
      const gap = Math.max(5, Math.abs(this._posC - this._posB));
      this._posB = clamp(Math.round(Number(v)), 5, 50);
      this._posC = clamp(this._posB + gap, this._posB + 5, 74);
      this._checkLinkageFind();
    } else if (id === 'rfBC') {
      const gap = clamp(Math.round(Number(v)), 5, 24);
      this._posC = clamp(this._posB + gap, 10, 74);
    } else if (id === 'unlinkedBtn') {
      this._posB = 50;
      this._posC = 66;
      this._checkLinkageFind();
    } else if (id === 'pedCase') {
      this._pedCase = String(v);
      this._pedHyp = this._pedCase === 'autosomal-recessive' ? 'autosomal-dominant' : 'autosomal-recessive';
      this._revealedIds = new Set();
      this._selectedPerson = null;
    } else if (id === 'pedHyp') {
      this._pedHyp = String(v);
      this._evaluatePedigreeFeedback();
    } else if (id === 'revealAll') {
      const sp = pedigreeSpec({ preset: this._pedCase, hypothesis: this._pedHyp });
      const allRev = sp.nodes.every((n) => this._revealedIds.has(n.id));
      if (allRev) {
        this._revealedIds = new Set();
        this._selectedPerson = null;
      } else {
        this._revealedIds = new Set(sp.nodes.map((n) => n.id));
      }
    }
    this.requestUiUpdate?.();
  }

  _checkPunnettFinds() {
    const sp = punnettSpec({ mode: this._crossMode, parent1: this._p1, parent2: this._p2 });
    if (this._crossMode === 'incomplete' && sp.phenoRatioStr === '1:2:1' && !this._found.inc) {
      this._found.inc = true;
      this.celebrate?.(210, 260);
    }
    if (this._crossMode === 'dihybrid' && sp.phenoRatioStr === '9:3:3:1' && !this._found.di) {
      this._found.di = true;
      this.celebrate?.(210, 260);
    }
  }

  _checkLinkageFind() {
    if (this._posB >= 50 && !this._found.unlinked) {
      this._found.unlinked = true;
      this.celebrate?.(360, 210);
    }
  }

  _evaluatePedigreeFeedback() {
    const sp = pedigreeSpec({ preset: this._pedCase, hypothesis: this._pedHyp });
    if (sp.isConsistent) {
      if (!this._found[`ped_${this._pedCase}`]) {
        this._found[`ped_${this._pedCase}`] = true;
        this.celebrate?.(W * 0.5, H * 0.44);
      }
    } else {
      const vx = this._violatingPt?.x ?? W * 0.45;
      const vy = this._violatingPt?.y ?? H * 0.42;
      this.oops?.(vx, vy);
    }
  }

  update(d) {
    const s = this.stage < 0 ? 0 : this.stage;
    if (s === 0 && this._dropPhase < 1) {
      this._dropPhase = Math.min(1, this._dropPhase + d * 1.45);
    }
  }

  _dragPinToX(px) {
    if (!this._linkAxis || !this._draggingPin) return;
    const { x0, x1, maxCm } = this._linkAxis;
    const cm = Math.round(clamp(((px - x0) / Math.max(1, x1 - x0)) * maxCm, 5, maxCm - 1));
    if (this._draggingPin === 'B') {
      const newB = clamp(cm, 5, 50);
      if (newB !== this._posB) {
        const prevGap = Math.max(6, this._posC - this._posB);
        this._posB = newB;
        if (this._posC <= this._posB + 4) {
          this._posC = clamp(this._posB + prevGap, this._posB + 5, 74);
        }
        this._checkLinkageFind();
      }
    } else if (this._draggingPin === 'C') {
      let newC = clamp(cm, 8, 74);
      if (Math.abs(newC - this._posB) < 5) {
        newC = newC >= this._posB ? Math.min(74, this._posB + 5) : Math.max(5, this._posB - 5);
      }
      this._posC = newC;
    }
  }

  pointerDown(pt) {
    const s = this.stage < 0 ? 0 : this.stage;
    if (s === 0) {
      for (const h of this._hits) {
        if (pt.x >= h.x && pt.x <= h.x + h.w && pt.y >= h.y && pt.y <= h.y + h.h) {
          const cycle = this._crossMode === 'dihybrid' ? DI_CYCLE : MONO_CYCLE;
          if (h.kind === 'cycleP1') {
            this._p1 = cycle[(cycle.indexOf(this._p1) + 1) % cycle.length];
            this._dropPhase = 0;
            this._checkPunnettFinds();
            this.requestUiUpdate?.();
            return true;
          }
          if (h.kind === 'cycleP2') {
            this._p2 = cycle[(cycle.indexOf(this._p2) + 1) % cycle.length];
            this._dropPhase = 0;
            this._checkPunnettFinds();
            this.requestUiUpdate?.();
            return true;
          }
          if (h.kind === 'pcell') {
            const same = this._selCell && this._selCell.row === h.row && this._selCell.col === h.col;
            this._selCell = same ? null : { row: h.row, col: h.col };
            this.requestUiUpdate?.();
            return true;
          }
        }
      }
      return false;
    }

    if (s === 1) {
      // Pick closest draggable pin (B or C)
      for (const h of this._hits) {
        if ((h.kind === 'pinB' || h.kind === 'pinC')
          && pt.x >= h.x && pt.x <= h.x + h.w && pt.y >= h.y && pt.y <= h.y + h.h) {
          this._draggingPin = h.kind === 'pinB' ? 'B' : 'C';
          this._dragPinToX(pt.x);
          this.requestUiUpdate?.();
          return true;
        }
      }
      return false;
    }

    if (s === 2) {
      for (const h of this._hits) {
        if (h.kind === 'person' && Math.hypot(pt.x - h.cx, pt.y - h.cy) <= h.r) {
          if (this._selectedPerson === h.id) {
            this._selectedPerson = null;
          } else {
            this._selectedPerson = h.id;
            this._revealedIds.add(h.id);
          }
          this.requestUiUpdate?.();
          return true;
        }
      }
    }
    return false;
  }

  pointerMove(pt) {
    if (this._draggingPin && (this.stage < 0 ? 0 : this.stage) === 1) {
      this._dragPinToX(pt.x);
      return true;
    }
    return false;
  }

  pointerUp() {
    if (this._draggingPin) {
      this._draggingPin = null;
      this._checkLinkageFind();
    }
    this.requestUiUpdate?.();
    return true;
  }

  draw(ctx, c, t) {
    drawBackdrop(ctx, c, 'plain', { setting: 'none' });
    const s = this.stage < 0 ? 0 : this.stage;
    const rect = { x: 8, y: 10, w: W - 16, h: H - 68 };

    if (s === 0) {
      const sp = punnettSpec({ mode: this._crossMode, parent1: this._p1, parent2: this._p2 });
      const headBg = this._crossMode === 'incomplete' ? c.s4 : this._crossMode === 'dihybrid' ? c.good : c.accent;

      const res = drawPunnettLab(ctx, c, sp, rect, {
        t,
        dropPhase: this._dropPhase,
        selectedCell: this._selCell,
      });
      this._hits = res.hits || [];

      chipRow(ctx, c, [
        { text: `Pheno: ${sp.phenoRatioStr}`, variant: 'tint', tone: headBg },
        { text: `Geno: ${sp.genoRatioStr}`, variant: 'outline', tone: c.stroke },
        { text: `${sp.totalCells} Offspring`, variant: 'outline', tone: c.accent },
      ], W / 2, H - 28, { align: 'center', size: 15, display: true });
      return;
    }

    if (s === 1) {
      const rfAB = this._posB;
      const rfBC = Math.max(2, Math.abs(this._posC - this._posB));
      const rfAC = Math.min(50, this._posC);
      const sp = linkageMapSpec({ rfAB, rfBC, rfAC });

      const res = drawLinkageLab(ctx, c, sp, rect, {
        t,
        posB: this._posB,
        posC: this._posC,
        draggingPin: this._draggingPin,
      });
      this._hits = res.hits || [];
      this._linkAxis = res.axis || null;

      chipRow(ctx, c, [
        { text: `Order: ${sp.orderString}`, variant: 'outline', tone: c.stroke },
        { text: `Parental: ${sp.parentalPct}%`, variant: 'tint', tone: c.good },
        { text: `Recomb: ${sp.recombinantPct}% (max 50%)`, variant: 'tint', tone: c.warning },
      ], W / 2, H - 28, { align: 'center', size: 15, display: true });
      return;
    }

    const sp = pedigreeSpec({ preset: this._pedCase, hypothesis: this._pedHyp });
    const headBg = sp.isConsistent ? c.good : c.bad;

    const res = drawPedigreeLab(ctx, c, sp, rect, {
      t,
      revealedIds: this._revealedIds,
      selectedId: this._selectedPerson,
    });
    this._hits = res.hits || [];
    this._violatingPt = res.violatingPoint || null;

    const selNode = this._selectedPerson ? sp.nodes.find((n) => n.id === this._selectedPerson) : null;
    chipRow(ctx, c, [
      { text: sp.title, variant: 'outline', tone: c.stroke },
      { text: selNode ? `${selNode.id}: ${selNode.geno} (${selNode.status})` : `Revealed: ${this._revealedIds.size}/${sp.nodes.length}`, variant: 'tint', tone: c.warning },
      { text: sp.isConsistent ? 'All Gens Match!' : 'Check Red Edge!', variant: 'tint', tone: headBg },
    ], W / 2, H - 28, { align: 'center', size: 15, display: true });
  }
}

export default GeneticsShowcaseScene;
