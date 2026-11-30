// Page-side functions for tools/bank-app-check.mjs. Each is passed to page.evaluate / addInitScript, so it is
// serialised by Playwright: no closures, no imports at the top level (use dynamic import() inside).

// Init script: window.__qa(selector) finds elements in the light DOM and in every open shadow root.
export function initScript() {
  const walk = (r, s, o) => {
    r.querySelectorAll(s).forEach((e) => o.push(e));
    r.querySelectorAll('*').forEach((e) => { if (e.shadowRoot) walk(e.shadowRoot, s, o); });
    return o;
  };
  window.__qa = (s) => walk(document, s, []);
}

// All text of the page, light and shadow DOM (to look for "[object Object]").
export function allText() {
  return document.body.innerText + window.__qa('*').map((e) => (e.shadowRoot ? e.shadowRoot.textContent : '')).join('');
}

// Seed a profile like the student onboarding would have: classic lesson mode, narration off.
export async function seedProfile() {
  const { ProgressStore } = await import('/src/core/ProgressStore.js');
  await ProgressStore.put('profiles', { profileId: 'p_t', personId: 'pn_t', name: 'Tanvi', grade: 9, learner: 'school', look: 'quill', createdAt: 1, autoCreated: false });
  await ProgressStore.put('meta', { key: 'active_profile', value: 'p_t' });
  await ProgressStore.put('meta', { key: 'onboarding_complete', value: true });
  localStorage.setItem('coauthor:narrate:p_t', '0');
  localStorage.setItem('coauthor-lesson-mode:p_t', 'classic');
  localStorage.setItem('coauthor-lesson-mode', 'classic');
}

// Build the correct response from the item's own key, resolve the plugin through the engine registry, call
// static score(item, response). Returns { score, isCorrect } or { skipped: 'no builder for <type>' } or { error }.
export async function scoreItemInPage(item) {
  const { QuestionRegistry } = await import('/src/registry/QuestionRegistry.js');
  const { resolveTagName } = await import('/src/core/resolveTagName.js');
  const SKIP = (t) => ({ skip: `no builder for ${t}` });
  const build = (q) => {
    const type = String(q?.type || '');
    const t = type.split('@')[0];
    switch (t) {
      case 'mcq-single': case 'assertion-reason':
        return q.correctOptionId ? { r: { selectedOptionId: q.correctOptionId } } : SKIP(type + ' without correctOptionId');
      case 'numeric-value':
        return { r: String(q.expectedValue) };
      case 'statement-judgment': {
        const judgments = {};
        for (const s of q.statements || []) judgments[s.id] = { tfValue: !!s.isTrue, correctionText: s.isTrue ? '' : (s.modelCorrection?.en || '') };
        return { r: { judgments } };
      }
      case 'match-categorize': {
        const placements = {};
        for (const c of q.chips || []) placements[c.id] = c.correctCategoryId;
        return { r: { placements } };
      }
      case 'sequence-order':
        return { r: { order: [...(q.correctOrder || [])], ...(Array.isArray(q.decoys) && q.decoys.length ? { out: q.decoys.map((d) => String(d.id)) } : {}) } };
      case 'fill-blank': {
        const r = {};
        for (const b of q.blanks || []) r[b.id] = (b.expected || [])[0] ?? '';
        return { r };
      }
      case 'comprehension-set': {
        const items = {};
        for (const it of q.items || []) {
          const b = build(it.question);
          if (b.skip) return b;
          items[it.id] = b.r;
        }
        return { r: { items } };
      }
      case 'math-workspace': {
        if (q.template || q.params || !Array.isArray(q.parts)) return SKIP(type + ' template');
        const parts = {};
        for (const p of q.parts) {
          if (p.shape === 'step-chain' && Array.isArray(p.modelSolution)) parts[p.id] = { lines: [...(p.given || []), ...p.modelSolution].slice(-p.modelSolution.length) };
          else if (p.shape === 'slots') parts[p.id] = { values: Object.fromEntries((p.slots || []).map((s) => [s.id, s.answer])) };
          else if ((p.shape === 'expression' || p.shape === 'interval') && typeof p.answer === 'string') parts[p.id] = { value: p.answer };
          else if (p.shape === 'solution-set' && Array.isArray(p.answer)) parts[p.id] = { set: [...p.answer] };
          else return SKIP(`${type} part shape ${p.shape}`);
        }
        return { r: { parts } };
      }
      default: return SKIP(type);
    }
  };
  const b = build(item);
  if (b.skip) return { skipped: b.skip };
  try {
    await QuestionRegistry.loadPlugin(item.type);
    const Ctor = customElements.get(resolveTagName(item.type));
    if (!Ctor || typeof Ctor.score !== 'function') return { error: 'plugin has no static score' };
    const res = await Ctor.score(item, b.r);
    return { score: res?.score ?? null, isCorrect: res?.isCorrect ?? res?.correct ?? null, feedback: String(res?.feedback ?? '').slice(0, 120) };
  } catch (e) {
    return { error: String(e?.message || e).slice(0, 160) };
  }
}

// The practice-test wizard's own state, as the parent sees it.
export function wizardState(bankFile) {
  const w = window.__qa('practice-test-wizard')[0];
  if (!w) return null;
  const banks = (w._banks || []).map((b) => ({
    path: b.path, title: (b.title && (b.title.en || b.title)) || '', count: b.questionCount, unreachable: !!b._unreachable, draft: !!b._draft,
    selected: !!(w._selectedBankPaths && w._selectedBankPaths.has(b.path)),
  }));
  const mine = banks.filter((b) => String(b.path || '').endsWith(bankFile));
  return { step: w._step, banks, bank: mine[0] || null };
}
