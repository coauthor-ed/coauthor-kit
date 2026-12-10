/**
 * RemoteSensingShowcaseScene - Flagship Remote Sensing & GIS SimScene:
 * - Beat 0: Satellite RGB <-> Standard FCC Live Split-Wipe Mixer + Spectral Curves & NDVI
 * - Beat 1: Whiskbroom (Oscillating Mirror) vs Pushbroom (Linear CCD) Orbital Scanner
 * - Beat 2: Smoothly Animated Isometric GIS Thematic Layer Stack & Composite Map
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { W, H, drawBackdrop, chipRow, clamp01 } from 'simulations/base/kit/SimLook.js';
import { remoteSensingSpec } from 'simulations/base/kit/SimRemoteSensingSpec.js';
import { drawRemoteSensing } from 'simulations/base/kit/SimRemoteSensingCanvas.js';

export class RemoteSensingShowcaseScene extends SimScene {
  static VISUAL_PROFILE = 'lite';
  static SETTING = 'none';
  static CONTINUOUS = true;
  static DRAGGABLE = true;
  static CONTROLS_IN_SIGHT = true;
  static BEAT_STEP_MAP = [[{ idx: 0 }], [{ idx: 1 }], [{ idx: 2 }]];
  static ARIA_LABEL = 'Remote sensing and GIS: interactive split-wipe true color versus standard false color composite satellite mixer, whiskbroom versus pushbroom orbital scanners, and isometric GIS thematic layer stack';

  static CONTROLS = [
    {
      id: 'composite', type: 'segmented', label: 'Band Mode:', value: 'split',
      options: [
        { value: 'split', label: 'Split Wipe' },
        { value: 'rgb', label: 'True Color' },
        { value: 'fcc', label: 'Standard FCC' },
        { value: 'ndvi', label: 'NDVI' },
      ],
    },
    {
      id: 'feature', type: 'segmented', label: 'Inspect:', value: 'vegetation',
      options: [
        { value: 'vegetation', label: 'Forest' },
        { value: 'water', label: 'River' },
        { value: 'soil', label: 'Dry Soil' },
        { value: 'urban', label: 'Urban' },
      ],
    },
    {
      id: 'scanner', type: 'segmented', label: 'Scanner:', value: 'whiskbroom',
      options: [
        { value: 'whiskbroom', label: 'Whiskbroom (Mirror)' },
        { value: 'pushbroom', label: 'Pushbroom (CCD)' },
      ],
    },
    {
      id: 'gisView', type: 'segmented', label: 'GIS Stack:', value: 'exploded',
      options: [
        { value: 'exploded', label: 'Exploded Stack' },
        { value: 'composite', label: 'Composite Map' },
      ],
    },
    { id: 'combineAll', type: 'button', label: 'Combine All 4 Layers' },
  ];

  enter(stage) {
    if (!this._inited) {
      this._inited = true;
      this._composite = 'split';
      this._wipeFrac = 0.44;
      this._feature = 'vegetation';
      this._scanner = 'whiskbroom';
      this._gisView = 'exploded';
      this._layers = { dem: true, drainage: true, roads: true, landcover: false };
      this._fccBlend = 0;
      this._collapseT = 0;
      this._found = {};
    }
    const s = typeof stage === 'number' ? stage : (this.stage < 0 ? 0 : this.stage);
    if (s === 0) {
      this._fccBlend = this._composite === 'fcc' ? 1 : 0;
    } else if (s === 1) {
      this._scanner = this._scanner || 'whiskbroom';
    } else if (s === 2) {
      this._collapseT = this._gisView === 'composite' ? 1 : 0;
    }
    this._dragWipe = false;
    this._wipedForest = false;
    this._handles = {};
    this._lastT = null;
  }

  isControlHidden(id) {
    const s = this.stage < 0 ? 0 : this.stage;
    if (id === 'composite' || id === 'feature') return s !== 0;
    if (id === 'scanner') return s !== 1;
    if (id === 'gisView' || id === 'combineAll') return s !== 2;
    return true;
  }

  onControlChange(id, value) {
    if (id === 'composite') {
      this._composite = String(value);
    } else if (id === 'feature') {
      this._feature = String(value);
    } else if (id === 'scanner') {
      this._scanner = String(value);
    } else if (id === 'gisView') {
      this._gisView = String(value);
    } else if (id === 'combineAll') {
      this._layers = { dem: true, drainage: true, roads: true, landcover: true };
      this._gisView = 'composite';
    }
    this._checkFinds();
    this.requestUiUpdate?.();
  }

  getControlValue(id) {
    if (id === 'composite') return this._composite;
    if (id === 'feature') return this._feature;
    if (id === 'scanner') return this._scanner;
    if (id === 'gisView') return this._gisView;
    return undefined;
  }

  _spec() {
    const s = this.stage < 0 ? 0 : this.stage;
    if (s === 0) {
      return remoteSensingSpec('band-composite', {
        mode: this._composite,
        wipeFrac: this._wipeFrac,
        selectedClass: this._feature,
      });
    }
    if (s === 1) {
      return remoteSensingSpec('scanner', { scannerType: this._scanner });
    }
    return remoteSensingSpec('gis-stack', {
      layers: this._layers,
      collapsed: this._gisView === 'composite',
    });
  }

  _checkFinds() {
    const s = this.stage < 0 ? 0 : this.stage;
    const sp = this._spec();
    if (s === 0 && (sp.isFcc || this._wipedForest) && !this._found.fcc) {
      this._found.fcc = true;
      this.celebrate?.(210, 210);
    } else if (s === 1 && sp.isPushbroom && !this._found.pushbroom) {
      this._found.pushbroom = true;
      this.celebrate?.(W / 2, 230);
    } else if (s === 2 && sp.isCompositeComplete && !this._found.gis) {
      this._found.gis = true;
      this.celebrate?.(240, 250);
    }
  }

  pointerDown(pt) {
    const s = this.stage < 0 ? 0 : this.stage;
    if (s === 0) {
      const wh = this._handles.wipeHandle;
      if (wh && wh.satRect) {
        const sr = wh.satRect;
        const inSat = pt.x >= sr.x && pt.x <= sr.x + sr.w && pt.y >= sr.y && pt.y <= sr.y + sr.h;
        const nearHandle = Math.hypot(pt.x - wh.x, pt.y - wh.y) <= wh.r + 10;
        const nearLine = inSat && Math.abs(pt.x - wh.x) <= 20;
        if (nearHandle || nearLine) {
          this._dragWipe = true;
          return true;
        }
      }
      for (const hs of this._handles.hotspots || []) {
        if (Math.hypot(pt.x - hs.x, pt.y - hs.y) <= hs.r) {
          this._feature = hs.id;
          this.requestUiUpdate?.();
          return true;
        }
      }
    } else if (s === 2) {
      for (const lh of this._handles.layerHits || []) {
        if (pt.x >= lh.x && pt.x <= lh.x + lh.w && pt.y >= lh.y && pt.y <= lh.y + lh.h) {
          this._layers = { ...this._layers, [lh.id]: !this._layers[lh.id] };
          this._checkFinds();
          this.requestUiUpdate?.();
          return true;
        }
      }
    }
    return false;
  }

  pointerMove(pt) {
    if (!this._dragWipe) return false;
    const wh = this._handles.wipeHandle;
    if (!wh || !wh.satRect) return false;
    const sr = wh.satRect;
    const next = Math.max(0.08, Math.min(0.92, clamp01((pt.x - sr.x) / sr.w)));
    this._wipeFrac = next;
    // Wiping curtain left across the forest massif reveals crimson NIR-reflecting FCC forest!
    if (next <= 0.28) {
      this._wipedForest = true;
      this._checkFinds();
    }
    return true;
  }

  pointerUp() {
    if (this._dragWipe) {
      this._dragWipe = false;
      this._checkFinds();
      this.requestUiUpdate?.();
      return true;
    }
    this.requestUiUpdate?.();
    return false;
  }

  draw(ctx, c, t) {
    const dt = this._lastT === null ? 0.016 : Math.min(0.1, Math.max(0.001, t - this._lastT));
    this._lastT = t;

    const targetFcc = this._composite === 'fcc' ? 1 : 0;
    this._fccBlend += (targetFcc - this._fccBlend) * Math.min(1, dt * 7);
    const targetCollapse = this._gisView === 'composite' ? 1 : 0;
    this._collapseT += (targetCollapse - this._collapseT) * Math.min(1, dt * 5.5);

    drawBackdrop(ctx, c, 'plain', { setting: 'none' });
    const s = this.stage < 0 ? 0 : this.stage;
    const sp = this._spec();

    this._handles = drawRemoteSensing(
      ctx,
      c,
      sp,
      { x: 10, y: 10, w: W - 20, h: H - 68 },
      t,
      { fccBlend: this._fccBlend, wipeFrac: this._wipeFrac, collapseT: this._collapseT },
    ) || {};

    let chips;
    if (s === 0) {
      const sel = sp.selected;
      const done = sp.isFcc || this._found.fcc;
      const stCol = done ? c.good : c.warning;
      const modeLabel = sp.isFcc
        ? 'FCC Active (Forest = Red)'
        : done
          ? 'FCC NIR Unlocked'
          : sp.isSplit
            ? 'Drag RGB | FCC Curtain'
            : 'Switch to Standard FCC';
      chips = [
        { text: `${sel.shortLabel}: ${sp.isFcc || sp.isSplit ? sel.fccColor : sel.rgbColor}`, variant: 'outline', tone: c.stroke },
        { text: `NDVI ${sel.ndvi >= 0 ? '+' : ''}${sel.ndvi.toFixed(2)}`, variant: 'outline', tone: c.accent },
        { text: modeLabel, variant: 'tint', tone: stCol },
      ];
    } else if (s === 1) {
      const stCol = sp.isPushbroom ? c.good : c.warning;
      chips = [
        { text: `Swath ${sp.swathKm} km`, variant: 'outline', tone: c.accent },
        { text: `Dwell ${sp.dwellUs} us`, variant: 'outline', tone: c.stroke },
        { text: sp.isPushbroom ? 'Pushbroom Full CCD' : 'Toggle Pushbroom CCD', variant: 'tint', tone: stCol },
      ];
    } else {
      const stCol = sp.isCompositeComplete ? c.good : c.warning;
      chips = [
        { text: `Layers ${sp.activeCount}/4`, variant: 'outline', tone: c.accent },
        { text: sp.collapsed ? 'Composite' : 'Exploded', variant: 'outline', tone: c.stroke },
        { text: sp.isCompositeComplete ? 'All 4 Layers Combined' : 'Toggle Land Cover & Combine', variant: 'tint', tone: stCol },
      ];
    }
    chipRow(ctx, c, chips, W / 2, H - 30, { align: 'center', size: 15, display: true });
  }
}

export default RemoteSensingShowcaseScene;
