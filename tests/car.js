// The Volt Face XL: where every watt goes, how long it lasts, who has got it, and what happens when the rules disagree.
import { CIRCUITS, PARTS, RULES } from '../js/data/car.js';
import { BALANCE } from '../js/data/balance.js';
import { services } from '../js/engine/content.js';
import { askPermit, buyCarPart, carFlow, carReasons, carRuntime, chargeChange, handCar, isCheap, isDear, linkWorks, lossOf, percentOf, priceAt, runCar, sendCar, setCar, setCarRule, setCircuit, tripToday, whyNotPart } from '../js/engine/car.js';
import { derive } from '../js/engine/derive.js';
import { OPS, perform } from '../js/engine/ops.js';
import { exportSave, importSave } from '../js/engine/save.js';
import { tick } from '../js/engine/sim.js';
import { addHardware, newGame } from '../js/engine/state.js';
import { weatherAt } from '../js/engine/weather.js';

const assert = (ok, message = 'expected true') => { if (!ok) throw new Error(message); };
const equal = (a, b, message = '') => { const [x, y] = [JSON.stringify(a), JSON.stringify(b)]; if (x !== y) throw new Error(`${message} expected ${y?.slice(0, 200)}, got ${x?.slice(0, 200)}`); };
const near = (a, b, message = '') => assert(Math.abs(a - b) < 1e-6, `${message} expected ${b}, got ${a}`);
const must = (r) => { assert(r.ok, r.text); return r; };
const refused = (r) => { assert(!r.ok, `should be refused: ${r.text}`); return r; };
const C = BALANCE.car;
const ALL = PARTS.map((x) => x.id);
/** A Stage 5 lab with the car, on a Saturday at an hour nothing is due. Nobody borrows it unless a test says so. */
function garage({ parts = ALL, link = 'local', rules = [], kwh = 60, hour = 12, kit = ['r2u'], seed = 'volt' } = {}) {
  const s = newGame(seed);
  Object.assign(s, { stage: 5, money: 50000, hour: 5 * 24 + hour, nextIncidentAt: 1e9, nextJobAt: 1e9 });
  for (const id of kit) addHardware(s, id);
  s.upgrades.push('voltface');
  Object.assign(s.car, { fitted: [...parts], permit: 'yes', link, rules, kwh });
  return s;
}
const calm = (test) => { const kept = { errand: C.errand, cutErrand: C.cutErrand, update: C.update, cloudFails: C.cloudFails }; Object.assign(C, { errand: 0, cutErrand: 0, update: 0, cloudFails: 0 }); try { return test(); } finally { Object.assign(C, kept); } };
const cut = (s, hours = 48) => { s.powerOutUntil = s.hour + hours; return s; };
const power = (s) => derive(s).power;
const carOf = (s) => power(s).car;
/** One hour of the car alone, so that nothing else can move the numbers. */
const hourOf = (s) => { const d = derive(s); runCar(s, d); return d.power; };

export const CAR = {
  'car: every watt is accounted for, with the mains on and off': () => calm(() => {
    let looked = 0;
    const modes = new Set();
    for (const rules of [[], ['cheap', 'solar'], ['solar', 'peak', 'sell'], ['always', 'cheap'], ['always', 'solar'], ['cut']]) {
      for (const off of [false, true]) for (const kwh of [5, 41, 60, 99]) for (let hour = 0; hour < 24; hour++) {
        const s = garage({ rules, kwh, hour, kit: ['r2u', 'solar', 'solar', 'wallbattery'] });
        if (off) cut(s);
        const { flow, load, car, solar, on } = power(s);
        modes.add(car.mode);
        if (on) near(flow.solar + flow.battery + flow.gen + flow.car + flow.grid - flow.topUp, load, `the lab at ${hour}:00 with ${rules}`);
        if (!off) near(flow.solar + flow.charge + flow.sold + car.sun, solar.now, 'the sun');
        for (const [key, n] of Object.entries({ ...flow, ...Object.fromEntries(['rack', 'house', 'sold', 'mains', 'sun', 'cold'].map((k) => [`car ${k}`, car[k]])) })) assert(n >= -1e-9, `${key} is ${n}`);
        near((car.mains + car.sun - car.rack - car.house - car.sold - car.cold) / 1000, chargeChange(car) + lossOf(car), 'what goes in is kept, used or lost');
        assert(car.rack + car.house + car.sold + car.cold <= C.maxW + 1e-6 && car.mains + car.sun <= C.maxW + 1e-6, 'never more than 7 kW');
        const before = s.car.kwh;
        hourOf(s);
        assert(s.car.kwh >= 0 && s.car.kwh <= C.kwh);
        near(s.car.kwh - before, chargeChange(car), 'the battery');
        looked++;
      }
    }
    equal([looked, [...modes].sort()], [1152, ['backup', 'charge', 'dark', 'give', 'hold', 'loop']]);
  }),
  'car: some is lost on the way in, and on the way out again': () => {
    const s = garage({ kwh: 50 });
    must(handCar(s, 'charge', true));
    hourOf(s);
    near(s.car.kwh, 50 + 7 * C.inEff);
    assert(s.car.lost > 0.5);
    assert(C.inEff * C.outEff < 0.9, 'a round trip costs something');
  },
  'car: how long it lasts follows the house and the rack': () => calm(() => {
    const s = garage({ rules: ['cut'], kwh: 80, hour: 0 });
    const load = power(s).load;
    const long = carRuntime(s, load);
    near(long.hours, ((80 - 40) * 1000 * C.outEff) / long.watts);
    assert(carRuntime(s, load + 2000).hours < long.hours, 'a busier rack');
    must(setCircuit(s, 'heating', true));
    assert(carRuntime(s, load).hours < long.hours, 'a warmer house');
    must(setCar(s, 'min', 20));
    assert(carRuntime(s, load).hours > carRuntime({ ...s, car: { ...s.car, min: 40 } }, load).hours, 'and less kept back');
    // And it is telling the truth. The same hour is played again and again, so that the load does not change.
    must(setCar(s, 'min', 40));
    cut(s, 1e6);
    const said = carRuntime(s, load).hours;
    let n = 0;
    while (carOf(s).on.includes('rack') && n < 200) { s.car.kwh += chargeChange(carOf(s)); n++; }
    assert(Math.abs(n - said) <= 1, `said ${said.toFixed(1)} hours, managed ${n}`);
  }),
  'car: the minimum is kept, whoever is asking': () => calm(() => {
    for (const min of [10, 40, 80]) {
      const s = garage({ rules: ['always', 'peak', 'sell', 'cut'], kwh: min + 3 });
      must(setCar(s, 'min', min));
      for (let i = 0; i < 24; i++) { s.hour++; hourOf(s); assert(percentOf(s) >= min - 1e-6, `${percentOf(s)} is below ${min}`); }
      must(handCar({ ...s, car: { ...s.car, kwh: min + 1 } }, 'give', true));
      refused(handCar({ ...s, car: { ...s.car, kwh: min } }, 'give', true));
      s.hour = 5 * 24; // driving is allowed to use it, so this stays inside a weekend
      cut(s);
      s.car.kwh = min + 2;
      for (let i = 0; i < 24; i++) { s.hour++; hourOf(s); assert(percentOf(s) >= min - 1e-6, `${percentOf(s)} is below ${min} in a power cut`); }
      assert(!power(s).on, 'and then it goes dark');
    }
    refused(setCar(garage(), 'min', 0));
    refused(setCar(garage(), 'min', 'lots'));
  }),
  'car: it is charged by the time somebody wants it, at any price': () => calm(() => {
    const s = garage({ kwh: 12, hour: 20 });
    must(setCar(s, 'min', 80));
    s.hour = 6 * 24 + 5; // Sunday, before the cheap hours are any help
    while (s.hour % 24 !== 7 || s.hour < 7 * 24) { hourOf(s); s.hour++; }
    assert(percentOf(s) >= 79.9, `${percentOf(s)}% on Monday morning`);
  }),
  'car: with no Backup Switch the house goes dark beside a full battery': () => calm(() => {
    const s = cut(garage({ parts: ALL.filter((x) => x !== 'backup'), rules: ['cut'], kwh: 95 }));
    const p = power(s);
    equal([p.on, p.car.mode, p.flow.car], [false, 'dark', 0]);
    equal(p.car.on, ['cold'], 'the socket keeps the freezer going, and only that');
    assert(derive(s).approvalReasons.some(([why, n]) => why.includes('full battery') && n < 0));
    refused(perform(s, 'handCar', ['give']));
    s.car.fitted = [...ALL];
    const after = power(s);
    equal([after.on, after.car.mode, after.car.on], [true, 'backup', ['rack', 'cold', 'lights']]);
    near(after.flow.car, after.load);
  }),
  'car: only the circuits you chose, and the hungriest goes first': () => {
    const s = cut(garage({ rules: ['cut'], kwh: 90, hour: 18 }));
    must(setCircuit(s, 'rack', false));
    equal([power(s).on, carOf(s).on], [false, ['cold', 'lights']], 'the house has light, and the lab has not');
    for (const x of CIRCUITS) must(setCircuit(s, x.id, true));
    const load = Object.values(carOf(s).loads).reduce((n, w) => n + w, 0);
    const big = carFlow(s, { grid: false, online: false, rackW: 6500, sunW: 0 });
    assert(load > 0 && big.shed[0] === 'rack' && big.rack + big.house <= C.maxW, `${big.shed}`);
  },
  'car: while it is out it powers nothing, and leaving in a power cut puts the lights out': () => calm(() => {
    const s = cut(garage({ rules: ['cut'], kwh: 90 }), 200);
    assert(power(s).on);
    sendCar(s, { who: 'pat', why: 'Milk.', hours: 5, kwh: 20 });
    const p = power(s);
    equal([p.on, p.car.mode, p.flow.car, p.car.on], [false, 'away', 0, []]);
    refused(perform(s, 'handCar', ['give']));
    for (let i = 0; i < 5; i++) { s.hour++; hourOf(s); }
    equal([s.car.trip, s.car.kwh], [null, 70]);
    assert(power(s).on, 'and back on when it is home');
    // The same thing, by itself.
    C.cutErrand = 1;
    s.hour++;
    hourOf(s);
    assert(s.car.trip && s.active.some((i) => i.id === 'car-gone'));
    assert(!power(s).on);
  }),
  'car: a household takes it without asking, but not very often': () => {
    let gone = 0;
    for (let i = 0; i < 20; i++) { const s = garage({ seed: `e${i}`, kwh: 90 }); for (let h = 0; h < 24 * 14; h++) { s.hour++; s.car.kwh = 90; const was = s.car.trip; hourOf(s); if (!was && s.car.trip && !(tripToday(s.hour) && s.hour % 24 === s.car.ready)) gone++; } }
    assert(gone > 4 && gone < 45, `${gone} times in 280 days`);
  },
  'car: rules that disagree fill it and empty it, until one of them wins': () => calm(() => {
    const s = garage({ rules: ['cheap', 'always'], kwh: 60, hour: 0 });
    const f = carOf(s);
    equal([f.mode, f.clash], ['loop', ['cheap', 'always']]);
    assert(f.mains > 0 && f.rack > 0 && lossOf(f) > 0);
    for (let i = 0; i < 4; i++) { hourOf(s); s.hour++; }
    assert(s.active.some((i) => i.id === 'car-loop'), 'and somebody notices');
    s.hour = 6 * 24 + 1;
    for (const [first, mode] of [['charge', 'charge'], ['give', 'give'], [null, 'loop']]) { must(setCar(s, 'first', first)); equal(carOf(s).mode, mode); }
    must(setCarRule(s, 'always', false));
    equal([carOf(s).mode, carOf(s).clash], ['charge', null]);
    // A storm in the dear hours is the other way to do it.
    const t = garage({ rules: ['storm', 'peak'], hour: 17 });
    while (weatherAt(t) !== 'storm') t.hour += 24;
    equal(carOf(t).clash, ['storm', 'peak']);
  }),
  'car: the cloud goes when the internet does, and a wire does not': () => {
    const s = cut(garage({ rules: ['cut'], link: 'cloud', kwh: 90 }));
    equal([linkWorks(s, false, true), power(s).on], [false, false], 'nobody told it');
    must(perform(s, 'handCar', ['give']));
    assert(power(s).on, 'but there is a button');
    s.car.hand = null;
    s.car.link = 'local';
    assert(power(s).on);
    const t = garage({ rules: ['always'], link: 'cloud' });
    equal(carOf(t).mode, 'give');
    t.routesOut['street-duct'] = t.hour + 9;
    assert(!derive(t).network.up, 'no internet');
    equal([carOf(t).linked, carOf(t).rules], [false, []]);
    t.car.link = 'local';
    equal([carOf(t).linked, carOf(t).mode], [true, 'give']);
    t.car.linkAt = t.hour + 90;
    assert(!carOf(t).linked, 'not until it is set up');
  },
  'car: parts come in order, with an installer and a letter from the network operator': () => calm(() => {
    const s = garage({ parts: [], link: null });
    s.car.permit = 'no';
    assert(whyNotPart(s, 'house').includes('Two-Way Charger'));
    refused(askPermit(s));
    must(buyCarPart(s, 'charger'));
    refused(buyCarPart(s, 'charger'));
    s.hour += 49; hourOf(s);
    assert(s.car.fitted.includes('charger'));
    assert(whyNotPart(s, 'house').includes('network operator'));
    for (let tries = 0; s.car.permit !== 'yes'; tries++) { assert(tries < 2, 'they only lose it once'); must(perform(s, 'askPermit')); s.hour += C.permitDays * 24 + 1; hourOf(s); }
    refused(setCarRule(s, 'peak', true));
    refused(buyCarPart(s, 'backup'));
    must(buyCarPart(s, 'house'));
    s.hour += 49; hourOf(s);
    for (const id of ['export', 'backup', 'socket', 'butler']) must(buyCarPart(s, id));
    s.hour += 49; hourOf(s);
    equal([...s.car.fitted].sort(), [...ALL].sort());
    must(perform(s, 'linkCar', ['local']));
    assert(!carOf(s).linked);
    s.hour += 97; hourOf(s);
    assert(carOf(s).linked);
  }),
  'car: buy cheap, use dear, sell dear, and drink the sun': () => calm(() => {
    assert(priceAt(2) < priceAt(12) && priceAt(12) < priceAt(17) && isCheap(26) && isDear(41));
    const day = (rules) => { const s = garage({ rules, kwh: 60, hour: 0 }); const money = s.money; for (let i = 0; i < 24; i++) { hourOf(s); s.hour++; } return { gain: s.money - money, s }; };
    const idle = day([]);
    const clever = day(['cheap', 'peak', 'sell']);
    assert(clever.gain > idle.gain && clever.s.car.saved > 0 && clever.s.car.spent > 0, `${clever.gain} against ${idle.gain}`);
    const t = garage({ rules: ['peak'], hour: 17, kwh: 80 });
    const without = carOf(t).sold;
    must(setCarRule(t, 'sell', true));
    assert(without === 0 && carOf(t).sold > 0, 'only sells when told to');
    const sun = garage({ rules: ['solar'], hour: 12, kit: ['solar', 'solar', 'solar'] });
    const [a, b] = [power({ ...sun, car: { ...sun.car, rules: [] } }), power(sun)];
    assert(b.car.sun > 0 && b.flow.sold < a.flow.sold && b.car.mains === 0);
  }),
  'car: a flat car upsets people more than any dead service': () => {
    const s = garage({ kwh: 4 });
    const flat = carReasons(s, carOf(s), true).find(([why]) => why.includes('4%'))[1];
    for (const def of services.values()) assert(-flat > (def.household ?? 0) * BALANCE.approval.brokenPromise, `${def.name} is worse`);
    const t = calm(() => { const x = garage({ kwh: 2, link: null }); Object.assign(x, { hour: 7 * 24 + 7 }); const was = x.approval; hourOf(x); assert(x.approval < was - 5 && !x.car.trip); return x; });
    equal(t.active.map((i) => [i.id, i.targetName]), [['car-flat', `${Math.round(percentOf(t))}%`]]);
  },
  'car: it updates itself just before it is wanted': () => calm(() => {
    const s = garage({ kwh: 90, rules: ['always'] });
    s.hour = 7 * 24 + 6;
    C.update = 1;
    hourOf(s);
    assert(s.active.some((i) => i.id === 'car-update'));
    s.hour++;
    equal(carOf(s).mode, 'busy');
    hourOf(s);
    equal(s.car.trip, null, 'nobody is going anywhere');
    const def = OPS.decideIncident && s.active.find((i) => i.id === 'car-update');
    must(perform(s, 'decideIncident', [def.uid, 'bodge']));
    equal(carOf(s).mode, 'give');
  }),
  'car: saves keep it, older saves get one with nothing in it, and nonsense does not get in': () => {
    const s = garage({ rules: ['cheap', 'cut'] });
    sendCar(s, { who: 'kit', why: 'Away.', hours: 4, kwh: 10 });
    s.car.booked = { export: s.hour + 5 };
    s.car.fitted = s.car.fitted.filter((x) => x !== 'export');
    equal(importSave(exportSave(s)).car, s.car);
    const old = JSON.parse(exportSave(s)); delete old.car;
    equal(importSave(JSON.stringify(old)).car, newGame().car);
    const bad = JSON.parse(exportSave(s));
    bad.car = { kwh: 1e9, trip: { who: 'nobody', why: 'x' }, fitted: ['wings', 'socket'], booked: { wings: 3 }, permit: 'maybe', link: 'magic', min: -5, ready: 99, keep: ['moon'], rules: ['x', 'cheap'], first: 'me', hand: 'up' };
    const { car } = importSave(JSON.stringify(bad));
    equal([car.kwh, car.trip, car.fitted, car.booked, car.permit, car.link, car.min, car.ready, car.keep, car.rules, car.first, car.hand], [100, null, ['socket'], {}, 'no', null, 40, 7, [], ['cheap'], null, null]);
    for (const args of [['handCar', ['fly']], ['setCar', ['kwh', 100]], ['setCarRule', ['nope', true]], ['linkCar', ['magic']], ['buyCarPart', ['wings']]]) refused(perform(s, ...args));
  },
  'car: a year of it, with everything on, and nothing goes wrong with the numbers': () => {
    const s = garage({ rules: RULES.map((x) => x.id), kit: ['r2u', 'solar', 'wallbattery'] });
    for (let i = 0; i < 24 * 360 && !s.ending; i++) {
      Object.assign(s, { approval: 70, sanity: 70, money: 50000 });
      if (i % 700 === 0) cut(s, 20);
      tick(s);
      if (s.pendingChoice) s.pendingChoice = null;
      s.chaos = 10;
      assert(Number.isFinite(s.car.kwh) && s.car.kwh >= 0 && s.car.kwh <= C.kwh && Number.isFinite(s.money));
    }
    assert(s.car.spent > 0 && s.car.saved > 0 && s.car.lost > 0 && s.car.carried > 0, JSON.stringify(s.car));
  },
};
