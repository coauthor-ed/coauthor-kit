/**
 * NetworkShowcaseScene - Full-stage live packet-routing & communication lab:
 * - Beat 1: CS Topology Resilience (Star vs Bus vs Ring vs Mesh -- tap Hub to test SPOF!)
 * - Beat 2: Hub Broadcast vs Switch MAC Unicast vs Firewall Rule Shield
 * - Beat 3: Business Studies Formal Wheel (CEO bottleneck) vs Informal Grapevine Cluster
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { W, H, drawBackdrop, chipRow } from 'simulations/base/kit/SimLook.js';
import { networkSpec } from 'simulations/base/kit/SimNetworkSpec.js';
import { drawNetwork } from 'simulations/base/kit/SimNetwork.js';

export class NetworkShowcaseScene extends SimScene {
  static VISUAL_PROFILE = 'lite';
  static SETTING = 'none';
  static CONTINUOUS = true;
  static DRAGGABLE = true;
  static BEAT_STEP_MAP = [[{ idx: 0 }], [{ idx: 1 }], [{ idx: 2 }]];
  static ARIA_LABEL = 'Interactive network topologies, packet routing, hub versus switch versus firewall, and formal versus grapevine business communication';

  static CONTROLS = [
    {
      id: 'topo', type: 'segmented', label: 'Topology:', value: 'star',
      options: [
        { value: 'star', label: 'Star' },
        { value: 'bus', label: 'Bus' },
        { value: 'ring', label: 'Ring' },
        { value: 'mesh', label: 'Mesh' },
        { value: 'tree', label: 'Tree' },
      ],
    },
    { id: 'failBtn', type: 'button', label: 'Inject Node Fault' },
    { id: 'healBtn', type: 'button', label: 'Heal All' },
    {
      id: 'proto', type: 'segmented', label: 'Device:', value: 'hub',
      options: [
        { value: 'hub', label: 'Hub (Broadcast)' },
        { value: 'switch', label: 'Switch (MAC Unicast)' },
        { value: 'router-firewall', label: 'Firewall (Block :23)' },
      ],
    },
    {
      id: 'orgNet', type: 'segmented', label: 'Channel:', value: 'wheel',
      options: [
        { value: 'wheel', label: 'Formal Wheel (CEO)' },
        { value: 'cluster', label: 'Informal Grapevine' },
      ],
    },
  ];

  enter() {
    if (!this._inited) {
      this._inited = true;
      this._topo = 'star';
      this._failed = new Set();
      this._proto = 'hub';
      this._orgNet = 'wheel';
      this._found = {};
    }
    this._failed.clear();
    this._hits = [];
  }

  isControlHidden(id) {
    const s = this.stage < 0 ? 0 : this.stage;
    if (id === 'topo' || id === 'failBtn' || id === 'healBtn') return s !== 0;
    if (id === 'proto') return s !== 1;
    if (id === 'orgNet') return s !== 2;
    return true;
  }

  onControlChange(id, value) {
    if (id === 'topo') {
      this._topo = String(value);
      this._failed.clear();
    } else if (id === 'failBtn') {
      const sp = this._spec();
      const target = sp.spofIds[0] || 'N2';
      if (this._failed.has(target)) this._failed.delete(target);
      else this._failed.add(target);
    } else if (id === 'healBtn') {
      this._failed.clear();
    } else if (id === 'proto') {
      this._proto = String(value);
      if (this._proto === 'switch' && !this._found.sw) {
        this._found.sw = true;
        this.celebrate?.(340, 250);
      }
    } else if (id === 'orgNet') {
      this._orgNet = String(value);
      if (this._orgNet === 'cluster' && !this._found.grape) {
        this._found.grape = true;
        this.celebrate?.(420, 240);
      }
    }
    this._checkFinds();
    this.requestUiUpdate?.();
  }

  getControlValue(id) {
    if (id === 'topo') return this._topo;
    if (id === 'proto') return this._proto;
    if (id === 'orgNet') return this._orgNet;
    return undefined;
  }

  _spec() {
    const s = this.stage < 0 ? 0 : this.stage;
    if (s === 0) return networkSpec({ domain: 'cs-topology', preset: this._topo, failedNodeIds: Array.from(this._failed) });
    if (s === 1) return networkSpec({ domain: 'cs-protocol', preset: this._proto, firewallBlock: this._proto === 'router-firewall' });
    return networkSpec({ domain: this._orgNet === 'wheel' ? 'busst-formal' : 'busst-grapevine', preset: this._orgNet });
  }

  _checkFinds() {
    const s = this.stage < 0 ? 0 : this.stage;
    const sp = this._spec();
    if (s === 0 && this._topo === 'mesh' && this._failed.size > 0 && sp.delivered && !this._found.mesh) {
      this._found.mesh = true;
      this.celebrate?.(340, 250);
    }
  }

  pointerDown(pt) {
    const s = this.stage < 0 ? 0 : this.stage;
    if (s !== 0) return false;
    const hit = this._hits.find((h) => h.kind === 'node' && Math.hypot(pt.x - h.x, pt.y - h.y) <= h.r);
    if (!hit) return false;
    if (this._failed.has(hit.id)) this._failed.delete(hit.id);
    else this._failed.add(hit.id);
    this._checkFinds();
    this.requestUiUpdate?.();
    return true;
  }

  draw(ctx, c, t) {
    drawBackdrop(ctx, c, 'grid', { paper: 'graph', profile: 'lite' });
    const s = this.stage < 0 ? 0 : this.stage;
    const sp = this._spec();

    const drawn = drawNetwork(ctx, c, sp, { x: 8, y: 8, w: W - 16, h: H - 68 }, { t });
    this._hits = drawn.hits || [];

    let chips;
    if (s === 0) {
      chips = [
        { text: `Cables: ${sp.cableCount} (${sp.cableFormula})`, variant: 'outline', tone: c.accent },
        { text: sp.hasSpof ? `SPOF: ${sp.spofIds.join(',')}` : 'Zero SPOF!', variant: 'tint', tone: sp.hasSpof ? c.warning : c.good },
        { text: sp.delivered ? `Delivered (${sp.hops} hops)` : 'DISCONNECTED!', variant: 'tint', tone: sp.delivered ? c.good : c.s6 },
      ];
    } else if (s === 1) {
      const colTone = sp.packetMode === 'broadcast' ? c.warning : sp.blockedByFirewall ? c.s6 : c.good;
      chips = [
        { text: `Mode: ${sp.packetMode.toUpperCase()}`, variant: 'outline', tone: c.accent },
        { text: sp.packetMode === 'broadcast' ? 'Collisions: HIGH' : sp.blockedByFirewall ? 'Port 23 Blocked' : 'Collisions: ZERO', variant: 'tint', tone: colTone },
        { text: sp.delivered ? 'Clean Delivery' : 'Packet Dropped', variant: 'tint', tone: sp.delivered ? c.good : c.s6 },
      ];
    } else {
      chips = [
        { text: `Hops: ${sp.hops}`, variant: 'outline', tone: c.accent },
        { text: this._orgNet === 'wheel' ? 'Bottleneck: CEO' : 'Speed: Very Fast', variant: 'outline', tone: c.s1 },
        { text: `Distortion: ${sp.distortionPct}%`, variant: 'tint', tone: sp.distortionPct > 0 ? c.warning : c.good },
      ];
    }
    chipRow(ctx, c, chips, W / 2, H - 30, { align: 'center', size: 15, display: true });
  }
}
export default NetworkShowcaseScene;
