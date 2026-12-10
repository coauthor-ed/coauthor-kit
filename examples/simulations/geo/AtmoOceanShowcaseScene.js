/**
 * AtmoOceanShowcaseScene - Full-stage Physical Geography interactive worlds:
 * - Beat 1: Orographic Rain Shadow & Lapse Rate (drag mountain peak above LCL!)
 * - Beat 2: PGF + Coriolis + Friction Geostrophic Wind Rig (0 friction = parallel!)
 * - Beat 3: Earth-Moon-Sun Spring vs Neap Tidal Bulge Rig (drag Moon to syzygy!)
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { W, H, drawBackdrop, chipRow } from 'simulations/base/kit/SimLook.js';
import { atmoOceanSpec } from 'simulations/base/kit/SimAtmoOceanSpec.js';
import { drawAtmoOcean } from 'simulations/base/kit/SimAtmoOceanCanvas.js';

export class AtmoOceanShowcaseScene extends SimScene {
  static VISUAL_PROFILE = 'lite';
  static SETTING = 'none';
  static CONTINUOUS = true;
  static DRAGGABLE = true;
  static BEAT_STEP_MAP = [[{ idx: 0 }], [{ idx: 1 }], [{ idx: 2 }]];
  static ARIA_LABEL = 'Atmospheric and ocean worlds: orographic rain shadow, Coriolis wind force balance, and spring versus neap tides';

  static CONTROLS = [
    { id: 'peakKm', type: 'slider', label: 'Mountain Peak (km):', min: 1.0, max: 4.8, step: 0.2, value: 1.4 },
    { id: 'humidityPct', type: 'slider', label: 'Ocean Humidity (%):', min: 40, max: 95, step: 5, value: 75 },
    { id: 'latDeg', type: 'slider', label: 'Latitude:', min: -60, max: 60, step: 5, value: 35 },
    {
      id: 'friction', type: 'segmented', label: 'Altitude:', value: '0.55',
      options: [
        { value: '0.55', label: 'Surface (Friction)' },
        { value: '0', label: 'Upper Air (0 Friction)' },
      ],
    },
    { id: 'moonDeg', type: 'slider', label: 'Moon Orbit Angle:', min: 0, max: 360, step: 15, value: 90 },
  ];

  enter() {
    if (!this._inited) {
      this._inited = true;
      this._peakKm = 1.4;
      this._humidityPct = 75;
      this._latDeg = 35;
      this._friction = 0.55;
      this._moonDeg = 90;
      this._found = {};
    }
    this._drag = null;
    this._handles = {};
  }

  isControlHidden(id) {
    const s = this.stage < 0 ? 0 : this.stage;
    if (id === 'peakKm' || id === 'humidityPct') return s !== 0;
    if (id === 'latDeg' || id === 'friction') return s !== 1;
    if (id === 'moonDeg') return s !== 2;
    return true;
  }

  onControlChange(id, value) {
    if (id === 'peakKm') this._peakKm = Number(value);
    else if (id === 'humidityPct') this._humidityPct = Number(value);
    else if (id === 'latDeg') this._latDeg = Number(value);
    else if (id === 'friction') this._friction = Number(value);
    else if (id === 'moonDeg') this._moonDeg = Number(value);
    this._checkFinds();
    this.requestUiUpdate?.();
  }

  getControlValue(id) {
    if (id === 'peakKm') return this._peakKm;
    if (id === 'humidityPct') return this._humidityPct;
    if (id === 'latDeg') return this._latDeg;
    if (id === 'friction') return String(this._friction);
    if (id === 'moonDeg') return this._moonDeg;
    return undefined;
  }

  _spec() {
    const s = this.stage < 0 ? 0 : this.stage;
    if (s === 0) return atmoOceanSpec('vertical-section', { peakKm: this._peakKm, humidityPct: this._humidityPct });
    if (s === 1) return atmoOceanSpec('wind-forces', { latDeg: this._latDeg, friction: this._friction });
    return atmoOceanSpec('earth-sun-moon', { moonDeg: this._moonDeg });
  }

  _checkFinds() {
    const s = this.stage < 0 ? 0 : this.stage;
    const sp = this._spec();
    if (s === 0 && sp.rainShadowStrong && !this._found.rain) {
      this._found.rain = true;
      this.celebrate?.(360, 175);
    } else if (s === 1 && sp.isGeostrophic && !this._found.geo) {
      this._found.geo = true;
      this.celebrate?.(340, 250);
    } else if (s === 2 && sp.isSpring && !this._found.spring) {
      this._found.spring = true;
      this.celebrate?.(300, 250);
    }
  }

  pointerDown(pt) {
    const s = this.stage < 0 ? 0 : this.stage;
    const pk = this._handles.peakHandle;
    if (s === 0 && pk && Math.hypot(pt.x - pk.x, pt.y - pk.y) <= pk.r + 12) {
      this._drag = 'peak';
      return true;
    }
    const mn = this._handles.moonHandle;
    if (s === 2 && mn && Math.hypot(pt.x - mn.x, pt.y - mn.y) <= mn.r + 12) {
      this._drag = 'moon';
      return true;
    }
    return false;
  }

  pointerMove(pt) {
    if (!this._drag) return false;
    if (this._drag === 'peak' && this._handles.peakHandle) {
      const pk = this._handles.peakHandle;
      const km = ((pk.groundY - pt.y) / pk.maxPeakH) * 5.0;
      this._peakKm = Math.round(Math.max(1.0, Math.min(4.8, km)) * 5) / 5;
      return false;
    }
    if (this._drag === 'moon' && this._handles.moonHandle) {
      const mn = this._handles.moonHandle;
      const deg = ((-Math.atan2(pt.y - mn.cy, pt.x - mn.cx) * 180) / Math.PI + 360) % 360;
      this._moonDeg = Math.round(deg / 5) * 5 % 360;
      return false;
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
    drawBackdrop(ctx, c, 'plain', { setting: 'none' });
    const s = this.stage < 0 ? 0 : this.stage;
    const sp = this._spec();

    this._handles = drawAtmoOcean(ctx, c, sp, { x: 10, y: 10, w: W - 20, h: H - 68 }, t) || {};

    let chips;
    if (s === 0) {
      const stCol = sp.rainShadowStrong ? c.good : c.warning;
      chips = [
        { text: `Peak ${sp.peakKm.toFixed(1)} km`, variant: 'outline', tone: c.warning },
        { text: `LCL ${sp.lclKm} km`, variant: 'outline', tone: c.accent },
        { text: sp.rainShadowStrong ? 'Strong Rain Shadow' : 'Raise peak above LCL', variant: 'tint', tone: stCol },
      ];
    } else if (s === 1) {
      const stCol = sp.isGeostrophic ? c.good : c.accent;
      chips = [
        { text: `Wind ${sp.windKt} kt`, variant: 'outline', tone: c.accent },
        { text: `Deflect ${Math.abs(Math.round(sp.deflectDeg))}\u00b0`, variant: 'outline', tone: c.s5 },
        { text: sp.isGeostrophic ? 'Geostrophic Flow' : sp.isEquator ? 'Equator (f = 0)' : 'Set 0 Friction', variant: 'tint', tone: stCol },
      ];
    } else {
      const stCol = sp.isSpring ? c.good : sp.isNeap ? c.s5 : c.warning;
      chips = [
        { text: sp.phaseName, variant: 'outline', tone: c.stroke },
        { text: `Range ${sp.tidalRangeM} m`, variant: 'outline', tone: c.accent },
        { text: sp.isSpring ? 'Spring Tide Peak' : sp.isNeap ? 'Neap Tide (Min)' : 'Align 0\u00b0 / 180\u00b0', variant: 'tint', tone: stCol },
      ];
    }
    chipRow(ctx, c, chips, W / 2, H - 30, { align: 'center', size: 15, display: true });
  }
}
export default AtmoOceanShowcaseScene;
