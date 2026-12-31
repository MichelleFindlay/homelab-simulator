// Heat, noise, and where the household's patience and your own will settle.
import { BALANCE } from '../data/balance.js';
import { nameOf, stageOf, services } from './content.js';
import { isHeater, weatherTemp } from './weather.js';
import { moodPoints } from './people.js';
import { feuding } from './feuds.js';
import { pilePoints } from './pile.js';
import { catHost, inBed } from './cat.js';
import { carReasons } from './car.js';
import { meshNode } from './mesh.js';

export function ambientTemp(hour) {
  // Hour 0 is 1 March. Warmest at the end of July.
  const year = (hour / 24 / 360) * 2 * Math.PI;
  return BALANCE.ambient.mean + BALANCE.ambient.swing * Math.sin(year - Math.PI / 3);
}

export const roomTemp = (state, watts, mods) => ambientTemp(state.hour) + weatherTemp(state, state.hour) - (state.doorOpen ? BALANCE.doorCooling : 0) + watts * stageOf(state).heatPerW * mods.heatMul;

/** Each entry is [label, points], so the interface can explain the meter. */
export function approvalReasons(state, d) {
  const b = BALANCE.approval;
  const out = [['General goodwill', b.base]];
  for (const [id, info] of Object.entries(d.services)) {
    const def = services.get(id);
    if (!def.household) continue;
    if (info.status === 'up' || info.status === 'degraded') out.push([`${def.name} works`, def.household]);
    else if (info.status === 'down') out.push([`${def.name} is down`, -def.household * b.brokenPromise]);
  }
  const excess = d.noise - stageOf(state).noiseTolerance;
  if (excess > 0) out.push(['Noise', -excess * b.noise]);
  if (d.power.monthlyCost > b.billFree) out.push(['Electricity bill', -(d.power.monthlyCost - b.billFree) * b.bill]);
  if (d.temp > b.heatFrom) out.push(['It is hot in there', -(d.temp - b.heatFrom) * b.heat]);
  const c = BALANCE.cardboard;
  if (state.cardboard > c.ignoreUpTo) out.push(['Cardboard everywhere', -Math.min(c.worst, (state.cardboard - c.ignoreUpTo) * c.approval)]);
  for (const p of d.people) { const n = moodPoints(p.mood); if (Math.abs(n) >= 0.5) out.push([`${p.def.name} is ${n > 0 ? 'pleased' : p.level === 2 ? 'furious' : 'not pleased'}`, n]); }
  if (d.smart.total) out.push([d.smart.works ? 'Smart home' : 'Smart home, with nothing smart about it', d.smart.points]);
  const feuds = feuding(state);
  if (feuds.length) out.push([feuds.length === 1 ? feuds[0].name : `${feuds.length} feuds between appliances`, -1.5 * feuds.length]);
  if (pilePoints(state)) out.push(['The pile', pilePoints(state)]);
  if (isHeater(state, d.temp)) out.push(['The rack is keeping the house warm', 4]);
  if (Math.abs(d.climate.points) >= 0.05) out.push([d.climate.points > 0 ? 'Warm air from the garage' : 'The garage is heating the house, in this weather', d.climate.points]);
  if (Math.abs(d.access.points) >= 0.05) out.push([d.access.points > 0 ? 'Everybody has a key card' : 'Somebody has no key card', d.access.points]);
  const { poe } = d;
  if (poe.apsOn && d.network.up) out.push(['Wi-Fi that reaches the bath', poe.apsOn * BALANCE.poe.ap]);
  if (poe.aps > poe.apsOn) out.push(['No Wi-Fi upstairs', -(poe.aps - poe.apsOn) * BALANCE.poe.apDark]);
  if (poe.camsOn && d.services.doorcam?.status === 'up') out.push(['Everybody can see who is at the door', BALANCE.poe.seen]);
  if ((!d.network.up || !d.power.on) && meshNode(state)) out.push(['The village can still hear you', BALANCE.mesh.outage]);
  out.push(...carReasons(state, d.power.car, d.power.grid));
  if (d.mods.approval) out.push(['Gestures of goodwill', d.mods.approval]);
  return out;
}

export function sanityReasons(state, d) {
  const b = BALANCE.sanity;
  const out = [['Natural optimism', b.base]];
  if (state.chaos >= 1) out.push(['Knowing what you did (Chaos)', -state.chaos * b.chaos]);
  const known = state.active.filter((i) => !i.buried).length;
  if (known) out.push(['Open incidents', -known * b.incident]);
  if (state.alerts.unread > 120) out.push(['Unread alerts', -Math.min(5, (state.alerts.unread - 120) / 60)]);
  const lap = catHost(state);
  if (lap) out.push([`There is a cat on ${nameOf(lap)}`, 2]);
  else if (inBed(state)) out.push(['The cat is asleep, and not on anything', 2]);
  const excess = d.noise - stageOf(state).noiseTolerance;
  if (excess > 0) out.push(['Noise', -excess * b.noise]);
  if (d.mods.sanity) out.push(['Comforts and burdens', d.mods.sanity]);
  return out;
}

export const total = (reasons) => reasons.reduce((sum, [, points]) => sum + points, 0);
