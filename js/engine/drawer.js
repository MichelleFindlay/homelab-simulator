// It may save you. It never has the cable you need. It will have it once you have bought another.
import { CABLES, FINDS } from '../data/drawer.js';
import { applyEffects } from './effects.js';
import { hashSeed, pickWeighted } from './rng.js';
import { turnUp } from './driver.js';
import { log } from './state.js';

const EVERY = 30;
export const cableFor = (inc) => CABLES[hashSeed(`cable${inc.uid}`) % CABLES.length];
export const cableWanted = (state) => { const inc = state.active.find((i) => i.id === 'cable-needed'); return inc ? cableFor(inc) : null; };
export const whyNotRummage = (state) => (state.hour < state.drawer.at ? `You have only just closed it. Give it ${state.drawer.at - state.hour} hours` : null);

export function rummage(state) {
  const why = whyNotRummage(state);
  if (why) return { ok: false, text: why };
  state.drawer.at = state.hour + EVERY;
  state.drawer.draws++;
  const wanted = cableWanted(state);
  let text;
  if (!wanted && 'bought-cable' in state.flags) {
    // The moment it stops mattering, there it is.
    const cable = CABLES[state.flags['bought-cable'] % CABLES.length];
    delete state.flags['bought-cable'];
    state.drawer.found++;
    state.sanity = Math.max(0, state.sanity - 2);
    text = `Right on top: ${cable}. Two of them. It has been there all along. You bought one last week. Sanity −2.`;
  } else {
    const find = pickWeighted(state, FINDS.map((f) => ({ value: f, weight: f.part && state.drawer.part ? 0 : f.p })));
    if (find.part) state.drawer.part = true;
    applyEffects(state, find.effects);
    text = `${find.text}${wanted ? ` It is not ${wanted}.` : ''}`;
  }
  const driver = turnUp(state);
  if (driver) text += ` ${driver}`;
  log(state, 'info', `The Drawer of Cables: ${text}`);
  return { ok: true, text };
}
