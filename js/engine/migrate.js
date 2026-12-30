// Moving services between machines, several at a time. A plan is { service id: uid of where it should go }.
// Nothing here changes the state except migrate(). A plan is judged by how things would end up, so two full machines can swap.
import { hardware, nameOf, services } from './content.js';
import { BALANCE } from '../data/balance.js';
import { quick } from './fibre.js';
import { log } from './state.js';
import { isOut } from './cluster.js';
import { isVolume, usageByDevice } from './storage.js';

export const KINDS = { host: { hours: 3 }, vol: { hours: 6 } };
/** Hours for one service to go from where it is to there. Fibre at both ends makes all the difference. */
export const hoursFor = (state, kind, id, uid) => (quick(state, state.services[id][kind], uid) ? BALANCE.fibre.hours[kind] : KINDS[kind].hours);
const no = (text) => ({ ok: false, text });
const itemOf = (state, uid) => state.hw.find((x) => x.uid === uid);
const holds = (kind, item) => (kind === 'host' ? Boolean(hardware.get(item.id).cpu) : isVolume(item));

/** What to call each device, telling apart the ones that are the same. uid -> name */
export function deviceNames(state) {
  const count = {};
  for (const { id, name } of state.hw) if (!name) count[id] = (count[id] ?? 0) + 1;
  const seen = {};
  return new Map(state.hw.map(({ uid, id, name }) => {
    if (name) return [uid, name];
    seen[id] = (seen[id] ?? 0) + 1;
    return [uid, count[id] > 1 ? `${hardware.get(id).name} ${seen[id]}` : hardware.get(id).name];
  }));
}

/** Why a service cannot be moved at all just now, or null. */
export function whyNotLift(state, kind, id) {
  if (!Object.hasOwn(state.services, id)) return 'Not running';
  const svc = state.services[id];
  if (svc.busyUntil > state.hour) return `${services.get(id).name} is busy, wait for it to finish`;
  if (kind === 'vol' && itemOf(state, svc.vol).status === 'failed') return 'The data is on a dead disk. Replace the disk first';
  return null;
}
/** Why it cannot go on that device, or null. Being full is not a reason yet: something else may be leaving. */
export function whyNotLand(state, kind, id, uid) {
  const item = itemOf(state, uid);
  if (!item || !holds(kind, item)) return kind === 'host' ? 'That is not a computer' : 'That is not a disk';
  const name = nameOf(item);
  if (kind === 'host' ? isOut(state, item) : item.status === 'failed') return `${name} is not working`;
  if (kind === 'host' && services.get(id).gpu && !hardware.get(item.id).gpu) return `${services.get(id).name} needs a computer with a GPU`;
  return null;
}

/** Drops whatever no longer makes sense: things retired, sold, or already there. */
export function tidyPlan(state, kind, plan) {
  return Object.fromEntries(Object.entries(plan).filter(([id, uid]) => Object.hasOwn(state.services, id) && state.services[id][kind] !== uid
    && !whyNotLift(state, kind, id) && !whyNotLand(state, kind, id, uid)));
}

/** Every device as it would be after the plan: [{ uid, item, def, ids, size, used, over, cpu, copies }]. size and used are GB, of memory or of disk. */
export function layoutOf(state, kind, plan = {}) {
  const usage = usageByDevice(state);
  const lanes = new Map(state.hw.filter((x) => holds(kind, x)).map((item) => {
    const def = hardware.get(item.id);
    const use = usage.get(item.uid);
    return [item.uid, { uid: item.uid, item, def, ids: [], size: kind === 'host' ? def.ram : def.gb, used: kind === 'host' ? use.ram : use.gb, cpu: use.cpu, copies: kind === 'host' ? 0 : use.copies }];
  }));
  for (const id of Object.keys(state.services)) {
    const svc = state.services[id];
    const to = Object.hasOwn(plan, id) ? plan[id] : svc[kind];
    lanes.get(to)?.ids.push(id);
    if (to === svc[kind]) continue;
    const def = services.get(id);
    const need = kind === 'host' ? def.ram : def.gb;
    const [was, will] = [lanes.get(svc[kind]), lanes.get(to)];
    if (was) { was.used -= need; was.cpu -= kind === 'host' ? def.cpu : 0; }
    if (!will) continue;
    will.used += need;
    if (kind === 'host') will.cpu += def.cpu;
    // It cannot be its own second copy.
    else if (svc.copy === to) { will.used -= need; will.copies -= need; }
  }
  return [...lanes.values()].map((x) => ({ ...x, over: Math.max(0, x.used - x.size) }));
}

export function whyNotMigrate(state, kind, plan) {
  if (!Object.hasOwn(KINDS, kind) || !plan || typeof plan !== 'object') return 'Nothing to move';
  const moves = Object.entries(plan);
  if (!moves.length) return 'Nothing to move';
  for (const [id, uid] of moves) {
    const why = whyNotLift(state, kind, id) ?? whyNotLand(state, kind, id, uid);
    if (why) return why;
    if (state.services[id][kind] === uid) return `${services.get(id).name} is already there`;
  }
  const going = new Set(Object.values(plan));
  const full = layoutOf(state, kind, plan).find((x) => x.over > 0 && going.has(x.uid));
  return full ? `No room on ${deviceNames(state).get(full.uid)}` : null;
}

/** What else stops while these are off, because it relies on them. */
export function heldUp(state, ids) {
  const off = new Set(ids);
  const before = off.size;
  for (let size = 0; size !== off.size;) {
    size = off.size;
    for (const id of Object.keys(state.services)) {
      const { needs = [], uses = [] } = services.get(id);
      if ([...needs, ...uses].some((x) => off.has(x))) off.add(id);
    }
  }
  return [...off].slice(before);
}

/** Adds to the plan whatever it takes to empty one device. left: the ones with nowhere to go. */
export function emptyPlan(state, kind, plan, uid) {
  let next = { ...plan };
  const left = [];
  const need = (id) => services.get(id)[kind === 'host' ? 'ram' : 'gb'];
  const mine = layoutOf(state, kind, next).find((x) => x.uid === uid)?.ids ?? [];
  for (const id of [...mine].sort((a, b) => need(b) - need(a))) {
    const home = state.services[id][kind];
    const spot = whyNotLift(state, kind, id) ? null : layoutOf(state, kind, next)
      .filter((x) => x.uid !== uid && (x.uid === home || !whyNotLand(state, kind, id, x.uid)) && x.used + need(id) <= x.size)
      .sort((a, b) => (kind === 'host' ? (a.cpu + services.get(id).cpu) / a.def.cpu - (b.cpu + services.get(id).cpu) / b.def.cpu : a.used / a.size - b.used / b.size))[0];
    if (spot) next = { ...next, [id]: spot.uid }; else left.push(id);
  }
  return { plan: tidyPlan(state, kind, next), left };
}

/** What would have to move so a new service fits on some computer: { uid, plan }, with the fewest moves, or null. */
export function roomFor(state, def) {
  const others = layoutOf(state, 'host').filter((x) => !isOut(state, x.item));
  const plans = others.filter((x) => !def.gpu || x.def.gpu).map((x) => clearFor(state, def, x, others)).filter(Boolean);
  return plans.sort((a, b) => Object.keys(a.plan).length - Object.keys(b.plan).length)[0] ?? null;
}
function clearFor(state, def, target, lanes) {
  const free = new Map(lanes.map((x) => [x.uid, x.size - x.used]));
  const plan = {};
  const able = target.ids.filter((id) => !whyNotLift(state, 'host', id)).map((id) => services.get(id)).filter((s) => s.ram > 0)
    .sort((a, b) => Number(a.gpu ?? false) - Number(b.gpu ?? false) || b.ram - a.ram);
  for (const s of able) {
    if (free.get(target.uid) >= def.ram) break;
    const to = lanes.filter((x) => x.uid !== target.uid && free.get(x.uid) >= s.ram && !whyNotLand(state, 'host', s.id, x.uid))
      .sort((a, b) => Number(state.nodes.includes(b.uid)) - Number(state.nodes.includes(a.uid)) || a.cpu / a.def.cpu - b.cpu / b.def.cpu)[0];
    if (!to) continue;
    plan[s.id] = to.uid;
    free.set(to.uid, free.get(to.uid) - s.ram);
    free.set(target.uid, free.get(target.uid) + s.ram);
  }
  return free.get(target.uid) >= def.ram ? { uid: target.uid, plan } : null;
}
/** Carries out a roomFor plan. Inside the cluster nothing stops; anywhere else it is an ordinary move. */
export function makeRoom(state, plan) {
  for (const [id, uid] of Object.entries(plan)) {
    const svc = state.services[id];
    const live = state.nodes.includes(svc.host) && state.nodes.includes(uid);
    const hours = hoursFor(state, 'host', id, uid);
    svc.host = uid;
    if (!live) { svc.busyUntil = state.hour + hours; svc.busyWhy = 'move'; }
  }
}

/** Moves everything in the plan at once, or nothing. */
export function migrate(state, kind, plan) {
  const why = whyNotMigrate(state, kind, plan);
  if (why) return no(why);
  const moves = Object.entries(plan);
  for (const [id, uid] of moves) {
    const svc = state.services[id];
    const hours = hoursFor(state, kind, id, uid);
    svc[kind] = uid;
    if (svc.copy === svc.vol) svc.copy = null;
    svc.busyUntil = state.hour + hours;
    svc.busyWhy = 'move';
  }
  const places = [...new Set(moves.map(([, uid]) => uid))];
  const text = `Moving ${moves.length === 1 ? services.get(moves[0][0]).name : `${moves.length} services`} to ${places.length === 1 ? deviceNames(state).get(places[0]) : `${places.length} different places`}.`;
  log(state, 'info', text);
  return { ok: true, text };
}
