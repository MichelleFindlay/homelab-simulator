// The people on the other end of your fibre. Each has a mood, hours when they mind most, and something that is not your fault.
import { NEIGHBOURS, TEMPER } from '../data/neighbours.js';
import { ringStatus } from './ring.js';
import { chance, pickWeighted, random } from './rng.js';
import { clamp, log } from './state.js';
import { runStories, tell } from './stories.js';

export const newNeighbours = () => ({ mood: {}, dark: [], knock: null, nextAt: 0, visitAt: 0, stories: {}, offer: null, favour: null }); // knock: { id, until }, somebody who wants something. visitAt: when you can next go round. stories, offer, favour: see stories.js
export const neighbourOf = new Map(NEIGHBOURS.map((n) => [n.id, n]));
const at = (stop) => NEIGHBOURS.filter((n) => n.stop === stop);

/** Everybody on your fibre: { id, lit, stop, mood }. The first house at a stop signs up first. */
export function connected(state, ring = ringStatus(state)) {
  return ring.stops.flatMap((stop) => at(stop.n).slice(0, stop.homes).map((n) => ({ ...n, lit: stop.lit, where: stop.name, mood: state.neighbours.mood[n.id] ?? TEMPER.start })));
}
export const minding = (n, hour) => { const h = hour % 24; const [a, b] = n.hours; return a < b ? h >= a && h < b : h >= a || h < b; };
export const happyHomes = (state) => (state.stage < 6 ? [] : connected(state).filter((n) => n.mood >= TEMPER.happy));
export const withheld = (state) => (state.stage < 6 ? 0 : connected(state).filter((n) => n.lit && n.mood < TEMPER.cross).length);

const change = (state, id, by) => { state.neighbours.mood[id] = clamp((state.neighbours.mood[id] ?? TEMPER.start) + by); };

export function runNeighbours(state) {
  if (state.stage < 6) return;
  const book = state.neighbours;
  runStories(state);
  const all = connected(state);
  if (!all.length) { Object.assign(book, { dark: [], knock: null }); return; }
  for (const n of all) change(state, n.id, n.lit ? (TEMPER.settles - n.mood) * TEMPER.drift : minding(n, state.hour) ? -TEMPER.darkBusy : -TEMPER.dark);
  const dark = all.filter((n) => !n.lit);
  const fresh = dark.filter((n) => !book.dark.includes(n.id));
  if (fresh.length) {
    const loudest = fresh.find((n) => minding(n, state.hour)) ?? fresh[0];
    log(state, 'bad', `${loudest.name}, by ${loudest.where}, has gone dark. ${loudest.off}${fresh.length > 1 ? ` ${fresh.length === 2 ? 'So has the house next to it' : `So have ${fresh.length - 1} others`}.` : ''}`);
  }
  book.dark = dark.map((n) => n.id);
  knocking(state, all);
}
function knocking(state, all) {
  const book = state.neighbours;
  if (book.knock && !all.some((n) => n.id === book.knock.id)) book.knock = null;
  if (book.knock) {
    if (state.hour < book.knock.until) return;
    change(state, book.knock.id, -TEMPER.ignored);
    log(state, 'warn', `${neighbourOf.get(book.knock.id).name} has stopped waiting for you, and started telling people.`);
    book.knock = null;
    book.nextAt = state.hour + TEMPER.between;
    return;
  }
  if (!book.nextAt) book.nextAt = state.hour + 24;
  const lit = all.filter((n) => n.lit);
  if (state.hour < book.nextAt || !lit.length) return;
  const n = pickWeighted(state, lit.map((x) => ({ value: x, weight: 110 - x.mood })));
  book.knock = { id: n.id, until: state.hour + TEMPER.patience };
  log(state, 'info', `${n.name}, by ${n.where}, is at the door. ${n.asks}`);
}

export function whyNotVisit(state, id) {
  if (!connected(state).some((n) => n.id === id)) return 'Not on your fibre yet';
  if (state.neighbours.visitAt > state.hour) return `You have had enough tea. Again in ${state.neighbours.visitAt - state.hour} hours`;
  return state.sanity < 15 ? 'You are in no state to be seen' : null;
}
/** Going round. There is always tea, and it is never quick. */
export function visit(state, id) {
  const why = whyNotVisit(state, id);
  if (why) return { ok: false, text: why };
  const book = state.neighbours;
  const n = neighbourOf.get(id);
  const asked = book.knock?.id === id;
  change(state, id, asked ? TEMPER.mended : TEMPER.tea);
  state.sanity = clamp(state.sanity - TEMPER.sanity);
  book.visitAt = state.hour + TEMPER.visitEvery;
  if (asked) { book.knock = null; book.nextAt = state.hour + TEMPER.between + Math.floor(random(state) * TEMPER.between); state.rep += TEMPER.rep; }
  const part = asked ? null : tell(state, id);
  const text = part ? `${n.name}: ${part}` : asked ? `${n.name}: ${n.was}` : `You went round to see ${n.name}. There was tea. ${n.likes}`;
  log(state, 'good', text);
  return { ok: true, text };
}
/** The other thing you can do, from where you are sitting. */
export function offAndOn(state) {
  const book = state.neighbours;
  if (!book.knock) return { ok: false, text: 'Nobody is at the door' };
  const n = neighbourOf.get(book.knock.id);
  const worked = chance(state, TEMPER.offAndOn);
  change(state, n.id, worked ? TEMPER.tea : -TEMPER.ignored);
  book.knock = null;
  book.nextAt = state.hour + TEMPER.between + Math.floor(random(state) * TEMPER.between);
  const text = worked ? `You told ${n.name} to turn it off and on again. It worked. Neither of you will ever know why.` : `You told ${n.name} to turn it off and on again. They had. They had done that four times before they walked here.`;
  log(state, worked ? 'good' : 'warn', text);
  return { ok: true, text };
}
