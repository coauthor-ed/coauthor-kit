/**
 * TopoShowcaseScene - Flagship Topographic Contours & Cartography SimScene:
 * - Beat 0: Contour Landforms & Live Draggable A-B Profile Slicer (5 landforms)
 * - Beat 1: Slope Gradient Lab (Steep Escarpment vs Gentle Dip Spacing)
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { W, H, drawBackdrop, chipRow, clamp01 } from 'simulations/base/kit/SimLook.js';
import { TOPO_LANDFORMS, topoSpec, sampleProfileAB } from 'simulations/base/kit/SimTopoSpec.js';
import { drawTopo } from 'simulations/base/kit/SimTopoCanvas.js';

export class TopoShowcaseScene extends SimScene {
  static VISUAL_PROFILE = 'lite';
  static SETTING = 'none';
  static CONTINUOUS = true;
  static DRAGGABLE = true;
  static CONTROLS_IN_SIGHT = true;
  static BEAT_STEP_MAP = [[{ idx: 0 }], [{ idx: 1 }]];
  static ARIA_LABEL = 'Topographic contours: interactive A-B terrain profile slicer and steep versus gentle slope gradient lab';

  static CONTROLS = [
    {
      id: 'landform', type: 'segmented', label: 'Landform:', value: 'conical-hill',
      options: TOPO_LANDFORMS.map((l) => ({ value: l.id, label: l.shortLabel })),
    },
    { id: 'steepness', type: 'slider', label: 'Scarp Steepness:', min: 0.2, max: 1.0, step: 0.05, value: 0.55 },
    { id: 'viM', type: 'slider', label: 'Relief VI (m):', min: 60, max: 160, step: 20, value: 100 },
  ];

  enter(stage) {
    if (!this._inited) {
      this._inited = true;
      this._landform = 'conical-hill';
      const first = TOPO_LANDFORMS[0];
      this._pinA = { ...first.defaultA };
      this._pinB = { ...first.defaultB };
      this._steepness = 0.55;
      this._viM = 100;
      this._found = {};
      this._cachedMap = null;
      this._cachedLandform = null;
      this._cachedSlope = null;
      this._cachedSlopeKey = null;
    }
    const s = typeof stage === 'number' ? stage : (this.stage < 0 ? 0 : this.stage);
    if (s === 0 && !this._cachedMap) {
      this._cachedLandform = null;
    } else if (s === 1 && !this._cachedSlope) {
      this._cachedSlopeKey = null;
    }
    this._drag = null;
    this._movedPin = false;
    this._handles = {};
  }

  isControlHidden(id) {
    const s = this.stage < 0 ? 0 : this.stage;
    if (id === 'landform') return s !== 0;
    if (id === 'steepness' || id === 'viM') return s !== 1;
    return true;
  }

  onControlChange(id, value) {
    if (id === 'landform') {
      this._landform = String(value);
      const lf = TOPO_LANDFORMS.find((l) => l.id === this._landform) || TOPO_LANDFORMS[0];
      this._pinA = { ...lf.defaultA };
      this._pinB = { ...lf.defaultB };
      this._cachedMap = null;
    } else if (id === 'steepness') {
      this._steepness = Number(value);
    } else if (id === 'viM') {
      this._viM = Number(value);
    }
    this._checkFinds();
    this.requestUiUpdate?.();
  }

  getControlValue(id) {
    if (id === 'landform') return this._landform;
    if (id === 'steepness') return this._steepness;
    if (id === 'viM') return this._viM;
    return undefined;
  }

  _spec() {
    const s = this.stage < 0 ? 0 : this.stage;
    if (s === 0) {
      const mapAspect = (W - 20) / Math.round((H - 68) * 0.56);
      if (!this._cachedMap || this._cachedLandform !== this._landform) {
        this._cachedMap = topoSpec('contour-map', {
          landformId: this._landform,
          aspect: mapAspect,
          pinA: this._pinA,
          pinB: this._pinB,
        });
        this._cachedLandform = this._landform;
      }
      const profile = sampleProfileAB(this._landform, this._pinA, this._pinB, {
        mapWidthM: this._cachedMap.mapWidthM,
        aspect: mapAspect,
        samples: 72,
      });
      return { ...this._cachedMap, pinA: profile.pinA, pinB: profile.pinB, profile };
    }
    const key = `${this._steepness.toFixed(2)}:${this._viM}`;
    if (!this._cachedSlope || this._cachedSlopeKey !== key) {
      this._cachedSlope = topoSpec('slope-gradient', { steepness: this._steepness, viM: this._viM });
      this._cachedSlopeKey = key;
    }
    return this._cachedSlope;
  }

  _checkFinds() {
    const s = this.stage < 0 ? 0 : this.stage;
    if (s === 1) {
      const sp = this._spec();
      if (sp.isExtremeContrast && !this._found.slope) {
        this._found.slope = true;
        this.celebrate?.(240, 220);
      }
    }
  }

  pointerDown(pt) {
    const s = this.stage < 0 ? 0 : this.stage;
    if (s === 0) {
      const pa = this._handles.pinAHandle;
      const pb = this._handles.pinBHandle;
      if (pa && Math.hypot(pt.x - pa.x, pt.y - pa.y) <= pa.r + 10) {
        this._drag = 'pinA';
        this._movedPin = false;
        return true;
      }
      if (pb && Math.hypot(pt.x - pb.x, pt.y - pb.y) <= pb.r + 10) {
        this._drag = 'pinB';
        this._movedPin = false;
        return true;
      }
    }
    return false;
  }

  pointerMove(pt) {
    if (!this._drag) return false;
    const mr = this._handles.mapRect;
    if (!mr) return false;
    const u = Math.max(0.05, Math.min(0.95, clamp01((pt.x - mr.x) / mr.w)));
    const v = Math.max(0.08, Math.min(0.92, clamp01((pt.y - mr.y) / mr.h)));
    if (this._drag === 'pinA') {
      this._pinA = { u, v };
      this._movedPin = true;
    } else if (this._drag === 'pinB') {
      this._pinB = { u, v };
      this._movedPin = true;
    }
    return false;
  }

  pointerUp() {
    if (!this._drag) {
      this.requestUiUpdate?.();
      return false;
    }
    const wasPin = this._drag === 'pinA' || this._drag === 'pinB';
    const handle = this._drag === 'pinA' ? this._handles.pinAHandle : this._handles.pinBHandle;
    this._drag = null;
    if (wasPin && this._movedPin && !this._found.transect) {
      this._found.transect = true;
      this.celebrate?.(handle ? handle.x : W / 2, handle ? handle.y : 180);
    }
    this._movedPin = false;
    this.requestUiUpdate?.();
    return true;
  }

  draw(ctx, c, t) {
    drawBackdrop(ctx, c, 'plain', { setting: 'none' });
    const s = this.stage < 0 ? 0 : this.stage;
    const sp = this._spec();

    this._handles = drawTopo(ctx, c, sp, { x: 10, y: 10, w: W - 20, h: H - 68 }, t) || {};

    let chips;
    if (s === 0) {
      const pr = sp.profile;
      const stCol = this._found.transect ? c.good : c.warning;
      chips = [
        { text: `VI ${pr.viM}m`, variant: 'outline', tone: c.s6 },
        { text: `HE ${pr.heM}m`, variant: 'outline', tone: c.accent },
        { text: `Slope ${pr.gradientLabel}`, variant: 'outline', tone: c.warning },
        { text: this._found.transect ? 'Profile Sliced' : 'Drag Pins A & B', variant: 'tint', tone: stCol },
      ];
    } else {
      const stCol = sp.isExtremeContrast ? c.good : c.warning;
      chips = [
        { text: `Scarp ${sp.scarpGradientLabel}`, variant: 'outline', tone: c.s6 },
        { text: `Dip ${sp.dipGradientLabel}`, variant: 'outline', tone: c.s3 },
        { text: sp.isExtremeContrast ? 'Steep vs Gentle Clear' : 'Raise Steepness', variant: 'tint', tone: stCol },
      ];
    }
    chipRow(ctx, c, chips, W / 2, H - 30, { align: 'center', size: 15, display: true });
  }
}

export default TopoShowcaseScene;
