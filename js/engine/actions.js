// Everything the player can do. whyNot* functions return null when allowed, or a reason in plain words.
// Action functions return { ok, text }.
import { BALANCE } from '../data/balance.js';
import { NEXT_AFTER_LAST } from '../data/stages.js';
import { CHOICES, ENDINGS, SENTIENCE, STAY } from '../data/endings.js';
import { activities, hardware, lastStage, nameOf, links, services, stageOf, upgrades } from './content.js';
import { applyEffects, repairHardware, restoreTest, upsTest } from './effects.js';
import { doorTo } from './access.js';
import { decide, whyNotDecide } from './incidents.js';
import { log } from './state.js';
import { backupStatus, volumeUsed } from './storage.js';
import { hostsFor, hostUsage, volumesFor } from './services.js';
import { derive } from './derive.js';
import { clockGood } from './time.js';
import { dropFibre } from './fibre.js';
import { portStatus } from './network.js';
import { packShelf, racksOf } from './shelf.js';
import { MAX_PILE, onToPile } from './pile.js';
import { receipt } from './receipts.js';
import { makeChange } from './changes.js';
import { knowsSoon, startStudy, whyNotStudy } from './study.js';
import { happyHomes } from './neighbours.js';
import { atTrent } from './record.js';
import { owe, writeUp } from './docs.js';
import { cheerAll } from './people.js';
import { clusterStatus } from './cluster.js';
import { carried, parcelName, pendingHardware, pickUp, putDown, putOnBench, sendParcel, unpack } from './parcels.js';
import { chance } from './rng.js';
import { testRun } from './generator.js';
import { makeRoom, migrate, roomFor } from './migrate.js';
import { canLoop } from './finales.js';
import { ringStatus } from './ring.js';
import { drillStatus, startDrill, whyNotDrill } from './drills.js';

const no = (text) => ({ ok: false, text });
const yes = (text) => ({ ok: true, text });
const short = (state, cost) => (state.money < cost ? `Needs £${cost}` : null);

function spend(state, amount) {
  state.money -= amount;
  state.ledger.spent += amount;
}

// ---- Services ----
export function whyNotDeploy(state, id) {
  const def = services.get(id);
  if (!def || def.stage > state.stage) return 'Not available yet';
  if (state.services[id]) return 'Already running';
  const missing = (def.needs ?? []).filter((dep) => !state.services[dep]);
  if (missing.length) return `Needs ${missing.map((m) => services.get(m).name).join(' and ')} first`;
  if (short(state, def.cost)) return short(state, def.cost);
  if (def.time && !clockGood(state)) return 'Needs a time server that has locked on to the satellites';
  if (def.gpu && !state.hw.some((h) => hardware.get(h.id).gpu)) return 'Needs a computer with a GPU';
  if (!hostsFor(state, def).length && !roomFor(state, def)) return `No computer ${def.gpu ? 'with a GPU ' : ''}has ${def.ram} GB of memory free, even after moving things about`;
  if (!volumesFor(state, def).length) return `No disk has ${def.gb.toLocaleString('en-GB')} GB free`;
  return null;
}

export function deploy(state, id) {
  const why = whyNotDeploy(state, id);
  if (why) return no(why);
  const def = services.get(id);
  spend(state, def.cost);
  const free = hostsFor(state, def)[0];
  const room = free ? { uid: free.item.uid, plan: {} } : roomFor(state, def);
  makeRoom(state, room.plan);
  const shifted = Object.keys(room.plan).map((x) => services.get(x).name);
  state.services[id] = {
    host: room.uid, vol: volumesFor(state, def)[0].item.uid,
    busyUntil: state.hour + def.hours, busyWhy: 'install', downUntil: 0, copy: null,
  };
  if (id === 'backup') state.backup = { good: chance(state, BALANCE.backup.goodChance), testedAt: null };
  state.stats.peakServices = Math.max(state.stats.peakServices, Object.keys(state.services).length);
  owe(state, 1.2);
  const text = `Installing ${def.name}.${shifted.length ? ` ${shifted.length > 2 ? `${shifted.length} services` : shifted.join(' and ')} moved over to make room.` : ''}`;
  log(state, 'info', text, true);
  return yes(text);
}

export function whyNotRemove(state, id) {
  if (!state.services[id]) return 'Not running';
  const dependants = Object.keys(state.services).filter((s) => services.get(s).needs?.includes(id));
  return dependants.length ? `${dependants.map((s) => services.get(s).name).join(' and ')} needs it` : null;
}

export function remove(state, id) {
  const why = whyNotRemove(state, id);
  if (why) return no(why);
  delete state.services[id];
  if (id === 'backup') state.backup = { good: false, testedAt: null };
  state.active = state.active.filter((i) => i.target !== id);
  const text = `${services.get(id).name} retired. Someone will ask about it in six months.`;
  log(state, 'info', text);
  return yes(text);
}

/** kind: host | vol */
export function moveTargets(state, id, kind) {
  const def = services.get(id);
  const current = state.services[id][kind];
  return (kind === 'host' ? hostsFor(state, def) : volumesFor(state, def)).map((x) => x.item).filter((item) => item.uid !== current);
}

export function move(state, id, kind, uid) {
  const svc = state.services[id];
  if (!svc || !['host', 'vol'].includes(kind)) return no('Nothing to move');
  if (svc.busyUntil > state.hour) return no('It is busy, wait for it to finish');
  const to = moveTargets(state, id, kind).find((item) => item.uid === uid);
  if (!to) return no('No room there');
  return migrate(state, kind, { [id]: uid });
}

// ---- Hardware ----
export function whyNotOrder(state, id) {
  const def = hardware.get(id);
  if (!def || def.stage > state.stage) return 'Not available yet';
  // Boxes still on their way have already claimed their space.
  const coming = pendingHardware(state).map((p) => p.id);
  if (def.max && [...state.hw.map((h) => h.id), ...coming].filter((x) => x === id).length >= def.max) return `${def.max} is enough`;
  if (!packShelf([...state.hw.map((h) => h.id), ...coming, id], stageOf(state), racksOf(state)).fits) return def.u ? 'No room left in the rack' : 'No room for it on the shelves';
  const ports = portStatus(state);
  const claimed = coming.reduce((n, x) => n + (hardware.get(x).ports ?? 0) - (hardware.get(x).portsAdded ?? 0), 0);
  // Being short of ports only stops what needs one. A switch is how you get out of it.
  if (def.ports && def.ports > ports.total - ports.used - claimed) return 'No free network port, you need a switch';
  return short(state, def.price);
}

/** Pays for hardware. It turns up on the drive in a day or three. */
export function order(state, id) {
  const why = whyNotOrder(state, id);
  if (why) return no(why);
  const def = hardware.get(id);
  spend(state, def.price);
  atTrent(state, def.price);
  receipt(state, sendParcel(state, 'hw', id, derive(state).mods.deliveryMul), def.price);
  const text = `Ordered: ${def.name}. It will be left on the drive.`;
  log(state, 'info', text);
  return yes(text);
}

/** Whether the parcel in your hands can be put in place. */
export function whyNotFit(state) {
  const p = carried(state);
  if (!p) return 'You are not carrying anything';
  if (p.kind === 'job') return p.ready ? 'It is mended. Take it to the repairs shelf to get paid' : 'That goes on the workbench';
  if (p.kind === 'cardboard') return 'Cardboard goes out in the recycling bag';
  if (p.kind === 'upgrade') return null;
  const def = hardware.get(p.id);
  if (!packShelf([...state.hw.map((h) => h.id), p.id], stageOf(state), racksOf(state)).fits) return def.u ? 'No room left in the rack' : 'No room for it on the shelves';
  const ports = portStatus(state);
  if (def.ports && def.ports > ports.total - ports.used) return 'No free network port, fit a switch first';
  return null;
}

/** indoors: for smart home kit, which can live in the house or over the workbench. */
export function fit(state, indoors = false) {
  const why = whyNotFit(state);
  if (why) return no(why);
  const p = unpack(state);
  if (indoors === true && hardware.get(p.id)?.spot === 'house') state.hw.at(-1).inside = true;
  owe(state, 1);
  if (p.kind === 'upgrade') return yes(makeChange(state, p.id));
  const { ratio } = derive(state).power;
  const name = parcelName(p);
  const text = `${name} installed.${ratio > 1 ? ' The wiring is now overloaded.' : ''}`;
  log(state, ratio > 1 ? 'warn' : 'info', text, true);
  return yes(text);
}

/** The whole journey in one go, for playing from the laptop only. */
export function bringIn(state, uid) {
  const p = state.parcels.find((x) => x.uid === uid);
  const held = carried(state);
  if (held && held !== p) return no('Your hands are full');
  if (!held) { const up = pickUp(state, uid); if (!up.ok) return up; }
  const result = p.kind !== 'job' ? fit(state) : p.ready ? putDown(state, { repairShelf: true }) : putOnBench(state);
  if (!result.ok) putDown(state);
  return result;
}

/** Blows the dust out of some devices. */
export function clean(state, uids) {
  const dusty = state.hw.filter((h) => uids.includes(h.uid) && h.dust > 0.02);
  if (!dusty.length) return no('It is as clean as it is going to get');
  for (const item of dusty) item.dust = 0;
  return yes(`Dusted ${dusty.length === 1 ? hardware.get(dusty[0].id).name : `${dusty.length} devices`}. The dust has gone somewhere else.`);
}

/** Remembers what the electricity meter said, for next time. */
export function readMeter(state) {
  const last = state.meterRead;
  state.meterRead = { kwh: state.stats.kwh, hour: state.hour };
  return last;
}

export function setDoor(state, open) {
  doorTo(state, open);
  return yes(open ? 'The garage door is up.' : 'The garage door is down.');
}

export function whyNotSell(state, uid) {
  const item = state.hw.find((h) => h.uid === uid);
  if (!item) return 'It has already gone';
  const def = hardware.get(item.id);
  if (def.cpu && hostUsage(state, uid).ram > 0) return 'Services are running on it, move them first';
  if (def.gb && volumeUsed(state, uid) > 0) return 'Services are stored on it, move them first';
  if (def.portsAdded && item.status !== 'failed') {
    const ports = portStatus(state);
    if (ports.used > ports.total - def.portsAdded) return 'Its ports are in use';
  }
  if (state.active.some((i) => i.target === uid)) return 'Deal with its incident first';
  if (state.drill?.uid === uid) return 'It is unplugged for a test';
  return null;
}

export const resaleValue = (item) => (item.status === 'failed' ? 0
  : Math.round(hardware.get(item.id).price * BALANCE.resale * Math.max(0.3, 1 - item.wear * 0.6)));

/** Takes it out of the lab, wherever it is going next. */
function unplug(state, item) {
  const { uid } = item;
  state.hw = state.hw.filter((h) => h !== item);
  state.nodes = state.nodes.filter((n) => n !== uid);
  state.pool.disks = state.pool.disks.filter((n) => n !== uid);
  dropFibre(state, uid);
  state.poe.off = state.poe.off.filter((n) => n !== uid);
  for (const s of Object.values(state.services)) if (s.copy === uid) s.copy = null;
  if (hardware.get(item.id).genW) state.generator = { fuel: 0, ranAt: 0, on: false, auto: false };
}
export function whyNotRetire(state, uid) {
  const item = state.hw.find((h) => h.uid === uid);
  if (item?.status === 'failed') return 'It is dead. Even you would not keep that';
  if (item && hardware.get(item.id).spot && hardware.get(item.id).spot !== 'house') return 'It is bolted to something. Sell it instead';
  return whyNotSell(state, uid) ?? (state.pile.length >= MAX_PILE ? 'The pile has reached the light fitting' : null);
}
/** Not getting rid of it. Just putting it to one side. */
export function retire(state, uid) {
  const why = whyNotRetire(state, uid);
  if (why) return no(why);
  const item = state.hw.find((h) => h.uid === uid);
  unplug(state, item);
  onToPile(state, item);
  const text = `${nameOf(item)} is on the pile. You might need it. ${state.pile.length === 1 ? 'It is not a pile yet. It is one thing.' : `There are ${state.pile.length} things you might need.`}`;
  log(state, 'info', text);
  return yes(text);
}

export function sell(state, uid) {
  const why = whyNotSell(state, uid);
  if (why) return no(why);
  const item = state.hw.find((h) => h.uid === uid);
  const value = resaleValue(item);
  state.money += value;
  unplug(state, item);
  const text = `${nameOf(item)} ${value ? `sold for £${value}` : 'taken to the tip'}.`;
  log(state, 'info', text);
  return yes(text);
}

export const repairPrice = (item) => Math.round(hardware.get(item.id).price * BALANCE.repairCost);

export function whyNotRepair(state, uid) {
  const item = state.hw.find((h) => h.uid === uid);
  if (!item) return 'It has already gone';
  if (state.active.some((i) => i.target === uid)) return 'Deal with its incident first';
  if (item.status === 'ok' && item.wear < 0.3) return 'It is fine';
  return short(state, repairPrice(item));
}

/** Replaces a dead device like for like, or a worn one before it dies. Planned swaps lose nothing. */
export function repair(state, uid) {
  const why = whyNotRepair(state, uid);
  if (why) return no(why);
  const item = state.hw.find((h) => h.uid === uid);
  spend(state, repairPrice(item));
  const text = `${nameOf(item)} replaced${item.status === 'ok' ? ' before it could make a point' : ''}.`;
  log(state, 'good', text, true);
  repairHardware(state, uid, 'fix');
  return yes(text);
}

// ---- Upgrades and internet ----
export function whyNotUpgrade(state, id) {
  const def = upgrades.get(id);
  if (!def || def.stage > state.stage) return 'Not available yet';
  if (state.upgrades.includes(id)) return 'Already done';
  if (state.parcels.some((p) => p.kind === 'upgrade' && p.id === id)) return 'On its way';
  if (state.changes.some((c) => c.id === id)) return 'Booked in';
  if (def.after && !state.upgrades.includes(def.after) && !knowsSoon(state, def.after)) return `Needs ${upgrades.get(def.after).name}`;
  if (def.requiresLeasedLine && !state.links.some((id) => links.get(id)?.leased)) return 'Needs a leased line';
  if (def.requiresLink && !state.links.includes(def.requiresLink)) return `Needs ${links.get(def.requiresLink).name}`;
  if (def.requiresLinks?.some((link) => !state.links.includes(link))) return `Needs ${def.requiresLinks.filter((link) => !state.links.includes(link)).map((link) => links.get(link).name).join(' and ')}`;
  if (def.requiresAnyUpgrade && !def.requiresAnyUpgrade.some((upgradeId) => state.upgrades.includes(upgradeId))) return `Needs ${def.requiresAnyUpgrade.map((upgradeId) => upgrades.get(upgradeId).name).join(' or ')}`;
  if (def.requiresTag && !state.hw.some((h) => hardware.get(h.id).tags.includes(def.requiresTag))) return `Needs a ${[...hardware.values()].find((h) => h.tags.includes(def.requiresTag)).name}`;
  if (def.requiresService && !state.services[def.requiresService]) return `Needs ${services.get(def.requiresService).name}`;
  if (def.subject && whyNotStudy(state, id)) return whyNotStudy(state, id);
  if (state.rep < def.rep) return `Needs ${def.rep} Reputation`;
  return short(state, def.money);
}

/** Things you buy come in a box. Things you learn, and people who visit, do not. */
export const arrivesInBox = (def) => def.money > 0 && !def.visit;

export function upgrade(state, id) {
  const why = whyNotUpgrade(state, id);
  if (why) return no(why);
  const def = upgrades.get(id);
  spend(state, def.money);
  state.rep -= def.rep;
  if (def.money) atTrent(state, def.money);
  if (arrivesInBox(def)) {
    sendParcel(state, 'upgrade', id, derive(state).mods.deliveryMul);
    const text = `Ordered: ${def.name}. It will be left on the drive.`;
    log(state, 'info', text);
    return yes(text);
  }
  return yes(def.subject ? startStudy(state, id) : makeChange(state, id));
}

export function whyNotLink(state, id) {
  const def = links.get(id);
  if (!def || def.stage > state.stage) return 'Not available yet';
  const selectedAt = state.links.indexOf(id);
  if (selectedAt >= 0) return selectedAt === 0 ? 'Primary connection' : 'Standby connection';
  if (def.leased && state.links.filter((link) => links.get(link)?.leased).length >= 2) return 'You already have two leased lines';
  return null;
}

export function switchLink(state, id) {
  const why = whyNotLink(state, id);
  if (why) return no(why);
  const def = links.get(id);
  if (def.leased) {
    const leased = state.links.filter((link) => links.get(link)?.leased);
    if (leased.length === 0) state.links = [id];
    else if (leased.length === 1) state.links = [...state.links.filter((link) => links.get(link)?.leased), id];
    else state.links = [id, ...state.links.filter((link) => link !== id)];
  } else state.links = [id];
  const text = def.leased && state.links.length === 2
    ? `${def.name} added. The other leased line is available as a standby with BGP.`
    : `Internet changed to ${def.name}. You were only on hold for the length of a film.`;
  log(state, 'info', text);
  return yes(text);
}

// ---- Activities ----
export const activityCost = (state, def) => Math.round(def.cost * (def.costScales ? stageOf(state).costScale : 1));

export function whyNotActivity(state, id) {
  const def = activities.get(id);
  if (!def || def.stage > state.stage) return 'Not available yet';
  if (def.needsService && (!state.services[def.needsService] || state.services[def.needsService].busyUntil > state.hour)) return `Needs ${services.get(def.needsService).name} running`;
  if (def.needsTag && !state.hw.some((h) => hardware.get(h.id).tags.includes(def.needsTag))) return `Needs a ${[...hardware.values()].find((h) => h.tags.includes(def.needsTag)).name}`;
  if (def.special === 'powerDrill' && whyNotDrill(state, 'power')) return whyNotDrill(state, 'power');
  if (def.special === 'nodeDrill' && whyNotDrill(state, 'node')) return whyNotDrill(state, 'node');
  if (def.special === 'lineDrill' && whyNotDrill(state, 'line')) return whyNotDrill(state, 'line');
  if (def.special === 'genTest' && state.generator.fuel < 0.5) return 'There is no fuel in it';
  const ready = (state.activityAt[id] ?? -Infinity) + def.cooldownDays * 24;
  if (state.hour < ready) return `Again in ${Math.ceil((ready - state.hour) / 24)} days`;
  return short(state, activityCost(state, def));
}

export function doActivity(state, id) {
  const why = whyNotActivity(state, id);
  if (why) return no(why);
  const def = activities.get(id);
  spend(state, activityCost(state, def));
  state.activityAt[id] = state.hour;
  applyEffects(state, def.effects);
  if (id === 'docs') writeUp(state);
  if (id === 'dinner') cheerAll(state, 12);
  if (def.special === 'restoreTest') restoreTest(state);
  else if (def.special === 'upsTest') upsTest(state);
  else if (def.special === 'genTest') testRun(state);
  else if (def.special === 'powerDrill') startDrill(state, 'power');
  else if (def.special === 'nodeDrill') startDrill(state, 'node');
  else if (def.special === 'lineDrill') startDrill(state, 'line');
  else if (def.special === 'washPanels') {
    for (const x of state.hw) if (hardware.get(x.id).solarW) x.dust = 0;
    log(state, 'good', 'Panels washed, from a ladder, with a mop on a pole. The neighbours have taken photographs.');
  }
  else log(state, 'good', def.log);
  return yes(state.log.at(-1).text);
}

// ---- Incidents, stages and endings ----
export function decideIncident(state, uid, choice, inPerson = false) {
  const inc = state.active.find((i) => i.uid === uid);
  const why = whyNotDecide(state, inc, choice);
  return why ? no(why) : yes(decide(state, inc, choice, derive(state), { inPerson }));
}

/** How far along each part of a goal is. The goal can be a stage's, or a milestone's. */
export function goalItems(state, goal, d = derive(state)) {
  const running = Object.values(d.services).filter((s) => s.status === 'up' || s.status === 'degraded').length;
  const items = [
    { label: 'Money', have: Math.max(0, Math.floor(state.money)), need: goal.money, money: true },
    { label: 'Reputation', have: Math.floor(state.rep), need: goal.rep },
    { label: 'Services working', have: running, need: goal.services },
    { label: 'Upgrades fitted', have: state.upgrades.length, need: goal.upgrades },
  ].filter((i) => i.need !== undefined);
  if (goal.quietDays) items.push({ label: 'Days in a row with nothing down', have: Math.min(goal.quietDays, state.stats.streak), need: goal.quietDays });
  if (goal.testedBackup) items.push({ label: 'Backup restored in a test', have: backupStatus(state, BALANCE).state === 'tested' ? 1 : 0, need: 1 });
  if (goal.protectedServices) items.push({ label: 'Can lose a server and carry on', have: clusterStatus(state).safe.length, need: goal.protectedServices });
  if (goal.drills) {
    items.push({ label: 'Survived a power cut, in a test', have: drillStatus(state, 'power').passed ? 1 : 0, need: 1 });
    items.push({ label: 'Survived losing a server, in a test', have: drillStatus(state, 'node').passed ? 1 : 0, need: 1 });
  }
  if (goal.homes) {
    const ring = ringStatus(state);
    items.push({ label: 'Homes on your own fibre', have: ring.homes, need: goal.homes });
  }
  if (goal.happy) items.push({ label: 'Neighbours who would recommend you', have: happyHomes(state).length, need: goal.happy });
  if (goal.ring) {
    const ring = ringStatus(state);
    items.push({ label: 'Closed the ring', have: ring.closed ? 1 : 0, need: 1 });
    items.push({ label: 'Survived losing the main line, in a test', have: drillStatus(state, 'line').passed ? 1 : 0, need: 1 });
  }
  return items;
}
export function goalProgress(state) {
  const items = goalItems(state, stageOf(state).goal);
  return { items, met: items.every((i) => i.have >= i.need), last: state.stage === lastStage };
}

export function advanceStage(state) {
  const progress = goalProgress(state);
  if (!progress.met) return no('Not ready yet');
  if (progress.last) return no(`${NEXT_AFTER_LAST.name} is on order`);
  const { goal } = stageOf(state);
  spend(state, goal.money);
  state.rep -= goal.rep;
  state.stage++;
  state.stageHours.push(state.hour);
  const next = stageOf(state);
  applyEffects(state, next.onEnter);
  const text = `Moved to ${next.name}. ${next.place}.`;
  log(state, 'good', text, true);
  return yes(text);
}

export function endGame(state, id) {
  if (state.ending) return;
  state.ending = { id, hour: state.hour };
  state.pendingChoice = null;
  log(state, ENDINGS[id].win ? 'good' : 'bad', `The end: ${ENDINGS[id].title}.`, true);
}

/** From Resilience onwards there is nothing left to prove, so you may stop with your dignity intact. */
export const canSignOff = (state) => state.stage >= BALANCE.signOffStage && goalProgress(state).met;
export function signOff(state) {
  if (!canSignOff(state)) return no('Not ready yet');
  endGame(state, 'signoff');
  return yes('Signed off.');
}

/** What can be answered to the question on the screen. One answer to the lab is only there if it has the means. */
export const choicesFor = (state) => [...(CHOICES[state.pendingChoice]?.choices ?? []), ...(state.pendingChoice === 'sentience' && canLoop(state) ? [SENTIENCE.loop] : [])];
export function chooseEnding(state, id) {
  if (!choicesFor(state).some((c) => c.id === id)) return no('Not now');
  if (id === STAY) {
    state.declined[state.pendingChoice] = state.hour;
    state.pendingChoice = null;
    log(state, 'info', 'You carried on. It would be a shame to stop now, just when it nearly works.');
    return yes('You carried on.');
  }
  endGame(state, id);
  return yes('Understood.');
}
