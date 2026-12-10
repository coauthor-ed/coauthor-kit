---
description: Resume a paused or interrupted CoAuthor Kit run (clears pause, recovers open steps, continues)
---
Run `node tools/staged-generation/continue.mjs --harness opencode $ARGUMENTS` from the repo root.
Look for the `ORCH-STATUS:` line in the output (after the pause/recover lines):
- If `ORCH-STATUS: CONTINUE`, follow the block between `PROMPT START` and `PROMPT END` exactly.
- If `ORCH-STATUS: COMPLETE`, `PHASE-COMPLETE`, `PAUSED`, or `STOPPED`, or if there is no `PROMPT START` block (or the command exits non-zero), show the output verbatim and stop without changing files.
- Never run `sleep` waiting for a lease to expire, and never run two orchestrators concurrently on the same course. If `recover` reports an orphaned lease from a previous session that died on quota, report it verbatim and ask the user before clearing it with `--force-scene`.
