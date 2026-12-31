// Where services run, and which of them are working. Failures cascade through dependencies.
import { BALANCE } from '../data/balance.js';
import { hardware, nameOf, services } from './content.js';
import { isVolume, usageByDevice } from './storage.js';
import { isOut } from './cluster.js';
import { inPool, poolHealthy, standIn } from './pool.js';
import { inGarden } from './garden.js';

export const hostUsage = (state, uid) => usageByDevice(state).get(uid);

/** Hosts with room for a service, least busy first. */
export function hostsFor(state, def) {
  const usage = usageByDevice(state);
  const eligible = state.hw
    .filter((h) => hardware.get(h.id).cpu && !isOut(state, h) && (!def.gpu || hardware.get(h.id).gpu))
    .map((h) => ({ item: h, cap: hardware.get(h.id), use: usage.get(h.uid) }))
    .filter((h) => h.use.ram + def.ram <= h.cap.ram);
  const nodes = eligible.filter((h) => state.nodes.includes(h.item.uid));
  const able = nodes.length ? nodes : eligible;
  // Something that is there to hold disks only runs things when nothing else can.
  const computers = able.filter((h) => h.cap.kind !== 'storage');
  return (computers.length ? computers : able)
    .sort((a, b) => (a.use.cpu + def.cpu) / a.cap.cpu - (b.use.cpu + def.cpu) / b.cap.cpu);
}

/** Disks with room. Mirrored disks first; backups avoid the disks holding everything else. */
export function volumesFor(state, def) {
  const isBackup = def.id === 'backup';
  const usage = usageByDevice(state);
  const eligible = state.hw
    .filter((h) => isVolume(h) && h.status !== 'failed')
    .map((h) => ({ item: h, cap: hardware.get(h.id), used: usage.get(h.uid).gb }))
    .filter((v) => v.used + def.gb <= v.cap.gb);
  if (state.pool.disks.length && !isBackup && poolHealthy(state)) {
    const pooled = eligible.filter((v) => inPool(state, v.item.uid)).sort((a, b) => a.used / a.cap.gb - b.used / b.cap.gb || a.item.uid - b.item.uid);
    if (pooled.length) return [...pooled, ...eligible.filter((v) => !inPool(state, v.item.uid))];
  }
  const nodes = eligible.filter((v) => state.nodes.includes(v.item.uid));
  if (nodes.length) return nodes.sort((a, b) => (a.used / a.cap.gb) - (b.used / b.cap.gb)
    || Number(b.cap.redundant ?? false) - Number(a.cap.redundant ?? false) || a.item.wear - b.item.wear || a.item.uid - b.item.uid);
  return eligible.sort((a, b) => (isBackup ? a.used - b.used
    : Number(b.cap.redundant ?? false) - Number(a.cap.redundant ?? false) || a.item.wear - b.item.wear || a.item.uid - b.item.uid));
}

/** Follows dependencies until nothing changes. info: id -> { status, reason }. Mutates and returns it. */
export function cascade(info, defs = services) {
  let changed = true;
  while (changed) {
    changed = false;
    for (const [id, entry] of Object.entries(info)) {
      if (entry.status !== 'up' && entry.status !== 'degraded') continue;
      const def = defs.get(id);
      const relied = [...(def.needs ?? []), ...(def.uses ?? []).filter((dep) => dep in info && info[dep].status !== 'busy')];
      const broken = relied.find((dep) => !info[dep] || info[dep].status === 'down' || info[dep].status === 'busy');
      if (broken) {
        info[id] = { status: 'down', reason: `Waiting for ${defs.get(broken).name}`, cause: broken };
        changed = true;
      }
    }
  }
  return info;
}

const CAMERAS = ['doorcam', 'catcam']; // they bring their own, until you fit proper ones
const BUSY_TEXT = { install: 'Installing', move: 'Moving', rebuild: 'Rebuilding', failover: 'Moving itself' };

export function serviceStatus(state, { powerOn, network, impacts, garden, busyByUid, throttled, time, poe }) {
  const byUid = new Map(state.hw.map((h) => [h.uid, h]));
  const info = {};
  for (const [id, s] of Object.entries(state.services)) {
    const def = services.get(id);
    const host = byUid.get(s.host);
    let vol = byUid.get(s.vol);
    if (isOut(state, vol)) vol = standIn(state, s) ?? vol;
    const set = (status, reason) => { info[id] = { status, reason }; };
    if (!powerOn) set('down', 'No power');
    else if (host.status !== 'failed' && isOut(state, host)) set('down', `${nameOf(host)} is unplugged, for the test`);
    else if (vol.status !== 'failed' && isOut(state, vol)) set('down', 'Its disk is unplugged, for the test');
    else if (host.status === 'failed') set('down', `${nameOf(host)} is dead`);
    else if (vol.status === 'failed') set('down', `${nameOf(vol)} is dead`);
    else if ((inGarden(host) || inGarden(vol)) && !garden.link) set('down', 'The shed is not answering');
    else if (garden.out.has(host.uid) || garden.out.has(vol.uid)) set('down', 'The shed is not answering');
    else if (s.busyUntil > state.hour) set(s.busyWhy === 'install' ? 'busy' : 'down', BUSY_TEXT[s.busyWhy]);
    else if (impacts.all) set('down', impacts.all);
    else if (impacts.down.has(id)) set('down', impacts.down.get(id));
    else if (s.downUntil > state.hour) set('down', 'Still broken');
    else if (def.up && !network.up) set('down', 'No internet');
    else if (def.time && !time.good) set('down', 'Does not know what time it is');
    else if (CAMERAS.includes(id) && poe.cams && !poe.camsOn) set('down', 'The cameras have no power');
    else if (impacts.degradeDisks.has(vol.uid)) set('degraded', 'Disk trouble');
    else if (impacts.slow.has(id)) set('degraded', impacts.slow.get(id));
    else if (busyByUid.get(s.host) > 1) set('degraded', throttled ? 'Too hot, running slowly' : 'Not enough processor');
    else if (def.up && network.congested) set('degraded', 'Upload is full');
    else if (def.maxLatency && network.latency > def.maxLatency) set('degraded', 'Laggy');
    else set('up', 'Running');
  }
  return cascade(info);
}

export const serviceFactor = (status) => (status === 'up' ? 1 : status === 'degraded' ? BALANCE.degradedFactor : 0);
