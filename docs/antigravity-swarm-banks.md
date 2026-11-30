# Several banks at once: Antigravity /swarm

One worker per module, all running together. Evidence: 3 banks (SST x2, maths x1)
ran 45-54 min side by side, 0 retries, 0 parked; about 3x faster wall clock than
one after another, NOT cheaper (about 2.4% of the weekly quota per module against
1.5-2.2% for a single-module run).

Use it for several small or medium modules when wall clock matters. For one
module, or when quota is the worry, use the single run (`question-bank-generation.md`,
"Run a bank").

## Owner steps
1. Per module: `courses/<m>/source/` holds the chapter PDF and its `.txt`, and
   `BANK-NOTES.md` names only those files (bundle-relative). Without them
   `orchestrate --bank` stops with `source-missing`.
2. Open the content repo in Antigravity. Terminal auto-run ON. Chat model
   **Neon**, effort **High**. Nothing else running. No kit-sync meanwhile.
3. Note the real weekly quota now (the figure the owner reads in the account,
   not the Gemini-family percentage `swarm models` prints).
4. **Type `/swarm` yourself.** Only a typed `/swarm <task>` starts a swarm; an
   agent told to "use /swarm" cannot. Paste one line (replace `<modules>`):

`/swarm Read docs/antigravity-swarm-banks.md, section "For the agent", and do the whole job for these modules, one worker each: <modules>. Close with --approve-by "<who>". Do not stop until REPORT.md is written.`

5. If quota ends, the chat pauses. After the refresh paste:
   `/swarm Resume the bank swarm: read build/scratch/bank-swarm/STATE.md and continue.`
6. When it ends, note the weekly quota again. Close nothing by hand: the workers
   close their own banks.

## For the agent
You are the swarm coordinator (Neon High). You split, supervise and report; you
write no question. Your job is done when `build/scratch/bank-swarm/REPORT.md`
exists and ends `SWARM COMPLETE` or `SWARM STOPPED <reason>`. Ask the owner
nothing: take the stated default. Work only in the named `courses/<m>/` folders
and `build/scratch/bank-swarm/`. No git, no pkill, no `--no-engine`.

1. Setup. Find the coauthor checkout, `export COAUTHOR_ENGINE=<it> COAUTHOR_ENGINE_DIR=<it>`
   (missing: `SWARM STOPPED no engine`). Per module read `BANK-NOTES.md` (size,
   olympiad, source) and check each named source file exists inside
   `courses/<m>/` (missing: `SWARM STOPPED no source <m>`). Create `STATE.md`
   there: per module status (not started / running / closed / stopped), worker,
   last `ORCH-STATUS` line; update it after every worker message.
2. Probe. `swarm add` one probe each on `gemini-4-hydrogen-high` and
   `gemini-4-neon-high`; log the model from `swarm status`, not the agent's own
   words. Hydrogen not reachable: `SWARM STOPPED no Hydrogen` (never run the
   writers on Neon quietly).
3. Workers: one per module, all at once, each `swarm add` on
   `gemini-4-hydrogen-high`, named `bank-<m>`, writing only in its bundle. Workers
   have no `invoke_subagent`: each adds its own helpers with `swarm add`, model
   pinned. Writers (B2): Hydrogen high. Verifiers (B2-verify, B4), plan (B1) and
   assemble (B3): Neon High, and never the agent that wrote those questions.
   Worker brief (replace `<m>`; keep the bracketed line for its subject):
   > You own the bank for `<m>`. From the repo root with COAUTHOR_ENGINE and
   > COAUTHOR_ENGINE_DIR set, run `node tools/staged-generation/orchestrate.mjs --harness antigravity --bundle <m> --bank --concurrency 2 --auto` and do what it prints, again and again, until its first line is `ORCH-STATUS: COMPLETE`, `STOPPED` or `PAUSED`. Dispatch each printed unit with `swarm add` (model pinned as above). Read `courses/<m>/BANK-NOTES.md` first.
   > Append to every unit prompt: "This bank is the module's practice pool, met in short daily walks after lessons. Never repeat or lightly reword a lesson question: change the setting, the quantity asked and the solution shape, with new numbers. Mostly easy and medium; hard about 10%, each with its explanation slide. Every item: 1-2 hints (a nudge, never the answer) and a short inline explanation. Every numeric-value item: wrongValues. Every wrong mcq option: feedback that names the slip. Science and SST mcq: tag a wrong option with a kit misconception id where one fits (1 in 4 items, or a log line saying none fits). math-workspace items: mistakes with mistakeId, and moves. Written answers about 10%. Plain short sentences for Indian students aged 12-16; Indian names and settings. Cite only pages of this chapter. [SST/science: no olympiad.] [MATHS: the olympiad count in BANK-NOTES, tagged test; solve with tools/blind-solve.mjs and the engine, never by hand.] No git."
   > A parked unit: report it, never approve it; at most ONE `--unpark`. The recover line the orchestrator may print is harmless; never touch simulations/ or scene design notes. On `ORCH-STATUS: COMPLETE` with nothing parked run `node tools/staged-generation/bank-close.mjs --bundle <m> --approve-by "<who the owner named>"`. NEVER `approve.mjs` on a bank. Gate 5 overlap: for each WARN that only shares a unit, term or constant add a log line `keep lesson-overlap <id>` (6-12 word reason); an item that copies a lesson example: reword it (new setting, quantity asked and solution shape, new numbers), update key, wrongValues, feedback, explanation, hints, and re-verify. The gate also reports `lesson-clone` (wording or equation like a lesson question; >= 0.80 fails): reword the same way, or log `keep lesson-clone <id> <lesson-id>` with a reason only when it is just a shared drill type. Rerun until `BANK-CLOSE: CLOSED`; any other failing gate: do not approve, report it. Then check `courses/<m>/manifest.json` `banks` is no longer `[]`.
   > Notes: `build/scratch/bank-swarm/<m>.md`, one line per helper: unit, model requested, model per `swarm status`. On the board post only short status lines (module, stage, ORCH line), never items or logs.
   If a worker pauses on quota: start no new worker, let the others finish and close, update STATE.md, report.
4. Checks after the workers (you; change no file). Per module: last 15 lines
   of bank-close, parked units, warnings, `manifest.json` banks, the B5 log
   section, the REV line says `bank=<m> | <who>`, not `all | operator`.
   Field counts by script over `questions/bank/*.json`: items without hints,
   numeric-value items without wrongValues, mcq items with a wrong option
   lacking feedback, items without inline explanation, hard or olympiad items
   without an explanation slide, misconception-tagged options (SST/science),
   math-workspace items without mistakes, mistakeId or moves. Verifier check:
   fixes per verifier batch; 0 fixes in 10 or more items is a warning sign. A
   Neon `@verifier` (not you) probes 10 random items per module (maths: all
   olympiad and math-workspace items): key correct, one best answer, `_src`
   quote real in the source text, not a lesson question, feedback names the slip.
5. `REPORT.md`: probe results; per module status, items, parked, verify fixes,
   subagents by model, retries, wall clock, bank-close result; swarm behaviour
   (concurrent workers, board problems, pauses, writes outside a bundle);
   field and probe counts; what you could not do. Last line `SWARM COMPLETE`.

## Model evidence
Subagents answer "undisclosed" or `effort 0.50` whatever they run on (the
harness injects that line). The evidence is the `swarm status` / transcript model
field. Record it per helper in `build/scratch/bank-swarm/<m>.md` (the run's
`courses/<m>/build/bank-run.json` counts units and agents, not models).
`invoke_subagent` `flash`/`pro` both landed on Hydrogen, never Neon: use
`swarm add` with the model name.

## If it goes wrong
| Seen | Do |
|---|---|
| Antigravity has no `/swarm` command | Stop. Use the single-module run, one module at a time. |
| Hydrogen not reachable | `SWARM STOPPED no Hydrogen`; do not run on Neon. |
| `source-missing` from orchestrate | Copy the chapter into `courses/<m>/source/` and fix BANK-NOTES `Source:` (see Owner steps 1). |
| Quota pause | After the refresh, paste the resume line (Owner steps 5). |
| Verifier fixed 0 in 10 or more items | Read the module's B4 report and the independent probe: in 2026-11-27 they caught what five Neon batches missed. Keep both. |
| Gate 5 or another gate fails | Worker rewords or logs `keep`; never `approve.mjs`. |
| `building` scene notes moved to `build-pending` | The recover line (known); no data lost; Stage 3 not run on that bundle until fixed. |

## Unknowns
Per-worker effort setting (the pin is the `-high` model name); maximum number of
concurrent workers; cost against single runs beyond the one measured sample
(about 2.4% of the weekly quota per module); whether a worker can use
`invoke_subagent` in a newer Antigravity.
