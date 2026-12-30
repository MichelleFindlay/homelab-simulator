// The internet that comes through the air, for when somebody digs up the other one. It takes over by itself, and is worse.
import { BALANCE } from '../data/balance.js';
import { STANDBY } from '../data/links.js';
import { hardware } from './content.js';
import { log } from './state.js';
import { weatherAt } from './weather.js';

const B = BALANCE.standby;
const by = new Map(STANDBY.map((x) => [x.id, x]));
export const standbyOf = (id) => by.get(id) ?? null;
/** off: plans you have cancelled. used: GB on the 4G this month. on: which one is carrying everything, or null. hours: how long they have, ever. */
export const newStandby = () => ({ off: [], used: 0, on: null, hours: 0 });

const kitFor = (state, link) => state.hw.find((x) => hardware.get(x.id).tags.includes(link.kit)) ?? null;
/** Every one you own the box for: { link, item, paid, up, why }. why: what is making it slower than it says on the box. */
export function standbyLines(state) {
  const [from, to] = B.rush;
  const clock = state.hour % 24;
  return STANDBY.map((link) => ({ link, item: kitFor(state, link) })).filter((x) => x.item).map(({ link, item }) => {
    const spent = Boolean(link.cap) && state.standby.used >= B.cap;
    const rush = Boolean(link.cap) && clock >= from && clock < to;
    return {
      link, item, paid: !state.standby.off.includes(link.id), up: spent ? B.slow : link.up * (rush ? B.left : 1),
      why: spent ? 'Slowed down until the end of the month' : rush ? 'Slow until ten, when the village goes to bed' : null,
    };
  });
}
export const standbyCost = (state) => standbyLines(state).reduce((n, x) => n + (x.paid ? x.link.monthly : 0), 0);
/** A storm is between you and space. */
export const skyShut = (state) => weatherAt(state) === 'storm';
/** The ones that would work if they were asked, quickest first. cut: routes that are out. */
export const standbyReady = (state, cut) => standbyLines(state)
  .filter((x) => x.paid && x.item.status !== 'failed' && !x.link.routes.some((r) => cut.has(r)))
  .map((x) => ({ ...x.link, up: x.up, standby: true })).sort((a, b) => b.up - a.up);

export function setStandby(state, id, on) {
  const line = standbyLines(state).find((x) => x.link.id === id);
  if (!line) return { ok: false, text: 'Needs its box first' };
  if (line.paid === (on === true)) return { ok: false, text: on ? 'It is on already' : 'It is off already' };
  state.standby.off = state.standby.off.filter((x) => x !== id);
  if (!on) state.standby.off.push(id);
  const text = on ? `${line.link.name} is ready to take over. £${line.link.monthly} a month, whether or not anybody digs.` : `${line.link.name} cancelled. ${line.link.isp} asked why. ${line.link.isp} asked if you were sure.`;
  log(state, 'info', text);
  return { ok: true, text };
}

/** One hour. */
export function runStandby(state, d) {
  const s = state.standby;
  if (state.hour % 720 === 0) s.used = 0;
  const now = d.power.on && d.network.onStandby ? d.network.active : null;
  if (now && s.on !== now.id) log(state, 'warn', s.on ? `The internet has moved to ${now.name}.` : `The cable is out, and ${now.name} has taken over by itself. It is ${now.up} Mbps up, which is not many, but it is not none.`, !s.on);
  else if (!now && s.on && d.network.up && d.power.on) log(state, 'good', `The cable is back. ${by.get(s.on).name} can go and sit down.`);
  s.on = now?.id ?? null;
  if (!now) return;
  s.hours++;
  if (!now.cap) return;
  const before = s.used;
  s.used = Math.min(9999, s.used + Math.min(d.network.demand, now.up) * B.gbPerMbps);
  if (before < B.cap && s.used >= B.cap) log(state, 'warn', `That is ${B.cap} GB. ${now.name} is now ${B.slow} Mbps until the end of the month. ${now.isp} calls this "unlimited".`, true);
}
