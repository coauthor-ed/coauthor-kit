# data-table@1

A small numbers table as an editorial ledger: column labels with a unit line, a row head per row, numbers right aligned on tabular figures. Optional key column, total row, notes, per-beat reveal and focus.

## Use when

- A few rows and columns of read numbers: rates by group, a ratio and a difference side by side, a planning table.
- The voice or the beat names rows, columns or single cells.

## Not when

- The learner moves the numbers: a scene (AllocBoard, SimChart).
- A 2x2 exposure by outcome table the learner fills: a scene.
- Values over time or many rows: a graph, epi-curve@1, or a chart scene.
- Words in boxes: a built-in `figure` layout.

## Data

- `columns` (1-8): `{ id, label, unit?, highlight?, step? }`. Label at most 28 chars; `unit` is the line under it (denominator, per cent).
- `rows` (1-12): `{ id, label, cells: [...], total?, step? }`. One cell per column; write numbers as strings to keep decimals (`"0.90"`); `null` = blank.
- `corner`: header over the row heads.
- `notes` (max 3): `{ id?, label?, text, step? }`, lines under the table.
- `focus`: `[ { "step": 2, "on": ["rr"] } ]` or `false`. Default: what arrives on a beat over older parts.
- `step` (1-9) on columns, rows, notes. Not yet = blank, same size.
- Ids: one set for rows, columns and notes; no dots. Focus and narration ids: `<row>`, `<col>`, `<row>.<col>`, `<col>.unit`, `<note>` (`[[focus.lung.rr+chd.rr]]`).

Wide when it fits, then tighter, then each row stacks (phone). One or two columns with few rows draw large figures.

## Minimal

```json
{ "renderer": "data-table@1", "caption": "Deaths per 1,000 a year.",
  "data": { "columns": [ { "id": "rate", "label": "Rate", "unit": "per 1,000" } ],
    "rows": [ { "id": "a", "label": "Smokers", "cells": ["0.90"] }, { "id": "b", "label": "Non-smokers", "cells": ["0.07"] } ] } }
```

Full example: example.json.
