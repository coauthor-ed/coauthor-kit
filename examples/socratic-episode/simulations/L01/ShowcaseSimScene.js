// ShowcaseSimScene - reference SimScene companion for socratic-episode@1 (v0.3).
// Demonstrates static EPISODE_STATES, ariaLabel, interactiveControls, human-readable
// observations, this._guard(id), this.recordObservation(control, value), direct canvas
// tap + control bar parity, c-first inkOn(c, bg) / font(c, weight, px, display), and
// zero hardcoded colors.
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { COLOR_TOKEN_MAP, mix, alpha, lighten, darken, pill, inkOn, font } from 'simulations/base/kit/SimLook.js';

const W = 560, H = 365;
const one = (idx) => [{ idx, dwellMs: null }];

export class ShowcaseSimScene extends SimScene {
  static WIDTH = W;
  static HEIGHT = H;
  static CONTINUOUS = false;
  static VISUAL_PROFILE = 'rich';
  static COLOR_MAP = COLOR_TOKEN_MAP;
  static BEAT_STEP_MAP = [one(0), one(1), one(2), one(3)];
  static CONTROLS_IN_SIGHT = true;
  static CONTROLS = [
    {
      id: 'action',
      type: 'segmented',
      label: 'Bench action',
      options: ['Ready on scale', 'Stir sugar in', 'Zoom on gaps', 'Boil water off'],
      value: 'Ready on scale',
    },
  ];
  static ARIA_LABEL = 'A glass beaker of 200 g water beside 20 g sugar on a digital scale. Stirring dissolves the sugar into the spaces between water particles while the scale keeps reading 220 g; boiling leaves the white sugar behind.';

  static EPISODE_STATES = {
    'setup-unmixed': {
      beat: 0,
      params: { action: 'Ready on scale' },
      interactiveControls: [],
      ariaLabel: { en: 'A beaker with 200 g water and a dish with 20 g sugar sitting together on a digital scale reading 220 g.' },
    },
    'observe-stir-lab': {
      beat: 1,
      params: { action: 'Ready on scale' },
      interactiveControls: ['action'],
      ariaLabel: { en: 'Beaker and sugar on the scale. Choose Stir sugar in (or tap the beaker) to dissolve the sugar and watch the scale reading.' },
      observations: {
        action: {
          'Ready on scale': '200 g water and 20 g sugar sit side by side on the scale: 220 g total.',
          'Stir sugar in': 'All 20 g sugar dissolved so the water looks clear, and the scale still reads 220 g.',
          'Zoom on gaps': 'Close-up view shows small sugar particles fitting into the spaces between water particles.',
          'Boil water off': 'Boiling away the water leaves dry white sugar crystals at the bottom of the dish.',
        },
      },
    },
    'coach-scale-lab': {
      beat: 1,
      params: { action: 'Ready on scale' },
      interactiveControls: ['action'],
      ariaLabel: { en: 'Digital scale check: select Stir sugar in to compare the reading before and after dissolving.' },
      observations: {
        action: {
          'Ready on scale': 'Before stirring, water (200 g) plus sugar (20 g) reads 220 g.',
          'Stir sugar in': 'After stirring, the crystals vanish from sight, yet the scale stays steady at 220 g.',
          'Zoom on gaps': 'Every sugar particle is still inside the beaker, tucked between water particles.',
          'Boil water off': 'Heating drives off water vapour and brings back the 20 g of sugar.',
        },
      },
    },
    'coach-gaps-lab': {
      beat: 2,
      params: { action: 'Stir sugar in' },
      interactiveControls: ['action'],
      ariaLabel: { en: 'Clear sugar solution on the scale. Choose Zoom on gaps (or tap the beaker) to see where the sugar particles went.' },
      observations: {
        action: {
          'Ready on scale': 'Unmixed water and sugar crystals wait on the pan.',
          'Stir sugar in': 'The mixture is clear and reads 220 g.',
          'Zoom on gaps': 'Magnifier shows tiny sugar particles spreading into the gaps between moving water particles.',
          'Boil water off': 'Water turns to vapour and white sugar crystals stay in the dish.',
        },
      },
    },
    'coach-boil-lab': {
      beat: 3,
      params: { action: 'Stir sugar in' },
      interactiveControls: ['action'],
      ariaLabel: { en: 'Clear sugar solution. Choose Boil water off (or tap the heater) to test whether it is one pure substance or a mixture.' },
      observations: {
        action: {
          'Ready on scale': 'Water and sugar before mixing.',
          'Stir sugar in': 'Clear liquid reading 220 g.',
          'Zoom on gaps': 'Sugar and water particles stay distinct inside the liquid.',
          'Boil water off': 'When the water boils away, solid white sugar stays behind, proving two substances were still there.',
        },
      },
    },
    'summary-clear': {
      beat: 2,
      params: { action: 'Zoom on gaps' },
      interactiveControls: [],
      ariaLabel: { en: 'Clear sugar solution reading 220 g on the scale with close-up showing sugar particles in gaps between water particles.' },
    },
  };

  enter(stage) {
    const acts = ['Ready on scale', 'Stir sugar in', 'Zoom on gaps', 'Boil water off'];
    this._action = acts[stage] || 'Ready on scale';
    this._prog = 0;
    this._hitBox = { x: 80, y: 76, w: 300, h: 250 };
  }

  getControlValue(id) {
    return id === 'action' ? this._action : undefined;
  }

  onControlChange(id, v) {
    if (id !== 'action') return;
    if (!this._guard('action')) return;
    this._action = String(v);
    this._prog = 0;
    this.animateFor?.(1100);
  }

  onPointerDown(pt) {
    if (!this._guard('action')) return;
    const b = this._hitBox;
    if (!pt || pt.x < b.x || pt.x > b.x + b.w || pt.y < b.y || pt.y > b.y + b.h) return;
    const next = this._action === 'Ready on scale'
      ? 'Stir sugar in'
      : this._action === 'Stir sugar in'
        ? (this.stage >= 3 ? 'Boil water off' : 'Zoom on gaps')
        : 'Stir sugar in';
    this._action = next;
    this._prog = 0;
    this.recordObservation('action', next);
    this.animateFor?.(1100);
  }

  update(dt) {
    if (this._prog < 1) this._prog = Math.min(1, this._prog + dt / 0.9);
  }

  draw(ctx, c) {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, mix(c.s5, c.bgSurface, 0.88));
    bg.addColorStop(1, mix(c.s5, c.bgSurface, 0.76));
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Bench
    ctx.fillStyle = mix(c.s8, c.bgSurface, 0.55);
    ctx.fillRect(0, 290, W, H - 290);

    // Digital scale base
    const scaleX = 56, scaleY = 250, scaleW = 260, scaleH = 68;
    ctx.fillStyle = mix(c.s5, c.label, 0.25);
    ctx.strokeStyle = darken(c.s5, 0.25);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(scaleX, scaleY, scaleW, scaleH, 12);
    ctx.fill();
    ctx.stroke();

    // Scale pan
    ctx.fillStyle = lighten(c.s5, 0.25);
    ctx.fillRect(scaleX + 20, scaleY - 9, scaleW - 40, 9);

    // Scale readout
    const massLabel = this._action === 'Boil water off' ? '20 g left' : '220 g';
    ctx.fillStyle = c.bgSurface;
    ctx.beginPath();
    ctx.roundRect(scaleX + 44, scaleY + 15, scaleW - 88, 36, 8);
    ctx.fill();
    ctx.fillStyle = inkOn(c, c.bgSurface);
    ctx.font = font(c, 700, 19, true);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(massLabel, scaleX + scaleW / 2, scaleY + 33);

    // Glass beaker
    const bx = 92, by = 88, bw = 136, bh = 152;
    const isBoiled = this._action === 'Boil water off';
    const isMixed = this._action === 'Stir sugar in' || this._action === 'Zoom on gaps';

    if (!isBoiled) {
      const liqTop = by + 46;
      const g = ctx.createLinearGradient(0, liqTop, 0, by + bh);
      g.addColorStop(0, alpha(c.s1, 0.42));
      g.addColorStop(1, alpha(c.s1, 0.72));
      ctx.fillStyle = g;
      ctx.fillRect(bx + 4, liqTop, bw - 8, by + bh - liqTop - 3);
      ctx.strokeStyle = lighten(c.s1, 0.5);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(bx + 6, liqTop);
      ctx.lineTo(bx + bw - 6, liqTop);
      ctx.stroke();
    }

    // Sugar crystals inside beaker when boiled off
    if (isBoiled) {
      ctx.fillStyle = c.s2;
      for (let i = 0; i < 12; i++) {
        ctx.fillRect(bx + 18 + i * 8.5, by + bh - 14 - (i % 2) * 4, 6, 6);
      }
      // Rising steam wisps
      ctx.strokeStyle = alpha(c.s1, 0.65);
      ctx.lineWidth = 2.5;
      for (const sx of [bx + 36, bx + 68, bx + 100]) {
        ctx.beginPath();
        ctx.moveTo(sx, by + 30);
        ctx.quadraticCurveTo(sx - 8, by + 8, sx + 4, by - 14);
        ctx.stroke();
      }
    }

    // Beaker outline
    ctx.strokeStyle = mix(c.s5, c.label, 0.55);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx, by + bh);
    ctx.lineTo(bx + bw, by + bh);
    ctx.lineTo(bx + bw, by);
    ctx.stroke();

    // Small sugar dish beside beaker when unmixed
    if (this._action === 'Ready on scale') {
      const dx = 244, dy = 212;
      ctx.fillStyle = c.bgSurface;
      ctx.strokeStyle = mix(c.s5, c.label, 0.5);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(dx, dy);
      ctx.quadraticCurveTo(dx + 28, dy + 28, dx + 56, dy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = c.s2;
      for (let i = 0; i < 9; i++) {
        ctx.fillRect(dx + 10 + (i % 5) * 7, dy - 6 - Math.floor(i / 5) * 6, 5, 5);
      }
      pill(ctx, c, '20 g sugar', dx + 28, dy - 26, { size: 15, bg: c.bgSurface });
    }

    // Right-hand callout panel (zoom or status)
    const px = 342, py = 64, pw = 192, ph = 186;
    ctx.fillStyle = c.bgSurface;
    ctx.strokeStyle = alpha(c.accent, 0.55);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = inkOn(c, c.bgSurface);
    ctx.font = font(c, 700, 15, true);
    ctx.textAlign = 'center';
    ctx.fillText(
      this._action === 'Zoom on gaps'
        ? 'Close-up: particles'
        : isBoiled
          ? 'After boiling'
          : isMixed
            ? 'Clear solution'
            : 'Before stirring',
      px + pw / 2,
      py + 24,
    );

    if (this._action === 'Zoom on gaps') {
      // Water particles with gaps + sugar particles tucked inside
      for (let r = 0; r < 3; r++) {
        for (let col = 0; col < 3; col++) {
          const cx = px + 44 + col * 52;
          const cy = py + 60 + r * 40;
          ctx.fillStyle = c.s1;
          ctx.beginPath();
          ctx.arc(cx, cy, 12, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      for (let r = 0; r < 2; r++) {
        for (let col = 0; col < 2; col++) {
          const cx = px + 70 + col * 52;
          const cy = py + 80 + r * 40;
          ctx.fillStyle = c.s2;
          ctx.beginPath();
          ctx.arc(cx, cy, 6.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      pill(ctx, c, 'Sugar fits in gaps', px + pw / 2, py + ph - 16, { size: 14, bg: c.accent });
    } else {
      ctx.fillStyle = inkOn(c, c.bgSurface);
      ctx.font = font(c, 500, 15, false);
      const lines = this._action === 'Ready on scale'
        ? ['200 g water', '+ 20 g sugar', '= 220 g total']
        : isMixed
          ? ['Sugar dissolved', 'Liquid looks clear', 'Mass stays 220 g']
          : ['Water boiled off', 'White crystals', 'stay in dish (20 g)'];
      lines.forEach((ln, idx) => {
        ctx.fillText(ln, px + pw / 2, py + 68 + idx * 30);
      });
    }

    // Header pill
    pill(ctx, c, `State: ${this._action}`, W / 2, 28, { size: 17, bg: c.bgSurface, display: true });
    // Tap cue when interactive
    if (this._guard('action')) {
      pill(ctx, c, 'Tap beaker or pick an action below', W / 2, H - 20, { size: 14, bg: c.accent });
    }
  }
}
