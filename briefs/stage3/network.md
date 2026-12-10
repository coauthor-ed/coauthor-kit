# Stage 3 guide: topologies, packet routing & communication networks (Component: Network)

Full-bleed `680x520` Quill `SimScene` (`static SETTING = 'lab'`) animated packet-routing and communication network simulator for CS/IP topologies (`star`, `bus`, `ring`, `tree`, `mesh`), devices (`hub` broadcast vs `switch` MAC unicast vs `firewall` block), and Business Studies formal (`wheel`) vs informal (`grapevine cluster`) channels. Read `canvas.md` first.

## Start from
- `examples/simulations/cs/NetworkShowcaseScene.js` (SimScene: tap-to-fail CS topologies showing Star SPOF vs Mesh BFS rerouting, Hub flooding vs Switch unicast vs Firewall port-23 shield, and Formal Wheel bottleneck vs Grapevine rumour distortion).

## Rules
- **Exact Graph Analytics:** `networkSpec` computes exact cable counts (`Mesh = n(n-1)/2`, `Star/Tree = n-1`, `Ring = n`), BFS shortest surviving paths avoiding `failedNodeIds` / `failedLinkIds`, Single Point of Failure (`spofIds`), and Grapevine distortion score per hop.
- **Direct Fault Injection:** Wire `pointerDown(pt)` against `drawn.hits` so learners can tap any node directly on stage to inject or clear faults.

## Exports
- `simulations/base/kit/SimNetworkSpec.js`: `shortestSurvivingPath`, `detectSpof`, `networkSpec`
- `simulations/base/kit/SimNetwork.js`: `drawNetwork(ctx, c, spec, rect, o) -> { hits }`

## API (from kit-api, copied in -- do not open raw kit .js files)
```text
# simulations/base/kit/SimNetworkSpec.js
  shortestSurvivingPath(nodes, links, src, dst, failedNodes = new Set(), failedLinks = new Set())  - BFS shortest surviving path between src and dst avoiding failed nodes/links.
  detectSpof(nodes, links, src, dst)  - Detect Single Points of Failure (nodes whose removal disconnects src from dst).
  networkSpec(cfg = {})  - Unified pure spec builder matching batch-4c API.

# simulations/base/kit/SimNetwork.js
  drawNetwork(ctx, c, spec, rect, o = {})  - Full-stage animated network canvas renderer returning interactive node hits.
```

## Design note, `Kit use:` line
`Kit use: SimScene use - <why>; SimNetworkSpec + SimNetwork use - <why>`.
