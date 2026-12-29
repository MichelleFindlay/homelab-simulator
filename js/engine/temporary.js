// Temporary fixes. Every bodge is one. After a year they are holding something up, and nobody can say what.
import { incidents, stageOf } from './content.js';
import { clamp, log } from './state.js';

export const YEAR = 360 * 24;
const MAX = 40;
export const ageOf = (state, t) => state.hour - t.at;
export const isLoadBearing = (state, t) => ageOf(state, t) >= YEAR;
export function remember(state, inc) {
  state.temps.push({ uid: inc.uid, id: inc.id, at: state.hour, ...(inc.targetName ? { on: inc.targetName } : {}) });
  if (state.temps.length > MAX) state.temps.splice(state.temps.findIndex((t) => !isLoadBearing(state, t)), 1);
}
export function runTemporary(state) {
  for (const t of state.temps) if (state.hour - t.at === YEAR) {
    state.chaos = clamp(state.chaos + 2);
    state.stats.loadBearing++;
    log(state, 'warn', `"${incidents.get(t.id).bodge.label}" has been temporary for a year. It is now load-bearing. Do not touch it.`, true);
  }
}
export const undoCost = (state, t) => Math.max(3, Math.round(incidents.get(t.id).fix.cost * 0.7 * stageOf(state).costScale));
export function whyNotUndo(state, uid) {
  const t = state.temps.find((x) => x.uid === uid);
  if (!t) return 'It has already gone';
  if (isLoadBearing(state, t)) return 'It is load-bearing. Everything above it would come down';
  return state.money < undoCost(state, t) ? `Needs £${undoCost(state, t)}` : null;
}
/** Goes back and does it properly, before it comes back by itself. */
export function undo(state, uid) {
  const why = whyNotUndo(state, uid);
  if (why) return { ok: false, text: why };
  const t = state.temps.find((x) => x.uid === uid);
  const { bodge, title } = incidents.get(t.id);
  const cost = undoCost(state, t);
  state.money -= cost;
  state.ledger.spent += cost;
  state.temps = state.temps.filter((x) => x !== t);
  const relief = Math.max(1, Math.round((bodge.effects.chaos ?? 2) * 0.6));
  state.chaos = clamp(state.chaos - relief);
  if (bodge.effects.set && !state.temps.some((x) => incidents.get(x.id).bodge.effects.set === bodge.effects.set)) delete state.flags[bodge.effects.set];
  state.stats.undone++;
  const text = `"${title}" is now fixed properly, some time after the event. Chaos −${relief}.`;
  log(state, 'good', text);
  return { ok: true, text };
}
