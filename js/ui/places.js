// Which part of the garage an incident happens in.
import { incidents } from '../engine/content.js';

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
