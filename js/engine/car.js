// The Volt Face XL: seven seats and the biggest battery in the house. What it is doing with it, who has got it, and what it costs.
import { CIRCUITS, CUT_ERRANDS, ERRANDS, LINKS, PARTS, RULES, TRIPS } from '../data/car.js';
import { BALANCE } from '../data/balance.js';
import { HOUSEHOLD } from '../data/household.js';
import { startIncident } from './incidents.js';
import { clamp, log } from './state.js';
import { chance, pick, random } from './rng.js';
import { season } from './sun.js';
import { weatherAt } from './weather.js';

const C = BALANCE.car;
const no = (text) => ({ ok: false, text });
const yes = (text) => ({ ok: true, text });
export const partOfCar = new Map(PARTS.map((x) => [x.id, x]));
export const MINIMUMS = [10, 20, 40, 60, 80];
export const READY = [6, 7, 8, 9];
// booked: part -> the hour the installer has finished. permit: no | asked | yes. link: how the hub reaches it, and linkAt when that is still being set up.
// min: percent it never goes below for the house's sake. ready: the hour somebody wants it. keep: circuits that stay on in a power cut.
// first: which side wins when two rules disagree, or null for both. hand: what you told it yourself, and handDark whether that was in a power cut. trip: who has got it.
export const newCar = () => ({
  kwh: C.start, trip: null, fitted: [], booked: {}, permit: 'no', permitAt: null, link: null, linkAt: null, cloudOut: 0,
  min: 40, ready: 7, keep: ['rack', 'cold', 'lights'], rules: ['cheap', 'solar'], first: null, hand: null, handDark: false, updateUntil: 0,
  loops: 0, loopedAt: null, carried: 0, saved: 0, spent: 0, lost: 0,
});

export const hasCar = (state) => state.upgrades.includes('voltface');
export const carFitted = (state, id) => state.car.fitted.includes(id);
export const percentOf = (state) => (state.car.kwh / C.kwh) * 100;
export const rangeOf = (state) => Math.round(state.car.kwh * C.miles);
export const isAway = (state) => state.car.trip !== null;
export const isUpdating = (state) => state.car.updateUntil > state.hour;
const within = ([from, to], hour) => hour % 24 >= from && hour % 24 < to;
export const isCheap = (hour) => within(C.nightHours, hour);
export const isDear = (hour) => within(C.dearHours, hour);
/** Pounds a unit, on the tariff that comes with the car. Only what goes through the car is on it. */
export const priceAt = (hour) => (isCheap(hour) ? C.night : isDear(hour) ? C.dear : BALANCE.pricePerKwh);
export const sellsAt = (hour, usual) => (isDear(hour) ? Math.max(C.sellDear, usual) : usual);

/** The cloud wants the internet, and the street's internet goes off when the street does. A wire in the wall wants nothing. */
export function linkWorks(state, grid, online) {
  const { link, linkAt, cloudOut } = state.car;
  if (!carFitted(state, 'butler') || !link || linkAt !== null) return false;
  return link === 'local' || (grid && online && cloudOut <= state.hour);
}
/** What each circuit is using this hour, in watts. */
export const houseLoads = (state, rackW) => Object.fromEntries(CIRCUITS.map((x) => [x.id, x.watts ? x.watts(state.hour % 24, season(state.hour)) : rackW]));

const untilReady = (state) => (((state.car.ready - (state.hour % 24)) + 24) % 24) || 24;
/** Hours of charging it would take to get to a percentage. */
export const hoursTo = (state, percent) => Math.max(0, ((percent - percentOf(state)) / 100) * C.kwh) / ((C.maxW / 1000) * C.inEff);

/** What it means to do this hour, and why: { mode, why, target, rules, linked }. mode: away | busy | dark | backup | charge | give | loop | hold. */
export function carOrders(state, grid, online) {
  const { car } = state;
  const linked = linkWorks(state, grid, online);
  const rules = linked ? car.rules.filter((id) => { const { needs } = RULES.find((x) => x.id === id); return !needs || carFitted(state, needs); }) : [];
  const out = (mode, why, target = C.target) => ({ mode, why, target, rules, linked, clash: null });
  if (car.trip) return out('away', 'It is unplugged');
  if (car.updateUntil > state.hour) return out('busy', 'It is updating itself');
  const percent = percentOf(state);
  if (!grid) {
    if (!carFitted(state, 'backup')) return out('dark', 'It has no Backup Switch, so it went off with the street');
    if (car.hand !== 'give' && !rules.includes('cut')) return out('dark', car.rules.includes('cut') && !linked ? 'The hub cannot reach it. Press the button yourself' : 'Nobody has told it to take over');
    return percent > car.min ? out('backup', 'It is running what you asked it to') : out('dark', 'It is down to your minimum');
  }
  if (car.hand === 'charge') return out('charge', 'Because you said so', 100);
  if (car.hand === 'give' && percent > car.min) return out('give', 'Because you said so');
  // Somebody needs it soon, and it is not going to be ready. This beats every rule.
  if (linked && percent < car.min && untilReady(state) <= Math.ceil(hoursTo(state, car.min))) return out('charge', `It has to be at ${car.min}% by ${car.ready}:00`, car.min);
  const charge = [];
  const give = [];
  if (!linked && percent < C.plainTarget) return out('charge', 'It is plugged in, and has been told nothing else', C.plainTarget);
  if (rules.includes('storm') && weatherAt(state) === 'storm' && percent < 100) charge.push('storm');
  if (rules.includes('cheap') && isCheap(state.hour) && percent < C.target) charge.push('cheap');
  if (percent > car.min) {
    if (rules.includes('always')) give.push('always');
    if (rules.includes('peak') && isDear(state.hour)) give.push('peak');
    if (rules.includes('sell') && isDear(state.hour)) give.push('sell');
  }
  const named = (ids) => ids.map((id) => RULES.find((x) => x.id === id).name).join(', and ');
  const target = charge.includes('storm') ? 100 : C.target;
  if (charge.length && give.length && !car.first) return { ...out('loop', `${named(charge)}. ${named(give)}. Both at once`, target), clash: [charge[0], give[0]] };
  if (charge.length && (!give.length || car.first === 'charge')) return out('charge', named(charge), target);
  if (give.length) return out('give', named(give));
  return out('hold', linked ? 'None of the rules want anything' : 'It is full enough');
}

/** Everything going in or out this hour, in watts. rack, house and sold come out of it. mains and sun go in. rackW: what the lab wants from the mains, or in a power cut, all of what it wants. */
export function carFlow(state, { grid, online, rackW, sunW }) {
  if (!hasCar(state)) return null;
  const { car } = state;
  const orders = carOrders(state, grid, online);
  const loads = houseLoads(state, rackW);
  const above = (percent) => Math.max(0, car.kwh - (percent / 100) * C.kwh) * 1000;
  const room = (percent) => (Math.max(0, (percent / 100) * C.kwh - car.kwh) * 1000) / C.inEff;
  const flow = { ...orders, loads, rack: 0, house: 0, sold: 0, mains: 0, sun: 0, cold: 0, on: [], shed: [] };
  const sips = orders.linked && orders.rules.includes('solar');
  if (orders.mode === 'backup') {
    const on = CIRCUITS.map((x) => x.id).filter((id) => car.keep.includes(id));
    const total = () => on.reduce((n, id) => n + loads[id], 0);
    // More than it can manage, or more than there is: the hungriest goes first.
    while (on.length && total() > Math.min(C.maxW, above(car.min) * C.outEff)) flow.shed.push(on.splice(on.reduce((most, id, i) => (loads[id] > loads[on[most]] ? i : most), 0), 1)[0]);
    flow.on = on;
    if (on.includes('rack')) flow.rack = rackW;
    flow.sun = Math.min(sunW, C.maxW, room(100));
    flow.house = on.reduce((n, id) => n + (id === 'rack' ? 0 : loads[id]), 0);
    return flow;
  }
  if (orders.mode === 'dark') {
    // The orange lead does not need anybody's permission.
    if (carFitted(state, 'socket') && above(car.min) * C.outEff > loads.cold) { flow.cold = Math.min(C.socketW, loads.cold); flow.on = ['cold']; }
    return flow;
  }
  if (orders.mode === 'away' || orders.mode === 'busy') return flow;
  const half = orders.mode === 'loop' ? 0.5 : 1; // both at once is half an hour of each
  if (orders.mode === 'charge' || orders.mode === 'loop') {
    const into = Math.min(C.maxW * half, room(orders.target));
    flow.sun = sips ? Math.min(sunW, into) : 0;
    flow.mains = into - flow.sun;
  }
  if (orders.mode === 'give' || orders.mode === 'loop') {
    let left = Math.min(C.maxW * half, above(car.min) * C.outEff);
    const take = (watts) => { const n = Math.min(left, Math.max(0, watts)); left -= n; return n; };
    flow.rack = take(rackW * half);
    flow.house = car.hand === 'give' || orders.rules.includes('peak') || orders.rules.includes('sell') ? take(Object.entries(loads).reduce((n, [id, w]) => n + (id === 'rack' ? 0 : w), 0) * half) : 0;
    if (orders.rules.includes('sell') && isDear(state.hour)) flow.sold = take(C.maxW);
  }
  if (sips && orders.mode === 'hold') flow.sun = Math.min(sunW, C.maxW, room(100));
  return flow;
}
/** How the charge changes in an hour of that, in kWh. Some of it is lost each way. */
export const chargeChange = (flow) => ((flow.mains + flow.sun) * C.inEff - (flow.rack + flow.house + flow.sold + flow.cold) / C.outEff) / 1000;
export const lossOf = (flow) => ((flow.mains + flow.sun) * (1 - C.inEff) + (flow.rack + flow.house + flow.sold + flow.cold) * (1 / C.outEff - 1)) / 1000;
/** How long it could run the circuits you chose, from now down to your minimum, at what they are using now. */
export function carRuntime(state, rackW) {
  const loads = houseLoads(state, rackW);
  const watts = state.car.keep.reduce((n, id) => n + loads[id], 0);
  const usable = Math.max(0, state.car.kwh - (state.car.min / 100) * C.kwh) * 1000 * C.outEff;
  return { watts, hours: watts > 0 ? usable / watts : Infinity, tooMuch: watts > C.maxW };
}

/** What the household makes of it. Each entry is [label, points]. */
export function carReasons(state, flow, grid) {
  if (!hasCar(state) || !flow) return [];
  const out = [['Seven seats', 3]];
  const percent = percentOf(state);
  if (!state.car.trip && percent < C.low) out.push([`The car has ${Math.round(percent)}% in it`, -(C.lowApproval + (1 - percent / C.low) * (C.emptyApproval - C.lowApproval))]);
  if (!grid) {
    const kept = flow.on.filter((id) => id !== 'rack').length;
    if (kept) out.push([flow.mode === 'backup' ? 'The car is keeping the house going' : 'The peas are safe', kept * 2]);
    if (flow.mode === 'dark' && percent > state.car.min) out.push(['The house is dark, beside a full battery', -C.darkApproval]);
    if (flow.mode === 'backup' && flow.on.includes('rack') && !flow.on.includes('lights')) out.push(['The rack has electricity, and the hall does not', -C.darkApproval]);
  }
  return out;
}

// ---- Things you can ask for ----
const pay = (state, n) => { state.money -= n; state.ledger.spent += n; };
const noCar = (state) => (hasCar(state) ? null : 'You have not got a car like that');
export function whyNotPart(state, id) {
  const def = partOfCar.get(id);
  if (!def) return 'No such thing';
  const missing = def.needs?.find((x) => !carFitted(state, x));
  return noCar(state) ?? (carFitted(state, id) ? 'Fitted' : state.car.booked[id] !== undefined ? 'The installer is on the way'
    : missing ? `Needs the ${partOfCar.get(missing).name}` : def.permit && state.car.permit !== 'yes' ? 'The network operator has to say yes first' : state.money < def.price ? `Needs £${def.price}` : null);
}
function fitted(state, id) {
  delete state.car.booked[id];
  state.car.fitted = PARTS.map((x) => x.id).filter((x) => x === id || carFitted(state, x));
}
export function buyCarPart(state, id) {
  const why = whyNotPart(state, id);
  if (why) return no(why);
  const def = partOfCar.get(id);
  pay(state, def.price);
  if (def.hours) state.car.booked[id] = state.hour + def.hours; else fitted(state, id);
  const text = def.hours ? `${def.name}: booked. Somebody will come between eight and never.` : `${def.name}: fitted.`;
  log(state, 'info', text);
  return yes(text);
}
export const whyNotPermit = (state) => noCar(state) ?? (state.car.permit === 'yes' ? 'They have said yes' : state.car.permit === 'asked' ? 'They are thinking about it' : carFitted(state, 'charger') ? null : 'They want the serial number of the Two-Way Charger');
export function askPermit(state) {
  const why = whyNotPermit(state);
  if (why) return no(why);
  Object.assign(state.car, { permit: 'asked', permitAt: state.hour + C.permitDays * 24 });
  const text = 'Form sent to the network operator. It asked for a drawing of the car. You have drawn the car.';
  log(state, 'info', text);
  return yes(text);
}
export function whyNotLinkCar(state, id) {
  const def = LINKS.find((x) => x.id === id);
  if (!def) return 'No such thing';
  return noCar(state) ?? (!carFitted(state, 'butler') ? 'Needs the Home Butler Hub' : state.car.link === id ? (state.car.linkAt === null ? 'Connected' : 'You are on page 60 of the thread') : state.money < def.price ? `Needs £${def.price}` : null);
}
export function linkCar(state, id) {
  const why = whyNotLinkCar(state, id);
  if (why) return no(why);
  const def = LINKS.find((x) => x.id === id);
  pay(state, def.price);
  Object.assign(state.car, { link: id, linkAt: def.hours ? state.hour + def.hours : null, cloudOut: 0 });
  if (id === 'local') state.sanity = clamp(state.sanity - 4);
  return yes(id === 'local' ? 'You have started the thread at page 1. Four days. Sanity −4.' : 'Connected. The app has congratulated you, and would like to know where you are at all times.');
}
/** key: min, ready or first. */
export function setCar(state, key, value) {
  const allowed = { min: MINIMUMS, ready: READY, first: [null, 'charge', 'give'] }[key];
  if (noCar(state)) return no(noCar(state));
  if (!allowed?.includes(value)) return no('It does not have that setting');
  state.car[key] = value;
  return yes({ min: `It will keep ${value}% back for driving.`, ready: `Somebody wants it at ${value}:00.`, first: value === null ? 'Every rule is equal. This is how it starts.' : `If they argue, ${value === 'charge' ? 'charging' : 'the house'} wins.` }[key]);
}
const toggled = (order, list, id, on) => order.map((x) => x.id).filter((x) => (x === id ? on : list.includes(x)));
export function setCircuit(state, id, on) {
  const def = CIRCUITS.find((x) => x.id === id);
  if (noCar(state) || !def) return no(noCar(state) ?? 'There is no such circuit');
  state.car.keep = toggled(CIRCUITS, state.car.keep, id, on === true);
  return yes(on === true ? `${def.name}: stays on in a power cut.` : `${def.name}: goes off with everything else.`);
}
export function setCarRule(state, id, on) {
  const def = RULES.find((x) => x.id === id);
  if (noCar(state) || !def) return no(noCar(state) ?? 'There is no such rule');
  if (on === true && def.needs && !carFitted(state, def.needs)) return no(`Needs ${partOfCar.get(def.needs).name}`);
  state.car.rules = toggled(RULES, state.car.rules, id, on === true);
  return yes(`${def.name}: ${on === true ? 'on' : 'off'}.`);
}
/** what: charge, give, or null to leave it to the rules. */
export function whyNotHand(state, what, grid) {
  if (noCar(state)) return noCar(state);
  if (state.car.trip) return 'Somebody is using it';
  if (isUpdating(state)) return 'It is updating itself';
  if (what === 'charge') return !grid ? 'There is nothing to charge it from' : percentOf(state) > 99.5 ? 'It is full' : null;
  if (what !== 'give') return null;
  if (!grid && !carFitted(state, 'backup')) return 'Needs the Backup Switch';
  if (!carFitted(state, 'house')) return 'Needs the Whole-House Supply';
  return percentOf(state) <= state.car.min ? 'It is down to your minimum. You could lower that' : null;
}
export function handCar(state, what, grid) {
  if (![null, 'charge', 'give'].includes(what)) return no('It does not do that');
  const why = whyNotHand(state, what, grid);
  if (why) return no(why);
  Object.assign(state.car, { hand: what, handDark: !grid });
  return yes(what === 'charge' ? 'Charging, whatever it costs.' : what === 'give' ? (grid ? 'The car is running the house.' : 'You pressed the button. There was a clunk, and then a kettle.') : 'Left to its own devices.');
}
/** What an incident can do to it. */
export function carEffect(state, { kwh = 0, first, update }) {
  const { car } = state;
  car.kwh = clamp(car.kwh + kwh, 0, C.kwh);
  if (first) car.first = first;
  if (update !== undefined) car.updateUntil = update ? state.hour + update : 0;
}

// ---- The hours going by ----
const nameOf = (id) => HOUSEHOLD.find((p) => p.id === id).name;
const trouble = (state, id) => state.active.some((i) => i.id === id);
function begin(state, id, about = null) {
  if (trouble(state, id)) return;
  const inc = startIncident(state, id);
  if (inc && about) inc.targetName = about;
}
export const tripToday = (hour) => TRIPS.find((t) => t.days.includes(Math.floor(hour / 24) % 7)) ?? null;
export function sendCar(state, { who, why, hours, kwh }) {
  Object.assign(state.car, { trip: { who, why, until: state.hour + hours, kwh: Math.min(kwh, Math.max(0, state.car.kwh - 1)) }, hand: null });
}
function departures(state, wasRunning, grid) {
  const { car } = state;
  const hour = state.hour % 24;
  const trip = tripToday(state.hour);
  if (trip && hour === car.ready) {
    if (isUpdating(state) || car.kwh < trip.kwh + C.spare) {
      state.approval = clamp(state.approval - C.flatApproval);
      state.people[trip.who] = clamp(state.people[trip.who] - 18);
      const why = isUpdating(state) ? 'It was updating itself' : `It had ${Math.round(percentOf(state))}% in it`;
      log(state, 'bad', `${nameOf(trip.who)} could not take the car for ${trip.name}. ${why}. There was a taxi, and a silence. Household Approval −${C.flatApproval}.`, true);
      if (!isUpdating(state)) begin(state, 'car-flat', `${Math.round(percentOf(state))}%`);
      return;
    }
    sendCar(state, { who: trip.who, why: trip.says, hours: trip.hours, kwh: trip.kwh });
    log(state, 'info', trip.says);
  } else if (!isUpdating(state) && percentOf(state) > 15 && chance(state, !grid ? C.cutErrand : hour >= 9 && hour < 21 ? C.errand : 0)) {
    const { who, why } = pick(state, grid ? ERRANDS : CUT_ERRANDS);
    const text = `${nameOf(who)} has taken the car: ${why}.`;
    sendCar(state, { who, why: text, hours: 2 + Math.floor(random(state) * 6), kwh: 8 + Math.round(random(state) * 22) });
    log(state, 'warn', `${text} Nobody said anything.`);
  } else return;
  if (wasRunning) begin(state, 'car-gone');
}

export function runCar(state, d) {
  if (!hasCar(state)) return;
  const { car } = state;
  const { grid } = d.power;
  const flow = d.power.car;
  for (const [id, at] of Object.entries(car.booked)) if (state.hour >= at) {
    fitted(state, id);
    log(state, 'good', `${partOfCar.get(id).name}: fitted. The installer had a biscuit, and said "you've got a lot going on in here".`);
  }
  if (car.permit === 'asked' && state.hour >= car.permitAt) {
    const lost = !state.flags['car-form'] && chance(state, C.permitLost);
    if (lost) { state.flags['car-form'] = state.hour; Object.assign(car, { permit: 'no', permitAt: null }); log(state, 'warn', 'The network operator has no record of your form. They do have your drawing. It is on the wall. Send it again.'); } else {
      Object.assign(car, { permit: 'yes', permitAt: null });
      log(state, 'good', 'The network operator has approved a car. You may plug it into a house.', true);
    }
  }
  if (car.linkAt !== null && state.hour >= car.linkAt) { car.linkAt = null; log(state, 'good', 'Home Butler and the car are talking to each other, in the house, with the door shut. Nobody else is invited.'); }

  // d was worked out for this hour, so this is what it has just done.
  car.kwh = clamp(car.kwh + chargeChange(flow), 0, C.kwh);
  car.lost += lossOf(flow);
  state.stats.solarKwh += flow.sun / 1000;
  if (grid) {
    // The lab's own bill has already gone down by what the car gave the rack, at the ordinary price.
    const saved = (flow.house * priceAt(state.hour) + flow.rack * (priceAt(state.hour) - BALANCE.pricePerKwh) + flow.sold * sellsAt(state.hour, d.power.sells)) / 1000;
    const spent = (flow.mains * priceAt(state.hour)) / 1000;
    state.money += saved - spent;
    state.ledger.power += spent - saved;
    car.saved += saved + (flow.rack * BALANCE.pricePerKwh) / 1000;
    car.spent += spent;
  } else if (flow.mode === 'backup') car.carried++;

  if (car.hand === 'charge' && (!grid || percentOf(state) > 99.5)) car.hand = null;
  if (car.hand === 'give' && (percentOf(state) <= car.min + 0.01 || (grid && car.handDark))) car.hand = null;
  car.loops = flow.mode === 'loop' ? car.loops + 1 : 0;
  if (car.loops === C.loopAfter && (car.loopedAt === null || state.hour - car.loopedAt > C.loopGap)) { car.loopedAt = state.hour; begin(state, 'car-loop'); }

  if (car.link === 'cloud' && state.hour % 24 === 0 && chance(state, C.cloudFails)) {
    car.cloudOut = state.hour + Math.ceil(random(state) * C.cloudHours);
    log(state, 'warn', 'The car\'s cloud is down. Your rules are in it. The app says "Hang tight!".');
  }
  if (car.trip) {
    if (state.hour < car.trip.until) return;
    car.kwh = clamp(car.kwh - car.trip.kwh, 0, C.kwh);
    log(state, 'info', `The car is back, with ${Math.round(percentOf(state))}% in it, and crisps.`);
    car.trip = null;
    return;
  }
  if (tripToday(state.hour + 1) && (state.hour + 1) % 24 === car.ready && !isUpdating(state) && chance(state, C.update)) {
    car.updateUntil = state.hour + C.updateHours;
    begin(state, 'car-update');
  }
  departures(state, flow.mode === 'backup', grid);
}
