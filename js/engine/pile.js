// The Pile. Kit you have retired and might need one day. You will not, but it is up to you to say so.
import { TIME_WASTERS } from '../data/market.js';
import { hardware, nameOf } from './content.js';
import { BALANCE } from '../data/balance.js';
import { clamp, log } from './state.js';
import { chance, pick, random } from './rng.js';

const no = (text) => ({ ok: false, text });
const yes = (text) => ({ ok: true, text });
export const FREE = 3; // how many before anybody mentions it
export const MAX_PILE = 24;
const find = (state, uid) => state.pile.find((p) => p.uid === uid);
const months = (state, p) => (state.hour - p.at) / 720;
/** Everything loses a little each month it is "about to go on the internet". */
export const askingPrice = (state, p) => Math.max(2, Math.round(hardware.get(p.id).price * BALANCE.resale * Math.max(0.3, 1 - p.wear * 0.6) * Math.max(0.35, 1 - months(state, p) * 0.07)));
export const pilePoints = (state) => -Math.min(7, Math.max(0, state.pile.length - FREE) * 0.7);

export function onToPile(state, item) {
  state.pile.push({ uid: item.uid, id: item.id, wear: item.wear, at: state.hour, listed: null, ...(item.name ? { name: item.name } : {}) });
}
/** Says out loud that you are never going to use it. */
export function listForSale(state, uid) {
  const p = find(state, uid);
  if (!p) return no('It has already gone');
  if (p.listed !== null) return no('It is listed already');
  p.listed = state.hour + 20 + Math.round(random(state) * 110);
  state.sanity = clamp(state.sanity + 1);
  return yes(`You have admitted it. ${nameOf(p)} is for sale at £${askingPrice(state, p)}. Sanity +1.`);
}
export function reuse(state, uid) {
  const p = find(state, uid);
  if (!p) return no('It has already gone');
  state.pile = state.pile.filter((x) => x !== p);
  state.parcels.push({ uid: p.uid, kind: 'hw', id: p.id, where: 'garage', at: 0, x: 0, z: 0, ready: false, used: { wear: p.wear, ...(p.name ? { name: p.name } : {}) } });
  state.stats.reused++;
  return yes(`${nameOf(p)} is off the pile. You knew you would need it. You will be unbearable about this.`);
}
export function tip(state, uid) {
  const p = find(state, uid);
  if (!p) return no('It has already gone');
  state.pile = state.pile.filter((x) => x !== p);
  const text = `${nameOf(p)} went to the tip. The man there said "ooh, does it work?", and you nearly brought it home.`;
  log(state, 'info', text);
  return yes(text);
}
export function runPile(state) {
  for (const p of [...state.pile]) {
    if (p.listed === null || state.hour < p.listed) continue;
    if (chance(state, 0.3)) { p.listed = state.hour + 48; log(state, 'info', `About the ${nameOf(p)}: ${pick(state, TIME_WASTERS)}`); continue; }
    const price = askingPrice(state, p);
    state.pile = state.pile.filter((x) => x !== p);
    state.money += price;
    state.ledger.income += price;
    log(state, 'good', `Sold from the pile: ${nameOf(p)}, for £${price}. You already miss it.`);
  }
}
