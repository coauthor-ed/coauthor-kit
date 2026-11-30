# Orchestration: one lead, several workers

Read by the LEAD only. Workers get one brief each, never this file.

## When
A job too big for one context: a lesson-sized job with several parts, fix rounds, or an independent audit. Not for one scene, or one bank module (single-run docs). Measured, Claude Code, Nov 2026: a lesson with a thinking layer and one decision problem built for 28-35 USD, fixes and re-audit added 15-20; the lead was 3-10% of cost; workers past 150K context were the main waste.

## Tiers (map them to models in your harness; docs never name models)
- lead: light. Writes briefs, reads short reports, keeps the ledger, decides. Never edits content, runs shoots, or reads images.
- strong worker: every visual edit, scene, layout, plain-words text, and reading the result as a learner.
- cheap worker: non-visual only. Gates, text dumps, drafts of plain text (a strong worker rewrites them), blind solves, docs.
Never use the cheap tier for a visual edit or a look judgement.
Kit rule: the tools (`tools/gates.mjs`, `tools/orch-lint.mjs`) live outside `tools/operator/` because workers run them and AGENTS.md forbids workers there.

## Files, not chat
Work dir with: `briefs/NN-role.md` (max 60 lines), `reports/NN-role.md` (max 25 lines, first line `STATUS DONE|BLOCKED|PARTIAL`), `defects/NN-role-roundK.md`, `LEDGER.md`, `gates.json`, `baseline.json`. The agent prompt is "Read briefs/NN-role.md and follow it." The lead reads reports, not transcripts. Templates: `briefs/orchestration/`. Check the dir: `node tools/orch-lint.mjs <workdir>`.
Defect line: `n. [S1|S2|S3] where - what - proof - fix hint` (S1 wrong content or blocks learning, S2 confusing or unreadable, S3 polish; add ENGINE when the fix is in the plugin or kit).

## Order
plan -> (drafts + build, at most 2 workers at once) -> verify -> review -> fix -> one closing audit.
1. Plan: one strong worker writes PLAN.md (features within the kit caps, the problem solved on paper). The lead checks it against a checklist, no model call.
2. Build in separate write scopes. Split by file and by item: one builder per about 6 items or 40 tool calls (18 items = 3 builders).
3. Verify: a cheap worker runs the gates and the mechanical walk (text dumps to files, raw maths, console errors, sizes) and writes the defect list. It never judges look.
4. Review BEFORE the first fix round: a strong worker reads it as a learner and a teacher and scores it (rubric below). It found bugs the verifiers and the builders' own tests missed, in every run.
5. Fix: see "Fix rounds".
6. Closing audit, once: a fresh strong worker with the audit brief, not told who built it, not allowed to read the reports or ledger. Pass = no S1 and at most 2 lesson-side S2; ENGINE items do not count. A score target is not a pass rule (a score moved 16 to 16 and 17 to 18 while 15 defects were fixed).

## Rules
0. The agent that wrote an item never verifies, reviews or audits it (the swarm banks and the closing audit both rely on this).
1. Paste the KNOWN FAULTS block (`briefs/orchestration/known-faults-*.md`) verbatim into every build and fix brief. Add to it after every run.
2. Gates: one command (`node tools/gates.mjs <workdir> --bundle <id> --lesson <L>`). Run `--baseline` once before any edit. Judge NEW fail and warn only. Pure checks first, browser checks last, and a counted-run cap per scene (check-scene: 4, then `--no-count`).
3. Walk and dump output goes to files. A worker reads a grep summary, never the dump. This was the main context sink.
4. The brief says the unit, the cap and the lint limit (one what-if grid, two forks, tag every trap) before the build, not after the audit.
5. A verifier or worker never kills processes by name; stop only PIDs it started (put it in the brief).
6. Everything is `ai-draft` until the owner or PM accepts; nothing is committed by the workers.
7. Scope guard: before any build run `node tools/scope-guard.mjs snapshot <bundle dir> --out <workdir>/scope.json`; after each package run `node tools/scope-guard.mjs check <bundle dir> --snap <workdir>/scope.json --allow "<the brief's write scope globs>"`. A build that regenerates a shared file (manifest.json, a module list) and drops its keys is caught here, not by the lints (found by the audit of The Missing Cards: cast, title, subject and store fields lost). Shared files are edited additively, never regenerated.
8. Never read a large file whole: grep and head. Never start a long loop in the lead. The lead's own context is the one it cannot restart.
9. Hand-off proofs are numbers, not feelings: fps at the phone width with CPU x4, the smallest text and tap target in px, console errors, the count of raw maths in dumps. A target missed is an S2, not a note.

## Context: the one thing a worker cannot see
A worker does not know its own context size; "stop at 140K" in a brief does not hold (builders ran to 220-270K in every run). Stop it from outside:

| harness | mechanism | lead sees worker context | lead stops a worker |
|---|---|---|---|
| Claude Code | Agent spawn with the brief path; resume an idle worker with SendMessage | `coauthor/tools/orchestrator/watch.py` (running agents, cur ctx, STOP flag; with `--stop-dir <workdir>/stop` it writes the stop file itself for any agent past the threshold, so the lead need not poll; name each agent `NN-role`) and `ctxsize.py` after each report | SendMessage "STOP: write your report and end"; delivered at its next tool round, overshoot one round |
| Antigravity | `swarm add` (model pinned, board created); `swarm_wait` parks the lead at no cost; `@<worker>` reaches idle (resumes in place) and running workers | not shown: `swarm status` gives state and board sequence numbers only; use checkpoints | stop file below (obeyed within one call of the next checkpoint) or an `@<worker>` post |
| any other | its own spawn | n/a: count agent runs and tool calls | stop file below |

File fallback (any harness): the brief says "after every 20 tool calls write `checkpoints/NN-role.md` (done, next) and check that `stop/NN-role.txt` does not exist; if it exists, finish the step, write the report (`STATUS PARTIAL`), end". The lead creates the stop file when the checkpoints show the worker is long. `orch-lint` FAILs a stop file without that report.

## Fix rounds
Default: respawn. A fresh worker gets the original brief, the previous report path and the defect list, nothing else (cost 1.5-3 USD each in the runs; works). Resume the same worker only if the harness can, the worker is idle, and its context is under 110K; at most 2 resumes. A worker that ended over 110K is never resumed. At most 2 fix rounds per item; leftovers go in RESULT.md.

## Rubric (reviewer and audit, 0-3 each, one line of evidence)
Q1 gates (no new FAIL). Q2 teaching read (no S1, at most 2 S2 first pass). Q3 content correct (every number has its working; blind solve matches). Q4 thinking layer (caps kept, every tempting wrong option tagged, features earn their place). Q5 learner text (plain words, maths rendered). Q6 visual (reacts to the learner's choice, no overlap, light and dark). Q7 what-if and rollback.

## Cost and context by harness
- Claude Code: transcripts give USD and context per agent (local tool `coauthor/tools/orchestrator/measure.py`).
- Antigravity (three bank swarms, then a whole 21-run game build in one unattended session, 23 quota points, 0 retries): it runs this protocol and more. Read the model from `swarm status`, never from the agent's words. A fresh worker given only the brief path, the PARTIAL or previous report and the defect list continued correctly every time. Quota is readable (`swarm models`, percent remaining; before and after each package), there is no USD: a full flagship game (design, 3 acts, story, lesson, polish, review, proofs) took 23 points of the shared pool, builds 13, verification and drives 6, polish and fixes 3-4, review 1. Do not `swarm kill` a worker in the turn you read its board post (it may be asking a scope question). Tier map there: writers and every verifier on Neon High; Hydrogen High for non-visual grunt work (scripts, gates, mechanical walks).
- Other harnesses: count agent runs and tool calls per worker; write them in the LEDGER. Tools print n/a for what they cannot read.

## Ledger (LEDGER.md, one row per agent run)
WI | role | tier/model | agentId | brief | report | status | cur ctx K | peak K | resumes | counted runs | fix round. Plus one line per cost check: time, USD or quota, lead vs workers.
