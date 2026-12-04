// Dirigente Movimento's achievements: what the player's own shifts earn. achievements.json (at the
// root) lists them; the openachievements library (vendor/openachievements) keeps the progress and
// reports it (to Wavedash, when the game runs there). This module only decides what to report,
// from the shift's state after the player's commands and at its end: replays, the simulator and
// the tests earn nothing, and it never changes the shift.

const NY = ['ny-penn', 'grand-central'];

/** What a shift has earned: { unlock: [ids], add: {stat: n}, set: {stat: v} }. ctx: { day, sandbox, career, levels }. */
export function earned(st, ctx = {}, ended = false) {
  const out = { unlock: [], add: {}, set: {} };
  const s = st.stats;
  if (s.connKept >= 5) out.unlock.push('COINCIDENZE');
  if (!ended || !st.end) return out;
  const day = ctx.day || {};
  const flags = day.flags || {};
  out.add.shifts = 1;
  out.add.trains = s.trains;
  out.set.best_score = st.end.score;
  out.unlock.push('PRIMO_TURNO');
  if (st.end.stars >= 3) out.unlock.push('TRE_STELLE');
  if (flags.fog && st.end.stars >= 2) out.unlock.push('NEBBIA');
  if (flags.peak && st.end.stars >= 1) out.unlock.push('FERRAGOSTO');
  if (flags.strike && st.end.stars >= 1) out.unlock.push('SCIOPERO');
  if ((flags.failures || flags.points_at || flags.signal_at) && s.orders === 0 && st.end.stars >= 1) out.unlock.push('SENZA_ORDINI');
  if (s.trains >= 10 && s.onTime === s.trains) out.unlock.push('PUNTUALE');
  if (!st.cmds.some((c) => c.c.t === 'auto' && c.c.on) && s.trains >= 10) out.unlock.push('TUTTO_A_MANO');
  if (NY.includes(st.station) && st.end.stars >= 1) out.unlock.push('NEW_YORK');
  if (st.station === 'bologna-centrale') out.unlock.push('BINARIO_XVI');
  if (st.station === 'milano-centrale' && st.end.stars >= 1) out.unlock.push('CAPO_IMPIANTO');
  // A level beyond the first now open: a promotion.
  if (ctx.career && ctx.levels && !ctx.sandbox) {
    const stars = (L) => L.days.reduce((a, d) => a + (ctx.career.best[d]?.stars || 0), 0);
    if (ctx.levels.length > 1 && stars(ctx.levels[0]) >= (ctx.levels[1].unlock || 0)) out.unlock.push('PROMOSSO');
  }
  return out;
}

export function trackAchievements(sink) {
  const done = new Set();
  const report = (fn) => {
    const oa = sink();
    if (!oa) return;
    try { fn(oa); } catch (e) { console.warn('achievements:', e); }
  };
  return {
    after(st) {
      for (const id of earned(st, {}, false).unlock) if (!done.has(id)) { done.add(id); report((oa) => oa.unlock(id)); }
    },
    ended(st, ctx) {
      const e = earned(st, ctx, true);
      for (const id of e.unlock) if (!done.has(id)) { done.add(id); report((oa) => oa.unlock(id)); }
      for (const [k, v] of Object.entries(e.add)) if (v) report((oa) => oa.add(k, v));
      for (const [k, v] of Object.entries(e.set)) report((oa) => oa.set(k, v));
      return e.unlock;
    },
    reset() { done.clear(); },
  };
}
