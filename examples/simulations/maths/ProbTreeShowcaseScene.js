/**
 * ProbTreeShowcaseScene - showcases SimTreeSvg (treeLayoutSpec + treeSvg) with TapLight:
 *   Beat 0: Two-stage probability tree without replacement (3 Red, 2 Blue) with path products & TapLight.
 *   Beat 1: Bayes' Theorem conditional diagnostic tree with posterior numerator vs denominator highlighting.
 *   Beat 2: Biological taxonomic classification tree (top-down TB) with interactive lineage tracing.
 */
import { SvgScene, chip } from 'simulations/base/kit/SimSvg.js';
import { treeLayoutSpec, treeSvg, TREE_CSS } from 'simulations/base/kit/SimTreeSvg.js';
import { tapLight } from 'simulations/base/kit/TapLight.js';

const PROB_TREE = {
  id: 'bag',
  label: 'Bag',
  sub: '3R, 2B',
  tone: 5,
  children: [
    {
      id: 'R1', label: 'Red', sub: '1st', edgeLabel: '3/5', prob: 3 / 5, tone: 6,
      children: [
        { id: 'RR', label: 'Red', sub: 'RR', edgeLabel: '2/4', prob: 2 / 4, tone: 6 },
        { id: 'RB', label: 'Blue', sub: 'RB', edgeLabel: '2/4', prob: 2 / 4, tone: 1 },
      ],
    },
    {
      id: 'B1', label: 'Blue', sub: '1st', edgeLabel: '2/5', prob: 2 / 5, tone: 1,
      children: [
        { id: 'BR', label: 'Red', sub: 'BR', edgeLabel: '3/4', prob: 3 / 4, tone: 6 },
        { id: 'BB', label: 'Blue', sub: 'BB', edgeLabel: '1/4', prob: 1 / 4, tone: 1 },
      ],
    },
  ],
};

const BAYES_TREE = {
  id: 'pop',
  label: 'Patient',
  sub: 'Prior',
  tone: 5,
  children: [
    {
      id: 'D', label: 'Disease', sub: 'D', edgeLabel: '0.10', prob: 0.1, tone: 6,
      children: [
        { id: 'DP', label: 'Test +', sub: 'TP', edgeLabel: '0.90', prob: 0.9, tone: 3 },
        { id: 'DN', label: 'Test \u2212', sub: 'FN', edgeLabel: '0.10', prob: 0.1, tone: 8 },
      ],
    },
    {
      id: 'H', label: 'Healthy', sub: 'H', edgeLabel: '0.90', prob: 0.9, tone: 1,
      children: [
        { id: 'HP', label: 'Test +', sub: 'FP', edgeLabel: '0.05', prob: 0.05, tone: 2 },
        { id: 'HN', label: 'Test \u2212', sub: 'TN', edgeLabel: '0.95', prob: 0.95, tone: 7 },
      ],
    },
  ],
};

const TAXON_TREE = {
  id: 'anim',
  label: 'Animalia',
  sub: 'Kingdom',
  tone: 5,
  children: [
    {
      id: 'mam', label: 'Mammalia', sub: 'Class', edgeLabel: 'Chordata', tone: 1,
      children: [
        { id: 'pri', label: 'Primates', sub: 'Order', tone: 3 },
        { id: 'car', label: 'Carnivora', sub: 'Order', tone: 2 },
      ],
    },
    {
      id: 'ave', label: 'Aves', sub: 'Class', edgeLabel: 'Chordata', tone: 7,
      children: [
        { id: 'pas', label: 'Passeriformes', sub: 'Order', tone: 4 },
        { id: 'fal', label: 'Falconiformes', sub: 'Order', tone: 8 },
      ],
    },
  ],
};

const CHIPS = [
  [
    { id: 'rr', label: 'P(RR) = 0.30', targets: ['RR'], tone: 6 },
    { id: 'mix', label: 'One of each = 0.60', targets: ['RB', 'BR'], tone: 5 },
    { id: 'bb', label: 'P(BB) = 0.10', targets: ['BB'], tone: 1 },
  ],
  [
    { id: 'tp', label: 'True + : 0.090', targets: ['DP'], tone: 3 },
    { id: 'pos', label: 'All + : 0.135', targets: ['DP', 'HP'], tone: 2 },
    { id: 'bayes', label: 'P(D | +) = 66.7%', targets: ['DP', 'HP'], tone: 6 },
  ],
  [
    { id: 'pri', label: 'Primates lineage', targets: ['pri'], tone: 3 },
    { id: 'car', label: 'Carnivora lineage', targets: ['car'], tone: 2 },
    { id: 'ave', label: 'Aves branch', targets: ['pas', 'fal'], tone: 7 },
  ],
];

const HEAD_DEFAULT = [
  'Two-stage probability tree (without replacement): tap a chip or node',
  'Bayes tree: P(D | +) = 0.090 / (0.090 + 0.045) = 2/3 (66.7%)',
  'Taxonomic hierarchy (TB): trace a lineage from Kingdom to Order',
];

export class ProbTreeShowcaseScene extends SvgScene {
  static SETTING = 'none';
  static PAPER = 'graph';
  static WIDTH = 680;
  static HEIGHT = 480;
  static PORTRAIT_WIDTH = 390;
  static PORTRAIT_HEIGHT = 600;
  static ARIA_LABEL = 'Interactive tree diagrams using SimTreeSvg: two-stage probability tree with path products, Bayes theorem conditional diagnostic tree, and top-down biological taxonomic tree.';
  static BEAT_STEP_MAP = [
    [{ idx: 0, dwellMs: null }],
    [{ idx: 1, dwellMs: null }],
    [{ idx: 2, dwellMs: null }],
  ];
  static CONTROLS = [];

  async setup() {
    this.pickedNode = null;
    this.tl = tapLight({
      label: 'Highlight tree branch',
      chips: CHIPS[0],
      onChange: () => { this.pickedNode = null; this.repaint(); },
    });
    await super.setup();
    this.tl.mount(this.root, this);
  }

  css() { return TREE_CSS; }

  stageHeight(st) {
    if (this.stepIndex === 2) return st.portrait ? 340 : 320;
    return st.portrait ? 390 : 340;
  }

  enter(step) {
    this.pickedNode = null;
    this.tl?.set({ chips: CHIPS[step] ?? CHIPS[0], lit: null });
  }

  buildSpec(st) {
    const s = this.stepIndex;
    const padX = st.portrait ? 6 : 16;
    const rect = { x: padX, y: 12, w: st.W - padX * 2, h: st.H - 24 };
    if (s === 0) {
      return treeLayoutSpec(PROB_TREE, rect, {
        dir: 'LR',
        showPathProduct: true,
        nodeW: st.portrait ? 72 : 96,
        nodeH: st.portrait ? 44 : 46,
        productW: st.portrait ? 72 : 90,
      });
    }
    if (s === 1) {
      return treeLayoutSpec(BAYES_TREE, rect, {
        dir: 'LR',
        showPathProduct: true,
        nodeW: st.portrait ? 72 : 98,
        nodeH: st.portrait ? 44 : 46,
        productW: st.portrait ? 76 : 94,
      });
    }
    return treeLayoutSpec(TAXON_TREE, rect, {
      dir: 'TB',
      showPathProduct: false,
      nodeW: st.portrait ? 84 : 124,
      nodeH: 46,
    });
  }

  pointerDown(p) {
    const spec = this.buildSpec(this.sv);
    const hit = spec.nodeAt(p);
    if (!hit) return false;
    this.tl.reset();
    this.pickedNode = this.pickedNode === hit.id ? null : hit.id;
    this.repaint();
    return false;
  }

  paint(st) {
    const s = this.stepIndex;
    const spec = this.buildSpec(st);
    const activeChip = this.tl.chip();
    const out = treeSvg(spec, {
      panel: true,
      hit: true,
      tl: this.pickedNode ? null : this.tl,
      activePath: this.pickedNode,
      probFmt: (p) => (s === 1 ? p.toFixed(3) : p.toFixed(2)),
      pathProductFmt: (n) => (s === 1 ? `P = ${n.pathProb.toFixed(3)}` : `P = ${n.pathProb.toFixed(2)}`),
    });

    let msg = HEAD_DEFAULT[s];
    if (this.pickedNode) {
      const n = spec.nodeById(this.pickedNode);
      if (n) {
        const trail = n.pathIds.map((id) => spec.nodeById(id)?.label).filter(Boolean).join(' \u2192 ');
        msg = n.pathProb != null
          ? `${trail}  |  Path product = ${s === 1 ? n.pathProb.toFixed(3) : n.pathProb.toFixed(2)}`
          : `Lineage: ${trail}`;
      }
    } else if (activeChip) {
      if (s === 0) msg = `${activeChip.label} \u2014 sum of highlighted path products`;
      else if (s === 1) msg = activeChip.id === 'bayes'
        ? 'Bayes Posterior: P(D | +) = 0.090 / (0.090 + 0.045) = 66.7%'
        : `${activeChip.label} highlighted on the conditional tree`;
      else msg = `Highlighted: ${activeChip.label}`;
    }

    return {
      svg: out.svg,
      over: out.over,
      head: chip(msg, 0, 0, { tone: activeChip?.tone ?? 'plain', static: true }),
    };
  }

  destroy() {
    this.tl?.destroy();
    super.destroy();
  }
}
