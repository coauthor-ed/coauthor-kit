/**
 * MappingMatrixShowcaseScene - Flagship 680x520 Quill SimScene Maths Workbench:
 * - Beat 0: Drag-to-Wire Bijection Lab (grab glowing nodes in Domain A and drag
 *           elastic arrows onto Codomain B; fix Many-One & Into -> Bijective!)
 * - Beat 1: Animated g o f Two-Stage Function Machine (tap 1, 2, or 3 in Set A
 *           to fire an energy token along f then g + clean composite arc below)
 * - Beat 2: Animated Matrix A x B = C Row-x-Column Sweep Machine (click any cell
 *           in C or Auto Sweep to launch gold Row i & magenta Col j product orbs
 *           into the live Combiner Strip)
 *
 * Closed resolved palette `c` only; zero hardcoded hex/rgb; 100% ASCII.
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { W, H, drawBackdrop, chipRow } from 'simulations/base/kit/SimLook.js';
import {
  mappingSpec,
  compositeMappingSpec,
  matrixMulSpec,
  drawMappingLab,
  drawCompositeMachine,
  drawMatrixSweep,
} from 'simulations/base/kit/SimMappingMatrix.js';

const MAPPING_PRESETS = {
  'many-one-into': { domain: ['1', '2', '3'], codomain: ['a', 'b', 'c'], pairs: [['1', 'a'], ['2', 'a'], ['3', 'b']] },
  'one-one-into': { domain: ['1', '2'], codomain: ['a', 'b', 'c'], pairs: [['1', 'a'], ['2', 'c']] },
  'many-one-onto': { domain: ['1', '2', '3'], codomain: ['a', 'b'], pairs: [['1', 'a'], ['2', 'a'], ['3', 'b']] },
  bijective: { domain: ['1', '2', '3'], codomain: ['a', 'b', 'c'], pairs: [['1', 'a'], ['2', 'c'], ['3', 'b']] },
};

const MATRIX_PRESETS = {
  rect: { A: [[2, 1, 3], [0, 4, -1]], B: [[1, 2], [3, -1], [2, 0]] },
  sq: { A: [[3, -2], [1, 4]], B: [[2, 5], [-1, 3]] },
  ident: { A: [[4, -3], [2, 7]], B: [[1, 0], [0, 1]] },
};

export class MappingMatrixShowcaseScene extends SimScene {
  static VISUAL_PROFILE = 'lite';
  static SETTING = 'none';
  static CONTINUOUS = true;
  static DRAGGABLE = true;
  static BEAT_STEP_MAP = [[{ idx: 0 }], [{ idx: 1 }], [{ idx: 2 }]];
  static ARIA_LABEL = 'Interactive maths workbench: drag-to-wire function bijection lab, animated composite g of f two-stage function machine, and row-by-column matrix multiplication sweep bench';

  static CONTROLS = [
    {
      id: 'mapPreset', type: 'segmented', label: 'Preset:', value: 'many-one-into',
      options: [
        { value: 'many-one-into', label: 'Many-One & Into' },
        { value: 'one-one-into', label: 'One-One & Into' },
        { value: 'many-one-onto', label: 'Many-One & Onto' },
        { value: 'bijective', label: 'Bijective' },
      ],
    },
    { id: 'resetMap', type: 'button', label: 'Reset Broken' },
    {
      id: 'compInput', type: 'segmented', label: 'Input x:', value: '1',
      options: [
        { value: '1', label: 'x = 1' },
        { value: '2', label: 'x = 2' },
        { value: '3', label: 'x = 3' },
      ],
    },
    {
      id: 'gVariant', type: 'segmented', label: 'Rule g:', value: 'perm1',
      options: [
        { value: 'perm1', label: 'Bijective g' },
        { value: 'perm2', label: 'Many-One g' },
      ],
    },
    {
      id: 'matPreset', type: 'segmented', label: 'Matrices:', value: 'rect',
      options: [
        { value: 'rect', label: '2x3 * 3x2' },
        { value: 'sq', label: '2x2 * 2x2' },
        { value: 'ident', label: 'Identity I2' },
      ],
    },
    { id: 'stepCell', type: 'button', label: 'Step Cell ->' },
    { id: 'autoSweep', type: 'button', label: 'Auto Sweep' },
  ];

  enter(stage) {
    if (!this._inited) {
      this._inited = true;
      this._loadMapPreset('many-one-into');
      this._compInput = '1';
      this._gVariant = 'perm1';
      this._tracePhase = 0;
      this._traceRunning = true;
      this._userFiredTrace = false;

      this._matPreset = 'rect';
      this._matRow = 0;
      this._matCol = 0;
      this._visitedCells = new Set(['0,0']);
      this._sweepPhase = 0;
      this._autoSweep = false;
      this._autoDwell = 0;
      this._found = {};
    }
    this._hits = [];
    this._drag = null;
    this._selectedDomain = null;
    this._lastPosC = null;
    this._lastActiveC = null;

    if (stage === 1) {
      this._tracePhase = 0;
      this._traceRunning = true;
    } else if (stage === 2) {
      this._sweepPhase = 0;
      this._autoSweep = false;
      this._autoDwell = 0;
    }
  }

  _loadMapPreset(name) {
    const p = MAPPING_PRESETS[name] || MAPPING_PRESETS['many-one-into'];
    this._mapPreset = name;
    this._domain = [...p.domain];
    this._codomain = [...p.codomain];
    this._pairs = p.pairs.map((pr) => [...pr]);
    this._selectedDomain = null;
    this._drag = null;
  }

  isControlHidden(id) {
    const s = this.stage < 0 ? 0 : this.stage;
    if (id === 'mapPreset' || id === 'resetMap') return s !== 0;
    if (id === 'compInput' || id === 'gVariant') return s !== 1;
    if (id === 'matPreset' || id === 'stepCell' || id === 'autoSweep') return s !== 2;
    return true;
  }

  getControlValue(id) {
    if (id === 'mapPreset') return this._mapPreset;
    if (id === 'compInput') return this._compInput;
    if (id === 'gVariant') return this._gVariant;
    if (id === 'matPreset') return this._matPreset;
    return undefined;
  }

  onControlChange(id, v) {
    if (id === 'mapPreset') {
      this._loadMapPreset(String(v));
      this._checkBijection();
    } else if (id === 'resetMap') {
      this._loadMapPreset('many-one-into');
    } else if (id === 'compInput') {
      this._fireCompositeTrace(String(v), true);
    } else if (id === 'gVariant') {
      this._gVariant = String(v);
      this._fireCompositeTrace(this._compInput, true);
    } else if (id === 'matPreset') {
      this._matPreset = String(v);
      this._matRow = 0;
      this._matCol = 0;
      this._visitedCells = new Set(['0,0']);
      this._sweepPhase = 0;
      this._autoSweep = false;
      this._autoDwell = 0;
    } else if (id === 'stepCell') {
      this._autoSweep = false;
      this._advanceMatrixCell();
    } else if (id === 'autoSweep') {
      this._autoSweep = !this._autoSweep;
      if (this._autoSweep) {
        this._matRow = 0;
        this._matCol = 0;
        this._visitedCells = new Set(['0,0']);
        this._sweepPhase = 0;
        this._autoDwell = 0;
      }
    }
    this.requestUiUpdate?.();
  }

  _checkBijection() {
    const sp = mappingSpec({ domain: this._domain, codomain: this._codomain, pairs: this._pairs });
    if (sp.bijective && !this._found.bij) {
      this._found.bij = true;
      this.celebrate?.(W * 0.5, H * 0.48);
    }
  }

  _fireCompositeTrace(inputVal, userAction) {
    this._compInput = inputVal;
    this._tracePhase = 0;
    this._traceRunning = true;
    if (userAction) this._userFiredTrace = true;
  }

  _advanceMatrixCell() {
    const mat = MATRIX_PRESETS[this._matPreset] || MATRIX_PRESETS.rect;
    const rows = mat.A.length;
    const cols = mat.B[0].length;
    const total = rows * cols;
    const cur = this._matRow * cols + this._matCol;
    const next = (cur + 1) % total;
    this._matRow = Math.floor(next / cols);
    this._matCol = next % cols;
    this._visitedCells.add(`${this._matRow},${this._matCol}`);
    this._sweepPhase = 0;
    this._autoDwell = 0;
  }

  _checkMatrixComplete() {
    const mat = MATRIX_PRESETS[this._matPreset] || MATRIX_PRESETS.rect;
    const total = mat.A.length * mat.B[0].length;
    if (this._visitedCells.size >= total && !this._found.mat) {
      this._found.mat = true;
      const cx = this._lastActiveC?.x ?? 520;
      const cy = this._lastActiveC?.y ?? 200;
      this.celebrate?.(cx, cy);
    }
  }

  update(d) {
    const s = this.stage < 0 ? 0 : this.stage;
    if (s === 1 && this._traceRunning) {
      this._tracePhase = Math.min(1, this._tracePhase + d * 0.72);
      if (this._tracePhase >= 1) {
        this._traceRunning = false;
        if (this._userFiredTrace && !this._found.comp) {
          this._found.comp = true;
          const sp = this._currentCompSpec();
          const cp = this._lastPosC?.get?.(sp.activeChain.c);
          this.celebrate?.(cp?.x ?? 550, cp?.y ?? 220);
        }
      }
    } else if (s === 2) {
      if (this._sweepPhase < 1) {
        this._sweepPhase = Math.min(1, this._sweepPhase + d * 0.82);
        if (this._sweepPhase >= 1) {
          this._checkMatrixComplete();
        }
      } else if (this._autoSweep) {
        this._autoDwell += d;
        if (this._autoDwell >= 0.55) {
          const mat = MATRIX_PRESETS[this._matPreset] || MATRIX_PRESETS.rect;
          const total = mat.A.length * mat.B[0].length;
          if (this._visitedCells.size >= total) {
            this._autoSweep = false;
            this._checkMatrixComplete();
          } else {
            this._advanceMatrixCell();
          }
        }
      }
    }
  }

  _findHoverTarget(pt, pad = 20) {
    let best = null;
    let bestD = Infinity;
    for (const h of this._hits) {
      if (h.kind !== 'nodeB') continue;
      const dist = Math.hypot(pt.x - h.cx, pt.y - h.cy);
      if (dist <= h.r + pad && dist < bestD) {
        best = h.value;
        bestD = dist;
      }
    }
    return best;
  }

  pointerDown(pt) {
    const s = this.stage < 0 ? 0 : this.stage;
    if (s === 0) {
      for (const h of this._hits) {
        if (h.kind === 'nodeA' && Math.hypot(pt.x - h.cx, pt.y - h.cy) <= h.r) {
          this._drag = {
            from: h.value,
            x: pt.x,
            y: pt.y,
            startX: pt.x,
            startY: pt.y,
            moved: false,
            hoverTarget: null,
          };
          return true;
        }
      }
      if (this._selectedDomain) {
        const target = this._findHoverTarget(pt, 6);
        if (target) {
          this._rewire(this._selectedDomain, target);
          this._selectedDomain = null;
          this.requestUiUpdate?.();
          return true;
        }
      }
      return false;
    }

    if (s === 1) {
      for (const h of this._hits) {
        if (h.kind === 'compA' && Math.hypot(pt.x - h.cx, pt.y - h.cy) <= h.r) {
          this._fireCompositeTrace(h.value, true);
          this.requestUiUpdate?.();
          return true;
        }
      }
      return false;
    }

    if (s === 2) {
      for (const h of this._hits) {
        if (h.kind === 'cellC' && pt.x >= h.x && pt.x <= h.x + h.w && pt.y >= h.y && pt.y <= h.y + h.h) {
          this._autoSweep = false;
          this._matRow = h.row;
          this._matCol = h.col;
          this._visitedCells.add(`${h.row},${h.col}`);
          this._sweepPhase = 0;
          this.requestUiUpdate?.();
          return true;
        }
      }
    }
    return false;
  }

  pointerMove(pt) {
    if (this._drag && (this.stage < 0 ? 0 : this.stage) === 0) {
      this._drag.x = pt.x;
      this._drag.y = pt.y;
      if (Math.hypot(pt.x - this._drag.startX, pt.y - this._drag.startY) > 6) {
        this._drag.moved = true;
      }
      this._drag.hoverTarget = this._findHoverTarget(pt, 22);
    }
    return false;
  }

  pointerUp(pt) {
    if (!this._drag) {
      this.requestUiUpdate?.();
      return false;
    }
    const drag = this._drag;
    this._drag = null;
    const target = drag.hoverTarget || this._findHoverTarget(pt, 24);
    if (target) {
      this._rewire(drag.from, target);
      this._selectedDomain = null;
    } else if (!drag.moved) {
      this._selectedDomain = this._selectedDomain === drag.from ? null : drag.from;
    }
    this.requestUiUpdate?.();
    return true;
  }

  _rewire(fromVal, toVal) {
    this._pairs = this._pairs.map(([x, y]) => (x === fromVal ? [x, toVal] : [x, y]));
    this._mapPreset = '';
    this._checkBijection();
  }

  _currentCompSpec() {
    const gRule = this._gVariant === 'perm1'
      ? { a: 'y', b: 'z', c: 'x' }
      : { a: 'x', b: 'x', c: 'z' };
    return compositeMappingSpec({
      setA: ['1', '2', '3'],
      setB: ['a', 'b', 'c'],
      setC: ['x', 'y', 'z'],
      f: { '1': 'b', '2': 'a', '3': 'c' },
      g: gRule,
      activeInput: this._compInput,
    });
  }

  draw(ctx, c, t) {
    drawBackdrop(ctx, c, 'grid', { paper: 'graph', profile: 'lite' });
    const s = this.stage < 0 ? 0 : this.stage;
    const rect = { x: 8, y: 8, w: W - 16, h: H - 68 };

    if (s === 0) {
      const sp = mappingSpec({ domain: this._domain, codomain: this._codomain, pairs: this._pairs });
      const res = drawMappingLab(ctx, c, sp, rect, {
        t,
        drag: this._drag,
        selectedDomain: this._selectedDomain,
      });
      this._hits = res.hits || [];
      chipRow(ctx, c, [
        { text: `Image: {${sp.imageSet.join(', ')}}`, variant: 'outline', tone: c.accent },
        {
          text: sp.injective ? 'Injective: YES' : `Collisions: ${sp.collisions.join(',')}`,
          variant: 'tint',
          tone: sp.injective ? c.good : c.warning,
        },
        {
          text: sp.surjective ? 'Surjective: YES' : `Unhit: ${sp.unhit.join(',')}`,
          variant: sp.surjective ? 'tint' : 'outline',
          tone: sp.surjective ? c.good : c.s8,
        },
      ], W / 2, H - 30, { align: 'center', size: 15, display: true });
      return;
    }

    if (s === 1) {
      const sp = this._currentCompSpec();
      const ac = sp.activeChain;
      const res = drawCompositeMachine(ctx, c, sp, rect, {
        t,
        tracePhase: this._tracePhase,
      });
      this._hits = res.hits || [];
      this._lastPosC = res.posC || null;
      chipRow(ctx, c, [
        { text: `f(${ac.a}) = ${ac.b}`, variant: 'tint', tone: c.gold },
        { text: `g(${ac.b}) = ${ac.c}`, variant: 'tint', tone: c.good },
        {
          text: `g o f: ${sp.gofSpec.bijective ? 'Bijective' : sp.gofSpec.classification}`,
          variant: 'outline',
          tone: c.accent,
        },
      ], W / 2, H - 30, { align: 'center', size: 15, display: true });
      return;
    }

    const mat = MATRIX_PRESETS[this._matPreset] || MATRIX_PRESETS.rect;
    const sp = matrixMulSpec({
      A: mat.A,
      B: mat.B,
      activeRow: this._matRow,
      activeCol: this._matCol,
    });
    const bd = sp.activeBreakdown;
    const res = drawMatrixSweep(ctx, c, sp, rect, {
      t,
      sweepPhase: this._sweepPhase,
      visited: this._visitedCells,
    });
    this._hits = res.hits || [];
    this._lastActiveC = res.activeCCenter || null;
    chipRow(ctx, c, [
      { text: `Row ${sp.activeRow + 1}(A)`, variant: 'tint', tone: c.gold },
      { text: `Col ${sp.activeCol + 1}(B)`, variant: 'tint', tone: c.s4 },
      {
        text: bd ? `C[${sp.activeRow + 1},${sp.activeCol + 1}] = ${bd.sum}` : 'C',
        variant: 'tint',
        tone: c.good,
      },
    ], W / 2, H - 30, { align: 'center', size: 15, display: true });
  }
}

export default MappingMatrixShowcaseScene;
