// Asking smart things to do what they do: open, close, boil, ring. The same way for all of them.
import { ACTS, JOBS, KINDS, SCENES, STARTS_OFF } from '../data/acts.js';
import { BALANCE } from '../data/balance.js';
import { doorTo } from './access.js';
import { makerOf } from './cloud.js';
import { smartThings, whySilent } from './smart.js';
import { outsideTemp } from './climate.js';
import { weatherAt } from './weather.js';
import { clamp, log } from './state.js';

export const actOf = (id) => ACTS.get(id);
export const sceneOf = (id) => SCENES.find((s) => s.id === id);
/** Whether a thing is on, open, locked or running. The garage door is wherever the door is, whoever moved it. */
export const isOn = (state, id) => (state.smart[id] === undefined ? undefined : id === 'sec-garage' ? state.doorOpen : state.smart[id]);
export const startsOn = (id) => !STARTS_OFF.has(ACTS.get(id).kind) && !JOBS.has(id);
/** The word for how it is now. */
export const howIs = (state, id) => (JOBS.has(id) ? JOBS.get(id)[isOn(state, id) ? 'doing' : 'idle'] : KINDS[ACTS.get(id).kind][isOn(state, id) ? 2 : 3]);
/** What the button says. */
export const verbOf = (state, id) => ACTS.get(id).press ?? JOBS.get(id)?.[isOn(state, id) ? 'stop' : 'verb'] ?? KINDS[ACTS.get(id).kind][isOn(state, id) ? 1 : 0];

/** A line about what it is up to. */
export function upTo(state, def) {
  const on = isOn(state, def.id);
  const left = state.chores[def.id] - state.hour;
  if (JOBS.has(def.id)) return on ? `${howIs(state, def.id)}, ${left === 1 ? '1 hour' : `${left} hours`} left.` : `${howIs(state, def.id)}.`;
  return on || ACTS.get(def.id).press ? def.says : `${howIs(state, def.id)}.`;
}
/** Jobs that have finished since the last hour. */
export function runChores(state) {
  for (const [id, until] of Object.entries(state.chores)) {
    if (state.smart[id] === undefined) { delete state.chores[id]; continue; }
    if (until > state.hour) continue;
    turn(state, id, false);
    seen(state, id, true);
    const { done, worth } = JOBS.get(id);
    log(state, 'info', `${smartThings.get(id).name}: ${done}${enjoy(state, worth)}`);
  }
}

function truth(state, d) {
  const out = Math.round(outsideTemp(state));
  return { out, pond: Math.max(1, out - 3), temp: Math.round(d.temp), watts: Math.round(d.power.load + 340).toLocaleString('en-GB'), kwp: Math.round(d.power.solar.now),
    charge: d.power.ups ? `${Math.round(d.power.ups.charge * 100)}%` : 'nothing at all, because you have none', rain: { rain: '4 mm', storm: '31 mm, and the gauge' }[weatherAt(state)] ?? 'None' };
}
const fill = (text, words) => text.replace(/\{(\w+)\}/g, (_, key) => words[key] ?? '');
/** Small pleasures. Only the first few in a day count, because after that it is a hobby. */
function enjoy(state, worth) {
  const day = Math.floor(state.hour / 24);
  if (state.joys.day !== day) state.joys = { day, n: 0 };
  if (!worth || state.joys.n >= BALANCE.joysPerDay) return '';
  state.joys.n++;
  return Object.entries(worth).map(([meter, n]) => { state[meter] = clamp(state[meter] + n); return ` ${meter === 'sanity' ? 'Sanity' : 'Household Approval'} +${n}.`; }).join('');
}
/** Tells everybody's screen that something just happened, so that they can show it. */
function seen(state, id, over = false) { state.acted = { n: (state.acted.n + 1) % 1e6, id, ...(over ? { over } : {}) }; }
const abroad = (state, id) => (state.cloud[id] ? ` It went by way of ${makerOf(state.cloud[id]).name}, abroad.` : '');

function turn(state, id, on) {
  if (id === 'sec-garage') doorTo(state, on, 'Home Assistant');
  state.smart[id] = on;
  if (on && JOBS.has(id)) state.chores[id] ??= state.hour + JOBS.get(id).hours; else delete state.chores[id];
}
/** Turns it on or off, opens or closes it, starts or stops it. */
export function flick(state, id, d) {
  if (state.smart[id] === undefined) return { ok: false, text: 'It is not smart. Use your hands' };
  const why = whySilent(state, d, id);
  if (why) return { ok: false, text: why };
  const act = ACTS.get(id);
  const on = !isOn(state, id);
  turn(state, id, on);
  seen(state, id);
  return { ok: true, text: `${act.on ? '' : `${smartThings.get(id).name}: ${on ? 'on' : 'off'}. `}${(on ? act.on : act.off) ?? 'It only took a server.'}${abroad(state, id)}` };
}
/** Somebody has walked up to the garage door, or away from it. Says no if nothing is watching, or the door has troubles of its own. */
export function autoDoor(state, open, d) {
  const id = 'sec-autodoor';
  if (!state.smart[id] || whySilent(state, d, id) || state.doorOpen === open || state.active.some((i) => ['garage-door', 'garage-ghost'].includes(i.id))) return { ok: false, text: '' };
  turn(state, 'sec-garage', open);
  return { ok: true, text: '' };
}
/** Does the thing it is for: boils, rings, feeds the cat. Anything without a verb of its own just goes on or off. */
export function use(state, id, d) {
  const act = ACTS.get(id);
  if (!act?.press || state.smart[id] === undefined) return flick(state, id, d);
  const why = whySilent(state, d, id);
  if (why) return { ok: false, text: why };
  state.smart[id] = true;
  seen(state, id);
  return { ok: true, text: fill(act.did, truth(state, d)) + enjoy(state, act.worth) + abroad(state, id) };
}

const wants = (state, scene) => ({ on: scene.on, off: scene.off === 'all' ? Object.keys(state.smart) : scene.off, press: scene.press ?? [] });
/** How many of a scene's things you own, and why nothing would happen. */
export function sceneStatus(state, d, id) {
  const { on, off, press } = wants(state, sceneOf(id));
  const own = [...on, ...off, ...press].filter((x) => state.smart[x] !== undefined);
  return { own: own.length, why: !own.length ? 'You do not own anything it could use' : own.every((x) => whySilent(state, d, x)) ? 'Nothing is answering' : null };
}
export function runScene(state, id, d) {
  const scene = sceneOf(id);
  if (!scene) return { ok: false, text: 'No such scene' };
  const { why } = sceneStatus(state, d, id);
  if (why) return { ok: false, text: why };
  const { on, off, press } = wants(state, scene);
  let moved = 0;
  let silent = 0;
  for (const [ids, to] of [[on, true], [off, false], [press, true]]) for (const x of ids) {
    if (state.smart[x] === undefined) continue;
    if (whySilent(state, d, x)) { silent++; continue; }
    if (isOn(state, x) !== to || ids === press) moved++;
    turn(state, x, to);
  }
  seen(state, `scene:${id}`);
  const text = `${scene.name}: ${moved ? scene.says : 'it was all like that already. Everything clicked anyway.'}${silent ? ` ${silent} did not answer.` : ''}`;
  log(state, 'info', text);
  return { ok: true, text };
}
