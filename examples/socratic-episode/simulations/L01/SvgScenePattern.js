// SvgScenePattern - pattern reference for illustrated SvgScene companions in socratic-episode@1.
// NOT wired into les-01.json; copy this skeleton when a course already uses SvgScene art kits
// (for example AirDraw / MangoKit / panelSvg). Key rules shown here:
//   1. Import SvgScene from 'simulations/base/kit/SimSvg.js' (paint(st), pointerDown(p), stageHeight(st))
//   2. static PORTRAIT_BREAKPOINT_PX = 420 (prevents 520px desktop episode column from flipping portrait)
//   3. Compact stageHeight(st): SvgScene IGNORES static HEIGHT for rendering! Use <= 340 landscape so
//      BOTH the SVG diagram AND the episode segmented control bar fit cleanly above the footer on 1280x720
//   4. Spoiler-free setup state: NEVER branch on bare Array.isArray(this._episodeInteractiveControls)
//      (that is true for BOTH setup [] and observe ['price']!). Branch on this._isRevealed() / stepIndex
//      so predict/reason/confidence show only the initial setup (no answer bars/arrows/readout!).
//   5. Direct pointer click + control bar parity via this._guard(id) and this.recordObservation()
//   6. Zero hardcoded colors (var(--sim-*) tokens only) + 'Nunito Rupee' ahead of var(--sim-font)
import { SvgScene } from 'simulations/base/kit/SimSvg.js';

export class SvgScenePattern extends SvgScene {
  static BEAT_STEP_MAP = [[{ idx: 0, dwellMs: null }], [{ idx: 1, dwellMs: null }]];
  static WIDTH = 620;
  static HEIGHT = 340;
  static PORTRAIT_BREAKPOINT_PX = 420;
  static CONTROLS = [
    {
      id: 'price',
      type: 'segmented',
      label: 'Market price',
      options: ['Rs 50 / kg', 'Rs 100 / kg', 'Rs 150 / kg'],
      value: 'Rs 150 / kg',
    },
  ];
  static ARIA_LABEL = 'Illustrated market stall comparing buyer demand and seller supply across prices.';

  static EPISODE_STATES = {
    'setup-market': {
      beat: 0,
      params: { price: 'Rs 150 / kg' },
      interactiveControls: [],
      ariaLabel: { en: 'Market stall priced at Rs 150 per kg before testing buyer demand and seller supply.' },
      observations: {},
    },
    'observe-prices': {
      beat: 1,
      params: { price: 'Rs 150 / kg' },
      interactiveControls: ['price'],
      ariaLabel: { en: 'Interactive market stall. Select Rs 100 / kg or Rs 50 / kg to compare supply and demand.' },
      observations: {
        price: {
          'Rs 50 / kg': 'At Rs 50 / kg, buyers want 18 kg but sellers bring 6 kg (shortage of 12 kg).',
          'Rs 100 / kg': 'At Rs 100 / kg, buyers want 12 kg and sellers bring 12 kg (balanced).',
          'Rs 150 / kg': 'At Rs 150 / kg, sellers bring 18 kg but buyers want 6 kg (surplus of 12 kg).',
        },
      },
    },
  };

  stageHeight(st) { return st.portrait ? 400 : 340; }

  css() {
    return `.svs svg text { font-family: 'Nunito Rupee', var(--sim-font, system-ui, sans-serif) !important; }`;
  }

  enter() {
    if (!this._price) this._price = 'Rs 150 / kg';
  }

  _guard(id) {
    if (this.isControlHidden(id) || this.isControlDisabled(id)) return false;
    if (
      !this._applyingEpisodeState
      && Array.isArray(this._episodeInteractiveControls)
      && !this._episodeInteractiveControls.includes(id)
    ) {
      return false;
    }
    return true;
  }

  isControlDisabled() { return false; }

  isControlHidden(id) {
    return id === 'price' && !(Array.isArray(this._episodeInteractiveControls) && this._episodeInteractiveControls.includes('price'));
  }

  getControlValue(id) {
    return id === 'price' ? (this._price || 'Rs 150 / kg') : super.getControlValue(id);
  }

  onControlChange(id, v) {
    if (id !== 'price') return;
    this._price = String(v);
    this.repaint();
    this.recordObservation('price', this._price);
  }

  pointerDown(p) {
    if (!this._guard('price')) return false;
    const opts = ['Rs 50 / kg', 'Rs 100 / kg', 'Rs 150 / kg'];
    const next = opts[(opts.indexOf(this._price || 'Rs 150 / kg') + 1) % opts.length];
    this.onControlChange('price', next);
    return false;
  }

  paint(st) {
    const W = st.W;
    const H = st.H;
    const p = this._price || 'Rs 150 / kg';
    const interactive = this._guard('price');
    // Setup state (beat 0, interactiveControls: []): show starting price ONLY - never spoil the outcome!
    if (this.stepIndex === 0 && !interactive) {
      return {
        svg: `
          <rect x="0" y="0" width="${W}" height="${H}" rx="16" style="fill:var(--sim-bg-deep)" />
          <rect x="28" y="24" width="${W - 56}" height="${H - 48}" rx="14" style="fill:var(--sim-bg-surface);stroke:var(--sim-stroke);stroke-width:2" />
          <text x="${W / 2}" y="${H / 2 - 14}" text-anchor="middle" style="fill:var(--sim-label);font-size:20px;font-weight:700">Price sign: ${p}</text>
          <text x="${W / 2}" y="${H / 2 + 20}" text-anchor="middle" style="fill:var(--sim-muted);font-size:15px">Predict what happens to buyers and sellers before testing.</text>
        `,
      };
    }

    const data = p === 'Rs 50 / kg'
      ? { demand: 18, supply: 6, tag: 'Shortage: 12 kg' }
      : p === 'Rs 100 / kg'
        ? { demand: 12, supply: 12, tag: 'Balanced: 0 kg gap' }
        : { demand: 6, supply: 18, tag: 'Surplus: 12 kg' };
    const barBase = H - 82;
    const scale = Math.min(7, (barBase - 76) / 18);
    const dH = data.demand * scale;
    const sH = data.supply * scale;
    const leftX = W * 0.25 - 48;
    const rightX = W * 0.75 - 48;
    return {
      svg: `
        <rect x="0" y="0" width="${W}" height="${H}" rx="16" style="fill:var(--sim-bg-deep)" />
        <rect x="24" y="18" width="${W - 48}" height="${H - 36}" rx="14" style="fill:var(--sim-bg-surface);stroke:var(--sim-stroke);stroke-width:2" />
        <text x="${W / 2}" y="48" text-anchor="middle" style="fill:var(--sim-label);font-size:17px;font-weight:700">${p} - ${data.tag}</text>
        <rect x="${leftX}" y="${barBase - dH}" width="96" height="${dH}" rx="8" style="fill:var(--sim-series-1)" />
        <text x="${leftX + 48}" y="${barBase + 22}" text-anchor="middle" style="fill:var(--sim-label);font-size:14px;font-weight:700">Demand: ${data.demand} kg</text>
        <rect x="${rightX}" y="${barBase - sH}" width="96" height="${sH}" rx="8" style="fill:var(--sim-series-2)" />
        <text x="${rightX + 48}" y="${barBase + 22}" text-anchor="middle" style="fill:var(--sim-label);font-size:14px;font-weight:700">Supply: ${data.supply} kg</text>
        ${interactive ? `<text x="${W / 2}" y="${H - 28}" text-anchor="middle" style="fill:var(--sim-accent);font-size:13px;font-weight:700">Tap scene or use the price buttons below to test</text>` : ''}
      `,
    };
  }
}
