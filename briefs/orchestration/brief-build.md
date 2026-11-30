# Brief NN-role: <one-line goal>
Tier: strong | Output: reports/NN-role.md (max 25 lines, first line STATUS DONE|BLOCKED|PARTIAL)
Stop: after every 20 tool calls check stop/NN-role.txt; if it exists, finish the step, write the report, end. Never kill a process you did not start; no pkill.

## Goal
<what exists at the end, 3 lines, then the acceptance checks as a list>

## Read (paths, not pasted text)
- <doc> - <why>

## Write scope
<exact paths you may change; everything else is read-only>

## Known faults
<paste briefs/orchestration/known-faults-*.md verbatim>

## Gates (and no others)
<one command; counted runs allowed: N; then --no-count>

## Report
STATUS; files changed; gate results one line each; counts (shoots, check-scene, real-app runs); open defects; decisions for the lead.
Walk and dump output goes to files in the work dir; read only a grep summary of it.
