// Home Assistant: where it runs, which radios it has, and so what it can talk to.
// Smart things speak Wi-Fi, Zigbee, Thread, Z-Wave or plain old audio. Wi-Fi needs nothing extra. The rest need hardware.
import { hardware } from './content.js';
import { SPEAKS } from '../data/smart.js';
import { isDead } from './cloud.js';

export const PROTOCOLS = {
  wifi: { name: 'Wi-Fi', needs: null, about: 'Already in the walls. Nothing to buy' },
  zigbee: { name: 'Zigbee', needs: 'Home Assistant Connect ZBT-2', about: 'Bulbs, sensors and buttons' },
  thread: { name: 'Thread', needs: 'a second Home Assistant Connect ZBT-2, because each does Zigbee or Thread, not both', about: 'Matter things, and batteries that last' },
  zwave: { name: 'Z-Wave', needs: 'Home Assistant Connect ZWA-2', about: 'Locks, valves, switches, and the end of the garden' },
  audio: { name: 'Audio', needs: 'Home Assistant Connect AUX-2', about: 'Speakers older than the internet' },
};
const spoken = new Map(Object.entries(SPEAKS).flatMap(([p, ids]) => ids.map((id) => [id, p])));
export const protocolOf = (id) => spoken.get(id) ?? 'wifi';

const working = (state) => state.hw.filter((h) => h.status === 'ok').map((h) => hardware.get(h.id));
/** Every protocol the hub can speak now. The first stick does Zigbee and the next one does Thread. */
export function radios(state) {
  const out = new Set(['wifi']);
  let sticks = 0;
  for (const def of working(state)) {
    for (const p of def.radio ?? []) out.add(p);
    if (def.stick) sticks++;
  }
  if (sticks) out.add(out.has('zigbee') ? 'thread' : 'zigbee');
  if (sticks > 1) out.add('thread');
  return out;
}
/** A box with Home Assistant already in it, which keeps going whatever the lab is doing. */
export const ownHub = (state) => working(state).find((def) => def.hub) ?? null;
export const hasHub = (state) => Boolean(state.services.homeauto || ownHub(state));
/** Whether anything is answering. */
export const hubWorks = (state, serviceStatus, powerOn) => ['up', 'degraded'].includes(serviceStatus) || Boolean(ownHub(state) && powerOn);
/** Things that talk to their manufacturer need the internet and the manufacturer, and nobody in this house. */
export const answers = (state, d, id) => (state.cloud[id] ? d.smart.online && !isDead(state, id) : d.smart.works && d.smart.radios.has(protocolOf(id)));
