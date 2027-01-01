// The smart home. Lovely while Home Assistant is up. When it is not, you own a great many things that used to have switches.
import { NEEDS, SMART, SMART_GROUPS } from '../data/smart.js';
import { ACTS, JOBS, STARTS_OFF } from '../data/acts.js';
import { clamp, log } from './state.js';
import { owe } from './docs.js';
import { cloudPrice, isDead, makerOf, rescuePrice, sellerFor } from './cloud.js';
import { PROTOCOLS, answers, hasHub, hubWorks, protocolOf, radios } from './hub.js';

export const smartThings = new Map(SMART.map((x) => [x.id, x]));
export const smartGroups = new Map(SMART_GROUPS.map((g) => [g.id, g]));
export const smartCount = (state) => Object.keys(state.smart).length;
export const groupDone = (state, id) => smartGroups.get(id).items.every((x) => state.smart[x.id] !== undefined && !isDead(state, x.id));

export function smartStatus(state, statuses, powerOn, online = true) {
  const total = smartCount(state);
  const cloudy = Object.keys(state.cloud);
  const dead = cloudy.filter((id) => isDead(state, id)).length;
  const heard = radios(state);
  const works = hubWorks(state, statuses.homeauto?.status, powerOn);
  const local = Object.keys(state.smart).filter((id) => !state.cloud[id]);
  const lost = (works ? local.filter((id) => !heard.has(protocolOf(id))).length : local.length) + (online && powerOn ? dead : cloudy.length);
  // The first few are a delight. After that it is a hobby.
  const points = Math.min(9, 1.3 * Math.sqrt(total - lost)) - Math.min(20, 1.9 * Math.sqrt(lost));
  return { total, works, online: online && powerOn, cloudy: cloudy.length, dead, points, lost, radios: heard, groups: SMART_GROUPS.filter((g) => groupDone(state, g.id)).map((g) => g.id) };
}
/** way: local, through Home Assistant, or cloud, through whoever made it. */
export function whyNotConvert(state, id, way = 'local') {
  const def = smartThings.get(id);
  if (!def || !['local', 'cloud'].includes(way)) return 'No such thing';
  if (state.smart[id] !== undefined) return 'Already smart';
  if (state.stage < 2) return 'From The Shelf onwards';
  if (NEEDS[id] && state.smart[NEEDS[id]] === undefined) return `Needs the ${smartThings.get(NEEDS[id]).name} first`;
  if (way === 'cloud') {
    if (!sellerFor(state, id)) return 'There is nobody left who sells them';
    return state.money < cloudPrice(def) ? `Needs £${cloudPrice(def)}` : null;
  }
  return whyNotLocal(state, id) ?? (state.money < def.price ? `Needs £${def.price}` : null);
}
function whyNotLocal(state, id) {
  if (!hasHub(state)) return 'Needs Home Assistant. Install it, or buy a Home Assistant Green';
  const protocol = protocolOf(id);
  return radios(state).has(protocol) ? null : `It speaks ${PROTOCOLS[protocol].name}. Needs ${PROTOCOLS[protocol].needs}`;
}
const pay = (state, n) => { state.money -= n; state.ledger.spent += n; };
export function convert(state, id, way = 'local') {
  const why = whyNotConvert(state, id, way);
  if (why) return { ok: false, text: why };
  const def = smartThings.get(id);
  let how;
  if (way === 'cloud') {
    const maker = sellerFor(state, id);
    pay(state, cloudPrice(def));
    state.cloud[id] = maker.id;
    how = `through ${maker.name}. It took a minute, an account and your date of birth`;
  } else { pay(state, def.price); how = `over ${PROTOCOLS[protocolOf(id)].name}`; }
  state.smart[id] = !STARTS_OFF.has(ACTS.get(id).kind) && !JOBS.has(id); // true: switched on, locked or running
  owe(state, way === 'cloud' ? 0.1 : 0.5);
  const text = `${def.name} is now smart, ${how}. ${groupDone(state, def.group) ? `That is all of ${smartGroups.get(def.group).name}.` : way === 'cloud' ? 'It would like to send you offers.' : 'Home Assistant has discovered it, and would like you to choose an area.'}`;
  log(state, 'info', text);
  return { ok: true, text };
}
/** Opens it up and points it at Home Assistant, whether or not its maker is still with us. */
export function whyNotRescue(state, id) {
  if (!state.cloud[id]) return 'It does not depend on anybody';
  const cost = rescuePrice(smartThings.get(id));
  return whyNotLocal(state, id) ?? (state.money < cost ? `Needs £${cost}` : null);
}
export function rescue(state, id) {
  const why = whyNotRescue(state, id);
  if (why) return { ok: false, text: why };
  const { name } = makerOf(state.cloud[id]);
  pay(state, rescuePrice(smartThings.get(id)));
  delete state.cloud[id];
  state.smart[id] = !JOBS.has(id);
  delete state.chores[id];
  owe(state, 0.5);
  state.sanity = clamp(state.sanity - 1);
  const text = `${smartThings.get(id).name}: freed from ${name}, with four wires and a video by a teenager. It answers to you now. Sanity −1.`;
  log(state, 'good', text);
  return { ok: true, text };
}
/** Puts the switch back. */
export function unsmart(state, id) {
  if (state.smart[id] === undefined) return { ok: false, text: 'It has a switch already' };
  delete state.smart[id];
  delete state.chores[id];
  delete state.cloud[id];
  const text = `${smartThings.get(id).name}: the switch is back. It goes click. Everybody has had a turn.`;
  log(state, 'info', text);
  return { ok: true, text };
}
/** Why something smart is not answering, or null when it is. */
export function whySilent(state, d, id) {
  const other = NEEDS[id];
  if (answers(state, d, id)) return !other ? null : state.smart[other] === undefined ? `It needs the ${smartThings.get(other).name}` : whySilent(state, d, other);
  if (state.cloud[id]) return isDead(state, id) ? `${makerOf(state.cloud[id]).name} has closed. It is an ornament` : `It cannot reach ${makerOf(state.cloud[id]).name}. It would like to be online`;
  return d.smart.works ? `Unavailable. Nothing here speaks ${PROTOCOLS[protocolOf(id)].name} any more` : 'Home Assistant is down. There used to be a switch';
}
