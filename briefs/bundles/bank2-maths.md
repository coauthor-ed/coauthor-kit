=== FILE: START-HERE.md (part) ===
# START HERE - one staged-generation run

You were given one line like:

    Read START-HERE.md and follow it. Stage: 3. Bundle: work-energy. Target: simulations/L02/RampScene.stub.md.

A target named `...-return.stub.md` (or `-case2`, `-payload`) is a normal scene, a second mount of a helper: not the shorter name. It may also carry `Part:` (multi-part bundles, below), `Source:` (the chapter file), `Helper:` (Stage 3), `Targets:` (Stage 3: several scenes of one lesson in one run, see the brief), `Only:` (a Stage 2 top-up: just the named slides of an existing lesson), `Look:` (Stage 3: `later` = no `shoot` at all (peeks included), close with `Status: look-pending`; the default is `Look: later` when the model cannot view images or is not Claude: it never self-certifies a look) and `Pass:` (Stage 3 only: `build`, `sanity` or `verify`, see the table), `Resume:` (your target's files exist from an earlier run that died: continue it), `Skip:` (a brief item you leave out), `Notes:` (operator directions: rule 11) and `Review: manual` (Stage 3: no tests run, no shoot, no look; your brief says how to close). The bundle is `courses/<Bundle>/`. Do exactly one stage for that target (or each of the listed `Targets:`), report, and stop.

## 2. Rules for every stage

1. Never run any `git` command (not even `git status`, `git log` or `git diff`): the operator commits, and whether a file is committed is not your concern. Do not wonder whether files already on disk are "suspicious" or "stale": see rule 9.
2. Write only inside your brief's write-scope. Anything else you think needs changing goes in the report.
3. The context window is the budget. Spend it on the target, not on reading:
   - Read a doc by section: `node tools/doc-section.mjs <doc> "<heading>"` (`--list` shows headings and sizes). Read a whole doc only when your brief says "in full".
   - Never read a tool's source to learn how it behaves. Tools print their defaults and what they ignored; `<tool> --help` prints its full usage (every step, flag and default) and section 4 below lists the tools. Stage 3 and 3-look: never run `--help`; the brief and `probe-cookbook.md` list the steps. A mistyped flag or step is refused with the fix, never ignored.
   - Run every command from the repo root; never `cd`. `build/` is the repo-root `build/` (scratch in `build/scratch/`), never under `courses/`. Keep what is worth keeping under the bundle: extracted text and crops in `courses/<Bundle>/source/`, one-off helper scripts in `courses/<Bundle>/_work/`; `build/` is disposable.
   - Do not re-read a file you just wrote. Change files with small edits; rewrite a whole file only when most of it changes.
   - Open an image only at the step that says so, and start with the contact sheet.
   - Put decisions in the files your brief names (log, design note), not in long private reasoning: a file can be re-read and reviewed, reasoning cannot.
   - Bound every command's output: pipe anything that may be long through `| head -40` (or use `--no-text`). One 25K-character result is re-sent on every later turn.
   - Make all the edits you know of in ONE turn (independent tool calls side by side), not one edit per turn: every turn re-sends the whole conversation.
4. Every stage ends with its own check passing (your brief names it). FAIL must be fixed. A WARN about what a learner sees or what breaks is fixed or explained in one line in the log or design note; `note:` lines are advisory and need nothing.
5. `GENERATION-LOG.md` is a write-only trail for a human reviewer, written only through `node tools/log.mjs add --bundle <Bundle> --stage <S> --lesson <L> --model "<name>" "<text>"` (never edit or read the file); it is never your state or your source of precedents. Stages 1a, 1b, 2, 4 and the bank stages add their own section at the end, opening with `Model: <name>` (what you are), terse: decisions, flags, deviations. Stage 3 never touches it directly: `log-stage3.mjs` writes it (or prints LOG TEXT for the operator). Nobody reads it to learn what earlier lessons or scenes did, or whether a target is done: the files, the design note's `Status:` and `## Progress` say that. Two exceptions: Stage 1b reads the Stage 1a section for the figures flagged unclear; Stage B1 reads it for source corrections.
6. Numbers you state (counts of slides, figures, scenes) come from a command's output, never from memory.
7. Say what you could not do or verify. Do not stop before the report is written. Do not start the next stage.
8. **Your target's files already exist** (`Resume:` in the invocation, or you find a design note or scene file of your target): they are your own earlier work, from a run that died. The conductor rolls back a killed run's unfinished pass, so what you find was finished, or is a Resume. Do not guess whether they are right, committed or "suspicious". Read the design note and its `## Progress` lines, run the stage's check, and redo only what is not marked done. A stale note (no `## Progress`, or no Layout, Beats, Numbers or Tests to run) with code present: run `ident-lint` and the check, add Progress for what exists, APPEND the missing sections; do not rewrite, do not explore kit source.
9. **Hedging costs the budget.** If you change your mind three times on one question, take the simpler option, write it in the design note under `## Decisions` (or `## Requests` if the stub or slide is at fault) and move on. A stub that contradicts itself or its slide: take the reading closest to the slide's point, one line under `## Requests`.

10. **No web.** Never call a web search or page-fetch tool unless the invocation has `Web: on` (or the operator allows it in an interactive run: `briefs/reference/interactive.md` rule 9); an unverifiable fact is flagged in the log, not searched. Never run anything in `tools/operator/` (one exception: Stages 3-slides and 4 run `tools/operator/slide-shots.mjs`).
11. **Directions.** `Notes: n4,n7`: before designing, print them: `node tools/directions.mjs --bundle <Bundle> n4,n7`. A direction beats the stub, outline or design note; note each conflict in one line (`## Requests`, or the log). Honored: add `--notes n4,n7` to your closing `log.mjs add`, `log-stage3.mjs` or `scene-pass.mjs end` call.

## 3. Report (your last message)

- Model, stage, bundle, target.
- Files written or changed.
- Check results: paste the final PASS/FAIL line of each check.
- Decisions a reviewer should look at, and flags for a human.
- What you could not do or verify.

=== FILE: briefs/bank2-questions.md ===
# Stage B2 - Write one batch of bank questions

Target: the question ids in the invocation's `Target:` (one batch from BANK-PLAN.md's `## Question list`; never a topic split across batches). Output: `courses/<Bundle>/questions/bank/<id>.json` for each, plus `explanations/bank/*.json` for every `hard`/`olympiad` one.

## Read

1. `AGENTS.md`, `docs/question-bank-generation.md`, `docs/voice-and-tone.md`, `docs/pedagogy.md` and `docs/copyright-and-sourcing.md`, in full; `.agents/skills/content-authoring/SKILL.md` sections Core conventions, Valid content types, Question banks, Prose in a sibling, Question explanations, Self-check. School audience: also `docs/descriptive-questions-and-cbse-marks.md` in full. Other audiences: only its rubric-mechanics sections (the bundle carries them; the audience card item on descriptive questions replaces its CBSE mark bands).
2. Not `docs/simulation-authoring.md` (SKILL.md's "Question explanations backed by real slides" covers explanation slides), unless one worked solution truly needs a new scene.
3. BANK-PLAN.md's header and scope, `## Bank notes` (if present), `## Source notes` (take formulas from there, never from broken source text) and `## Writer targets` (your ids' key spread, the fresh numbers); for a `comprehension-set@1` in your batch, its `## Comprehension sets` entry (the committed sub-item types and weights are binding).
4. Only the FIGURES.md entries your topics use: `node tools/doc-section.mjs courses/<Bundle>/FIGURES.md "<label>"`.

## Write-scope

The files for the listed ids, their explanation slides, GENERATION-LOG.md (olympiad searches), `build/`. No other planned question, no bank index, nothing on the lesson track.

## Procedure

1. Each question sourced from the chapter (FIGURES.md, the source text), never from a lesson's slides. Every key fact is in the chapter text or a lesson block; nothing from outside knowledge, however true. If `questions/L*/` or `questions/test/` exist, skim their questions on your topics first: never repeat or lightly reword one (new setting, new numbers, new angle); use the lessons' own terms (`glossary.json`). `chapterId` copied from the lesson the item follows (its topic's lesson), even where it looks mis-tagged: name a suspected mis-tag in the report, never edit a lesson. `difficulty` as planned, a `topicId` at the bundle's granularity, `estimatedTimeSec` from the doc's table. A plan line with `salvage: <path>`: copy the old file in (never move or edit the old one), bring it to today's rules; it goes through every check like a new item.
2. Every `hard`/`olympiad` question gets a step-by-step `explanationSlide` under `explanations/bank/` (`explanation` alone fails validation). Write a slide only after its question JSON is final (an edit after it gives `slide-stale`). Every `olympiad` question: calibrate from the source and kit docs; web search only if the invocation has `Web: on` (never to copy), logged in GENERATION-LOG.md.
3. Register and options (practice pool, ages 12-16): doc 3.1's list holds (sentences <= 15 words, never over 25; only words the chapter or its lessons use; every wrong option a real slip of this chapter, options of similar length, the key not the longest by habit; no textbook numbering; a table copies chapter data exactly or says "illustrative"). Plus:
   - Spread `assertion-reason@1` keys over a-d and vary which `statement-judgment@1` statement is false: follow the plan's Key spread for your ids.
   - `match-categorize@1`: every chip fits exactly one bin.
   - The question sentence names the unit once ("Find the percentage that rooted.", not "the percentage ..., as a percentage").
   - The plan line's practice tag (5th field; absent = daily for easy/medium) sets the shape: `daily` = stem <= 25 words, one skill, mcq options <= 32 rendered characters or one `$...$`.
   - Helper fields on every item (doc section 3.5; bank-lint): 1-2 `hints` (one nudge, never the answer); an `explanation` (FAIL `explanation-missing` on a new bank); `feedback` naming the slip on every wrong mcq option; 1-2 `wrongValues` on every numeric (every subject); a `mistakeId` on every math-workspace mistake.
   - Maths (doc section 10): integer numeric answers; a fraction, surd or pi answer is an mcq with exact `$...$` options, never "decimal or fraction"; never fold a coordinate or expression into one number (sum of coordinates, p + q, find k); distractors are real slips; no `equation-input@1`; maths and units in `$...$` (`$\text{cm}^2$`). `wrongValues` on numeric: one "name the slip" line per common wrong answer (WARN `numeric-wrongvalues` when absent). math-workspace on a length or area: use `topic: "geometry"`; its unknowns are positive and a segment name (AM, ON, PQR) is one symbol, so write `AM^2=36` then `AM=6` (a root step on a length is full). Any other topic reads `AM` as A times M and `r=13` after `r^2=169` loses a root.
4. Every agent step re-sends your whole context, so batch the work: compute every key of the batch in ONE `node -e` run (print the numbers; it writes no file), then write all the listed ids in this run, one file at a time by hand; never write or fix question files with a script, sed or a heredoc (a script rewrites whole files, drops fields and un-verifies items silently; no .py/.sh/.ipynb in the bundle: bank-lint FAIL `stray-file`). Fixes go through your editor's Edit. A fresh context is not a reason to stop early. A comprehension set in the plan is built as planned; if the chapter cannot carry it, correct the plan (Question list and Comprehension sets) and say so, never drop it silently (bank-lint FAIL `planned-missing`).
5. Overlap and clones: for each id, one log line `<id>: nearest lesson question <q-id or none> - differs by <setting/quantity asked/solution shape>`. Before you finish an item compare its stem to that lesson question: if only numbers or names changed, change the setting, the quantity asked and the solution shape (a stock stem overlaps even with new numbers: vary the wording). bank-lint WARN `lesson-overlap` or `lesson-clone` is a rewrite unless the log names why not (`keep lesson-clone <id> <lesson-id>: reason`).
5a. Science and SST: tag the most tempting distractor of an mcq-single@2 with a `misconception` id from `docs/misconceptions-*.json` (never invent one): at least 1 per 4 mcq items, or one GENERATION-LOG.md line "no misconception fits <topic>" (bank-lint WARN `misconception-coverage`); `confidence: true` on about 1 item in 3; `reasons` + `correctReasonId` on about half of the MCQs and on every one with a tempting distractor (they run in tests too). `probe` / `whatIf` on the 1-2 most tempting distractors are welcome: they run in auto daily/weekly practice, not in tests. No recall, selfMark or samples in bank items (lesson only). semantic-descriptive@2 items: one `thresholds.wrongIdea` value for the whole bank.
6. Check once, after all files are written: `node tools/bank-check.mjs --bundle <Bundle> --ids <your ids>` (validate with its mw-lint rules on the files and their slides, plus bank-lint --ids; it prints only FAIL/WARN lines and `BANK-CHECK: ... act on: <ids>`). Re-check only the ids it names. Fix every error and FAIL (incl. numeric-fraction, numeric-tol0, equation-input); fix each WARN (incl. daily-option-long, daily-stem-long, encoded-answer, unwrapped-math, lesson-overlap, lesson-clone, option-id, numeric-given, math-comma, off-source-unit) or name it in the log with one reason. Log (the overlap lines too): `node tools/log.mjs add --bundle <Bundle> --stage "B2 - Bank questions" --model "<name>" "<text>"` (writes the heading and `Model:` line; next.mjs refuses Stage B3 without it). `FAIL engine` (from bank-check, blind-solve or mw-lint: the engine math core is missing): stop, report `OPERATOR: FAIL engine: export COAUTHOR_ENGINE=<coauthor checkout>` and end; never pass `--no-engine` (the operator's override) and never solve math-workspace items by hand instead.

Option ids are `a`, `b`, `c`, `d` (never ids that describe the option or say `correct`). Spread mcq keys over positions and assertion-reason keys over a-d; a statement-judgment item has 3-5 statements and the truth pattern varies across the bank (all-same is a FAIL).

Report (START-HERE.md section 3) plus: which listed ids were written (name any left and why), the BANK-CHECK summary line, and for each olympiad question what was searched and how yours differs.

=== FILE: AGENTS.md (part) ===
# Agent Instructions - CoAuthor Content Repo

Content-only repo: JSON lesson/question data (plus, occasionally, a course-exclusive simulation scene) for the CoAuthor e-learning platform. No application code here - the rendering engine lives elsewhere and isn't needed for this work. Work only inside this directory tree.

## What this repo is for

Author lesson slides and question banks for CBSE classes 9-12 as JSON, following the conventions below. A separate app renders whatever you commit here - match its data contract exactly. A repo whose `profile.json` sets an `audience` other than `school` follows `packs/audience/<id>/CARD.md`, which overrides this file.

## Big jobs (several parts, fix rounds, an audit)
Read `docs/orchestration.md` first (lead only). One unattended session, never several. Thin lead, workers on briefs, `tools/gates.mjs` with a baseline, `tools/scope-guard.mjs` around every build, a reviewer before fixes, one independent audit (pass: no S1, at most 2 S2). Templates: `briefs/orchestration/`.

## Hard rules

0. Never use web search or page-fetch tools unless the invocation has `Web: on`. Everything you need is in the source and this kit; a fact you cannot verify from the source goes in the log as a flag. Never run anything in `tools/operator/`.
1. Leaf block/question types are versioned (`content-block@1`, `mcq-single@2`); structural types (`lesson`, `module`, `exam`, `course`) are the bare word - `"type": "module"`, never `"module@1"`. `validators/validate.mjs` and the app key off an exact string match; a wrong suffix makes the file invisible, not an error. Only use types listed in SKILL.md.
2. Every learner-facing string is `{ "en": "..." }` (except `poe-predict@1.prompt` and `poe-predict@1.options[].text`, which are bare strings - see SKILL.md; a `"_comment"` note for agents is a plain string too, never shown). Never embed an image via markdown (`![alt](url)`) inside one - the engine renders markdown, but doesn't resolve a bundle-relative path inside it, so the image silently never appears. Attach it through the block/question's own `image` field instead (see SKILL.md).
   - **Default: write prose in a sibling `.md` file, not inline.** `content-block@1.markdown`, `poe-predict@1.prompt`, `poe-explain@1.prompt`, and `poe-observe-sim@1.prompt` all take a `markdownRef`/`promptRef` alternative - a path to a sibling `.md` file next to the block's own JSON, same basename (see SKILL.md's "Prose in a sibling .md file" section). Write that file first, then point the JSON at it. Reach for inline `markdown`/`prompt` only for a genuinely trivial one-liner not worth a separate file - inline still works and stays valid, it just isn't the thing to reach for by default. This is also what keeps a JSON edit from breaking on a stray newline, quote, or LaTeX backslash inside an embedded markdown string.
3. One concept per file: one question = one JSON file; a lesson references its blocks via `blockRef`, never inline.
4. Never copy textbook text verbatim - synthesize (see `docs/copyright-and-sourcing.md`; a source marked `"sourceOwned": true` in `bundle.json` is the author's own and may be closely paraphrased, as that doc says). Diagrams must be original or CC-licensed.
5. Everything starts as `"authoring": { "status": "ai-draft" }`. Never write `"human-approved"` - only a human reviewer sets that.
9. Every numeric segment in a filename/id is zero-padded to 2 digits: `L01`, `s01`, `les-01`, `L02S03` - never `L1`, `s1`, `les-1`, `L2S3`. Prevents sort/lookup breakage past 9.
=== FILE: packs/subject/mathematics/CARD.md (part) ===
# Mathematics: the subject card

Briefs quote this card when the prompt names it. Adds to the kit; a profile card or hard rule wins over it. Selected for any bundle whose `subject` is `mathematics` (NCERT Class 9-12).

1. Notation and units. All maths in `$...$`; JSON doubles every backslash. Write as NCERT does: `\log_b a`, `\log a` for base 10 in Class 9-11 (say so once), whereas in Class 12 Calculus `\log x` means natural logarithm (`\ln x = \log_e x`) -- state this switch explicitly in Class 12 lessons. Use `\sqrt{}`, `\frac{a}{b}` (never a/b in a stem), `\pi`, `x^2`. "or" between roots is `\lor` in math-workspace, "or" in prose. Units in words or `$\text{cm}^2$`, never `cm^2` bare. Indian number grouping in prose (1,00,000; lakh, crore). State which pi: `$\pi=\frac{22}{7}$` (CBSE default) or 3.14; pick numbers that come out exact under it. Class 10-12 NCERT notation: open/closed intervals `(a, b)`, `[a, b]`; greatest integer `[x]`; anticlockwise positive angles, radians default in calculus; inverse trig `\sin^{-1} x` (not `\arcsin x`); matrices `$A = [a_{ij}]$`, transpose `$A'$` (prime, not `$A^T$`), determinant `$|A|$`; vectors `$\vec{a}$`, unit vector `$\hat{a}$`, right-hand normal `$\hat{n}$`; derivative `$\frac{dy}{dx}$`, indefinite integral `$\int f(x)\,dx + C$`.
2. Core terms. Use the textbook's word and keep it: expression vs equation; root = solution; coefficient; base and exponent (power) vs base of a log; slant height `l` vs height `h`; curved vs total surface area; nPr (arrangements, order counts) vs nCr (selections). Class 10-12: discriminant; ogive (less-than / more-than cumulative frequency curve); relation vs function (domain, codomain, range; one-one/injective, onto/surjective, bijective); principal value branch; singular vs non-singular matrix (`$|A|=0$` vs `$|A|\neq 0$`); limit vs continuity vs differentiability; critical point vs local extremum; order vs degree of a differential equation; direction cosines (`l, m, n`) vs direction ratios (`a, b, c`); skew vs parallel lines; feasible region, corner point, objective function (LPP); eccentricity and latus rectum. A term the learner has not met gets one plain sentence before its symbol.
4. Common slips (the mistake library). Each slip: the wrong line or value, then one kind sentence that names it. Use it three ways: math-workspace `mistakes[].why`, `numeric-value@1` `wrongValues` feedback, and `mcq-single@2` per-option `feedback` on the distractor built from it. Every lesson's question set covers its chapter's top 2 slips.
   - Linear equations: sign kept when a term crosses the `=` (x + 5 = 12 gives x = 17): "Moving +5 to the other side makes it -5." Dividing only one term by the coefficient. Answer not checked in the first line.
   - Identities and polynomials: (a+b)^2 = a^2 + b^2: "The middle term 2ab is missing; try a = b = 1." (a-b)^2 with +b^2 sign errors; (x+2)(x-2) = x^2 + 4; remainder theorem p(a) for divisor x + a (should be p(-a)).
   - Number systems: sqrt(a+b) = sqrt a + sqrt b; rationalising by multiplying only the denominator; 0.3 recurring treated as 0.33.
   - Logarithms: log(a+b) = log a + log b; log_a b and log_b a swapped; log_b N = k read as N = k or N = b*k (it means N = b^k); a root kept where an argument is zero or negative ("At x = -3 the first line has log_5(-1), which is not defined"); log a / log b = log(a/b).
   - Mensuration: h used for l in pi r l; l = r + h instead of sqrt(r^2 + h^2); l^2 left unrooted; total for curved surface (or the reverse) when the shape has no base; diameter used as radius; 22/7 and 3.14 mixed; cm vs cm^2 vs cm^3. Heron: s taken as the perimeter, not half of it.
   - Coordinates & conics: distance formula with a sign slip inside the square ((x2 + x1)); midpoint as a difference; (x, y) swapped when reading a point; the quadrant of (-3, 2); swapping `a` and `b` for major/transverse axis in ellipse/hyperbola.
   - Counting, probability & statistics: nPr used where order does not count (and the reverse); adding where the counts multiply; probability over 1 or a count given as a probability; plotting an ogive against class midpoints instead of upper (less-than) or lower (more-than) class limits; confusing conditional `P(A|B)` with `P(B|A)`.
   - Triangles, angles & trig: exterior angle = sum of all three interior angles; a congruence rule named that is not a rule (SSA, AAA); reading `\sin^{-1} x` as `\frac{1}{\sin x}`; cancelling `\sin^{-1}(\sin x) = x` outside the principal branch `[-\frac{\pi}{2}, \frac{\pi}{2}]`; differentiating trig functions in degrees.
   - Matrices & determinants: assuming `AB = BA`; writing `|kA| = k|A|` instead of `k^n|A|`; keeping order in `(AB)^{-1}` or `(AB)'` instead of reversing (`B^{-1}A^{-1}`, `B'A'`).
   - Calculus & differential equations: dropping the chain-rule factor or `+ C`; writing `\int \frac{1}{x}\,dx = \log x` without `|x|`; treating `f'(c)=0` as always an extremum; failing to take absolute value for area below the x-axis; assigning a degree when `y'` sits inside `\sin(y')` or a fractional power.
   - Vectors, 3D geometry & LPP: confusing dot (scalar) and cross (vector, anticommutative) products; using direction ratios as direction cosines without normalising by `\sqrt{a^2+b^2+c^2}`; omitting Quadrant I (`x >= 0, y >= 0`) or shading the infeasible half-plane in LPP; open vs closed endpoint slips on inequalities and `[x]` steps.
8. Questions: which type.
   - The method is the point (Solve, Find x, Simplify, Expand, Factorise, Prove, Differentiate, Integrate): `math-workspace@1`, never an mcq. step-chain for a solve; expression with `form` for expand/factorise/simplify; two-sided for an identity; solution-set for roots only; slots for several named values (l, CSA; a, d, T_n; s, area; corners, Z_max). docs/math-workspace.md "Which shape" and "Class 9 shapes".
   - A one-step fact or a quick check: `numeric-value@1` (integer or terminating decimal; never a fraction, surd or pi answer) or `mcq-single@2` with exact `$...$` options, each distractor one slip from 4.
   - A proof in words or a reason ("why is the root rejected?", "why is f not differentiable at x = 0?"): `semantic-descriptive@1` (answerMode math where it helps).
   - Keypad `topic`: algebra, quadratics, progressions, coordinate, stats, logarithms, mensuration, geometry, sets, logic (and trig, binomial, calculus, matrices, vectors, inequalities for Class 11-12).
   - Budget: about 4-8 math-workspace items per lesson that teaches a procedure; not every question.
9. Sources and ethics. Original numbers in lesson prose; the textbook's own exercises belong in questions, reworded (docs/copyright-and-sourcing.md). Indian everyday settings: a joker's cap, a water tank, a cricket score, a bank deposit, a factory diet/transport LPP problem.
10. Glossary. Each chapter's new terms (logarithm, base, slant height, curved surface area, coefficient, identity, polynomial, root, permutation, combination, coordinate, abscissa, ordinate, discriminant, ogive, bijection, principal branch, determinant, transpose, adjoint, continuity, differentiability, critical point, antiderivative, order, degree, direction cosines, skew lines, feasible region, eccentricity, latus rectum, Argand plane), with the symbol and a short meaning.
11. Thinking fields (docs/thinking-layer.md Maths): mistakeId on every mistake; confidence/estimate/plan/findError on about 1 item in 3, at most two thinking features per item (reasons and move choices are light); reason chips at every key step (squaring, dividing by a variable, dropping a root, checking principal branch); move choices (`moves[k]`) at every step the student writes in every step-chain / two-sided item; table part for frequency/tally/ogive/LPP corner-point tables.

=== FILE: docs/question-bank-generation.md (part) ===
# Playbook: Chapter Source -> Published Question Bank

Procedure for turning a textbook chapter into a `question-bank@1` file
(`courses/<bundle>/banks/bank-<bundle>.json`) - a pool of questions sourced
from the chapter itself, never paraphrased from an already-authored
lesson's own slides.

### 2.1 Stay inside the chapter

Every question tests only what the source chapter teaches - never adjacent
syllabus, outside-class knowledge, or a merely-true-and-on-topic fact. If
hitting a topic's floor tempts reaching outside the chapter, lower the count
instead - never backfill with out-of-syllabus material.

Before drafting a topic-run, re-check the source pages: the concept, not
just the `topicId` label, must actually be taught there.

End `BANK-PLAN.md` with a `## Question list` section, one line per planned
question, EXACT format (a script parses this - do not vary it):

```
- <id> - <type> - <topicId> - <difficulty> - <practice>
  intent: <what it asks, assumptions it fixes>
```
e.g. `- q-bank-014 - mcq-single@2 - photosynthesis-inputs - medium - daily`.
`<practice>` is `daily`, `weekly` or `test` (section 5.1); a line without it
still parses and takes the default. The indented `intent:` line is
optional, one line, never the answer.

Write one topic's questions as a **contiguous run** of lines (don't
interleave topics) - Stage B2 batches by topic-run, so this ordering is
what keeps one topic from being split across two passes.

This list is the single machine-parsed manifest every later stage works
from - it must match the matrix row-for-row. Don't add further narrative
tables restating the same totals; matrix (input) and list (output) are the
only two representations of the plan that should exist. Count each type in
the list and correct the matrix before finishing (`validators/bank-lint.mjs`
rule `plan-matrix` compares them).

### 2.5 Olympiad sourcing (the olympiad tier, section 2)

An olympiad item still tests only this chapter (2.1): a longer chain of
its own ideas, an unfamiliar setting or a proof, never an outside topic.
Before drafting, only if the invocation has `Web: on` (otherwise skip the
search and calibrate from the source), web search for real competition-caliber problems on this
topic (past RMO/INMO/NSEJS or the subject's own olympiad archives) to
calibrate rigor and problem shape. `docs/copyright-and-sourcing.md`'s rule
applies to web sources same as the textbook: never copy numbers/wording/
diagrams, only synthesize the reasoning pattern into an original problem.
Log it in `GENERATION-LOG.md`:

```
## Olympiad sourcing: <question id>
- Query: <search query used>
- Source(s) consulted: <name(s), not full copies>
- Pattern borrowed: <one line>
```

## 3. Write question files

One file per question, `courses/<bundle>/questions/bank/<id>.json` - flat,
never `questions/L0N/` (not tied to a lesson). Every other `AGENTS.md`/
`SKILL.md` rule applies unchanged; only source and folder differ.

### 3.1 Grade-appropriate language

`docs/voice-and-tone.md` scopes stems out; this fills the gap. Match the
chapter's own register in `stem`/`options`/`explanation`/`explanationSlide`
text - paraphrasing to avoid copying (`docs/copyright-and-sourcing.md`)
means restructuring the sentence, not raising its vocabulary. E.g. "human
activities," not "anthropogenic factors," for a class-9 chapter that never
uses the latter.

Reject any word the chapter itself never uses/defines, per the bank's own
`grade`.

Measured on a practice bank that read fine but was not (Q-116): mean 16.9
words per sentence against 9.4 in the same chapter's lesson questions, 83
sentences over 25 words, a dozen terms the chapter never uses, 21 of 24
mcq keys the longest option, 9 of 9 assertion-reason keys `a`. So:

- Sentences as short as the lesson questions: aim <= 15 words, never over
  25. One idea per sentence.
- Chapter terms only, in stem, options and feedback (no disease, method or
  organ name the chapter does not give).
- Every distractor is a mistake a student of this chapter really makes,
  never an absurd one; options of similar length, the key not the longest
  by habit.
- Spread `assertion-reason@1` keys over a-d as the content allows; vary
  which `statement-judgment@1` statement is false.
- No textbook numbering in learner text (Table 11.3, Activity 11.2, Fig.
  4.1, NCERT, "Pause and Ponder"). A table that claims chapter data copies
  its numbers exactly; otherwise it says "illustrative".
- Never repeat a lesson question; log one line per id naming the nearest
  lesson question and what differs.
- New numbers or names on a lesson question are still that question.
  bank-lint `lesson-clone` compares each stem to every lesson question
  (word-set Jaccard with the numbers stripped >= 0.60, with numbers >= 0.70,
  or the same equation to solve with other numbers): WARN. On a new bank
  (build/bank-run.json) >= 0.80 is a FAIL. Fix: change the setting, the
  quantity asked and the solution shape. A clone that stays needs a log
  line `keep lesson-clone <id> <lesson-id>` and a reason; gate 5 of
  bank-close lists both `lesson-overlap` and `lesson-clone`. Same idea in
  new words is below the bar: B2 and B4 read for it.

`node validators/bank-lint.mjs --bundle <bundle> [--ids a,b]` flags most of
these (WARN) and the guided-build faults validate.mjs misses (FAIL: a
`level3` segment without `eyebrow`, a rubric segment without `___`, a
numeric `unit: ""`).

Staged-generation batches this step (`docs/staged-generation.md`'s Stage
B2) - a batch per pass, not one run per question, never split mid-topic
(see the Plan step's contiguous-run ordering above).

#### Item fields

Three fields with no existing convention elsewhere in this repo:

- **`difficulty`**: `easy | medium | hard | olympiad`.
- **`topicId`**: match this bundle's existing topic-tagging granularity (or
  pick one topic-per-concept and stay consistent if no lessons exist yet) -
  this applies to a `comprehension-set@1` too (tag the whole set, once, by
  the concept its source is about). English/language-arts banks: see
  "9. English / language-arts banks" below instead - skill-based, not
  chapter-section-based.
- **`weight`**: mark value, on the bank entry (step 5), not the question
  file. `2`/`3`/`5` for `semantic-descriptive@1` at that CBSE mark level;
  default `1` for objective types.
- **`estimatedTimeSec`**: on the question file itself.

| Question shape | estimatedTimeSec |
|---|---|
| Objective/numeric | 45-90 (quick mcq-single@2 for the chapter check: <= 60; each chapter 1+ hard and 2+ medium) |
| `comprehension-set@1` | ~60 per item, plus ~60 to read the passage |
| Table item (`numeric-value@1` or `mcq-single@2` in a table set) | 60-90 per item, plus ~45 to read the table |
| 2-mark descriptive | ~120 |
| 3-mark descriptive | ~180 |
| 5-mark descriptive | ~300 |

### 3.2 Never reference options by letter/position in `explanation`

`mcq-single@1`/`mcq-single@2` shuffles `options[]` for display by default;
scoring/explanation are keyed by `id` in authored order, and the UI shows
no A/B/C/D letter. Never write "option b", "the first choice", etc. in
`explanation`/`hints` - describe the option's own content instead. For a
callout specific to one wrong option, use that option's own `feedback`
field (id-keyed, shuffle-safe) instead of naming it in `explanation`.
(`assertion-reason@1` is exempt - options are fixed CBSE wording, never
shuffled.)

### 3.3 Wrap math notation in `$...$`, always

Any math in `stem`/`options`/`explanation`/`hints`/rubric text/`level3` -
anything rendered through the content pipeline - must be wrapped in
`$...$` (or `$$...$$` for a display equation). Unwrapped `AB^2`/`x^2 + 1`
renders as flat text with a literal caret, not typeset math - the renderer
has no way to know it's math otherwise. A live audit of one bank found 90
fields across 19 files written this way (real math, no `$`) purely because
nothing said the rule - don't reproduce it.

This applies even to a short fragment inside a sentence, e.g. "since
$a^2 + b^2 = c^2$" - not just a whole-line equation. `semantic-descriptive@1`
rubric text has its own additional scorer-facing rules (spacing/notation
normalization, numeric-consistency, `expectedMath`) - see
`docs/descriptive-questions-and-cbse-marks.md` - but the `$...$` wrapping
rule here applies to every question type, not just that one.

### 3.4 Quantitative content (any subject)

Holds for lesson questions and stimulus tables too. Checked against the
plugin code: `numeric-value@1` takes `expectedValue`, `tolerance`, `dp`
and `unit`; nothing else is scored.

- **Units.** The stem names the unit the answer is in ("in mL/s", "in %").
  `unit` is shown after the input box, display only. The input is a browser
  number field: digits, sign, decimal point only. No commas, `%` or units
  typed: ask "as a percentage" with `unit: "%"` and `expectedValue: 12.5`,
  not `0.125`.
- **Rates and ratios.** State numerator, denominator, multiplier and
  period: "females per 1,000 males, Census 2011", "literates per 100
  people aged 7 and over", "mL of gas per second, first 60 s". The stem
  says "per 1,000"; `unit` repeats it.
- **Rounding.** The stem says the places or significant figures. Compute
  `expectedValue` once (`node -e`) from the stated inputs, not from rounded
  intermediates.
- **Tolerance.** Absolute and inclusive (`|answer - expected| <= tolerance`);
  absent = 0 = exact. There is no relative or significant-figure mode.
  Rounded answer: half a unit of the asked place (2 places: `0.005`); a
  full unit (`0.01`) when a fair route through rounded steps moves the last
  digit. A value read off a graph: half the smallest gridline. Never 0 for
  a computed non-integer.
- **Rounded answer, exact key (`dp`).** "Correct to 2 decimal places":
  `expectedValue` at full precision (73.81818181818181, or 812/11 via
  `node -e`), `tolerance: 0`, `dp: 2`. Right: the exact value, 73.82, and
  more places that are right as far as typed (73.818). Wrong: fewer places
  (73.8), 74, 73.81, 73.8249. Rounding is half away from zero. Use `dp`
  in place of a half-unit tolerance when the stem names the places.
- **Estimate first (`estimate`, optional).** `{ kind: sign|size|range,
  target, prompt?, options?, slack? }`, same as math-workspace
  (docs/thinking-layer.md). Shown above the answer; never scored; after
  Check it says whether the estimate held. Hidden in tests. mw-lint
  estimate-shape / estimate-target via validate.mjs.
- **Intervals and ranges.** Two ends, two items (lower, upper) in a
  `comprehension-set@1`, each with its own tolerance; meaning ("what does
  this range tell you") as `mcq-single@2`. Name the level (95%) and, if
  the source does, the method.
- **Real vs illustrative data.** Real numbers come from a cited source
  (agency or author, year, title, table, licence) recorded in `FIGURES.md`
  or the log; the stem names place, year and population. Invented numbers
  say "illustrative" in the stem or `passageTitle`, are plausible, and are
  never tied to a real place, survey or person.
- **Personal data.** Never real names, ID numbers, birth dates, addresses,
  or rows that single a person out (one person in a small group). Use
  aggregate counts, labels like "Student A" or "Sample 3", and merge or
  round very small cells. Applies to any record-level data: marks, survey
  answers, customer or patient rows.
- **Explanation.** Show each step with its unit, then the rounding.

Minimal `numeric-value@1` file (validator needs `stem`, `expectedValue`, `tolerance`; `unit` is a display string):

```json
{
  "id": "q-bank-021",
  "type": "numeric-value@1",
  "difficulty": "medium",
  "topicId": "literacy-rates",
  "stem": { "en": "In a district of 8,000 people aged 7 and over, 5,300 can read and write. Find the literacy rate as a percentage, correct to 1 decimal place." },
  "expectedValue": 66.3,
  "tolerance": 0.05,
  "unit": "%",
  "explanation": { "en": "5,300 / 8,000 x 100 = 66.25, which is 66.3 % to 1 decimal place." },
  "estimatedTimeSec": 75
}
```

### 3.5 Helper fields (every item, every subject; bank-lint checks them, P-114)

Fill these when you write the item, not later.

- `hints`: 1-2 entries, `[{ en }]`. One nudge toward the method, never the
  answer. (math-workspace shows its own hints; a comprehension-set carries
  its hints and explanation on the set.) WARN `hints-missing`.
- `explanation`: on every item, easy and medium too, 1-3 plain sentences
  naming the rule or step. FAIL `explanation-missing` on a new bank (WARN on
  a legacy one). `explanationSlide` stays hard/olympiad only (section 4).
- mcq-single: every wrong option has `feedback` that names the slip the
  option stands for. WARN `mcq-feedback`.
- numeric-value: `wrongValues` with 1-2 `{ value, tol?, feedback }` entries,
  one per common wrong answer (maths, science and SST). WARN
  `numeric-wrongvalues`.
- Science and SST mcq: tag the tempting distractor with a `misconception`
  id from `docs/misconceptions-*.json`, at least 1 per 4 mcq items, or write
  one GENERATION-LOG.md line "no misconception fits <topic>". WARN
  `misconception-coverage` (no mcq option tagged while the file has a topic
  of this bank; the log line clears it).
- math-workspace mistakes (bank items too): each `mistakes[]` entry has a
  `mistakeId` from `docs/math-mistakes.json`: FAIL `mistake-id-missing` on a
  new bank (mw-lint). A step-chain / two-sided step also gets `moves[k]` (WARN
  `moves-missing`).
- bank-close.mjs prints one `coverage:` line (these fields, as n/total)
  before its gates.

## 4. Explanation slides

**Mandatory for every `hard`/`olympiad` question** - machine-enforced, a
question at either difficulty with no `explanationSlide` fails validation.
`explanation` alone is not enough (every item has an `explanation`, section 3.5; the slide is the extra). Real step-by-step worked solution, same
`explanationSlide` mechanism as SKILL.md, under `courses/<bundle>/
explanations/bank/` (parallel to `explanations/L0N/`). Optional for
`easy`/`medium`, same as any other question.

- **One slide-block per reasoning step**, not one dense paragraph - a
  3-step derivation is 3 `content-block@1` entries in
  `explanationSlide.blocks[]`.
- **Attach a `simulation` when a step is genuinely visualizable** - reuse
  `docs/simulation-authoring.md` section 3's base-class table.
  - Needs one: a geometric construction, a physical process reaching
    equilibrium, a reaction pathway, a graph built point by point, a
    circuit being traced.
  - Doesn't: a purely algebraic derivation, a definitional/classification
    question, a numeric substitution with nothing new to see.

See `examples/example-question-bank-with-explanation-slide.json` for a `hard`
question's full `explanationSlide` (with a companion simulation) wired end to end.

### 5.1 Practice tag

Each entry may carry `practice`: `daily` | `weekly` | `test` (B1 sets it on
the plan line, B3 copies it onto the entry; `validate.mjs` checks the enum,
bank-lint `practice-plan` checks the copy). Absent = `daily` for easy/medium,
`weekly` for hard/olympiad.
- `daily`: short walk items. Stem <= 25 words, one skill, one tap or one
  short entry; mcq options <= 32 rendered characters or one `$...$` each.
- `weekly`: long reads, multi-step, `sequence-order@1` proofs, `comprehension-set@1`,
  hard items, `math-workspace@1`.
- `test`: exam-only items (`semantic-descriptive@1` in practice banks, long
  CBSE-mark answers, the olympiad tier): parent-built tests only, never a
  daily or weekly walk.
Never `daily` on a hard/olympiad item (bank-lint `hard-daily`). Every
`olympiad` item is tagged `test` explicitly (bank-lint WARN `olympiad-tag`;
the untagged default is `weekly`).

Optional bank-level `purpose`: leave it out (= `exam-prep`, the only kind practice
uses); another value is kept for later and practice skips that bank.

## 10. Maths banks

Read with sections 2-5. Maths banks feed the Lamp Trail daily walk (one
short item per ~330 px window on a phone), so item shape matters as much as
the key.

### 10.1 Type mix (per topic, >= 6 items)

- 3 `numeric-value@1` (integer answers, stem <= 25 words);
- 2 `mcq-single@2` (short options; fractions, surds, pi forms and expressions
  as `$...$` options);
- 1 of `statement-judgment@1`, `match-categorize@1` (<= 6 chips, <= 16
  chars each), `plot-function@1` (2-3 points, snap 1, easy).
- Per chapter: 1-2 `sequence-order@1` (proof or method order, <= 4 short
  steps) and 1 `comprehension-set@1` word problem, both `weekly`.
- Caps replace the ~40% rule: numeric <= 45%, mcq <= 40% of the bank.
- Difficulty 60/30/10; hard items get an explanationSlide and are `weekly`.
  Plus the olympiad tier: 5 `olympiad` items per module, tagged `test`
  (section 2), outside the 60/30/10.
  Daily >= 70% of each topic.
- At most 1 `assertion-reason@1` per topic. No `semantic-descriptive@1` in
  practice banks (tests only, tag `test`).
- Figures: `diagram` for geometry, `graph` for given points and curves;
  plot only what the stem gives.

### 10.2 Item shape

- Stem <= 25 words, one idea, numbers inline. One skill per item: a
  multi-step problem is a 2-3 part `comprehension-set@1` (weekly).
- Numeric: integer or terminating decimal; state rounding; tolerance 0 for
  integers, half a unit for rounded values, or `dp: n` with the exact value (3.4). Negative answers only
  where the chapter needs them.
- Mcq: 4 options, each <= 32 rendered characters or a single `$...$`. The
  key is not the longest. Each distractor is a real slip (sign error,
  forgot to square, added denominators, used diameter for radius).
- "Name the slip" feedback on numeric: `wrongValues: [{ value,
  tol?, feedback: { en } }]` (one line per common wrong answer; a wrong
  answer within tol shows that feedback). Recommended for every numeric
  item, science and SST too (1-2 entries); linted WARN `numeric-wrongvalues`.
  The key is `feedback`, never `note` (the engine shows only `feedback`);
  an entry with no feedback text is linted FAIL `wrongvalue-feedback`.
  Hints, explanation and per-option feedback: section 3.5.

### 10.3 Never

- A decimal for a fraction answer ("give a decimal or fraction", 0.333 for
  1/3) on a plain number field. A fraction answer is `numeric-value@1` with
  `answerForm: "fraction"` (keypad with a fraction bar; 3/4, 6/8 and 0.75
  score the same): `expectedValue` at full precision (0.5555555555555556)
  or a small tolerance (0.001). Surd and pi answers stay `mcq-single@2`
  with exact `$...$` options. bank-lint FAIL `numeric-fraction` (skipped
  with `answerForm: "fraction"`).
- A coordinate, expression or exact form folded into one number: "sum of
  its coordinates", "find p + q", "find k^3 + 10", "the area is pi/k, find
  k", "the denominator q". Ask one coordinate, or use mcq with the full
  form. bank-lint WARN `encoded-answer`.
- `equation-input@1` anywhere (banned in banks and lessons; validate.mjs
  fails it). Expressions in lessons: `math-workspace@1` `expression`.
- `math-workspace@1` in a bank except tagged `weekly` or `test` (it is
  tall, shows live ticks and its own hints; docs/math-workspace.md).
- A non-integer `expectedValue` with tolerance 0 (bank-lint FAIL
  `numeric-tol0`; with `answerForm: "fraction"` tolerance 0 is fine when
  `expectedValue` is a fraction at full precision; with `dp` it is fine).
- Unwrapped `^`, `\frac`, `\sqrt` (3.3; bank-lint WARN `unwrapped-math`),
  including units: `$\text{cm}^2$`, not `cm^2`.

=== FILE: docs/voice-and-tone.md (part) ===
# Voice and Tone

Two real courses from this kit read very differently despite identical schema - one terse and textbook-dry, one warm and easy to follow. That's a prose choice, not a schema one. Applies to every `markdown`/`prompt` field.

**Not asking for less precision** - every rule below is about packaging (sentence length, structure, concreteness), never about cutting a defined term or a precise claim to make a beat shorter.

## Reader

Indian students, classes 9-12 (ages 14-17). English is often their second or third language: they know school words, not literary ones. They read slowly and exactly, and many read on a phone. Write so a tired reader at the end of the school day follows each sentence on the first pass.

- **Plain words.** Pick the common word ("pushed back", not "driven back"; "answer", not "verdict"; "who does the work", not "which agency"). Keep the syllabus term exactly where tests use it (displacement, work done, joule).
- **No idiom, no figure of speech that needs decoding.** "Two free tickets", "catches people out", "refuse to budge", "run it through the gates", "parked", "square across" make a second-language reader translate before they learn. Use the literal version: "two easy ways", "is easy to get wrong", "stays at zero", "check", "waits", "straight across".
- **A comparison is allowed when it is a concrete everyday thing with a stated link** (a LEGO box, a queue at the canteen). Say what it stands for. Never a joke or aside the reader must get to follow the point.
- **Do not tease.** "Leave that one for the next slide" and "Nobody can tell you what happens next" hold back for effect. Say plainly what comes: "We will see this on the next slide."
- **Define before use.** A new word gets one plain-language meaning the first time it appears; a word the reader already knows is not defined again.
- **Home ground.** Take examples from what an Indian student has seen: cricket, an auto-rickshaw, a train, a kirana shop, a school corridor, the monsoon, rupees. Avoid things that need foreign background (snow days, baseball, dollars). Indian names for characters. British spelling (metre, colour, forward).
- **Warm, never babyish.** Address a capable teenager. No sarcasm, no in-jokes, no exclamation-mark cheer.

## Staccato (also avoid)

> The wall did not move. Work is zero. Force times zero is zero. Your arms are tired. That is different.

Five fragments of thought, no links. The reader must work out how they connect, and the rhythm reads like a list of slogans. The fix is not a longer paragraph, it is **connected sentences**:

> The wall did not move, so the work done on it is zero: any force multiplied by a displacement of zero gives zero. Your arms still get tired, because your muscles use up energy, but none of that energy goes into the wall.

Two sentences, each carrying a reason ("so", "because"). Short is fine; a string of shorts is not.

## Plain wording, before and after

Real rewrites from the work-energy course (first draft, then the fixed version).

| Draft | Fixed |
|---|---|
| Run each one through the gates | Check each case with three questions |
| Two free tickets / The third ticket is not free | Two easy ways / The third way is the tricky one |
| Nobody standing up there can tell you what happens next | You have probably guessed already. |
| Hands driven back along the push | Hands pushed back while pushing the ball |
| Pull square across the lift | Pull straight across the lift |
| The verdict | The answer |
| Say whose work, and on what | Always say who does the work, and on what |
| Leave that one for the next slide. | We will see this on the next slide. |
| Tiredness - measured in how badly you want to stop. | (cut: a joke the reader must decode) |

## Rules

1. **One main idea per paragraph, two to four sentences, mixed in length (aim 8-20 words).** Give each claim its reason in the same sentence ("so", "because", "but", "which means"). Never run three or more very short sentences (under 7 words) in a row, and no fragments. A sentence that needs two links and a side clause is too long: split it, then join the pieces back to their neighbours with a linking word. One very short sentence is fine as the bold takeaway or as a single deliberate beat.
2. **A short `##` sub-header per beat** with its own idea (`## A Team That Falls Apart`) - skip it on a one-line beat. If the block uses `<!-- STEP -->` sentinels (simulation-linked blocks, see `docs/simulation-authoring.md`), the heading goes **after** the sentinel that opens its beat, never before - a heading before the sentinel becomes an empty beat of its own.
3. **Bold the one takeaway sentence**, standing alone, not mid-paragraph. Bold for the takeaway only - bolding everything bolds nothing.
4. **Bullet lists past two items**, even in narrative prose.
5. **Concrete analogy before the general principle** (a LEGO box, not just the formal statement) - the analogy earns the precise statement, doesn't replace it.
8. **Markdown tables render fine** (GFM, via `marked`) - use one for real tabular data, not as a substitute for rule 4's bullet lists.

## Register

The rules above shape the sentence. These shape the stance the prose takes towards the reader.

1. **Name the wrong idea first, out loud.** Most students arrive holding one. Prose that only states the correct account leaves them to notice the clash themselves, and most will not. "You would think a wider boundary holds more together. It does not." beats an unopposed correct statement.
2. **A wrong answer is welcome in the prose, not just in the feedback.** Say that a guess was reasonable and say exactly where it breaks. A beat that admits "people believed this for two hundred years" costs one sentence and buys the reader permission to have been wrong.
3. **End a beat on a hook, not a definition, and state the hook plainly.** A beat that closes on the term it just introduced is finished; one that closes on the problem the term creates pulls the reader into the next beat. Definitions belong mid-beat.
4. **Second person, present tense, for anything the reader does.** "You measured a coin, a plate, a Ferris wheel" - not "one measures" and not "students will measure".
5. **No throat-clearing.** "In this lesson we will learn", "It is important to note that", "As we have seen" - cut all of it. `docs/pedagogy.md` bans the first one outright; the rest are the same habit.
6. **Never explain by intention.** Not "the cell needed a way to keep its molecules together". Nothing in evolution wants anything. Say what survived and why: "boundaries turned up, and the lineages that had them left more descendants." People may have intentions; molecules, cells and species may not. `tools/bundle-invariants.mjs` checks for this.

=== SECTION: docs/pedagogy.md :: "Make hard words" "Questions test understanding" ===
## Make hard words easy to start on

Latin and Greek names are the main reason a chapter feels hard. Treat them as a design problem, not a memory test - `docs/glossary.md`.

- Most names are short descriptions in an old language. Show the pieces first ("platy = flat, helminth = worm"), let the learner guess the body, then reveal the name.
- Plain name first, scientific name second, then fade the plain name.
- At most 3 new names in a beat; a beat that needs more is two beats.
- Every hard word is one tap from a card (glossary.json).
- Come back to names in later lessons with a recall round, not a re-read.
- Say out loud once that the names are hard and nobody is born knowing them.

## Questions test understanding, not vocabulary recall

Every wrong `mcq-single@2` option should reflect a specific real misconception, not just be false - "C is what you get if you use the slant side instead of the perpendicular height," not "C is wrong."

=== FILE: .agents/skills/content-authoring/SKILL.md (part) ===
---
name: content-authoring
description: Use when writing or editing any lesson, block, question, module, or question-bank JSON file in this content repo. Provides the JSON conventions, the current valid content-type list, directory layout, and the self-check step - condensed from the source engine repo's own authoring guide so this repo needs no other context to author correct content.
---

# Content Authoring - CoAuthor Content Repo

## Core conventions (checked by the validator)

1. Flat over nested - arrays of small flat objects, not deep trees.
2. Enums over free text for any closed-set field (`difficulty`: `easy|medium|hard|olympiad`, `bloomLevel`).
3. One concept per file - one question = one JSON file; one lesson references its blocks via `blockRef` paths, never inline.
4. Self-describing `"type"` on every content unit - leaf block/question types are versioned (`"name@version"`, e.g. `content-block@1`); structural container types (`lesson`, `module`, `exam`, `course`) are not (`"type": "module"`, never `"module@1"`).
5. Every learner-facing string is `{ "en": "..." }` (except `poe-predict@1.prompt` and `poe-predict@1.options[].text`, which are bare strings).
6. Default to a sibling `.md` file for `markdown`/`prompt` text (`markdownRef`/`promptRef`), not inline - see "Prose in a sibling .md file" below. Write the `.md` file first, then the JSON that points at it.
7. **Chemical formulas & math in prose/questions:** Wrap every subscripted chemical formula or reaction equation in LaTeX math with upright `\mathrm{...}` and `\rightarrow` (e.g. `$\mathrm{H_2O}$`, `$\mathrm{3Fe + 4H_2O \rightarrow Fe_3O_4 + 4H_2}$`) - never write plain ASCII `H2O`, `Fe3O4`, or `->`, which print full-size digits. Note: bundle-level `misconceptions.json` strings sit outside the markdown math pipeline, so keep them plain words or Unicode subscripts (e.g. `\u2082`), not `$...$`.

Before writing that `.md` file (or an inline `markdown`/`prompt` field), read `docs/voice-and-tone.md` (not validator-checked) - `examples/blocks/*.json` model it.

### Question types

**Questions** (`registry/questions.json`): `mcq-single@2`, `numeric-value@1`, `fuzzy-descriptive@1`, `drag-match@1`, `diagram-hotspot@1`, `diagram-label@1`, `sequence-order@1`, `match-categorize@1`, `fill-blank@1`, `fill-blank@2`, `statement-judgment@1`, `semantic-descriptive@1`, `semantic-descriptive@2`, `plot-function@1`, `assertion-reason@1`, `comprehension-set@1`, `error-correction@1`, `math-workspace@1` (maths answers: steps, forms, sets, slots - see `docs/math-workspace.md`) (`equation-input@1` is banned - validate.mjs fails it; use `math-workspace@1` `expression`. `molecule-drag-match@1` is a legacy alias for `drag-match@1` - never author it, it's kept only so old content keeps loading; `structured-descriptive@1` is **deprecated - never author it**, its negation-aware keyword-pattern scorer produces unreliable grading in practice, `validators/validate.mjs` hard-fails any file still using it - convert to `semantic-descriptive@1` instead, see `docs/descriptive-questions-and-cbse-marks.md`)

See `examples/example-question-mcq.json` / `example-question-numeric.json` for the two most common shapes, and `examples/example-question-match-categorize.json` for `match-categorize@1` (`stem`, `categories`, `chips`) - classification exercises. For any other type, match existing engine-repo content - ask rather than guess at an unfamiliar one's fields.

The CBSE formats below (assertion-reason, the 2/3/5-mark and writing-skill uses of semantic-descriptive, cloze, error-correction) are school-board shapes; a non-school audience card may set them aside (`packs/audience/`).

#### `sequence-order@1`

`sequence-order@1`: ordering/chain questions - `{ id, type: "sequence-order@1", stem: {en}, items: [{id, text: {en}}], correctOrder: ["id1", "id2", ...] }`, plus optional `decoys: [{id, text: {en}}]` (extra steps that do not belong in `correctOrder`), `rateBefore`/`rateAfter`, `cardBeat`, `explanation: {en}`, `hints`. See `examples/example-question-sequence-order.json`.

#### Graphs: `plot-function@1`, `graph`

Graphing/coordinate-plane exercises: use `plot-function@1` or the read-only `graph` companion field, not a simulation - see `docs/graphing-and-plotting.md` and `examples/example-question-plot-function.json`/`example-question-graph-field.json`. Includes a plain Coordinate Geometry question with no function at all (quadrant/reflection/midpoint/distance/collinearity) via `graph.points[].label` - see `examples/example-question-graph-labeled-points.json`. A piecewise line or a shaded area under a curve (work, displacement) is `graph` too (`functions[].points`, `fill`) - `examples/example-question-graph-area.json`.
#### Geometry figures: `diagram`

A geometry question with a labeled synthetic figure (a triangle, angle-chase, circle/sector, quadrilateral) uses the `diagram` companion field, not a simulation or static image - the engine draws an original SVG from plain `points`/`segments`/`circles`/`angles` JSON. See `docs/geometry-diagrams.md` and `examples/example-question-semantic-descriptive-geometry.json`. Supported on `mcq-single@2`, `numeric-value@1`, `semantic-descriptive@1`/`@2`, `statement-judgment@1`, and most other question types - mutually exclusive with `image`/`simulation`/`graph`.

## Prose in a sibling `.md` file (default - do this, not inline)

Write `markdown`/`prompt` text into a sibling `.md` file and point the JSON at it with `markdownRef`/`promptRef` - **this is the default way to author prose in this kit**, not an optional alternative. Bundle-relative, same convention as `image.src`/`simulation.src` (anchored at the bundle root, not the referencing file - so `blocks/L01/blk-l01-s01.md`, never `./blk-l01-s01.md`). Same basename as the JSON, `.md` extension, same folder, is the convention.

```json
{
  "id": "blk-l02-s03",
  "type": "content-block@1",
  "markdownRef": "blocks/L02/blk-l02-s03.md",
  "authoring": { "status": "ai-draft", "flags": [], "reviewedAt": null }
}
```
```
<!-- blocks/L02/blk-l02-s03.md -->
A right triangle's two legs form the sides of two smaller squares...
```

Notes for later authors and agents go in the `.md` as an HTML comment on its own lines, e.g. `<!-- AUTHOR NOTE: why this slide exists, what to keep -->`. It renders to nothing and is never a beat. Keep it short, no `$` maths inside, and never start it with `STEP`, `CUE:` or `KEY:` (engine markers). Put it at the end of the file.

The JSON counterpart is a `"_comment"` key: a plain string (not `{en}`, it is never shown), ignored by the engine and the validator. Put one right after `"type"` (what the item shows, when to copy it) and, on a multi-part item such as `math-workspace@1`, one per part right after `"shape"` (which fields matter and why). One or two sentences, ASCII only, never the answer in words a reviewer might mistake for the key. Every item in `courses/math-workspace-showcase/` is commented this way.

Inline `markdown: { "en": "..." }` / `prompt: { "en": "..." }` (or, on `poe-predict@1`, a bare `prompt: "..."` string) still works untouched and stays valid - existing content is not migrated - but it isn't what to reach for when writing something new. Save it for a genuinely trivial one-liner that isn't worth a separate file. Inline and ref are mutually exclusive on one block: never author both `"markdown": { "en": "..." }` and `"markdownRef": "..."` on the same file - pick one; inline wins at runtime if you accidentally leave both, but the validator FAILs it either way.

## Question explanations backed by real slides

`explanation` stays the short, always-shown one-line takeaway. For a hard question that needs a real worked solution, add `explanationSlide` instead of stuffing prose into a simulation (`AGENTS.md` rule 11). **Mandatory, not optional, on any question with `difficulty: "hard"` or `"olympiad"`** - the validator hard-FAILs a `hard`/`olympiad` question with no `explanationSlide` set. For `easy`/`medium` it stays optional, same as before.

```json
"explanation": { "en": "Work done is force times displacement in the force's own direction." },
"explanationSlide": {
  "presentation": "inline",
  "blocks": [
    { "blockRef": "explanations/L02/exp-q-l02-s01.json" }
  ]
}
```

The referenced files are ordinary `content-block@1` blocks under `explanations/L0N/` (not `blocks/L0N/` - that's what keeps them out of the lesson's own flow and progress count; nothing scans directories at runtime, so a file not referenced from a question's `explanationSlide` is simply unreachable). They get `markdownRef`/`image`/`simulation` for free, same as any other block - this is the point: the explanation gets prose *and* a visual aid, without the simulation itself ever having to explain anything. `presentation`: `"inline"` (default) shows them behind a disclosure in the feedback area; `"slide"` opens a full overlay - use it for a multi-block worked solution. Validate the question file the normal way; a dangling `explanationSlide.blocks[].blockRef` is a hard FAIL, and a referenced-only-from-a-question block is never reported as orphaned.

**Never reference an `mcq-single@2` option by letter/position in `explanation`/`hints`** ("option b", "the first choice") - `options[]` shuffles for display and the UI shows no letter. Describe the option's content instead, or use its own `feedback` field (id-keyed, shuffle-safe). See `docs/question-bank-generation.md` section 3.2. (`assertion-reason@1` is exempt - never shuffled.)

=== FILE: docs/copyright-and-sourcing.md (part) ===
# Copyright & Originality - Content Authoring

Applies to every file you write.

## Text

Chapter source (`.txt`/`.pdf`) is reference material only - what concept to teach, what examples/numbers to use, never text to reproduce. Every `markdown`/`prompt`/`stem`/`explanation` field is your own synthesis, in your own structure. Sentence-by-sentence paraphrasing is not synthesis - restructure around the pedagogical shape (POE, worked example) rather than the textbook's paragraph order.

**Author's own material** (`bundle.json` `"sourceOwned": true`, set by the operator when the source is the course author's own slides or notes): close paraphrase is allowed, and the author's terms, definitions, examples and wording may be kept. Still restructure for the slide shape (POE, beats). Anything inside it the author did not create (a published figure, a dataset, a quoted paper) is third-party: cite it (author, year, title, table or figure, licence) in `FIGURES.md` or the log, and redraw figures as below. Without the flag, treat every source as third-party.

## Diagrams and images

Never extract/redistribute a textbook's own illustrations. Generate a new, original SVG/description, or source an openly-licensed equivalent (e.g. CC-BY Wikimedia Commons) and record its source/license.

This also applies to `FIGURES.md` (`AGENTS.md` rule 8): its entries are your own description of a figure's layout/content, in your own words, for later stages to work from - never a cropped image, a copied caption, or another reproduction of the source page.

Real places and events (geography, disasters): a real, licence-recorded photo (source URL, author, licence in `media/*.source.md` or the log); never a generated "photo" of a real event. Generated illustrations only for concepts.

Maps: India's border only from the Survey of India layer (`simulations-kit/vendor/geo/SOURCES.md`); an image of a map of India must match Survey of India maps too - do not use a third-party map image unless its source says so.

=== BUNDLE INFO ===
bundle bank2-maths, sha256 cd63fe2805172b58. GENERATED by tools/staged-generation/build-bundles.mjs from:
- START-HERE.md (part: -"0. Multi-part" -"1. Open your brief" -"4. Tools" -"Quota keys") (6499 chars)
- briefs/bank2-questions.md (8410 chars)
- AGENTS.md (part: -"Before you write anything" -"What you don" -"Hard rules" items 6,7,8,10,11,12,13,14,15,16,17,18) (3537 chars)
- packs/subject/mathematics/CARD.md (part: -"Mathematics" items 3,5,6,7) (7744 chars)
- docs/question-bank-generation.md (part: -"Run a bank" -"1. Source" -"2. Plan" -"5. Assemble" -"6. Validate" -"7. Export" -"8. Shared" -"9. English" +"2.1 Stay" +"2.5 Olympiad" +"5.1 Practice" -"`semantic-descriptive@1` in a bank") (19482 chars)
- docs/voice-and-tone.md (part: -"Terse (avoid)" -"Warm (aim for)" -"Character speech" -"Audio narration" -"Rules" items 6,7) (6772 chars)
- docs/pedagogy.md :: "Make hard words" "Questions test understanding" (948 chars)
- .agents/skills/content-authoring/SKILL.md (part: -"Directory layout" -"Valid content types" -"Attaching a static image" -"Simulations that advance" -"When you need something" -"Self-check" -"Question banks (`question-bank@1`)" +"Question types" -"`assertion-reason@1`" -"`semantic-descriptive@1`" -"`semantic-descriptive@2`" -"`comprehension-set@1`" -"`fill-blank@2`" -"`error-correction@1`") (9514 chars)
- docs/copyright-and-sourcing.md (part: -"`comprehension-set@1` passages" -"Verification pipeline") (2006 chars)
Do not edit: change the sources and rebuild. Everything above is the full text of those sources ("part": the sections and items listed here are cut, as your stage does not need them; a step that names one says how to fetch it); do not open them again.
