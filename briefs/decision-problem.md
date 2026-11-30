# Brief - author one decision-problem@1

Target: one hard numerical as a question (`questions/L<NN>/q-l<nn>-pNN.json`), its scene, an intro block, two lesson entries. New course (OUTLINE `Decision problem:` line) or a finished module: this brief is the whole recipe. Big run: `docs/orchestration.md`; paste `briefs/orchestration/known-faults-decision-problem.md` into every build brief.

## Read (in order; start writing after about 12 tool calls)

1. `docs/thinking-layer.md` "Decision problems".
2. `docs/simulation-authoring.md` 4.8-4.9, 4.6.2.
3. `examples/decision-problem/README.md`; grep its item and scene, never read them whole.
4. The target lesson and the 2-3 slides before the slot; `packs/subject/<subject>/CARD.md` if any.

## Pick

- A CBSE numerical marked in 2-4 parts, with a method choice and 2-3 tempting wrong methods (marking-scheme errors). Not a one-formula plug-in.
- Only ideas taught by the slot. At most one per lesson, after the worked slides, before the game.
- One step per marked part; each step's right option ends at that part's value.

## Steps

1. Plan on paper: numbers, truth per part, each option's kind, claim, misconception id, right-option place (different each step), outcome keys, final world (fresh, clean answers), lever values. At EVERY world: truth, every claim, regime (stops, over the top, does not fit). Every claim sane in every world.
2. Scene: the contract in sim-authoring 4.9; `outcome()` returns `null` for "no value", never 0. Check it against the paper table before drawing.
3. Question JSON (shape: the example). Intro `content-block@1` with sibling .md: the setting, then "pick a method at each step, then answer with new numbers".
4. Lesson: intro block, then the problem. Keep every existing entry and key.
5. Gates (pure first; check-scene budget about 4 runs, then `--no-count`):
   - `node tools/dp-dump.mjs --bundle <dir> --lesson <les-NN> --out <scratch>`: 0 FAIL; READ the .txt at item, final and every lever world; fix or log each WARN.
   - `validate.mjs --bundle <id>` on the files and lesson; `thinking-lint.mjs <lesson>` (no `dp-right-position`); `flow-lint`, `prose-lint`, `focus-lint`.
   - `tools/sim-test/check-scene.mjs <scene> --bundle <id>`; `worlds-audit.mjs --bundle <id> --lesson <L>`.
6. Blind solve: `node tools/blind-solve.mjs show --bundle <id> --lesson <L> --out <file>`; a fresh cheap agent solves from that file only (levers from the stem, compared with dp-dump); `grade ... --answers @<file>`. A label picked or misread from wording is a defect.
7. Real-app walk, 1280 light and 390 dark, read as a learner: every option of every step (sheet and scene), a rollback, what-if hidden at step 1 and shown at the answers, every lever value with every step, submit, end screen. Files named by index (`wi-03-w-4`), never chip text; read a grep summary.
8. Log choices in GENERATION-LOG.md. All new files ai-draft.

## Rules (each cost a pilot rework round)

Text
- Label = the move, in the learner's words. Never the insight ("both ends") or the error ("once"). A trap reads as a learner would do it.
- No number without working. Each option's `work` derives every number it uses (right/trap 3+ lines, dead 1+). Explain fractional counts.
- Slots for numbers, `$...$` for maths. Stories: givens only (`dp-slot`).
- Stem shape: scene 1-2 sentences, a given list ("- label: {{p.x}} unit"), one assumption line, a "> **Symbols:**" note if any; `final.stem` = change line + same list. Gate: dp-dump has no `stem-*` WARN.
- Asks live in the part labels (`final.parts[].label`: quantity, condition, unit), never in the stem: the plugin draws Find from them.
- True in every world (item, final, levers, proveWith); else `when`. A `null` part gets a `when` line saying why in words.
- Fork feedback never promises "the next slides"; a retry never shows the answer first.

Scene
- Plays the learner's method; truth outlined beside it; a pill per number the text names. Never a later step's answer. No method: setup only.
- What-if redraws everything in the what-if world (`--sim-series-5-ink`, ringed); given world only as a dashed outline.
- Shown text >= 13 px at 390 and 1280 (size from shown canvas width). Pills clear of hero, each other, dimensions at min/max lever and final world. Colours follow the thing, by tokens. No `_running`/`_hasStarted`/`_rafId`, no backticks in template-literal comments, no crypto.

Answers, what-if, misconceptions
- One unit per part, named in the ask; only chips `UNIT_FAMILIES` converts.
- `final.params` + `final.stem`; per part 2 hints, 3+ work lines.
- Caps: one spine what-if (the dp's own does not count), 2 forks. Lever values cover each regime; at most one no-value value per lever.
- `whatIf.rows`/`rowsPass1`/`otherOption`: not shown by the plugin; no teaching there.
- Tag every trap. Ids: `docs/misconceptions-science.json`, `-sst.json`, `math-mistakes.json`; none fits: new id + card in bundle `misconceptions.json`.

Engine gaps (log, do not work around in content): "?" in the what-if cell for null; rollback drops later picks; "'M' squared" aria; step chip < 40 px; what-if card below the fold on a phone.

## Write scope

Question JSON, scene + design note, intro block + .md, two lesson entries, new ids in bundle misconceptions.json, GENERATION-LOG.md. No engine, kit or sw.js edits.
