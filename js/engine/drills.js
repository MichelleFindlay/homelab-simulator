// Breaking things on purpose. Resilience nobody has tested does not count, however much it cost.
import { BALANCE } from '../data/balance.js';
import { links, nameOf } from './content.js';
import { whyNotLineDrill } from './ring.js';
import { log } from './state.js';
import { clusterStatus } from './cluster.js';

const D = BALANCE.drill;
export function whyNotDrill(state, kind) {
  if (state.drill) return 'One disaster at a time';
  if (state.active.some((i) => i.fixUntil === null)) return 'Deal with the open incidents first';
  if (kind === 'node' && !clusterStatus(state).ok) return `The cluster needs ${BALANCE.cluster.minNodes} working computers`;
  if (kind === 'line') return whyNotLineDrill(state) ?? (links.get(state.links[0]).routes.some((r) => state.routesOut[r] > state.hour) ? 'It is already out, and nobody had to pull it' : null);
  return state.powerOutUntil > state.hour ? 'The mains is already off' : null;
}
export function startDrill(state, kind) {
  const target = kind === 'node' ? [...clusterStatus(state).nodes].filter((n) => !n.out).sort((a, b) => b.count - a.count)[0] : null;
  state.drill = { kind, uid: target?.item.uid ?? null, from: state.hour, until: state.hour + D.hours, down: [] };
  if (kind === 'power') state.powerOutUntil = Math.max(state.powerOutUntil, state.drill.until);
  if (kind === 'line') {
    const line = links.get(state.links[0]);
    state.routesOut[line.routes.at(-1)] = state.drill.until;
    log(state, 'warn', `You pulled out the ${line.isp} cable, the good one, and held it up so that everybody could see.`, true);
    return;
  }
  log(state, 'warn', kind === 'power' ? 'You pulled the main switch, on purpose, and are now standing very still.' : `You pulled the plug out of ${nameOf(target.item)}, which had ${target.count} services on it. It looked at you.`, true);
}
/** One hour of a drill. d: derive(state) for this hour. */
export function runDrill(state, d) {
  const { drill } = state;
  if (!drill) return;
  if (state.hour > drill.from + D.grace) for (const [id, s] of Object.entries(d.services)) if (s.status === 'down' && !s.cause && !drill.down.includes(id) && !state.active.some((i) => i.target === id)) drill.down.push(id);
  if (state.hour < drill.until) return;
  state.drill = null;
  const what = drill.kind === 'line' ? 'Twelve hours without the main line' : drill.kind === 'power' ? 'Twelve hours without the mains' : `Twelve hours without ${state.hw.some((h) => h.uid === drill.uid) ? nameOf(state.hw.find((h) => h.uid === drill.uid)) : 'a server'}`;
  if (!drill.down.length) {
    state.drills[drill.kind] = state.hour;
    log(state, 'good', `${what}, and nothing went down. You told three people. None of them understood, but they could see that you were happy.`, true);
  } else log(state, 'bad', `${what}, and ${drill.down.length === 1 ? 'one service' : `${drill.down.length} services`} went down. Test failed, which is what tests are for.`, true);
}
export function drillStatus(state, kind) {
  const at = state.drills[kind];
  if (at === null) return { passed: false, ageDays: null };
  const ageDays = Math.floor((state.hour - at) / 24);
  return { passed: ageDays <= D.freshDays, ageDays };
}
