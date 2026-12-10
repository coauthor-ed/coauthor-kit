/**
 * DataStructShowcaseScene - Flagship CS/IP Data Structures Workbench:
 * Direct on-stage Quill toolbars, SVG traversal/swap arcs, zero dead space!
 */
import { DomSimulation } from 'simulations/base/DomSimulation.js';
import { SIM_LOOK_DOM_CSS, burst } from 'simulations/base/kit/SimLookDom.js';
import { seqTapeSpec, stackQueueSpec, sortSearchSpec, numpyGridSpec, DATA_STRUCT_CSS, mountDataStruct } from 'simulations/base/kit/SimDataStruct.js';

export class DataStructShowcaseScene extends DomSimulation {
  static SETTING = 'none';
  static WIDTH = 680;
  static HEIGHT = 520;
  static PORTRAIT_WIDTH = 390;
  static PORTRAIT_HEIGHT = 840;
  static LAYOUT = 'fit';
  static BEAT_STEP_MAP = [[{ idx: 0 }], [{ idx: 1 }], [{ idx: 2 }]];
  static ARIA_LABEL = 'Interactive computer science data structures: Python dual-index slicing, sorting and binary search stepper, and LIFO stack with 2D NumPy axis reduction';
  static CONTROLS = [];

  async setup() {
    this._stage = 0;
    this._slice = { start: 1, stop: 5, step: 1 };
    this._slicePreset = '1:5:1';
    this._algo = 'bubble';
    this._sortStep = 1;
    this._stackOps = [];
    this._nextPushVal = 40;
    this._npAxis = 0;
    this._found = {};

    await super.setup();
    this.render({ css: SIM_LOOK_DOM_CSS + DATA_STRUCT_CSS, rootClass: 'sl-backdrop' });
    this.root.innerHTML = '<div class="sds-host"></div>';
    this._host = this.root.querySelector('.sds-host');
    this._host.addEventListener('click', (e) => {
      const btn = e.target?.closest?.('[data-act]');
      if (btn) { this._handleAction(btn.dataset.act, btn.dataset.val); return; }
      const cell = e.target?.closest?.('.sds-cell[data-idx]');
      if (cell && this._stage === 0) {
        this._slicePreset = '';
        this._slice = { start: Number(cell.dataset.idx), stop: 6, step: 1 };
        this._render();
      }
    });
    this.onStep(0);
  }

  onStep(step) {
    this._stage = typeof step === 'number' ? step : (step?.idx ?? 0);
    this._render();
    this.requestUiUpdate?.();
  }

  _handleAction(act, val) {
    if (act === 'preset') {
      this._slicePreset = val;
      if (val === '1:5:1') this._slice = { start: 1, stop: 5, step: 1 };
      else if (val === '0:6:2') this._slice = { start: null, stop: null, step: 2 };
      else if (val === '::-1') {
        this._slice = { start: null, stop: null, step: -1 };
        if (!this._found.rev) { this._found.rev = true; burst(this.root, 0); }
      } else if (val === '-4:-1:1') this._slice = { start: -4, stop: -1, step: 1 };
    } else if (act === 'algo') {
      this._algo = val;
      this._sortStep = 0;
    } else if (act === 'stepPrev') {
      this._sortStep = Math.max(0, this._sortStep - 1);
    } else if (act === 'stepNext') {
      const sp = sortSearchSpec({ algo: this._algo, data: [42, 17, 63, 29, 8, 51], target: 29 });
      this._sortStep = Math.min(sp.totalSteps - 1, this._sortStep + 1);
      if (this._sortStep === sp.totalSteps - 1 && !this._found.sort) { this._found.sort = true; burst(this.root, 0); }
    } else if (act === 'stepEnd') {
      const sp = sortSearchSpec({ algo: this._algo, data: [42, 17, 63, 29, 8, 51], target: 29 });
      this._sortStep = sp.totalSteps - 1;
      if (!this._found.sort) { this._found.sort = true; burst(this.root, 0); }
    } else if (act === 'stepReset') {
      this._sortStep = 0;
    } else if (act === 'stackPush') {
      this._stackOps.push({ type: 'push', value: this._nextPushVal });
      this._nextPushVal += 10;
    } else if (act === 'stackPop') {
      this._stackOps.push({ type: 'pop' });
    } else if (act === 'npAxis') {
      this._npAxis = Number(val);
      if (this._npAxis === 1 && !this._found.np) { this._found.np = true; burst(this.root, 0); }
    }
    this._render();
  }

  _render() {
    if (!this._host) return;
    if (this._stage === 0) {
      mountDataStruct(this._host, seqTapeSpec(['P', 'Y', 'T', 'H', 'O', 'N'], this._slice), { activePreset: this._slicePreset });
    } else if (this._stage === 1) {
      const sp = sortSearchSpec({ algo: this._algo, data: [42, 17, 63, 29, 8, 51], target: 29 });
      mountDataStruct(this._host, sp, { step: this._sortStep });
    } else {
      const stack = stackQueueSpec({ kind: 'stack', initial: [10, 20, 30], ops: this._stackOps });
      const numpy = numpyGridSpec([[10, 20, 30], [40, 50, 60]], { axis: this._npAxis, op: 'sum' });
      mountDataStruct(this._host, { kind: 'stack-numpy', stack, numpy }, { stackStep: stack.steps.length - 1 });
    }
    this.relayout();
  }
}
export default DataStructShowcaseScene;
