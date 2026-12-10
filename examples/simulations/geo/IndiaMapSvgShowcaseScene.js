/**
 * IndiaMapSvgShowcaseScene - showcases promoted kit/GeoMapSvg.js:
 *   Interactive SVG Survey of India map + monsoon advance/retreat isochrones +
 *   tappable 28-state centroids (strictly Survey of India layer + credit).
 *
 * Strictly ASCII-only. Zero hardcoded hex/rgb colours. Implements getControlValue(id).
 */
import { DomSimulation } from 'simulations/base/DomSimulation.js';
import { SIM_LOOK_DOM_CSS } from 'simulations/base/kit/SimLookDom.js';
import { svgStage, SIM_SVG_CSS, chip, cardHtml } from 'simulations/base/kit/SimSvg.js';
import {
  loadIndia, indiaView, mapSvg, mapEnd, creditSvg, mapText, pinSvg,
  MONSOON_ADVANCE, MONSOON_RETREAT, monsoonLinesSvg, monsoonReachedBy,
  INDIA_STATE_CENTROIDS, nearestState,
} from 'simulations/base/kit/GeoMapSvg.js';

const SCENE_CSS = `
.ims-root { padding: var(--sim-space-3) var(--sim-space-4); display: flex; flex-direction: column; gap: var(--sim-space-2); }
.ims-head { display: flex; align-items: center; justify-content: center; gap: var(--sim-space-2); flex-wrap: wrap; min-height: 32px; }
.ims-body { position: relative; width: 100%; }
.ims-note { margin: 0; text-align: center; font: 700 var(--sim-text-sm)/1.35 var(--sim-font); color: var(--sim-label-muted); }
`;

export class IndiaMapSvgShowcaseScene extends DomSimulation {
  static SETTING = 'none';
  static WIDTH = 680;
  static HEIGHT = 520;
  static PORTRAIT_WIDTH = 390;
  static PORTRAIT_HEIGHT = 680;
  static LAYOUT = 'fit';
  static BEAT_STEP_MAP = [[{ idx: 0 }]];
  static ARIA_LABEL = 'Interactive SVG Survey of India map with advancing and retreating monsoon isochrones and 28 tappable state centroids.';

  static CONTROLS = [
    {
      type: 'segmented',
      id: 'monsoonMode',
      label: 'Isochrones:',
      value: 'advance',
      options: [
        { value: 'advance', label: 'Advancing (May-Jul)' },
        { value: 'retreat', label: 'Retreating (Sep-Oct)' },
        { value: 'both', label: 'Both' },
      ],
    },
  ];

  async setup() {
    this.geo = null;
    this.monsoonMode = 'advance';
    this.selectedState = INDIA_STATE_CENTROIDS.find((s) => s.code === 'MH') ?? INDIA_STATE_CENTROIDS[0];
    this.stage = null;
    this._mapView = null;
    this._pd = null;
    await super.setup();
    this.render({
      css: SIM_LOOK_DOM_CSS + SIM_SVG_CSS + SCENE_CSS,
      rootClass: 'sl-backdrop ims-root',
    });
    this.mountMap();
    this.relayout();
    loadIndia()
      .then((g) => {
        this.geo = g;
        this.paintMap();
      })
      .catch(() => {});
  }

  getControlValue(id) {
    if (id === 'monsoonMode') return this.monsoonMode;
    return undefined;
  }

  onControlChange(id, v) {
    if (id === 'monsoonMode') {
      this.monsoonMode = String(v);
      this.paintMap();
      this.requestUiUpdate?.();
    }
  }

  _clearStage() {
    if (this.stage && this._pd) {
      this.stage.wrap.removeEventListener('pointerdown', this._pd);
      this._pd = null;
    }
    this.stage?.destroy();
    this.stage = null;
    this._mapView = null;
  }

  mountMap() {
    this._clearStage();
    this.root.innerHTML = `<div class="ims-head" data-ims-head></div>`
      + `<div class="ims-body" data-ims-body></div>`
      + `<p class="ims-note">Tap any Indian State dot on the Survey of India map to inspect its normal monsoon arrival &amp; withdrawal dates.</p>`;
    const host = this.root.querySelector('[data-ims-body]');
    this.stage = svgStage(host, {
      height: 430,
      portraitHeight: 540,
      label: 'Survey of India SVG map with monsoon isochrones and 28 tappable state centroids',
    });
    this._pd = (e) => {
      if (!this._mapView) return;
      const p = this.stage.point(e);
      const hit = nearestState(this._mapView, p.x, p.y, { statesOnly: true, maxDist: 48 });
      if (hit) {
        this.selectedState = hit;
        this.paintMap();
      }
    };
    this.stage.wrap.addEventListener('pointerdown', this._pd);
    this.stage.onResize(() => this.paintMap());
    this.paintMap();
  }

  paintMap() {
    if (!this.stage) return;
    const head = this.root.querySelector('[data-ims-head]');
    const modeLbl = this.monsoonMode === 'advance' ? 'Advancing SW Monsoon'
      : this.monsoonMode === 'retreat' ? 'Retreating Monsoon' : 'Advance & Retreat Overlay';
    if (head) {
      head.innerHTML = chip('GeoMapSvg: Survey of India', 0, 0, { tone: 1, size: 'big', static: true })
        + chip(modeLbl, 0, 0, { tone: this.monsoonMode === 'retreat' ? 8 : 6, size: 'sm', static: true });
    }
    const st = this.stage;
    if (!this.geo) {
      st.render(`<text x="${(st.W / 2).toFixed(1)}" y="${(st.H / 2).toFixed(1)}" text-anchor="middle" style="fill:var(--sim-label-muted);font:700 16px var(--sim-font)">Loading Survey of India boundary...</text>`);
      return;
    }
    const P = st.portrait;
    const mapBox = P
      ? { x: 4, y: 4, w: st.W - 8, h: Math.min(368, Math.round(st.W * 1.0)) }
      : { x: 4, y: 4, w: Math.min(410, Math.round(st.W * 0.63)), h: st.H - 8 };
    const v = indiaView(this.geo, mapBox);
    this._mapView = v;

    let svg = mapSvg(v, { dry: this.monsoonMode === 'retreat' });

    const sel = this.selectedState;
    const advHit = sel ? monsoonReachedBy(MONSOON_ADVANCE, [sel.lon, sel.lat]) : null;
    const retHit = sel ? monsoonReachedBy(MONSOON_RETREAT, [sel.lon, sel.lat]) : null;

    if (this.monsoonMode === 'advance' || this.monsoonMode === 'both') {
      svg += monsoonLinesSvg(v, MONSOON_ADVANCE, {
        tone: 'var(--sim-series-6)',
        lit: advHit && this.monsoonMode === 'advance' ? [advHit.date] : null,
        labels: this.monsoonMode !== 'both',
      });
    }
    if (this.monsoonMode === 'retreat' || this.monsoonMode === 'both') {
      svg += monsoonLinesSvg(v, MONSOON_RETREAT, {
        tone: 'var(--sim-series-8)',
        lit: retHit && this.monsoonMode === 'retreat' ? [retHit.date] : null,
        labels: true,
      });
    }

    const states = INDIA_STATE_CENTROIDS.filter((s) => s.kind === 'state');
    for (const s of states) {
      const q = v.at([s.lon, s.lat]);
      if (!q) continue;
      const isSel = sel && s.code === sel.code;
      svg += pinSvg(q[0], q[1], {
        r: isSel ? 7 : 3.5,
        c: isSel ? 'var(--sim-series-2)' : 'var(--sim-accent)',
        strokeWidth: isSel ? 2.8 : 1.5,
      });
    }
    if (sel) {
      const q = v.at([sel.lon, sel.lat]);
      if (q) {
        const anchor = q[0] > mapBox.x + mapBox.w * 0.65 ? 'end' : 'start';
        const dx = anchor === 'end' ? -10 : 10;
        svg += mapText(q[0] + dx, q[1] + 5, sel.name, { anchor, size: 14 });
      }
    }

    svg += creditSvg(v, { size: P ? 12 : 13 }) + mapEnd(v);

    const cardX = P ? 4 : mapBox.x + mapBox.w + 14;
    const cardY = P ? mapBox.y + mapBox.h + 12 : 14;
    const cardW = P ? st.W - 8 : Math.max(180, st.W - cardX - 4);
    const over = cardHtml(cardX, cardY, cardW, sel ? `${sel.name} (${sel.code})` : 'Tap a State', [
      { label: 'Coords', value: sel ? `${sel.lat.toFixed(1)}N, ${sel.lon.toFixed(1)}E` : '-', tone: 1 },
      { label: 'Advance by', value: advHit ? advHit.date : 'after 8 July', tone: 6 },
      { label: 'Retreat by', value: retHit ? retHit.date : 'after 15 Oct', tone: 8 },
      { label: 'Centroids', value: '28 States + 8 UTs', tone: 3 },
    ], { tone: 1 });

    st.render(svg, over);
  }

  refreshTheme() {
    this.paintMap();
  }

  destroy() {
    this._clearStage();
    super.destroy();
  }
}
