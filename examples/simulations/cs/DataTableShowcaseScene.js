/**
 * DataTableShowcaseScene - Flagship SQL Pipeline & Pandas DataFrame Lab:
 * Direct on-stage toolbars, SVG PK->FK schema arrow, side-by-side .loc/.iloc
 * extraction, and visual Series index alignment (zero dead space!).
 */
import { DomSimulation } from 'simulations/base/DomSimulation.js';
import { SIM_LOOK_DOM_CSS, burst } from 'simulations/base/kit/SimLookDom.js';
import { sqlPipelineSpec, pandasSpec, DATA_TABLE_CSS, mountDataTable } from 'simulations/base/kit/SimDataTable.js';

const SCHOOL_TABLES = {
  Student: {
    pk: 'Roll',
    fk: [{ col: 'DeptId', ref: 'Dept.DeptId' }],
    cols: ['Roll', 'Name', 'DeptId', 'Marks'],
    rows: [
      { Roll: 101, Name: 'Asha', DeptId: 'CS', Marks: 92 },
      { Roll: 102, Name: 'Dev', DeptId: 'CS', Marks: null },
      { Roll: 103, Name: 'Mira', DeptId: 'CS', Marks: 84 },
      { Roll: 104, Name: 'Kabir', DeptId: 'PHY', Marks: 76 },
      { Roll: 105, Name: 'Zoya', DeptId: 'PHY', Marks: 88 },
      { Roll: 106, Name: 'Neel', DeptId: 'BIO', Marks: 62 },
    ],
  },
  Dept: {
    pk: 'DeptId',
    cols: ['DeptId', 'Lab'],
    rows: [
      { DeptId: 'CS', Lab: 'Lab-1' },
      { DeptId: 'PHY', Lab: 'Lab-2' },
      { DeptId: 'BIO', Lab: 'Lab-3' },
    ],
  },
};

const SCHOOL_QUERY = {
  from: 'Student',
  join: { table: 'Dept', leftKey: 'DeptId', rightKey: 'DeptId' },
  where: { col: 'Marks', op: '>=', value: 70, text: 'Marks >= 70 (NULL excluded!)' },
  groupBy: 'DeptId',
  aggs: [
    { fn: 'COUNT*', as: 'TotalRows' },
    { fn: 'COUNT', col: 'Marks', as: 'Graded' },
    { fn: 'AVG', col: 'Marks', as: 'AvgMarks' },
  ],
  having: { col: 'AvgMarks', op: '>=', value: 80, text: 'AVG(Marks) >= 80' },
  select: ['DeptId', 'TotalRows', 'Graded', 'AvgMarks'],
  orderBy: { col: 'AvgMarks', dir: 'DESC' },
};

const DF_INDEX = ['A', 'B', 'C', 'D', 'E'];
const DF_COLS = ['City', 'TempC', 'RainMm'];
const DF_DATA = [
  ['Shimla', 16, 120],
  ['Jaipur', 34, 45],
  ['Kochi', 29, 280],
  ['Leh', 8, 12],
  ['Pune', 26, 110],
];

export class DataTableShowcaseScene extends DomSimulation {
  static SETTING = 'none';
  static WIDTH = 680;
  static HEIGHT = 540;
  static PORTRAIT_WIDTH = 390;
  static PORTRAIT_HEIGHT = 860;
  static LAYOUT = 'fit';
  static BEAT_STEP_MAP = [[{ idx: 0 }], [{ idx: 1 }], [{ idx: 2 }]];
  static ARIA_LABEL = 'Interactive SQL clause pipeline and Pandas DataFrame slicing and index alignment laboratory';
  static CONTROLS = [];

  async setup() {
    this._stage = 0;
    this._sqlSpec = sqlPipelineSpec({ tables: SCHOOL_TABLES, query: SCHOOL_QUERY });
    this._sqlIdx = 1; // start on WHERE showing NULL != 0 and dropped rows immediately!
    this._pdOp = 'iloc';
    this._nanOp = 'align-add';
    this._found = {};

    await super.setup();
    this.render({ css: SIM_LOOK_DOM_CSS + DATA_TABLE_CSS, rootClass: 'sl-backdrop' });
    this.root.innerHTML = '<div class="sdt-host"></div>';
    this._host = this.root.querySelector('.sdt-host');
    this._host.addEventListener('click', (e) => {
      const stBtn = e.target?.closest?.('[data-sql-stage]');
      if (stBtn && this._stage === 0) {
        this._sqlIdx = Number(stBtn.dataset.sqlStage);
        this._render();
        return;
      }
      const actBtn = e.target?.closest?.('[data-act]');
      if (actBtn) this._handleAction(actBtn.dataset.act, actBtn.dataset.val);
    });
    this.onStep(0);
  }

  onStep(step) {
    this._stage = typeof step === 'number' ? step : (step?.idx ?? 0);
    this._render();
    this.requestUiUpdate?.();
  }

  _handleAction(act, val) {
    if (act === 'sqlPrev') this._sqlIdx = Math.max(0, this._sqlIdx - 1);
    else if (act === 'sqlNext') {
      this._sqlIdx = Math.min(this._sqlSpec.stages.length - 1, this._sqlIdx + 1);
      if (this._sqlIdx === this._sqlSpec.stages.length - 1 && !this._found.sql) { this._found.sql = true; burst(this.root, 0); }
    } else if (act === 'sqlReset') this._sqlIdx = 0;
    else if (act === 'pdOp') {
      this._pdOp = val;
      if (val === 'loc' && !this._found.loc) { this._found.loc = true; burst(this.root, 0); }
    } else if (act === 'nanOp') {
      this._nanOp = val;
      if (val !== 'align-add' && !this._found.nan) { this._found.nan = true; burst(this.root, 0); }
    }
    this._render();
  }

  _render() {
    if (!this._host) return;
    if (this._stage === 0) {
      mountDataTable(this._host, this._sqlSpec, { stageIdx: this._sqlIdx });
    } else if (this._stage === 1) {
      const arg = this._pdOp === 'loc' ? { start: 'B', end: 'D' } : this._pdOp === 'iloc' ? { start: 1, end: 3 } : { col: 'TempC', gt: 25 };
      mountDataTable(this._host, pandasSpec({ kind: 'dataframe', index: DF_INDEX, columns: DF_COLS, data: DF_DATA, op: this._pdOp, arg }));
    } else {
      mountDataTable(this._host, pandasSpec({ kind: 'series', op: this._nanOp, arg: { s1: { A: 10, B: 20, C: 30 }, s2: { B: 5, C: 15, D: 25 }, fillValue: 0 } }));
    }
    this.relayout();
  }
}
export default DataTableShowcaseScene;
