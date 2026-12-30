// Ten-gigabit fibre between the big things, and a drawer full of plugs that are each for something else.
import { BALANCE } from '../data/balance.js';
import { hardware, nameOf } from './content.js';
import { log } from './state.js';
import { chance } from './rng.js';

const F = BALANCE.fibre;
/** uids: what has a card and a fibre in it. plugs: ones that turned out to be for somebody else's switch. wasted: how many there have ever been. */
export const newFibre = () => ({ uids: [], plugs: 0, wasted: 0 });

const itemOf = (state, uid) => state.hw.find((x) => x.uid === uid);
export const fibreSwitch = (state) => state.hw.find((x) => hardware.get(x.id).tags.includes('tengig')) ?? null;
/** Whether the switch is there, alive, and the right way round. */
export const fibreWorks = (state) => { const sw = fibreSwitch(state); return Boolean(sw) && sw.status !== 'failed' && !state.active.some((i) => i.id === 'fibre-crossed'); };
export const hasFibre = (state, uid) => state.fibre.uids.includes(uid);
/** On the fibre and working. Moving something between two of these is quick. */
export const onFibre = (state, uid) => fibreWorks(state) && hasFibre(state, uid);
export const quick = (state, a, b) => onFibre(state, a) && onFibre(state, b);

/** Could it ever have one? Nothing on a USB cable, nothing in the shed, and nothing the size of a biscuit. */
export function takesFibre(item) {
  const def = hardware.get(item.id);
  return Boolean((def.cpu || def.gb) && def.ports && !def.spot && !def.tags.includes('pi'));
}
export function whyNotFibre(state, uid) {
  const item = itemOf(state, uid);
  if (!item || !takesFibre(item)) return 'There is nowhere in it for the card to go';
  if (hasFibre(state, uid)) return 'It has one';
  if (!fibreSwitch(state)) return 'Needs the 10-Gigabit Fibre Switch';
  if (item.status === 'failed') return 'It is dead';
  if (state.fibre.uids.length >= F.ports) return `The switch has ${F.ports} places, and they are full`;
  return state.money - F.cost < -BALANCE.overdraft ? `Needs £${F.cost}` : null;
}
/** The odds that something already in the drawer is right for once. */
export const drawerOdds = (state) => Math.min(F.drawerMost, state.fibre.plugs * F.drawer);

export function fitFibre(state, uid) {
  const why = whyNotFibre(state, uid);
  if (why) return { ok: false, text: why };
  const { fibre } = state;
  const name = nameOf(itemOf(state, uid));
  const pay = (n) => { state.money -= n; state.ledger.spent += n; };
  if (fibre.plugs && chance(state, drawerOdds(state))) {
    fibre.plugs--;
    pay(F.drawerPrice);
    fibre.uids.push(uid);
    const text = `One of the plugs in the drawer fits ${name}. You have been waiting for this. £${F.drawerPrice}, for the card.`;
    log(state, 'good', text);
    return { ok: true, text };
  }
  if (chance(state, F.wrong)) {
    fibre.plugs++;
    fibre.wasted++;
    pay(F.plug);
    const text = `The plug for ${name} fits perfectly, and does nothing. It is for a different make of switch. In the drawer it goes${fibre.plugs > 1 ? `, with ${fibre.plugs - 1 === 1 ? 'the other one' : `the other ${fibre.plugs - 1}`}` : ', the first of many'}. That was £${F.plug}.`;
    log(state, 'warn', text);
    return { ok: true, text };
  }
  pay(F.cost);
  fibre.uids.push(uid);
  const text = `${name} is on the fibre. One small green light, and it is worth more than the big ones.`;
  log(state, 'good', text);
  return { ok: true, text };
}
/** For when a machine leaves. Its plug goes in the drawer, where it will fit nothing. */
export function dropFibre(state, uid) {
  if (!hasFibre(state, uid)) return { ok: false, text: 'It has no fibre' };
  state.fibre.uids = state.fibre.uids.filter((x) => x !== uid);
  state.fibre.plugs++;
  return { ok: true, text: 'Unplugged. The plug is in the drawer.' };
}

/** How many services an hour a set of disks can pass between them. All of them have to be on it: they go at the speed of the slowest. */
export const rateFor = (state, uids, slow, fast) => (uids.length > 1 && uids.every((uid) => onFibre(state, uid)) ? fast : slow);
