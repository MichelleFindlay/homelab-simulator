// The easy way to make something smart: somebody else's computer. It costs less, needs no hub, and lasts as long as they do.
import { MAKERS } from '../data/makers.js';
import { log } from './state.js';
import { hashSeed } from './rng.js';

const by = new Map(MAKERS.map((m) => [m.id, m]));
export const makerOf = (id) => by.get(id) ?? null;
/** The hour a manufacturer switches it all off. Different in every run, and never announced early enough. */
export const endOf = (state, maker) => (makerOf(maker).last + (hashSeed(`${state.seed}${maker}`) % 80) - 40) * 24;
export const isDead = (state, id) => Boolean(state.cloud[id]) && state.hour >= endOf(state, state.cloud[id]);
/** Who would sell you this today. Null once they have all gone. */
export function sellerFor(state, id) {
  const alive = MAKERS.filter((m) => endOf(state, m.id) > state.hour + 15 * 24);
  return alive.length ? alive[hashSeed(id) % alive.length] : null;
}
export const cloudPrice = (def) => Math.max(5, Math.ceil(def.price * 0.6));
export const rescuePrice = (def) => Math.max(4, Math.ceil(def.price * 0.35));
const owned = (state, maker) => Object.keys(state.cloud).filter((id) => state.cloud[id] === maker);

export function runMakers(state) {
  for (const { id, name, bye } of MAKERS) {
    const mine = owned(state, id);
    if (!mine.length) continue;
    const end = endOf(state, id);
    const things = `${mine.length} of your things`;
    if (state.hour === end - 14 * 24) log(state, 'warn', `An email from ${name}: "Exciting changes to your account." ${things} depend on it. You have a fortnight.`, true);
    if (state.hour === end) log(state, 'bad', `${name} ${bye} ${things} ${mine.length === 1 ? 'is now an ornament' : 'are now ornaments'}.`, true);
  }
}
