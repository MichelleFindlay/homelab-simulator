// Hosting for friends and family: money, Reputation, and unpaid support calls. The calls do not stop when the hosting does.
import { FRIENDS } from '../data/friends.js';
import { clamp, log } from './state.js';
import { random } from './rng.js';

const by = new Map(FRIENDS.map((f) => [f.id, f]));
const PATIENCE = 5 * 24;
const nextCall = (state) => state.hour + Math.round((12 + random(state) * 22) * 24);
export const friendOf = (id) => by.get(id);
export const hosted = (state) => Object.keys(state.friends).filter((id) => state.friends[id].on).map((id) => by.get(id));

export function whyNotHost(state, id) {
  const def = by.get(id);
  if (!def || def.stage > state.stage) return 'Not yet';
  if (state.friends[id]?.on) return 'You already do';
  return Object.keys(state.services).length < 4 ? 'Get a few services of your own going first' : null;
}
export function hostFriend(state, id) {
  const why = whyNotHost(state, id);
  if (why) return { ok: false, text: why };
  state.friends[id] = { on: true, callAt: state.friends[id]?.callAt ?? nextCall(state), calls: state.friends[id]?.calls ?? 0 };
  const text = `You are hosting ${by.get(id).what}. ${by.get(id).name} has your number now.`;
  log(state, 'info', text, true);
  return { ok: true, text };
}
export function dropFriend(state, id) {
  if (!state.friends[id]?.on) return { ok: false, text: 'You are not hosting anything of theirs' };
  state.friends[id].on = false;
  state.rep = Math.max(0, state.rep - 4);
  const text = `You no longer host anything for ${by.get(id).name}. They will still ring. They have always been going to ring.`;
  log(state, 'warn', text);
  return { ok: true, text };
}
export const callText = (state, call) => { const { calls } = by.get(call.friend); return calls[call.n % calls.length]; };

/** choice: help | wing. */
export function answer(state, uid, choice = 'help') {
  const call = state.calls.find((c) => c.uid === uid);
  if (!call) return { ok: false, text: 'They have rung off' };
  state.calls = state.calls.filter((c) => c !== call);
  state.stats.calls++;
  const { name } = by.get(call.friend);
  if (choice === 'help') {
    state.sanity = clamp(state.sanity - 2.5);
    state.rep += 4 * state.stage;
    const text = `Forty minutes with ${name}. It was the caps lock. You were not paid. Sanity −3, Reputation +${4 * state.stage}.`;
    log(state, 'good', text);
    return { ok: true, text };
  }
  const worked = random(state) < 0.55;
  if (!worked) state.rep = Math.max(0, state.rep - 3 * state.stage);
  const text = worked ? `You told ${name} to turn it off and on again. It worked. They think you are a genius, which is a kind of lie.` : `You told ${name} to turn it off and on again. They turned off the wrong thing. Reputation −${3 * state.stage}.`;
  log(state, worked ? 'good' : 'warn', text);
  return { ok: true, text };
}
export function answerAll(state) { for (const call of [...state.calls]) answer(state, call.uid, 'wing'); }

export function runFriends(state) {
  for (const [id, f] of Object.entries(state.friends)) {
    if (state.hour < f.callAt || state.calls.length >= 4) continue;
    f.callAt = nextCall(state);
    const call = { uid: state.nextUid++, friend: id, n: f.calls++, until: state.hour + PATIENCE };
    state.calls.push(call);
    log(state, 'info', `${by.get(id).name} is on the phone. ${callText(state, call)}`);
  }
  for (const call of [...state.calls]) if (state.hour >= call.until) {
    state.calls = state.calls.filter((c) => c !== call);
    state.rep = Math.max(0, state.rep - 2 * state.stage);
    log(state, 'warn', `${by.get(call.friend).name} gave up waiting, and has told the family you are "busy with work". Reputation −${2 * state.stage}.`);
  }
}
