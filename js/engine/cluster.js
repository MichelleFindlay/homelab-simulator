// The cluster: which machines are in it, who has the vote, and what moves where when one of them dies.
import { BALANCE } from '../data/balance.js';
import { hardware, services, nameOf } from './content.js';
import { rateFor } from './fibre.js';
import { log } from './state.js';
import { inPool, leavePool, poolHealthy, whyNotPool } from './pool.js';
import { isVolume, usageByDevice } from './storage.js';

const C = BALANCE.cluster;
const no = (text) => ({ ok: false, text });
const yes = (text) => ({ ok: true, text });

/** Dead, or unplugged on purpose. */
export const isOut = (state, item) => !item || item.status === 'failed' || (state.drill?.kind === 'node' && state.drill.uid === item.uid);
const byUid = (state, uid) => state.hw.find((h) => h.uid === uid);
export const nodesOf = (state) => state.nodes.map((uid) => byUid(state, uid)).filter(Boolean);

export function quorum(state) {
  const nodes = nodesOf(state);
  const alive = nodes.filter((n) => !isOut(state, n)).length;
  const need = Math.floor(nodes.length / 2) + 1;
  return { votes: nodes.length, alive, need, ok: nodes.length >= C.minNodes && alive >= need };
}

/** Whether a service would carry on without the machine it is on. Returns null, or what is wrong. */
export function whyNotProtected(state, id) {
  const s = state.services[id];
  if (!state.services.hamgr) return 'Needs High Availability Manager';
  if (!state.nodes.includes(s.host)) return 'Its computer is not in the cluster';
  if (s.vol === s.host && !s.copy) return 'Its only copy is on the same computer';
  const { votes } = quorum(state);
  return votes < C.minNodes ? `The cluster needs ${C.minNodes} computers to have a vote` : null;
}

/** For the interface: everything about the cluster in one go. */
export function clusterStatus(state) {
  const q = quorum(state);
  const usage = usageByDevice(state);
  const safe = Object.keys(state.services).filter((id) => !whyNotProtected(state, id));
  const nodes = nodesOf(state).map((item) => {
    const def = hardware.get(item.id);
    const use = usage.get(item.uid);
    return { item, def, out: isOut(state, item), cpu: use.cpu, ram: use.ram, gb: use.gb, count: Object.values(state.services).filter((s) => s.host === item.uid).length };
  });
  const up = nodes.filter((n) => !n.out);
  const free = up.reduce((n, x) => n + x.def.ram - x.ram, 0);
  const biggest = [...up].sort((a, b) => b.ram - a.ram)[0];
  const spare = biggest ? free - (biggest.def.ram - biggest.ram) - biggest.ram : 0;
  const storage = up.reduce((sum, node) => ({ cap: sum.cap + (node.def.gb ?? 0), used: sum.used + (node.def.gb ? node.gb : 0) }), { cap: 0, used: 0 });
  const sum = (what) => up.reduce((n, x) => n + what(x), 0);
  const total = { cpu: sum((x) => x.cpu), cpuCap: sum((x) => x.def.cpu), ram: sum((x) => x.ram), ramCap: sum((x) => x.def.ram) };
  const able = state.hw.filter((x) => !whyNotJoin(state, x.uid)).map((x) => x.uid);
  return { ...q, nodes, total, able, running: nodes.reduce((n, x) => n + x.count, 0), evening: q.ok && Boolean(nextShift(state, usage)), safe, copies: Object.values(state.services).filter((s) => s.copy).length, spare, biggest: biggest ?? null, storage };
}

export function whyNotJoin(state, uid) {
  const item = byUid(state, uid);
  if (!item || !hardware.get(item.id).cpu) return 'Only computers can join';
  if (state.stage < 5) return 'Not available yet';
  if (state.nodes.includes(uid)) return 'Already in the cluster';
  if (item.status === 'failed') return 'It is dead';
  if (hardware.get(item.id).ram < 64) return 'Too small. A node needs 64 GB of memory';
  return null;
}
export function join(state, uid) {
  const why = whyNotJoin(state, uid);
  if (why) return no(why);
  state.nodes.push(uid);
  poolNodes(state);
  const { votes } = quorum(state);
  const text = `${nameOf(byUid(state, uid))} has joined the cluster. ${votes < C.minNodes ? `${votes} of ${C.minNodes} needed for a vote.` : votes % 2 ? `${votes} votes, so there is always a majority.` : `${votes} votes. An even number can argue for ever.`}`;
  log(state, 'info', text);
  return yes(text);
}
/** Every computer that can. */
export function joinAll(state) {
  const able = state.hw.filter((x) => !whyNotJoin(state, x.uid));
  if (!able.length) return no('There is nothing left that could join');
  state.nodes.push(...able.map((x) => x.uid));
  poolNodes(state);
  const text = `${able.length} ${able.length === 1 ? 'computer has' : 'computers have'} joined the cluster, which is now made of ${state.nodes.length}. It will share the work out by itself.`;
  log(state, 'info', text);
  return yes(text);
}
/** The disks come with the computers. */
function poolNodes(state) {
  for (const uid of state.nodes) if (!whyNotPool(state, uid)) state.pool.disks.push(uid);
}
export function leave(state, uid) {
  if (!state.nodes.includes(uid)) return no('It is not in the cluster');
  state.nodes = state.nodes.filter((n) => n !== uid);
  if (inPool(state, uid)) leavePool(state, uid);
  return yes('It has left the cluster, and is being very mature about it.');
}

// The manager can start again from its second copy, like anything else.
const running = (state, id) => { const s = state.services[id]; return Boolean(s) && s.busyWhy !== 'install' && [s.vol, s.copy].some((uid) => uid && !isOut(state, byUid(state, uid))) && s.downUntil <= state.hour && !state.active.some((i) => i.id === 'split-brain' || i.id === 'two-votes-bite'); };

/** One hour of the cluster looking after itself. */
export function runCluster(state) {
  state.nodes = state.nodes.filter((uid) => byUid(state, uid));
  for (const s of Object.values(state.services)) if (s.copy && isOut(state, byUid(state, s.copy)) && state.drill?.uid !== s.copy) s.copy = null;
  poolNodes(state);
  if (!quorum(state).ok) return;
  if (running(state, 'hamgr')) {
    failOver(state);
    if (running(state, 'replica')) replicate(state);
  }
  shareOut(state);
}

/** The one move that would do most to even out the two most uneven computers, or null. Memory has to fit, and a GPU is a GPU. */
function nextShift(state, usage) {
  const up = nodesOf(state).filter((n) => !isOut(state, n)).map((item) => ({ uid: item.uid, def: hardware.get(item.id), use: usage.get(item.uid) }));
  const busy = (x, more = 0) => (x.use.cpu + more) / x.def.cpu;
  const order = up.sort((a, b) => busy(a) - busy(b) || a.uid - b.uid);
  for (const from of [...order].reverse()) {
    const mine = Object.entries(state.services).filter(([, s]) => s.host === from.uid && s.busyUntil <= state.hour).map(([id]) => services.get(id));
    if (!mine.length) continue;
    for (const to of order) {
      if (busy(from) - busy(to) < C.uneven) break;
      const best = mine.filter((def) => def.cpu > 0 && (!def.gpu || to.def.gpu) && to.use.ram + def.ram <= to.def.ram)
        .map((def) => ({ id: def.id, from: from.uid, to: to.uid, worst: Math.max(busy(from, -def.cpu), busy(to, def.cpu)) }))
        .sort((a, b) => a.worst - b.worst)[0];
      if (best && busy(from) - best.worst > 0.01) return best;
    }
  }
  return null;
}

/** Moves running services from the busiest computers to the idlest. Nothing stops while it happens. */
function shareOut(state) {
  const usage = usageByDevice(state);
  for (let i = 0; i < C.shiftsPerHour; i++) {
    const shift = nextShift(state, usage);
    if (!shift) return;
    const def = services.get(shift.id);
    state.services[shift.id].host = shift.to;
    for (const [uid, by] of [[shift.from, -1], [shift.to, 1]]) { usage.get(uid).cpu += by * def.cpu; usage.get(uid).ram += by * def.ram; }
  }
}

function failOver(state) {
  const moved = [];
  const stuck = [];
  for (const [id, s] of Object.entries(state.services)) {
    if (!state.nodes.includes(s.host) || s.busyWhy === 'install') continue;
    const def = services.get(id);
    const lostHost = isOut(state, byUid(state, s.host));
    const lostDisk = isOut(state, byUid(state, s.vol));
    if (!lostHost && !(lostDisk && s.copy)) continue;
    if (lostDisk && (!s.copy || isOut(state, byUid(state, s.copy)))) { stuck.push(id); continue; }
    if (lostHost) {
      const usage = usageByDevice(state);
      const to = nodesOf(state).filter((n) => !isOut(state, n) && (!def.gpu || hardware.get(n.id).gpu) && usage.get(n.uid).ram + def.ram <= hardware.get(n.id).ram)
        .sort((a, b) => usage.get(a.uid).cpu / hardware.get(a.id).cpu - usage.get(b.uid).cpu / hardware.get(b.id).cpu)[0];
      if (!to) { stuck.push(id); continue; }
      s.host = to.uid;
    }
    if (lostDisk) { s.vol = s.copy; s.copy = null; }
    s.busyUntil = state.hour + C.moveHours;
    s.busyWhy = 'failover';
    moved.push(id);
  }
  if (moved.length) log(state, 'good', `${moved.length === 1 ? `${services.get(moved[0]).name} has` : `${moved.length} services have`} moved to another machine by themselves. You were not consulted.`, true);
  if (stuck.length && moved.length) log(state, 'warn', `${stuck.length === 1 ? `${services.get(stuck[0]).name} had` : `${stuck.length} services had`} nowhere to go: no room, no GPU or no second copy.`, true);
}

/** Copies one service at a time to a disk its data is not already on. */
function replicate(state) {
  let left = rateFor(state, nodesOf(state).filter((n) => !isOut(state, n)).map((n) => n.uid), C.copyPerHour, BALANCE.fibre.copyPerHour);
  if (!Object.values(state.services).some((s) => !s.copy)) return;
  const usage = usageByDevice(state);
  for (const [id, s] of Object.entries(state.services)) {
    if (!left) return;
    if (s.copy || !state.nodes.includes(s.host) || s.busyWhy === 'install' || (poolHealthy(state) && inPool(state, s.vol))) continue; // the pool makes its own
    const { gb } = services.get(id);
    const to = state.hw.filter((h) => isVolume(h) && h.uid !== s.vol && !isOut(state, h) && (state.nodes.includes(h.uid) || hardware.get(h.id).redundant)
      && usage.get(h.uid).gb + gb <= hardware.get(h.id).gb * (1 - C.keepFree))
      .sort((a, b) => usage.get(a.uid).gb / hardware.get(a.id).gb - usage.get(b.uid).gb / hardware.get(b.id).gb)[0];
    if (!to) continue;
    s.copy = to.uid;
    left--;
  }
}
