# Brief NN-planner: plan <item> on paper before any build
Tier: strong | Output: reports/NN-planner.md (max 25 lines, first line STATUS DONE|BLOCKED|PARTIAL) + <work dir>/PLAN.md
Stop: after every 20 tool calls check stop/NN-planner.txt; if it exists, finish the step, write the report, end. Never kill a process you did not start; no pkill.

## Goal
PLAN.md exists and a builder can follow it with no design choices left. Acceptance checks:
- every number, claim and outcome in section 4 is checked by hand, in every world
- every feature in section 2 is inside the kit caps
- section 7 holds each open question with a recommended default

## Read (paths, not pasted text)
- <common brief / protocol> - sections the lead names
- <kit docs and feature brief> - the caps and the formats
- <the item's lesson, block, question and scene files> - params and existing outcomes; read only what you need

## Write scope
<work dir>/PLAN.md only. No bundle edits; everything else is read-only.

## PLAN.md contents
1. Misconception list: id (kit list first; else a NEW id marked for the bundle misconceptions file), the wrong idea, the items that test it (>= 2, in different places, so it can reach `held`).
2. Per-block feature table within the kit caps: spine grid or predict, forks, refutation detours (length cap), probe/whatIf on the most tempting distractors, reasons on MCQs with a tempting distractor, selfMark/wrongIdeas where the kit says. Exact block/question ids and new file names.
3. Scene edits: worlds / static outcome(params) only, per scene, with the params and regimes. State the outcome values at every lever value chosen.
4. Decision problem solved on paper: the fixed numbers; every option's claim (right/trap/dead) at item params; right option position per step (different each step); outcome keys; at EVERY lever value the truth and each trap claim, and the regime (degenerate cases named). Check every claim is consistent in every world. A `proveWith` world list if the brief uses one. Neutral labels; null parts per world and the words that say why.
5. Final params and stem: fresh numbers, clean units and answers, verified.
6. Scene reuse choice: which existing scenes, modules and helpers to import, and what the new view shows.
7. Open questions for the lead, each with your recommended default.
Keep it tight (aim <= 250 lines); tables over prose.

## Known faults
<paste briefs/orchestration/known-faults-*.md verbatim>

## Gates (and no others)
None, unless the lead names one.

## Report
STATUS; PLAN.md line count; checks done by hand, one line each; open questions count; decisions for the lead.
