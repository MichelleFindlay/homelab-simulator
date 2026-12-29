// What a run is worth, at any moment. Only what you did counts, not what you have in the bank.
import { ENDINGS } from '../data/endings.js';
import { modeOf } from '../data/modes.js';

export function scoreParts(state) {
  const { stats } = state;
  return [
    ['Moving up', (state.stage - 1) * 1500],
    ['Most services at once', stats.peakServices * 20],
    ['Money earned', Math.floor(stats.earned / 10)],
    ['Incidents fixed', stats.fix * 10],
    ['Repairs for the neighbours', stats.jobs * 15],
    ['Longest perfect run, in days', stats.bestUptimeDays * 10],
    ['Bodges', stats.bodge * -5],
    ['How it ended', state.ending && ENDINGS[state.ending.id].win ? 2500 : 0],
  ].filter(([, points]) => points);
}

export const scoreOf = (state) => Math.max(0, Math.round(scoreParts(state).reduce((sum, [, points]) => sum + points, 0) * modeOf(state).score));
