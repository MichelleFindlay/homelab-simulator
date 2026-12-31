// Works out everything that follows from the state: power, heat, network, status, money.
// Pure: it never changes the state, so the interface can call it freely.
import { BALANCE } from '../data/balance.js';
import { modeOf } from '../data/modes.js';
import { characters, hardware, mastered, services, upgrades, incidents, stageOf } from './content.js';
import { SUBJECTS } from '../data/learning.js';
import { MILESTONES } from '../data/milestones.js';
import { powerStatus } from './power.js';
import { generatorRunning } from './generator.js';
import { driverMul } from './driver.js';
import { poolStatus } from './pool.js';
import { clusterStatus, isOut } from './cluster.js';
import { networkStatus } from './network.js';
import { storageStatus, usageByDevice } from './storage.js';
import { serviceStatus, serviceFactor } from './services.js';
import { roomTemp, approvalReasons, sanityReasons, total } from './environment.js';
import { peopleStatus } from './people.js';
import { securityStatus } from './security.js';
import { ownHub } from './hub.js';
import { smartGroups, smartStatus, smartThings } from './smart.js';
import { isDead } from './cloud.js';
import { hosted } from './friends.js';
import { weatherAt } from './weather.js';
import { gardenStatus, inGarden } from './garden.js';
import { streetIncome, streetUp } from './finales.js';
import { packLab } from './shelf.js';
import { accessStatus } from './access.js';
import { climateStatus } from './climate.js';
import { partEffects, printerNoise, printerWatts } from './printer.js';
import { timeStatus } from './time.js';
import { radioStatus } from './radio.js';
import { poeStatus } from './poe.js';
import { meshNode } from './mesh.js';
import { ringStatus } from './ring.js';
import { staying } from './stories.js';
import { ispDemand, ispIncome, ispReady } from './isp.js';

const MULTIPLIERS = ['heatMul', 'noiseMul', 'fixTimeMul', 'incomeMul', 'repMul', 'dustMul', 'deliveryMul', 'jobMul', 'carryMul', 'circuitMul', 'solarMul', 'exportMul', 'genNoiseMul'];

function addMods(mods, effects) {
  for (const [key, value] of Object.entries(effects ?? {})) {
    if (MULTIPLIERS.includes(key)) mods[key] *= value;
    else mods[key] += value;
  }
}

/** What unresolved incidents are breaking right now. */
export function activeImpacts(state) {
  const out = { power: false, all: null, routes: [], down: new Map(), slow: new Map(), gps: false, poe: false, degradeDisks: new Set(), gardenOut: new Set(), approval: 0, sanity: 0 };
  for (const inc of state.active) {
    const def = incidents.get(inc.id);
    const impact = def.impact ?? {};
    const title = inc.buried ? 'Nobody knows why yet' : inc.unclear ? '???' : def.title;
    if (impact.power) out.power = true;
    out.routes.push(...(impact.routes ?? []));
    for (const id of impact.down ?? []) out.down.set(id, title);
    if (impact.all) out.all = title;
    if (impact.degradeTarget) out.slow.set(inc.target, title);
    if (impact.target) out.down.set(inc.target, title);
    if (impact.degradeDisk) out.degradeDisks.add(inc.target);
    if (impact.gps) out.gps = true;
    if (impact.poe) out.poe = true;
    if (impact.garden) out.gardenOut.add(inc.target);
    out.approval += impact.approval ?? 0;
    out.sanity += impact.sanity ?? 0;
  }
  return out;
}

export function derive(state) {
  const stage = stageOf(state);
  const mods = { circuitAdd: 0, extraW: 0, tankAdd: 0, autoStart: 0, cooling: 0, recover: 0, atmos: 0, rackAdd: 0, solarMul: 1, exportMul: 1, genNoiseMul: 1, tidy: 0, sanity: 0, approval: 0, heatMul: 1, noiseMul: 1, fixTimeMul: 1, incomeMul: 1, repMul: 1, dustMul: 1, deliveryMul: 1, jobMul: 1, carryMul: 1, circuitMul: 1 };
  const indoors = state.hw.filter((item) => !hardware.get(item.id).spot);
  const dust = indoors.reduce((n, item) => n + item.dust, 0) / Math.max(1, indoors.length);
  mods.heatMul *= 1 + BALANCE.dust.heat * dust;
  addMods(mods, characters.get(state.character)?.effects);
  addMods(mods, modeOf(state).effects);
  for (const id of state.upgrades) addMods(mods, upgrades.get(id).effects);
  for (const m of MILESTONES) if (state.milestones[m.id] !== undefined) addMods(mods, m.effects);
  addMods(mods, staying(state)?.effects);
  for (const id of mastered(state)) addMods(mods, SUBJECTS[id].bonus);
  for (const item of state.hw) if (item.status !== 'failed') addMods(mods, hardware.get(item.id).effects);

  mods.fixTimeMul *= driverMul(state);
  for (const effects of partEffects(state)) addMods(mods, effects);
  mods.extraW += printerWatts(state);

  const homeUp = Boolean(ownHub(state)) || (state.services.homeauto && !state.services.homeauto.busyWhy);
  if (homeUp) for (const g of smartGroups.values()) if (g.items.every((x) => state.smart[x.id] !== undefined && !isDead(state, x.id))) addMods(mods, g.bonus);
  mods.extraW += Object.keys(state.smart).length * 1.2;

  const impacts = activeImpacts(state);

  const busyByUid = new Map();
  const hosts = [];
  const usage = usageByDevice(state);
  for (const item of state.hw) {
    const def = hardware.get(item.id);
    if (!def.cpu) continue;
    const use = usage.get(item.uid);
    busyByUid.set(item.uid, use.cpu / def.cpu);
    hosts.push({ uid: item.uid, item, def, cpu: use.cpu, ram: use.ram });
  }

  const access = accessStatus(state);
  mods.deliveryMul *= access.delivery;

  let power = powerStatus(state, busyByUid, mods, impacts);
  const outdoors = power.devices.reduce((n, x) => n + (inGarden(x) ? x.watts : 0), 0);
  const heatW = power.on ? power.load - outdoors : 0;
  const climate = climateStatus(state, mods, roomTemp(state, heatW, mods), heatW, power.on && power.grid);
  const { temp } = climate;
  // The compressor is on the outside wall, so it uses electricity without warming the garage.
  if (climate.watts) { mods.extraW += climate.watts; power = powerStatus(state, busyByUid, mods, impacts); }
  const throttled = temp > BALANCE.throttleAt;
  if (throttled) for (const [uid, busy] of busyByUid) busyByUid.set(uid, busy / 0.65);

  const noise = (power.on
    ? state.hw.reduce((sum, item) => sum + (isOut(state, item) ? 0 : hardware.get(item.id).noise), 0) * mods.noiseMul + printerNoise(state) : 0)
    + (generatorRunning(state) ? BALANCE.generator.noise * mods.genNoiseMul : 0);

  let demand = 0;
  for (const id of Object.keys(state.services)) demand += services.get(id).up ?? 0;
  const friends = hosted(state);
  for (const f of friends) demand += f.up;
  if (state.radio.feed) demand += radioStatus(state, { powerOn: power.on, networkUp: true }).up;
  const network = networkStatus(state, demand + streetUp(state) + ispDemand(state), impacts, demand);
  const radio = radioStatus(state, { powerOn: power.on, networkUp: network.up });
  const poe = poeStatus(state, { powerOn: power.on, dead: impacts.poe });
  // Repairs are quicker when every log agrees about what happened first.
  const time = timeStatus(state, { powerOn: power.on, networkUp: network.up, blocked: impacts.gps });
  if (time.good) { mods.fixTimeMul *= BALANCE.time.fixTime; mods.tidy += BALANCE.time.tidy; }
  const garden = gardenStatus(state, impacts.gardenOut);

  const status = serviceStatus(state, { powerOn: power.on, network, impacts, garden, busyByUid, throttled, time, poe });

  let income = 0;
  let potential = 0;
  let repPerDay = 0;
  for (const [id, info] of Object.entries(status)) {
    const def = services.get(id);
    const factor = serviceFactor(info.status);
    income += def.income * factor;
    potential += def.income;
    repPerDay += info.status === 'down' ? -def.rep * BALANCE.downRepFactor : def.rep * factor;
    mods.sanity += def.sanity ?? 0;
    if (info.status === 'up') addMods(mods, def.effects);
  }

  // Friends pay, a little, as long as it works.
  if (power.on && network.up) for (const f of friends) { income += f.income; repPerDay += f.rep; mods.approval += f.approval ?? 0; }
  if (power.on && network.up && !network.onStandby) income += streetIncome(state);
  repPerDay += radio.rep + (meshNode(state) ? BALANCE.mesh.relay : 0);
  for (const f of friends) potential += f.income;
  const ispRevenue = ispReady(state) ? ispIncome(state) : 0;
  potential += ispRevenue;
  if (power.on && network.up && !network.onStandby) { income += ispRevenue; repPerDay += state.isp.customers * 0.04; }
  const security = securityStatus(state, status);
  security.risk *= access.risk * BALANCE.poe.camRisk ** poe.camsOn;
  income *= security.income;

  income *= mods.incomeMul;
  potential *= mods.incomeMul;
  if (repPerDay > 0) repPerDay *= mods.repMul;

  const chaosPerDay = Math.max(0, Object.keys(status).length * BALANCE.chaos.perService
    + state.hw.length * BALANCE.chaos.perDevice - mods.tidy);

  const d = {
    stage, mods, dust, impacts, power, pool: poolStatus(state, usage), cluster: clusterStatus(state), temp, throttled, noise, network, hosts,
    storage: storageStatus(state, usage), shelf: packLab(state),
    services: status, time, radio, poe, ring: ringStatus(state), security, access, climate, friends, garden, income, potential, repPerDay, chaosPerDay,
    net: income + BALANCE.wagePerMonth - power.monthlyCost - network.monthlyCost + climate.saving,
  };
  d.weather = weatherAt(state);
  d.smart = { ...smartStatus(state, status, power.on, network.up), of: smartThings.size };
  d.people = peopleStatus(state, d);
  d.approvalReasons = approvalReasons(state, d);
  d.sanityReasons = sanityReasons(state, d);
  d.approvalTarget = Math.min(100, Math.max(0, total(d.approvalReasons)));
  d.sanityTarget = Math.min(100, Math.max(0, total(d.sanityReasons)));
  return d;
}

/** Average uptime over the last 30 days, or null before anything has run. */
export function uptime(state) {
  const days = [...state.uptimeDays, state.today].filter((day) => day.total > 0);
  const all = days.reduce((n, day) => n + day.total, 0);
  return all ? (days.reduce((n, day) => n + day.up, 0) / all) * 100 : null;
}
