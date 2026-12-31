// The halfway marks inside a long stage. See data/milestones.js.
import { MILESTONES } from '../data/milestones.js';
import { goalItems } from './actions.js';
import { applyEffects } from './effects.js';
import { log } from './state.js';

const EVERY = 6; // hours between looks
export const reachedMilestones = (state) => MILESTONES.filter((m) => state.milestones[m.id] !== undefined);
/** The ones in this stage and any left behind in the ones before it, with how far each has got. */
export function milestones(state, d) {
  return MILESTONES.filter((m) => m.stage === state.stage || (m.stage < state.stage && state.milestones[m.id] === undefined && state.milestoneFrom <= m.stage))
    .map((m) => ({ ...m, done: state.milestones[m.id] !== undefined, items: goalItems(state, m.needs, d) }));
}
export function runMilestones(state, d) {
  if (state.hour % EVERY) return;
  for (const m of milestones(state, d)) {
    if (m.done || !m.items.every((i) => i.have >= i.need)) continue;
    state.milestones[m.id] = state.hour;
    applyEffects(state, m.reward);
    log(state, 'good', `Milestone: ${m.name}. ${m.text}`, true);
  }
}
