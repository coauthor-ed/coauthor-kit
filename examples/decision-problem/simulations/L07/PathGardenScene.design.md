# PathGardenScene (q-l07-p01, decision-problem@1; canvas, SimScene, CONTINUOUS false, CONTROLS [])

Status: built, in review (P-140)

Park L x B, path w wide inside the edge, tiles tile cm, round pond r at the centre, rest lawn. pi = piN/piD.
State: applyState({ params, upTo, run, compare, play }). No method: the solved steps only, settled.

## Always
- Plan to scale: park outline, path ring (series-2), inner rectangle (lawn, series-3 green), pond (series-7 cyan).
- Given pills (series-1): L on top, B on the left side, "path w m" on the top path band, left of a dimension
  tick with end caps; "r = 7 m" on the radius line, a plan-scale tile sample (>= 12 px) with "tile 40 cm".
- r pill: on the radius only if no wider than the radius; else outside on a leader, right of the pond if it
  fits inside the inner rectangle, else below-right at 45 deg. Count pill has its own place (phone: row under
  the tile row; 1280: right of the tile / circumference pill). Number and unit never part (NBSP).
- Ledger bar: before s1 solved "whole park 28 x 20 = 560 m2"; s1 solved path | inner; end path | pond | lawn.

## No method (step just opened)
upTo start/s1: givens + whole-park bar only. upTo s2: s1 working + path|inner. upTo s3: s1 plan,
s2 working + inset + "1100 tiles" chip. No pill, segment or count of the open or a later step
(tests/no-method-frames.mjs, item + 4 lever worlds, both widths).

## Methods (each plays <= 3 s; working column fades in line by line)
- perimW: 4 full-side strips slide in, 4 corners hatched c.bad; 96 x 2 = 192, corners 16 counted twice; really 176.
- rightOuterInner: inner shrinks in by w from each edge; 560, 24, 16, 384, path 176.
- once: inner 26 x 18 from the top-left, overlap on the path hatched; 468, 92; really 384, really path 176.
- tileM2: tiles pop along the ring, chip counts to 1100; 0.4 m, 0.16 m2, 176 / 0.16 = 1100.
- cmAsM: a 40 m tile dashed c.bad from the park corner, clipped; 1600, 0.11 tiles; bigger than the park.
- hundred: a 4 m tile on the 2 m path, hatched; 16 m2, side 4 m, 11 tiles; really 1 m2 = 10000 cm2.
- innerMinusPond: pond grows; 154, across 14 vs inner 16; regime pill (1 m to spare / touches / does not fit);
  lawn 384 - 154 = 230 only when it fits.
- bigPond: r 14 circle dashed c.bad overflowing; 616; 14 m is the diameter; more than inner / wider than park.
- circA: the edge unrolls into a bar under the plan, pill "44 m: a length"; 384 - 44 = 340; ledger pond hairline.
- fromOuter: lawn hatch over the path too; 560 - 154 = 406; the path is not lawn; really 230.
- s2 inset (any s2 frame): 1 m2 zoomed, kit areaGridCanvas tile grid (half strips at 40 cm), pill 6.25 per m2.
- Wrong method: its split on the ledger, true split dashed under it; a sum past the park runs over the mark,
  hatched, "+16 / +232 / +176 (path twice) m2 more than the park".
- compare (lever what-if): that world BECOMES the drawn world: plan, pills, working and ledger all use the
  what-if sizes, the changed lever pill is series-5-ink. The given park is only a dashed outline (label
  colour, no numbers). Column re-works the shown step in the what-if world; "what if:" summaries only for
  EARLIER steps. Regime and lawn lines are prio 3 so "does not fit" is never dropped. Another option's
  method: its claim outlined dashed in series-5-ink.

## Layout (scene units, 680 frame)
- 1280: plan x 24..416, y 96..376, S = min(14, 392/L, 280/B); inset 160 at x 452, y 24 (s2);
  column x 436, w 228, from y 200 (s2) else 24; ledger y 436, label rows 483/507.
- 390: plan x 16, y 64, S = min(12, 336/L, 240/B); with no working yet (start, answering) the plan is
  centred, S = min(14, 560/L, 250/B); inset 96 under the plan at x 240 (s2);
  column x 368, w 304; ledger y 420, label rows 474/502.
- Text size from the SHOWN canvas width: need = ceil(13.5 x 680 / shown) so text is >= 13 px shown.
  1280: px = clamp(need, 16, 22), labels px; 390: px = clamp(need, 24, 30), labels px-1.
- Full column: lowest prio dropped first ("really" pills, then 6.25 per m2); numbers never part from units.

## Outcome keys
outer perim twoW iL iB iMin inner path corner corners tileCm2 cm2PerM2 tileM tileArea perM2 tiles
d rUsed across circ pond fits touches gap lawn. gap 0 when touching; gap and lawn null when the pond
does not fit. Throws when there is no inner rectangle (2w >= B). Checked: tests/scene-outcome.mjs.

## Credit
Problem after the CBSE grade 9 perimeter-and-area exercises; drawn with the CoAuthor sim kit.
