// The internet side. A link is only up if every physical route it passes through is intact,
// so two providers sharing one duct go down together. Works for any number of links.
import { hardware, links } from './content.js';
import { skyShut, standbyCost, standbyReady } from './standby.js';

export const linkIsUp = (link, cutRoutes) => !link.routes.some((r) => cutRoutes.has(r));

/** Links in priority order. Without failover only the first is ever used. */
export function resolveWan(linkList, cutRoutes, { failover = false } = {}) {
  const candidates = failover ? linkList : linkList.slice(0, 1);
  const active = candidates.find((l) => linkIsUp(l, cutRoutes)) ?? null;
  return { active, up: Boolean(active), onBackup: Boolean(active) && active !== linkList[0] };
}

/** Routes that would take every link down if cut. Real diversity means an empty list. */
export function singlePointsOfFailure(linkList) {
  if (linkList.length === 0) return [];
  return linkList[0].routes.filter((r) => linkList.every((l) => l.routes.includes(r)));
}

/** Latency climbs as the upload fills, as anyone sharing a house knows. */
export function effectiveLatency(link, demand) {
  const load = Math.min(0.98, demand / link.up);
  return link.latency * (1 + 0.5 * (load / (1 - load)) * (load > 0.7 ? 1 : 0.2));
}

export const ROUTER_PORTS = 4;

export function portStatus(state) {
  let used = 0;
  let total = ROUTER_PORTS;
  for (const item of state.hw) {
    const def = hardware.get(item.id);
    used += def.ports ?? 0;
    if (item.status !== 'failed') total += def.portsAdded ?? 0;
  }
  used += state.nodes.length; // machines in a cluster talk behind your back, on a wire of their own
  return { used, total };
}

/** own: what the lab itself needs. Paying customers do not come along when it is running on the backup. */
export function networkStatus(state, demand, impacts, own = demand) {
  const cut = new Set(impacts.routes);
  for (const [route, until] of Object.entries(state.routesOut)) if (until > state.hour) cut.add(route);
  if (skyShut(state)) cut.add('low-orbit');
  const list = state.links.map((id) => links.get(id));
  const failover = state.upgrades.includes('bgp');
  let wan = resolveWan(list, cut, { failover });
  const spare = standbyReady(state, cut);
  const onStandby = !wan.up && spare.length > 0;
  if (onStandby) { wan = { active: spare[0], up: true, onBackup: true }; demand = own; }
  return {
    ...wan, list, cut, demand, failover, onStandby, spare,
    wifiSignal: Math.min(2, state.attic?.radioSignal ?? 0),
    wifiName: ['Limited', 'Good', 'Excellent'][Math.min(2, state.attic?.radioSignal ?? 0)],
    capacity: wan.active?.up ?? 0,
    latency: wan.active ? effectiveLatency(wan.active, demand) : null,
    congested: wan.up && demand > wan.active.up,
    monthlyCost: list.reduce((sum, l) => sum + l.monthly, 0) + standbyCost(state),
    ports: portStatus(state),
    singlePoints: spare.length ? [] : singlePointsOfFailure(list),
  };
}
