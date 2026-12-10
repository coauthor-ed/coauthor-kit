---
description: Author and verify one socratic-episode@1 (v0.3) teaching episode on a lesson spine
---
Parse the user arguments: `$ARGUMENTS`.
- Expected: `--bundle <id>` (optional if exactly 1 bundle exists under `courses/`) and `--lesson <L0N>` (required; if omitted, ask which lesson to target and stop).

Execute in order:
1. Read `briefs/socratic-episode.md`, `docs/socratic-episode.md` (including Section 0 Topic Fit Rubric), `briefs/orchestration/known-faults-socratic-episode.md`, and `examples/socratic-episode/README.md`.
2. Verify the target lesson/slot passes the 4-Point Socratic Fit Test (3+ genuinely competing mental models, pre-formula discovery slot, falsifiable live simulation outcomes, fresh transfer). Record the baseline before editing:
   `node tools/gates.mjs build/scratch/<bundle> --bundle courses/<bundle> --lesson <L0N> --baseline`
3. Inspect the target lesson (`lessons/les-NN.json`), surrounding blocks/questions, existing companion simulation, `misconceptions.json`, and `banks/bank-<bundle>.json` items for `afterLesson: "lessons/les-NN.json"`.
4. Design and build the complete `socratic-episode@1` pilot (skills, misconceptions, companion `EPISODE_STATES` simulation with direct in-scene interaction + control parity, episode graph where `"I don't know"` skips `confidence`, strict mastery-gated route-first coaching with `maxAttemptsPerProbe: 6` & `maxCoachingLoops: 16` and distinct tailored feedback + distinct coaching nodes per misconception, plain-voice sibling `.md` prompts, block wrapper, lesson wiring, and delayed Daily Practice bank tagging mirrored in `banks/bank-<bundle>.json`). Keep all authored files at `"authoring": { "status": "ai-draft" }`.
5. Run all static gates and fix every FAIL and actionable WARN:
   - `node tools/episode-dump.mjs --bundle courses/<bundle> --lesson <L0N> --out build/scratch/<bundle>/dumps`
   - `node tools/gates.mjs build/scratch/<bundle> --bundle courses/<bundle> --lesson <L0N>`
   - `node tools/sim-test/check-scene.mjs <L0N>/<SceneName> --bundle courses/<bundle>`
   Read `build/scratch/<bundle>/dumps/<episodeId>-routes.txt` end-to-end as a learner.
6. Run full real-browser Playwright verification (Classic + Focus + Mastery-Gated Coaching + Mobile/Theme + screenshots):
   `node tools/episode-verify.mjs --bundle courses/<bundle> --lesson <L0N> --out build/scratch/<bundle>/verify`
   Fix any failure and inspect the rendered screenshots in `build/scratch/<bundle>/verify/shots/`.
7. Write `build/scratch/<bundle>/PILOT-TEST-PLAN.md` and log authoring decisions in `courses/<bundle>/GENERATION-LOG.md`. Never edit engine files or run git commits.
