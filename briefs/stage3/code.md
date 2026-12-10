# Stage 3 guide: code execution tracer and memory diagrams (Component: CodeTrace)

Deterministic Python 3 & algorithm steppers with Script / `>>>` REPL toggle, active-line highlighting, LIFO call-stack frames linked by measured SVG arrows to Heap `id()` objects (mutable aliasing vs immutable rebinding), `try/except/finally` unwind, file `seek/tell` byte-tile strips, and operator-precedence trees. Read `dom.md` first.

## Start from
- `examples/simulations/cs/CodeTraceShowcaseScene.js` (DomSimulation: mutable list aliasing vs immutable int rebinding, recursion call stack, `try/except/finally` unwind, file `seek/tell` buffer).

## Rules
- **CSP Invariant:** NEVER use `eval()`, `new Function()`, or a live interpreter. Supply a pre-computed deterministic trace validated by `codeTraceSpec()`.
- Every `stack[i].locals` value MUST reference a declared `heap[j].id` in the same step (`codeTraceSpec` throws on broken refs or out-of-range line numbers).
- Reuse `flipElements`, `stepCardHtml`, and `byteTileHtml` (promoted from `AlgoKit.js`) instead of hand-rolling tile/step DOM animations.
- **UX Rule:** `mountCodeTrace` makes every traced code line directly clickable to jump straight to that step; call `burst()` once when learners step into the key discovery moment (aliasing mutation, `finally` cleanup, or `seek()` cursor jump).

## Exports
- `simulations/base/kit/SimCodeTraceSpec.js`:
  - `codeTraceSpec(cfg)` - validates `mode: 'script'|'repl'`, 1-indexed `code`, `steps` (`line`, `stack`, `heap`, `stdout`, `exc`, `fileBuf`, `note`), `exprTree`; exposes `aliasGroupsAt(stepIdx)`
- `simulations/base/kit/SimCodeTrace.js`:
  - `CODE_TRACE_CSS`, `mountCodeTrace(host, spec, o)` -> `{ stepTo(i), setMode(m), redrawArrows(), destroy() }`
  - `exprTreeSvg(tree, o)` - inline SVG operator-precedence AST
  - `flipElements(els, mutate, ms)`, `stepCardHtml(n, text, state)`, `byteTileHtml(val, idx, state)`

## API (from kit-api, copied in -- do not open raw kit .js files)
```text
# simulations/base/kit/SimCodeTraceSpec.js
  codeTraceSpec(cfg = {})  - Validate and normalize a deterministic Python/algorithm trace spec.

# simulations/base/kit/SimCodeTrace.js
  codeTraceSpec
  reducedMotion()  - True when reduced motion is preferred.
  domScale(el)  - Screen px per design px inside a scaled .sim-dom-root (promoted from AlgoKit.js).
  flipElements(els, mutate, ms = 360)  - Lean FLIP transition helper (promoted from AlgoKit.js).
  stepCardHtml(n, text, state = 'waiting')  - Promoted lean numbered step card from AlgoKit.js.
  byteTileHtml(val, idx, state = 'plain')  - Promoted lean byte/value tile from AlgoKit.js (used for file seek/tell buffer & array strips).
  CODE_TRACE_CSS
  exprTreeSvg(tree, o = {})  - Render an optional small operator-precedence tree as inline SVG.
  mountCodeTrace(host, rawSpec, o = {})  - Mount an interactive SimCodeTrace widget inside `host`. Returns { stepTo(i), setMode(m), togglePlay(), destroy() }.
```

## Design note, `Kit use:` line
`Kit use: DomSimulation use - <why>; SimCodeTrace use - <why>`.
