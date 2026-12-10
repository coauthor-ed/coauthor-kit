/**
 * IndiaThematicMapShowcaseScene - Wave 4A E3 showcase (GeoMap + SimProjection + GeoTerrain).
 *
 * Beats (4):
 *   0 India Thematic & Corridor: Survey of India boundary (CREDIT_INDIA), proportional metro
 *     cities / dot-density / monsoon isohyets, animated Golden Quadrilateral route, real scale
 *     bar (d3.geoDistance), and North arrow.
 *   1 World Projections & Distortion: 6-projection switcher (Mercator, Cylindrical Equal-Area,
 *     Albers Conic, Azimuthal Equidistant, Orthographic, Natural Earth) with true geodesic
 *     Tissot indicatrix circles and New Delhi -> New York Great Circle vs Rhumb Line comparison.
 *   2 World 24 Time Zones, IST (+5:30) & IDL: interactive UTC clock slider + click-to-probe
 *     longitude showing 24 hourly bands, IST 82.5 deg E highlight, and IDL 180 deg date jump.
 *   3 Cutaway Strata & Seismic Shadow Zones: anticline strata block (water table, well,
 *     oil/gas trap) beside Earth cross-section driven by GeoTerrain.seismicShadowPaths
 *     (P-wave shadow 105-145 deg, S-wave shadow > 105 deg).
 *
 * LEGAL COMPLIANCE: Uses ONLY SimGeo 'land' (no country borders) and Survey of India 'india'
 * via GeoMap.drawIndia() with CREDIT_INDIA on every India/world map. Never loads 'countries'.
 * ASCII only. Zero hardcoded hex/rgb colours.
 */
import { SimScene } from 'simulations/base/kit/SimScene.js';
import {
  W, H, alpha, darken, lighten, chipRow, pill, drawCard, rr, font, drawBackdrop, clamp, clamp01,
} from 'simulations/base/kit/SimLook.js';
import { GEO_COLOR_MAP } from 'simulations/base/kit/GeoLook.js';
import {
  loadMap, makeView, drawLand, drawIndia, drawRivers, drawPropSymbols, drawDotDensity,
  drawIsolines, drawRoute, drawScaleBar, drawNorthArrow, drawStrataBlock, CREDIT_INDIA,
} from 'simulations/base/kit/GeoMap.js';
import {
  PROJECTION_KINDS, PROJECTION_META, projectionSpec, drawTissotIndicatrix,
  drawGreatCircleVsRhumb, drawTimeZoneClock,
} from 'simulations/base/kit/SimProjection.js';
import { seismicShadowPaths } from 'simulations/base/kit/GeoTerrain.js';

const B_INDIA = 0, B_PROJ = 1, B_TZ = 2, B_EARTH = 3;

const INDIA_CITIES = [
  { id: 'DEL', label: 'Delhi', lon: 77.21, lat: 28.61, value: 32.9, tone: 6 },
  { id: 'BOM', label: 'Mumbai', lon: 72.88, lat: 19.08, value: 21.3, tone: 1 },
  { id: 'CCU', label: 'Kolkata', lon: 88.36, lat: 22.57, value: 15.3, tone: 2 },
  { id: 'BLR', label: 'Bengaluru', lon: 77.59, lat: 12.97, value: 13.6, tone: 3, labelDx: -14, labelDy: 10, labelAlign: 'right' },
  { id: 'MAA', label: 'Chennai', lon: 80.27, lat: 13.08, value: 11.8, tone: 7, labelDx: 14, labelDy: 10, labelAlign: 'left' },
  { id: 'HYD', label: 'Hyderabad', lon: 78.49, lat: 17.39, value: 10.8, tone: 5 },
  { id: 'AMD', label: 'Ahmedabad', lon: 72.57, lat: 23.02, value: 8.6, tone: 8 },
  { id: 'COK', label: 'Kochi', lon: 76.27, lat: 9.93, value: 3.4, tone: 4 },
];

// Golden Quadrilateral highway corridor (Delhi -> Mumbai -> Chennai -> Kolkata -> Delhi)
const GOLDEN_QUAD = [
  [77.21, 28.61], [72.57, 23.02], [72.88, 19.08], [77.59, 12.97],
  [80.27, 13.08], [83.30, 17.69], [88.36, 22.57], [83.00, 25.32], [77.21, 28.61],
];

// Representative annual monsoon rainfall isohyets (cm) across India
const RAIN_ISOHYETS = [
  { value: 50, coords: [[69.5, 24.0], [72.5, 26.8], [75.0, 29.8], [76.2, 32.5]], tone: 2 },
  { value: 100, coords: [[73.0, 21.2], [76.5, 23.8], [79.5, 27.2], [82.0, 29.2]], tone: 3 },
  { value: 200, coords: [[73.4, 18.8], [74.2, 15.2], [75.5, 11.5], [76.5, 9.0]], tone: 1 },
  { value: 250, coords: [[88.0, 22.8], [89.8, 25.6], [92.5, 26.8], [94.8, 27.6]], tone: 5 },
];

const STRATA_LAYERS = [
  { key: 'strata1', thick: 0.16 },
  { key: 'strata2', thick: 0.22 },
  { key: 'strata4', thick: 0.28 },
  { key: 'strata5', thick: 0.34 },
];

export class IndiaThematicMapShowcaseScene extends SimScene {
  static ARIA_LABEL =
    'Interactive geography showcase: Survey of India thematic map with proportional cities, Golden Quadrilateral corridor and scale bar; ' +
    'world map projection switcher with Tissot distortion ellipses and Great Circle vs Rhumb Line; 24-zone UTC/IST/IDL clock; ' +
    'and cutaway strata block beside Earth seismic P-wave and S-wave shadow zones.';
  static BEAT_STEP_MAP = [[{ idx: B_INDIA }], [{ idx: B_PROJ }], [{ idx: B_TZ }], [{ idx: B_EARTH }]];
  static COLOR_MAP = GEO_COLOR_MAP;
  static CONTROLS = [
    {
      type: 'segmented', id: 'layer', label: 'Thematic Layer:', value: 'symbols',
      options: [
        { value: 'symbols', label: 'Cities + Route' },
        { value: 'dots', label: 'Dot Density' },
        { value: 'isolines', label: 'Isohyets' },
      ],
    },
    { type: 'button', id: 'replayRoute', label: 'Replay Corridor' },
    {
      type: 'select', id: 'projection', label: 'Projection:', value: 'mercator',
      options: PROJECTION_KINDS.map((k) => ({ value: k, label: PROJECTION_META[k].label })),
    },
    { type: 'toggle', id: 'tissot', label: 'Tissot Ellipses', value: true },
    { type: 'toggle', id: 'routes', label: 'GC vs Rhumb', value: true },
    { type: 'slider', id: 'utc', label: 'UTC Time (h):', min: 0, max: 23.5, step: 0.5, value: 12, suffix: ' h' },
    { type: 'slider', id: 'wave', label: 'Seismic Wavefront:', min: 0.1, max: 1, step: 0.05, value: 1 },
    { type: 'button', id: 'replayWave', label: 'Trigger Quake' },
  ];

  constructor(container, config) {
    super(container, config);
    this.map = null;
    this.indiaView = null;
    this.projView = null;
    this.tzView = null;
    this.layer = 'symbols';
    this.projKind = 'mercator';
    this.showTissot = true;
    this.showRoutes = true;
    this.utcHours = 12;
    this.probeLon = null;
    this.routeProg = 0;
    this.routeAnim = true;
    this.waveProg = 0.1;
    this.waveAnim = true;
    this.selectedCity = null;
    this.cityHits = [];
  }

  async setup() {
    this.map = await loadMap(['land', 'india', 'rivers']);
    await super.setup();
    const mapBox = { x: 24, y: 66, w: W - 48, h: 392 };
    this.indiaView = await makeView(this._ctx, {
      kind: 'naturalEarth',
      box: mapBox,
      extent: [[67, 6], [98, 37.5]],
      pad: 14,
      graticule: [5, 5],
    });
    this.projView = await projectionSpec(this.projKind, mapBox, { ctx: this._ctx });
    this.tzView = await projectionSpec('cylindricalEqualArea', { x: 24, y: 74, w: W - 48, h: 356 }, {
      ctx: this._ctx, pad: 4, rotate: [0, 0, 0],
    });
    this.animateFor(2600);
  }

  async rebuildProjection() {
    if (!this._ctx) return;
    const mapBox = { x: 24, y: 66, w: W - 48, h: 392 };
    this.projView = await projectionSpec(this.projKind, mapBox, { ctx: this._ctx });
    this.animateFor(400);
  }

  enter(stage) {
    if (stage === B_INDIA) {
      this.routeProg = 0;
      this.routeAnim = true;
    } else if (stage === B_EARTH) {
      this.waveProg = 0.08;
      this.waveAnim = true;
    }
  }

  isControlHidden(id) {
    const s = this.stage;
    if (id === 'layer' || id === 'replayRoute') return s !== B_INDIA;
    if (id === 'projection' || id === 'tissot' || id === 'routes') return s !== B_PROJ;
    if (id === 'utc') return s !== B_TZ;
    if (id === 'wave' || id === 'replayWave') return s !== B_EARTH;
    return false;
  }

  getControlValue(id) {
    if (id === 'layer') return this.layer;
    if (id === 'projection') return this.projKind;
    if (id === 'tissot') return this.showTissot;
    if (id === 'routes') return this.showRoutes;
    if (id === 'utc') return this.utcHours;
    if (id === 'wave') return Math.round(this.waveProg * 100) / 100;
    return undefined;
  }

  onControlChange(id, v) {
    if (!this._guard(id)) return;
    if (id === 'layer') this.layer = String(v);
    else if (id === 'replayRoute') { this.routeProg = 0; this.routeAnim = true; }
    else if (id === 'projection') { this.projKind = String(v); this.rebuildProjection(); }
    else if (id === 'tissot') this.showTissot = !!v;
    else if (id === 'routes') this.showRoutes = !!v;
    else if (id === 'utc') this.utcHours = clamp(Number(v), 0, 23.5);
    else if (id === 'wave') { this.waveProg = clamp(Number(v), 0.1, 1); this.waveAnim = false; }
    else if (id === 'replayWave') { this.waveProg = 0.08; this.waveAnim = true; }
    this.animateFor(600);
    this.requestUiUpdate?.();
  }

  busy() {
    return (this.stage === B_INDIA && this.routeAnim) || (this.stage === B_EARTH && this.waveAnim);
  }

  update(d) {
    if (this.stage === B_INDIA && this.routeAnim) {
      this.routeProg = Math.min(1, this.routeProg + d * 0.42);
      if (this.routeProg >= 1) this.routeAnim = false;
    }
    if (this.stage === B_EARTH && this.waveAnim) {
      this.waveProg = Math.min(1, this.waveProg + d * 0.48);
      if (this.waveProg >= 1) {
        this.waveAnim = false;
        this.requestUiUpdate?.();
      }
    }
  }

  pointerDown(p) {
    if (this.stage === B_INDIA && this.cityHits.length) {
      let best = null, bestD = 28;
      for (const h of this.cityHits) {
        const d = Math.hypot(p.x - h.x, p.y - h.y);
        if (d < Math.max(h.r + 6, bestD)) { bestD = d; best = h.point; }
      }
      this.selectedCity = best ? best.id : null;
      this.animateFor(300);
    } else if (this.stage === B_TZ && this.tzView?.proj?.invert) {
      const b = this.tzView.box;
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
        const ll = this.tzView.proj.invert([p.x, p.y]);
        if (ll && Number.isFinite(ll[0])) {
          this.probeLon = clamp(ll[0], -180, 180);
          this.animateFor(300);
        }
      }
    }
  }

  draw(ctx, c) {
    drawBackdrop(ctx, c, 'plain', { setting: 'none' });
    if (!this.map) return;
    if (this.stage === B_INDIA) this.drawIndiaBeat(ctx, c);
    else if (this.stage === B_PROJ) this.drawProjectionBeat(ctx, c);
    else if (this.stage === B_TZ) this.drawTimeZoneBeat(ctx, c);
    else this.drawEarthBeat(ctx, c);
  }

  drawMapFrame(ctx, c, box) {
    rr(ctx, box.x, box.y, box.w, box.h, 12);
    ctx.fillStyle = c.mapOcean ?? c.seaDeep;
    ctx.fill();
    ctx.strokeStyle = alpha(c.stroke, 0.75);
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  drawIndiaBeat(ctx, c) {
    const v = this.indiaView;
    if (!v) return;
    const b = v.box;
    this.drawMapFrame(ctx, c, b);

    ctx.save();
    rr(ctx, b.x, b.y, b.w, b.h, 12);
    ctx.clip();
    // Graticule
    ctx.beginPath();
    v.path.context(ctx)(v.graticule);
    ctx.strokeStyle = alpha(c.label, 0.12);
    ctx.lineWidth = 1;
    ctx.stroke();
    // Surrounding landmass silhouette (no borders), then official Survey of India boundary
    drawLand(ctx, v, c, this.map.land, { fill: alpha(c.mapLand ?? c.elevLow, 0.45), stroke: alpha(c.stroke, 0.35), lineWidth: 1 });
    drawIndia(ctx, v, c, this.map.india, {
      fill: alpha(c.elevLow, 0.36),
      stroke: c.label,
      lineWidth: 1.8,
      credit: false,
    });
    drawRivers(ctx, v, c, this.map.rivers, { names: ['Ganges', 'Brahmaputra', 'Indus'], width: 1.8 });

    if (this.layer === 'dots') {
      const indiaFeat = { ...this.map.india, id: 'IND' };
      drawDotDensity(ctx, v, c, [indiaFeat], { IND: 1420 }, {
        valuePerDot: 10, dotR: 2.3, tone: c.s2, seed: 42, legendText: '1 dot = 10M population',
      });
    } else if (this.layer === 'isolines') {
      drawIsolines(ctx, v, c, RAIN_ISOHYETS, { unit: 'cm', width: 2.4 });
    }

    // Animated Golden Quadrilateral highway corridor
    drawRoute(ctx, v, c, GOLDEN_QUAD, this.routeProg, {
      tone: c.warning, width: 3.4, arrows: true, arrowEvery: 78,
    });

    this.cityHits = this.layer === 'symbols'
      ? drawPropSymbols(ctx, v, c, INDIA_CITIES, {
          minR: 6, maxR: 21, showLabels: true, unit: 'M',
          legendTitle: 'Metro Pop.', legendValues: [30, 15, 5],
          highlightId: this.selectedCity,
        })
      : [];
    ctx.restore();

    // Scale bar, North arrow, and mandatory Survey of India credit
    drawScaleBar(ctx, v, c, b.x + b.w - 166, b.y + 12);
    drawNorthArrow(ctx, c, b.x + 36, b.y + 38, { size: 24 });
    pill(ctx, c, CREDIT_INDIA, b.x + b.w - 8, b.y + b.h - 18, {
      align: 'right', size: 14, variant: 'outline', tone: c.stroke,
    });

    const active = INDIA_CITIES.find((ct) => ct.id === this.selectedCity);
    const chips = [
      { text: 'India Thematic Map', variant: 'tint', tone: c.accent },
      { text: 'Golden Quadrilateral', variant: 'outline', tone: c.warning },
    ];
    if (active) chips.push({ text: `${active.label}: ${active.value}M`, variant: 'tint', tone: c.good });
    chipRow(ctx, c, chips, W / 2, 32, { align: 'center', size: 15, display: true });
    pill(ctx, c, 'Tap any city to inspect population; scale bar uses live km/px.', W / 2, H - 24, {
      size: 14, variant: 'outline', tone: c.stroke,
    });
  }

  drawProjectionBeat(ctx, c) {
    const v = this.projView;
    if (!v) return;
    const b = v.box;
    this.drawMapFrame(ctx, c, b);

    ctx.save();
    rr(ctx, b.x, b.y, b.w, b.h, 12);
    ctx.clip();
    ctx.beginPath();
    v.path.context(ctx)({ type: 'Sphere' });
    ctx.fillStyle = c.seaDeep;
    ctx.fill();
    ctx.strokeStyle = alpha(c.accent, 0.55);
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.beginPath();
    v.path.context(ctx)(v.graticule);
    ctx.strokeStyle = alpha(c.label, 0.14);
    ctx.lineWidth = 1;
    ctx.stroke();

    // World 'land' silhouette (no country borders) + Survey of India boundary overlay
    drawLand(ctx, v, c, this.map.land, { fill: alpha(c.elevLow, 0.72), stroke: alpha(darken(c.elevLow, 0.35), 0.7), lineWidth: 0.9 });
    drawIndia(ctx, v, c, this.map.india, { fill: alpha(c.warning, 0.42), stroke: c.warning, lineWidth: 1.5, credit: false });

    if (this.showTissot) {
      drawTissotIndicatrix(ctx, v, c, { stepDeg: 30, radiusDeg: 5, tone: c.s4 });
    }
    let stats = null;
    if (this.showRoutes) {
      stats = drawGreatCircleVsRhumb(ctx, v, c, [77.21, 28.61], [-74.01, 40.71], {
        fromLabel: 'Delhi', toLabel: 'New York', gcTone: c.good, rhumbTone: c.warning,
      });
    }
    ctx.restore();

    const meta = PROJECTION_META[this.projKind] ?? PROJECTION_META.naturalEarth1;
    const chips = [
      { text: meta.label, variant: 'tint', tone: c.accent },
      { text: meta.property, variant: 'outline', tone: c.s5 },
    ];
    if (stats) {
      chips.push({ text: `GC ${stats.gcKm.toLocaleString('en-IN')} km`, variant: 'tint', tone: c.good });
      chips.push({ text: `Rhumb ${stats.rhumbKm.toLocaleString('en-IN')} km`, variant: 'outline', tone: c.warning });
    }
    chipRow(ctx, c, chips, W / 2, 32, { align: 'center', size: 14, display: true });
    pill(ctx, c, CREDIT_INDIA, b.x + b.w - 8, b.y + b.h - 18, {
      align: 'right', size: 14, variant: 'outline', tone: c.stroke,
    });
    pill(ctx, c, meta.note, W / 2, H - 24, {
      size: 14, variant: 'outline', tone: c.stroke,
    });
  }

  drawTimeZoneBeat(ctx, c) {
    const v = this.tzView;
    if (!v) return;
    const b = v.box;
    this.drawMapFrame(ctx, c, b);

    ctx.save();
    rr(ctx, b.x, b.y, b.w, b.h, 12);
    ctx.clip();
    drawLand(ctx, v, c, this.map.land, { fill: alpha(c.elevLow, 0.65), stroke: alpha(darken(c.elevLow, 0.35), 0.65), lineWidth: 0.9 });
    drawIndia(ctx, v, c, this.map.india, { fill: alpha(c.warning, 0.45), stroke: c.warning, lineWidth: 1.5, credit: false });
    ctx.restore();

    const info = drawTimeZoneClock(ctx, v, c, b, {
      utcHours: this.utcHours,
      highlightZone: 5.5,
      showIDL: true,
      probeLon: this.probeLon,
    });

    chipRow(ctx, c, [
      { text: `UTC 0\u00b0: ${info.utc.label}`, variant: 'outline', tone: c.accent },
      { text: `IST +5:30: ${info.highlight.label}`, variant: 'tint', tone: c.warning },
      { text: '24 Time Zones', variant: 'outline', tone: c.s1 },
    ], W / 2, 34, { align: 'center', size: 15, display: true });
    pill(ctx, c, CREDIT_INDIA, b.x + b.w - 8, b.y + b.h - 54, {
      align: 'right', size: 14, variant: 'outline', tone: c.stroke,
    });
    pill(ctx, c, 'Tap any longitude for local time; 180\u00b0 IDL jumps a calendar day.', W / 2, H - 22, {
      size: 14, variant: 'outline', tone: c.stroke,
    });
  }

  drawEarthBeat(ctx, c) {
    chipRow(ctx, c, [
      { text: 'Anticline Trap & Aquifer', variant: 'outline', tone: c.s2 },
      { text: 'P-Shadow 105\u00b0\u2013145\u00b0', variant: 'tint', tone: c.s1 },
      { text: 'S-Shadow > 105\u00b0', variant: 'tint', tone: c.s6 },
    ], W / 2, 30, { align: 'center', size: 15, display: true });

    // Left card: 2.5D Strata block with water table, well & oil/gas anticline cap
    const leftBox = { x: 24, y: 74, w: 300, h: 368 };
    drawCard(ctx, c, leftBox.x, leftBox.y, leftBox.w, leftBox.h, 1, { r: 12 });

    const block = { x: 40, y: 148, w: 266, h: 218 };
    const deform = (x, y) => [x, y - 0.14 * Math.exp(-(((x - 0.44) / 0.28) ** 2))];
    const mapPt = drawStrataBlock(ctx, c, block, {
      layers: STRATA_LAYERS,
      deform,
      endLines: true,
      grain: 95,
      waterTable: { y: (x) => 0.56 + 0.05 * Math.sin(x * Math.PI) },
      well: { x: 0.76, depth: 0.84, waterY: 0.58, pump: true },
      oilGasCap: { x: 0.44, width: 0.34, topY: 0.24, thick: 0.22, gasFrac: 0.32, oilFrac: 0.38 },
    });

    const pGas = mapPt(0.44, 0.29);
    const pWell = mapPt(0.76, 0.02);
    pill(ctx, c, 'Gas / Oil Trap', pGas[0] - 8, leftBox.y + 30, { size: 14, variant: 'tint', tone: c.warning, display: true });
    pill(ctx, c, 'Well', pWell[0], pWell[1] - 32, { size: 14, variant: 'tint', tone: c.bad, display: true });
    pill(ctx, c, 'Water Table', leftBox.x + 92, leftBox.y + leftBox.h - 26, { size: 14, variant: 'tint', tone: c.seaShallow ?? c.water, display: true });

    // Right card: Earth seismic P/S shadow zone cross-section via GeoTerrain.seismicShadowPaths
    const rightBox = { x: 344, y: 74, w: 312, h: 368 };
    drawCard(ctx, c, rightBox.x, rightBox.y, rightBox.w, rightBox.h, 1, { r: 12 });

    const cx = rightBox.x + rightBox.w / 2;
    const cy = rightBox.y + 188;
    const R = 124;
    const spec = seismicShadowPaths({ radius: R, progress: this.waveProg });
    const toCv = ([x, y]) => [cx + x, cy - y];

    ctx.save();
    // Mantle, liquid outer core, solid inner core
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fillStyle = alpha(c.strata3, 0.78); ctx.fill();
    ctx.strokeStyle = c.strata5; ctx.lineWidth = 4; ctx.stroke();

    ctx.beginPath(); ctx.arc(cx, cy, spec.coreRadius, 0, Math.PI * 2);
    ctx.fillStyle = alpha(c.magma, 0.85); ctx.fill();
    ctx.strokeStyle = darken(c.magma, 0.35); ctx.lineWidth = 2; ctx.stroke();

    ctx.beginPath(); ctx.arc(cx, cy, spec.innerCoreRadius, 0, Math.PI * 2);
    ctx.fillStyle = c.warning; ctx.fill();

    // Highlight P-wave shadow arcs (105..145 deg on both sides from top epicenter)
    const epRad = -Math.PI / 2;
    for (const side of [-1, 1]) {
      const a0 = epRad + side * (105 * Math.PI / 180);
      const a1 = epRad + side * (145 * Math.PI / 180);
      ctx.beginPath();
      ctx.arc(cx, cy, R + 7, Math.min(a0, a1), Math.max(a0, a1));
      ctx.strokeStyle = c.s4;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    // Draw P-wave (mantle + core-refracted PKP) and S-wave (mantle + core-blocked) rays
    const drawRayList = (rays, col, dashed, lw) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.lineCap = 'round';
      ctx.setLineDash(dashed ? [4, 4] : []);
      for (const ray of rays) {
        if (ray.pts.length < 2) continue;
        ctx.beginPath();
        ray.pts.forEach((pt, i) => {
          const [px, py] = toCv(pt);
          i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        });
        ctx.stroke();
      }
      ctx.setLineDash([]);
    };
    drawRayList(spec.pMantle, c.s1, false, 1.8);
    drawRayList(spec.pCore, c.s1, false, 2.0);
    drawRayList(spec.sMantle, c.s6, true, 1.7);
    drawRayList(spec.sBlocked, c.s6, true, 1.7);

    // Epicenter beacon at top
    ctx.beginPath();
    ctx.arc(cx, cy - R, 7, 0, Math.PI * 2);
    ctx.fillStyle = c.bad;
    ctx.fill();
    ctx.strokeStyle = c.label;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    pill(ctx, c, 'Epicenter (0\u00b0)', cx, rightBox.y + 24, { size: 14, variant: 'tint', tone: c.bad, display: true });
    pill(ctx, c, 'Outer Core blocks S-waves', cx, rightBox.y + rightBox.h - 24, {
      size: 14, variant: 'outline', tone: c.magma, display: true,
    });

    // Bottom caption
    pill(ctx, c, 'P-waves refract in liquid outer core (105\u00b0\u2013145\u00b0); S-waves stop at 105\u00b0.', W / 2, H - 22, {
      size: 14, variant: 'outline', tone: c.stroke,
    });
  }
}
