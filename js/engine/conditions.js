// What an incident's "when" (or a root cause's) may ask for. Each gets (value, state, derived).
import { BALANCE } from '../data/balance.js';
import { weatherAt } from './weather.js';
import { backupStatus } from './storage.js';

import { ownHub } from './hub.js';

export const CONDITIONS = {
  minDay: (v, s) => s.hour >= v * 24,
  flag: (v, s) => v in s.flags,
  notFlag: (v, s) => !(v in s.flags),
  service: (v, s) => v in s.services,
  anyService: (v, s) => v.some((id) => id in s.services),
  anyHw: (v, s) => s.hw.some((h) => v.includes(h.id)),
  upgrade: (v, s) => s.upgrades.includes(v),
  noUpgrade: (v, s) => !s.upgrades.includes(v),
  minChaos: (v, s) => s.chaos >= v,
  maxApproval: (v, s) => s.approval <= v,
  minTemp: (v, s, d) => d.temp >= v,
  minNoise: (v, s, d) => d.noise >= v,
  weather: (v, s) => weatherAt(s) === v,
  minExposure: (v, s, d) => d.security.exposure >= v,
  goodTime: (v, s, d) => d.time.good === v,
  radio: (v, s, d) => d.radio.tuned.includes(v),
  radioWorks: (v, s, d) => d.radio.tuned.length > 0 === v,
  poeLoads: (v, s, d) => d.poe.apsOn + d.poe.camsOn >= v,
  minRing: (v, s) => s.ring.dug.length >= v,
  minHomes: (v, s) => s.isp.customers >= v,
  fibres: (v, s) => s.fibre.uids.length >= v,
  minKettle: (v, s) => s.kettle >= v,
  minSmart: (v, s) => Object.keys(s.smart).length >= v,
  noOwnHub: (v, s) => !ownHub(s) === v,
  minNodes: (v, s) => s.nodes.length >= v,
  minWatts: (v, s, d) => d.power.load >= v,
  doorOpen: (v, s) => s.doorOpen === v,
  minStoragePct: (v, s, d) => d.storage.cap > 0 && d.storage.used / d.storage.cap >= v,
  upsUntested: (v, s, d) => (d.power.ups !== null && !d.power.ups.tested) === v,
  backupUntested: (v, s) => (backupStatus(s, BALANCE).state === 'untested') === v,
};

export const meets = (when, state, derived) =>
  Object.entries(when ?? {}).every(([key, value]) => CONDITIONS[key](value, state, derived));
