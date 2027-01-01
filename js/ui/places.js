// Which part of the garage an incident happens in.
import { hardware, incidents } from '../engine/content.js';
import { visible } from '../engine/incidents.js';
import { carried, whyNotStore } from '../engine/parcels.js';
import { whyNotFit } from '../engine/actions.js';

/** Where to stand to deal with an incident in person: a device, or a place in the garage. */
export function incidentPlace(inc) {
  if (typeof inc.target === 'number') return { kind: 'device', uid: inc.target };
  const { impact = {} } = incidents.get(inc.id);
  if (impact.power || inc.id === 'flicker' || inc.id === 'hoover') return { kind: 'meter', words: 'the electricity meter' };
  if (impact.routes) return { kind: 'router', words: 'the router' };
  if (inc.id === 'printer-nest' || inc.id === 'printer-smoke') return { kind: 'spaghettron', words: 'the printer' };
  if (inc.id.startsWith('car-') && inc.id !== 'car-name') return { kind: 'car', words: 'the car' };
  if (inc.id === 'garage-door') return { kind: 'doorbutton', words: 'the garage door button' };
  return { kind: 'laptop', words: 'the laptop' };
}

/** Where whatever you are holding goes, as a place in the world. Null if there is nowhere to put it. */
function goesTo(state, held) {
  if (held.kind === 'cardboard') return { kind: 'recycling' };
  if (held.kind === 'job') return held.ready ? { kind: 'repairShelf' } : state.parcels.some((p) => p.where === 'bench') ? null : { kind: 'bench' };
  if (whyNotFit(state)) return whyNotStore(state) ? null : { kind: 'storage' };
  const { spot = null, u = 0 } = held.kind === 'hw' ? hardware.get(held.id) : {};
  if (spot === 'house') return { kind: 'homeshelf' };
  if (spot === 'garden') return { kind: 'gardenspot' };
  return { kind: 'lab', rack: u > 0 };
}
/** Where the arrow points: whatever most needs you, in the order the list at the top of the screen has it. Null when nothing does. */
export function jobTarget(state) {
  const held = carried(state);
  if (held) return goesTo(state, held);
  const trouble = visible(state).find((i) => i.fixUntil === null);
  if (trouble) return incidentPlace(trouble);
  const at = (where, more = () => true) => state.parcels.find((p) => p.where === where && more(p));
  const box = at('drive', (p) => p.kind !== 'cardboard');
  if (box) return state.doorOpen ? { kind: 'parcel', uid: box.uid } : { kind: 'doorbutton' };
  const next = at('bench', (p) => p.ready) ?? at('garage');
  if (next) return { kind: 'parcel', uid: next.uid };
  return Object.keys(state.services).length ? null : { kind: 'laptop' };
}
