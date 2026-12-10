# Stage 3 guide: data structures, slicing & sorting (Component: DataStruct)

Theme-tokenized `DomSimulation` CS/IP workbench for dual positive/negative Python 3 slice tapes `[start:stop:step]`, deterministic Sorting & Binary Search / Modulo Hash step-traces, LIFO Stack / FIFO Queue / Deque operations, and 2D NumPy `axis=0` vs `axis=1` reductions. Read `dom.md` first.

## Start from
- `examples/simulations/cs/DataStructShowcaseScene.js` (DomSimulation: clickable Python dual-index tape with `[::-1]` reversal, Bubble/Insertion/Binary-Search bar stepper, and LIFO Stack + 2D NumPy axis reducer).

## Rules
- **Exact Python 3 & Algorithm Semantics:** `seqTapeSpec` resolves negative indices (`-n..-1`) and negative step reversal strictly per Python 3; `sortSearchSpec` emits deterministic per-comparison steps with exact `swaps`, `comps`, and `lo/mid/hi` pointers; `numpyGridSpec` strictly differentiates `axis=0` (column collapse) from `axis=1` (row collapse).
- **Theme Hygiene & Mobile Fit:** Use `DATA_STRUCT_CSS` with `--sim-*` tokens only (zero hardcoded hex/rgb) and flex-wrap / responsive grid so 390px portrait has `0px` horizontal overflow.

## Exports
- `simulations/base/kit/SimDataStructSpec.js`: `seqTapeSpec`, `stackQueueSpec`, `sortSearchSpec`, `numpyGridSpec`
- `simulations/base/kit/SimDataStruct.js`: `DATA_STRUCT_CSS`, `renderSeqTapeHtml`, `renderSortSearchHtml`, `renderStackNumpyHtml`, `mountDataStruct`

## API (from kit-api, copied in -- do not open raw kit .js files)
```text
# simulations/base/kit/SimDataStructSpec.js
  seqTapeSpec(items = ['P', 'Y', 'T', 'H', 'O', 'N'], opts = {})  - Exact Python 3 slice index resolver (handles negative indices & negative step reversal).
  stackQueueSpec({ kind = 'stack', initial = [], ops = [] } = {})  - LIFO Stack, FIFO Queue, or Deque deterministic operation stepper.
  sortSearchSpec({ algo = 'bubble', data = [42, 17, 63, 29, 8, 51], target = 29, tableSize = 7 } = {})  - Sorting & Searching deterministic step-trace generator.
  numpyGridSpec(matrix = [[10, 20, 30], [40, 50, 60]], { axis = 0, op = 'sum' } = {})  - 2D NumPy array grid with axis=0 (down columns) vs axis=1 (across rows) reductions.

# simulations/base/kit/SimDataStruct.js
  seqTapeSpec
  stackQueueSpec
  sortSearchSpec
  numpyGridSpec
  DATA_STRUCT_CSS
  renderSeqTapeHtml(spec, activePreset = '')
  renderSortSearchHtml(spec, stepIdx = 0)
  renderStackNumpyHtml(stackSpec, stackStep, npSpec)
  mountDataStruct(host, spec, o = {})
```

## Design note, `Kit use:` line
`Kit use: DomSimulation use - <why>; SimDataStructSpec + SimDataStruct use - <why>`.
