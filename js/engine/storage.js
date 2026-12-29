// Disks: capacity, wear, redundancy, and backups that only count once a restore has been tested.
import { hardware, services } from './content.js';
import { chance } from './rng.js';

export const isVolume = (item) => (hardware.get(item.id).gb ?? 0) > 0;

export function volumeUsed(state, uid) {
  const use = usageByDevice(state).get(uid);
  return use ? use.gb - use.copies : 0; // second copies are not a reason to keep a disk
}

/** What every computer and disk is carrying, counted in one pass: uid -> { cpu, ram, gb, copies }. gb includes the second copies. */
export function usageByDevice(state) {
  const usage = new Map(state.hw.map((h) => [h.uid, { cpu: 0, ram: 0, gb: 0, copies: 0 }]));
  for (const id in state.services) {
    const { host, vol, copy } = state.services[id];
    const def = services.get(id);
    const on = usage.get(host);
    if (on) { on.cpu += def.cpu; on.ram += def.ram; }
    if (usage.has(vol)) usage.get(vol).gb += def.gb;
    if (usage.has(copy)) { usage.get(copy).gb += def.gb; usage.get(copy).copies += def.gb; }
  }
  return usage;
}

export function storageStatus(state, usage = usageByDevice(state)) {
  const volumes = state.hw.filter(isVolume).map((item) => {
    const def = hardware.get(item.id);
    return { uid: item.uid, item, def, cap: def.gb, used: usage.get(item.uid).gb };
  });
  const live = volumes.filter((v) => v.item.status !== 'failed');
  return { volumes, cap: live.reduce((n, v) => n + v.cap, 0), used: live.reduce((n, v) => n + v.used, 0) };
}

/** Daily chance of failure for a device at a given wear and temperature. */
export function failureChance(base, wearFactor, wear, temp) {
  const heat = Math.max(0.6, 2 ** ((temp - 27) / 10));
  return Math.min(0.6, (base + wearFactor * wear ** 4) * heat);
}

/** none: no backup service. untested: it runs, but nobody has proved it. tested: it counts. */
export function backupStatus(state, balance) {
  const svc = state.services.backup;
  if (!svc || svc.busyWhy === 'install') return { state: 'none' };
  const { testedAt } = state.backup;
  if (testedAt === null) return { state: 'untested', ageDays: null };
  const ageDays = Math.floor((state.hour - testedAt) / 24);
  return { state: ageDays <= balance.backup.freshDays ? 'tested' : 'untested', ageDays };
}

/** A backup stored on the disk that died is not a backup. */
export const backupCovers = (state, uid) => 'backup' in state.services && state.services.backup.vol !== uid;

/** What happens to data on a dead disk once the disk is replaced. */
export function restoreOutcome(state, uid, balance) {
  const status = backupStatus(state, balance);
  if (status.state === 'none' || !backupCovers(state, uid)) return { kind: 'lost', hours: balance.backup.none };
  if (status.state === 'tested') return { kind: 'restored', hours: balance.backup.tested };
  return state.backup.good && chance(state, 0.9)
    ? { kind: 'lucky', hours: balance.backup.lucky }
    : { kind: 'empty', hours: balance.backup.none };
}
