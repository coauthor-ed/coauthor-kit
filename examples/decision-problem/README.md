# Reference decision problem (maths, owner-approved, P-140)

Copy patterns, not the problem. Bundle layout, so tools run on it:
`node tools/dp-dump.mjs examples/decision-problem/questions/L07/q-l07-p01.json --out <scratch>`.

- `questions/L07/q-l07-p01.json`: 3 steps = parts (a)(b)(c); right option 2nd/3rd/1st; neutral labels; `when` per regime (`fits`, `touches`, `!fits`); fresh `final.params`; one unit per part; one what-if, 3 levers.
- `questions/L07/q-l07-p02.json`: the same problem with the optional `given` / `assume` / `symbols` fields and a scene-only stem (P-152 option 3); not wired into a lesson, run it with `dp-dump`.
- `simulations/L07/PathGardenScene.js` (+ `.design.md`): `outcome()` with null lawn when the pond does not fit; plays the chosen method, truth outlined; what-if redraws the whole world; no-method frames show the setup only; fonts from shown canvas width.
- `blocks/L07/blk-l07-p00.*`: intro slide before the problem.
- `misconceptions.json`: the one id no kit list holds.

Recipe: `briefs/decision-problem.md`.
