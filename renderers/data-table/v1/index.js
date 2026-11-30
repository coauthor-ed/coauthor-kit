/**
 * data-table@1 - a small numbers table drawn as an editorial ledger: column
 * headers with an optional unit line, a row head per row, numeric cells right
 * aligned on tabular figures, an optional key column, a total row and up to
 * three notes under it.
 *
 * Contract figure-host@0. Content only: no sizes, colours or coordinates in
 * `data`. Rows, columns and notes take a 1-based `step` (default 1): a part
 * not yet shown keeps its full size, left blank, so nothing jumps.
 * Text-mode `focus` per beat, as docs/figures.md. Narration focus ids: every
 * row id, column id, note id, `<row>.<col>` (one cell) and `<col>.unit`
 * (a column's unit line). Wide when the table fits the slot; else tighter
 * padding; else each row stacks as a block (label left, value right).
 */
import { css } from './style.js';

export const api = 'figure-host@0';

const MAX_COLS = 8;
const MAX_ROWS = 12;
const MAX_NOTES = 3;
const RESERVED = new Set(['all', 'none', 'rest', 'narr-rest', 'unit', 'options', 'card']);
const ID_RE = /^[A-Za-z][A-Za-z0-9_-]{0,23}$/;

const txt = (v) => (typeof v === 'string' ? v : (v && typeof v.en === 'string' ? v.en : ''));
const stepOf = (o) => (Number.isInteger(o?.step) && o.step > 0 ? o.step : 1);
const cellText = (v) => (typeof v === 'number' && Number.isFinite(v) ? v.toLocaleString('en-US', { maximumFractionDigits: 6 }) : txt(v));
const NUMERIC = /^[-+]?[$]?[\d][\d,]*(\.\d+)?\s*(%|x)?$/;
const isNumCell = (v) => typeof v === 'number' || NUMERIC.test(cellText(v).trim());
const cols = (d) => (Array.isArray(d?.columns) ? d.columns : []);
const rows = (d) => (Array.isArray(d?.rows) ? d.rows : []);
const notes = (d) => (Array.isArray(d?.notes) ? d.notes.slice(0, MAX_NOTES) : []);
const cellOf = (r, k) => (Array.isArray(r?.cells) ? r.cells[k] : undefined);
const hasCell = (v) => v !== undefined && v !== null && cellText(v).trim() !== '';
/** A column is numeric when every filled cell reads as a number ("1 to 12" is a numeric range). */
const numCol = (d, k) => rows(d).every((r) => { const v = cellOf(r, k); return !hasCell(v) || isNumCell(v) || /^[\d,.]+\s+to\s+[\d,.]+$/.test(cellText(v).trim()); });

/** Every id a cue or a focus entry may name. */
export function narrationIds(d) {
  const s = new Set();
  for (const c of cols(d)) if (c?.id) { s.add(c.id); s.add(`${c.id}.unit`); }
  for (const r of rows(d)) if (r?.id) { s.add(r.id); for (const c of cols(d)) if (c?.id) s.add(`${r.id}.${c.id}`); }
  for (const n of notes(d)) if (n?.id) s.add(n.id);
  return s;
}

/** Pure semantic checks beyond schema.json. */
export function validate(data) {
  const errs = [];
  if (!data || typeof data !== 'object') return ['data must be an object'];
  const C = data.columns, R = data.rows;
  if (!Array.isArray(C) || C.length < 1 || C.length > MAX_COLS) errs.push(`columns: 1..${MAX_COLS} entries required`);
  if (!Array.isArray(R) || R.length < 1 || R.length > MAX_ROWS) errs.push(`rows: 1..${MAX_ROWS} entries required`);
  if (errs.length) return errs;
  const seen = new Set();
  const idOk = (id, where) => {
    if (typeof id !== 'string' || !ID_RE.test(id)) { errs.push(`${where}: id must be a short word (letter first; letters, digits, _ or -; no dots), got ${JSON.stringify(id)}`); return; }
    if (RESERVED.has(id)) errs.push(`${where}: id "${id}" is reserved`);
    if (seen.has(id)) errs.push(`${where}: duplicate id "${id}" (rows, columns and notes share one set)`);
    seen.add(id);
  };
  const stepOk = (o, where) => {
    if (o && o.step !== undefined && !(Number.isInteger(o.step) && o.step >= 1 && o.step <= 9)) errs.push(`${where}: step must be an integer 1..9`);
  };
  const len = (v, max, where) => { if (txt(v).length > max) errs.push(`${where}: at most ${max} characters`); };
  C.forEach((c, i) => {
    const w = `columns[${i}]`;
    idOk(c?.id, w);
    if (!txt(c?.label).trim()) errs.push(`${w}: label is required`);
    len(c?.label, 28, `${w}.label`); len(c?.unit, 40, `${w}.unit`);
    stepOk(c, w);
  });
  R.forEach((r, i) => {
    const w = `rows[${i}]`;
    idOk(r?.id, w);
    if (!txt(r?.label).trim()) errs.push(`${w}: label is required`);
    len(r?.label, 40, `${w}.label`);
    if (!Array.isArray(r?.cells) || r.cells.length !== C.length) errs.push(`${w}: cells must list ${C.length} values, one per column (null or "" for an empty cell)`);
    else r.cells.forEach((v, k) => {
      if (v !== null && typeof v !== 'string' && typeof v !== 'number' && !(v && typeof v.en === 'string')) errs.push(`${w}.cells[${k}]: a string, a number or null`);
      else if (cellText(v).length > 24) errs.push(`${w}.cells[${k}]: at most 24 characters`);
    });
    stepOk(r, w);
  });
  if (!R.some((r) => Array.isArray(r?.cells) && r.cells.some(hasCell))) errs.push('rows: every cell is empty');
  if (data.notes !== undefined) {
    if (!Array.isArray(data.notes) || data.notes.length > MAX_NOTES) errs.push(`notes: at most ${MAX_NOTES}`);
    else data.notes.forEach((n, i) => {
      const w = `notes[${i}]`;
      if (n?.id !== undefined) idOk(n.id, w);
      if (!txt(n?.text).trim()) errs.push(`${w}: text is required`);
      len(n?.label, 24, `${w}.label`); len(n?.text, 120, `${w}.text`);
      stepOk(n, w);
    });
  }
  if (data.focus !== undefined && data.focus !== false) {
    if (!Array.isArray(data.focus)) errs.push('focus: an array of { step, on: [ids] }, or false');
    else {
      const known = narrationIds(data);
      data.focus.forEach((f, i) => {
        if (!Number.isInteger(f?.step) || f.step < 1) errs.push(`focus[${i}]: step must be an integer >= 1`);
        if (!Array.isArray(f?.on)) errs.push(`focus[${i}]: on must be an array of ids ([] = none)`);
        else f.on.forEach((id) => { if (!known.has(id)) errs.push(`focus[${i}]: "${id}" is not a row, column, note, <row>.<col> or <col>.unit id`); });
      });
    }
  }
  return errs;
}

/** Plain text for screen readers: what is on screen at this beat. */
export function describe(data, beat) {
  const on = (o) => stepOf(o) <= beat;
  const C = cols(data).map((c, k) => ({ c, k })).filter((x) => on(x.c));
  const R = rows(data).filter(on);
  if (!C.length || !R.length) return '';
  const head = (c) => `${txt(c.label)}${txt(c.unit) ? ` (${txt(c.unit)})` : ''}`;
  const parts = [`A table${txt(data.corner) ? ` of ${txt(data.corner).toLowerCase()}` : ''}: ${R.length} row${R.length === 1 ? '' : 's'}, columns ${C.map((x) => head(x.c)).join(', ')}`];
  for (const r of R) {
    const vals = C.map((x) => (hasCell(cellOf(r, x.k)) ? `${txt(x.c.label)} ${cellText(cellOf(r, x.k))}` : '')).filter(Boolean);
    parts.push(`${txt(r.label)}: ${vals.join(', ')}`);
  }
  for (const n of notes(data)) if (on(n)) parts.push(`${txt(n.label) ? `${txt(n.label)}: ` : ''}${txt(n.text)}`);
  if (cols(data).some((c) => !on(c)) || rows(data).some((r) => !on(r))) parts.push('More of the table is still to come');
  return parts.join('. ').replace(/\.\./g, '.') + '.';
}

export function aspect(data) {
  const n = rows(data).length + notes(data).length * 0.7;
  return Math.max(1.3, 3.4 - n * 0.32);
}

// -- drawing -----------------------------------------------------------------

function h(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null && text !== '') e.textContent = String(text);
  return e;
}

/** Text-mode focus ids for a beat: the explicit entry, else what arrives now over older parts. */
function beatFocus(data, beat) {
  if (data.focus === false) return [];
  const ex = Array.isArray(data.focus) ? data.focus.find((f) => f && f.step === beat) : null;
  if (ex) return Array.isArray(ex.on) ? ex.on.slice() : [];
  if (beat < 2) return [];
  const parts = [...cols(data), ...rows(data), ...notes(data)].filter((p) => p && p.id);
  const fresh = parts.filter((p) => stepOf(p) === beat);
  const older = parts.some((p) => stepOf(p) < beat);
  return fresh.length && older ? fresh.map((p) => p.id) : [];
}

export function mount(root, data, env0) {
  const style = document.createElement('style');
  const wrap = h('div', 'root');
  root.append(style, wrap);

  let env = { ...env0 };
  let beat = Number.isInteger(env.beat) && env.beat > 0 ? env.beat : 1;
  let narr = { narrated: false, on: [], held: [] };
  let drawnKey = '';
  let dead = false;
  let mode = 'wide';

  const C = cols(data), R = rows(data), N = notes(data);
  const numeric = C.map((c, k) => numCol(data, k));
  const big = numeric.filter(Boolean).length <= 2 && C.length <= 2 && R.length <= 4;

  // Focus over every tagged part: data-k = col | unit | row | cell | lab | note.
  const applyFocus = () => {
    if (dead) return;
    const ids = narr.narrated && narr.on.length ? narr.on : beatFocus(data, beat);
    const want = new Set(ids);
    const held = new Set(narr.narrated ? narr.held : []);
    const cellLit = (r, c) => want.has(r) || want.has(c) || want.has(`${r}.${c}`);
    const cellHeld = (r, c) => held.has(r) || held.has(c) || held.has(`${r}.${c}`);
    let any = false;
    wrap.querySelectorAll('[data-k]').forEach((e) => {
      const { k, r, c, n } = e.dataset;
      let on = false, ctx = false, hd = false, cellOn = false, colOn = false;
      if (k === 'col') { on = want.has(c); ctx = want.has(`${c}.unit`) || R.some((x) => want.has(`${x.id}.${c}`)); hd = held.has(c); }
      else if (k === 'unit') { on = want.has(`${c}.unit`); hd = held.has(c) || held.has(`${c}.unit`); }
      else if (k === 'row') { on = want.has(r); ctx = C.some((x) => want.has(`${r}.${x.id}`)); hd = held.has(r); }
      else if (k === 'blank') { on = want.has(r); hd = held.has(r) || held.has(c); }
      else if (k === 'cell') { on = cellLit(r, c); colOn = want.has(c); cellOn = want.has(`${r}.${c}`); hd = cellHeld(r, c); }
      else if (k === 'lab') { on = want.has(c) || want.has(`${r}.${c}`); hd = cellHeld(r, c); }
      else if (k === 'note') { on = want.has(n); hd = held.has(n); }
      else if (k === 'srow') { on = want.has(r); hd = held.has(r); }
      if (e.classList.contains('ghost')) { on = false; ctx = false; }
      e.classList.toggle('on', on);
      e.classList.toggle('ctx', ctx);
      e.classList.toggle('cell-on', cellOn && on);
      e.classList.toggle('col-on', colOn && on);
      e.classList.toggle('held', hd);
      if (on) any = true;
    });
    if (any || want.has('narr-rest')) wrap.dataset.focus = ''; else delete wrap.dataset.focus;
    if (narr.narrated) wrap.dataset.narrated = ''; else delete wrap.dataset.narrated;
  };

  const draw = (animate) => {
    if (dead) return;
    const look = env.look === 'plain' ? 'plain' : 'quill';
    const casefile = look === 'plain' && env.setting === 'casefile';
    wrap.dataset.look = look;
    const sheet = css(look, casefile);
    if (style.textContent !== sheet) style.textContent = sheet;
    wrap.classList.toggle('still', !!env.reducedMotion || !animate);
    wrap.classList.toggle('big', big);
    wrap.classList.toggle('slim', C.length <= 2);
    const on = (o) => stepOf(o) <= beat;
    const fresh = (o) => animate && stepOf(o) === beat && beat > 1;
    let order = 0;
    const arrive = (e, o) => { if (fresh(o)) { e.classList.add('in'); e.style.animationDelay = `${(order++) * 0.05}s`; } };

    const build = (m) => {
      mode = m;
      wrap.classList.toggle('compact', m === 'compact');
      wrap.classList.toggle('narrow', m === 'stack');
      const fig = h('div', 'fig');
      if (m !== 'stack') {
        const t = h('table');
        const thead = h('thead'), trh = h('tr');
        const corner = h('th', 'corner');
        corner.dataset.k = 'corner';
        if (txt(data.corner)) corner.appendChild(h('span', 'lab', txt(data.corner)));
        trh.appendChild(corner);
        C.forEach((c, k) => {
          const th = h('th', `${numeric[k] ? 'num' : 'txt'}${c.highlight ? ' key' : ''}${on(c) ? '' : ' ghost'}`);
          th.dataset.k = 'col'; th.dataset.c = c.id;
          th.appendChild(h('span', 'lab', txt(c.label)));
          if (txt(c.unit)) { const u = h('span', 'unit', txt(c.unit)); u.dataset.k = 'unit'; u.dataset.c = c.id; th.appendChild(u); }
          arrive(th, c);
          trh.appendChild(th);
        });
        thead.appendChild(trh); t.appendChild(thead);
        const tb = h('tbody');
        R.forEach((r) => {
          const tr = h('tr', r.total ? 'total' : '');
          const rh = h('td', `rhc${on(r) ? '' : ' ghost'}`);
          rh.dataset.k = 'row'; rh.dataset.r = r.id;
          rh.appendChild(h('span', 'rh', txt(r.label)));
          arrive(rh, r);
          tr.appendChild(rh);
          C.forEach((c, k) => {
            const v = cellOf(r, k);
            const td = h('td', `${numeric[k] ? 'num' : 'txt'}${c.highlight ? ' key' : ''}${on(r) && on(c) ? '' : ' ghost'}`);
            if (hasCell(v)) { td.appendChild(h('span', 'v', cellText(v))); td.dataset.k = 'cell'; td.dataset.r = r.id; td.dataset.c = c.id; }
            else { td.classList.remove('ghost'); td.dataset.k = 'blank'; td.dataset.r = r.id; td.dataset.c = c.id; }
            if (on(r) && on(c)) arrive(td, stepOf(r) >= stepOf(c) ? r : c);
            tr.appendChild(td);
          });
          tb.appendChild(tr);
        });
        t.appendChild(tb);
        fig.appendChild(t);
      } else {
        const st = h('div', 'stack');
        if (txt(data.corner)) { const k = h('div', 'lab', txt(data.corner)); k.style.padding = '8px 2px 0'; st.appendChild(k); }
        R.forEach((r) => {
          const sr = h('section', `srow${r.total ? ' total' : ''}`);
          sr.dataset.k = 'srow'; sr.dataset.r = r.id;
          const rh = h('div', `rh${on(r) ? '' : ' ghost'}`, txt(r.label));
          rh.dataset.k = 'row'; rh.dataset.r = r.id;
          rh.style.position = 'relative';
          sr.appendChild(rh);
          arrive(rh, r);
          const g = h('div', 'sgrid');
          C.forEach((c, k) => {
            const v = cellOf(r, k);
            if (!hasCell(v)) return;
            const shown = on(r) && on(c);
            const sl = h('div', `sl${c.highlight ? ' key' : ''}${shown ? '' : ' ghost'}`);
            sl.style.position = 'relative';
            sl.dataset.k = 'lab'; sl.dataset.r = r.id; sl.dataset.c = c.id;
            sl.appendChild(h('span', 'lab', txt(c.label)));
            if (txt(c.unit)) { const u = h('span', 'unit', txt(c.unit)); u.dataset.k = 'unit'; u.dataset.c = c.id; sl.appendChild(u); }
            const sv = h('div', `sv${numeric[k] ? '' : ' txt'}${c.highlight ? ' key' : ''}${shown ? '' : ' ghost'}`);
            sv.style.position = 'relative';
            sv.appendChild(h('span', 'v', cellText(v)));
            sv.dataset.k = 'cell'; sv.dataset.r = r.id; sv.dataset.c = c.id;
            if (shown) { arrive(sl, stepOf(r) >= stepOf(c) ? r : c); arrive(sv, stepOf(r) >= stepOf(c) ? r : c); }
            g.append(sl, sv);
          });
          sr.appendChild(g);
          st.appendChild(sr);
        });
        fig.appendChild(st);
      }
      if (N.length) {
        const list = h('div', 'notes');
        N.forEach((n) => {
          const d = h('div', `note${on(n) ? '' : ' ghost'}`);
          d.style.position = 'relative';
          if (n.id) { d.dataset.k = 'note'; d.dataset.n = n.id; }
          if (txt(n.label)) d.appendChild(h('b', null, txt(n.label)));
          d.appendChild(h('span', null, txt(n.text)));
          if (!on(n)) d.setAttribute('aria-hidden', 'true');
          arrive(d, n);
          list.appendChild(d);
        });
        fig.appendChild(list);
      }
      wrap.replaceChildren(fig);
      return fig;
    };

    // Widest form that fits the slot: wide, then compact padding, then stacked rows.
    const W = Math.max(200, env.width || wrap.clientWidth || 600);
    const fits = (fig) => {
      const t = fig.querySelector('table');
      if (!t) return true;
      const avail = wrap.clientWidth || W;
      const need = t.scrollWidth;
      if (need > 0 && wrap.clientWidth > 0) return need <= avail + 1;
      // Not laid out yet: estimate from the longest text per column.
      const est = [txt(data.corner), ...R.map((r) => txt(r.label))].reduce((a, s) => Math.max(a, s.length), 0) * 8.2 + 16
        + C.reduce((a, c, k) => a + Math.max(txt(c.label).length * 9, txt(c.unit).length * 6.6, ...R.map((r) => cellText(cellOf(r, k)).length * (big ? 17 : 9.6))) + 24, 0);
      return est <= W;
    };
    let fig = build('wide');
    if (!fits(fig)) { fig = build('compact'); if (!fits(fig)) build('stack'); }
    applyFocus();
  };

  const key = () => JSON.stringify([env.width, env.look, env.setting, env.tab, env.reducedMotion]);
  draw(false);
  drawnKey = key();

  return {
    setStep(b, animate) {
      if (!Number.isInteger(b) || b < 1) return;
      beat = b;
      draw(!!animate && !env.reducedMotion);
    },
    setOptions(e) {
      env = { ...env, ...(e || {}) };
      if (Number.isInteger(env.beat) && env.beat > 0) beat = env.beat;
      const k = key();
      if (k === drawnKey) return;
      drawnKey = k;
      draw(false);
    },
    /** Narration (docs/narration.md 8): light `on`, dim the rest; `held` hidden with its room kept. */
    narrationFocus(st = {}) {
      narr = { narrated: !!st.narrated, on: [...(st.on || [])], held: [...(st.held || [])] };
      applyFocus();
    },
    destroy() { dead = true; root.replaceChildren(); },
  };
}
