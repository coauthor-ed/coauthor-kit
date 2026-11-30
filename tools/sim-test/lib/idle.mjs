// The scene's own idle signal, shared by shoot (settle) and the app drive (rest check).
// A picture that holds still for 400 ms is not at rest when the scene still has work queued: a chain of
// after() tweens pauses between steps, and a screenshot or a "second press undid the first" judgement
// taken in that pause is wrong. The kit says what is queued:
//   SvgScene / GameBoard (DomSimulation): this._timers (pending after()), isPlaying() (withClock play())
//   SimScene (canvas): this._k.timers (pending after()), the iris fade, find bursts, float chips, shake, flash
//   any scene: busy()
//   any scene: restMs() -> ms of known finite motion left (arcade attract demo); shoot's settle waits it out
// pendingWork(scene) -> { known, why[] }: known = the scene exposes at least one of these; why = what is
// still queued (empty: idle). A scene that exposes none is judged by a longer still window (IDLE_FALLBACK_MS).
// Runs in the page: keep it self-contained (no imports, no closure), it is sent as source text.
export function pendingWork(s) {
  const why = [];
  if (!s) return { known: false, why };
  let known = false;
  const yes = (f) => { try { return !!f.call(s); } catch (e) { return false; } };
  if (typeof s.busy === 'function') { known = true; if (yes(s.busy)) why.push('busy()'); }
  if (typeof s.isPlaying === 'function') { known = true; if (yes(s.isPlaying)) why.push('play()'); }
  if (Array.isArray(s._timers)) { known = true; if (s._timers.length) why.push(`after() x${s._timers.length}`); }
  const k = s._k;
  if (k && typeof k === 'object' && Array.isArray(k.timers)) {
    known = true;
    if (k.timers.length) why.push(`after() x${k.timers.length}`);
    if (k.fade < 1) why.push('iris');
    if (k.burst?.alive) why.push('find burst');
    if (k.floats?.length) why.push('float chip');
    if (k.shake > 0 || k.flash > 0) why.push('shake/flash');
  }
  return { known, why };
}

/** A scene with no idle signal must hold still this long to count as at rest. */
export const IDLE_FALLBACK_MS = 1200;
