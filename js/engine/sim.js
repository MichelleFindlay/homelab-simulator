// One tick is one game hour. Nothing here knows about the page.
import { BALANCE } from '../data/balance.js';
import { hardware } from './content.js';
import { derive } from './derive.js';
import { maybeStartIncident, progressIncidents, startIncident } from './incidents.js';
import { endGame } from './actions.js';
import { exportPrice, runBatteries, tripChance } from './power.js';
import { runGenerator } from './generator.js';
import { runChores } from './scenes.js';
import { runPool } from './pool.js';
import { runCluster } from './cluster.js';
import { runDrill } from './drills.js';
import { runPeople } from './people.js';
import { runChanges } from './changes.js';
import { runSecurity } from './security.js';
import { runAutomation, wentWrong } from './automation.js';
import { runFriends } from './friends.js';
import { runAlerts } from './alerts.js';
import { runPile } from './pile.js';
import { runAuctions } from './auctions.js';
import { runMakers } from './cloud.js';
import { runFeuds } from './feuds.js';
import { runTemporary } from './temporary.js';
import { runReceipts } from './receipts.js';
import { runCat } from './cat.js';
import { runAccess } from './access.js';
import { runFiddler } from './fiddler.js';
import { runDriver } from './driver.js';
import { runPrinter } from './printer.js';
import { runCar } from './car.js';
import { runTime } from './time.js';
import { runStandby } from './standby.js';
import { runRadio } from './radio.js';
import { runMesh } from './mesh.js';
import { runFinales, runStreet } from './finales.js';
import { runIsp } from './isp.js';
import { runStudy } from './study.js';
import { runRing } from './ring.js';
import { runNeighbours } from './neighbours.js';
import { runMilestones } from './milestones.js';
import { keepRecord } from './record.js';
import { runAtticRisk } from './attic.js';
import { ACHIEVEMENTS } from '../data/achievements.js';
import { failureChance } from './storage.js';
import { progressParcels } from './parcels.js';
import { chance } from './rng.js';
import { temper } from './luck.js';
import { clamp, log } from './state.js';

const HOURS_PER_MONTH = 720;

export function tick(state) {
  if (state.ending || state.pendingChoice) return;
  state.hour++;
  finishInstalls(state);
  runChanges(state);
  runStudy(state);
  runPool(state);
  runChores(state);
  runCluster(state);
  const d = derive(state);
  accounts(state, d);
  meters(state, d);
  countUptime(state, d);
  runBatteries(state, d.power);
  runGenerator(state, d);
  runTime(state, d);
  runStandby(state, d);
  runRadio(state, d);
  runMesh(state, d);
  runDrill(state, d);
  runPeople(state, d);
  runSecurity(state);
  runAutomation(state, d);
  runFriends(state);
  runAlerts(state);
  runPile(state);
  runAuctions(state);
  runMakers(state);
  runFeuds(state);
  runTemporary(state);
  runReceipts(state);
  runCat(state, d);
  runAccess(state);
  runFiddler(state);
  runStreet(state, d);
  runRing(state);
  runIsp(state, d.network, d.power.on);
  runNeighbours(state);
  runMilestones(state, d);
  keepRecord(state, d);
  medals(state, d);
  progressParcels(state);
  progressIncidents(state, d);
  runDriver(state);
  runPrinter(state, d);
  runCar(state, d);
  if (d.power.grid && chanceIfAny(state, tripChance(d.power.ratio)) && !state.active.some((i) => i.id === 'trip')) startIncident(state, 'trip');
  if (state.hour % 24 === 0) daily(state, d);
  // Incidents may only pick from what is really there now, so work it out again.
  if (state.hour >= state.nextIncidentAt) maybeStartIncident(state, derive(state));
  if (state.hour % HOURS_PER_MONTH === 0) monthly(state);
  checkEndings(state);
  if (!state.ending) runFinales(state);
}

const chanceIfAny = (state, p) => p > 0 && chance(state, p);

function medals(state, d) {
  for (const a of ACHIEVEMENTS) if (state.medals[a.id] === undefined && a.test(state, d)) {
    state.medals[a.id] = state.hour;
    log(state, 'good', `Achievement: ${a.name}. ${a.desc}`);
  }
}

function finishInstalls(state) {
  for (const svc of Object.values(state.services)) {
    if (svc.busyWhy && state.hour >= svc.busyUntil) svc.busyWhy = null;
  }
}

function accounts(state, d) {
  const income = (d.income + BALANCE.wagePerMonth) / HOURS_PER_MONTH;
  const { flow } = d.power;
  const power = (flow.grid * BALANCE.pricePerKwh - flow.sold * exportPrice(d.mods)) / 1000;
  const internet = d.network.monthlyCost / HOURS_PER_MONTH;
  state.money += income - power - internet + d.climate.saving / HOURS_PER_MONTH;
  state.ledger.income += income;
  state.ledger.power += power;
  state.ledger.internet += internet;
  state.stats.earned += income;
  state.stats.kwh += flow.grid / 1000;
  state.stats.solarKwh += (flow.solar + flow.sold + (d.power.solar.now > flow.solar ? flow.charge : 0)) / 1000;
  if (state.money >= 0) state.negativeSince = null;
  else if (state.negativeSince === null) {
    state.negativeSince = state.hour;
    log(state, 'bad', `You are overdrawn. The bank will act in ${BALANCE.bankruptDays} days.`);
  }
}

function meters(state, d) {
  const drift = (now, target, perDay) => now + (target - now) * (perDay / 24);
  const before = { approval: state.approval, sanity: state.sanity };
  state.approval = clamp(drift(state.approval, d.approvalTarget, BALANCE.approval.drift) + d.impacts.approval / 24);
  state.sanity = clamp(drift(state.sanity, d.sanityTarget, BALANCE.sanity.drift) + d.impacts.sanity / 24);
  state.chaos = clamp(state.chaos + d.chaosPerDay / 24);
  state.rep = Math.max(0, state.rep + d.repPerDay / 24);
  if (before.approval >= 20 && state.approval < 20) log(state, 'bad', 'Household Approval is dangerously low. There have been meetings without you.', true);
  if (before.sanity >= 20 && state.sanity < 20) log(state, 'bad', 'Your Sanity is dangerously low. You have started pricing goats.', true);
}

function countUptime(state, d) {
  for (const { status } of Object.values(d.services)) {
    if (status === 'busy') continue;
    state.today.total++;
    if (status !== 'down') state.today.up++;
  }
}

function daily(state, d) {
  const { up, total } = state.today;
  state.uptimeDays.push(state.today);
  if (state.uptimeDays.length > 29) state.uptimeDays.shift();
  state.today = { up: 0, total: 0 };
  state.stats.streak = total > 0 && up === total ? state.stats.streak + 1 : 0;
  state.stats.bestUptimeDays = Math.max(state.stats.bestUptimeDays, state.stats.streak);
  wearAndTear(state, d);
  runAtticRisk(state);
  const room = state.active.length < BALANCE.incidents.maxActive;
  if (room && state.hour > 20 * 24 && chanceIfAny(state, d.security.risk)) startIncident(state, 'breach');
  else if (room && wentWrong(state)) startIncident(state, 'automation-oops');
}

function wearAndTear(state, d) {
  const f = BALANCE.failure;
  for (const item of state.hw) {
    if (item.status === 'failed') continue;
    const def = hardware.get(item.id);
    const isDisk = def.tags.includes('disk');
    item.wear = Math.min(1.5, item.wear + def.wearPerDay * (d.temp > 32 ? 1.6 : 1) * (1 + BALANCE.dust.wear * item.dust) * d.climate.wear);
    item.dust = Math.min(1, item.dust + (BALANCE.dust.perDay * d.mods.dustMul * (state.doorOpen ? BALANCE.dust.doorOpen : 1)));
    if (def.ups && !def.store && !item.dud && chance(state, BALANCE.ups.dudBase + BALANCE.ups.dudWear * item.wear)) item.dud = true;
    if (!isDisk && !def.cpu) continue;
    let p = isDisk ? failureChance(f.storageBase, f.storageWear, item.wear, d.temp) : failureChance(f.hostBase, f.hostWear, item.wear, d.temp);
    if (item.status === 'degraded') p = p * 3 + 0.004;
    p *= temper(state, item.uid) / 1.12; // the same number of failures, shared out unfairly
    if (!chance(state, p) || state.active.some((i) => i.target === item.uid)) continue;
    if (def.redundant && item.status === 'ok') {
      item.status = 'degraded';
      startIncident(state, 'raid-degraded', item.uid);
    } else {
      item.status = 'failed';
      startIncident(state, isDisk ? (def.tags.includes('sd') ? 'dead-sd' : 'dead-disk') : 'dead-host', item.uid);
    }
  }
}

function monthly(state) {
  const { income, power, internet, spent } = state.ledger;
  const pounds = (n) => `£${Math.round(n)}`;
  log(state, 'info', `Monthly statement: ${pounds(income)} in, ${pounds(power)} electricity, ${pounds(internet)} internet, ${pounds(spent)} on "essentials".`);
  state.ledger = { income: 0, power: 0, internet: 0, spent: 0 };
}

function checkEndings(state) {
  if (state.chaos >= 100) {
    state.pendingChoice = 'sentience';
    log(state, 'warn', 'Chaos reached 100. The lab has become aware, and would like a word.', true);
  } else if (state.approval <= 0) endGame(state, 'evicted');
  else if (state.sanity <= 0) endGame(state, 'burnout');
  else if (state.negativeSince !== null && state.hour - state.negativeSince >= BALANCE.bankruptDays * 24) endGame(state, 'bankrupt');
}
