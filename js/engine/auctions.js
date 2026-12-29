// Going Once: other people's kit, by the hour. The bargains are real. So is the car park.
import { CAR_PARKS, CLAIMS, RIVALS, SELLERS } from '../data/market.js';
import { hardware } from './content.js';
import { clamp, log } from './state.js';
import { chance, pick, random } from './rng.js';

const no = (text) => ({ ok: false, text });
const yes = (text) => ({ ok: true, text });
const LOTS = 3;
const KEEP = 10 * 24; // how long a seller waits for you
export const PETROL = 6;
export const nextBid = (lot) => { const { price } = hardware.get(lot.id); return lot.top ? lot.bid + Math.max(2, Math.round(price * 0.04)) : lot.bid; };
const promised = (state, but) => state.auction.lots.filter((l) => l.top === 'you' && l !== but).reduce((n, l) => n + l.bid, 0);

function newLot(state) {
  const showing = new Set(state.auction.lots.map((l) => l.id));
  const options = [...hardware.values()].filter((x) => x.stage <= state.stage && x.stage >= state.stage - 2 && x.price >= 40 && !x.spot && !showing.has(x.id));
  if (!options.length) return;
  const def = pick(state, options);
  const wear = 0.08 + random(state) ** 1.4 * 0.8;
  const honest = wear < 0.3 ? 0 : wear < 0.6 ? 1 : 2;
  state.auction.lots.push({
    uid: state.nextUid++, id: def.id, wear, says: chance(state, 0.25) ? Math.max(0, honest - 1) : honest, seller: Math.floor(random(state) * SELLERS.length),
    limit: Math.round(def.price * (0.42 + random(state) * 0.32) * (1 - wear * 0.45)), bid: Math.max(5, Math.round(def.price * 0.12)), top: '', ends: state.hour + 24 + Math.round(random(state) * 42),
  });
}
export function runAuctions(state) {
  const { auction } = state;
  if (state.stage < 2) return;
  if (auction.lots.length < LOTS && state.hour >= auction.nextAt) { newLot(state); auction.nextAt = state.hour + 8 + Math.round(random(state) * 30); }
  for (const lot of [...auction.lots]) {
    if (state.hour >= lot.ends) { hammer(state, lot); continue; }
    // Everybody waits until the last few minutes, because everybody read the same advice.
    if ((lot.top === '' || lot.top === 'you') && nextBid(lot) <= lot.limit && chance(state, lot.ends - state.hour <= 3 ? 0.55 : 0.14)) {
      const outbid = lot.top === 'you';
      lot.bid = nextBid(lot);
      lot.top = pick(state, RIVALS);
      if (outbid) log(state, 'info', `You have been outbid on ${hardware.get(lot.id).name} by ${lot.top}. It is £${lot.bid} now. It is a matter of principle now.`);
    }
  }
  for (const w of [...auction.won]) if (state.hour >= w.by) {
    auction.won = auction.won.filter((x) => x !== w);
    state.rep = Math.max(0, state.rep - 3 * state.stage);
    log(state, 'warn', `You never collected the ${hardware.get(w.id).name}. The seller has kept it, and your £${w.price}, and has written a review of you.`);
  }
}
function hammer(state, lot) {
  const { auction } = state;
  auction.lots = auction.lots.filter((l) => l !== lot);
  if (lot.top !== 'you') return;
  const def = hardware.get(lot.id);
  state.money -= lot.bid;
  state.ledger.spent += lot.bid;
  state.stats.won++;
  auction.won.push({ uid: lot.uid, id: lot.id, wear: lot.wear, price: lot.bid, by: state.hour + KEEP, park: Math.floor(random(state) * CAR_PARKS.length) });
  const share = lot.bid / def.price;
  const regret = share > 0.55 ? 3 : share > 0.45 ? 1 : 0;
  state.sanity = clamp(state.sanity - regret);
  log(state, 'info', `Sold to you: ${def.name}, second-hand, £${lot.bid}. ${regret === 3 ? `A new one is £${def.price}. You have gone quiet. Sanity −3.` : regret ? 'You had a limit. That was not it. Sanity −1.' : 'An actual bargain. You have told everyone.'} Collection only.`, true);
}
export function whyNotBid(state, uid) {
  const lot = state.auction.lots.find((l) => l.uid === uid);
  if (!lot) return 'It has ended';
  if (lot.top === 'you') return 'You are winning. Do not bid against yourself again';
  const def = hardware.get(lot.id);
  if (def.max && [...state.hw, ...state.parcels, ...state.auction.won].filter((x) => x.id === def.id).length >= def.max) return `${def.max} is enough`;
  return state.money - promised(state, lot) < nextBid(lot) ? `Needs £${nextBid(lot)}` : null;
}
export function bid(state, uid) {
  const why = whyNotBid(state, uid);
  if (why) return no(why);
  const lot = state.auction.lots.find((l) => l.uid === uid);
  lot.bid = nextBid(lot);
  lot.top = 'you';
  // Never close enough to the end that nobody can answer.
  lot.ends = Math.max(lot.ends, state.hour + 2);
  return yes(`You bid £${lot.bid} for the ${hardware.get(lot.id).name}. Your heart is going like a hard drive.`);
}
export function whyNotCollect(state) {
  if (!state.auction.won.length) return 'There is nothing to collect';
  return state.money < PETROL ? `Needs £${PETROL} for petrol` : null;
}
/** One trip, for everything you have won. */
export function collect(state) {
  const why = whyNotCollect(state);
  if (why) return no(why);
  state.money -= PETROL;
  state.ledger.spent += PETROL;
  const said = [];
  for (const w of [...state.auction.won]) {
    const { name } = hardware.get(w.id);
    if (!w.late && chance(state, 0.14)) {
      w.late = true;
      state.sanity = clamp(state.sanity - 2);
      said.push(`Nobody came with the ${name}. You waited fifty minutes in the car park ${CAR_PARKS[w.park]}. "Sorry mate, tomorrow?" Sanity −2.`);
      continue;
    }
    state.auction.won = state.auction.won.filter((x) => x !== w);
    state.parcels.push({ uid: w.uid, kind: 'hw', id: w.id, where: 'drive', at: state.hour + 144, x: 0, z: 0, ready: false, used: { wear: w.wear } });
    said.push(`You met a man in the car park ${CAR_PARKS[w.park]}. ${w.wear > 0.6 ? `The ${name} rattles. He did not mention the rattle.` : `The ${name} is as described, more or less.`} It is on the drive.`);
  }
  const text = said.join(' ');
  log(state, 'info', text);
  return yes(text);
}
export const claimOf = (lot) => CLAIMS[lot.says];
export const sellerOf = (lot) => SELLERS[lot.seller % SELLERS.length];
