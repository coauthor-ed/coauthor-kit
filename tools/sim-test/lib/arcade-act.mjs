// One bot move in an Arcade*Scene round, per archetype (scene.constructor.KIND). Shared by arcade-bot (headless)
// and shoot (a real browser, to shoot a round past the menu). Self-contained: shoot sends it to the page as source.
//   arcadeAct(scene, wrong, spot) -> true when it acted; spot = { wrong, drop } counts Catch's deliberate slips.
export function arcadeAct(sc, wrong, spot) {
  const pl = sc.play;
  const K = sc.constructor.KIND;
  if (K === 'Spot it') {
    // Quill is moved straight to where the bot wants him; the scene's own tick decides the catch.
    const cur = pl.cur;
    if (!cur || pl.banner || pl.gulp) return false;
    const member = sc._isIn(cur.it, pl.target);
    const under = member ? !(spot.drop > 0 && sc.run.done >= 2) : spot.wrong > 0;
    const x = under ? cur.x : (cur.x > 340 ? 60 : 620);
    pl.q.x = pl.q.tx = x;
    return false;
  }
  if (K === 'Catch and sort') {
    if (!pl.cur || pl.fly) return false;
    const i = pl.bins.findIndex((b) => [].concat(pl.cur.item.is).includes(b.g.id) !== wrong);
    sc.onHit('bin', i); return true;
  }
  if (K === 'Run the key') {
    if (!pl.cur || !pl.gate || pl.gate.hit || pl.gate.botSet) return false;
    pl.gate.botSet = true;
    const fork = pl.cur.forks[pl.cur.fi];
    const right = fork.yes ? pl.gate.yesSide : 1 - pl.gate.yesSide;
    pl.lane = wrong ? 1 - right : right; return false;   // resolves when the gate arrives
  }
  if (K === 'Match it') {
    const s = pl.shots.find((q) => !q.leaving && q.right !== wrong);
    if (!s || !pl.cur) return false;
    sc.onHit('shot', s.id); return true;
  }
  if (K === 'In order') {
    if (!pl.seq) return false;
    const want = pl.placed.length;
    const p = pl.pieces.find((q) => (q.order === want) !== wrong && q.age > 0.3);
    if (!p) return false;
    sc.onHit('piece', p.id); return true;
  }
  if (K === 'True or false') {
    if (!pl.cur || pl.out) return false;
    sc._call(wrong ? !pl.cur.s.truth : pl.cur.s.truth, 340, 250); return true;
  }
  return false;
}
