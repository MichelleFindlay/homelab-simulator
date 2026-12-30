// The storage pool: several disks that keep everything twice between them, and carry on when one dies.
// A service still lives on one disk (vol), with its second copy on another (copy). The pool looks after both.
import { BALANCE } from '../data/balance.js';
import { hardware, nameOf, services } from './content.js';
import { isOut } from './cluster.js';
import { inGarden } from './garden.js';
import { rateFor } from './fibre.js';
import { log } from './state.js';
import { isVolume, usageByDevice } from './storage.js';

const P = BALANCE.pool;
const no = (text) => ({ ok: false, text });
const yes = (text) => ({ ok: true, text });
export const newPool = () => ({ disks: [], gather: false });
const byUid = (state, uid) => state.hw.find((h) => h.uid === uid);
const membersOf = (state) => state.pool.disks.map((uid) => byUid(state, uid)).filter(Boolean);
/** How many services it can shift in an hour: more, once every disk is on the fibre. */
export const poolRate = (state) => rateFor(state, membersOf(state).filter((x) => !isOut(state, x)).map((x) => x.uid), P.perHour, BALANCE.fibre.poolPerHour);
export const inPool = (state, uid) => state.pool.disks.includes(uid);
/** Backups stay wherever you put them: a backup kept with the thing it is a backup of is only a third copy. */
const belongs = (id) => id !== 'backup';

/** Whether enough of the disks are there to agree about what is on them. */
export function poolHealthy(state) {
  const members = membersOf(state);
  return members.length >= P.minDisks && members.filter((x) => !isOut(state, x)).length >= Math.floor(members.length / 2) + 1;
}
/** The disk a service can carry on from while its own is missing, or null. */
export function standIn(state, svc) {
  if (!svc.copy || !inPool(state, svc.vol) || !inPool(state, svc.copy) || !poolHealthy(state)) return null;
  const item = byUid(state, svc.copy);
  return isOut(state, item) ? null : item;
}

export function poolStatus(state, usage = usageByDevice(state)) {
  const disks = membersOf(state).map((item) => ({ item, def: hardware.get(item.id), out: isOut(state, item), gb: usage.get(item.uid).gb }));
  const up = disks.filter((x) => !x.out);
  const raw = up.reduce((n, x) => n + x.def.gb, 0);
  const all = Object.entries(state.services);
  const inside = all.filter(([, s]) => inPool(state, s.vol));
  return {
    ok: poolHealthy(state), disks, alive: up.length, need: P.minDisks, raw,
    // Two copies, never on the same disk: one enormous disk is no use without others to match it.
    usable: Math.min(raw / 2, raw - Math.max(0, ...up.map((x) => x.def.gb))), used: inside.reduce((n, [id]) => n + services.get(id).gb, 0),
    inside: inside.length, twice: inside.filter(([, s]) => s.copy && inPool(state, s.copy)).length,
    outside: all.filter(([id, s]) => belongs(id) && !inPool(state, s.vol)).length, gather: state.pool.gather,
  };
}

export function whyNotPool(state, uid) {
  const item = byUid(state, uid);
  if (!item || !isVolume(item)) return 'There is no disk in it';
  if (state.stage < P.stage) return 'Not available yet';
  if (inPool(state, uid)) return 'Already in the pool';
  if (item.status === 'failed') return 'It is dead';
  if (inGarden(item)) return 'The shed is too far away to share a disk with';
  if (hardware.get(item.id).gb < P.minGb) return 'Too small. A pool disk needs 1 TB';
  return null;
}
export function joinPool(state, uid) {
  const why = whyNotPool(state, uid);
  if (why) return no(why);
  state.pool.disks.push(uid);
  const n = state.pool.disks.length;
  const text = `${nameOf(byUid(state, uid))} has joined the storage pool. ${n < P.minDisks ? `${n} of the ${P.minDisks} disks it needs.` : 'It will keep everything twice.'}`;
  log(state, 'info', text);
  return yes(text);
}
/** Every disk that can. */
export function poolAll(state) {
  const able = state.hw.filter((x) => !whyNotPool(state, x.uid));
  if (!able.length) return no('There is nothing left that could join');
  state.pool.disks.push(...able.map((x) => x.uid));
  const text = `${able.length} ${able.length === 1 ? 'disk has' : 'disks have'} joined the storage pool, which now has ${state.pool.disks.length}.`;
  log(state, 'info', text);
  return yes(text);
}
/** Whatever has a second copy in the pool stays in the pool. The rest is left on the disk. */
export function leavePool(state, uid) {
  if (!inPool(state, uid)) return no('It is not in the pool');
  let left = 0;
  for (const s of Object.values(state.services)) {
    if (s.vol === uid) { if (standIn(state, s)) { s.vol = s.copy; s.copy = null; } else left++; } else if (s.copy === uid) s.copy = null;
  }
  state.pool.disks = state.pool.disks.filter((x) => x !== uid);
  return yes(`It has left the pool.${left ? ` ${left} ${left === 1 ? 'service is' : 'services are'} still stored on it.` : ' There is nothing on it that you need.'}`);
}
/** Brings in what is stored anywhere else, a few services an hour, without stopping any of it. */
export function gatherPool(state) {
  const { ok, outside } = poolStatus(state);
  if (!ok) return no(`The pool needs ${P.minDisks} disks, and most of them working`);
  if (!outside) return no('Everything is in it already');
  state.pool.gather = true;
  return yes(`Bringing ${outside} ${outside === 1 ? 'service' : 'services'} into the pool, ${poolRate(state)} an hour. Nothing has to stop.`);
}

/** One hour of the pool looking after itself: carry on, bring in, copy, then even out. */
export function runPool(state) {
  state.pool.disks = state.pool.disks.filter((uid) => byUid(state, uid));
  if (!poolHealthy(state)) return;
  const all = Object.entries(state.services);
  const saved = [];
  for (const [id, s] of all) {
    if (!inPool(state, s.vol) || !isOut(state, byUid(state, s.vol)) || !standIn(state, s)) continue;
    s.vol = s.copy;
    s.copy = null;
    saved.push(id);
  }
  if (saved.length) log(state, 'good', `The storage pool lost a disk and ${saved.length === 1 ? `${services.get(saved[0]).name} did` : `${saved.length} services did`} not notice. It is making new second copies.`, true);

  let left = poolRate(state);
  const usage = usageByDevice(state);
  const up = membersOf(state).filter((x) => !isOut(state, x)).map((item) => ({ uid: item.uid, gb: hardware.get(item.id).gb }));
  const full = (x) => usage.get(x.uid).gb / x.gb;
  /** The emptiest disk with room that is not already holding it. */
  const roomFor = (gb, ...not) => up.filter((x) => !not.includes(x.uid) && usage.get(x.uid).gb + gb <= x.gb * (1 - P.keepFree)).sort((a, b) => full(a) - full(b) || a.uid - b.uid)[0];
  const shift = (s, key, to, gb) => {
    if (s[key] && usage.has(s[key])) usage.get(s[key]).gb -= gb;
    s[key] = to.uid;
    usage.get(to.uid).gb += gb;
  };
  const still = (s) => s.busyUntil <= state.hour;

  let waiting = 0;
  if (state.pool.gather) for (const [id, s] of all) {
    if (!belongs(id) || inPool(state, s.vol)) continue;
    const { gb } = services.get(id);
    const to = roomFor(gb, s.copy);
    if (!left || !still(s) || isOut(state, byUid(state, s.vol))) { waiting++; continue; }
    if (!to) continue; // no room: left where it is
    shift(s, 'vol', to, gb);
    left--;
  }
  if (!waiting) state.pool.gather = false;

  for (const [id, s] of all) {
    if (!left) return;
    if (!inPool(state, s.vol) || (s.copy && inPool(state, s.copy)) || s.busyWhy === 'install' && !still(s) || isOut(state, byUid(state, s.vol))) continue;
    const { gb } = services.get(id);
    const to = roomFor(gb, s.vol);
    if (!to) continue;
    shift(s, 'copy', to, gb);
    left--;
  }

  // One at a time, from the fullest to the emptiest, whatever narrows the gap most.
  while (left-- > 0) {
    const order = [...up].sort((a, b) => full(a) - full(b));
    const [low, high] = [order[0], order.at(-1)];
    if (full(high) - full(low) < P.uneven) return;
    const gap = (gb) => Math.abs((usage.get(high.uid).gb - gb) / high.gb - (usage.get(low.uid).gb + gb) / low.gb);
    const best = all.map(([id, s]) => ({ s, gb: services.get(id).gb, key: s.copy === high.uid ? 'copy' : s.vol === high.uid ? 'vol' : null }))
      .filter(({ s, key, gb }) => key && still(s) && s.vol !== low.uid && s.copy !== low.uid && inPool(state, s.vol) && usage.get(low.uid).gb + gb <= low.gb * (1 - P.keepFree))
      .sort((a, b) => gap(a.gb) - gap(b.gb))[0];
    if (!best || gap(best.gb) >= full(high) - full(low)) return;
    shift(best.s, best.key, low, best.gb);
  }
}
