/**
 * data-table stylesheet. Same family as the built-in figure (FigureLayouts.js
 * FIGURE_CSS): plain draws an editorial ledger (rules, no boxes), quill a
 * ground panel with a ring. 13 px floor. Colours are --fig-* tokens only (the
 * casefile setting remaps them onto --fig-case-*); fonts are inherited from
 * the slide.
 *
 * Written with $name placeholders; css() swaps each for var(--fig-name) or,
 * in the casefile setting, var(--fig-case-name).
 */
const SRC = `
:host { display: block; width: 100%; }
* { box-sizing: border-box; }
.root { line-height: 1.35; text-align: left; color: $ink; }
.fig { position: relative; }
/* one or two columns: a compact ledger, not a full-width band */
.root.slim .fig { max-width: 600px; margin: 0 auto; }
.root[data-look="quill"] .fig { background: $ground; border: 2px solid $ring; border-radius: $r; padding: 14px 16px 12px; }
.root[data-look="quill"].narrow .fig { padding: 10px 10px 10px; }

/* -- the table (wide) */
table { border-collapse: collapse; width: 100%; font-variant-numeric: tabular-nums lining-nums; }
th, td { padding: 9px 12px 9px; vertical-align: bottom; position: relative; }
th:first-child, td:first-child { padding-left: 2px; }
th:last-child, td:last-child { padding-right: 6px; }
thead th { border-top: 1.5px solid $ink; border-bottom: 1px solid $edge; padding-top: 10px; padding-bottom: 8px; font-weight: 400; }
tbody tr > * { border-bottom: 1px solid $rule; }
tbody tr:last-child > * { border-bottom: 1.5px solid $ink; }
tbody tr.total > * { border-top: 1.5px solid $ink; }
.root.compact th, .root.compact td { padding-left: 7px; padding-right: 7px; }
.root.compact th:first-child, .root.compact td:first-child { padding-left: 2px; }

.lab { display: block; white-space: nowrap; font-weight: 700; font-size: 13px; line-height: 1.2; letter-spacing: 0.08em; text-transform: uppercase; color: $muted; }
.unit { display: inline-block; font-size: 13px; line-height: 1.25; color: $muted; margin-top: 3px; font-weight: 400; letter-spacing: 0; text-transform: none; text-wrap: balance; }
.num { text-align: right; }
.num .lab, .num .unit { text-align: right; }
.corner .lab { text-align: left; }
.rh { font-weight: 600; font-size: 15px; line-height: 1.25; color: $ink; text-align: left; }
.v { font-size: 17px; line-height: 1.2; color: $ink; white-space: nowrap; }
.root.big td.num .v { font-size: 30px; line-height: 1.05; font-weight: 500; letter-spacing: -0.01em; }
.root.big .rh { font-size: 16px; }
tr.total .rh, tr.total .v { font-weight: 700; }

/* key column: signature kicker, a signature rule over the header, firmer figures */
th.key { box-shadow: inset 0 2px 0 $sig; }
th.key .lab { color: $sig; }
td.key .v { font-weight: 650; }
.root.big td.key .v { font-weight: 600; }

/* -- notes under the table */
.notes { display: grid; gap: 6px; margin-top: 10px; }
.note { border-left: 3px solid $edge; padding: 3px 0 3px 10px; font-size: 14px; line-height: 1.35; color: $ink; }
.note b { display: block; font-weight: 700; font-size: 13px; line-height: 1.2; letter-spacing: 0.08em; text-transform: uppercase; color: $muted; margin-bottom: 2px; }
.root[data-look="quill"] .note { border-radius: 0 6px 6px 0; }

/* -- stacked (narrow): one block per row, label left, value right */
.stack { display: grid; gap: 0; border-top: 1.5px solid $ink; border-bottom: 1.5px solid $ink; }
.srow { padding: 10px 2px 8px; border-bottom: 1px solid $rule; position: relative; }
.srow:last-child { border-bottom: 0; }
.srow.total { border-top: 1.5px solid $ink; }
.srow > .rh { margin-bottom: 4px; }
.sgrid { display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: 0; }
.sgrid > * { padding: 5px 6px; border-top: 1px dotted $rule; }
.sgrid > :nth-child(1), .sgrid > :nth-child(2) { border-top: 0; }
.sgrid .sl { display: flex; flex-direction: column; justify-content: center; min-width: 0; }
.sgrid .sl .unit { margin-top: 1px; }
.sgrid .sv { display: flex; align-items: center; justify-content: flex-end; padding-left: 14px; text-align: right; }
.sgrid .sv.txt { white-space: normal; }
.stack .v { font-size: 17px; }
.root.big .stack .sv:not(.txt) .v { font-size: 26px; }
.sgrid .sl .lab { white-space: normal; }

/* -- not yet (a later beat): same size, left blank (a dashed outline read as a broken box) */
.ghost { color: transparent !important; }
.ghost > * { visibility: hidden; }
.note.ghost { border-left-color: transparent; }
.root[data-narrated] .ghost::after { display: none; }

/* -- focus: the lit part gets the signature tint; other shown parts step back to muted ink */
.root [data-k] { transition: color 0.25s ease, background-color 0.25s ease, box-shadow 0.25s ease, opacity 0.3s ease, border-color 0.25s ease; }
.root[data-focus] [data-k]:not(.on):not(.ctx) :is(.v, .rh, .lab, .unit),
.root[data-focus] .note:not(.on) { color: $muted; }
.root[data-focus] .note:not(.on) b { color: $muted; }
.root[data-focus] th.key:not(.on):not(.ctx) { box-shadow: inset 0 2px 0 $ghost; }
td.on, th.on, .sv.on, .sl.on { background: $sig-tint; }
td.on .v, .sv.on .v { color: $ink; font-weight: 700; }
th.on .lab, .sl.on .lab { color: $sig; }
th.on { box-shadow: inset 0 2px 0 $sig; }
/* two lit columns side by side stay two: a hairline of page between them */
th.on + th.on { box-shadow: inset 0 2px 0 $sig, inset 2px 0 0 $ground; }
td.col-on + td.col-on { box-shadow: inset 2px 0 0 $ground; }
.rh.on, td.rhc.on { background: $sig-tint; }
td.rhc.on { box-shadow: inset 3px 0 0 $sig; }
.srow.on { background: $sig-tint; box-shadow: inset 3px 0 0 $sig; }
td.cell-on { box-shadow: inset 0 -2.5px 0 $sig; }
.sv.cell-on { box-shadow: inset 0 -2.5px 0 $sig; }
.unit.on { color: $ink; font-weight: 600; background: $sig-tint; box-shadow: inset 0 -2px 0 $sig; padding: 1px 4px; margin-right: -4px; }
.root[data-focus] th.ctx .lab { color: $ink; }
.note.on { border-left-color: $sig; background: $sig-tint; }
.note.on b { color: $sig; }
.root[data-narrated][data-focus] [data-k]:not(.on):not(.ctx):not(.srow),
.root[data-narrated][data-focus] .note:not(.on) { opacity: 0.4; }
.root[data-narrated][data-focus] .unit:not(.on) { opacity: 0.6; }
.held { visibility: hidden !important; opacity: 0 !important; }
.held * { visibility: hidden !important; }

/* -- arrival */
.in { animation: rise 0.32s ease-out both; }
@keyframes rise { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation: none !important; transition: none !important; }
}
.root.still *, .root.still *::before, .root.still *::after { animation: none !important; }
`;

/** Tokens: the look's --fig-*, or --fig-case-* in the casefile setting. */
export function tok(name, casefile) {
  return casefile ? `var(--fig-case-${name})` : `var(--fig-${name})`;
}

export function css(look, casefile) {
  return SRC.replace(/\$([a-z][a-z0-9-]*)/g, (m, name) => {
    if (name === 'r') return 'var(--fig-r, 6px)';
    return tok(name, casefile);
  });
}
