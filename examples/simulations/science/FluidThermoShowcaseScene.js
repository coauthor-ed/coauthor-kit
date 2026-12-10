/**
 * FluidThermoShowcaseScene - 3-Beat Flagship Fluid Mechanics & Thermal Conduction Lab:
 * - Beat 0: Animated Venturi Tube + 2 Vertical Manometer Columns (Bernoulli Delta P drop -> celebrate!)
 * - Beat 1: Capillary Meniscus Tube (Water concave rise vs Mercury convex depression, h ~ 1/r!)
 * - Beat 2: Composite Thermal Conduction Wall (Hot Furnace -> Slab A + Slab B -> Cold Sink, T_j kink!)
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { W, H, drawBackdrop, chipRow } from 'simulations/base/kit/SimLook.js';
import { venturiSpec, capillarySpec, heatSlabSpec } from 'simulations/base/kit/SimFluidThermoSpec.js';
import { drawVenturi, drawCapillary, drawHeatSlab } from 'simulations/base/kit/SimFluidThermoCanvas.js';

export class FluidThermoShowcaseScene extends SimScene {
  static VISUAL_PROFILE = 'rich';
  static SETTING = 'lab';
  static CONTINUOUS = true;
  static DRAGGABLE = true;
  static BEAT_STEP_MAP = [[{ idx: 0 }], [{ idx: 1 }], [{ idx: 2 }]];
  static ARIA_LABEL = 'Interactive Venturi tube with Bernoulli manometers, water vs mercury capillary meniscus lab, and composite 2-slab thermal conduction wall';

  static CONTROLS = [
    { id: 'throatD', type: 'slider', label: 'Throat d\u2082 (cm):', min: 2.4, max: 6.0, step: 0.2, value: 4.6 },
    { id: 'inletV', type: 'slider', label: 'Inlet v\u2081 (m/s):', min: 0.6, max: 1.4, step: 0.1, value: 1.1 },
    {
      id: 'capLiquid', type: 'segmented', label: 'Liquid:', value: 'water',
      options: [
        { value: 'water', label: 'Water (Concave)' },
        { value: 'mercury', label: 'Mercury (Convex)' },
      ],
    },
    { id: 'capRadius', type: 'slider', label: 'Tube Radius (mm):', min: 0.3, max: 1.5, step: 0.1, value: 0.8 },
    { id: 'slabK1', type: 'slider', label: 'Slab A k\u2081 (W/m\u00b7K):', min: 40, max: 400, step: 20, value: 200 },
    { id: 'slabK2', type: 'slider', label: 'Slab B k\u2082 (W/m\u00b7K):', min: 40, max: 400, step: 20, value: 200 },
  ];

  enter() {
    if (!this._inited) {
      this._inited = true;
      this._throatD = 4.6;
      this._inletV = 1.1;
      this._capLiquid = 'water';
      this._capRadius = 0.8;
      this._slabK1 = 200;
      this._slabK2 = 200;
      this._found = {};
    }
    this._drag = null;
    this._layout = null;
    this._hits = [];
  }

  isControlHidden(id) {
    const s = this.stage < 0 ? 0 : this.stage;
    if (id === 'throatD' || id === 'inletV') return s !== 0;
    if (id === 'capLiquid' || id === 'capRadius') return s !== 1;
    if (id === 'slabK1' || id === 'slabK2') return s !== 2;
    return true;
  }

  onControlChange(id, value) {
    if (id === 'throatD') this._throatD = Number(value);
    else if (id === 'inletV') this._inletV = Number(value);
    else if (id === 'capLiquid') this._capLiquid = String(value);
    else if (id === 'capRadius') this._capRadius = Number(value);
    else if (id === 'slabK1') this._slabK1 = Number(value);
    else if (id === 'slabK2') this._slabK2 = Number(value);
    this._checkFinds();
    this.requestUiUpdate?.();
  }

  getControlValue(id) {
    if (id === 'throatD') return +this._throatD.toFixed(1);
    if (id === 'inletV') return +this._inletV.toFixed(1);
    if (id === 'capLiquid') return this._capLiquid;
    if (id === 'capRadius') return +this._capRadius.toFixed(1);
    if (id === 'slabK1') return this._slabK1;
    if (id === 'slabK2') return this._slabK2;
    return undefined;
  }

  _spec() {
    const s = this.stage < 0 ? 0 : this.stage;
    if (s === 0) return venturiSpec({ d1: 6.0, d2: this._throatD, v1: this._inletV, p1Kpa: 48.0 });
    if (s === 1) return capillarySpec({ liquid: this._capLiquid, radiusMm: this._capRadius });
    return heatSlabSpec({ tHot: 100, tCold: 20, k1: this._slabK1, k2: this._slabK2 });
  }

  _checkFinds() {
    const s = this.stage < 0 ? 0 : this.stage;
    const sp = this._spec();
    if (s === 0 && sp.isPinched && !this._found.venturiPinch) {
      this._found.venturiPinch = true;
      this.celebrate?.(W * 0.52, H * 0.44);
    } else if (s === 1 && (this._capLiquid === 'mercury' || this._capRadius <= 0.4) && !this._found.capillary) {
      this._found.capillary = true;
      this.celebrate?.(W * 0.36, H * 0.44);
    } else if (s === 2 && Math.abs(sp.tJunction - sp.midpointT) >= 14 && !this._found.junctionShift) {
      this._found.junctionShift = true;
      this.celebrate?.(W * 0.50, H * 0.36);
    }
  }

  pointerDown(pt) {
    for (const h of this._hits) {
      if (Math.hypot(pt.x - h.x, pt.y - h.y) <= h.r + 10) {
        this._drag = h.kind;
        return true;
      }
    }
    return false;
  }

  pointerMove(pt) {
    if (this._drag === 'throat' && this._layout) {
      const dist = Math.max(16, Math.min(this._layout.rWide, pt.y - this._layout.pipeCy));
      const d2 = 6.0 * (dist / this._layout.rWide);
      this._throatD = Math.max(2.4, Math.min(6.0, Math.round(d2 * 5) / 5));
      this._checkFinds();
    }
    return false;
  }

  pointerUp() {
    if (!this._drag) return false;
    this._drag = null;
    this._checkFinds();
    this.requestUiUpdate?.();
    return true;
  }

  draw(ctx, c, t) {
    drawBackdrop(ctx, c, 'plain', { setting: 'lab' });
    const s = this.stage < 0 ? 0 : this.stage;
    const sp = this._spec();

    const rect = { x: 10, y: 10, w: W - 20, h: H - 70 };
    let drawn;
    if (s === 0) drawn = drawVenturi(ctx, c, sp, rect, { t });
    else if (s === 1) drawn = drawCapillary(ctx, c, sp, rect, { t });
    else drawn = drawHeatSlab(ctx, c, sp, rect, { t });
    this._layout = drawn;
    this._hits = drawn?.hits || [];

    let chips;
    if (s === 0) {
      chips = [
        { text: `v\u2082 = ${sp.v2.toFixed(2)} m/s  \u00b7  \u0394P = ${sp.deltaPKpa.toFixed(1)} kPa`, variant: sp.isPinched ? 'tint' : 'outline', tone: sp.isPinched ? c.good : c.warning },
        { text: sp.isPinched ? 'Faster Flow \u2192 Lower P!' : 'Pinch throat d\u2082 <= 3.2 cm', variant: sp.isPinched ? 'tint' : 'outline', tone: sp.isPinched ? c.good : c.s1 },
      ];
    } else if (s === 1) {
      chips = [
        { text: `${sp.name}: h = ${sp.hMm >= 0 ? '+' : ''}${sp.hMm.toFixed(1)} mm`, variant: 'tint', tone: sp.hMm >= 0 ? c.good : c.s6 },
        { text: `r = ${sp.radiusMm.toFixed(1)} mm (h ~ 1/r)`, variant: 'outline', tone: c.warning },
      ];
    } else {
      const shifted = Math.abs(sp.tJunction - sp.midpointT) >= 14;
      chips = [
        { text: `Q/t = ${sp.heatFlowW.toFixed(0)} W  \u00b7  T_j = ${sp.tJunction.toFixed(1)}\u00b0C`, variant: shifted ? 'tint' : 'outline', tone: shifted ? c.good : c.warning },
        { text: sp.k1 === sp.k2 ? 'Change k\u2081 or k\u2082 to kink T(x)' : 'Poorer k takes steeper \u0394T', variant: 'outline', tone: c.s1 },
      ];
    }
    chipRow(ctx, c, chips, W / 2, H - 30, { align: 'center', size: 15, display: true, gap: 10 });
  }
}
export default FluidThermoShowcaseScene;
