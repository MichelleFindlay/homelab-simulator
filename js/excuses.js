// Picks an excuse, and never the same one twice running.
import { EXCUSES } from './data/excuses.js';

let last = -1;
export function excuse(random = Math.random) {
  let i = Math.floor(random() * EXCUSES.length);
  if (i === last) i = (i + 1) % EXCUSES.length;
  last = i;
  return EXCUSES[i];
}
