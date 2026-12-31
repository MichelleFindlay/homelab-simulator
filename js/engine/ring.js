// The street's own fibre: digging it, cutting it, and finding out whether anybody noticed.
import { HOMES_PER_STOP, LAST_STRETCH, RING, STOPS, STRETCHES } from '../data/ring.js';
import { hardware, links } from './content.js';
import { pick } from './rng.js';
import { log } from './state.js';

export const RING_STAGE = 6;
export const newRing = () => ({ dug: [], dig: null, cuts: {} }); // dug: stretches, in the order they were done. cuts: stretch -> the hour somebody else mends it
const cabinetOf = (state) => state.hw.find((h) => hardware.get(h.id).tags.includes('cabinet')) ?? null;
const last = STRETCHES;
/** Where one of the next stretches would get to. The last one joins the two ends, and gets nowhere new. */
export function stretchName(state, n) {
  const [a, b] = nextStretches(state);
  return b === undefined ? null : STOPS[n === a ? n - 1 : n - 2].name;
}

/** Which stops light can get to, from either end. */
function lit(state) {
  const { dug, cuts } = state.ring;
  const whole = (n) => dug.includes(n) && !(cuts[n] > state.hour);
  const out = new Set();
  for (let n = 1; n < last && whole(n); n++) out.add(n);
  for (let n = last; n > 1 && whole(n); n--) out.add(n - 1);
  return out;
}

/** Stops in the order the digging got to them. The first homes to sign up are at the first. */
function reached(ring) {
  const out = [];
  for (const n of ring.dug) for (const stop of [n - 1, n]) if (stop > 0 && stop < last && !out.includes(stop)) out.push(stop);
  return out;
}

export function ringStatus(state) {
  const { ring } = state;
  const box = cabinetOf(state);
  const works = Boolean(box) && box.status !== 'failed';
  const light = works ? lit(state) : new Set();
  const order = reached(ring);
  const room = order.length * HOMES_PER_STOP;
  const homes = Math.min(state.isp.customers, room);
  const stops = STOPS.map((stop, i) => {
    const at = order.indexOf(i + 1);
    const here = at < 0 ? 0 : Math.max(0, Math.min(HOMES_PER_STOP, homes - at * HOMES_PER_STOP));
    return { ...stop, n: i + 1, reached: at >= 0, lit: light.has(i + 1), homes: here };
  });
  const cuts = Object.keys(ring.cuts).map(Number).filter((n) => ring.cuts[n] > state.hour);
  return { box, works, stops, room, homes, dark: stops.reduce((n, s) => n + (s.lit ? 0 : s.homes), 0), closed: ring.dug.length === STRETCHES, dug: ring.dug.length, of: STRETCHES, cuts, next: nextStretches(state) };
}

/** The two ends of the trench. */
export function nextStretches(state) {
  const { dug } = state.ring;
  let [a, b] = [1, last];
  while (dug.includes(a)) a++;
  while (dug.includes(b)) b--;
  return a > last ? [] : a === b ? [a] : [a, b];
}
export function stretchPrice(state, n) {
  const mole = state.upgrades.includes('mole') ? RING.mole : 1;
  const { cost, hours } = STOPS[n - 1] ?? LAST_STRETCH;
  return { cost, hours: Math.ceil(hours * mole) };
}
export function whyNotDigStretch(state, n) {
  if (state.stage < RING_STAGE) return 'Not available yet';
  const box = cabinetOf(state);
  if (!box) return 'Needs a street cabinet to start from';
  if (box.status === 'failed') return 'The cabinet is dead';
  if (state.ring.dig) return 'One hole at a time';
  if (!nextStretches(state).includes(n)) return state.ring.dug.includes(n) ? 'Already done' : 'It has to join on to something';
  const { cost } = stretchPrice(state, n);
  return state.money < cost ? `Needs £${cost}` : null;
}
export function digStretch(state, n) {
  const why = whyNotDigStretch(state, n);
  if (why) return { ok: false, text: why };
  const { cost, hours } = stretchPrice(state, n);
  state.money -= cost;
  state.ledger.spent += cost;
  const to = stretchName(state, n);
  const text = `Digging, ${to ? `towards ${to}` : 'to close the ring'}. There are cones, and already a man watching.`;
  state.ring.dig = { n, until: state.hour + hours };
  log(state, 'info', text);
  return { ok: true, text };
}

/** Somebody puts a digger through it. Returns the stretch, or null if there is nothing left to hit. */
export function cutRing(state, hours = RING.cutHours) {
  const whole = state.ring.dug.filter((n) => !(state.ring.cuts[n] > state.hour));
  if (!whole.length) return null;
  const n = pick(state, whole);
  state.ring.cuts[n] = state.hour + hours;
  return n;
}
export function mendRing(state) { state.ring.cuts = {}; }

/** What the homes on your own fibre are worth in a month, on top of what every customer pays. Homes in the dark pay nothing at all. */
export function ringIncome(state, perHome) {
  if (state.stage < RING_STAGE) return 0;
  const { homes, dark } = ringStatus(state);
  return (homes - dark) * RING.extra - dark * perHome;
}

/** Homes the fibre goes past and that have not signed up yet. */
export const waiting = (state) => (state.stage < RING_STAGE ? 0 : Math.max(0, ringStatus(state).room - state.isp.customers));

export function runRing(state) {
  const { ring } = state;
  if (ring.dig && state.hour >= ring.dig.until) {
    const { n } = ring.dig;
    const where = stretchName(state, n);
    ring.dig = null;
    ring.dug.push(n);
    if (ring.dug.length === STRETCHES) log(state, 'good', 'The ring is closed. Light can now go round either way, so there is no longer any one place to put a spade. You walked round it, twice.', true);
    else log(state, 'good', `The fibre has got to ${where}. The pavement has been put back, slightly wrong.`, true);
  }
  for (const [n, until] of Object.entries(ring.cuts)) if (state.hour >= until) delete ring.cuts[n];
}

/** Both leased lines and a way to swap between them: without those there is nothing to test. */
export function whyNotLineDrill(state) {
  if (state.links.filter((id) => links.get(id)?.leased).length < 2) return 'Needs both leased lines';
  return state.upgrades.includes('bgp') ? null : 'Needs BGP, or nothing will take over';
}
