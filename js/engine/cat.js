// Where the cat is, what it has eaten, and what it is allowed to do, which is everything.
import { CHEWS, PLACES_TO_BE, RULES, SHOO } from '../data/cat.js';
import { nameOf, services } from './content.js';
import { clamp, log } from './state.js';
import { season } from './sun.js';
import { chance, pick, pickWeighted, random } from './rng.js';

export const newCat = () => ({ on: null, spot: 'sofa', until: 30, rules: 0 });
/** The computer it is lying on, or null. */
export const catHost = (state) => state.hw.find((h) => h.uid === state.cat.on && h.status !== 'failed') ?? null;
export function whereIsCat(state) {
  const item = catHost(state);
  return item ? `on ${nameOf(item)}, over the vent` : PLACES_TO_BE[state.cat.spot] ?? PLACES_TO_BE.sofa;
}
/** Whether it has somewhere warm of its own: the Warm Box, or the bed from the incident. With one, it leaves the computers alone. */
export const hasBed = (state) => state.upgrades.includes('catbox') || 'cat-bed' in state.flags;
/** How likely it is to want a computer to lie on: more so in winter. */
export const heatPull = (state) => (hasBed(state) ? 0 : 0.5 - 0.15 * season(state.hour));
/** Asleep in its own bed. */
export const inBed = (state) => state.cat.on === null && state.cat.spot === 'heatbox' && hasBed(state);

function settle(state, d) {
  const { cat } = state;
  cat.until = state.hour + 5 + Math.round(random(state) * 11);
  const warm = d.power.on ? d.power.devices.filter((x) => x.watts > 3 && d.hosts.some((y) => y.uid === x.uid && y.item.status !== 'failed')) : [];
  if (warm.length && chance(state, heatPull(state))) {
    cat.on = pickWeighted(state, warm.map((x) => ({ value: x.uid, weight: x.watts ** 1.5 })));
    return;
  }
  cat.on = null;
  if (hasBed(state) && d.power.on && chance(state, 0.75)) { cat.spot = 'heatbox'; return; }
  const box = state.cardboard > 0 || state.parcels.some((p) => p.where === 'garage');
  cat.spot = pick(state, ['sofa', 'patrol', 'patrol', 'conservatory', 'bed', ...(box ? ['box', 'box'] : [])]);
}
export const chewChance = (state) => (state.upgrades.includes('catsleeves') ? 0.004 : 0.02) * (catHost(state) ? 1.8 : hasBed(state) ? 0.4 : 1);
export function runCat(state, d) {
  const { cat } = state;
  if (cat.on !== null && !catHost(state)) cat.until = state.hour;
  if (hasBed(state) && cat.on !== null) Object.assign(cat, { on: null, spot: 'heatbox', until: state.hour + 12 }); // it gets down, and goes to try the new one
  if (state.hour >= cat.until) settle(state, d);
  const item = catHost(state);
  if (item) item.dust = Math.min(1, item.dust + 0.0015);
  if (state.hour % 24 !== 4 || state.hour < 15 * 24) return;
  const ids = Object.keys(state.services).filter((id) => state.services[id].busyUntil <= state.hour);
  if (!ids.length || !chance(state, chewChance(state))) return;
  const here = ids.filter((id) => item && state.services[id].host === item.uid);
  const id = pick(state, here.length ? here : ids);
  state.services[id].downUntil = Math.max(state.services[id].downUntil, state.hour + 6);
  const cost = 4 * state.stage;
  state.money -= cost;
  state.ledger.spent += cost;
  state.stats.chewed++;
  log(state, 'warn', `${pick(state, CHEWS)} ${services.get(id).name} is off until you have found another one. £${cost}.`);
}
export const whyNotShoo = (state) => (catHost(state) ? null : 'It is not in the way. It is choosing not to be');
export function shoo(state) {
  const why = whyNotShoo(state);
  if (why) return { ok: false, text: why };
  Object.assign(state.cat, { on: null, spot: 'patrol', until: state.hour + 4 + Math.round(random(state) * 5) });
  state.stats.shooed++;
  return { ok: true, text: pick(state, SHOO) };
}
/** Tries to take away its access. */
export function denyCat(state) {
  const text = RULES[Math.min(state.cat.rules, RULES.length - 1)];
  state.cat.rules = Math.min(99, state.cat.rules + 1);
  state.sanity = clamp(state.sanity - 1);
  log(state, 'info', `Access control: ${text}`);
  return { ok: true, text };
}
