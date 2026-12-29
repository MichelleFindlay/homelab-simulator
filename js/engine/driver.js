// The screwdriver in your hand, the ones you have lost, and whatever has been collecting them.
import { DRIVERS, HOARD_AT, LOST_IN, SPONSORS } from '../data/drivers.js';
import { BALANCE } from '../data/balance.js';
import { hardware } from './content.js';
import { clamp, log } from './state.js';
import { chance, pick } from './rng.js';

const D = BALANCE.driver;
const no = (text) => ({ ok: false, text });
const yes = (text) => ({ ok: true, text });
export const driverOf = new Map(DRIVERS.map((x) => [x.id, x]));
// hoard: 0 for nothing, 1 when there is something up there to find, 2 once you have met it. hands: the one in use.
export const newDriver = () => ({ hands: 'butter', have: { butter: 1 }, lost: [], drops: 0, found: 0, ceilings: 0, hoard: 0, segue: null, segueAt: 0 });

const owns = (state, id) => (state.driver.have[id] ?? 0) > 0;
/** Kept in the shop's order with nothing at nought, so that two copies of the same lab always look the same. */
function gain(state, id, n = 1) {
  const { have } = state.driver;
  state.driver.have = Object.fromEntries(DRIVERS.map((x) => [x.id, (have[x.id] ?? 0) + (x.id === id ? n : 0)]).filter(([, many]) => many > 0));
}
/** What you are using. When the chosen one has gone, the Mini comes out of your pocket first, then the best of the rest. */
export function driverNow(state) {
  const { hands } = state.driver;
  if (hands && owns(state, hands)) return driverOf.get(hands);
  if (owns(state, 'mini')) return driverOf.get('mini');
  return DRIVERS.filter((x) => owns(state, x.id)).sort((a, b) => b.speed - a.speed)[0] ?? null;
}
export const driverMul = (state) => 1 - (driverNow(state)?.speed ?? 0);

/** How likely it is to get away, over something worth this much. The more it matters, the more your hand knows. */
export const dropChance = (def, value = 0) => Math.min(D.worst, def.drop * (1 + D.nerves * Math.min(1, value / D.dear)));
export const valueOf = (state, target) => hardware.get(state.hw.find((x) => x.uid === target)?.id)?.price ?? 0;

/** One use of whatever is in your hand. Returns { id, text }: what was used, and what became of it if it was dropped. */
export function useDriver(state, { value = 0, attic = false } = {}) {
  const def = driverNow(state);
  if (!def) return { id: null, text: '' };
  if (!chance(state, dropChance(def, value))) return { id: def.id, text: '' };
  const { driver } = state;
  gain(state, def.id, -1);
  driver.drops++;
  driver.lost.push({ id: def.id, at: state.hour, where: attic ? 'in the attic' : pick(state, LOST_IN) });
  if (driver.lost.length > D.mostLost) driver.lost.shift();
  let text = `You dropped the ${bare(def)}. It is ${driver.lost.at(-1).where}, probably.`;
  if (attic && !state.attic.upgrades.includes('boarding') && chance(state, D.ceiling)) {
    driver.ceilings++;
    state.approval = clamp(state.approval - D.ceilingApproval);
    text = `You dropped the ${bare(def)}. There is no floor up here, so it went through the bedroom ceiling, handle first. Household −${D.ceilingApproval}.`;
  }
  const next = driverNow(state);
  if (next) text += ` You are down to the ${bare(next)}.`;
  log(state, 'warn', text);
  return { id: def.id, text };
}
export const bare = (def) => def.name.replace(/^The /, '');

/** The most recent one lost, of that kind if there was one. */
function comeBack(state, id = null) {
  const { driver } = state;
  let at = driver.lost.findLastIndex((x) => x.id === id);
  if (at < 0) at = driver.lost.length - 1;
  if (at < 0) return null;
  const [lost] = driver.lost.splice(at, 1);
  gain(state, lost.id);
  driver.found++;
  if (driver.found >= HOARD_AT && !driver.hoard) {
    driver.hoard = 1;
    log(state, 'info', `That is ${driver.found} screwdrivers that have come back. They are all very clean. They all smell faintly of attic.`, true);
  }
  return lost;
}
/** Somebody looking for something else entirely. Returns what to say about it, or ''. */
export function turnUp(state, sure = false) {
  if (!state.driver.lost.length || !(sure || chance(state, D.turnsUp))) return '';
  const lost = comeBack(state);
  return `Underneath is the ${bare(driverOf.get(lost.id))}, which you lost ${lost.where}. This is not there.`;
}

export function whyNotBuyDriver(state, id) {
  const def = driverOf.get(id);
  if (!def || def.stage > state.stage) return 'Not available yet';
  if ((state.driver.have[id] ?? 0) >= D.most) return 'You have plenty. For now';
  return state.money < def.price ? `Needs £${def.price}` : null;
}
/** A replacement always brings a lost one back. It is the only reliable way to find anything. */
export function buyDriver(state, id) {
  const why = whyNotBuyDriver(state, id);
  if (why) return no(why);
  const def = driverOf.get(id);
  const before = driverNow(state);
  state.money -= def.price;
  state.ledger.spent += def.price;
  gain(state, id);
  const lost = comeBack(state, id);
  if (!before || def.speed > before.speed) state.driver.hands = id;
  const text = `The ${bare(def)} came through the letterbox.${lost ? ` The ${bare(driverOf.get(lost.id))} you lost was underneath it, on the mat.` : ''} ${state.driver.hands === id ? 'It is on the workbench, ready to use.' : 'It is in the pot on the workbench.'}`;
  log(state, 'info', text);
  return yes(text);
}
export function holdDriver(state, id) {
  if (!driverOf.has(id) || !owns(state, id)) return no('You do not have one of those. You did');
  state.driver.hands = id;
  return yes(`You pick up the ${bare(driverOf.get(id))}.`);
}

/** Called when a Fix has worked. id: what it was done with. */
export function fixedWith(state, id) {
  const def = driverOf.get(id);
  if (!def) return;
  if (def.sanity) state.sanity = clamp(state.sanity + def.sanity);
  if (!def.sponsored || state.driver.segue || state.hour < state.driver.segueAt || urgent(state) || !chance(state, D.segue)) return;
  state.driver.segue = { id: pick(state, SPONSORS).id, until: state.hour + D.segueHours };
  state.driver.segueAt = state.hour + D.segueGap;
}
/** Anything still waiting for a decision. No sponsor is worth interrupting one for. */
const urgent = (state) => state.active.some((i) => i.fixUntil === null);
export const segueNow = (state) => (state.driver.segue && !urgent(state) ? SPONSORS.find((x) => x.id === state.driver.segue.id) : null);
export function skipSegue(state) {
  if (!state.driver.segue) return no('It has already stopped');
  state.driver.segue = null;
  return yes('Skipped. The screwdriver looks at its feet.');
}
/** Hourly: it stops talking by itself, and straight away if something breaks. */
export function runDriver(state) {
  if (state.driver.segue && (urgent(state) || state.hour >= state.driver.segue.until)) state.driver.segue = null;
}

/** Everything it has collected, sorted by how long you looked for it. */
export function meetHoard(state) {
  const { driver } = state;
  const n = driver.lost.length;
  for (const { id } of driver.lost) gain(state, id);
  driver.found += n;
  driver.lost = [];
  driver.hoard = 2;
  state.sanity = clamp(state.sanity + D.hoardSanity);
  const text = `Behind the water tank is the Something Else, and its hoard: 212 screwdrivers in order of size, nine 10mm sockets and the remote for a television you no longer own. ${n ? `It gives you back ${n === 1 ? 'the one' : `the ${n}`} it still had of yours` : 'It lets you hold one'}. It would like to be asked properly next time. Sanity +${D.hoardSanity}.`;
  log(state, 'good', text, true);
  return text;
}
export const metHoard = (state) => state.driver.hoard === 2;
