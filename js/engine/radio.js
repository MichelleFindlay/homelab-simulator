// The listening post: a cheap stick, an antenna, and everything that is shouted into the air for anybody to hear.
import { AIRLINES, CHANNELS, KINDS_OF_PLANE, ODD, OVERHEARD, TOWNS } from '../data/air.js';
import { BALANCE } from '../data/balance.js';
import { hardware } from './content.js';
import { clamp, log } from './state.js';
import { dayRoll } from './sun.js';
import { weatherAt } from './weather.js';

const R = BALANCE.radio;
/** tune: what each stick is listening to. photos: from the satellites, newest first. sky: the hour the forecast runs out. odd: strange things seen. */
export const newRadio = () => ({ tune: ['planes', 'house'], feed: false, spotted: 0, photos: [], sky: 0, odd: [] });

const working = (state, tag) => state.hw.filter((x) => x.status !== 'failed' && hardware.get(x.id).tags.includes(tag));
export const sticks = (state) => working(state, 'sdr');
export const aerial = (state) => working(state, 'aerial')[0] ?? null;
const deaf = (state) => state.active.some((i) => i.id === 'radio-hash');
export const tunedTo = (state) => (deaf(state) ? [] : state.radio.tune.slice(0, sticks(state).length));
/** Whether anybody is listening to that, as long as the lights are on. */
export const hears = (state, channel) => tunedTo(state).includes(channel) && (channel !== 'weather' || Boolean(aerial(state)));

/** Aeroplanes that turned up in one hour, each on a straight line across the map. Nothing about them is kept: the same hour always has the same ones. */
function arrivals(state, hour) {
  if (hour < 0) return [];
  const roll = (salt) => dayRoll(state.seed, hour, `fly${salt}`);
  const night = hour % 24 < 6;
  const count = Math.floor(roll('n') * (night ? 3 : 5)) + (night ? 0 : 2);
  return Array.from({ length: count }, (_, i) => {
    const r = (what) => roll(`${what}${i}`);
    const odd = r('odd') < 0.03 ? ODD[Math.floor(r('which') * ODD.length)] : null;
    const [airline, code] = AIRLINES[Math.floor(r('a') * AIRLINES.length)];
    const from = Math.floor(r('f') * TOWNS.length);
    return {
      id: `${hour}-${i}`, at: hour, odd, call: odd ? odd.call || '(nothing)' : `${code}${Math.floor(100 + r('c') * 899)}`, airline: odd ? '' : airline,
      kind: odd ? odd.kind : KINDS_OF_PLANE[Math.floor(r('k') * KINDS_OF_PLANE.length)],
      from: odd ? '' : TOWNS[from], to: odd ? '' : TOWNS[(from + 1 + Math.floor(r('t') * (TOWNS.length - 1))) % TOWNS.length],
      feet: odd ? Math.round(9 + r('h') * 30) * 100 : Math.round(110 + r('h') * 280) * 100, knots: odd ? Math.round(12 + r('s') * 120) : Math.round(240 + r('s') * 260),
      // heading, and how far the line passes from the pole. Strange things come closer.
      way: r('w') * Math.PI * 2, miss: (r('m') * 2 - 1) * (odd ? 30 : R.shared * 0.9),
    };
  });
}
/** Where one is, in km east and north of the pole, or null once it has gone. */
function place(plane, hour) {
  const half = plane.odd ? R.indoors * 0.8 : Math.sqrt(Math.max(0, R.shared ** 2 - plane.miss ** 2)); // the strange ones never go far
  const along = ((hour - plane.at + 0.5) / R.stay) * 2 * half - half;
  if (along > half) return null;
  const [sin, cos] = [Math.sin(plane.way), Math.cos(plane.way)];
  const [x, y] = [sin * along + cos * plane.miss, cos * along - sin * plane.miss];
  return { ...plane, x, y, km: Math.hypot(x, y) };
}
/** Everything on the map at the moment, nearest first. mine: heard here, not by somebody you swap with. */
export function planesNow(state, range, shared = false) {
  const out = [];
  for (let h = state.hour - R.stay; h <= state.hour; h++) for (const p of arrivals(state, h)) {
    const now = place(p, state.hour);
    if (now && (now.km <= range || (shared && now.km <= R.shared))) out.push({ ...now, mine: now.km <= range });
  }
  return out.sort((a, b) => a.km - b.km);
}

/** The satellites go over twice a day, never when you would like. */
export const isPass = (state, hour) => { const half = Math.floor(hour / 12); return hour % 12 === Math.floor(dayRoll(state.seed, half, 'pass') * 12); };
export function nextPass(state) { for (let h = state.hour + 1; ; h++) if (isPass(state, h)) return h; }

export function radioStatus(state, { powerOn, networkUp }) {
  const count = sticks(state).length;
  const antenna = aerial(state);
  const tuned = powerOn ? tunedTo(state) : [];
  const listening = tuned.includes('planes');
  const range = antenna ? R.range : R.indoors;
  const feeding = listening && state.radio.feed && networkUp;
  return {
    sticks: count, antenna, tuned, range, listening, feeding, deaf: count > 0 && deaf(state), on: powerOn,
    planes: listening ? planesNow(state, range, feeding) : [], rep: feeding ? (antenna ? R.feed : R.feedIndoors) : 0, up: feeding ? R.feedUp : 0,
    forecast: state.radio.sky > state.hour, pass: tuned.includes('weather') && antenna ? nextPass(state) : null,
  };
}

export function tuneRadio(state, slot, channel) {
  const n = Number(slot);
  if (!Object.hasOwn(CHANNELS, channel) || !Number.isInteger(n) || n < 0 || n >= sticks(state).length) return { ok: false, text: 'There is no radio to tune' };
  if (state.radio.tune[n] === channel) return { ok: false, text: 'It is listening to that already' };
  state.radio.tune[n] = channel;
  return { ok: true, text: `Radio ${n + 1} is listening on ${CHANNELS[channel].mhz}. ${channel === 'weather' && !aerial(state) ? 'It needs the antenna outside to hear anything.' : 'It heard something straight away. It was you.'}` };
}
export function setFeed(state, on) {
  if (!sticks(state).length) return { ok: false, text: 'Needs a USB radio stick' };
  state.radio.feed = on === true;
  const text = on ? 'You are swapping aeroplanes with strangers. They have started sending you theirs.' : 'You have stopped sharing. A man in Belgium has noticed.';
  log(state, 'info', text);
  return { ok: true, text };
}

/** One hour of listening. */
export function runRadio(state, d) {
  const { radio } = state;
  if (d.radio.listening) {
    for (const p of d.radio.planes) {
      if (!p.mine) continue;
      // Counted once, on the first hour it is close enough.
      const before = place(p, state.hour - 1);
      if (p.at < state.hour && before && before.km <= d.radio.range) continue;
      radio.spotted++;
      if (p.odd && !radio.odd.includes(p.odd.id)) {
        radio.odd.push(p.odd.id);
        state.sanity = clamp(state.sanity + 1);
        log(state, 'good', p.odd.say, true);
      }
    }
  }
  if (d.radio.tuned.includes('weather') && d.radio.antenna && isPass(state, state.hour)) {
    radio.photos = [{ hour: state.hour, weather: weatherAt(state) }, ...radio.photos].slice(0, R.photos);
    radio.sky = state.hour + R.forecast;
    state.sanity = clamp(state.sanity + 0.4);
  }
  if (d.radio.tuned.includes('house') && dayRoll(state.seed, state.hour, 'bell') < 1 / 60) log(state, 'info', `On 433 MHz: ${OVERHEARD[Math.floor(dayRoll(state.seed, state.hour, 'what') * OVERHEARD.length)]}`);
}
