// Key cards. Readers on the garage door and on the door into the house, who has a card, and what the readers wrote down.
import { HOUSEHOLD } from '../data/household.js';
import { characters } from './content.js';
import { chance, pick } from './rng.js';
import { log } from './state.js';

export const READERS = { garage: { upgrade: 'cardgarage', name: 'Garage door' }, house: { upgrade: 'cardhouse', name: 'House door' } };
export const hasReader = (state, door) => state.upgrades.includes(READERS[door].upgrade);
export const anyReader = (state) => hasReader(state, 'garage') || hasReader(state, 'house');
/** Who can be given one. The cat is not on this list. The cat has seen this list. */
export const HOLDERS = [
  ...HOUSEHOLD.map((p) => ({ id: p.id, name: p.name, home: true, about: 'Lives here. Would like to be able to get at the freezer' })),
  { id: 'courier', name: 'The courier', about: 'Parcels come sooner, if they can be put inside' },
  { id: 'nextdoor', name: 'Next Door', about: 'Has asked. Has asked again' },
];
export const SHUTS_AFTER = 48; // hours
export const POWERLESS = {
  open: { name: 'Fail open', hint: 'In a power cut, the doors unlock. So does everybody else' },
  shut: { name: 'Fail shut', hint: 'In a power cut, the doors stay locked. There is a key under the flowerpot' },
};
export const newAccess = () => ({ cards: Object.fromEntries(HOUSEHOLD.map((p) => [p.id, true])), autoShut: true, fail: 'open', opened: 0, log: [] });
const held = (state) => HOLDERS.filter((x) => state.access.cards[x.id]);

function write(state, who, door, ok, says) {
  state.access.log = [...state.access.log, { hour: state.hour, who, door, ok, says }].slice(-20);
}
/** The one way the garage door opens or closes, so that whatever is watching it knows. */
export function doorTo(state, open, who = 'You') {
  if (state.doorOpen === open) return;
  state.doorOpen = open;
  if (open) state.access.opened = state.hour;
  if (hasReader(state, 'garage')) write(state, who, 'garage', true, open ? 'Opened' : 'Closed');
}
/** Somebody walked through the door between the garage and the house. */
export function pass(state, inwards, who = 'You') {
  if (!hasReader(state, 'house')) return { ok: true, text: '' };
  write(state, who, 'house', true, inwards ? 'Into the house' : 'Into the garage');
  return { ok: true, text: '' };
}
export function giveCard(state, id) {
  const who = HOLDERS.find((x) => x.id === id);
  if (!who) return { ok: false, text: 'The printer has never heard of them' };
  if (!anyReader(state)) return { ok: false, text: 'There is no card reader yet' };
  const now = !state.access.cards[id];
  if (now) state.access.cards[id] = true; else delete state.access.cards[id];
  const text = now ? `${who.name} ${who.id === 'nextdoor' ? 'has a card. It has been photocopied' : 'has a card. The photograph on it is not flattering'}.` : `${who.name} no longer ${who.home ? 'has a card. It was done by email, from the next room' : 'has a card. They have kept the lanyard'}.`;
  log(state, 'info', text);
  return { ok: true, text };
}
export function setAccess(state, key, value) {
  if (key === 'autoShut' && typeof value === 'boolean') state.access.autoShut = value;
  else if (key === 'fail' && Object.hasOwn(POWERLESS, value)) state.access.fail = value;
  else return { ok: false, text: 'It does not have a setting for that' };
  return { ok: true, text: key === 'fail' ? `${POWERLESS[value].name}. ${POWERLESS[value].hint}.` : value ? 'The garage door will close itself after two days, as nobody else was going to.' : 'The garage door will stay where you leave it.' };
}
/** What the readers do for you, as multipliers and points. */
export function accessStatus(state) {
  const readers = Object.keys(READERS).filter((door) => hasReader(state, door));
  if (!readers.length) return { readers, risk: 1, points: 0, delivery: 1, words: '' };
  const cards = held(state);
  const missing = HOLDERS.filter((x) => x.home && !state.access.cards[x.id]);
  const outsiders = cards.filter((x) => !x.home).length;
  return {
    readers, missing, delivery: state.access.cards.courier ? 0.92 : 1,
    risk: (0.9 ** readers.length) * (1 + 0.06 * outsiders) * (state.access.fail === 'open' ? 1.02 : 1),
    points: Math.min(3, (HOUSEHOLD.length - missing.length) * 0.4 * readers.length) - missing.length * 1.2 * readers.length + (state.access.cards.nextdoor ? 0.5 : 0),
  };
}

const CAT = ['Denied. Went in anyway', 'Card not recognised. Cat recognised', 'Two cats entered on one card. There is one cat', 'Access granted by: cat'];
/** One hour of doors. */
export function runAccess(state) {
  if (hasReader(state, 'garage') && state.access.autoShut && state.doorOpen && state.hour - state.access.opened >= SHUTS_AFTER && !state.active.some((i) => i.id === 'garage-ghost')) doorTo(state, false, 'The timer');
  if (!anyReader(state)) return;
  const time = state.hour % 24;
  const doors = Object.keys(READERS).filter((d) => hasReader(state, d));
  if ((time < 6 || time > 21) && chance(state, 0.05)) { write(state, 'The cat', pick(state, doors), false, pick(state, CAT)); return; }
  if (time < 7 || time > 21 || !chance(state, 0.09)) return;
  const who = pick(state, HOLDERS);
  const door = who.home ? pick(state, doors) : doors.includes('garage') ? 'garage' : 'house';
  const ok = Boolean(state.access.cards[who.id]);
  write(state, who.name, door, ok, ok ? pick(state, ['In and out', 'Was looking for the big scissors', 'Freezer', 'Held it upside down, and then did not']) : pick(state, ['No card. Knocked instead', 'Tried a supermarket card', 'Waved at the camera. There is no camera']));
}
export const yourCard = (state) => `${characters.get(state.character)?.name ?? 'You'}, Head of Garage`;
