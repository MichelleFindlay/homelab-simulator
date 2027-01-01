import { gatherPool, joinPool, leavePool, poolAll, poolStatus, runPool } from '../js/engine/pool.js';
// More simulation tests: resilience, the household rules, the smart home, the command line, saves on Patch, and playing together.
import { newGame, addHardware } from '../js/engine/state.js';
import { tick } from '../js/engine/sim.js';
import { derive } from '../js/engine/derive.js';
import * as act from '../js/engine/actions.js';
import { exportSave, importSave } from '../js/engine/save.js';
import { startIncident } from '../js/engine/incidents.js';
import { hardware, incidents, services } from '../js/engine/content.js';
import { convert, smartThings, whyNotConvert, whySilent } from '../js/engine/smart.js';
import { flick, runChores, startsOn, upTo } from '../js/engine/scenes.js';
import { ACTS, JOBS } from '../js/data/acts.js';
import { PROTOCOLS, protocolOf, radios } from '../js/engine/hub.js';
import { SPEAKS } from '../js/data/smart.js';
import { CLUES, BY_HAND } from '../js/data/terminal.js';
import { complete, newSession, runLine } from '../js/engine/terminal.js';
import { OPS, perform } from '../js/engine/ops.js';
import { actAs, carried, letGo } from '../js/engine/parcels.js';
import { automate, oopsChance } from '../js/engine/automation.js';
import { hostFriend, answer } from '../js/engine/friends.js';
import { rummage } from '../js/engine/drawer.js';
import { makeChange, runChanges, windowAt } from '../js/engine/changes.js';
import { isMystery, workOut, writeUp } from '../js/engine/docs.js';
import { patchAll } from '../js/engine/security.js';
import { talk } from '../js/engine/people.js';
import { startGenerator, generatorRunning } from '../js/engine/generator.js';
import { emptyPlan, layoutOf, migrate } from '../js/engine/migrate.js';
import { join, clusterStatus, joinAll, leave } from '../js/engine/cluster.js';
import { portStatus } from '../js/engine/network.js';
import { weatherAt } from '../js/engine/weather.js';
import { createSaves, tagOf } from '../js/saves.js';
import { mergeBoards } from '../js/board.js';
import { pack, unpack, createTogether } from '../js/net.js';

const assert = (ok, message = 'expected true') => { if (!ok) throw new Error(message); };
const equal = (a, b, message = '') => { const [x, y] = [JSON.stringify(a), JSON.stringify(b)]; if (x !== y) throw new Error(`${message} expected ${y?.slice(0, 200)}, got ${x?.slice(0, 200)}`); };
const must = (r) => { assert(r.ok, r.text); return r; };
/** Waits until something is so, or gives up after two seconds and lets the test say what was wrong. */
const until = async (test) => { for (let i = 0; i < 400 && !test(); i++) await pause(5); };
const pause = (ms = 5) => new Promise((resolve) => { setTimeout(resolve, ms); });
function lab(stage = 3, kit = []) {
  const s = newGame('more');
  Object.assign(s, { stage, money: 50000, rep: 5000, nextIncidentAt: 1e9, nextJobAt: 1e9 });
  for (const id of kit) addHardware(s, id);
  return s;
}
const run = (s, n) => { for (let i = 0; i < n; i++) tick(s); return s; };

// ---- A stand-in for Patch's saves ----
function fakeStore(values = {}) {
  const at = new Map(Object.entries(values));
  const read = new Map();
  return {
    at, down: false,
    async get(key) { if (this.down) throw new Error('unreachable'); read.set(key, at.get(key)); return structuredClone(at.get(key) ?? null); },
    async set(key, value) { if (this.down) throw new Error('unreachable'); if (JSON.stringify(read.get(key)) !== JSON.stringify(at.get(key))) throw Object.assign(new Error('conflict'), { code: 'save_conflict' }); if (value === null) at.delete(key); else at.set(key, structuredClone(value)); read.set(key, at.get(key)); },
  };
}
const fakePatch = ({ player = null, saves = fakeStore(), localSaves = fakeStore() } = {}) => ({ has: () => true, getPlayer: async () => player, saves, localSaves });
function open(patch, disk = new Map()) {
  const saves = createSaves({ names: { save: 'save', aside: 'aside', board: 'board' }, disk: { read: (k) => disk.get(k) ?? null, write: (k, v) => { disk.set(k, v); return true; } }, patch: () => patch, mergeBoards, every: 1, retry: 20, patience: 50 });
  return saves.open().then(() => saves);
}
const runAt = (name, hour) => { const s = newGame(name, { run: name }); s.hour = hour; return exportSave(s); };

// ---- A stand-in for a room ----
function fakeRoom() {
  const seats = [];
  const everyone = () => seats.map((s) => ({ id: s.id, name: s.id }));
  let data = null;
  const seat = (id) => {
    const on = {};
    const me = { id, fire: (t, ...a) => (on[t] ?? []).forEach((f) => f(...a)) };
    me.room = {
      code: 'AB12CD', me: { id }, get players() { return everyone(); }, get host() { return seats[0]?.id; }, get isHost() { return seats[0] === me; }, get data() { return data; },
      on: (t, f) => (on[t] ??= []).push(f), setData: (d) => { data = d; }, stream() {}, invite: async () => ({ copied: true, link: '' }),
      send: (m, { to } = {}) => { const text = JSON.stringify(m); assert(text.length <= 16384, 'a message too big for Patch'); for (const s of seats) if (s !== me && (!to || to === s.id)) queueMicrotask(() => s.fire('message', JSON.parse(text), id)); },
      leave: () => { const was = seats[0]; seats.splice(seats.indexOf(me), 1); for (const s of seats) { s.fire('leave', { id, name: id }); if (was !== seats[0]) s.fire('host', seats[0].id); } },
    };
    seats.push(me);
    for (const s of seats) if (s !== me) s.fire('join', { id, name: id });
    return me.room;
  };
  return { seat };
}
function player(rooms, id, state) {
  const game = { state, paused: true, speed: 1, hasRun: true, settings: {}, changed() {} };
  const patch = { has: () => true, rooms: { create: async () => rooms.seat(id), join: async () => rooms.seat(id), quickMatch: async () => rooms.seat(id) } };
  const together = createTogether({ patch: () => patch, game, tell() {}, changed() {}, arrived() {} });
  return { game, together };
}

const withBackup = (patch, disk = new Map()) => {
  const saves = createSaves({ names: { save: 'save', aside: 'aside', board: 'board', backup: 'backup' }, disk: { read: (k) => disk.get(k) ?? null, write: (k, v) => { disk.set(k, v); return true; } }, patch: () => patch, mergeBoards, every: 1, retry: 20, patience: 50 });
  return saves.open().then(() => saves);
};
export const MORE = {
  'saves: a backup is kept on Patch, follows the account, and deleting is for good': async () => {
    const account = fakeStore({ save: JSON.parse(runAt('one', 9)) });
    const patch = fakePatch({ player: { id: 'p1' }, saves: account });
    const here = await withBackup(patch);
    here.write('backup', here.read('save')); here.write('save', runAt('one', 20));
    await here.flush();
    assert(!here.waiting() && here.info.sentAt > 0);
    equal([account.at.get('backup').hour, account.at.get('save').hour], [9, 20]);
    const there = await withBackup(patch);
    equal(tagOf(there.read('backup')).hour, 9, 'on another device');
    for (const key of ['save', 'aside', 'board', 'backup']) there.write(key, '');
    await there.flush();
    equal([account.at.has('save'), account.at.has('backup')], [false, false]);
    const later = await withBackup(patch); equal([later.read('save'), later.read('backup')], [null, null]);
  },
  'saves: deleted while Patch was not answering, and still deleted afterwards': async () => {
    const account = fakeStore({ save: JSON.parse(runAt('one', 9)), backup: JSON.parse(runAt('one', 3)) });
    const patch = fakePatch({ player: { id: 'p1' }, saves: account });
    const disk = new Map();
    const here = await withBackup(patch, disk);
    account.down = true; here.write('save', ''); here.write('backup', ''); await here.flush();
    account.down = false;
    const again = await withBackup(patch, disk); await again.flush();
    equal([again.read('save'), again.read('backup'), account.at.has('save'), account.at.has('backup')], [null, null, false, false]);
  },
  // ---- Stage 5 ----
  'cluster: three machines make a vote, two do not': () => {
    const s = lab(5, ['switch24', 'r1u', 'r1u', 'r1u']);
    const [a, b, c] = s.hw.filter((x) => x.id === 'r1u');
    must(join(s, a.uid)); must(join(s, b.uid));
    assert(!clusterStatus(s).ok);
    must(join(s, c.uid));
    assert(clusterStatus(s).ok);
    a.status = 'failed';
    assert(clusterStatus(s).ok, 'should survive losing one');
    b.status = 'failed';
    assert(!clusterStatus(s).ok, 'should not survive losing two');
  },
  'cluster: spreads compute and storage across member nodes': () => {
    const s = lab(5, ['switch24', 'node1u', 'node1u', 'node1u']);
    const nodes = s.hw.filter((x) => x.id === 'node1u');
    for (const node of nodes) must(join(s, node.uid));
    must(act.deploy(s, 'notes'));
    must(act.deploy(s, 'dns'));
    for (const [id, def] of services) if (def.gb <= 100) act.deploy(s, id);
    assert(new Set(Object.values(s.services).map((service) => service.host)).size > 1, 'new workloads use multiple cluster nodes');
    assert(new Set(Object.values(s.services).map((service) => service.vol)).size > 1, 'new data uses multiple cluster disks');
    for (const service of Object.values(s.services)) {
      service.host = nodes[0].uid;
      service.vol = nodes[0].uid;
      service.busyUntil = s.hour;
    }
    assert(clusterStatus(s).evening, 'it should see that one computer has everything');
    s.nextIncidentAt = Infinity;
    tick(s);
    assert(new Set(Object.values(s.services).map((service) => service.host)).size > 1, 'compute was shared out');
    assert(Object.values(s.services).every((service) => service.busyWhy !== 'move'), 'nothing stopped for it');
    assert(nodes.every((n) => s.pool.disks.includes(n.uid)), 'the disks came with the computers');
    for (let i = 0; i < 5; i++) tick(s);
    for (let i = 0; i < 20; i++) tick(s);
    assert(new Set(Object.values(s.services).flatMap((x) => [x.vol, x.copy])).size >= 3, 'storage was shared out');
    assert(Object.entries(s.services).every(([id, x]) => id === 'backup' || (x.copy && x.copy !== x.vol)), 'everything is kept twice');
    assert(!clusterStatus(s).evening, 'and then it settles');
    equal(clusterStatus(s).storage.cap, nodes.length * hardware.get('node1u').gb);
  },
  'ports: being short of them never stops you buying or fitting a switch': () => {
    const s = lab(5, ['switch24', ...Array(16).fill('node1u')]);
    must(joinAll(s));
    s.money = 1e5;
    const { used, total } = portStatus(s);
    assert(used > total, `${used} of ${total} should be too many`);
    for (const def of hardware.values()) {
      const why = act.whyNotOrder(s, def.id) ?? '';
      assert(/network port/.test(why) === Boolean(def.ports) || /Not available|enough|No room/.test(why), `${def.name}: ${why}`);
    }
    must(act.order(s, 'switch16'));
  },
  'cluster: idle computers that join take their share at once, and leave with their disks': () => {
    const s = lab(5, ['switch24', ...Array(10).fill('node1u')]);
    const nodes = s.hw.filter((x) => x.id === 'node1u');
    for (const node of nodes.slice(0, 3)) must(join(s, node.uid));
    for (const id of [...services.keys()]) act.deploy(s, id);
    const list = Object.values(s.services);
    list.forEach((x, i) => { x.busyUntil = 0; x.busyWhy = null; x.host = nodes[i % 3].uid; });
    s.nextIncidentAt = Infinity;
    const worst = () => Math.max(...clusterStatus(s).nodes.map((n) => n.cpu / n.def.cpu));
    const before = worst();
    equal(clusterStatus(s).able.length, 7);
    must(joinAll(s));
    equal(s.nodes.length, 10);
    const [home, count] = [list[0], list.length];
    for (let i = 0; i < 12; i++) tick(s);
    assert(count > 9, 'enough services to mean something');
    assert(worst() < before * 0.7, `busiest went from ${before} to ${worst()}`);
    assert(clusterStatus(s).nodes.every((n) => n.ram <= n.def.ram), 'memory still fits');
    must(leave(s, home.host));
    assert(!s.nodes.includes(home.host) && !s.pool.disks.includes(home.host));
  },
  'pool: keeps everything twice, evens out, and does not notice a dead disk': () => {
    const s = lab(5, ['switch24', 'r1u', 'node1u', 'node1u', 'node1u', 'node1u']);
    const disks = s.hw.filter((x) => x.id === 'node1u');
    for (const id of ['notes', 'dns', 'wiki', 'backup'].filter((x) => services.has(x))) act.deploy(s, id);
    const mine = Object.keys(s.services).filter((id) => id !== 'backup');
    assert(mine.length > 1);
    for (const x of Object.values(s.services)) { x.busyUntil = 0; x.busyWhy = null; x.vol = disks[3].uid; x.copy = null; x.host = s.hw.find((h) => h.id === 'r1u').uid; }
    s.nextIncidentAt = Infinity;
    must(joinPool(s, disks[0].uid)); must(joinPool(s, disks[1].uid));
    assert(!gatherPool(s).ok, 'two disks are not a pool');
    must(joinPool(s, disks[2].uid));
    must(gatherPool(s));
    for (let i = 0; i < 6; i++) runPool(s);
    const { twice, inside, outside, usable } = poolStatus(s);
    equal([twice, inside, outside], [mine.length, mine.length, 0]);
    equal(usable, hardware.get('node1u').gb * 1.5);
    for (const id of mine) assert(s.services[id].vol !== s.services[id].copy, 'two copies on one disk');
    if (s.services.backup) equal(s.services.backup.vol, disks[3].uid, 'backups stay put');
    // Saved and loaded, it is the same pool.
    equal(importSave(exportSave(s)).pool, s.pool);
    const dead = disks.find((x) => x.uid === s.services[mine[0]].vol);
    dead.status = 'failed';
    const info = derive(s).services[mine[0]];
    assert(!/dead/.test(info.reason), `it stopped: ${info.reason}`);
    runPool(s);
    for (const id of mine) assert(s.services[id].vol !== dead.uid, 'data still lives on the dead disk');
    assert(s.services[mine[0]].vol !== dead.uid);
    disks.filter((x) => x !== dead)[0].status = 'failed';
    assert(!poolStatus(s).ok, 'losing two of three stops it');
  },
  'smart: jobs go off, do it and finish, and everything has something to do': () => {
    const s = lab(4, ['switch24', 'r1u']);
    s.nextIncidentAt = Infinity;
    for (const id of smartThings.keys()) { s.smart[id] = false; assert(ACTS.has(id), id); }
    for (const id of JOBS.keys()) assert(ACTS.get(id).kind === 'run' && !startsOn(id), id);
    s.services.homeauto = undefined; delete s.services.homeauto;
    s.smart['gr-mower'] = false;
    const d = { ...derive(s) };
    const sure = { ...d, smart: { ...d.smart, works: true, radios: new Set(Object.keys(PROTOCOLS)) } };
    const reach = whySilent(s, sure, 'gr-mower');
    if (!reach) must(flick(s, 'gr-mower', sure));
    else { s.smart['gr-mower'] = true; s.chores['gr-mower'] = s.hour + JOBS.get('gr-mower').hours; }
    assert(/Out mowing, 3 hours left/.test(upTo(s, smartThings.get('gr-mower'))), upTo(s, smartThings.get('gr-mower')));
    equal(importSave(exportSave(s)).chores, s.chores);
    s.hour += 3;
    runChores(s);
    equal([s.smart['gr-mower'], s.chores], [false, {}]);
    assert(s.log.at(-1).text.startsWith('Robot Mower: The lawn is mown'));
    s.smart['gr-mower'] = true;
    equal(importSave(exportSave(s)).smart['gr-mower'], false, 'an old save does not mow for ever');
  },
  'pool: a disk can leave without taking anything with it': () => {
    const s = lab(5, ['switch24', 'node1u', 'node1u', 'node1u', 'node1u']);
    must(act.deploy(s, 'notes'));
    s.services.notes.busyUntil = 0;
    must(poolAll(s));
    gatherPool(s);
    for (let i = 0; i < 4; i++) runPool(s);
    const { vol, copy } = s.services.notes;
    must(leavePool(s, vol));
    equal(s.services.notes.vol, copy);
    runPool(s);
    assert(s.services.notes.copy && s.services.notes.copy !== vol, 'a new second copy is made in the pool');
  },
  'generator: needs fuel, starts, and burns it while the mains is off': () => {
    const s = lab(5, ['r1u', 'generator']);
    assert(!startGenerator(s).ok, 'started on nothing');
    s.generator.fuel = 20;
    s.generator.ranAt = s.hour;
    for (let i = 0; i < 40 && !s.generator.on; i++) startGenerator(s);
    assert(generatorRunning(s));
    s.powerOutUntil = s.hour + 10;
    assert(derive(s).power.on, 'the lab should be on');
    run(s, 4);
    assert(s.generator.fuel < 20, 'it should use fuel');
  },
  'solar: panels cut the bill': () => {
    const dark = lab(5, ['r1u']);
    const lit = lab(5, ['r1u', 'solar', 'solar', 'solar']);
    dark.hour = lit.hour = 24 * 120;
    run(dark, 72); run(lit, 72);
    assert(lit.stats.solarKwh > 0 && dark.stats.solarKwh === 0);
  },
  // ---- The rules ----
  'household: one person unplugging something is not everybody': () => {
    const s = lab();
    s.people.pat = 20;
    const before = { ...s.people };
    must(talk(s, 'pat'));
    assert(s.people.pat > before.pat);
    equal(s.people.sam, before.sam);
    assert(!talk(s, 'pat').ok, 'not twice in a row');
  },
  'documentation: debt makes incidents arrive as ???, and writing it down clears them': () => {
    const s = lab();
    s.debt = 0;
    assert(!isMystery(s));
    s.debt = 100;
    let inc;
    for (let i = 0; i < 40 && !inc?.unclear; i++) { s.active = []; inc = startIncident(s, 'hum'); }
    assert(inc.unclear);
    must(workOut(s, inc.uid));
    assert(!inc.unclear);
    writeUp(s);
    equal(s.debt, 55);
  },
  'change windows: 3am and Friday are booked for the right time': () => {
    const s = lab(3);
    s.hour = 24 * 30 + 10;
    equal(windowAt(s, 'night') % 24, 3);
    const friday = windowAt(s, 'friday');
    equal([Math.floor(friday / 24) % 7, friday % 24], [4, 19]);
    makeChange(s, 'spur', 'night');
    assert(!s.upgrades.includes('spur'));
    s.hour = windowAt(s, 'night');
    runChanges(s);
    assert(s.upgrades.includes('spur') && s.stats.nights === 1);
  },
  'the drawer: never has the cable until you have bought one': () => {
    const s = lab();
    startIncident(s, 'cable-needed');
    for (let i = 0; i < 25; i++) { s.drawer.at = 0; must(rummage(s)); }
    equal(s.drawer.found, 0);
    s.active = [];
    s.flags['bought-cable'] = 1;
    s.drawer.at = 0;
    must(rummage(s));
    equal(s.drawer.found, 1);
  },
  'security: patches go stale, and patching brings them back': () => {
    const s = lab();
    run(s, 24 * 30);
    assert(s.patch < 80, `still ${s.patch}`);
    must(patchAll(s));
    equal(s.patch, 100);
  },
  'automation: more of it means more ways to be wrong at once': () => {
    const s = lab(4, ['tower', 'nas4']);
    equal(oopsChance(s), 0);
    must(automate(s, 'dust'));
    const one = oopsChance(s);
    must(automate(s, 'patch'));
    assert(one > 0 && oopsChance(s) > one);
  },
  'friends: pay, and then telephone': () => {
    const s = lab(4, ['tower', 'nas4']);
    for (const x of ['blog', 'bot', 'files', 'startpage']) must(act.deploy(s, x));
    run(s, 20);
    const before = derive(s).income;
    const id = ['mum', 'dave', 'auntie', 'choir'].find((x) => hostFriend(s, x).ok);
    assert(id, 'nobody wanted hosting');
    assert(derive(s).income >= before);
    for (let i = 0; i < 24 * 60 && !s.calls.length; i++) tick(s);
    assert(s.calls.length, 'nobody rang in two months');
    must(answer(s, s.calls[0].uid, 'help'));
  },
  'weather: the same seed has the same weather, and a year has some of each': () => {
    const s = lab();
    const year = Array.from({ length: 360 * 3 }, (_, d) => weatherAt(s, d * 24));
    equal(year.slice(0, 50), Array.from({ length: 50 }, (_, d) => weatherAt(lab(), d * 24)));
    equal([...new Set(year)].sort(), ['fair', 'frost', 'heatwave', 'rain', 'storm']);
  },
  // ---- The smart home ----
  'smart: every thing speaks one protocol, and there is hardware for each': () => {
    const listed = Object.values(SPEAKS).flat();
    equal(listed.filter((id) => !smartThings.has(id)), []);
    equal(listed.length, new Set(listed).size, 'one protocol each');
    const s = lab(4, ['hagreen', 'zbt2', 'zbt2', 'zwa2', 'aux2']);
    equal(Object.keys(PROTOCOLS).filter((p) => !radios(s).has(p)), []);
    s.money = 1e6;
    for (const id of smartThings.keys()) must(convert(s, id));
    equal(derive(s).smart.lost, 0);
    for (const [id, on] of Object.entries(s.smart)) {
      must(flick(s, id, derive(s)));
      equal(s.smart[id], !on, `${id} is controllable`);
    }
  },
  'smart: one stick does Zigbee, and a second does Thread': () => {
    const s = lab(3, ['hagreen']);
    equal([...radios(s)], ['wifi']);
    addHardware(s, 'zbt2');
    equal([radios(s).has('zigbee'), radios(s).has('thread')], [true, false]);
    addHardware(s, 'zbt2');
    assert(radios(s).has('thread'));
  },
  'smart: no radio, no conversion, and losing the radio loses the thing': () => {
    const s = lab(3, ['hagreen']);
    const id = [...smartThings.keys()].find((x) => protocolOf(x) === 'zigbee');
    assert(/Zigbee/.test(whyNotConvert(s, id)));
    addHardware(s, 'zbt2');
    must(convert(s, id));
    must(flick(s, id, derive(s)));
    s.hw.find((h) => h.id === 'zbt2').status = 'failed';
    assert(whySilent(s, derive(s), id));
    equal(derive(s).smart.lost, 1);
    assert(!flick(s, id, derive(s)).ok);
  },
  'smart: a hub of its own keeps the lights on when the lab is dead': () => {
    const s = lab(3, ['hagreen']);
    const id = [...smartThings.keys()].find((x) => protocolOf(x) === 'wifi');
    must(convert(s, id));
    for (const h of s.hw) if (hardware.get(h.id).cpu) h.status = 'failed';
    equal(whySilent(s, derive(s), id), null);
  },
  'save: every kind of new state survives, and nonsense does not': () => {
    const s = lab(5, ['hagreen', 'zbt2', 'generator', 'r1u']);
    s.money = 9e5;
    for (const id of [...smartThings.keys()].slice(0, 20)) convert(s, id);
    Object.assign(s, { debt: 33, patch: 44, kettle: 55, window: 'night' });
    s.generator.fuel = 12;
    const text = exportSave(s);
    equal(exportSave(importSave(text)), text);
    const bad = importSave(JSON.stringify({ ...s, smart: { constructor: true, nope: true }, window: 'toString', front: '__proto__', people: 7, calls: 'x', nodes: [null, 'a'] }));
    equal([bad.smart, bad.window, bad.front, bad.nodes], [{}, 'day', 'open', []]);
    run(bad, 48);
  },
  // ---- The command line ----
  'terminal: every incident in the logs can be mended by what the logs suggest': () => {
    for (const id of [...Object.keys(CLUES), ...Object.keys(BY_HAND)]) assert(incidents.has(id), `no incident called ${id}`);
    for (const [id, clue] of Object.entries(CLUES)) {
      const s = lab(5, ['tower', 'nas4', 'switch16']);
      must(act.deploy(s, 'blog'));
      run(s, 12);
      const { target } = incidents.get(id);
      const inc = startIncident(s, id, target ? (target.service ? 'blog' : s.hw.at(-2).uid) : null);
      s.powerOutUntil = 0; // some of them turn the lights off as well
      const seen = runLine(s, derive(s), newSession(), 'journalctl -xe').out.join('\n');
      assert(inc.unclear || seen.includes(clue.says[0].replaceAll('{unit}', typeof inc.target === 'string' ? inc.target : '')) || clue.says[0].includes('{unit}'), `${id}: not in the log`);
      const result = runLine(s, derive(s), newSession(), `sudo ${clue.eg}`);
      equal(result.fixed, id, `typed "${clue.eg}":`);
      assert(inc.fixUntil !== null && s.stats.typed === 1);
    }
  },
  'terminal: some things need sudo, and !! remembers': () => {
    const s = lab();
    startIncident(s, 'it-was-dns');
    const term = newSession();
    assert(/Permission denied/.test(runLine(s, derive(s), term, 'systemctl restart named').out.join()));
    equal(runLine(s, derive(s), term, 'sudo !!').fixed, 'it-was-dns');
  },
  'terminal: nothing typed can break it': () => {
    const s = lab(4, ['tower', 'nas4', 'hagreen']);
    must(act.deploy(s, 'blog'));
    const term = newSession();
    const lines = ['', ' ', '|', '| |', 'cat', 'cat ..', 'cat /', 'cd ../../../..', 'cd', 'ls -la /nope', 'grep', 'grep "', 'ls | grep x | wc', 'constructor', 'toString', '__proto__', 'cat __proto__', 'systemctl status constructor', 'ssh constructor', 'docker restart', 'ha light on', 'ha light on zzz', 'man constructor', 'head -n', 'tail -99999 /var/log/syslog', 'sudo', 'sudo sudo', '!!', 'vim', ':q', ':q!', 'exit', 'ip', 'dig', 'ping', 'rm -rf /', 'x'.repeat(5000), 'top | head -2', 'sudo reboot'];
    for (const line of lines) { const { out } = runLine(s, derive(s), term, line); assert(Array.isArray(out) && out.every((x) => typeof x === 'string'), `"${line.slice(0, 40)}" printed ${JSON.stringify(out)}`); }
    for (const line of [...lines, 'sys', 'systemctl ', 'cat /e', 'ssh ']) assert(typeof complete(s, derive(s), newSession(), line).line === 'string');
    equal(complete(s, derive(s), newSession(), 'journ').line, 'journalctl ');
  },
  // ---- Patch keeps the saves ----
  'saves: a guest\'s run is kept by Patch in this browser': async () => {
    const localSaves = fakeStore();
    const saves = await open(fakePatch({ localSaves }));
    equal(saves.info.where, 'guest');
    saves.write('save', runAt('one', 5));
    await saves.flush();
    equal(localSaves.at.get('save').hour, 5);
  },
  'saves: signing in brings the guest\'s run along, and clears the old copy': async () => {
    const localSaves = fakeStore({ save: JSON.parse(runAt('one', 9)) });
    const account = fakeStore();
    const saves = await open(fakePatch({ player: { id: 'p1' }, saves: account, localSaves }));
    equal([saves.info.where, tagOf(saves.read('save')).hour, account.at.get('save').hour, localSaves.at.has('save')], ['account', 9, 9, false]);
  },
  'saves: once Patch has a run, nobody is asked. Patch\'s is played, and another one is put aside if there is room': async () => {
    const before = (extra = {}) => fakeStore({ save: JSON.parse(runAt('theirs', 50)), ...extra });
    const account = before();
    const localSaves = fakeStore({ save: JSON.parse(runAt('guest', 7)) });
    const saves = await open(fakePatch({ player: { id: 'p1' }, saves: account, localSaves }));
    await saves.flush();
    equal([tagOf(saves.read('save')).run, account.at.get('save').hour, account.at.get('aside').run, localSaves.at.has('save'), 'clash' in saves.info], ['theirs', 50, 'guest', false, false]);
    const full = before({ aside: JSON.parse(runAt('older', 3)) });
    const again = await open(fakePatch({ player: { id: 'p1' }, saves: full }), new Map([['save', runAt('mine', 7)]]));
    await again.flush();
    equal([tagOf(again.read('save')).run, full.at.get('aside').run], ['theirs', 'older']);
  },
  'saves: everything deleted, a new run started, and the page closed halfway through saving it': async () => {
    const account = fakeStore({ save: JSON.parse(runAt('old', 90)), aside: JSON.parse(runAt('older', 3)) });
    const disk = new Map();
    const patch = fakePatch({ player: { id: 'p1' }, saves: account, localSaves: fakeStore() });
    const here = await open(patch, disk);
    await here.clear();
    equal([account.at.has('save'), account.at.has('aside')], [false, false]);
    here.write('save', runAt('new', 1)); await here.flush();
    // It reaches Patch, and the page goes before the answer comes back.
    const { set } = account; account.set = async function (...a) { await set.apply(this, a); return new Promise(() => {}); };
    here.write('save', runAt('new', 2)); here.flush(); await pause(5);
    here.write('save', runAt('new', 1)); // a little behind, as after restoring a backup
    account.set = set;
    const closed = new Map(disk);
    const back = await open(patch, closed); await back.flush();
    equal([tagOf(back.read('save')), back.read('aside'), account.at.get('save').hour], [{ run: 'new', hour: 1 }, null, 1]);
  },
  'saves: a tab left open cannot bring back a run that was deleted, or write over one played further': async () => {
    for (const how of ['deleted', 'further', 'other']) {
      const account = fakeStore({ save: JSON.parse(runAt('one', 9)) });
      // Each tab remembers for itself what it last read.
      const seenBy = () => { const read = new Map(); return { get: async (k) => { read.set(k, JSON.stringify(account.at.get(k))); return structuredClone(account.at.get(k) ?? null); }, set: async (k, v) => { if (read.get(k) !== JSON.stringify(account.at.get(k))) throw Object.assign(new Error('conflict'), { code: 'save_conflict' }); if (v === null) account.at.delete(k); else account.at.set(k, structuredClone(v)); read.set(k, JSON.stringify(account.at.get(k))); } }; };
      const told = [];
      const names = { save: 'save', aside: 'aside', board: 'board' };
      const tab = async (note) => { const disk = new Map(); const saves = createSaves({ names, disk: { read: (k) => disk.get(k) ?? null, write: (k, v) => { disk.set(k, v); return true; } }, patch: () => fakePatch({ player: { id: 'p1' }, saves: seenBy() }), mergeBoards, every: 1, retry: 20, patience: 50, onReplaced: note }); await saves.open(); return saves; };
      const left = await tab((text) => told.push(tagOf(text)));
      const used = await tab(() => {});
      if (how === 'deleted') await used.clear(); else { used.write('save', runAt(how === 'other' ? 'two' : 'one', 40)); await used.flush(); }
      left.write('save', runAt('one', 10)); await left.flush(); await left.flush();
      const want = { deleted: null, further: { run: 'one', hour: 40 }, other: { run: 'two', hour: 40 } }[how];
      equal([told, tagOf(left.read('save')), account.at.get('save')?.run ?? null], [[want], want, want?.run ?? null], how);
    }
  },
  'saves: when Patch stops answering, nothing is lost, and it catches up': async () => {
    const localSaves = fakeStore();
    const disk = new Map();
    const saves = await open(fakePatch({ localSaves }), disk);
    localSaves.down = true;
    saves.write('save', runAt('one', 5));
    await saves.flush();
    assert(saves.info.trouble);
    const again = await open(fakePatch({ localSaves }), disk);
    equal(tagOf(again.read('save')).hour, 5, 'kept on this computer:');
    localSaves.down = false;
    await pause(60);
    await saves.flush();
    equal([saves.info.trouble, localSaves.at.get('save').hour], [null, 5]);
  },
  // ---- Playing together ----
  'together: the state packs small, and comes back the same': async () => {
    const text = exportSave(run(lab(4, ['tower', 'nas4', 'r1u']), 400));
    const packed = await pack(text);
    equal(await unpack(packed), text);
    assert(packed.length < text.length * 0.7, `${packed.length} of ${text.length}`);
  },
  'together: nobody can ask for something that is not an action': () => {
    const s = lab();
    const before = exportSave(s);
    for (const [name, args] of [['constructor', []], ['__proto__', []], ['nope', []], ['order', 'pi'], ['order', [{ a: { b: 1 } }]], ['order', ['x'.repeat(999)]], ['order', [1, 2, 3, 4, 5]], ['move', [NaN]]]) assert(!perform(s, name, args).ok, name);
    equal(exportSave(s), before);
    for (const name of Object.keys(OPS)) { try { perform(s, name, ['constructor', -1, null]); } catch { /* Refused loudly. The host catches it. */ } }
    run(importSave(exportSave(s)), 24);
  },
  'together: everybody has their own hands': () => {
    const s = lab();
    for (const uid of [901, 902]) s.parcels.push({ uid, kind: 'hw', id: 'pi', where: 'garage', at: 1e9, x: 0, z: 0, ready: false });
    must(perform(s, 'pickUp', [901]));
    assert(!perform(s, 'pickUp', [901], 'b').ok, 'took it out of their hands');
    must(perform(s, 'pickUp', [902], 'b'));
    equal([carried(s).uid, actAs('b', () => carried(s).uid)], [901, 902]);
    equal(importSave(exportSave(s)).parcels.map((p) => p.where), ['carried', 'carried']);
    assert(letGo(s, ['']));
    equal(s.parcels.map((p) => p.where), ['carried', 'garage']);
  },
  'together: a visitor sees the lab, changes it, and takes over the clock': async () => {
    const rooms = fakeRoom();
    const a = player(rooms, 'a', lab(3, ['tower', 'nas4']));
    const b = player(rooms, 'b', newGame('theirs'));
    await a.together.open();
    await b.together.join('ab12cd');
    await until(() => b.game.state.seed === 'more');
    equal([b.game.state.seed, b.together.visiting(), a.together.info.host, b.together.following()], ['more', true, true, true]);
    must(b.together.act('order', ['pi']));
    await until(() => a.game.state.parcels.length && exportSave(b.game.state) === exportSave(a.game.state));
    equal(a.game.state.parcels.map((p) => p.id), ['pi'], 'the host should have the order:');
    equal(exportSave(b.game.state), exportSave(a.game.state), 'both the same:');
    a.game.state.parcels[0].where = 'garage';
    must(a.together.act('pickUp', [a.game.state.parcels[0].uid]));
    a.together.pace();
    await until(() => b.game.state.parcels[0]?.where === 'carried');
    a.together.leave();
    await until(() => b.together.info.host);
    equal([b.together.info.host, b.game.state.parcels[0].where, a.together.info.on], [true, 'garage', false], 'the clock moves over, and what was held is put down:');
  },
  'together: a visitor can go round to see a neighbour, say yes, and line up a lesson': async () => {
    const rooms = fakeRoom();
    const s = lab(6, ['tower', 'nas4', 'streetcab']);
    s.ring.dug = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]; s.isp.customers = 24; s.rep = 5000; s.sanity = 90;
    s.neighbours.stories = { freya: { told: 1, next: 0 } };
    const a = player(rooms, 'a', s);
    const b = player(rooms, 'b', newGame('theirs'));
    await a.together.open();
    await b.together.join('ab12cd');
    await until(() => b.game.state.seed === 'more');
    const same = () => exportSave(b.game.state) === exportSave(a.game.state);
    must(b.together.act('visit', ['freya']));
    await until(() => a.game.state.neighbours.offer === 'freya' && same());
    must(b.together.act('answerFavour', [true]));
    await until(() => a.game.state.neighbours.favour?.id === 'freya' && same());
    for (const id of ['l-vim', 'l-note']) must(b.together.act('upgrade', [id]));
    await until(() => a.game.state.studyNext.length === 1 && same());
    must(a.together.act('unqueue', ['l-note']));
    a.together.pace();
    await until(() => b.game.state.studyNext.length === 0 && same());
    equal([a.game.state.study.id, b.game.state.neighbours.favour.id], ['l-vim', 'freya']);
  },
  'together: quick match joins an existing lab without taking its ownership': async () => {
    const rooms = fakeRoom();
    const a = player(rooms, 'a', lab());
    const b = player(rooms, 'b', newGame('theirs'));
    await a.together.open();
    await b.together.quickMatch();
    await until(() => b.game.state.seed === 'more');
    equal([a.together.info.owner, a.together.info.host, b.together.info.owner, b.together.info.host], [true, true, false, false]);
    equal(b.game.state.seed, 'more');
  },
  'together: quick match can open a fresh room, but needs a running lab': async () => {
    const rooms = fakeRoom();
    const host = player(rooms, 'host', lab());
    await host.together.quickMatch();
    equal([host.together.info.on, host.together.info.owner, host.together.info.host, host.together.info.code], [true, true, true, 'AB12CD']);
    const newPlayer = player(rooms, 'new', newGame('not-started'));
    newPlayer.game.hasRun = false;
    await newPlayer.together.quickMatch();
    equal([newPlayer.together.info.on, newPlayer.together.info.trouble], [false, 'Start or continue a lab before looking for a group.']);
  },
  'services: the catalogue and the smart home do not share ids': () => equal([...services.keys()].filter((id) => smartThings.has(id)), []),
  'migrate: several at once, and two full machines can swap': () => {
    const s = lab(3, ['tower', 'nas4']);
    const hosts = layoutOf(s, 'host');
    const [a, b] = [hosts[0], hosts.at(-1)];
    assert(a.uid !== b.uid, 'needs two computers');
    const ids = ['notes', 'startpage', 'blog'];
    s.services = {};
    for (const id of ids) s.services[id] = { host: a.uid, vol: s.hw.find((x) => (hardware.get(x.id).gb ?? 0) > 100).uid, busyUntil: 0, busyWhy: null, downUntil: 0, copy: null };
    const plan = Object.fromEntries(ids.map((id) => [id, b.uid]));
    const after = layoutOf(s, 'host', plan);
    equal([after.find((x) => x.uid === a.uid).ids, after.find((x) => x.uid === b.uid).ids], [[], ids]);
    must(migrate(s, 'host', plan));
    equal(ids.map((id) => [s.services[id].host, s.services[id].busyUntil]), ids.map(() => [b.uid, s.hour + 3]));
    equal(layoutOf(s, 'host').map((x) => [x.used, x.cpu]), after.map((x) => [x.used, x.cpu]), 'the preview should be what happened:');
    assert(!migrate(s, 'host', { notes: a.uid }).ok, 'it is still moving');
    run(importSave(exportSave(s)), 12);
  },
  'migrate: all or nothing, and nonsense is refused': () => {
    const s = lab(3, ['tower', 'nas4']);
    const small = [...layoutOf(s, 'host')].sort((x, y) => x.size - y.size)[0];
    const big = [...layoutOf(s, 'host')].sort((x, y) => y.size - x.size)[0];
    const disk = s.hw.find((x) => (hardware.get(x.id).gb ?? 0) > 100).uid;
    s.services = {};
    const ids = [...services.values()].filter((x) => !x.gpu).sort((x, y) => y.ram - x.ram).slice(0, 12).map((x) => x.id);
    for (const id of ids) s.services[id] = { host: big.uid, vol: disk, busyUntil: 0, busyWhy: null, downUntil: 0, copy: null };
    const before = JSON.stringify(s);
    const all = Object.fromEntries(ids.map((id) => [id, small.uid]));
    assert(migrate(s, 'host', all).text.startsWith('No room'), 'it should not fit');
    for (const [kind, plan] of [['host', {}], ['host', null], ['host', 'x'], ['toString', all], ['host', { nope: big.uid }], ['host', JSON.parse('{"__proto__":1}')], ['host', { [ids[0]]: 99999 }], ['host', { [ids[0]]: big.uid }], ['vol', { [ids[0]]: null }]]) assert(!perform(s, 'migrate', [kind, plan]).ok, `${kind} ${JSON.stringify(plan)}`);
    equal(JSON.stringify(s), before);
    const { plan, left } = emptyPlan(s, 'host', {}, big.uid);
    equal(Object.keys(plan).length + left.length, ids.length);
    if (Object.keys(plan).length) must(migrate(s, 'host', plan));
    assert(layoutOf(s, 'host').every((x) => x.uid === big.uid || !x.over));
  },
};
