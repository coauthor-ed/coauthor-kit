---
description: Apply accepted review notes from the browser preview dashboard
---
Run `node tools/staged-generation/orchestrate.mjs --harness opencode --revise $ARGUMENTS` from the repo root.
- If the output contains `===== PROMPT START =====`, follow the block between `PROMPT START` and `PROMPT END` exactly.
- Otherwise (for example `REVISE: no accepted review notes` or a non-zero exit), show the output verbatim and stop without changing files.
