---
description: Run next.mjs and follow the next CoAuthor Kit stage prompt
---
Run `node tools/staged-generation/next.mjs $ARGUMENTS` from the repo root.
Follow the exact stage prompt it prints (read the bundled brief it names, complete that single unit, run its checks, log it, and report).
If it exits non-zero or prints no prompt (for example a missing bundle, waiting steer file, error, or done), show the output verbatim and stop without changing files.
