# Brief NN-verifier: gates and mechanical walk of <item>
Tier: cheap | Never judge look, never edit | Output: defects/NN-verifier-roundK.md + reports/NN-verifier.md
Stop: after every 20 tool calls check stop/NN-verifier.txt. Never kill a process you did not start; no pkill.

## Do
1. Run the gate command; record NEW fail and warn against baseline.json.
2. Mechanical walk: text dump of every screen to a file; grep raw $ and \frac, console errors, horizontal scroll, text under 13 px, overlap boxes; every control value; keyboard path.
3. Write the defect list: `n. [S1|S2|S3] where - what - proof - fix hint` (add ENGINE if the fix is in the plugin or kit).
