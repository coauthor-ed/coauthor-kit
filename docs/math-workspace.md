# math-workspace@1 - line-by-line maths answers

Student writes maths; each line is checked against the line above by the engine's math core. Use for algebra/calculus/trig working where the steps matter. Not for numeric-only answers (`numeric-value@1`) or worded proofs (`semantic-descriptive@1`). Shapes: `examples/example-question-math-workspace-*.json`; full bundle: `courses/math-workspace-showcase/` (each `blocks/L01/*.md` ends with an AUTHOR NOTE, and each `questions/L01/*.json` has a `_comment` per item and per part saying what it shows and which fields matter; read them before copying an item).

## Item fields
- `stem` {en}, markdown + `$...$`. `marks`. `topic`: algebra|quadratics|trig|progressions|binomial|calculus|matrices|vectors|inequalities|coordinate|stats|logarithms|mensuration|geometry|sets|logic (sets keypad, badge and default visual). `logic` only when the steps write logic symbols (and, or, not, implies); a proof about numbers in words is `algebra` (the keypad its steps need). `logarithms`: log_b box, log, ln, a^x, e, or. `mensuration`: pi, 22/7, sqrt, cm, cm^2, cm^3, r, h, l.
- `mode`: `coach` (move choices shown, Quill coaches), `practice` (default; shows the move choices at each step: the learner picks one or types, typing is always allowed, and can fold them with the Moves chip), `assess` (no feedback, no Quill, no moves; use in tests). Tests and the practice game mount with `hideHints: true`, which forces `assess` whatever `mode` says: no ticks, no notes, no `mistakes` there.
- `vars` (e.g. `["x"]`, `["theta"]`), optional `assume` (`{"x": ">0"}`) for domain limits.
  - `topic: "geometry"` sets two things by itself: every unknown (length, area) is positive unless `assume` says otherwise, so `r^2=169` then `r=13` is a full step with no `assume`; and an uppercase run of 2-3 letters (AM, ON, PQR) is ONE symbol, a segment name, not a product. Write `AM^2=36` then `AM=6`. Other topics read AB as A times B.
- `parts[]`: `{ id, shape, label {en}, weight?, visual? }` + shape fields below.
- `cards[]`: `{ id, label {en}, latex }` formula cards; a part lists the ids it may use.
- `explanation` {en}, shown after reveal.

## Which shape
| Need | shape | fields |
|---|---|---|
| One expression (factorise, simplify, integrate) | `expression` | `answer`, `check`, `form[]`, `placeholder`, `hints[]` |
| Working from a start line to a goal | `step-chain` | `start`, `goal`, `milestones[]`, `modelSolution[]`, `moves[][]`, `hints[]`, `cards[]`, `maxSteps`, `prefill` or `given` |
| Identity proof | `two-sided` | `lhs`, `rhs`, `modelSolutionRhs[]` + step-chain fields minus start/goal |
| Roots only | `solution-set` | `answer[]`, `allowEmpty`, `hints[]` |
| Inequality answer | `interval` | `answer` in interval notation, `hints[]` |
| Several named values (AP a, d, T_n, S_n) | `slots` | `slots[]: { id, label, answer, check, var? }`, `hints[]` |

## Rules
- All maths is LaTeX in JSON: double every backslash (`"\\frac{1}{2}"`). "or" between solutions is `\\lor`.
- `check`: `equivalent` (default), `upToConstant` (indefinite integrals), `upToScalar` (line/plane/circle equations), `onIntegers` (a formula in `n`, e.g. T_n; set `var`).
- `form` rules (answer must also be in this form): factored, expanded, lowestTerms, rationalisedDenominator, simplestSurd, a+bi, polar, solved-for. Say the required form in the stem or intro.
- Chain lines are plain value expressions (`3/(1-1/4)`, then `4`): a left side such as `S_5=` makes every relation compare equal (mistake-is-answer fires). Binomial coefficients as `\\binom{n}{r}` (or `^nC_r`), never `C(n, r)`: the math core does not parse it.
- `goal`: `{ "latex": "x=2 \\lor x=3" }` or `{ "form": "solved-for", "var": "x", "solutions": ["2","3"] }`.
- `moves[k]` = choices after line k (k=0 after start): `{ label {en}, result, correct, why {en} }`. One correct per step; a wrong choice gets a `why` that names the mistake. Wrong but true moves (valid, unhelpful) are good distractors.
  - Every step-chain / two-sided item authors `moves[k]` for every step the student writes (from the prefill / `given` count on): 2-3 choices, one correct, at least one wrong-but-true move, each wrong move with a `why` naming the mistake, and `leadsTo` where the thinking layer uses it. two-sided `moves` are for the left side (the engine does not show them on the right side in practice). Practice rotates the order of the choices by itself. Choices follow the count of valid lines, so write one model line per move. Assess, test and bank items stay sober: no moves needed. mw-lint WARNs `moves-missing` (a step with no choices) and `moves-thin` (one choice); both are skipped on `mode: assess` and on bank files.
- `hints[]`: every part gets them; Quill gives them in order (strategy, then the template as a pattern). `{ step, strategy {en}, template? }`. `strategy` is plain words; inline maths in `$...$` is fine. `template` uses `\\placeholder{}` blanks. Never write a hint that states the answer.
  - step-chain/two-sided: `step` k = after valid line k. two-sided: no `side` = left side; add `side: "rhs"` hints (and `modelSolutionRhs`) so the right side has clues too.
  - expression/solution-set/interval: no `step`; 2-3 entries, gentlest first. slots: add `slot` to aim a hint at one slot.
- solution-set accepts worked roots: `(3+5)/4 = 2` is checked at every `=`; the last value is the root.
- Solved = checked: when every part reaches its goal the lesson grades the item by itself.
- `milestones[]`: lines worth credit on the way (factorised form, expanded square).
- Strict inequality -> open ends `( )`; check every answer by hand before writing it.
- `visual`: `{ kind, params }`, numbers only (pascal stays hidden until the part is correct: it would show the answer). parabola `{a,b,c}`, unit-circle `{angleDeg}`, sequence `{kind: ap|gp, termLatex, count}`, gauss `{a,d,n}`, pascal `{n,r}`, number-line `{min,max}`. One per part; split a question into parts to show two.
- `mistakes[]` (every shape except interval): `{ latex | value, why {en}, slot?, side? }`, exactly one of `latex` (a line) or `value` (a number or expression). Matched by equivalence, not spelling; `why` replaces the generic "At x = 2 ..." note. step-chain/two-sided: checked on every line; a relation mistake matches only a relation line. expression: the answer; slots: the slot value (`slot` aims it at one slot); solution-set: each root. `side`: lhs|rhs on two-sided. First match wins. Write one per common slip (packs/subject/mathematics/CARD.md 4), the why naming the slip in one kind sentence, maths in `$...$`. Never a mistake equal to the answer, the goal or any model line (mw-lint; equal by value, so simplify a fraction slip first: 63/333 is 7/37). Feedback only: scoring is unchanged.
- One-way steps and rejected roots: combining logs, squaring both sides and clearing an (x - a) denominator are one-way; the line gets a "check your answers in the first line" note but stays valid. A line that drops a root failing the START line is a valid `restrict` step and is credited. So a log, radical or rational chain ends `x=3 \\lor x=-3`, then `x=3`; `goal` is the start's true answer set. Dropping a true root breaks the chain.
- Faded worked examples (step-chain): `prefill: k` shows the first k `modelSolution` lines as worked, locked rows (0 <= k < model length); `given: [latex]` gives explicit worked lines instead (they must chain from `start`; `given` wins over `prefill`). The student types from the next line; `moves[k]` and `hints[].step` still count from START, so the first reachable hint is step k. Scoring counts only the student's lines. Lesson pattern: worked slide (all steps with reasons), then an item with prefill 2 or 3, then the same kind with nothing given.
- Units: the checker ignores unit marks (`550 \\mathrm{cm}^{2}` checks as 550). Pick numbers exact under the pi the stem names (`\\frac{22}{7}`), and say which pi in the stem.
- Rounded answers (`dp: n`, 0-10): on a step-chain or expression part, a slot, or a table cell. The exact key stays (`goal`/`answer` = `\\frac{812}{11}`); the value rounded to n places is also right. step-chain: a last line `A=73.82` after `A=4060\\div55` is a valid step and ends the chain (same left side; the line before must work out to a number). Fewer places fail (73.8), more places pass only if right as far as typed (73.818 yes, 73.8249 no); half away from zero. The stem says "correct to n decimal places". Without `dp` nothing changes. mw-lint dp-shape.
- Showcase-style items: add `_comment` after `type` and after each part's `shape` (see SKILL.md). Plain string, one or two sentences.
- Bank use: only on entries tagged `practice: weekly` or `test` (question-bank-generation.md 10.3); it is too tall and too chatty for the daily walk. Replaces `equation-input@1` (banned).
- Lesson use: the slide before the item (or the stem) says what kind of working is expected; a maths lesson's worked slide does this for its faded item.
- Check before committing: `node validators/mw-lint.mjs --bundle <id>`. It fails a key outside its own `form`, a `mistakes` entry that cannot match or equals the answer, `prefill`/`given` as long as the chain, an unknown keypad `topic`, and `equation-input@1`. validate.mjs runs the same rules. Then solve each item blind (`tools/blind-solve.mjs`, graded by the engine math core).

## Class 9 shapes
| Chapter task | shape | example |
|---|---|---|
| Log equation, extraneous root | step-chain, `mistakes`, restrict step | `examples/example-question-math-workspace-log-restrict.json` |
| Faded pair (prefill 2, then none) | step-chain `prefill` | `...-faded-1.json`, `...-faded-2.json` |
| Cone, cylinder, sphere: l, CSA, TSA, volume | slots, `mistakes` per slot, topic mensuration | `...-cone-mistakes.json` |
| Linear equation in one variable | step-chain | `example-question-math-workspace-step-chain.json` (same fields) |
| Expand or factorise with an identity | expression, `form` expanded or factored | showcase `questions/L01/q-l01-s02.json` |
| Heron's formula: s, s-a, s-b, s-c, area | slots (exact numbers only until an approximate check exists) | - |
