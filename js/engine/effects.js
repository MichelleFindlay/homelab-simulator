// What an incident choice or activity can do. Each gets (state, value, incident).
import { doorTo } from './access.js';
import { BALANCE } from '../data/balance.js';
import { services, hardware } from './content.js';
import { clamp, log } from './state.js';
import { standIn } from './pool.js';
import { onFibre } from './fibre.js';
import { restoreOutcome } from './storage.js';
import { hashSeed, random } from './rng.js';
import { causedBy } from './record.js';
import { partBack } from './printer.js';
import { carEffect } from './car.js';
import { cutRing, mendRing } from './ring.js';
import { STOPS } from '../data/ring.js';

const between = (state, hours) => (Array.isArray(hours) ? hours[0] + Math.floor(random(state) * (hours[1] - hours[0] + 1)) : hours);
const meter = (key) => (state, n) => { state[key] = clamp(state[key] + n); };

export function recoverData(state, uid) {
  const affected = Object.entries(state.services).filter(([, s]) => s.vol === uid && !standIn(state, s)); // the pool already has the rest
  if (!affected.length) return;
  const { kind, hours: slow } = restoreOutcome(state, uid, BALANCE);
  const hours = onFibre(state, uid) ? Math.ceil(slow * BALANCE.fibre.restore) : slow;
  for (const [id, s] of affected) {
    s.busyUntil = state.hour + hours;
    s.busyWhy = 'rebuild';
    if (kind === 'lost' || kind === 'empty') state.rep = Math.max(0, state.rep - services.get(id).rep * 4);
  }
  const names = affected.length === 1 ? services.get(affected[0][0]).name : `${affected.length} services`;
  if (kind === 'restored') log(state, 'good', `Restored ${names} from a backup you had actually tested. Back within ${hours} hours. Insufferable for a week.`, true);
  else if (kind === 'lucky') log(state, 'good', `The untested backup worked. ${names} back within ${hours} hours. You will now learn the wrong lesson.`, true);
  else if (kind === 'empty') log(state, 'bad', `The untested backup was an empty folder with a confident name. Rebuilding ${names} by hand: ${hours} hours.`, true);
  else log(state, 'bad', `There was no usable backup. Rebuilding ${names} from memory: ${hours} hours.`, true);
}

export function repairHardware(state, uid, how) {
  const item = state.hw.find((h) => h.uid === uid);
  if (!item) return;
  const wasDead = item.status === 'failed';
  item.status = 'ok';
  if (hardware.get(item.id).ups) Object.assign(item, { dud: false, charge: 1 });
  if (how === 'bodge') { item.wear = Math.max(item.wear, 0.75); return; }
  item.wear = 0;
  if (wasDead && hardware.get(item.id).gb) recoverData(state, uid);
}

export function restoreTest(state) {
  const wasGood = state.backup.good;
  state.backup = { good: true, testedAt: state.hour };
  if (wasGood) log(state, 'good', 'Restore test passed. The files came back, and they were the right files.');
  else log(state, 'warn', 'Restore test failed: the job had been backing up a folder called "New Folder". Fixed, and tested again.', true);
}

const batteries = (state) => state.hw.filter((h) => hardware.get(h.id).ups);

/** Pulls the plug on purpose. A dead battery is found, and marked for replacement. */
export function upsTest(state) {
  state.upsTestedAt = state.hour;
  const duds = batteries(state).filter((h) => h.dud);
  for (const unit of duds) unit.status = 'degraded';
  if (duds.length) log(state, 'warn', 'UPS test failed: it carried the lab for nine seconds. Replace it: pick it in the rack.', true);
  else log(state, 'good', 'UPS test passed. You pulled the plug on purpose and nothing happened, which is the most you have ever paid for nothing.');
}

export const EFFECTS = {
  money: (s, n) => { s.money += n; },
  rep: (s, n) => { s.rep = Math.max(0, s.rep + n); },
  sanity: meter('sanity'),
  approval: meter('approval'),
  chaos: meter('chaos'),
  set: (s, flag) => { s.flags[flag] = s.hour; },
  clear: (s, flag) => { delete s.flags[flag]; },
  repair: (s, how, inc) => repairHardware(s, inc.target, how),
  downTarget: (s, hours, inc) => { if (s.services[inc.target]) s.services[inc.target].downUntil = s.hour + hours; },
  // hours: a number, or [fewest, most].
  powerOut: (s, hours, inc) => { s.powerOutUntil = Math.max(s.powerOutUntil, s.hour + between(s, hours)); causedBy(s, inc); },
  routeOut: (s, { route, hours }, inc) => { s.routesOut[route] = Math.max(s.routesOut[route] ?? 0, s.hour + between(s, hours)); causedBy(s, inc); },
  wearTarget: (s, n, inc) => { const h = s.hw.find((x) => x.uid === inc.target); if (h) h.wear = Math.max(0, h.wear + n); },
  mood: (s, moods) => { for (const [id, n] of Object.entries(moods)) s.people[id] = clamp(s.people[id] + n); },
  cableBought: (s, n, inc) => { s.flags['bought-cable'] = hashSeed(`cable${inc?.uid}`) % 1000; },
  patched: (s) => { s.patch = 100; },
  kettle: (s, n) => { s.kettle = clamp(s.kettle + n); },
  downMost: (s, hours, inc) => { causedBy(s, inc); Object.values(s.services).forEach((x, i) => { if (i % 5) x.downUntil = s.hour + hours; }); },
  door: (s, open) => doorTo(s, open, 'Nobody'),
  card: (s, id) => { s.access.cards[id] = true; },
  uncard: (s, id) => { delete s.access.cards[id]; },
  climate: (s, mode) => { s.climate.mode = mode; },
  fuelLost: (s, part) => { s.generator.fuel *= 1 - part; },
  dirtTarget: (s, n, inc) => { const h = s.hw.find((x) => x.uid === inc.target); if (h) h.dust = Math.min(1, Math.max(0, h.dust + n)); },
  printer: (s, { cal = 0, wear = 0, scrap = 0 }) => { const p = s.printer; p.cal = clamp(p.cal + cal, 0, 1); p.wear = clamp(p.wear + wear, 0, 1); p.scrap += scrap; },
  car: (s, change) => carEffect(s, change),
  partBack: (s, on, inc) => partBack(s, inc.targetName),
  // inc.targetName: so that the incident can say where the hole is.
  ringCut: (s, hours, inc) => { const n = cutRing(s, hours); if (inc && n) inc.targetName = (STOPS[n - 1] ?? STOPS[n - 2]).name; },
  ringMend: (s) => mendRing(s),
  homesLeave: (s, n) => { s.isp.customers = Math.max(0, s.isp.customers - n); },
  restoreTest: (s) => restoreTest(s),
  upsRenew: (s) => { for (const h of batteries(s)) repairHardware(s, h.uid, 'fix'); s.upsTestedAt = s.hour; },
  upsFlat: (s) => { for (const h of batteries(s)) h.charge = 0; },
};

export function applyEffects(state, effects, incident = null) {
  for (const [key, value] of Object.entries(effects ?? {})) EFFECTS[key](state, value, incident);
}
