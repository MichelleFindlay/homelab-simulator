// Household budgeting. Anything big enough to be noticed needs a story, and a parcel on the drive has a way of telling its own.
import { hardware, stageOf } from './content.js';
import { clamp, log } from './state.js';
import { cheerAll } from './people.js';
import { chance } from './rng.js';

export const STORIES = {
  truth: { name: 'Tell them', say: 'You told them what it cost. There was a silence, and then a longer one.', part: 1, risk: 0 },
  sale: { name: '"It was on sale"', say: '"It was on sale." It was not on sale. It was barely on a shelf.', part: 0.4, risk: 0.13 },
  always: { name: '"I\'ve always had that"', say: '"I\'ve always had that." You looked at it as though you had, too.', part: 0, risk: 0.27 },
};
const ASK = 12 * 24; // until somebody opens the bank statement
/** What the household would think of a price, told straight. */
export const sting = (state, price) => Math.min(5, 1 + price / (130 * stageOf(state).costScale));
export const noticeable = (state, price) => price >= 45 * stageOf(state).costScale;
export function receipt(state, parcel, price) {
  if (!noticeable(state, price)) return;
  state.receipts.push({ uid: parcel.uid, id: parcel.id, price, at: state.hour, story: null });
  if (state.receipts.length > 12) state.receipts.shift();
}
export const untold = (state) => state.receipts.filter((r) => r.story === null);
export function explain(state, uid, story) {
  const r = state.receipts.find((x) => x.uid === uid);
  if (!r || r.story !== null) return { ok: false, text: 'That conversation is over' };
  if (!Object.hasOwn(STORIES, story)) return { ok: false, text: 'That is not a story' };
  const { say, part } = STORIES[story];
  const cost = Math.round(sting(state, r.price) * part * 10) / 10;
  state.approval = clamp(state.approval - cost);
  if (story === 'truth') state.receipts = state.receipts.filter((x) => x !== r);
  else { r.story = story; r.told = state.hour; state.stats.fibs++; }
  const text = `${say}${cost ? ` Household Approval −${cost}.` : ''}`;
  log(state, 'info', `About the ${hardware.get(r.id).name}: ${text}`);
  return { ok: true, text };
}
function caught(state, r, how) {
  const cost = Math.round(sting(state, r.price) * 1.6 * 10) / 10;
  state.receipts = state.receipts.filter((x) => x !== r);
  state.approval = clamp(state.approval - cost);
  cheerAll(state, -4);
  state.stats.caught++;
  log(state, 'bad', `${how} Household Approval −${cost}.`, true);
}
/** Once a day somebody looks at the drive, or at the bank. */
export function runReceipts(state) {
  if (state.hour % 24 !== 18) return;
  for (const r of [...state.receipts]) {
    const { name } = hardware.get(r.id);
    const p = state.parcels.find((x) => x.uid === r.uid);
    if (r.story && p?.where === 'drive' && chance(state, STORIES[r.story].risk * 2)) caught(state, r, `The ${name} you have "always had" is on the drive, in a box, with today's date on it.`.replace('you have "always had"', r.story === 'sale' ? 'that was "on sale"' : 'you have "always had"'));
    else if (r.story === null && state.hour - r.at > ASK) {
      state.receipts = state.receipts.filter((x) => x !== r);
      const cost = Math.round(sting(state, r.price) * 1.2 * 10) / 10;
      state.approval = clamp(state.approval - cost);
      log(state, 'warn', `Somebody read the bank statement before you mentioned the ${name}, £${r.price}. Household Approval −${cost}.`);
    } else if (r.story && !p && state.hour - r.told > 20 * 24) state.receipts = state.receipts.filter((x) => x !== r); // believed, or at any rate dropped
  }
}
