// Automation conflicts. Every rule makes sense. It is when they meet.
import { FEUDS } from '../data/feuds.js';
import { hasHub } from './hub.js';
import { clamp, log } from './state.js';
import { chance } from './rng.js';
import { owe } from './docs.js';

const by = new Map(FEUDS.map((f) => [f.id, f]));
export const feudOf = (id) => by.get(id) ?? null;
const bothOn = (state, f) => state.smart[f.a] === true && state.smart[f.b] === true;
/** The ones going on now. Switching either side off is a truce, not a peace. */
export const feuding = (state) => Object.keys(state.feuds).filter((id) => !state.feuds[id].settled && bothOn(state, by.get(id))).map((id) => by.get(id));
export const paused = (state) => Object.keys(state.feuds).filter((id) => !state.feuds[id].settled && !bothOn(state, by.get(id))).map((id) => by.get(id));

export function runFeuds(state) {
  if (state.hour % 24 !== 9) return;
  const now = feuding(state);
  for (const f of now) if ((state.hour - state.feuds[f.id].at) % (5 * 24) < 24 && state.hour - state.feuds[f.id].at >= 24) {
    state.approval = clamp(state.approval - 1);
    if (f.money) { state.money -= f.money * state.stage; state.ledger.spent += f.money * state.stage; }
    log(state, 'warn', `${f.name}. ${f.more}${f.money ? ` £${f.money * state.stage} of electricity.` : ''}`);
  }
  if (now.length >= 2) return;
  for (const f of FEUDS) if (!state.feuds[f.id] && bothOn(state, f) && chance(state, 0.07)) {
    state.feuds[f.id] = { at: state.hour, settled: false };
    log(state, 'warn', `A feud has started: ${f.name}. ${f.say}`, true);
    return;
  }
}
export function whyNotSettle(state, id) {
  const f = by.get(id);
  if (!f || !Object.hasOwn(state.feuds, id) || state.feuds[id].settled) return 'They are getting on fine';
  if (!hasHub(state)) return 'They live in two different apps. Needs Home Assistant, so that one thing knows about both';
  return state.sanity < 8 ? 'You are in no state to mediate' : null;
}
/** Writing the rule. It is always one more condition than you thought. */
export function settle(state, id) {
  const why = whyNotSettle(state, id);
  if (why) return { ok: false, text: why };
  const f = by.get(id);
  state.sanity = clamp(state.sanity - 2);
  owe(state, 2);
  if (chance(state, 0.22)) { log(state, 'warn', `${f.name}: your new rule works, but only on Thursdays. Sanity −2.`); return { ok: true, text: 'It works, but only on Thursdays. Have another go. Sanity −2.' }; }
  state.feuds[id].settled = true;
  state.stats.settled++;
  const text = `${f.name}: settled. "${f.rule}." Sanity −2.`;
  log(state, 'good', text);
  return { ok: true, text };
}
