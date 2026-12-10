# Stage 3 guide: SQL pipelines & Pandas DataFrames (Component: DataTable)

Pure-JS (zero WASM) `DomSimulation` workbench for stepping through SQL queries strictly in logical execution order (`FROM/JOIN -> WHERE -> GROUP BY -> HAVING -> SELECT -> DISTINCT -> ORDER BY`) and comparing Pandas `.loc` (label-inclusive) vs `.iloc` (position-exclusive) and index-aligned `NaN` propagation. Read `dom.md` first.

## Start from
- `examples/simulations/cs/DataTableShowcaseScene.js` (DomSimulation: clickable 6-stage MySQL pipeline showing PK/FK badges and `COUNT(*) vs COUNT(Marks)` NULL exclusion, Pandas `.loc['B':'D']` vs `.iloc[1:3]`, and `s1 + s2` NaN -> `fillna(0)` / `dropna()`).

## Rules
- **SQL Semantics Locked in Spec:** `NULL != 0` (comparisons with `NULL` evaluate false; use `IS NULL` / `IS NOT NULL`), `COUNT(*)` counts all rows while `COUNT(col)` skips `NULL`, `MID()`/`INSTR()` are 1-based, `LIKE` supports `%` and `_`.
- **Pandas Semantics Locked in Spec:** `.loc[a:b]` ALWAYS includes `b`; `.iloc[a:b]` ALWAYS excludes `b`; arithmetic on two Series aligns by index label and emits `NaN` for unmatched labels.

## Exports
- `simulations/base/kit/SimDataTableSpec.js`: `sqlPipelineSpec`, `pandasSpec`, `sqlMid`, `sqlInstr`, `sqlLike`
- `simulations/base/kit/SimDataTable.js`: `DATA_TABLE_CSS`, `renderSqlPipelineHtml`, `renderPandasHtml`, `mountDataTable`

## API (from kit-api, copied in -- do not open raw kit .js files)
```text
# simulations/base/kit/SimDataTableSpec.js
  sqlMid(str, pos, len)  - SQL 1-based MID(str, pos, len) helper.
  sqlInstr(str, sub)  - SQL 1-based INSTR(str, sub) helper (0 when not found).
  sqlLike(val, pattern)  - SQL LIKE matcher (% = any chars, _ = single char, case-insensitive).
  sqlPipelineSpec({ tables = {}, query = {} } = {})  - Execute a relational query strictly in SQL logical evaluation order, returning an intermediate snapshot at EVERY stage for step-through l...
  pandasSpec({ kind = 'dataframe', index = [], columns = [], data = [], op = 'loc', arg = {} } = {})  - Pandas Series & DataFrame interactive spec contrasting: - .loc[startLabel:endLabel] -> LABEL-INCLUSIVE! - .iloc[startPos:endPos] -> POSIT...

# simulations/base/kit/SimDataTable.js
  sqlPipelineSpec
  pandasSpec
  sqlMid
  sqlInstr
  sqlLike
  DATA_TABLE_CSS
  renderSqlPipelineHtml(spec, activeIdx = 0)
  renderPandasHtml(spec)
  mountDataTable(host, spec, o = {})
```

## Design note, `Kit use:` line
`Kit use: DomSimulation use - <why>; SimDataTableSpec + SimDataTable use - <why>`.
