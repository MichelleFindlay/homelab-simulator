// Excuses, live from the API of Chaos if you have asked for that, and built in if you have not, or if it does not answer.
// https://github.com/MichelleFindlay/the-api-of-chaos. Nothing about you or the game is sent: it is one plain request.
import { EXCUSES } from './data/excuses.js';

export const SOURCE = 'https://api.dumpsterfire.uk';
const KINDS = ['oops', 'late', 'teams'];
const PATIENCE = 4000;
let last = -1;
export function builtIn(random = Math.random) {
  let i = Math.floor(random() * EXCUSES.length);
  if (i === last) i = (i + 1) % EXCUSES.length;
  last = i;
  return { text: EXCUSES[i], live: false };
}
/** Always answers. live: whether to ask the internet. get: fetch, or something like it in a test. */
export async function excuse(live, get = globalThis.fetch) {
  if (!live) return builtIn();
  try {
    const reply = await get(`${SOURCE}/excuses/${KINDS[Math.floor(Math.random() * KINDS.length)]}`, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(PATIENCE) });
    if (!reply.ok) return builtIn();
    const { reason } = await reply.json();
    const text = typeof reason === 'string' ? reason.replace(/\p{C}/gu, ' ').trim().slice(0, 240) : '';
    return text ? { text, live: true } : builtIn();
  } catch { return builtIn(); }
}
