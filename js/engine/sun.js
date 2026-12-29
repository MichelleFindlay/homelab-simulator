// How much sun there is. Worked out from the seed and the hour, so asking twice gives the same answer.
import { hashSeed } from './rng.js';

const DAYS = 360;
const day = (hour) => Math.floor(hour / 24);
/** -1 in midwinter, 1 in midsummer. Hour 0 is 1 March. */
export const season = (hour) => Math.sin(((hour / 24 - 20) / DAYS) * 2 * Math.PI);
export const daylight = (hour) => 12 + 4.6 * season(hour);

const roll = (seed, n, salt = '') => { let h = hashSeed(`${seed}:${salt}${n}`); h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
export const dayRoll = roll;
const CLOUD = 0.56; // the average of cloudiness below
/** 1 for a clear day, near 0 for the other kind. */
export const clearness = (state, hour = state.hour) => 0.14 + 0.84 * roll(state.seed, day(hour)) ** 1.0;
const strength = (hour) => 0.72 + 0.28 * season(hour);

/** Sunshine now, from 0 to 1. */
export function sunAt(state, hour = state.hour) {
  const light = daylight(hour);
  const since = (hour % 24) - (12 - light / 2);
  return since <= 0 || since >= light ? 0 : Math.sin((since / light) * Math.PI) * strength(hour) * clearness(state, hour);
}
/** What to expect through a whole day at this time of year. */
export const averageSun = (hour) => (2 / Math.PI) * (daylight(hour) / 24) * strength(hour) * CLOUD;

export const skyText = (state) => {
  if (!sunAt(state)) return 'Dark';
  const c = clearness(state);
  return c > 0.75 ? 'Clear' : c > 0.45 ? 'Bright spells' : c > 0.25 ? 'Cloudy' : 'Overcast, and proud of it';
};
