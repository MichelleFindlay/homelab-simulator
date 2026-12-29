import { ATTIC_ACTIONS_PER_VISIT, ATTIC_CABLE_STEPS, ATTIC_UPGRADES } from '../data/attic.js';
import { hardware } from './content.js';
import { clamp, log } from './state.js';
import { meetHoard, turnUp, useDriver } from './driver.js';
import { pick, pickWeighted } from './rng.js';
import { MAX_PILE, onToPile } from './pile.js';
import { season } from './sun.js';

const no = (text) => ({ ok: false, text });
const yes = (text) => ({ ok: true, text });
const has = (state, id) => state.attic.upgrades.includes(id);
const MAX_STASH = 3;
const OLD_HARDWARE = ['sd128', 'switch5', 'usbhdd', 'minipc'];

export const atticCapacity = (state) => MAX_STASH + (has(state, 'boarding') ? 2 : 0);

/** Seasonal attic temperature, moderated by ventilation. */
export function atticTemperature(state) {
  const outside = 19 + 17 * season(state.hour);
  return Math.round(19 + (outside - 19) * (has(state, 'ventilation') ? 0.48 : 1));
}

/** Daily wear risks for hardware stored in the attic. */
export function atticConditions(state) {
  const temp = atticTemperature(state);
  const heat = Math.max(0, Math.abs(temp - 20) - 8) * 0.0007;
  const damp = has(state, 'boarding') ? 0.001 : 0.004;
  const pests = has(state, 'sensors') ? 0.0005 : 0.0025;
  return { temp, heat, damp, pests };
}

export function whyNotEnterAttic(state) {
  if (state.stage < 3) return 'The attic opens at Stage 3';
  if (state.attic.active) return 'You are already in the attic';
  if (state.ending || state.pendingChoice) return 'There are more important things to deal with first';
  return null;
}

export function enterAttic(state) {
  const why = whyNotEnterAttic(state);
  if (why) return no(why);
  const ladder = has(state, 'ladder');
  state.attic.active = true;
  state.attic.actionsLeft = ATTIC_ACTIONS_PER_VISIT;
  state.attic.visits++;
  state.attic.radioSignal = Math.max(state.attic.radioSignal, 1);
  const sanityCost = ladder ? 2 : 4;
  state.sanity = clamp(state.sanity - sanityCost);
  const text = `You climb into the attic. ${ATTIC_ACTIONS_PER_VISIT} actions, ${ladder ? '1 hour' : '3 hours'} and Sanity −${sanityCost}.`;
  log(state, 'info', text);
  return yes(text);
}

export function whyNotAtticAction(state) {
  if (!state.attic.active) return 'Climb into the attic first';
  if (state.attic.actionsLeft <= 0) return 'This visit is over';
  return null;
}

function useAction(state) {
  state.attic.actionsLeft--;
  if (!state.attic.actionsLeft) {
    state.attic.active = false;
    log(state, 'info', 'Three things done. That is enough attic for one visit, and it is still full of attic.');
  }
}

/** Everything up here is held on with screws. */
const withDriver = (state, text) => { const used = useDriver(state, { attic: true }); return yes(used.text ? `${text} ${used.text}` : text); };

export function whyNotSearchAttic(state) {
  return whyNotAtticAction(state) ?? (state.attic.wasps ? 'There is an occupied wasp nest. Deal with it before searching' : null);
}

export function searchAttic(state) {
  const why = whyNotSearchAttic(state);
  if (why) return no(why);
  const lit = has(state, 'lighting');
  const found = pickWeighted(state, [
    { value: 'hardware', weight: lit ? 29 : 24 },
    { value: 'clue', weight: lit ? 34 : 30 },
    { value: 'junk', weight: 30 },
    { value: 'wasps', weight: lit ? 7 : 16 },
    ...(state.driver.lost.length ? [{ value: 'driver', weight: 22 }] : []),
  ]);
  useAction(state);
  if (found === 'driver') {
    const text = `You move a box of cassettes. ${turnUp(state, true)}`;
    log(state, 'good', text);
    return yes(text);
  }
  if (found === 'hardware') {
    if (state.attic.stash.length >= atticCapacity(state)) {
      const text = 'There is an old hard drive under the eaves, but the attic stash is full. You leave it there.';
      log(state, 'info', text);
      return yes(text);
    }
    const id = pick(state, OLD_HARDWARE.filter((item) => hardware.get(item).stage <= state.stage));
    const item = { uid: state.nextUid++, id, wear: 0.35, at: state.hour };
    state.attic.stash.push(item);
    const text = `You found a dusty ${hardware.get(id).name}. It is stashed up here; bring it down if it might be useful.`;
    log(state, 'good', text);
    return withDriver(state, text);
  }
  if (found === 'clue') {
    state.attic.clues++;
    const text = 'A scrap of masking tape has a hand-written cable label on it. Mystery cable clue found.';
    log(state, 'good', text);
    return withDriver(state, text);
  }
  if (found === 'wasps') {
    state.attic.wasps = true;
    if (!has(state, 'sensors')) state.sanity = clamp(state.sanity - 1);
    const text = `Occupied wasp nest! ${has(state, 'sensors') ? 'The sensor warned you in time.' : 'You back away carefully. Sanity −1.'}`;
    log(state, 'warn', text);
    return yes(text);
  }
  state.attic.junk++;
  const text = 'A cracked flowerpot, three dead batteries and a newspaper from a year nobody remembers. Junk.';
  log(state, 'info', text);
  return withDriver(state, text);
}

export function whyNotTraceCable(state) {
  const why = whyNotAtticAction(state);
  if (why) return why;
  if (state.attic.cableStage >= ATTIC_CABLE_STEPS.length) return 'The cable has already been traced to the original Pi';
  if (state.attic.cableStage > 0 && state.attic.clues <= 0) return 'Find a cable clue before tracing the next section';
  return null;
}

export function traceCable(state) {
  const why = whyNotTraceCable(state);
  if (why) return no(why);
  if (state.attic.cableStage > 0) state.attic.clues--;
  const text = ATTIC_CABLE_STEPS[state.attic.cableStage++];
  useAction(state);
  if (state.attic.cableStage === ATTIC_CABLE_STEPS.length) {
    state.attic.radioSignal = 2;
    state.stats.mysteries++;
    log(state, 'good', `${text} The original Pi is home. The signal is stronger still.`, true);
    return yes(`${text} The original Pi is home. The signal is stronger still.`);
  }
  log(state, 'good', text, true);
  return withDriver(state, text);
}

export function whyNotClearWasps(state) {
  const why = whyNotAtticAction(state);
  if (why) return why;
  return state.attic.wasps ? null : 'There is no occupied nest to clear';
}

export function clearWasps(state) {
  const why = whyNotClearWasps(state);
  if (why) return no(why);
  state.attic.wasps = false;
  useAction(state);
  const safe = has(state, 'ladder') || has(state, 'lighting');
  if (!safe) state.sanity = clamp(state.sanity - 3);
  const text = `The wasp nest is dealt with. ${safe ? 'You had enough light and a safe way down.' : 'That was a bad idea without a proper ladder or light. Sanity −3.'}`;
  log(state, safe ? 'good' : 'warn', text);
  return withDriver(state, text);
}

export function whyNotRetrieveAttic(state, uid) {
  const why = whyNotAtticAction(state);
  if (why) return why;
  if (!state.attic.stash.some((item) => item.uid === uid)) return 'That hardware is not up here';
  if (state.pile.length >= MAX_PILE) return 'The pile has reached the light fitting';
  return null;
}

export function retrieveAttic(state, uid) {
  const why = whyNotRetrieveAttic(state, uid);
  if (why) return no(why);
  const item = state.attic.stash.find((x) => x.uid === uid);
  state.attic.stash = state.attic.stash.filter((x) => x !== item);
  onToPile(state, item);
  useAction(state);
  const text = `${hardware.get(item.id).name} is downstairs, on the pile.`;
  log(state, 'info', text);
  return yes(text);
}

export const whyNotVisitHoard = (state) => whyNotAtticAction(state) ?? (state.driver.hoard === 0 ? 'There is nothing behind the water tank. Nothing you can see' : state.driver.hoard === 2 ? 'It is having a lie down' : null);
/** Whatever has been collecting your screwdrivers. */
export function visitHoard(state) {
  const why = whyNotVisitHoard(state);
  if (why) return no(why);
  const text = meetHoard(state);
  useAction(state);
  return yes(text);
}

export function leaveAttic(state) {
  if (!state.attic.active) return no('You are not in the attic');
  state.attic.active = false;
  state.attic.actionsLeft = 0;
  const text = 'You climb back down. The attic will still be there.';
  log(state, 'info', text);
  return yes(text);
}

export function whyNotAtticUpgrade(state, id) {
  if (state.stage < 3) return 'The attic opens at Stage 3';
  if (state.attic.active) return 'Climb back down before fitting improvements';
  const def = ATTIC_UPGRADES.find((item) => item.id === id);
  if (!def) return 'No such attic improvement';
  if (has(state, id)) return 'Already fitted';
  return state.money < def.cost ? `Needs £${def.cost}` : null;
}

export function improveAttic(state, id) {
  const why = whyNotAtticUpgrade(state, id);
  if (why) return no(why);
  const def = ATTIC_UPGRADES.find((item) => item.id === id);
  state.money -= def.cost;
  state.ledger.spent += def.cost;
  state.attic.upgrades.push(id);
  const text = `${def.name} fitted. ${def.desc}`;
  log(state, 'good', text, true);
  return yes(text);
}

/** Stored attic hardware deteriorates faster in extreme temperatures, damp and pests. */
export function runAtticRisk(state) {
  if (!state.attic.stash.length) return;
  const { heat, damp, pests } = atticConditions(state);
  const wear = heat + damp + pests;
  for (const item of state.attic.stash) item.wear = Math.min(1.5, item.wear + wear);
}
