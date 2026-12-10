# Thinking layer for lessons (forks, detours, asks, compression)

Terse. All fields are optional and additive. A lesson with none of them plays as before. Engine: spine + bounded detours in linear mode (flow mode is frozen: never author `flow`/`flowStart`).

## Spine and detours

- The spine is `lesson.blocks[]`. It must read alone: a blind read of the spine makes sense with every detour removed. Never write "as you saw" in the spine about detour content (prose-lint flags it).
- A detour is its own file `detours/<id>.json`: `{ "id", "type": "detour@1", "kind": "refute|whatif|deepen|remedy", "blocks": [ ... ] }`. 1-4 blocks (blockRef or inline). No fork inside a detour. A detour may not introduce a term or formula the spine needs later. It always rejoins. Approve detours and explanation slides with their lesson: a non-preview install skips ai-draft ones silently.
- Caps per lesson: 2 graded forks (learner chips on top of that are fine), one spine "what if" (a graded fork or a predict, not only chips), 1-2 refutations.

## Fork (on a spine entry)

```
{ "blockRef": "questions/L05/q09.json",
  "fork": { "on": "value", "paths": { "1320": "detours/L05-d-committee-overcount.json", "default": null }, "rejoin": "retry" } }
```
- `on`: `option` (chosen option id) | `value` (typed answer, 1320 = 1320.0) | `correct` (`"false"` / `"true"`) | `confidence` | `mistake` (maths mistakeId) | `idea` (wrong-idea anchor id) | `misconception` (option tag) | `held` (the answer's misconception / mistake id, only when the learner's record says held or testing; see Misconception record) | `choice` (learner chips).
- `unless: "retired"` (optional): the detour fires only while the signal's id is not retired for this learner. Use it on remedy / refute detours for a tagged wrong idea.
- A graded fork needs a `default` key (null = stay on the spine). It fires once per learner per lesson, on the Next after the feedback.
- Graded forks work on any graded question and on `poe-predict@1` (fires on Submit; `option`, `correct`, `misconception`, `confidence`). With `deferVerdict`, the detour runs before the reveal slide; prefer `rejoin: retry` or fork the later MCQ.
- `rejoin`: `retry` (back to the fork slide, fresh attempt) | `next` (default).
- `choice` forks: `paths` maps chip id -> detour file, `labels` maps chip id -> `{ "en": "What if ...?" }`. Chips show on the slide's last beat; optional, never held by narration. The one spine "what if" is a graded predict, not a chip.
- Feedback on a forked item never promises a detour or "the next slides" (half the learners are the control arm; WARN `fork-promise`). On a retry fork it never names the right idea.
- `rejoin: retry` only on a type that holds its key during the retry: mcq-single@2, statement-judgment, sequence-order, match-categorize, numeric-value, math-workspace (WARN `retry-unheld`). Detour MCQs get `reasons` too.
- Refutation detour (`kind: refute`) after a confident wrong answer: "Suppose you are right. Then this follows. Check it." Seed it from the distractor `feedback`. A detour never awards XP.

## Ask beats (in a content-block)

`asks`: 1-3 per explaining slide, stop when one repeats the slide; each `{ ask, options[{id,text,reply,tag?}], then: "next|same" }`. One reply per option, no sub-trees. The learner answering is the gain, not the tree. Replies come from distractor feedback and misconception tags. The beat's markdown holds the question only (narration speaks only the question). Recall a past answer in prose with `{{recall:<blockId>}}` or `{{recall:<blockId>|fallback}}` (answers are kept by block id; works for predicts and questions; same lesson only, lost on resume: always give a fallback).
- An ask or its reply never answers a later item. Keep glossed words out of option text (a tap opens the glossary).
- Perspective pair (SST): beat 0 frames the choice (an ask cannot sit before beat 0), one side per beat, a 4-5 tap agree ask before and after, never scored. Draw both sides with equal care.
- `options`: 2-5 (a 5-tap agreement scale is fine). `after`: any beat, mid-slide too. An ask is not a picture beat: the scene and Focus stay on the beat before it, and later beats keep their numbers (a scene hears `onBeatChange(beat, count)` with asks left out). Old scenes that light parts during an ask (`BEAT_MAPS` keyed by the count with asks, or `static ASK_BEATS = true`) keep the raw step.

## Compression

Spine entry: `"compressible": true, "challenge": "questions/L04/qc1.json"`. When the module entry check was passed, the slide is replaced by its challenge; a failed challenge brings the slide back. `"core": true` never compresses. Never compress a slide that introduces a term the next slide uses.

## Module check and arms

Module file: `"entryCheck": { "questions": ["questions/entry/e1.json", ...3], "compress": { "lessons/L02.json": ["<spine id>", ...] } }`. Questions are bank-style items (any question type); 3 is the norm, max 5. A compress id is a spine entry's `id` (else its `blockRef`) that is `compressible` with a `challenge` and not `core`.
- Start: goal chip ("New to this" / "Exam practice"), the check, "How many of the end check will you get?" (0..N). 2 of 3 or better compresses the listed slides; the goal never decides. The check hides hints: distractor feedback shows only on review, so never teach through it. After the lessons: the same questions again, then "Did your plan work?" built from the learner's own events (never shown without data).
- A forked wrong answer gets the detour for about half the forks per learner (seeded), plain feedback on the rest; the arm is logged, the learner sees nothing of it. A learner-chosen chip is never randomised. Do not author around it: write every fork as if it will fire.
- Parents see delayed accuracy by arm, entry vs end, and guess vs result (local only).

## Chapter check (2-minute check)

After every lesson of the module is done, the module page and the last lesson's end screen offer a 2-minute check: 5 quick questions, each with "How sure?", answers shown only at the end. The app picks them from the chapter's banks and lesson questions: a type that asks "How sure?" (mcq-single@2 today), `estimatedTimeSec` <= 60 (may be missing only for mcq-single@2), not olympiad, not ai-draft; 2 easy, 2 medium, 1 hard, nearest level when short; different topics first; not the last 2 checks' questions. Fewer than 5 usable: no button.
Optional module field to fix the 5: `"chapterCheck": { "questions": ["questions/bank/q-07.json", ...5] }`. Exactly 5 different refs, asked in that order in every check. Use it only when the auto pick is weak. Check: validators/validate.mjs.
Pool: each chapter needs 1+ hard and 2+ medium quick mcq-single@2; lesson MCQs carry `topicId` (topic spread). `node tools/check-pool.mjs --bundle <id>`.

## Checks

- `node validators/flow-lint.mjs --bundle <id>` (also run by validate.mjs and check-all.mjs): fork-on, fork-unless, fork-default, fork-rejoin, fork-key (on correct: only true|false), fork-count (max 2), detour-missing, detour-shape (type, kind, 1-4 blocks), detour-fork, detour-orphan, core-compress, compress-shape, check-missing, check-compress (module entryCheck); WARN option-unknown, whatif-many, check-count, fork-promise, retry-unheld.
- Spine blind read: an agent reads the spine alone and checks it is coherent.
- Drive: walk the spine, then each detour once (N detours = N+1 runs), with shots. Drive every fork in the real app (`drive-module --detours`); unit tests missed value forks.
- Teaching read: a reviewer reads every probe, reply, reason, whatIf and lever as a learner. Lints catch none of the leaks. Build briefs paste `briefs/orchestration/known-faults-thinking-layer.md`.

## Fun components (Q-135a S4)

Engine pieces, all derived from `calibrationEvents`; nothing new to author except what is listed. No XP, no timers, no sound. Collections are the reward.
- **Stake chip** (`<stake-chip>`): pebble / stone / boulder (plain look: 1-3 pins). It is the one confidence chip; the host writes `confidence` events. A wrong stone or boulder drops a **surprise card**; it cracks only on a right re-ask at 2 and 7 days (practice, dashboard, never mid-lesson). Authors do nothing.
- **Compass** (profile view): needle from the last 20 stakes. Authors do nothing.
- **Route map**: one stop per lesson; the entry check is the scout; a compressed slide is a shortcut guarded by its `challenge` (the gate). A missed gate re-opens the long road, no shame text. The end report is the replay. Authors do nothing beyond `entryCheck.compress`.
- **Tool belt** (authored): module or lesson field `tools: [{ "id": "order", "label": {"en": "Order matters?"}, "asks": {"en": "Does the order change the answer?"} }]`, 2-5 tools, one per problem type. A plan step asks "which tool?"; the prompt fades on right picks (2 right = hint only, 4 right = "You know these well"), a wrong pick brings it back. The learner sees "Ask yourself" before each tool's question, a first-use line, and after a pick which tool fits. So write `label` as a short tool or problem-type name, and `asks` as a yes/no question the learner can ask of the problem.
- **Teach Quill** (authored chain, one per module at most): `{ "id", "links": [{ "id", "text": {"en"} }], "quiz": [3 x { "id", "question": {"en"}, "needs": [link ids], "right": {"en"}, "wrong": {"en"} }] }`. The learner builds the chain; Quill takes the quiz using only those links and fails an item whose `needs` is not all present. Each `wrong` must be what a learner with that gap would believe (a misconception, not nonsense). 3 quiz items, `needs` 1-3 links each, every id a real link.
- Chains and tools are checked by `core/metacog/teachQuill.js` lintChain() (thinking-lint `teach-chain`, `teach-quiz-count`).

## Maths thinking layer (Q-135b)

All on `math-workspace@1`, additive and opt-in, never in assess/test scoring, no XP. Field details: engine `docs/math-workspace/CONTRACTS.md`; checks: `node validators/mw-lint.mjs`.
- **mistakeId**: every `mistakes[]` entry carries an id from `docs/math-mistakes.json` (provisional list). Route forks read it (`on: mistake`). Missing id = WARN, unknown id = FAIL.
- **Confidence (M3)**: item `confidence: true` -> stake chip before the check. Put it on about 1 item in 3, not every item.
- **Find your error (M5)**: item `findError: true`; on a wrong final the learner taps the first wrong line.
- **Lie detector**: step-chain part `scrubber: true | { var, range, step, at }`; practice/coach only.
- **Parameterised item**: `params`, `derive`, `constraints`, `{{a}}` in text. Keep ranges loose enough that 50 samples all pass mw-lint. Never a fixed answer in text.
- **Turn (predict, then knob)**: item `turn { param, to, ask, options[{ id, label, when }], visual }`; exactly one option true at the target.
- **Build puzzle**: part `construct { fields, predicates, twist? }`; no answer key; at least one build meets every predicate.
- **Estimate (M2)**: item `estimate { kind: sign|size|range, target }`; about 1 item in 3 with M1/M3; never scored. Works on `math-workspace@1` and on `numeric-value@1` (same fields; above the answer; not shown in a test).
- **Plan**: item `plan { tools, need }` (tool belt, 2-5 problem types); fades 3 taps -> 1 -> none by itself. Works on `math-workspace@1` and on `numeric-value@1` (same fields; the belt sits above the answer; not shown in a test). Lint: mw-lint plan-shape.
- **Self-check (M4)**: item `selfCheck: true`; fades from the learner's own record.
- **Reason chips**: step-chain `reasons` at every key step (squaring, dividing by a variable, dropping a root, cross-multiplying, a log rule); scored apart, never lower the step mark. `leadsTo` (1-2 lines + the contradiction) on wrong `moves`.
- **Bug hunt**: part `bug-hunt { lines, bad, why, nameOptions?, fix? }`; authored slips only, one slip per item.
- **Worksheet table**: part `table { cols: [{ id, label }], rows: [{ id, label, cells: { <colId>: "given" | { answer, check? } } }] }`. A cell with `answer` is typed by the learner (slot id `<rowId>.<colId>`); a plain string is given. At least one blank cell, not all blank. For frequency, tally, class-interval and cumulative tables.
- **What-if grid (P-085)**: item `turn.grid { id?, ask?, numbers?: [params], pick?: "learner"|"author", confidence?: false, levers: [1-6 x { id, label, set: { <param>: number | "expr in the old params" }, why?, misconceptions?: [{ output, misconception }] }], outputs: [1-3 x { id (a param or derive), label, kind?: "number"|"category", unit?, tol?, options?: [{ id, label, value }] }] }` instead of `turn.param/to/options`. The learner picks a change, calls each output up / down / same (category: same / changes, then the new value), stakes, then sees old -> new. List functions for derives: `sum mean median mode range wmean(v1,w1,...) share(x,a,b,...) if(c,a,b)`; `mode` with no unique mode is NaN (mw-lint WARN `mode-none`). Logs `whatif` rows; a confident miss is a Surprise card. Lint: mw-lint `whatif-*` (FAIL params / outputs the item does not have; WARN `whatif-dead`: a lever that changes nothing on every draw).
- **Step plan (P-085)**: step-chain part `modelSteps: [{ id, label }]` (one per modelSolution line, same order), `orderGroups?: [[ids that may swap, side by side]]`, `stepPlan: true | { decoys?: [max 2 x { id, label }], orderAsk?: {en} }`. Before the chain the learner orders the step cards; a wrong order gets orderAsk (else "Which step needs a number you do not have yet?") and one retry, then the right plan shows. No tool belt with it. Fades: 2 right first tries in a row -> labels only, 4 -> off, a miss -> back on. Write orderAsk about the step that needs a missing number.
- **Completion (P-085)**: step-chain part `complete: { fade: "backward" }` (3+ model lines). Round 1 works every line but the last; each right round leaves one more line from the end to the learner; a miss steps back once. It sets the worked lines itself (no given / prefill). Lesson and practice only; a test runs the part as written.
- **Caps**: at most two thinking features per item (plan, estimate, selfCheck, confidence, findError, turn, scrubber, stepPlan; a turn.grid is the turn's one feature, completion does not count); reasons and move choices count as light and do not take a place. assess/test items stay sober (plan, estimate, selfCheck, reasons not shown). mw-lint WARNs `thinking-load` (more than two) and `reason-many` (two reasons on one step, or more reasons than model steps).

## Science and SST thinking layer (Q-135c)

Additive, opt-in fields on current versions. No XP; ratings, reasons and recall never change the score. Checks: `node validators/thinking-lint.mjs` (also run by validate.mjs). Misconception ids: `docs/misconceptions-science.json`, `docs/misconceptions-sst.json` (provisional; each id has a museum `card { title, killedBy }`).

**mcq-single@2**
- `confidence: true`: stake chip before Check (optional tap). About 1 item in 3.
- `recall: "commit"`: options hidden until "I have one"; after the verdict "Was yours among them?". Stake (if on) is asked after recall, before options.
- `options[].misconception`: an id from the lists. A wrong pick sends signal `misconception` (fork `on: misconception`).
- `options[].probe: {"en"}`: a wrong first pick gets this question, not the verdict, then one retry. First try scores. A probe is a question, never the key (WARN `probe-has-key`).
- `options[].whatIf: { "text": {"en"}, "world"?: "<worldId>" }`: "suppose your answer were true", shown with the verdict; `world` sets the companion sim's world (sim WORLDS). It reasons only from evidence the lesson taught.
- Order: probe, retry, then whatIf or feedback. Never probe and whatIf on one option; neither on the correct option.
- `reasons: [{ "id", "text": {"en"}, "feedback"?: {"en"} }]` + `correctReasonId`: after a right answer, "Prove it". Right reason = proved stamp, wrong = lucky stamp + that feedback. Each wrong reason is a belief learners hold (no jokes); vary the right reason's place (WARN `reason-key-first`). Reasons take no tag.
- Assess/test: only `confidence` and `reasons` run (reasons as a second pick before submit).
- Auto daily/weekly practice: `confidence`, `reasons` (as in a test), `probe` and `whatIf` run. The trail's verdict waits for the probe retry; the first pick scores. Not in tests, checks, parent-built practice or surprise runs. `recall` and Prove it stay lesson only.

**poe-predict@1**: `confidence`, `options[].misconception`, `reasons` + `correctReasonId` (asked after the prediction, before the observe: no reason may state the result). POE + reason is the classic two-tier.

**sequence-order@1**
- `decoys: [{ "id", "text": {"en"} }]`: cards that do not belong; the learner sets them aside. A decoy is false or irrelevant in every reading; no tag (FAIL `tag-inert`). Right = kept order is `correctOrder` and every decoy is out.
- `rateBefore` / `rateAfter: {"en"}`: 5-tap "how well can you explain this?". A drop is shown as normal. Never scored.
- `cardBeat: { "<itemId>": <beat, a whole number from 0> }`: moving that card seeks the item's own companion sim (`simulation.src`, role setup) to the beat. The scene must be SEEKABLE (WARN `cardbeat-not-seekable`).
- `teach: { "ask"?, "prompt"?, "quiz": [1+ x (3 recommended, lint WARN otherwise) { "id", "question", "needs": [itemIds], "inOrder"?: true, "right", "wrong", "missingNote"?, "orderNote"? }] }`: teach Quill with the sequence as the chain. `inOrder` items fail when the needed links are the wrong way round.

**semantic-descriptive@2** (not @1: move a descriptive item to @2 to use these)
- `rubric[].kind`: science `definition | cause | effect | mechanism | example | equation`; SST `point | example | cause | consequence | perspective`. Shown on the self-mark rows; feeds the "pattern over time" line ("you leave out the effect 6 of 8 times").
- `selfMark: true` (lesson only): the learner marks each point Covered / Partly / Missed and taps the sentence that earns it, then the machine "second marker" marks. Calibration line "You gave 3/3, the second marker found 2/3"; disagreement is normal; "Check with teacher". Never scored.
- `rubric[].wrongIdeas: [{ "id", "anchors": [2-4 short wrong-idea sentences], "probe", "tag"?: "<misconception id>", "threshold"? }]` (2-4 per point): a matched anchor picks that probe, sends signal `idea` (fork `on: idea`) and `misconception` when tagged.
- `rubric[].probes: { "missing"?: probe | [probe], "partial"?: probe | [probe] }`: generic probes for the point's verdict. A retry gets the next one. Always author `partial`: MiniLM seldom scores an untouched point below 0.40, so `missing` fires rarely.
- probe = `{ "kind": "ask", "text" }` (a Socratic question; the learner adds to the answer) | `{ "kind": "whatIf", "text", "expected": [anchors], "right"?, "wrong"? }` (one more sentence, matched to `expected`) | `{ "kind": "contrast", "text"?, "samples": [{ "text", "earns": true }, { "text", "earns": false }], "why" }` (tap which earns the mark).
- Probe order: wrong idea (or a fired mustNot rule) > verdict probe > self-mark vs machine ("show me the sentence" / "look again at sentence N") > the point's own hint. At most 2 per grading. A `perspective` point missed with no probe gets "Who else is affected?".
- `samples: [<= 3 x { "id", "by"?, "name"?: {"en"}, "avatar"?, "text": {"en"}, "marks": { "<pointId>": "covered|partial|missed" }, "note"?: {"en"} }]` (lesson only): examiner mode before writing: mark the cast's answers (Kabir rushes and skips the why; the topper uses big words, wrong idea). Mark every point. Tap marking only, never scored.
- `formatChecks[]` `"mustNot": true`: passes when the pattern does NOT match. With `"point": "<pointId>"` it is a content rule for negation or direction ("does not protect", "PE to KE"): a match caps that point at Partly (scored, also in tests) and fires its optional `"probe": {"en"}`. Test each pattern on the model answer and on negated sentences (WARN `mustnot-model`).
- `thresholds.wrongIdea` (default 0.72; a wrong idea must also score above the point's own match) and `thresholds.whatIf { high, low }` (default 0.6 / 0.45): set one value per bank, on every item. Check with `tests/descriptive-preview.html?src=<item>`: it shows which probe fires for each sample answer and anchor.
- Assess/test: none of the above runs except `mustNot` scoring.

Right options hold only what the learner has seen and are not the longest (WARN `key-longest`).

**Caps**: probe/whatIf on the 1-2 most tempting distractors only, from their existing `feedback`; `reasons` ("Prove it") on about half of a lesson's MCQs, and on every MCQ with a tempting distractor (an option with probe, whatIf or misconception); one `teach` chain per module; at most 2 forks per lesson. Descriptive: `wrongIdeas` on the 1-2 points where a wrong idea is common (from POE misconception tags); `samples` on at most 1 descriptive item per lesson; `selfMark` on most lesson descriptive items, never on writing-skill (format) items.

## Sim worlds and predict-grid (Q-135c S3)

**Scene WORLDS** (scene code; contract in `simulations-kit/src/simulations/base/SceneWorlds.js`)
- `static WORLDS = { "<id>": { label: {"en"}, params: { "<param>": value } } }`, 2+ worlds. A world is a preset of parameters the scene already draws, never new art.
- A param that is a CONTROLS id is sent through `onControlChange` as the host sends it. Any other key goes to `applyWorldParams(rest, id)`, which the scene writes (DOM/SVG scenes with inline controls: set those controls there).
- Base gives `setWorld(id)`, `currentWorld()`, `worldValues()` (CONTROLS values; override and spread `super.worldValues()` to add counts a goal reads). Emits `sim:world`.
- `node tools/sim-test/worlds-audit.mjs --bundle <id>`: per scene has-worlds / can-carry (has value controls) / inline (needs applyWorldParams) / illustration (no params: no worlds); FAIL on a world id in content that the scene does not declare.

**content-block@1 `simulation`**
- `world: "<id>"`: start the scene in this world.
- `worlds: true | ["<id>", ...]`: the world lever (switch + turn transition). Use where the slide compares models or asks "what if".
- `breakIt: [{ "id", "goal": {"en"}, "world"?: "<start id>", "when": { "<param>": value | {"min","max"} | {"in": [..]} | {"not": v} }, "done"?: {"en"} }]`: "make a world where..." goals. Met when every `when` key matches `worldValues()` after a learner move. Never gates Next, no XP. Logs `break-it`. The goal must need the causal idea (a knob a guesser would not try first).

**mcq-single@2**: `options[].whatIf.world` and `options[].probe.world` add "See that world" / "Try it in the sim" on the companion sim. A probe world needs `simulation.role: "setup"` (the sim must be on screen before the verdict).

**predict-grid@1** (new question type)
- `{ "type": "predict-grid@1", "id", "stem", "columns": [2-4 x { "id", "label", "world"?, "cast"?, "note"? }], "rows": [1-6 x { "id", "text", "outcomes"?: [ids] }], "outcomes": [2-5 x { "id", "text" }], "answers": { "<col>": { "<row>": "<outcome>" } }, "observed"?: { "<row>": "<outcome>" }, "confidence"?: true, "reveal"?: "worlds|cells", "skin"?: "table|showdown", "explain"?: { "<col>": {"en"} }, "simulation"? }`
- Columns are models, rules or stakeholders (no `misconception` on a column: FAIL `tag-inert`); rows are observations or events; `answers` = what each column predicts (the key). The learner fills every cell; score = right cells / all cells.
- `reveal: "worlds"`: each column's world plays in the companion sim, then its cells mark. `skin: "showdown"` (needs `observed`): rounds per row, models that called it win; the learner is the referee. `cast`: a SimFigure role for the column's figure. Plain look shows a table.
- `showdownCopy: "models|worlds"` (default models): `worlds` when each column is a world with its own real result (rule worlds) and `observed` is the goal; copy reads "Who called each world?", "In this world: ...", "Reached it!". Keep `models` when one result is true for all (FOIL).
- `confidence: true`: one stake per column. Assess: cells + stakes only.

**What-if grid on a block (P-085)**: content-block@1, shown at the block's last beat, lesson only.
- `simulation.whatIf: { ...grid, params?: { <param>: value } }`: truth from the scene's pure `static outcome(params)` (simulation-authoring.md 4.8). The before state is the scene's CONTROLS values, then `simulation.world`'s params, then `params`. A lever may `set` params and / or name a `world`. After the reveal the scene shows the changed world; Before / After chips switch it. The scene must draw every param a lever changes (simulation-authoring.md 4.8 traps).
- `whatIf: { ...grid, params: { <name>: number }, derive?: { <name>: "expr" } }`: no sim; truth from params + derive, like `turn.grid`.
- Grid fields as in the maths section (levers, outputs, pick, confidence, numbers is maths only). Lint: thinking-lint (shape, misconception ids, outcome purity, unknown params / outputs); `tools/sim-test/worlds-audit.mjs` lists scenes with `outcome` and the ones that could take one.
- **Cap: at most 1 what-if grid in a lesson spine** (maths `turn.grid` + block grids together). Use it where "what changes if..." is the idea of the lesson.
- Place it after the item that asks the same case (or drop that lever); only ideas taught before it. A lever label names the change, never the result; its `why` holds only for the values shown. `outcome()` rounds as the slide text rounds. Never put the only pointer at the top of the frame (sticky header at 390). Aria follows the current world.

**Caps**: one break-it per world (lint); a world lever on at most 1-2 slides per lesson; one showdown per lesson where models really compete; predict-grid where a contrast of 2-4 models or rules is the point of the lesson (flagship slides, not routine checks).

## Museum of retired theories (Q-135c S4)

- A wrong first pick of a tagged option (`options[].misconception` on mcq-single@2 / poe-predict@1) puts that theory on trial. The learner earns its card only by a right practice re-ask of the same question 2+ days later; a right answer the same day earns nothing. No XP.
- Cards come from an optional bundle-root `misconceptions.json`, same shape as `docs/misconceptions-*.json`: `{ "ids": [{ "id", "en", "card": { "title", "killedBy", "who"? } }] }`. Copy each id the course tags, kit ids too (the card lives only here); thinking-lint WARN an id found only here, FAIL an id in no list. No file = no museum.
- `card.who` ("J. J. Thomson, 1904") shelves the card on the scientists' shelf, shown from the start. Add `who` only where a named scientist really held the idea; at most 3-4 per course.
- The course dashboard shows the museum card once the learner has a theory on trial, or the bundle has scientists' cards.
- `killedBy` = the evidence that retired the idea, one sentence, the course's own words.

## Misconception record (P-086)

One belief state per learner x id, across items, item types and subjects. Engine: `core/metacog/misconceptions.js`, computed from the learner's own events (nothing new to store). Ids: `misconceptions-science.json`, `misconceptions-sst.json`, `math-mistakes.json`.

Tag rules
- Every distractor whose `feedback` names a wrong idea carries its id: `options[].misconception` (mcq-single@2, poe-predict@1), `wrongIdeas[].tag` (semantic-descriptive@2), `mistakes[].mistakeId` (math-workspace@1). A bug-hunt part's `mistakeId` counts too.
- What-if grids: tag lever x output (`misconception` on the output a wrong prediction shows), not the whole grid.
- Kit id first. None fits: a bundle id in `misconceptions.json` with `id, topic, en, example, card` (WARN `misconception-local`); list it in GENERATION-LOG.md for the kit list. No free-text ids.
- The tag names the option's exact belief, not its topic; else leave it untagged. Tag every tempting trap. No one id on most of a module's items.
- Ignored spots (never tag; FAIL `tag-inert`): predict-grid columns, sequence decoys, match chips. Not counted toward held: asks, entry-check items, reasons.
- At least 1 id per lesson on its MCQ / POE items (maths: mistakeIds count). Tag each id on 2+ scored spine items in a module (plan ids per module, not per lesson): one item cannot make an idea "held" (only a confident miss can). "Same slip again" needs 3+.

States (what they mean)
- suspected: one wrong pick, low stakes. Noise until it repeats.
- held: wrong on 2+ different items, or one confident (stone / boulder) miss.
- testing: right on an item that tests it since the last miss, or a re-ask is due.
- retired: right on the same question 2+ days later (the museum rule). A new wrong pick sends it back to held; that is shown, not hidden.

What the learner and parent see
- Course page: "Ideas I am testing" card beside the museum: on trial / being tested / retired counts and the next re-ask. Plain look: "Ideas under review".
- Practice: one question a day per held idea (high) or testing idea (normal+); maths mistakeIds count.
- Maths: after a tagged miss whose id has 3+ questions, one line under the slide: "Same slip again: <en label>. That is 5 of 8 questions so far." Write `en` so it reads after "Same slip again:".
- Parent: "Ideas being worked on": per subject, held / testing / retired, held vs retired by week, the top 3 held ideas by their `en` label. No ids on screen.
- Checks: thinking-lint (module) WARN `misconception-sparse`, `misconception-one-item`, `idea-unknown`; `--coverage` prints the per-id item table.

## evidence-board@1 (Q-135c S4)

- `{ "type": "evidence-board@1", "id", "claim": {"en"}, "skin"?: "case|council", "cards": [3-8 x { "id", "text", "source"? }], "answers": { "<card>": "support|against|irrelevant" }, "reasons"?: [2-4 x { "id", "text" }], "correctReasonId"?, "pivot"?: { "cards": [load-bearing ids], "feedback"? }, "stakeholders"?: [2-4 x { "id", "name", "line", "cast"? }], "vote"?: true, "confidence"?: true, "shuffle"?: false, "explain"?, "feedback"? }`
- The learner sorts each card into Supports / Against / Not relevant, then picks the reasoning that links the evidence to the claim. Score = right cards (+ reason) / total.
- `pivot`: after Check, "Which card, if false, would change your mind?" The learner pulls a card; a load-bearing one collapses the case, another only wobbles it. Lesson: a probe, never scored. Test: asked before submit and scored.
- `skin: "case"` (science, default): a detective's corkboard. `skin: "council"` (SST): a hearing. Each stakeholder speaks one line (`cast` = a SimFigure role). With `vote: true` the learner votes 1-5 on the claim before and after; the vote is never scored.
- Cards: real evidence in the course's own words (an experiment, a reading, a record), each with a `source`. At least 1 irrelevant card that sounds on-topic, and at least 1 Against card where the topic has one. The claim must be decidable from the cards.
- Caps: at most 1 per lesson, on the lesson's central claim. Checks: thinking-lint `board-*` (engine boardProblems).

## Decision problems (decision-problem@1, P-125)

- For a hard numerical (maths or science) with 1-5 decision points and tempting wrong methods (CBSE common errors). At most one per lesson, after the worked slides, intro block before it. Recipe: briefs/decision-problem.md; example: examples/decision-problem/. The learner picks a method at each step, sees what it gives in the scene, may go back and try another, then types the final values. It marks method and answer like a 3-mark CBSE question. A question type (not a block); attach one scene with `simulation.src`.
- Shape (the engine's decisionPath.js documents every field):

```json
{ "type": "decision-problem@1", "id": "q-l05-p01", "title": {"en": "..."}, "stem": {"en": "... {{p.m}} kg ..."},
  "params": { "m": 2, "h": 5 }, "simulation": { "src": "simulations/L05/SkateProblemScene.js" },
  "steps": [ { "id": "s1", "ask": {"en": "..."}, "story": {"en": "..."}, "options": [
      { "id": "energy", "method": "energy", "kind": "right", "label": {"en": "..."}, "result": {"en": "... {{truth.vBottom}} m/s"},
        "work": [ {"en": "$mgh = {{p.m}} \\times {{p.g}} \\times {{p.h}} = {{truth.U0}}\\,\\text{J}$"}, {"en": "..."}, {"en": "..."} ] },
      { "id": "freefall", "method": "freefall", "kind": "trap", "misconception": "<kit id>", "methodMark": true,
        "proveWith": { "fs": 4 }, "label": {"en": "..."}, "result": {"en": "{{claim.vBottom}} ..."},
        "contradiction": {"en": "... {{w.fs}} ... {{wtruth.vBottom}} vs {{wclaim.vBottom}}"} },
      { "id": "fma", "method": "fma", "kind": "dead", "label": {"en": "..."}, "contradiction": {"en": "..."} } ] } ],
  "final": { "ecf": true, "units": ["m/s", "m"], "params": { "h": 7.2 }, "stem": {"en": "New numbers: ... {{p.h}} m ..."},
    "parts": [ { "id": "a", "step": "s1", "of": "vBottom", "unit": "m/s", "tol": 0.05, "label": {"en": "(a) ..."},
      "hints": [ {"en": "..."} ], "work": [ {"en": "... {{truth.vBottom}} ..."}, {"en": "..."}, {"en": "..."} ] } ] },
  "whatIf": { "levers": [ { "id": "f", "param": "f", "values": [0, 8, 16], "unit": "N", "label": {"en": "..."} } ], "rows": ["vBottom"] },
  "method": {"en": "..."}, "explanation": {"en": "..."} }
```

- Stem shape (P-152, option 1): scene in 1-2 sentences, then one given per line "- label: {{p.x}} unit" (one slot per line), then one assumption line, then a "> **Symbols:** $L$ length, ..." note only if symbols are defined. No "Find (a) ..." in the stem: the plugin draws Find from `final.parts[].label` (tick per solved part), so each label holds the whole ask (quantity, condition, unit). `final.stem` = one change line + the same givens list with the new slots, no Find. Filled numbers show as chips; new ones in the final stem are marked.
- Optional fields (option 3): `given: [{ param | value, label, unit? }]`, `assume`, `symbols: [{ sym, meaning }]`; the stem is then the scene only and the plugin draws Given, assumption, Find, Symbols (closed). `final.params` without `final.stem` redraws Given in the final world. Example `examples/decision-problem/questions/L07/q-l07-p02.json`.
- Labels: the move, never the insight or the error (WARN `label-words`). Stories: givens only (`dp-slot`).
- Per step: 2-4 options, exactly 1 `right`; `kind` is right, trap (a wrong method that gives a wrong or lucky number) or dead (a method that cannot be followed). `methodMark: true` on a trap: the first pick still earns the method half (a CBSE marker credits it); the misconception row is still logged. `proveWith`: a world where a lucky trap fails; required when the trap's claim equals the truth at the item params.
- Numbers: every learner-visible number is a slot filled from the scene, never typed: {{p.k}} givens, {{truth.k}} {{claim.k}} at the item params, {{w.k}} {{wtruth.k}} {{wclaim.k}} in the proveWith world. In final.stem / parts: {{p.k}} {{truth.k}} of the final world (params + final.params) only.
- Maths: write it as `$...$` LaTeX in every string (labels, ask, work, result, contradiction, final). The plugin renders it; screen readers get words.
- Worked lines (`work`, FAIL `dp-work`): right and trap 3+, dead 1+. The equation, the values put in, each step, the result: the same working a CBSE answer shows. `result` then says what the number means; `contradiction` explains where every number in it comes from.
- Ask a method question that finds the part: the right option's work must end at that part's value.
- Option order: vary where the right option sits (WARN `dp-right-position` when it is in the same place on every step).
- What-if opens only once every step is solved. It works every step again with the lever value: the right option's `work` in that world, changed numbers in the what-if colour, then "your problem -> what if" per part. So the right options' work must stay correct at every lever value. A line may carry `"when": "key"`, `"!key"` or `"!a & !b"` (outcome keys; shown only when that world's truth has / lacks the key) for cases a lever reaches: stops on the patch, goes over the top. Shown lines at the item params count for `dp-work`. A `null` part needs a `when` line saying why (the cell shows "?"). The scene redraws the whole what-if world; given world only dashed. `whatIf.rows`, `rowsPass1`, `otherOption`: linted, not shown.
- The answer uses fresh numbers (`final.params`, named in `final.stem`), so the learner applies the method, not copies a number. Each part: 0-3 `hints` (shown one at a time) and 3+ `work` lines (the worked answer, shown after marking with coaching that names the method a wrong number came from).
- The scene plays the learner's method (its own trolley and bars), with the true run outlined beside it when they differ. A teaching gate: walk every option and check that the scene and the sheet differ per option.
- Scene contract (SceneWorlds.js): `static METHODS = { <id>: { step } }`, `static PARAMS`, `static UNITS`; pure `static outcome(params)`: no method = the true world, `method` = what that method claims (same keys), `{ dead }` for a dead end, `from: { <key>: v }` runs later steps from the learner's value (ECF). `applyState(state)` with `{ params, upTo, run, compare, play }` is deterministic: the frame depends on the state only (drop `after()` handles, reset rides). `play: false` draws the settled frame at once. `busy()` stays true while a run plays and ends within 6 s. When settled call `emitState(this, stateKey(state))`. Never `celebrate()` from the scene: the plugin does it, at the optional `heroPoint()` `{ x, y }` (scene units) if declared.
- Scoring: per final part, method half (the first pick at that step in pass 1 was right, or a `methodMark` trap) plus answer half (within `tol`, right unit, ECF on by default). Only the first submitted final scores. score = marks / max; isCorrect only at full marks.
- Hero noun: optional item field `hero: { en }` (e.g. "skater"); default is the neutral "run". The watch line and tray use it; no noun is hard-coded in the plugin.
- Units: decisionPath.js `UNIT_FAMILIES` lists each family and its factors (length incl mm/um, area, volume incl L/mL, speed, time, mass, force, energy, power, money Rs, acceleration). Unitless part: unit `"none"` (no chip, no tap, never printed after the number; beside real units it shows as a "no unit" chip). A part with one chip needs no tap. Numbers under 0.1 print with 2 significant figures, else up to 2 decimals. A part's `units` is its chip list (default `final.units`). An equivalent unit (km/h for m/s) is scored right and shows a conversion line ("46.8 km/h is 13 m/s: right."). A unit from another family is wrong. WARN `dp-unit-family` fires on an explicit `part.units` that mixes families. Unit text renders as maths; screen readers get words.
- One what-if per lesson: a dp's own `whatIf` opens after its steps and is not a spine grid. thinking-lint `whatif-many` skips it, so plan one other what-if at most.
- `node tools/dp-dump.mjs --bundle <dir> --lesson <les-NN> --out <dir>`: every string filled at item, final, lever, proveWith worlds; .txt to read. FAIL dp lint, unfilled slot, NaN/null text, bad when key; WARN `label-words`, `null-part`. A default gate.
- Blind check: `node tools/blind-solve.mjs` supports decision-problem@1 (`show --out` writes a stripped copy (stem, Given, Find, steps; no kind, misconception, methodMark, proveWith, work, result, contradiction); `grade` scores a solver's picks).
- Lint (thinking-lint, run by validate.mjs): FAIL `dp-shape`, `dp-work`, `dp-step-unreachable`, `dp-right-count`, `dp-method`, `dp-outcome`, `dp-slot`, `dp-hand-number`, `dp-kind`, `dp-lever`, `dp-misconception`; WARN `dp-trap-silent`, `dp-many-steps`, `dp-no-whatif`, `dp-unit-family`. `dp-dump` WARNs `stem-long`, `stem-find`, `stem-symbols`, `stem-slot-prose` (check stem and final.stem). The scene rules need the scene to import headless; if not, one note says they were skipped. Scene gates: check-scene state-probe, worlds-audit state list. Recipe: briefs/decision-problem.md.

## Socratic episodes (`socratic-episode@1`, v0.3)

Use `socratic-episode@1` when a lesson concept has multiple competing mental models that benefit from pre-observation prediction + reason + confidence staking, reason-priority routing, live simulation experiments (`observe` with `static EPISODE_STATES`), and strict mastery-gated route-first interactive coaching on every post-observation check (`choice`, `order`, `multi`, `numeric`), backed by `skills.json` and 2-3 delayed Daily Practice bank items per skill.

- Full contract, schema, simulation rules, and multi-subject pattern matrix: `docs/socratic-episode.md`.
- Step-by-step recipe: `briefs/socratic-episode.md`. Known faults: `briefs/orchestration/known-faults-socratic-episode.md`.
- Runnable reference bundle & showcase: `examples/socratic-episode/`.
- Tools: `node tools/episode-dump.mjs --bundle <dir> --lesson <L0N> --out <dir>` (default gate in `tools/gates.mjs`) and `node tools/episode-verify.mjs --bundle <dir> --lesson <L0N> --out <dir>` (Playwright Classic + Focus + Coaching + Mobile/Theme verification).
