// The listening post, the backup internet, the fibre, the PoE switch and the village mesh.
import { BALANCE } from '../js/data/balance.js';
import { STANDBY } from '../js/data/links.js';
import { CHANNELS, VILLAGE } from '../js/data/air.js';
import * as act from '../js/engine/actions.js';
import { derive } from '../js/engine/derive.js';
import { decide, eligible, startIncident } from '../js/engine/incidents.js';
import { hoursFor, migrate } from '../js/engine/migrate.js';
import { runMesh } from '../js/engine/mesh.js';
import { OPS } from '../js/engine/ops.js';
import { poolRate } from '../js/engine/pool.js';
import { isPass, planesNow } from '../js/engine/radio.js';
import { exportSave, importSave } from '../js/engine/save.js';
import { tick } from '../js/engine/sim.js';
import { addHardware, newGame } from '../js/engine/state.js';
import { weatherAt } from '../js/engine/weather.js';
import { packLab } from '../js/engine/shelf.js';

const assert = (ok, message = 'expected true') => { if (!ok) throw new Error(message); };
const equal = (a, b, message = '') => { const [x, y] = [JSON.stringify(a), JSON.stringify(b)]; if (x !== y) throw new Error(`${message} expected ${y}, got ${x}`); };
const must = (r) => { assert(r.ok, r.text); return r; };
const refuse = (r) => assert(!r.ok, `should have been refused: ${r.text}`);
function lab(...kit) {
  const s = newGame('on-the-air');
  Object.assign(s, { stage: 4, money: 9000, rep: 500, nextIncidentAt: 1e9, nextJobAt: 1e9, patch: 100 });
  s.upgrades.push('psu', 'lead', 'lead2', 'spur');
  for (const id of ['switch24', 'r1u', 'nas4', ...kit]) addHardware(s, id);
  return s;
}
const run = (s, n) => { for (let i = 0; i < n; i++) tick(s); return derive(s); };
const uidOf = (s, id) => s.hw.find((x) => x.id === id).uid;
const install = (s, ...ids) => { for (const id of ids) must(act.deploy(s, id)); for (const x of Object.values(s.services)) { x.busyUntil = 0; x.busyWhy = null; } return s; };
const dig = (s, hours = 200) => { s.routesOut['street-duct'] = s.hour + hours; return s; };
const calm = (s) => { while (weatherAt(s) === 'storm') s.hour += 24; return s; };
const stormy = (s) => { while (weatherAt(s) !== 'storm') s.hour += 24; return s; };

export const AIR = {
  'backup: the box takes over by itself when the cable is cut, and hands back after': () => {
    const plain = derive(dig(install(lab(), 'blog')));
    equal([plain.network.up, plain.services.blog.status], [false, 'down']);
    const s = install(lab('ltebox'), 'blog');
    equal(derive(s).network.onStandby, false);
    equal(derive(s).network.singlePoints, [], 'nothing takes everything down any more');
    dig(s, 30);
    const d = run(s, 3);
    equal([d.network.up, d.network.active.id, d.network.onStandby], [true, 'fourg', true]);
    assert(d.services.blog.status !== 'down');
    equal(s.standby.on, 'fourg');
    assert(s.standby.used > 0 && s.standby.hours === 3);
    equal(run(s, 40).network.onStandby, false);
    equal(s.standby.on, null);
  },
  'backup: it costs money whether or not anybody digs, until you cancel it': () => {
    const s = lab('ltebox', 'satdish');
    const [was, four, sat] = [derive(lab()).network.monthlyCost, ...STANDBY.map((x) => x.monthly)];
    equal(derive(s).network.monthlyCost, was + four + sat);
    must(OPS.setStandby(s, 'sat', false));
    refuse(OPS.setStandby(s, 'sat', false));
    refuse(OPS.setStandby(lab(), 'sat', true));
    refuse(OPS.setStandby(s, '__proto__', true));
    equal(derive(s).network.monthlyCost, was + four);
    dig(s);
    equal(derive(s).network.spare.map((x) => x.id), ['fourg']);
    must(OPS.setStandby(s, 'sat', true));
  },
  'backup: 4G runs out, and space shuts in a storm': () => {
    const s = calm(dig(lab('ltebox', 'satdish'), 1e6));
    equal(derive(s).network.active.id, 'sat', 'the quicker one goes first');
    stormy(s);
    equal(derive(s).network.active.id, 'fourg');
    s.standby.used = BALANCE.standby.cap;
    equal(derive(s).network.active.up, BALANCE.standby.slow);
    s.hour = Math.ceil(s.hour / 720) * 720 - 1;
    tick(s);
    assert(s.standby.used < BALANCE.standby.cap, 'a new month');
    s.hw.find((x) => x.id === 'ltebox').status = 'failed';
    equal(derive(stormy(s)).network.up, false);
  },
  'backup: paying customers do not come along': () => {
    const s = install(lab('ltebox'), 'blog');
    Object.assign(s, { stage: 5, links: ['lease-a'] });
    s.upgrades.push('ispLicence', 'ipv4');
    s.isp.customers = 10;
    const before = derive(s);
    s.routesOut['lease-trench-a'] = s.hour + 99;
    const after = derive(s);
    assert(after.network.demand < before.network.demand && after.income < before.income && after.network.up);
  },

  'radio: the same hour always has the same aeroplanes, and they cross the map': () => {
    const s = lab('sdr', 'discone');
    s.hour = 60;
    equal(planesNow(s, 320), planesNow(s, 320));
    const seen = new Map();
    for (; s.hour < 90; s.hour++) for (const p of planesNow(s, 320)) {
      assert(p.km <= 320 && Number.isFinite(p.x + p.y) && p.call && p.feet > 0, JSON.stringify(p));
      if (seen.has(p.id)) assert(Math.hypot(p.x - seen.get(p.id).x, p.y - seen.get(p.id).y) > 5, 'it has moved');
      seen.set(p.id, p);
    }
    assert(seen.size > 30, `${seen.size} aeroplanes in thirty hours`);
  },
  'radio: the antenna hears further, and each aeroplane is counted once': () => {
    const [near, far] = [lab('sdr'), lab('sdr', 'discone')];
    run(near, 240); run(far, 240);
    assert(far.radio.spotted > near.radio.spotted * 2 && near.radio.spotted > 0, `${near.radio.spotted} and ${far.radio.spotted}`);
    const ids = new Set();
    const s = lab('sdr', 'discone');
    for (let i = 0; i < 240; i++) { tick(s); for (const p of derive(s).radio.planes) ids.add(p.id); }
    equal(s.radio.spotted, ids.size);
  },
  'radio: swapping is worth Reputation, needs the internet, and shows you more': () => {
    const s = lab('sdr', 'discone');
    run(s, 30);
    const alone = derive(s);
    must(OPS.setFeed(s, true));
    const d = derive(s);
    assert(d.repPerDay > alone.repPerDay + 0.5 && d.radio.planes.length > alone.radio.planes.length);
    assert(d.radio.planes.some((p) => !p.mine));
    dig(s);
    equal(derive(s).radio.rep, 0);
    refuse(OPS.setFeed(lab(), true));
  },
  'radio: one stick hears one thing, and satellites need the antenna': () => {
    const s = lab('sdr');
    equal(derive(s).radio.tuned, ['planes']);
    refuse(OPS.tuneRadio(s, 1, 'house'));
    refuse(OPS.tuneRadio(s, 0, 'constructor'));
    must(OPS.tuneRadio(s, 0, 'weather'));
    run(s, 48);
    equal(s.radio.photos.length, 0);
    addHardware(s, 'discone');
    const d = run(s, 48);
    assert(s.radio.photos.length >= 3 && d.radio.forecast && d.radio.pass > s.hour);
    let passes = 0;
    for (let h = 0; h < 240; h++) passes += isPass(s, h);
    equal(passes, 20, 'twice a day');
    addHardware(s, 'sdr');
    equal(derive(s).radio.tuned.length, 2);
    equal(Object.keys(CHANNELS).length, 3);
  },
  'radio: hearing next door\'s doorbell gets the parcel back sooner': () => {
    const back = (...kit) => {
      const s = lab(...kit);
      if (kit.length) must(OPS.tuneRadio(s, 0, 'house'));
      must(act.order(s, 'patch'));
      const p = s.parcels.at(-1);
      Object.assign(p, { where: 'drive', at: s.hour + 1 });
      tick(s);
      equal(p.where, 'transit');
      return p.at - s.hour;
    };
    equal([back(), back('sdr')], [BALANCE.delivery.neighbourHours, BALANCE.radio.heard]);
  },
  'radio: the buzz deafens it, and secrets need the right channel': () => {
    const s = lab('sdr', 'discone');
    s.hour = 500;
    const ids = () => eligible(s, derive(s)).map((x) => x.id);
    assert(!ids().includes('heard-that') && ids().includes('radio-hash') && ids().includes('numbers'));
    must(OPS.tuneRadio(s, 0, 'house'));
    assert(ids().includes('heard-that'));
    startIncident(s, 'radio-hash', uidOf(s, 'sdr'));
    equal([derive(s).radio.deaf, derive(s).radio.tuned], [true, []]);
  },

  'fibre: it takes two, and then moving is quick': () => {
    const s = install(lab('switch10g', 'r1u', 'nas4'), 'blog');
    const hosts = s.hw.filter((x) => x.id === 'r1u').map((x) => x.uid);
    const other = hosts.find((x) => x !== s.services.blog.host);
    const mine = s.services.blog.host;
    for (const uid of [mine, other]) { equal(hoursFor(s, 'host', 'blog', other), 3); for (let i = 0; i < 40 && !s.fibre.uids.includes(uid); i++) must(OPS.fitFibre(s, uid)); }
    equal(hoursFor(s, 'host', 'blog', other), 1);
    must(migrate(s, 'host', { blog: other }));
    equal(s.services.blog.busyUntil, s.hour + 1);
    startIncident(s, 'fibre-crossed', uidOf(s, 'switch10g'));
    equal(hoursFor(s, 'host', 'blog', mine), 3, 'back to copper');
  },
  'fibre: some plugs are for somebody else\'s switch, and they pile up': () => {
    const s = lab('switch10g', 'nas4', 'nas4', 'r2u', 'r1u');
    for (const x of s.hw.filter((y) => ['r1u', 'nas4', 'r2u'].includes(y.id))) for (let i = 0; i < 40 && !s.fibre.uids.includes(x.uid); i++) {
      const [before, was] = [s.money, s.fibre.plugs];
      must(OPS.fitFibre(s, x.uid));
      assert([18, 20, 45].includes(Math.round(before - s.money)), `cost ${before - s.money}`);
      assert(Math.abs(s.fibre.plugs - was) <= 1);
    }
    equal(s.fibre.uids.length, 6);
    refuse(OPS.fitFibre(s, s.fibre.uids[0]));
    refuse(OPS.fitFibre(s, uidOf(s, 'pi')));
    refuse(OPS.fitFibre(s, 99999));
    refuse(OPS.fitFibre(lab(), uidOf(lab(), 'r1u')));
    const gone = s.fibre.uids[0];
    const plugs = s.fibre.plugs;
    must(act.sell(s, gone));
    assert(!s.fibre.uids.includes(gone) && s.fibre.plugs === plugs + 1);
  },
  'fibre: the pool goes at the speed of its slowest disk': () => {
    const s = lab('switch10g', 'nas4', 'nas4');
    s.stage = 5;
    s.pool.disks = s.hw.filter((x) => x.id === 'nas4').map((x) => x.uid);
    equal(poolRate(s), BALANCE.pool.perHour);
    s.fibre.uids = s.pool.disks.slice(1);
    equal(poolRate(s), BALANCE.pool.perHour);
    s.fibre.uids = [...s.pool.disks];
    equal(poolRate(s), BALANCE.fibre.poolPerHour);
  },

  'poe: nothing on the ceiling works without the switch': () => {
    const s = install(lab('poeap', 'poecam'), 'blog');
    equal([derive(s).poe.apsOn, derive(s).poe.camsOn], [0, 0]);
    const dark = derive(s).approvalTarget;
    addHardware(s, 'poeswitch');
    const d = derive(s);
    equal([d.poe.apsOn, d.poe.camsOn, d.poe.used], [1, 1, 25]);
    assert(d.approvalTarget > dark + 3, 'the household can tell');
    assert(d.security.risk < derive(install(lab(), 'blog')).security.risk);
  },
  'poe: one switch can take out all of it, the pictures included': () => {
    const s = install(lab('poeswitch', 'poeap', 'poeap', 'poecam'), 'doorcam');
    equal(derive(s).services.doorcam.status, 'up');
    assert(eligible(Object.assign(s, { hour: 900 }), derive(s)).some((x) => x.id === 'poe-down'));
    const inc = startIncident(s, 'poe-down', uidOf(s, 'poeswitch'));
    const d = derive(s);
    equal([d.poe.apsOn, d.poe.camsOn, d.services.doorcam.status], [0, 0, 'down']);
    decide(s, inc, 'bodge', d);
    equal(derive(s).services.doorcam.status, 'up');
  },
  'poe: there are only so many watts, and a port can be switched off to save some': () => {
    const s = lab('poeswitch', 'poeap', 'poeap', 'poeap', 'poecam', 'poecam');
    const d = derive(s);
    equal([d.poe.used, d.poe.apsOn, d.poe.camsOn], [57, 3, 1]);
    must(OPS.setPoe(s, s.hw.find((x) => x.id === 'poeap').uid, false));
    equal([derive(s).poe.apsOn, derive(s).poe.camsOn], [2, 2]);
    refuse(OPS.setPoe(s, uidOf(s, 'pi'), false));
    addHardware(s, 'poe24');
    s.poe.off = [];
    equal([derive(s).poe.budget, derive(s).poe.camsOn], [250, 2]);
  },

  'mesh: it works with no internet and no mains, and the household is glad of it': () => {
    const [with_, without] = [lab('loranode'), lab()];
    for (const s of [with_, without]) { dig(s); s.powerOutUntil = s.hour + 100; }
    assert(derive(with_).approvalTarget >= derive(without).approvalTarget + 3);
    must(OPS.meshSay(with_, 'vicar'));
    run(with_, 6);
    assert(with_.mesh.msgs.some((m) => m.from === 'vicar'));
    refuse(OPS.meshSay(without, 'vicar'));
  },
  'mesh: a favour has to be earned, and each of them does something': () => {
    const s = lab('loranode');
    refuse(OPS.meshAsk(s, 'vicar'));
    refuse(OPS.meshSay(s, 'toString'));
    for (let i = 0; i < 3; i++) { for (const v of VILLAGE) must(OPS.meshSay(s, v.id)); refuse(OPS.meshSay(s, 'keith')); run(s, 24); }
    must(act.order(s, 'patch'));
    const p = s.parcels.at(-1);
    p.at = s.hour + 60;
    s.sanity = 50;
    dig(s, 100);
    assert(!s.drawer.part);
    for (const v of VILLAGE) must(OPS.meshAsk(s, v.id));
    run(s, 4);
    assert(p.at <= s.hour + 6, 'Maureen found it');
    assert(s.routesOut['street-duct'] <= s.hour + 2, 'Keith mended it');
    assert(s.sanity > 54, 'the Vicar was kind');
    equal(s.drawer.part, true, 'the boat left a part');
    assert(Object.values(s.mesh.who).every((x) => x.helped === 1));
    refuse(OPS.meshAsk(s, 'vicar'));
    refuse(OPS.meshAsk(s, 'maureen'));
  },
  'mesh: Keith mends a hole that is still an incident, and it is closed properly': () => {
    const s = lab('loranode');
    s.mesh.who.keith.warm = 4;
    refuse(OPS.meshAsk(s, 'keith'));
    const inc = startIncident(s, 'digger');
    assert(!derive(s).network.up);
    must(OPS.meshAsk(s, 'keith'));
    run(s, 6);
    assert(!s.active.includes(inc) && derive(s).network.up);
  },

  'air: the save remembers all of it, and is not to be trusted': () => {
    const s = lab('sdr', 'discone', 'ltebox', 'loranode', 'switch10g', 'poeswitch', 'poeap');
    s.fibre.uids = [uidOf(s, 'r1u')];
    s.fibre.plugs = 3;
    s.poe.off = [uidOf(s, 'poeap')];
    must(OPS.setFeed(s, true)); must(OPS.setStandby(s, 'fourg', false)); must(OPS.meshSay(s, 'boat')); must(OPS.tuneRadio(s, 0, 'weather'));
    run(s, 40);
    const back = importSave(exportSave(s));
    for (const key of ['standby', 'radio', 'fibre', 'poe', 'mesh']) equal(back[key], s[key], key);
    const raw = JSON.parse(exportSave(s));
    Object.assign(raw, { standby: { off: ['sat', 'x', 4], used: 'lots', on: 'toString', hours: -4 }, radio: { tune: ['constructor', 7], photos: [{ hour: 1, weather: 'frogs' }, null], odd: ['x'] }, fibre: { uids: [1, 'a', 9999], plugs: -3 }, poe: { off: [1] }, mesh: { who: { boat: { warm: 1e9 } }, msgs: [{ hour: 1, from: 'mallory', text: 'hi' }, { hour: 1, from: 'boat', text: 4 }], due: [{ at: 2, from: 'boat', kind: 'steal' }] } });
    const safe = importSave(JSON.stringify(raw));
    equal([safe.standby.off, safe.standby.used, safe.standby.on, safe.standby.hours], [['sat'], 0, null, 0]);
    equal([safe.radio.tune, safe.radio.photos, safe.radio.odd], [['planes', 'house'], [], []]);
    equal([safe.fibre.uids, safe.fibre.plugs, safe.poe.off], [[], 0, []]);
    equal([safe.mesh.who.boat.warm, safe.mesh.msgs, safe.mesh.due], [6, [], []]);
    run(safe, 30);
    const old = JSON.parse(exportSave(lab()));
    for (const key of ['standby', 'radio', 'fibre', 'poe', 'mesh']) delete old[key];
    run(importSave(JSON.stringify(old)), 30);
  },
  'air: every bit of it can be ordered, and fits': () => {
    const s = lab();
    for (const id of ['sdr', 'sdr', 'discone', 'ltebox', 'satdish', 'loranode', 'poe24', 'poeap', 'poecam', 'switch10g']) { equal(act.whyNotOrder(s, id), null, id); addHardware(s, id); }
    packLab(s);
    runMesh(s, derive(s));
    run(s, 100);
  },
};
