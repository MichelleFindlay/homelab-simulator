// Simulation tests. Run by tests/run.mjs in Node and tests/index.html in a browser.
import { BALANCE } from '../js/data/balance.js';
import { validateContent, incidents, services, hardware } from '../js/engine/content.js';
import { newGame, addHardware } from '../js/engine/state.js';
import { tick } from '../js/engine/sim.js';
import { derive, uptime } from '../js/engine/derive.js';
import * as act from '../js/engine/actions.js';
import { startIncident, isBlocked, eligible, scheduleNext } from '../js/engine/incidents.js';
import { exportSave, importSave } from '../js/engine/save.js';
import { effectiveLatency, resolveWan, singlePointsOfFailure } from '../js/engine/network.js';
import { ispIncome, runIsp } from '../js/engine/isp.js';
import { batteryWh, deviceWatts, monthlyPowerCost, runtimeHours, tripChance } from '../js/engine/power.js';
import { backupStatus, failureChance } from '../js/engine/storage.js';
import { cascade } from '../js/engine/services.js';
import { LINKS } from '../js/data/links.js';
import { nextBox, stick } from '../js/ui/gamepad.js';
import { ROUTER_U, packLab, packShelf } from '../js/engine/shelf.js';
import { STAGES } from '../js/data/stages.js';
import { postMortem, postMortemText } from '../js/engine/postmortem.js';
import { applyEffects } from '../js/engine/effects.js';
import { bagSpace, carried, jobFee, pickUp, putDown, putOnBench, recycle, recycleAll, sendParcel, spacesUsed, store, takeCardboard, whyNotStore } from '../js/engine/parcels.js';
import { characters, jobs, upgrades, lastStage } from '../js/engine/content.js';
import { scoreOf, scoreParts } from '../js/engine/score.js';
import { readBoard, recordRun } from '../js/board.js';
import { autoplay } from './bot.js';
import { MORE } from './more.js';
import { LATER } from './later.js';
import { GUIDE } from './guide.js';
import { MOVES } from './motion.js';
import { TIME } from './time.js';
import { AIR } from './air.js';
import { STREET_TESTS } from './street.js';
import { CAR } from './car.js';
import { perform } from '../js/engine/ops.js';
import { atticCapacity, atticConditions, whyNotEnterAttic } from '../js/engine/attic.js';
import { isLocalDevHost, unlockAllFeatures, unlockToStage } from '../js/engine/devtools.js';
import { racksOf } from '../js/engine/shelf.js';
import { effectFacts } from '../js/ui/panels.js';

const assert = (ok, message = 'expected true') => { if (!ok) throw new Error(message); };
const equal = (a, b, message = '') => {
  const [x, y] = [JSON.stringify(a), JSON.stringify(b)];
  if (x !== y) throw new Error(`${message} expected ${y?.slice(0, 200)}, got ${x?.slice(0, 200)}`);
};
const near = (a, b, tolerance, message = '') => assert(Math.abs(a - b) <= tolerance, `${message} expected about ${b}, got ${a}`);
const run = (state, hours) => { for (let i = 0; i < hours; i++) tick(state); return state; };
const must = (result) => { assert(result.ok, result.text); return result; };
const quiet = (state) => { state.nextIncidentAt = Infinity; state.nextJobAt = Infinity; return state; };

/** A stage 3 lab with plenty of everything and no random incidents. */
function bigLab(seed = 'test') {
  const s = quiet(newGame(seed));
  s.stage = 3;
  s.money = 100000;
  s.rep = 1000;
  for (const id of ['switch16', 'tower', 'nas4']) must(buy(s, id));
  must(act.upgrade(s, 'spur'));
  return s;
}
function deployAll(s, ids) {
  for (const id of ids) must(act.deploy(s, id));
  return run(s, 40);
}
/** Stage 4, with a UPS and a little load. */
function rackLab(seed = 'rack') {
  const s = bigLab(seed);
  s.stage = 4;
  for (const id of ['r1u', 'ups2u']) must(buy(s, id));
  return s;
}
const upsOf = (s) => s.hw.find((h) => h.id === 'ups2u');
/** Orders something, waits for no van, and fits it. */
function buy(s, id) {
  const result = act.order(s, id);
  if (!result.ok) return result;
  return arrive(s);
}
function getUpgrade(s, id) {
  const result = act.upgrade(s, id);
  return result.ok && s.parcels.length ? arrive(s) : result;
}
function arrive(s) {
  const parcel = s.parcels.at(-1);
  parcel.where = 'drive';
  return act.bringIn(s, parcel.uid);
}
const statusOf = (s, id) => derive(s).services[id].status;

export const TESTS = {
  'content: data files are consistent': () => equal(validateContent(), []),
  'dev tools: localhost gates the panel and unlocks all test features': () => {
    assert(isLocalDevHost('localhost') && isLocalDevHost('127.0.0.1') && isLocalDevHost('[::1]'));
    assert(!isLocalDevHost('example.com'));
    const s = newGame('dev-tools');
    unlockToStage(s, 3);
    equal([s.stage, s.money >= 100000, s.rep >= 100000], [3, true, true]);
    unlockAllFeatures(s);
    equal(s.stage, STAGES.length);
    equal(racksOf(s), [STAGES.at(-1).rackU, STAGES.at(-1).rackU, STAGES.at(-1).rackU, STAGES.at(-1).rackU], 'middle racks are full height');
    for (const upgrade of upgrades.values()) effectFacts(upgrade.effects);
    assert(s.upgrades.includes('ispLicence') && s.attic.upgrades.includes('ladder'));
    equal(s.links, ['lease-a', 'lease-b']);
  },
  'content: at least 15 incidents, all with three choices': () => {
    assert(incidents.size >= 15);
    for (const i of incidents.values()) assert(i.fix && i.bodge && i.ignore, i.id);
  },
  'content: every stage goal can be met with the services on offer': () => {
    for (const stage of STAGES) {
      const count = [...services.values()].filter((x) => x.stage <= stage.n).length;
      assert(count >= stage.goal.services, stage.name);
    }
  },

  'rng: same seed and actions give the same run': () => {
    equal(exportSave(autoplay('repeat', 6000).state), exportSave(autoplay('repeat', 6000).state));
  },
  'rng: different seeds differ': () => assert(exportSave(autoplay('a', 2000).state) !== exportSave(autoplay('b', 2000).state)),
  'derive never changes the state': () => {
    const { state } = autoplay('pure', 2500);
    const before = exportSave(state);
    derive(state); act.goalProgress(state); act.whyNotOrder(state, 'nas4');
    equal(exportSave(state), before);
  },

  'power: device draw runs from idle to flat out': () => {
    equal([deviceWatts({ watts: [10, 30] }, 0), deviceWatts({ watts: [10, 30] }, 0.5), deviceWatts({ watts: [10, 30] }, 4)], [10, 20, 30]);
  },
  'power: 100 W for a month costs 72 units': () => near(monthlyPowerCost(100), 72 * BALANCE.pricePerKwh, 1e-9),
  'power: circuits only trip when overloaded': () => {
    equal(tripChance(1), 0);
    assert(tripChance(1.2) > 0 && tripChance(2) > tripChance(1.2));
    const s = quiet(newGame('trip'));
    s.money = 500;
    must(buy(s, 'pi')); must(buy(s, 'pi'));
    assert(derive(s).power.ratio > 1, 'three boards overload the charger');
    run(s, 400);
    assert(s.seen.trip, 'it tripped');
  },
  'power: an outage takes everything down, then it returns': () => {
    const s = deployAll(bigLab(), ['adblock', 'blog']);
    applyEffects(s, { powerOut: 5 });
    equal([statusOf(s, 'adblock'), statusOf(s, 'blog')], ['down', 'down']);
    run(s, 5);
    equal([statusOf(s, 'adblock'), statusOf(s, 'blog')], ['up', 'up']);
  },

  'ups: runtime is energy over load': () => {
    near(runtimeHours(1000, 450), 2, 1e-9);
    near(runtimeHours(1000, 900), 1, 1e-9);
    equal(runtimeHours(1000, 0), Infinity);
  },
  'ups: carries the lab for its runtime, then everything goes off until the mains returns': () => {
    const s = deployAll(rackLab(), ['adblock']);
    const { ups } = derive(s).power;
    const expected = ups.runtime;
    assert(expected > 2 && expected < 12, `runtime ${expected}`);
    applyEffects(s, { powerOut: 30 });
    let hours = 0;
    while (derive(s).power.on) { equal(statusOf(s, 'adblock'), 'up'); tick(s); hours++; }
    near(hours, expected, 1.1, 'hours carried');
    run(s, 3);
    equal([derive(s).power.on, statusOf(s, 'adblock'), upsOf(s).charge], [false, 'down', 0]);
    run(s, 30 - hours - 3);
    equal(statusOf(s, 'adblock'), 'up');
    run(s, 12);
    equal(upsOf(s).charge, 1, 'recharged');
  },
  'ups: a short cut is not noticed with one, and is without': () => {
    const s = deployAll(rackLab(), ['adblock']);
    startIncident(s, 'flicker');
    equal([derive(s).power.onBattery, statusOf(s, 'adblock')], [true, 'up']);
    s.hw = s.hw.filter((h) => h.id !== 'ups2u');
    equal(statusOf(s, 'adblock'), 'down');
  },
  'ups: more load means less time, and too much means none': () => {
    const s = rackLab();
    const before = derive(s).power.ups.runtime;
    s.hw.push({ uid: 900, id: 'gpu4u', status: 'ok', wear: 0, dust: 0 });
    assert(derive(s).power.ups.runtime < before);
    for (let i = 0; i < 12; i++) s.hw.push({ uid: 901 + i, id: 'gpu4u', status: 'ok', wear: 0, dust: 0 });
    applyEffects(s, { powerOut: 5 });
    equal([derive(s).power.ups.overloaded, derive(s).power.on], [true, false]);
  },
  'ups: a dead battery claims to be fine until somebody tests it': () => {
    const s = rackLab();
    upsOf(s).dud = true;
    const { ups } = derive(s).power;
    assert(ups.claimed > 2 && ups.runtime < 0.5 && !ups.tested);
    must(act.doActivity(s, 'upstest'));
    equal(upsOf(s).status, 'degraded');
    must(act.repair(s, upsOf(s).uid));
    equal([upsOf(s).dud, upsOf(s).status, batteryWh(upsOf(s)) > 1000], [false, 'ok', true]);
  },
  'rack: servers need rack units, and fill from the floor without overlap': () => {
    const s = bigLab();
    assert(act.whyNotOrder(s, 'r1u'), 'not before The Rack');
    equal(packShelf(['r1u'], STAGES[2]).fits, false);
    const ids = ['r1u', 'gpu4u', 'switch24', 'ups2u', 'r2u', 'patch', 'tower'];
    const { fits, rack, used } = packShelf(ids, STAGES[3]);
    equal([fits, rack.used, used], [true, 11, 4]);
    equal(ids[rack.slots.find((x) => x.at === 0).index], 'ups2u', 'heaviest at the bottom');
    const taken = new Set();
    for (const { at, u } of rack.slots) for (let i = at; i < at + u; i++) { assert(!taken.has(i) && i < 24); taken.add(i); }
    equal(packShelf(Array(7).fill('gpu4u'), STAGES[3]).fits, false);
  },
  'controller: sticks have a dead zone, and the highlight goes to the nearest thing that way': () => {
    equal(stick(0.1, 0.1), { x: 0, y: 0, size: 0 });
    equal(stick(1, 0), { x: 1, y: 0, size: 1 });
    assert(stick(0.5, 0).x > 0.4 && stick(0.5, 0).x < 0.42);
    const box = (left, top) => ({ left, top, right: left + 50, bottom: top + 20 });
    const grid = [box(0, 0), box(60, 0), box(0, 30), box(60, 30), box(60, 200)];
    equal(['right', 'down', 'left', 'up'].map((dir) => nextBox(grid[0], grid, dir)), [1, 2, -1, -1]);
    equal(['left', 'up', 'down'].map((dir) => nextBox(grid[3], grid, dir)), [2, 1, 4]);
  },
  'rack: the biggest router sits at U24, moves kit up, and gives way when every rack is full': () => {
    const s = quiet(bigLab('router-rack'));
    s.stage = 5;
    s.upgrades = [];
    const own = (n) => { s.hw = Array.from({ length: n }, (_, i) => ({ ...s.hw[0], id: 'node1u', uid: 7000 + i })); return packLab(s); };
    const names = LINKS.map((x) => x.id);
    s.links = [names.at(-1)];
    for (const n of [4, 20, 30, 32]) {
      const { rack, fits } = own(n);
      equal([fits, rack.router + ROUTER_U, rack.slots.length], [true, 24, n]);
      const taken = new Set([0, 1, 2, 3].map((i) => rack.router + i));
      for (const { at, u } of rack.slots) for (let i = at; i < at + u; i++) { assert(!taken.has(i) && i < 36, `U${i} is used once`); taken.add(i); }
    }
    equal([own(33).rack.router, own(36).fits], [null, true], 'devices come first');
    s.upgrades = ['row1'];
    equal([own(36).rack.router, own(68).fits, own(68).rack.router, own(72).rack.router, own(72).fits], [20, true, 20, null, true], 'the next rack takes the overflow');
    s.links = [names[0]];
    equal(own(4).rack.router, null, 'the small ones stay on the wall');
  },
  '3D printer: printed shelf and rack kits unlock from the printer and have effects': () => {
    const s = quiet(bigLab('printer-projects'));
    s.stage = 4;
    assert(act.whyNotUpgrade(s, 'familyprints').includes('Spaghettron'));
    for (const id of ['printer', 'cablecombs', 'shelfbins', 'familyprints', 'gardenprints', 'rackfeet', 'blankingpanels', 'racklabels', 'drivecaddies']) {
      must(getUpgrade(s, id));
    }
    const { mods } = derive(s);
    equal([mods.noiseMul, mods.heatMul, mods.dustMul], [0.92, 0.94, 0.92]);
    equal([mods.tidy, mods.approval, mods.sanity], [0.28, 6, 2]);
  },
  'attic: Stage 3 expeditions cost time and Sanity and stop after three actions': () => {
    const s = quiet(newGame('attic-visit'));
    assert(whyNotEnterAttic(s).includes('Stage 3'));
    assert(!perform(s, 'atticVisit').ok);
    s.stage = 3;
    const [hour, sanity] = [s.hour, s.sanity];
    must(perform(s, 'atticVisit'));
    equal([s.hour - hour, s.attic.actionsLeft, s.attic.active, s.attic.radioSignal], [3, 3, true, 1]);
    assert(s.sanity < sanity - 3.9 && s.sanity > sanity - 4.2, 'the visit costs four Sanity');
    assert(!perform(s, 'atticUpgrade', ['boarding']).ok, 'upgrades are fitted between visits');
    must(perform(s, 'atticSearch'));
    must(perform(s, 'atticSearch'));
    must(perform(s, 'atticSearch'));
    equal([s.attic.actionsLeft, s.attic.active], [0, false]);
    assert(!perform(s, 'atticSearch').ok, 'a fourth action is refused');
  },
  'attic: improvements reduce exposure and the ladder reduces visit costs': () => {
    const s = quiet(newGame('attic-upgrades'));
    s.stage = 3;
    s.hour = 110 * 24;
    s.money = 1000;
    const before = atticConditions(s);
    must(perform(s, 'atticUpgrade', ['boarding']));
    must(perform(s, 'atticUpgrade', ['ventilation']));
    must(perform(s, 'atticUpgrade', ['sensors']));
    must(perform(s, 'atticUpgrade', ['ladder']));
    const after = atticConditions(s);
    equal([atticCapacity(s), after.damp < before.damp, after.pests < before.pests, after.heat < before.heat], [5, true, true, true]);
    const [hour, sanity] = [s.hour, s.sanity];
    must(perform(s, 'atticVisit'));
    equal(s.hour - hour, 1);
    assert(s.sanity > sanity - 2.2 && s.sanity < sanity - 1.9, 'the ladder visit costs two Sanity');
  },
  'attic: stored hardware wears faster without boarding, ventilation and sensors': () => {
    const make = (seed) => {
      const s = quiet(newGame(seed));
      s.stage = 3;
      s.hour = 110 * 24;
      s.attic.stash.push({ uid: 100, id: 'sd128', wear: 0.2, at: s.hour });
      return s;
    };
    const exposed = make('attic-exposed');
    const protectedAttic = make('attic-protected');
    protectedAttic.attic.upgrades.push('boarding', 'ventilation', 'sensors');
    run(exposed, 24);
    run(protectedAttic, 24);
    assert(exposed.attic.stash[0].wear > protectedAttic.attic.stash[0].wear);
    assert(protectedAttic.attic.stash[0].wear > 0.2, 'improvements reduce risk rather than removing it');
  },
  'attic: cable clues lead to the original Pi and improve the radio signal': () => {
    const s = quiet(newGame('attic-cable'));
    s.stage = 3;
    s.attic.clues = 3;
    must(perform(s, 'atticVisit'));
    must(perform(s, 'atticTrace'));
    must(perform(s, 'atticTrace'));
    must(perform(s, 'atticTrace'));
    equal([s.attic.active, s.attic.cableStage, s.attic.clues], [false, 3, 1]);
    must(perform(s, 'atticVisit'));
    must(perform(s, 'atticTrace'));
    equal([s.attic.cableStage, s.attic.radioSignal, s.stats.mysteries], [4, 2, 1]);
    assert(!perform(s, 'atticTrace').ok, 'the completed cable cannot be traced again');
  },
  'attic: found hardware and improvements survive save round trips': () => {
    const s = quiet(newGame('attic-save'));
    s.stage = 3;
    s.attic.upgrades.push('boarding');
    s.attic.stash.push({ uid: 100, id: 'sd128', wear: 0.7, at: 24 });
    s.nextUid = 101;
    const loaded = importSave(exportSave(s));
    equal(loaded.attic, s.attic);
    equal(loaded.nextUid, 101);
    const legacy = { ...s };
    delete legacy.attic;
    equal(importSave(exportSave(legacy)).attic.stash, []);
  },
  'rack: AI needs a GPU server and runs on it': () => {
    const s = deployAll(rackLab(), ['dns', 'proxy']);
    assert(act.whyNotDeploy(s, 'ai').includes('GPU'));
    must(buy(s, 'gpu4u'));
    must(act.deploy(s, 'ai'));
    equal(s.services.ai.host, s.hw.find((h) => h.id === 'gpu4u').uid);
  },

  'network: two providers sharing one duct fail together': () => {
    const a = { id: 'a', up: 10, routes: ['duct', 'exchange-1'] };
    const b = { id: 'b', up: 10, routes: ['duct', 'exchange-2'] };
    equal(singlePointsOfFailure([a, b]), ['duct']);
    equal(resolveWan([a, b], new Set(['duct']), { failover: true }).up, false);
    equal(resolveWan([a, b], new Set(['exchange-1']), { failover: true }).active.id, 'b');
  },
  'network: a separate route survives the digger, but only with failover': () => {
    const a = { id: 'a', up: 10, routes: ['duct'] };
    const sky = { id: 'sky', up: 5, routes: ['dish'] };
    equal(singlePointsOfFailure([a, sky]), []);
    equal(resolveWan([a, sky], new Set(['duct']), { failover: true }).active.id, 'sky');
    equal(resolveWan([a, sky], new Set(['duct']), { failover: false }).up, false);
  },
  'network: leased lines save both independent routes and BGP fails over': () => {
    const s = quiet(newGame('leased'));
    s.stage = 5; s.money = 10000; s.rep = 10000;
    must(act.switchLink(s, 'lease-a'));
    must(act.switchLink(s, 'lease-b'));
    equal(s.links, ['lease-a', 'lease-b']);
    must(act.upgrade(s, 'bgp'));
    s.routesOut['lease-trench-a'] = 100;
    equal(derive(s).network.active.id, 'lease-b');
    equal(singlePointsOfFailure(derive(s).network.list), []);
    equal(importSave(exportSave(s)).links, ['lease-a', 'lease-b']);
  },
  'ISP: address allocation and licence create requests, upload demand and recurring income': () => {
    const s = quiet(newGame('isp'));
    s.stage = 5; s.money = 10000; s.rep = 10000;
    must(act.switchLink(s, 'lease-b'));
    must(act.upgrade(s, 'ipv6'));
    must(act.upgrade(s, 'ispLicence'));
    const before = derive(s);
    s.isp.customers = 1;
    equal(derive(s).network.demand - before.network.demand, 8);
    equal(derive(s).income - before.income, ispIncome(s));
    s.isp.customers = 0;
    runIsp(s, derive(s).network, true);
    s.hour = s.isp.nextRequestAt;
    runIsp(s, derive(s).network, true);
    assert(s.isp.request, 'a household asks to join');
    must(perform(s, 'acceptIspCustomer'));
    equal([s.isp.customers, derive(s).network.demand - before.network.demand], [1, 8]);
    equal(importSave(exportSave(s)).isp, s.isp);
  },
  'network: a cut duct downs internet services and spares household ones': () => {
    const s = deployAll(bigLab(), ['adblock', 'blog', 'media']);
    startIncident(s, 'digger');
    equal(['adblock', 'media', 'blog'].map((id) => statusOf(s, id)), ['up', 'up', 'down']);
  },
  'network: latency climbs as upload fills, and congestion degrades': () => {
    const link = { up: 10, latency: 20 };
    assert(effectiveLatency(link, 9.5) > effectiveLatency(link, 5));
    const s = deployAll(bigLab(), ['dns', 'proxy', 'files', 'photos', 'game', 'hosting']);
    equal(statusOf(s, 'hosting'), 'degraded');
    must(act.switchLink(s, 'bizline'));
    equal(statusOf(s, 'hosting'), 'up');
  },
  'network: hardware needs a free port': () => {
    const s = quiet(newGame('ports'));
    s.stage = 3; s.money = 9999;
    for (let i = 0; i < 3; i++) must(buy(s, 'pi'));
    assert(act.whyNotOrder(s, 'pi').includes('port'));
    must(buy(s, 'switch5'));
    equal(act.whyNotOrder(s, 'pi'), null);
    const sw = s.hw.find((h) => h.id === 'switch5');
    must(buy(s, 'pi'));
    assert(act.whyNotSell(s, sw.uid).includes('ports'));
  },

  'dependencies: losing DNS cascades down a chain': () => {
    const s = deployAll(bigLab(), ['dns', 'proxy', 'auth', 'cloud', 'blog']);
    equal(['dns', 'proxy', 'auth', 'cloud', 'blog'].map((id) => statusOf(s, id)), Array(5).fill('up'));
    startIncident(s, 'it-was-dns');
    equal(['dns', 'proxy', 'auth', 'cloud', 'blog'].map((id) => statusOf(s, id)), ['down', 'down', 'down', 'down', 'up']);
  },
  'dependencies: "uses" only matters once the thing exists': () => {
    const s = deployAll(bigLab(), ['media']);
    equal(statusOf(s, 'media'), 'up');
    must(act.deploy(s, 'dns'));
    equal(statusOf(s, 'media'), 'up', 'while DNS installs');
    run(s, 10);
    s.services.dns.downUntil = s.hour + 10;
    equal(statusOf(s, 'media'), 'down');
  },
  'dependencies: a loop still settles': () => {
    const defs = new Map([['a', { name: 'A', needs: ['b'] }], ['b', { name: 'B', needs: ['a'] }]]);
    equal(cascade({ a: { status: 'up' }, b: { status: 'down' } }, defs).a.status, 'down');
    equal(cascade({ a: { status: 'up' }, b: { status: 'up' } }, defs).a.status, 'up');
  },
  'dependencies: cannot remove what others need': () => {
    const s = deployAll(bigLab(), ['dns', 'proxy']);
    assert(!act.remove(s, 'dns').ok);
    must(act.remove(s, 'proxy')); must(act.remove(s, 'dns'));
  },

  'parcels: an order is paid for now, delivered to the drive later, and works once fitted': () => {
    const s = quiet(newGame('post'));
    s.money = 500;
    must(act.order(s, 'pi'));
    equal([s.money, s.hw.length, s.parcels[0].where], [455, 2, 'transit']);
    assert(!pickUp(s, s.parcels[0].uid).ok, 'not here yet');
    let hours = 0;
    while (s.parcels[0].where === 'transit') { tick(s); hours++; }
    assert(hours <= BALANCE.delivery.firstHours, `the first box took ${hours}`);
    equal(s.parcels[0].where, 'drive');
    must(pickUp(s, s.parcels[0].uid));
    must(act.fit(s));
    equal([s.hw.length, s.parcels.length], [3, 0]);
  },
  'parcels: only the first box comes the same day, and the wait is shorter while the lab is one shelf': () => {
    const { minHours, maxHours, firstHours, bench } = BALANCE.delivery;
    const wait = (s) => { must(act.order(s, 'sd32')); return s.parcels.at(-1).at - s.hour; };
    for (let i = 0; i < 40; i++) {
      const s = Object.assign(quiet(newGame(`van${i}`)), { money: 500 });
      assert(wait(s) <= firstHours);
      const second = wait(s);
      assert(second >= Math.floor(minHours * bench) && second <= Math.ceil(maxHours * bench), `took ${second}`);
      s.stage = 2;
      const later = wait(s);
      assert(later >= minHours && later <= maxHours, `took ${later}`);
    }
  },
  'parcels: you can carry one thing, and put it down again': () => {
    const s = quiet(newGame('hands'));
    s.money = 500;
    for (const id of ['pi', 'sd128']) must(act.order(s, id));
    run(s, 70);
    const [a, b] = s.parcels.map((p) => p.uid);
    must(pickUp(s, a));
    assert(!pickUp(s, b).ok, 'hands are full');
    must(putDown(s, { x: 1, z: 3 }));
    equal([carried(s), s.parcels[0].where], [null, 'garage']);
    run(s, 24 * 20);
    equal(s.parcels[0].where, 'garage', 'safe indoors');
  },
  'parcels: boxes on their way have already claimed their space and ports': () => {
    const s = quiet(newGame('claim'));
    s.stage = 3; s.money = 99999;
    for (let i = 0; i < 3; i++) must(act.order(s, 'pi'));
    assert(act.whyNotOrder(s, 'pi').includes('port'));
    must(act.order(s, 'switch16'));
    must(act.order(s, 'bargain')); must(act.order(s, 'bargain'));
    assert(act.whyNotOrder(s, 'bargain').includes('enough'));
    while (!act.whyNotOrder(s, 'tower')) must(act.order(s, 'tower'));
    assert(act.whyNotOrder(s, 'tower').includes('room'));
    run(s, 80);
    // The switch goes in first, then everything that was sold to you fits.
    for (const p of [...s.parcels].sort((x, y) => (y.id === 'switch16') - (x.id === 'switch16'))) must(act.bringIn(s, p.uid));
    equal(derive(s).shelf.fits, true);
  },
  'parcels: left outside too long, next door takes it in and brings it back': () => {
    const s = quiet(newGame('nextdoor'));
    s.money = 100;
    must(act.order(s, 'pi'));
    while (s.parcels[0].where !== 'drive') tick(s);
    run(s, BALANCE.delivery.outsideHours);
    equal(s.parcels[0].where, 'transit');
    run(s, BALANCE.delivery.neighbourHours);
    equal(s.parcels[0].where, 'drive');
  },
  'parcels: upgrades you buy come in a box, ones you learn do not': () => {
    const s = bigLab();
    must(act.upgrade(s, 'autocert'));
    assert(s.study.id === 'autocert' && !s.parcels.some((p) => p.id === 'autocert'));
    must(act.upgrade(s, 'foam'));
    assert(!s.upgrades.includes('foam'));
    equal(act.whyNotUpgrade(s, 'foam'), 'On its way');
    must(arrive(s));
    assert(s.upgrades.includes('foam'));
    assert(act.whyNotUpgrade(s, 'toolkit').startsWith('Needs'), 'chains are in order');
  },
  'repairs: drive, bench, shelf, paid': () => {
    const s = quiet(newGame('mend'));
    s.nextJobAt = 1;
    tick(s);
    s.nextJobAt = Infinity;
    const [job] = s.parcels;
    equal([job.kind, job.where], ['job', 'drive']);
    must(pickUp(s, job.uid));
    assert(!act.fit(s).ok, 'it is not yours');
    assert(!putDown(s, { repairShelf: true }).ok, 'unfinished repair was accepted');
    must(putOnBench(s));
    assert(!pickUp(s, job.uid).ok);
    run(s, jobs.get(job.id).hours);
    const { money } = s;
    must(pickUp(s, job.uid));
    must(putDown(s, { outside: true }));
    equal(s.money, money, 'the driveway is no longer the payout point');
    must(pickUp(s, job.uid));
    must(putDown(s, { repairShelf: true }));
    equal([s.money - money, s.parcels.length, s.stats.jobs], [jobFee(s, jobs.get(job.id)), 0, 1]);
  },
  'repairs: playing from the laptop only, they can be mended and paid for': () => {
    const s = quiet(newGame('mend'));
    s.nextJobAt = 1;
    tick(s);
    s.nextJobAt = Infinity;
    const [job] = s.parcels;
    must(act.bringIn(s, job.uid));
    equal(job.where, 'bench');
    run(s, jobs.get(job.id).hours);
    const { money } = s;
    must(act.bringIn(s, job.uid));
    equal([s.money - money, s.parcels.length, s.stats.jobs], [jobFee(s, jobs.get(job.id)), 0, 1]);
  },
  'dust: builds up, heats the lab, faster with the door open, and blows out': () => {
    const dusty = (open) => { const s = quiet(newGame('dust')); act.setDoor(s, open); run(s, 24 * 20); return s; };
    const s = dusty(false);
    assert(dusty(true).hw[0].dust > s.hw[0].dust * 1.3);
    const lab = bigLab();
    const clean = derive(lab).temp;
    for (const h of lab.hw) h.dust = 1;
    assert(derive(lab).temp > clean + 0.5);
    must(act.clean(lab, lab.hw.map((h) => h.uid)));
    equal(derive(lab).temp, clean);
  },
  'incidents: fixing in person takes half the time': () => {
    const time = (inPerson) => { const s = bigLab(); const inc = startIncident(s, 'hoover'); must(act.decideIncident(s, inc.uid, 'fix', inPerson)); return inc.fixUntil - s.hour; };
    near(time(true), time(false) / 2, 1);
  },
  'stages: moving up needs upgrades as well as services': () => {
    const s = quiet(newGame('goal'));
    assert(act.goalProgress(s).items.some((i) => i.label === 'Upgrades fitted' && i.need > 0));
    assert(upgrades.size >= STAGES[lastStage - 1].goal.upgrades);
  },
  'saves: parcels survive, and nonsense ones do not': () => {
    const s = newGame('box');
    s.money = 500;
    must(act.order(s, 'pi')); must(act.upgrade(s, 'case'));
    run(s, 70);
    must(pickUp(s, s.parcels[0].uid));
    equal(importSave(exportSave(s)), s);
    const raw = JSON.parse(exportSave(s));
    raw.parcels.push({ uid: 999, kind: 'hw', id: 'nope', where: 'drive' }, null, { uid: 998, kind: 'toString', id: 'pi' }, { uid: 997, kind: 'hw', id: 'pi', where: 'carried' });
    const back = importSave(JSON.stringify(raw));
    equal(back.parcels.map((p) => p.where), ['carried', 'drive', 'drive']);
  },

  'storage: wear and heat raise the chance of failure': () => {
    const p = (wear, temp) => failureChance(BALANCE.failure.storageBase, BALANCE.failure.storageWear, wear, temp);
    assert(p(1, 22) > p(0.2, 22) * 10 && p(0.5, 42) > p(0.5, 27) * 2);
  },
  'storage: memory is a hard limit': () => {
    const s = quiet(newGame('ram'));
    s.stage = 3; s.money = 999;
    assert(act.whyNotDeploy(s, 'game').includes('memory'));
    assert(act.whyNotDeploy(s, 'catcam').includes('disk'));
  },
  'backups: untested ones do not count, tested ones do, and they go stale': () => {
    const s = deployAll(bigLab(), ['backup']);
    equal(backupStatus(s, BALANCE).state, 'untested');
    must(act.doActivity(s, 'restore'));
    equal(backupStatus(s, BALANCE).state, 'tested');
    s.hour += (BALANCE.backup.freshDays + 1) * 24;
    equal(backupStatus(s, BALANCE).state, 'untested');
  },
  'backups: a dead disk is quick to restore from a tested backup, slow without': () => {
    const rebuildHours = (tested) => {
      const s = bigLab();
      must(buy(s, 'usbhdd'));
      deployAll(s, ['files', 'backup']);
      if (tested) must(act.doActivity(s, 'restore'));
      else s.backup.good = false;
      const uid = s.services.files.vol;
      assert(s.services.backup.vol !== uid, 'backup avoids the busiest disk');
      s.hw.find((h) => h.uid === uid).status = 'failed';
      equal(statusOf(s, 'files'), 'down');
      must(act.repair(s, uid));
      return s.services.files.busyUntil - s.hour;
    };
    equal([rebuildHours(true), rebuildHours(false)], [BALANCE.backup.tested, BALANCE.backup.none]);
  },
  'backups: one stored on the dead disk is no backup': () => {
    const s = deployAll(bigLab(), ['files', 'backup']);
    must(act.doActivity(s, 'restore'));
    const uid = s.services.files.vol;
    s.services.backup.vol = uid;
    s.hw.find((h) => h.uid === uid).status = 'failed';
    must(act.repair(s, uid));
    equal(s.services.files.busyUntil - s.hour, BALANCE.backup.none);
  },
  'storage: a mirrored NAS degrades before it dies': () => {
    const s = deployAll(bigLab(), ['files']);
    const nas = s.hw.find((h) => h.id === 'nas4');
    for (let i = 0; i < 2000 && nas.status === 'ok'; i++) { nas.wear = 1.5; run(s, 24); s.approval = s.sanity = 80; s.chaos = 0; }
    equal(nas.status, 'degraded');
    equal(statusOf(s, 'files'), 'up');
  },

  'heat: more watts, more degrees, and cooling helps': () => {
    const s = bigLab();
    const before = derive(s).temp;
    must(buy(s, 'bargain'));
    const hot = derive(s).temp;
    assert(hot > before + 5);
    must(buy(s, 'extractor')); must(getUpgrade(s, 'door'));
    assert(derive(s).temp < hot);
  },
  'heat: overheating slows a busy computer': () => {
    const s = deployAll(bigLab(), ['forge', 'game', 'media', 'ci']);
    equal(statusOf(s, 'ci'), 'up');
    s.hw.push({ uid: 900, id: 'bargain', status: 'ok', wear: 0, dust: 0 }, { uid: 901, id: 'bargain', status: 'ok', wear: 0, dust: 0 });
    assert(derive(s).throttled);
    equal(statusOf(s, 'ci'), 'degraded');
  },
  'noise: a loud server lowers where Approval settles': () => {
    const s = bigLab();
    const before = derive(s).approvalTarget;
    must(buy(s, 'bargain'));
    assert(derive(s).approvalTarget < before - 5);
  },
  'space: the shelf packs without overlap and refuses what will not fit': () => {
    const stage = STAGES[2];
    const { slots, fits } = packShelf(['tower', 'nas4', 'pi', 'sd32', 'switch16', 'bargain', 'minipc'], stage);
    assert(fits);
    const taken = new Set();
    for (const { row, cell, cells } of slots) for (let c = cell; c < cell + cells; c++) {
      assert(c < stage.cells && !taken.has(`${row}:${c}`), 'overlap');
      taken.add(`${row}:${c}`);
    }
    equal(packShelf(Array(9).fill('bargain'), stage).fits, false);
  },

  'incidents: Fix costs money and takes time': () => {
    const s = deployAll(bigLab(), ['blog']);
    const inc = startIncident(s, 'expired-cert', 'blog');
    const money = s.money;
    must(act.decideIncident(s, inc.uid, 'fix'));
    assert(s.money < money);
    equal(statusOf(s, 'blog'), 'down');
    run(s, 12);
    equal([statusOf(s, 'blog'), s.active.length], ['up', 0]);
  },
  'incidents: Bodge is instant, adds Chaos and sets a flag that returns': () => {
    const s = deployAll(bigLab(), ['blog']);
    const inc = startIncident(s, 'expired-cert', 'blog');
    const chaos = s.chaos;
    must(act.decideIncident(s, inc.uid, 'bodge'));
    assert(s.chaos > chaos && 'click-through' in s.flags);
    equal(statusOf(s, 'blog'), 'up');
    assert(!eligible(s, derive(s)).some((d) => d.id === 'phished'), 'not straight away');
    s.hour += 24 * 10;
    assert(eligible(s, derive(s)).some((d) => d.id === 'phished'), 'but later');
    startIncident(s, 'phished');
    assert(!('click-through' in s.flags), 'the flag is spent');
  },
  'incidents: no decision counts as Ignore': () => {
    const s = bigLab();
    startIncident(s, 'telly');
    run(s, BALANCE.incidents.patienceHours);
    equal([s.active.length, s.stats.ignore], [0, 1]);
  },
  'incidents: every choice of every incident can be carried out': () => {
    for (const def of incidents.values()) {
      for (const choice of ['fix', 'bodge', 'ignore']) {
        for (let seed = 0; seed < 4; seed++) {
          const s = bigLab(`${def.id}${seed}`);
          must(buy(s, 'usbhdd'));
          s.stage = 6;
          for (const id of ['streetcab', 'r1u', 'ups2u', 'solar', 'generator', 'shednode', 'gardencable', 'gardenradio', 'wxstation', 'gpsantenna', 'sdr', 'ltebox', 'satdish', 'poe24', 'switch10g', 'fantray']) must(buy(s, id));
          deployAll(s, ['adblock', 'blog', 'dns', 'proxy', 'mail', 'backup']);
          let target = null;
          if (def.target?.service) target = 'blog';
          if (def.target?.hw) target = s.hw.find((h) => hardware.get(h.id).tags.includes(def.target.hw)).uid;
          const inc = startIncident(s, def.id, target);
          assert(!inc.targetName?.includes('undefined'));
          must(act.decideIncident(s, inc.uid, choice));
          run(s, 200);
          for (const key of ['money', 'rep', 'sanity', 'approval', 'chaos']) assert(Number.isFinite(s[key]), `${def.id} ${choice} ${key}`);
          assert(!s.active.includes(inc), `${def.id} ${choice} closes`);
          assert(!s.log.some((l) => l.text.includes('{target}')), 'names filled in');
        }
      }
    }
  },
  'incidents: upgrades prevent them': () => {
    const s = bigLab();
    equal(isBlocked(s, 'expired-cert'), false);
    must(act.upgrade(s, 'autocert'));
    run(s, 20);
    equal(isBlocked(s, 'expired-cert'), true);
  },
  'incidents: Chaos makes them come sooner': () => {
    const average = (chaos) => {
      const s = newGame('gap'); s.chaos = chaos;
      let sum = 0;
      for (let i = 0; i < 400; i++) { scheduleNext(s); sum += s.nextIncidentAt; }
      return sum / 400;
    };
    assert(average(80) < average(0) * 0.8);
  },

  'money: income only arrives from working services': () => {
    const s = deployAll(bigLab(), ['blog']);
    const working = derive(s).income;
    s.services.blog.downUntil = s.hour + 10;
    assert(derive(s).income < working);
  },
  'uptime: measured from working hours, and installing does not count': () => {
    const s = quiet(newGame('up'));
    must(act.deploy(s, 'adblock'));
    run(s, 2);
    equal(uptime(s), null);
    run(s, 23);
    equal(uptime(s), 100);
    s.services.adblock.downUntil = s.hour + 20;
    run(s, 20);
    near(uptime(s), 50, 6);
  },

  'endings: bankruptcy, eviction and burnout': () => {
    const broke = quiet(newGame('broke')); broke.money = -140;
    broke.sanity = broke.approval = 100;
    broke.services = {}; run(broke, BALANCE.bankruptDays * 24 + 2);
    equal(broke.ending?.id, 'bankrupt');
    const out = quiet(newGame('out')); out.approval = 0.01; startIncident(out, 'telly'); 
    out.hw.push(...Array.from({ length: 3 }, (_, i) => ({ uid: 50 + i, id: 'bargain', status: 'ok', wear: 0, dust: 0 })));
    run(out, 3);
    equal(out.ending?.id, 'evicted');
    const goats = quiet(newGame('goats')); goats.sanity = 0; goats.chaos = 99; 
    for (let i = 0; i < 9; i++) goats.active.push({ uid: 70 + i, id: 'kettle-scan', target: null, targetName: null, at: 0, deadline: 999, fixUntil: null });
    run(goats, 2);
    equal(goats.ending?.id, 'burnout');
  },
  'endings: 100 Chaos stops the clock and offers three choices': () => {
    for (const id of ['sentientMerge', 'sentientUnplug', 'sentientFree']) {
      const s = quiet(newGame('aware')); s.chaos = 100;
      run(s, 3);
      equal([s.pendingChoice, s.hour], ['sentience', 1]);
      must(act.chooseEnding(s, id));
      equal(s.ending.id, id);
      const pm = postMortem(s);
      equal(postMortem(s), pm, 'the report is stable');
      assert(pm.rootCause && pm.timeline.length && postMortemText(pm).includes('ROOT CAUSE'));
    }
  },

  'save: a round trip changes nothing, and play continues identically': () => {
    const { state } = autoplay('save', 4000);
    const copy = importSave(exportSave(state));
    equal(copy, state);
    run(state, 500); run(copy, 500);
    equal(exportSave(copy), exportSave(state));
  },
  'save: rubbish is refused politely': () => {
    for (const text of ['', 'hello', '[]', '{}', 'null', '{"game":"home-lab-simulator","version":99}']) {
      let message = null;
      try { importSave(text); } catch (e) { message = e.message; }
      assert(message, `accepted ${text}`);
    }
  },
  'save: a tampered file cannot break the simulation': () => {
    const raw = JSON.parse(exportSave(autoplay('tamper', 3000).state));
    raw.money = 'lots'; raw.chaos = 9e9; raw.stage = 42; raw.hw.push({ uid: 1, id: 'pi' }, { uid: 5000, id: 'quantum' }, null);
    raw.services.nonsense = { host: 1, vol: 1 }; raw.services.blog = { host: 77777, vol: null };
    raw.hw.push({ uid: 600, id: 'ups2u', charge: 'full', dud: 1 });
    raw.active.push({ uid: 9, id: 'nope' }, { uid: 9999, id: 'expired-cert', target: 'nonsense' });
    raw.upgrades = 'all'; raw.log = [{ text: 5 }, null]; raw.seen = null; raw.ending = { id: 'constructor' };
    const s = importSave(JSON.stringify(raw));
    s.chaos = 0; run(s, 300);
    assert(Number.isFinite(s.money) && s.stage === STAGES.length && s.ending?.id !== 'constructor');
  },

  'storage shelf: holds boxes for as long as you like, and says when it is full': () => {
    const s = quiet(newGame('store'));
    s.recycling.nextAt = Infinity;
    const box = (id) => { const p = sendParcel(s, 'hw', id); p.where = 'garage'; must(pickUp(s, p.uid)); return p; };
    const heavy = box('r1u'); must(store(s));
    const light = box('pi'); must(store(s));
    equal([heavy.slot, light.slot, spacesUsed(s)], [0, 2, 3]);
    box('r1u'); must(store(s));
    box('pi'); must(store(s));
    equal(spacesUsed(s), 6);
    box('pi'); equal(whyNotStore(s), 'The storage shelf is full'); must(putDown(s));
    run(s, 24 * 30);
    equal(s.parcels.filter((p) => p.where === 'shelf').length, 4, 'nobody takes them');
    equal(importSave(exportSave({ ...s, nextIncidentAt: 1e9, nextJobAt: 1e9, recycling: { ...s.recycling, nextAt: 1e9 } })).parcels, s.parcels, 'survives a save');
    must(pickUp(s, light.uid)); must(act.fit(s));
    equal([s.hw.length, s.cardboard], [3, 1]);
  },
  'storage shelf: a tampered file cannot put two boxes in one place': () => {
    const raw = JSON.parse(exportSave(newGame('clash')));
    raw.parcels = [0, 0, 1, 99, 'x', 2, 3, 4].map((slot, i) => ({ uid: 50 + i, kind: 'hw', id: i % 3 ? 'pi' : 'r1u', where: 'shelf', slot }));
    const s = importSave(JSON.stringify(raw));
    const taken = s.parcels.filter((p) => p.where === 'shelf').flatMap((p) => (p.id === 'r1u' ? [p.slot, p.slot + 1] : [p.slot]));
    equal(new Set(taken).size, taken.length); assert(Math.max(...taken) < 6 && s.parcels.length === 8);
  },
  'cardboard: piles up, goes out by the armful, and the council takes it away': () => {
    const s = quiet(newGame('card'));
    s.cardboard = 20;
    assert(derive(s).approvalReasons.some(([label]) => label.startsWith('Cardboard')), 'the household notices');
    must(takeCardboard(s)); equal([s.cardboard, carried(s).n], [14, 6]);
    assert(!store(s).ok && !act.fit(s).ok, 'it goes nowhere else');
    must(recycle(s)); equal([carried(s), s.recycling.bag], [null, 6]);
    must(recycleAll(s)); equal([s.cardboard, bagSpace(s)], [8, 0]);
    assert(!recycleAll(s).ok, 'the bag is full');
    run(s, 14 * 24); equal([s.recycling.bag, s.recycling.total], [0, 12]);
    must(takeCardboard(s)); must(putDown(s, { outside: true }));
    const before = s.approval; run(s, 24 * 7); assert(s.parcels.length === 0 && s.approval < before, 'it blows down the street');
  },
  'characters: each one changes the numbers, and a run without one is unchanged': () => {
    const plain = derive(newGame('who')).mods;
    for (const c of characters.values()) assert(JSON.stringify(derive(newGame('who', { character: c.id })).mods) !== JSON.stringify(plain), c.id);
    equal(newGame('who', { character: 'nobody' }).character, null);
    const s = newGame('who', { character: 'student', player: '  A name far too long for the board  ', run: 'r1' });
    equal([s.money, s.player.length, importSave(exportSave(s))], [45, 19, s]);
  },
  'characters: every one of them can get off the workbench': () => {
    for (const c of characters.values()) assert(autoplay(`c-${c.id}`, 2700, 'careful', { character: c.id }).state.stage >= 2, c.id);
  },
  'score: adds up, and playing on makes it better': () => {
    const { state } = autoplay('score', 3000);
    equal(scoreOf(state), scoreParts(state).reduce((n, [, p]) => n + p, 0));
    const before = scoreOf(state); run(state, 1000); assert(scoreOf(state) >= before);
    equal(scoreOf(newGame('zero')), 0);
  },
  'leaderboard: one line for each run, best first, and rubbish is ignored': () => {
    const box = {}; const shop = { read: (k) => box[k] ?? null, write: (k, v) => { box[k] = v; } };
    const go = (runId, hours) => autoplay(runId, hours).state;
    const a = Object.assign(go('a', 900), { run: 'a', player: 'Ann' }); const b = Object.assign(go('b', 2500), { run: 'b' });
    recordRun(shop, a); recordRun(shop, b); recordRun(shop, b); recordRun(shop, newGame('nothing'));
    const list = readBoard(shop);
    equal(list.map((e) => e.run), ['b', 'a']); equal(list[1].name, 'Ann');
    for (const bad of ['{', '5', '[null,{"run":3}]']) { box[Object.keys(box)[0]] = bad; equal(readBoard(shop), []); }
  },

  'pacing: a sensible player leaves the workbench in the first quarter of an hour at 1x': () => {
    for (let i = 0; i < 4; i++) {
      const { state } = autoplay(`pace${i}`, 900 * BALANCE.hoursPerSecond);
      assert(state.stage >= 2, `seed pace${i} is still on the bench`);
    }
  },
  'pacing: played well at 1x, the whole thing takes between eight and twelve hours': () => {
    const { state } = autoplay('long', 12 * 3600 * BALANCE.hoursPerSecond, 'careful', { stopWhenDone: true });
    const hours = state.hour / BALANCE.hoursPerSecond / 3600;
    assert(act.goalProgress(state).met && state.stage === lastStage, `not finished after ${hours} hours`);
    assert(hours >= 8, `over in ${hours} hours`);
  },
};

/** shard: [n, of] runs every of-th test starting at n, so shards can run side by side. */
export async function runAll(report, [n, of] = [1, 1]) {
  let failed = 0;
  const mine = Object.entries({ ...TESTS, ...MORE, ...LATER, ...CAR, ...GUIDE, ...MOVES, ...TIME, ...AIR, ...STREET_TESTS }).filter((_, i) => i % of === n - 1);
  for (const [name, test] of mine) {
    let error = null;
    try { await test(); } catch (e) { error = e; failed++; }
    report(name, error);
  }
  return { total: mine.length, failed };
}
