// The lab's garden office. A computer in a shed is only as good as what joins it to the house, and what is trying to eat that.
import { hardware } from './content.js';

export const inGarden = (item) => hardware.get(item.id).spot === 'garden';
const works = (state, item, out) => item.status !== 'failed' && !out.has(item.uid);
/** out: uids an incident has stopped. link: cable | radio | null, whichever answers first. */
export function gardenStatus(state, out = new Set()) {
  const mine = state.hw.filter(inGarden);
  const has = (id) => mine.filter((x) => x.id === id);
  const cable = has('gardencable').some((x) => works(state, x, out));
  const radio = has('gardenradio').some((x) => works(state, x, out));
  return { items: mine, cable, radio, link: cable ? 'cable' : radio ? 'radio' : null, forecast: has('wxstation').some((x) => works(state, x, out)), out };
}
