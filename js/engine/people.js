// Each person in the house has a mood of their own. Household Approval is what happens when they talk to each other.
import { HOUSEHOLD } from '../data/household.js';
import { clamp, log } from './state.js';

const DRIFT = 0.12; // of the way there each day
export const newMoods = () => Object.fromEntries(HOUSEHOLD.map((p) => [p.id, 62]));

/** Where everyone's mood is, where it is heading and why. */
export function peopleStatus(state, d) {
  return HOUSEHOLD.map((def) => {
    const reasons = [...def.needs, ...def.hates].filter(([, , test]) => test(state, d)).map(([words, points]) => [words, points]);
    const target = clamp(def.base - 6 + reasons.reduce((n, [, p]) => n + p, 0));
    const mood = state.people[def.id];
    return { def, mood, target, reasons, level: mood >= 45 ? 0 : mood >= 22 ? 1 : 2 };
  });
}
/** What one person's mood adds to Household Approval. */
export const moodPoints = (mood) => Math.max(-7, Math.min(4, (mood - 62) / 6));

export function runPeople(state, d) {
  for (const p of d.people) {
    const next = clamp(p.mood + (p.target - p.mood) * (DRIFT / 24) * (p.target < p.mood ? 2 : 1));
    if (p.mood >= 22 && next < 22) log(state, 'bad', `${p.def.name} has had enough. ${p.def.says[2]}`, true);
    state.people[p.def.id] = next;
  }
}
export const cheer = (state, id, n) => { state.people[id] = clamp(state.people[id] + n); };
export const cheerAll = (state, n) => { for (const id of Object.keys(state.people)) cheer(state, id, n); };

const EVERY = 4 * 24;
export function whyNotTalk(state, id) {
  const ready = (state.activityAt[`talk-${id}`] ?? -Infinity) + EVERY;
  return state.hour < ready ? `Give it ${Math.ceil((ready - state.hour) / 24)} more days` : null;
}
export function talk(state, id) {
  const def = HOUSEHOLD.find((p) => p.id === id);
  const why = whyNotTalk(state, id);
  if (!def || why) return { ok: false, text: why ?? 'Nobody there' };
  state.activityAt[`talk-${id}`] = state.hour;
  cheer(state, id, 8);
  const text = `You sat down with ${def.name} and did not mention computers. It took effort, and it was noticed.`;
  log(state, 'good', text);
  return { ok: true, text };
}
