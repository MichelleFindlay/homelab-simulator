// When you make a change matters nearly as much as what it is.
import { upgrades, services } from './content.js';
import { clamp, log } from './state.js';
import { chance, random } from './rng.js';
import { cheerAll } from './people.js';
import { owe } from './docs.js';

// down: how many services it takes with it, and for how long. back: part of the price saved.
export const WINDOWS = {
  day: { name: 'In the daytime', hint: 'Now. A couple of services go off while people are using them', down: 2, hours: 3, sanity: 0, back: 0 },
  night: { name: 'At 3am', hint: 'Hardly anybody notices. Sanity −2 a time, and you will be odd in the morning', down: 1, hours: 1, sanity: -2, back: 0 },
  friday: { name: '7pm on a Friday', hint: 'A fifth off, because nobody else dares. More goes down, for longer, all weekend', down: 5, hours: 9, sanity: 0, back: 0.2 },
};
/** The hour a change booked now would happen. */
export function windowAt(state, kind) {
  const { hour } = state;
  if (kind === 'night') return hour + ((3 - (hour % 24) + 24) % 24 || 24);
  if (kind === 'friday') { const at = 4 * 24 + 19; return hour + (((at - (hour % 168)) + 168) % 168 || 168); }
  return hour;
}

function disrupt(state, kind) {
  const w = WINDOWS[kind];
  const up = Object.entries(state.services).filter(([, s]) => s.busyUntil <= state.hour && s.downUntil <= state.hour).map(([id]) => id);
  const hit = [];
  // A cluster updates one machine at a time, so there is less to notice.
  for (let n = Math.min(w.down - (state.upgrades.includes('rolling') ? 1 : 0), Math.floor(up.length / 3)); n > 0; n--) hit.push(...up.splice(Math.floor(random(state) * up.length), 1));
  for (const id of hit) state.services[id].downUntil = state.hour + w.hours;
  if (w.sanity) state.sanity = clamp(state.sanity + w.sanity);
  if (kind === 'friday') { cheerAll(state, -5); state.chaos = clamp(state.chaos + 2); state.stats.fridays++; }
  if (kind === 'night') state.stats.nights++;
  return hit;
}
const names = (ids) => (ids.length > 2 ? `${ids.length} services` : ids.map((id) => services.get(id).name).join(' and '));

/** Does it, or books it. Returns what to say. */
export function makeChange(state, id, kind = state.window) {
  const def = upgrades.get(id);
  // The workbench has nobody relying on it yet.
  if (def.stage === 1 || kind === 'day') return apply(state, id, def.stage === 1 ? null : 'day');
  const at = windowAt(state, kind);
  state.changes.push({ id, at, window: kind });
  return `${def.name} is booked in for ${kind === 'night' ? '3am' : '7pm on Friday'}.`;
}
function apply(state, id, kind) {
  const def = upgrades.get(id);
  if (!state.upgrades.includes(id)) state.upgrades.push(id);
  owe(state, 1.5);
  let text = `Upgrade fitted: ${def.name}.`;
  if (kind) {
    const hit = disrupt(state, kind);
    const back = Math.round(def.money * WINDOWS[kind].back);
    if (back) { state.money += back; text += ` £${back} off, for bravery.`; }
    if (def.rep && WINDOWS[kind].back) state.rep += Math.round(def.rep * WINDOWS[kind].back);
    if (hit.length) text += kind === 'night' ? ` ${names(hit)} blinked. Nobody was awake to see it, except you.` : kind === 'friday' ? ` It took ${names(hit)} with it. Enjoy your weekend, everyone.` : ` ${names(hit)} went off for a bit. People noticed.`;
    if (kind === 'friday' && chance(state, 0.2)) { state.chaos = clamp(state.chaos + 4); text += ' Something else is now making a noise.'; }
  }
  log(state, 'good', text, true);
  return text;
}
export function runChanges(state) {
  if (!state.changes.length) return;
  const due = state.changes.filter((c) => c.at <= state.hour);
  state.changes = state.changes.filter((c) => c.at > state.hour);
  for (const c of due) apply(state, c.id, c.window);
}
export function setWindow(state, kind) {
  if (!(kind in WINDOWS)) return { ok: false, text: 'No such time' };
  state.window = kind;
  return { ok: true, text: `Upgrades will go in: ${WINDOWS[kind].name.toLowerCase()}.` };
}
