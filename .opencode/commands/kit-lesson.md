---
description: Complete one lesson end-to-end (Stage 2, build, sanity, verify, look) with free-tier batching
---
Check the user arguments: `$ARGUMENTS`.
- If empty, ask the user which lesson(s) to run (for example `/kit-lesson L01` or `/kit-lesson L01-L02`) and stop without running anything.
- Otherwise, run `node tools/staged-generation/orchestrate.mjs --harness opencode --auto --scenes-per-agent 3 --verify-per-agent 2 --look-per-agent 2 --lessons <LESSON_SPEC>` from the repo root, adding `--concurrency 2` only if the user arguments did not already pass `--concurrency`, and forwarding any other extra flags from the user arguments cleanly once (never duplicating flags).
- If the first line is `ORCH-STATUS: CONTINUE`, follow the block between `PROMPT START` and `PROMPT END` exactly (looping in AUTO MODE until `COMPLETE`, `PHASE-COMPLETE`, `PAUSED`, or `STOPPED`).
- If the first line is `ORCH-STATUS: COMPLETE`, `PHASE-COMPLETE`, `PAUSED`, or `STOPPED` (or the command exits non-zero), show the output verbatim and stop without changing files.
