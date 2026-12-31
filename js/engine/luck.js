// No two runs are unlucky in the same way. Everything here comes from the seed, so nothing has to be saved.
import { hashSeed } from './rng.js';

const roll = (state, what) => (hashSeed(`${state.seed}/${what}/luck`) % 9973) / 9973;
/** Between low and high, as likely to be half as much as twice as much. */
const spread = (part, low, high) => low * (high / low) ** part;

/** How fond this run is of one kind of trouble. */
export const fondness = (state, id) => spread(roll(state, `incident ${id}`), 0.3, 3);
/** How much trouble one machine is. Some were made on a Friday. 1 is about average. */
export const temper = (state, uid) => spread(roll(state, `machine ${uid}`), 0.35, 2.6);
/** How stubborn one incident is to mend. */
export const grit = (state, inc) => spread(roll(state, `fix ${inc.uid}`), 0.65, 1.7);
