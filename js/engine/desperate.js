// What people really do: ask strangers, hit it, go down a hole, or let the assistant have a go.
import { ASSISTANT, FORUM, THUMP } from '../data/words.js';
import { HOLE } from '../data/hole.js';
import { incidents, nameOf, services } from './content.js';
import { clamp, log } from './state.js';
import { chance, hashSeed, pick, random } from './rng.js';
import { repairHardware } from './effects.js';

const no = (text) => ({ ok: false, text });
const yes = (text) => ({ ok: true, text });

// ---- The forum ----
const TRIES = 3;
export function whyNotSearch(state, uid) {
  const inc = state.active.find((i) => i.uid === uid);
  if (!inc || inc.fixUntil !== null) return 'It is in hand';
  if (inc.tip) return 'You have an answer. Whether it is the answer is another matter';
  return (inc.asked ?? 0) >= TRIES ? 'You have read the whole internet about this' : null;
}
export function search(state, uid) {
  const why = whyNotSearch(state, uid);
  if (why) return no(why);
  const inc = state.active.find((i) => i.uid === uid);
  inc.asked = (inc.asked ?? 0) + 1;
  const r = random(state);
  const kind = r < 0.38 ? 'old' : r < 0.6 ? 'genius' : r < 0.86 ? 'nevermind' : 'closed';
  const cost = { old: 1, genius: 0, nevermind: 3, closed: 2 }[kind];
  state.sanity = clamp(state.sanity - cost);
  if (kind === 'genius' || kind === 'old') inc.tip = kind;
  if (kind === 'genius') state.stats.geniuses++;
  const means = { old: 'A fix would be half price if you follow it. It may do something else as well.', genius: 'The fix is now free, and takes half as long.', nevermind: '', closed: '' }[kind];
  return yes(`${pick(state, FORUM[kind])} ${means}${cost ? ` Sanity −${cost}.` : ''}`.replace(/ {2,}/g, ' ').trim());
}

// ---- Percussive maintenance ----
const REST = 3 * 24;
export function whyNotThump(state, uid) {
  const item = state.hw.find((h) => h.uid === uid);
  if (!item) return 'It has already gone';
  return state.hour < (item.hitAt ?? -Infinity) + REST ? 'It is still wobbling from last time' : null;
}
/** Works more often than it should. */
export function thump(state, uid) {
  const why = whyNotThump(state, uid);
  if (why) return no(why);
  const item = state.hw.find((h) => h.uid === uid);
  const inc = state.active.find((i) => i.target === uid && i.fixUntil === null);
  item.hitAt = state.hour;
  state.stats.thumps++;
  const trouble = item.status === 'failed' || inc;
  const r = random(state);
  if (trouble && r < 0.48) {
    const dead = item.status === 'failed';
    if (dead) repairHardware(state, uid, 'bodge');
    if (inc) state.active = state.active.filter((i) => i !== inc);
    item.wear = Math.max(item.wear, dead ? 0.8 : 0.3);
    state.stats.thumped++;
    const text = `${nameOf(item)}: ${pick(state, THUMP.mended)}`;
    log(state, 'good', text, true);
    return yes(text);
  }
  const worse = r > (trouble ? 0.78 : 0.7);
  if (worse) item.wear = Math.min(1.4, item.wear + 0.15);
  else if (!trouble) state.sanity = clamp(state.sanity + 1);
  const text = `${nameOf(item)}: ${pick(state, worse ? THUMP.worse : THUMP.nothing)}${worse ? ' Wear +15%.' : trouble ? '' : ' You do feel better. Sanity +1.'}`;
  if (worse) log(state, 'warn', text);
  return yes(text);
}

// ---- The Rabbit Hole ----
const HOLE_REST = 6 * 24;
export const holePot = (state) => (state.hole.depth ? HOLE.slice(0, state.hole.depth).reduce((n, s) => n + s.rep, 0) * state.stage : 0);
export function whyNotDig(state) {
  if (!state.hole.depth && state.hour < state.hole.next) return `The bulb is fine for another ${Math.ceil((state.hole.next - state.hour) / 24)} days`;
  if (state.hole.depth >= HOLE.length) return 'There is nothing below this. You have met the people who live here';
  return state.sanity <= HOLE[state.hole.depth].sanity + 3 ? 'You do not have the Sanity to go deeper' : null;
}
export function dig(state) {
  const why = whyNotDig(state);
  if (why) return no(why);
  const step = HOLE[state.hole.depth];
  state.sanity = clamp(state.sanity - step.sanity);
  if (step.risk && chance(state, step.risk)) {
    const lost = holePot(state);
    state.hole = { depth: 0, next: state.hour + HOLE_REST };
    state.chaos = clamp(state.chaos + 4);
    const text = `${step.name}: it all came down. It is dark, the light does not work, and the database is on the floor. Lost ${lost} Reputation you had not brought back yet. Chaos +4.`;
    log(state, 'warn', text, true);
    return yes(text);
  }
  state.hole.depth++;
  state.stats.deepest = Math.max(state.stats.deepest, state.hole.depth);
  return yes(`${step.name}. ${step.say} Sanity −${step.sanity}.`);
}
export function climbOut(state) {
  if (!state.hole.depth) return no('You are already at the surface');
  const won = holePot(state);
  const { name } = HOLE[state.hole.depth - 1];
  state.rep += won;
  state.hole = { depth: 0, next: state.hour + HOLE_REST };
  const text = `You came back up, blinking, from "${name}". Reputation +${won}. The bulb still flickers.`;
  log(state, 'good', text, true);
  return yes(text);
}

// ---- The assistant ----
const WAIT = 4; // hours it lets you think you are in charge
export const claims = 99.7;
/** How good it is this fortnight. It updates itself, and is never the same twice. */
export const trueAccuracy = (state) => 0.4 + ((hashSeed(`${state.seed}model${Math.floor(state.hour / 336)}`) >>> 4) % 46) / 100;
export function runAssistant(state) {
  for (const inc of [...state.active]) {
    if (inc.buried || inc.fixUntil !== null || state.hour - inc.at < WAIT || inc.helped) continue;
    const title = inc.unclear ? '???' : incidents.get(inc.id).title;
    const others = Object.keys(state.services).filter((id) => id !== inc.target && state.services[id].busyUntil <= state.hour);
    const victim = others.length ? pick(state, others) : null;
    const say = (list) => `${ASSISTANT.name}: ${pick(state, list).replaceAll('{i}', title).replaceAll('{s}', victim ? services.get(victim).name : 'the kettle')}`;
    state.stats.aiTried++;
    if (chance(state, trueAccuracy(state))) {
      inc.fixUntil = state.hour + 1;
      state.stats.aiRight++;
      state.stats.fix++;
      log(state, 'good', say(ASSISTANT.right));
    } else if (chance(state, 0.6)) {
      inc.helped = true;
      if (victim) state.services[victim].downUntil = Math.max(state.services[victim].downUntil, state.hour + 14);
      state.chaos = clamp(state.chaos + 3);
      log(state, 'bad', say(ASSISTANT.wrong), true);
    } else {
      inc.helped = true;
      inc.buried = true;
      inc.at = state.hour; // so that it is a while before anybody rings
      log(state, 'info', say(ASSISTANT.closed));
    }
  }
}

// ---- Excuses ----
export function whyNotExcuse(state, uid) {
  const inc = state.active.find((i) => i.uid === uid);
  if (!inc || inc.buried) return 'Nobody has asked';
  return inc.excused ? 'You have said something already. Do not add to it' : null;
}
/** Saying something to the household, while it is broken. What you say is up to you, or to the API of Chaos. */
export function giveExcuse(state, uid) {
  const why = whyNotExcuse(state, uid);
  if (why) return no(why);
  state.active.find((i) => i.uid === uid).excused = true;
  state.stats.excuses++;
  const believed = chance(state, 0.62);
  state.approval = clamp(state.approval + (believed ? 1.5 : -1));
  return yes(believed ? 'They nodded slowly. Household Approval +1.5.' : 'They looked at you for a long time. Household Approval −1.');
}
