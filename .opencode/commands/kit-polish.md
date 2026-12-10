---
description: Run Stage P polish audit and thin-lead visual, mini-game, and pedagogy polish pass
---
Parse the user arguments from `$ARGUMENTS`:
- Supported flags: `--bundle <id>` (optional if exactly 1 bundle exists under `courses/`), `--lesson L0N` (optional), `--focus all|visuals|games|pedagogy` (default `all`).
- If `--bundle` is omitted: check `courses/` from the repo root. If exactly 1 course folder exists, use it; otherwise ask the user which bundle to polish (for example `/kit-polish --bundle <id> --lesson L01`) and stop without running anything.

Execute Stage P in order:
1. Run `node tools/polish-audit.mjs --bundle <bundle>` (adding `--lesson <L0N>` if provided) from the repo root and record the output.
2. Read `briefs/stageP-polish.md` and execute the polish pass for the resolved `<bundle>`, optional `<L0N>`, and `<focus>` in thin-lead wave mode (at most 3 scenes per subagent, at most 2 lessons per wave), writing checkpoints to `build/scratch/<bundle>/polish-progress.md`.
3. Stop cleanly after final verification (`validate.mjs`, `flow-lint.mjs`, `glossary-lint.mjs`, and `polish-audit.mjs`); never run `git commit`, `git push`, `tools/operator/approve.mjs`, or `tools/operator/bank-close.mjs`.
