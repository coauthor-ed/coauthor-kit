/**
 * CodeTraceShowcaseScene - Wave 4B N6 interactive showcase:
 *   Beat 0: Python mutable list aliasing vs immutable int rebinding (live SVG stack->heap id() arrows)
 *   Beat 1: try / except / finally exception unwind + LIFO call stack frames
 *   Beat 2: Binary/text file seek() / tell() byte-tile cursor strip + Operator-Precedence Tree
 *
 * Deterministic trace only; closed var(--sim-*) tokens; responsive 390px portrait; ASCII only.
 */
import { DomSimulation } from 'simulations/base/DomSimulation.js';
import { SIM_LOOK_DOM_CSS, burst } from 'simulations/base/kit/SimLookDom.js';
import { SIM_PANEL_CSS } from 'simulations/base/kit/SimPanel.js';
import { codeTraceSpec } from 'simulations/base/kit/SimCodeTraceSpec.js';
import { CODE_TRACE_CSS, mountCodeTrace } from 'simulations/base/kit/SimCodeTrace.js';

const SCENE_CSS = `.cts-root { padding: var(--sim-space-3) var(--sim-space-4); }`;

const TRACE_ALIASING = codeTraceSpec({
  title: 'List Aliasing vs Int',
  mode: 'script',
  code: [
    'a = [10, 20]',
    'b = a          # alias',
    'b.append(30)   # mutates',
    'x = 5',
    'y = x',
    'y = y + 1      # new int',
  ],
  steps: [
    {
      line: 1,
      stack: [{ fn: '<module>', locals: { a: 'L1' } }],
      heap: [{ id: 'L1', type: 'list', value: [10, 20], mutable: true, changed: true }],
      note: 'a points to a new mutable list object L1 on the heap.',
    },
    {
      line: 2,
      stack: [{ fn: '<module>', locals: { a: 'L1', b: 'L1' } }],
      heap: [{ id: 'L1', type: 'list', value: [10, 20], mutable: true }],
      note: 'b = a copies the reference, NOT the list! Both a and b share id(L1).',
    },
    {
      line: 3,
      stack: [{ fn: '<module>', locals: { a: 'L1', b: 'L1' } }],
      heap: [{ id: 'L1', type: 'list', value: [10, 20, 30], mutable: true, changed: true }],
      stdout: 'a is now [10, 20, 30]',
      note: 'b.append(30) mutates L1 in place, so a sees [10, 20, 30] too!',
    },
    {
      line: 5,
      stack: [{ fn: '<module>', locals: { a: 'L1', b: 'L1', x: 'I5', y: 'I5' } }],
      heap: [
        { id: 'L1', type: 'list', value: [10, 20, 30], mutable: true },
        { id: 'I5', type: 'int', value: 5, mutable: false, changed: true },
      ],
      note: 'Both x and y reference the immutable int object 5 (id I5).',
    },
    {
      line: 6,
      stack: [{ fn: '<module>', locals: { a: 'L1', b: 'L1', x: 'I5', y: 'I6' } }],
      heap: [
        { id: 'L1', type: 'list', value: [10, 20, 30], mutable: true },
        { id: 'I5', type: 'int', value: 5, mutable: false },
        { id: 'I6', type: 'int', value: 6, mutable: false, changed: true },
      ],
      stdout: 'x = 5, y = 6',
      note: 'Ints are immutable: y = y + 1 binds y to a brand new int 6; x stays 5.',
    },
  ],
});

const TRACE_EXCEPTION = codeTraceSpec({
  title: 'try / except / finally Unwind',
  mode: 'script',
  code: [
    'def divide(a, b):',
    '    return a / b',
    'try:',
    '    res = divide(10, 0)',
    'except ZeroDivisionError as e:',
    '    res = None',
    'finally:',
    '    done = True',
  ],
  steps: [
    {
      line: 4,
      stack: [
        { fn: '<module>', locals: {} },
        { fn: 'divide(10, 0)', locals: { a: 'N10', b: 'N0' } },
      ],
      heap: [
        { id: 'N10', type: 'int', value: 10, mutable: false },
        { id: 'N0', type: 'int', value: 0, mutable: false },
      ],
      note: 'Entering divide(10, 0) pushes a new frame onto the call stack.',
    },
    {
      line: 2,
      stack: [
        { fn: '<module>', locals: {} },
        { fn: 'divide(10, 0)', locals: { a: 'N10', b: 'N0' } },
      ],
      heap: [
        { id: 'N10', type: 'int', value: 10, mutable: false },
        { id: 'N0', type: 'int', value: 0, mutable: false },
      ],
      exc: { type: 'ZeroDivisionError', msg: 'division by zero', phase: 'raise' },
      note: 'ZeroDivisionError is raised inside divide(); stack unwinds to enclosing try.',
    },
    {
      line: 6,
      stack: [{ fn: '<module>', locals: { res: 'NONE' } }],
      heap: [{ id: 'NONE', type: 'None', value: null, mutable: false, changed: true }],
      exc: { type: 'ZeroDivisionError', msg: 'caught in except handler', phase: 'except' },
      note: 'divide() frame is popped; except block catches the error and sets res = None.',
    },
    {
      line: 8,
      stack: [{ fn: '<module>', locals: { res: 'NONE', done: 'TRUE' } }],
      heap: [
        { id: 'NONE', type: 'None', value: null, mutable: false },
        { id: 'TRUE', type: 'bool', value: true, mutable: false, changed: true },
      ],
      exc: { type: 'Cleanup', msg: 'finally block ALWAYS executes', phase: 'finally' },
      stdout: 'done = True',
      note: 'finally runs unconditionally to release files or locks.',
    },
  ],
});

const TRACE_FILE = codeTraceSpec({
  title: 'File seek/tell & AST',
  mode: 'script',
  code: [
    'f = open("notes.txt")',
    'chunk = f.read(4)',
    'pos = f.tell()   # 4',
    'f.seek(2, 0)',
    'ch = f.read(1)   # "T"',
  ],
  exprTree: {
    op: '+',
    value: 14,
    left: { value: 2 },
    right: { op: '*', value: 12, left: { value: 3 }, right: { op: '**', value: 4, left: { value: 2 }, right: { value: 2 } } },
  },
  steps: [
    {
      line: 1,
      stack: [{ fn: '<module>', locals: { f: 'F1' } }],
      heap: [{ id: 'F1', type: 'file', value: 'notes.txt', mutable: true }],
      fileBuf: { name: 'notes.txt', mode: 'r', bytes: ['D', 'A', 'T', 'A', '_', '1', '2', '3'], cursor: 0, lastOp: 'open()' },
      note: 'Opening in read mode places the file pointer at byte offset 0.',
    },
    {
      line: 2,
      stack: [{ fn: '<module>', locals: { f: 'F1', chunk: 'S1' } }],
      heap: [
        { id: 'F1', type: 'file', value: 'notes.txt', mutable: true },
        { id: 'S1', type: 'str', value: 'DATA', mutable: false, changed: true },
      ],
      fileBuf: { name: 'notes.txt', mode: 'r', bytes: ['D', 'A', 'T', 'A', '_', '1', '2', '3'], cursor: 4, lastOp: 'read(4)' },
      note: 'read(4) consumes bytes 0..3 and advances the cursor so tell() returns 4.',
    },
    {
      line: 4,
      stack: [{ fn: '<module>', locals: { f: 'F1', chunk: 'S1', pos: 'P4' } }],
      heap: [
        { id: 'F1', type: 'file', value: 'notes.txt', mutable: true },
        { id: 'S1', type: 'str', value: 'DATA', mutable: false },
        { id: 'P4', type: 'int', value: 4, mutable: false },
      ],
      fileBuf: { name: 'notes.txt', mode: 'r', bytes: ['D', 'A', 'T', 'A', '_', '1', '2', '3'], cursor: 2, lastOp: 'seek(2, 0)' },
      note: 'seek(2, 0) rewinds the cursor to byte offset 2 from start of file (BOF).',
    },
    {
      line: 5,
      stack: [{ fn: '<module>', locals: { f: 'F1', ch: 'S2' } }],
      heap: [
        { id: 'F1', type: 'file', value: 'notes.txt', mutable: true },
        { id: 'S2', type: 'str', value: 'T', mutable: false, changed: true },
      ],
      fileBuf: { name: 'notes.txt', mode: 'r', bytes: ['D', 'A', 'T', 'A', '_', '1', '2', '3'], cursor: 3, lastOp: 'read(1) -> "T"' },
      stdout: 'ch = "T"',
      note: 'Reading 1 byte from offset 2 returns "T" and moves tell() to 3.',
    },
  ],
});

const TRACES = [TRACE_ALIASING, TRACE_EXCEPTION, TRACE_FILE];

export class CodeTraceShowcaseScene extends DomSimulation {
  static SETTING = 'none';
  static WIDTH = 680;
  static HEIGHT = 630;
  static PORTRAIT_WIDTH = 390;
  static PORTRAIT_HEIGHT = 1040;
  static LAYOUT = 'fit';
  static ARIA_LABEL = 'Python code execution tracer showcase: mutable list aliasing versus immutable integer rebinding with measured SVG stack-to-heap pointer arrows, try-except-finally exception unwinding, and file seek-tell cursor byte strip with operator precedence tree.';
  static BEAT_STEP_MAP = [
    [{ idx: 0, dwellMs: null }],
    [{ idx: 1, dwellMs: null }],
    [{ idx: 2, dwellMs: null }],
  ];
  static CONTROLS = [];

  async setup() {
    this._ctrl = null;
    this._celebrated = new Set();
    await super.setup();
    this.render({
      css: SIM_LOOK_DOM_CSS + SIM_PANEL_CSS + CODE_TRACE_CSS + SCENE_CSS,
      rootClass: 'sl-backdrop cts-root',
    });
    this.onStep(0);
  }

  onStep(step) {
    this.stepIndex = step;
    this._ctrl?.destroy();
    const trace = TRACES[step] || TRACES[0];
    this.root.innerHTML = '<div data-cts-host></div>';
    this._ctrl = mountCodeTrace(this.root.querySelector('[data-cts-host]'), trace, {
      step: 1,
      onStep: (idx) => {
        const keyStep = step === 0 ? 2 : (step === 1 ? 3 : 2);
        if (idx === keyStep && !this._celebrated.has(step)) {
          this._celebrated.add(step);
          burst(this.root, 0);
        }
        this.relayout();
      },
    });
    this.relayout();
  }

  destroy() {
    this._ctrl?.destroy();
    super.destroy?.();
  }
}
