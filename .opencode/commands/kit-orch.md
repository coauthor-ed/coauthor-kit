---
description: Run orchestrate.mjs for OpenCode and drive the dispatched units
---
Run `node tools/staged-generation/orchestrate.mjs --harness opencode $ARGUMENTS` from the repo root.
- If the first line is `ORCH-STATUS: CONTINUE`, follow the block between `PROMPT START` and `PROMPT END` exactly.
- If the first line is `ORCH-STATUS: COMPLETE`, `PHASE-COMPLETE`, `PAUSED`, or `STOPPED` (or the command exits non-zero), show the output verbatim and stop without changing files.
