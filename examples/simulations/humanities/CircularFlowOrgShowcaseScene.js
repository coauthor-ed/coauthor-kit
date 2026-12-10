/**
 * CircularFlowOrgShowcaseScene - showcases the extended FlowBoard layouts (E2):
 *   Beat 0: 2-Sector Real vs Money Circular Flow + interactive Multiplier rounds stepper.
 *   Beat 1: Fayol Scalar Chain Org Chart with authority (solid down), accountability (dashed up),
 *           Gang Plank (E <-> O horizontal dashed double-arrow), DAG parents[] fan-in, and tap inspection.
 *   Beat 2: CS Flowchart (terminator, io, process, decision diamond T/F, loop-back) + live trace stepper.
 *   Beat 3: Maslow's Hierarchy of Needs bottom-up pyramid (pyramidDir: 'bottom-up') with tap inspection.
 */
import { DomSimulation } from 'simulations/base/DomSimulation.js';
import { esc } from 'simulations/base/SimUi.js';
import { SIM_LOOK_DOM_CSS } from 'simulations/base/kit/SimLookDom.js';
import { FLOW_CSS, mountFlow } from 'simulations/base/kit/FlowBoard.js';
import { mountEl } from 'simulations/base/kit/SimSvg.js';

const SCENE_CSS = `
.cf-wrap { display: flex; flex-direction: column; gap: var(--sim-space-2); padding: var(--sim-space-3); }
.cf-note { margin: 0; padding: 8px 12px; border-radius: var(--sim-radius-md); background: var(--sim-bg-surface);
  border: calc(2px * var(--look-rim)) solid var(--sim-stroke); font-weight: 700; font-size: var(--sim-text-sm);
  color: var(--sim-label); line-height: 1.4; }
.cf-note b { color: var(--sim-accent); }
`;

const NOTES = {
  // Circular flow
  hh: 'Households own factors of production (land, labour, capital, enterprise) and spend factor income on goods.',
  firms: 'Firms hire factor services from households, pay wages/rent/interest/profit, and produce goods & services.',
  // Org chart
  A: 'Top Executive (A): apex of Fayol scalar chain; delegates formal authority downward.',
  B: 'Division Head (B): receives authority from A; accountable upward to A.',
  L: 'Division Head (L): heads parallel branch; coordinates with B through A in routine matters.',
  C: 'Dept Manager (C): supervises E and co-leads the cross-functional Project Cell (DAG fan-in).',
  M: 'Dept Manager (M): supervises O and co-leads the cross-functional Project Cell (DAG fan-in).',
  E: 'Supervisor (E): may use the Gang Plank (E \u2194 O) directly with O in urgent matters with C & M informed.',
  O: 'Supervisor (O): peer of E on the parallel branch; Gang Plank avoids 6-step delay through A.',
  P: 'Project Cell (DAG fan-in): reports to both C and M via parents: ["C", "M"].',
  // Maslow
  phys: 'Level 1 (Base): Physiological needs \u2014 food, water, shelter, basic wages.',
  safe: 'Level 2: Safety & security needs \u2014 job stability, pension, safe workplace.',
  soc: 'Level 3: Affiliation / Belonging needs \u2014 teamwork, cordial relations, acceptance.',
  est: 'Level 4: Esteem needs \u2014 recognition, status, autonomy, job title.',
  self: 'Level 5 (Apex): Self-actualisation \u2014 growth, creative fulfilment, realising full potential.',
};

const CONFIGS = [
  {
    title: '2-Sector Circular Flow & Multiplier',
    layout: 'circular-flow',
    nodes: [
      { id: 'hh', label: 'Households', sub: 'Factor owners', icon: 'family', tone: 1, role: 'sector', tap: true },
      { id: 'firms', label: 'Firms', sub: 'Producers', icon: 'factory', tone: 5, role: 'sector', tap: true },
    ],
    edges: [
      { from: 'hh', to: 'firms', kind: 'real', curve: 'arc-cw', badge: 'Factor services' },
      { from: 'firms', to: 'hh', kind: 'real', curve: 'arc-cw', badge: 'Goods & services' },
      { from: 'firms', to: 'hh', kind: 'money', curve: 'arc-ccw', badge: 'Factor payments' },
      { from: 'hh', to: 'firms', kind: 'money', curve: 'arc-ccw', badge: 'Spending' },
    ],
    rounds: { initialInjection: 100, leakRate: 0.2, unit: 'Cr', maxRounds: 5 },
  },
  {
    title: 'Fayol Scalar Chain & Gang Plank',
    layout: 'org-chart',
    nodes: [
      { id: 'A', label: 'A (MD)', sub: 'Apex', tone: 5, tap: true },
      { id: 'B', label: 'B (Head)', sub: 'Branch 1', parent: 'A', tone: 1, tap: true },
      { id: 'L', label: 'L (Head)', sub: 'Branch 2', parent: 'A', tone: 1, tap: true },
      { id: 'C', label: 'C (Mgr)', sub: 'Ops', parent: 'B', tone: 7, tap: true },
      { id: 'M', label: 'M (Mgr)', sub: 'Sales', parent: 'L', tone: 7, tap: true },
      { id: 'E', label: 'E (Sup)', sub: 'Line 1', parent: 'C', tone: 3, tap: true },
      { id: 'P', label: 'Project Cell', sub: 'Fan-in DAG', parents: ['C', 'M'], tone: 2, tap: true },
      { id: 'O', label: 'O (Sup)', sub: 'Line 2', parent: 'M', tone: 3, tap: true },
    ],
    edges: [
      { from: 'A', to: 'B', kind: 'authority' },
      { from: 'B', to: 'A', kind: 'accountability' },
      { from: 'A', to: 'L', kind: 'authority' },
      { from: 'B', to: 'C', kind: 'authority' },
      { from: 'L', to: 'M', kind: 'authority' },
      { from: 'C', to: 'E', kind: 'authority' },
      { from: 'M', to: 'O', kind: 'authority' },
      { from: 'C', to: 'P', kind: 'authority' },
      { from: 'M', to: 'P', kind: 'authority' },
      { from: 'E', to: 'O', kind: 'gang-plank', badge: 'Gang Plank (E \u2194 O)' },
    ],
  },
  {
    title: 'Sum of First N Numbers (Flowchart)',
    layout: 'flowchart',
    nodes: [
      { id: 'start', label: 'Start', shape: 'terminator', tone: 3, level: 0 },
      { id: 'inp', label: 'Read N', sub: 'N = 3', shape: 'io', tone: 1, level: 1 },
      { id: 'init', label: 'sum = 0, i = 1', shape: 'process', tone: 5, level: 2 },
      { id: 'cond', label: 'i \u2264 N ?', shape: 'decision', tone: 2, level: 3 },
      { id: 'acc', label: 'sum = sum + i', sub: 'i = i + 1', shape: 'process', tone: 7, level: 4 },
      { id: 'out', label: 'Print sum', shape: 'io', tone: 1, level: 4 },
      { id: 'stop', label: 'Stop', shape: 'terminator', tone: 6, level: 5 },
    ],
    edges: [
      { from: 'start', to: 'inp' },
      { from: 'inp', to: 'init' },
      { from: 'init', to: 'cond' },
      { from: 'cond', to: 'acc', kind: 'true', badge: 'T' },
      { from: 'acc', to: 'cond', kind: 'solid', curve: 'loop-back', side: 'left', badge: 'Loop' },
      { from: 'cond', to: 'out', kind: 'false', badge: 'F' },
      { from: 'out', to: 'stop' },
    ],
    trace: [
      { nodeId: 'start', vars: {}, note: 'Execution begins at the Start terminator.' },
      { nodeId: 'inp', edgeIndex: 0, vars: { N: '3' }, note: 'Input parallelogram reads N = 3.' },
      { nodeId: 'init', edgeIndex: 1, vars: { N: '3', sum: '0', i: '1' }, note: 'Process box initialises accumulator sum = 0 and counter i = 1.' },
      { nodeId: 'cond', edgeIndex: 2, vars: { N: '3', sum: '0', i: '1' }, note: 'Decision diamond checks 1 \u2264 3 \u2192 True (T branch).' },
      { nodeId: 'acc', edgeIndex: 3, vars: { N: '3', sum: '1', i: '2' }, note: 'Iteration 1: sum becomes 0 + 1 = 1; i increments to 2.' },
      { nodeId: 'cond', edgeIndex: 4, vars: { N: '3', sum: '1', i: '2' }, note: 'Loop-back edge returns to check 2 \u2264 3 \u2192 True.' },
      { nodeId: 'acc', edgeIndex: 3, vars: { N: '3', sum: '3', i: '3' }, note: 'Iteration 2: sum becomes 1 + 2 = 3; i increments to 3.' },
      { nodeId: 'acc', edgeIndex: 3, vars: { N: '3', sum: '6', i: '4' }, note: 'Iteration 3: sum becomes 3 + 3 = 6; i becomes 4 (next check False).' },
      { nodeId: 'out', edgeIndex: 5, vars: { N: '3', sum: '6', i: '4' }, note: '4 \u2264 3 is False (F branch): prints sum = 6, then reaches Stop.' },
    ],
  },
  {
    title: 'Maslow Hierarchy (Bottom-Up Pyramid)',
    layout: 'pyramid',
    pyramidDir: 'bottom-up',
    levels: ['1. Physiological', '2. Safety', '3. Belonging', '4. Esteem', '5. Self-Actualisation'],
    levelTones: [1, 7, 3, 2, 5],
    nodes: [
      { id: 'phys', label: 'Food & Basic Pay', level: 0, tone: 1, tap: true },
      { id: 'safe', label: 'Job Security', level: 1, tone: 7, tap: true },
      { id: 'soc', label: 'Team Belonging', level: 2, tone: 3, tap: true },
      { id: 'est', label: 'Recognition', level: 3, tone: 2, tap: true },
      { id: 'self', label: 'Growth & Mastery', level: 4, tone: 5, tap: true },
    ],
  },
];

const DEFAULT_NOTE = [
  'Tap Households or Firms to inspect their role, or step through Multiplier Rounds 1\u20135.',
  'Tap any role to inspect authority, accountability, DAG fan-in (Project Cell) and Gang Plank (E \u2194 O).',
  'Use Prev / Next in the trace bar to execute the flowchart step by step.',
  'Bottom-up pyramid: Level 1 sits at the wide base; tap any tier to inspect examples.',
];

export class CircularFlowOrgShowcaseScene extends DomSimulation {
  static SETTING = 'none';
  static WIDTH = 680;
  static HEIGHT = 560;
  static PORTRAIT_WIDTH = 390;
  static PORTRAIT_HEIGHT = 900;
  static LAYOUT = 'frame';
  static ARIA_LABEL = 'Interactive showcase of FlowBoard layouts: two-sector circular flow with multiplier rounds, Fayol scalar chain org chart with gang plank, CS flowchart with execution trace, and Maslow bottom-up pyramid.';
  static BEAT_STEP_MAP = [
    [{ idx: 0, dwellMs: null }],
    [{ idx: 1, dwellMs: null }],
    [{ idx: 2, dwellMs: null }],
    [{ idx: 3, dwellMs: null }],
  ];
  static CONTROLS = [];

  async setup() {
    await super.setup();
    this.render({ css: SIM_LOOK_DOM_CSS + FLOW_CSS + SCENE_CSS, rootClass: 'sl-backdrop cf-wrap' });
    this.host = mountEl(this.root, 'sim-scroll fb-host');
    this.noteEl = mountEl(this.root, 'cf-note', 'p');
    this.noteEl.setAttribute('aria-live', 'polite');
    this.onStep(0);
  }

  onStep(step) {
    this.stepIndex = step;
    this.fb?.destroy();
    const cfg = CONFIGS[step] ?? CONFIGS[0];
    this.setNote(DEFAULT_NOTE[step] ?? '');
    this.fb = mountFlow(this.host, cfg, {
      onTap: (id, node) => {
        if (id && NOTES[id]) this.setNote(`<b>${esc(node.label)}:</b> ${esc(NOTES[id])}`, true);
        else this.setNote(DEFAULT_NOTE[step] ?? '');
      },
    });
  }

  setNote(msg, isHtml = false) {
    if (!this.noteEl) return;
    if (isHtml) this.noteEl.innerHTML = msg;
    else this.noteEl.textContent = msg;
  }

  refreshTheme() { this.fb?.layout(); }

  destroy() {
    this.fb?.destroy();
    super.destroy();
  }
}
