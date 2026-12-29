// Electricity: load, circuit limits, cost, where it comes from, and how long the batteries last.
import { BALANCE } from '../data/balance.js';
import { hardware, stageOf } from './content.js';
import { isOut } from './cluster.js';
import { generatorOf, generatorRunning } from './generator.js';
import { averageSun, sunAt } from './sun.js';
import { carFlow } from './car.js';
import { networkStatus } from './network.js';

/** Watts drawn by one device, given how busy its processor is (0 to 1). */
export function deviceWatts(def, busy = 0) {
  const [idle, max] = def.watts;
  return idle + (max - idle) * Math.min(1, Math.max(0, busy));
}

export const monthlyPowerCost = (watts) => (watts * 24 * 30 / 1000) * BALANCE.pricePerKwh;

/** Hours a battery can carry a load. */
export const runtimeHours = (wh, watts) => (watts > 0 ? (wh * BALANCE.ups.efficiency) / watts : Infinity);

/** What is in a battery now. honest: false gives what the front panel claims, which knows nothing of dead cells. */
export function batteryWh(item, honest = true) {
  const { wh } = hardware.get(item.id).ups;
  return wh * item.charge * (1 - 0.5 * Math.min(1, item.wear)) * (honest && item.dud ? 0.02 : 1);
}

export function upsStatus(state, load) {
  const units = state.hw.filter((h) => hardware.get(h.id).ups);
  if (!units.length) return null;
  const maxW = units.reduce((n, h) => n + hardware.get(h.id).ups.maxW, 0);
  const sum = (honest) => units.reduce((n, h) => n + batteryWh(h, honest), 0);
  const { upsTestedAt } = state;
  const ageDays = upsTestedAt === null ? null : Math.floor((state.hour - upsTestedAt) / 24);
  return {
    units, maxW, overloaded: load > maxW, wh: sum(true),
    runtime: runtimeHours(sum(true), load), claimed: runtimeHours(sum(false), load),
    charge: units.reduce((n, h) => n + h.charge, 0) / units.length,
    ageDays, tested: ageDays !== null && ageDays <= BALANCE.ups.freshDays,
  };
}

const HOLDS = (item) => { const { wh } = hardware.get(item.id).ups; return wh * (1 - 0.5 * Math.min(1, item.wear)); };

/** One hour of charging, or of being the only thing keeping the lights on. */
export function runBatteries(state, power) {
  const { ups, flow } = power;
  if (!ups) return;
  const S = BALANCE.solar;
  if (power.grid) {
    const store = ups.units.filter((u) => hardware.get(u.id).store && u.status !== 'failed');
    const room = (u, to) => Math.max(0, to - u.charge) * HOLDS(u);
    const give = (total, amounts, sign) => { const all = amounts.reduce((n, x) => n + x, 0); if (all > 0) store.forEach((u, i) => { u.charge = Math.min(1, Math.max(0, u.charge + (sign * total * (amounts[i] / all)) / HOLDS(u))); }); };
    give(flow.charge, store.map((u) => room(u, 1)), 1);
    give(flow.topUp, store.map((u) => room(u, S.reserve)), 1);
    give(flow.battery / BALANCE.ups.efficiency, store.map((u) => Math.max(0, u.charge - S.reserve) * HOLDS(u)), -1);
    for (const unit of ups.units) if (!store.includes(unit)) unit.charge = Math.min(1, unit.charge + BALANCE.ups.rechargePerHour);
    return;
  }
  for (const unit of ups.units) {
    if (flow.charge > 0) unit.charge = Math.min(1, unit.charge + flow.charge / ups.units.length / HOLDS(unit));
    else if (!power.on) unit.charge = ups.overloaded ? unit.charge : 0;
    else if (flow.battery > 0) unit.charge *= Math.max(0, 1 - flow.battery / BALANCE.ups.efficiency / ups.wh);
  }
}

/** What the panels could make this hour in watts, and through an average day at this time of year. */
export function solarStatus(state, mods) {
  const panels = state.hw.filter((h) => hardware.get(h.id).solarW && h.status !== 'failed');
  const peak = panels.reduce((n, h) => n + hardware.get(h.id).solarW * (1 - BALANCE.solar.dirt * h.dust) * (1 - 0.25 * Math.min(1, h.wear)), 0) * mods.solarMul;
  return { panels, peak, now: peak * sunAt(state), average: peak * averageSun(state.hour) };
}

/** Who is supplying what, in watts: the sun first, then batteries, then the generator or the mains. car: what the car is doing, when the mains is off. */
export function powerFlow(state, load, grid, ups, solar, mods, car = null) {
  const S = BALANCE.solar;
  const flow = { solar: 0, battery: 0, gen: 0, car: 0, grid: 0, charge: 0, topUp: 0, sold: 0, spare: 0 };
  const store = (ups?.units ?? []).filter((u) => hardware.get(u.id).store && u.status !== 'failed');
  const maxW = store.reduce((n, u) => n + hardware.get(u.id).ups.maxW, 0);
  const wh = (part) => store.reduce((n, u) => n + Math.max(0, part(u.charge)) * HOLDS(u), 0);
  if (grid) {
    flow.solar = Math.min(load, solar.now);
    const over = solar.now - flow.solar;
    flow.charge = Math.min(over, wh((c) => 1 - c), maxW);
    flow.sold = over - flow.charge;
    flow.battery = Math.min(load - flow.solar, wh((c) => c - S.reserve) * BALANCE.ups.efficiency, maxW);
    flow.topUp = Math.min(store.length * S.topUpW, wh((c) => S.reserve - c));
    flow.grid = load - flow.solar - flow.battery + flow.topUp;
    return flow;
  }
  // With no mains, panels need a battery to follow. Without one they switch off, for safety. One with seats will do.
  const sunshine = store.length || car?.mode === 'backup' ? solar.now : 0;
  const genW = generatorRunning(state) ? hardware.get(generatorOf(state).id).genW : 0;
  flow.solar = Math.min(load, sunshine);
  flow.car = car?.rack ? load - flow.solar : 0;
  flow.gen = Math.min(load - flow.solar - flow.car, genW);
  flow.battery = load - flow.solar - flow.car - flow.gen;
  if (ups && flow.battery < 1e-6) {
    flow.battery = 0;
    const room = ups.units.reduce((n, u) => n + (1 - u.charge) * HOLDS(u), 0);
    flow.charge = Math.min(room, sunshine - flow.solar + Math.min(2000, genW - flow.gen));
    flow.gen += Math.max(0, flow.charge - (sunshine - flow.solar));
  }
  flow.spare = Math.max(0, sunshine - flow.solar - flow.charge);
  return flow;
}

export function powerStatus(state, busyByUid, mods, impacts) {
  const devices = state.hw.map((item) => ({
    uid: item.uid, id: item.id,
    watts: isOut(state, item) ? 0 : deviceWatts(hardware.get(item.id), busyByUid.get(item.uid)),
  }));
  const load = devices.reduce((sum, d) => sum + d.watts, 0) + mods.extraW;
  const limit = (stageOf(state).circuitW + mods.circuitAdd) * mods.circuitMul;
  const grid = !(impacts.power || state.powerOutUntil > state.hour);
  const solar = solarStatus(state, mods);
  const units = state.hw.some((h) => hardware.get(h.id).ups);
  const online = state.car.link === 'cloud' && networkStatus(state, 0, impacts).up;
  const theCar = (rackW, sunW) => carFlow(state, { grid, online, rackW, sunW });
  const flow = powerFlow(state, load, grid, units ? { units: state.hw.filter((h) => hardware.get(h.id).ups) } : null, solar, mods, grid ? null : theCar(load, 0));
  // With the mains on, the car helps with what would have been bought, and drinks what would have been sold.
  const car = theCar(grid ? flow.grid - flow.topUp : load, grid ? flow.sold : flow.spare);
  if (car && grid) { flow.car = car.rack; flow.grid -= car.rack; flow.sold -= car.sun; } else if (car) car.rack = flow.car; // the sun may have done some of it
  // While the mains is on, the question is what the batteries would do if it went.
  const ups = upsStatus(state, grid ? load : flow.battery);
  // A battery that cannot last half an hour does not count as staying up.
  const onBattery = !grid && flow.battery > 0 && ups !== null && !ups.overloaded && ups.runtime >= 0.5;
  const on = grid || flow.battery === 0 || onBattery;
  const price = BALANCE.pricePerKwh;
  // The monthly figure is for an average day of this season, so it does not swing with every cloud.
  const used = Math.min(load, solar.average);
  const monthlyCost = monthlyPowerCost(load - used) - monthlyPowerCost(solar.average - used) * (S_EXPORT(mods) / price);
  return { devices, load, limit, ratio: load / limit, grid, ups, solar, flow, onBattery, on, car, sells: S_EXPORT(mods), onGenerator: !grid && flow.gen > 0, monthlyCost };
}
const S_EXPORT = (mods) => BALANCE.solar.export * mods.exportMul;
export const exportPrice = S_EXPORT;

/** Chance this hour that an overloaded circuit gives up. */
export const tripChance = (ratio) => (ratio <= 1 ? 0 : Math.min(0.9, (ratio - 1) * BALANCE.failure.tripPerHour + 0.01));
