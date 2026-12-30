// Electricity down the network cable. The access points and the cameras have no plug, so they work for as long as one switch does.
import { hardware, nameOf } from './content.js';

/** off: the uids whose port you have switched off, to leave enough for the rest. */
export const newPoe = () => ({ off: [] });
const tagged = (state, tag) => state.hw.filter((x) => hardware.get(x.id).tags.includes(tag));

/** Who is getting electricity: { switches, budget, used, loads: [{ item, def, on, why }], aps, apsOn, cams, camsOn }. First fitted, first fed. */
export function poeStatus(state, { powerOn, dead }) {
  const switches = tagged(state, 'poe');
  const alive = powerOn && !dead ? switches.filter((x) => x.status !== 'failed') : [];
  const budget = alive.reduce((n, x) => n + hardware.get(x.id).poe, 0);
  let used = 0;
  const loads = tagged(state, 'poeload').map((item) => {
    const def = hardware.get(item.id);
    const why = item.status === 'failed' ? 'It is dead' : !switches.length ? 'Needs a PoE switch' : !powerOn ? 'No power' : !alive.length ? 'The PoE switch is sending nothing'
      : state.poe.off.includes(item.uid) ? 'Its port is switched off' : used + def.poeW > budget ? 'Not enough watts left' : null;
    if (!why) used += def.poeW;
    return { item, def, on: !why, why };
  });
  const count = (tag, on) => loads.filter((x) => x.def.tags.includes(tag) && (!on || x.on)).length;
  return { switches, budget, used, loads, aps: count('ap'), apsOn: count('ap', true), cams: count('cam'), camsOn: count('cam', true) };
}
export function setPoe(state, uid, on) {
  const item = state.hw.find((x) => x.uid === uid);
  if (!item || !hardware.get(item.id).poeW) return { ok: false, text: 'That does not run on this' };
  state.poe.off = state.poe.off.filter((x) => x !== uid);
  if (!on) state.poe.off.push(uid);
  return { ok: true, text: `${nameOf(item)}: port ${on ? 'on. It is thinking about it' : 'off'}.` };
}
