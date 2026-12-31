// Things in boxes: orders on their way, repairs left by neighbours, and whatever you are carrying.
// A parcel is { uid, kind: hw | upgrade | job | cardboard, id, where, at, x, z, ready }.
// where: transit -> drive -> carried -> garage or shelf (which adds a slot), or bench for repairs. at: the hour of its next event.
import { BALANCE } from '../data/balance.js';
import { hardware, jobs, stageOf, upgrades } from './content.js';
import { derive } from './derive.js';
import { addHardware, clamp, log } from './state.js';
import { pick, random } from './rng.js';
import { hears } from './radio.js';

const no = (text) => ({ ok: false, text });
const yes = (text) => ({ ok: true, text });

const CARDBOARD = new Map([['flat', { id: 'flat', name: 'Flattened Cardboard' }]]);
export const parcelDef = (p) => ({ hw: hardware, upgrade: upgrades, job: jobs, cardboard: CARDBOARD })[p.kind].get(p.id);
export const parcelName = (p) => (p.used ? p.used.name ?? `${parcelDef(p).name}, used` : parcelDef(p).name);
// Whose hands. Playing together, everybody has a pair. '' is the owner of the lab, and everyone when playing alone.
let hands = '';
export const setHands = (who) => { hands = who; };
export function actAs(who, fn) { const was = hands; hands = who; try { return fn(); } finally { hands = was; } }
export const carried = (state) => state.parcels.find((p) => p.where === 'carried' && (p.by ?? '') === hands) ?? null;
/** Puts down whatever is held by anybody who is not in the list. Returns whether anything was. */
export function letGo(state, here) {
  const dropped = state.parcels.filter((p) => p.where === 'carried' && !here.includes(p.by ?? ''));
  dropped.forEach((p, i) => Object.assign(p, { where: 'garage', x: 0.6 + (i % 3) * 0.6, z: 4.4 }));
  return dropped.length > 0;
}
const take = (p) => { p.where = 'carried'; if (hands) p.by = hands; else delete p.by; };
export const pendingHardware = (state) => state.parcels.filter((p) => p.kind === 'hw');
/** Rack servers and towers are carried slowly. */
export const isHeavy = (p) => p.kind === 'hw' && ((parcelDef(p).u ?? 0) >= 1 || (parcelDef(p).cells ?? 0) >= 4);
export const jobFee = (state, def) => Math.round(def.fee * stageOf(state).costScale * derive(state).mods.jobMul);

/** The first thing a new lab ever orders. A new lab has the computer and its memory card. */
const isFirstBox = (state, kind) => kind === 'hw' && state.stage === 1 && state.hw.length <= 2 && !pendingHardware(state).length;
/** Paid for: now somebody has to drive it here. Early on they hurry, because there is not much else to do. */
export function sendParcel(state, kind, id, speed = 1) {
  const { minHours, maxHours, firstHours, bench } = BALANCE.delivery;
  const usual = (minHours + random(state) * (maxHours - minHours)) * speed * (state.stage === 1 ? bench : 1);
  const hours = isFirstBox(state, kind) ? Math.min(firstHours, usual) : usual;
  const parcel = { uid: state.nextUid++, kind, id, where: 'transit', at: state.hour + Math.max(4, Math.round(hours)), x: 0, z: 0, ready: false };
  state.parcels.push(parcel);
  return parcel;
}

function scheduleJob(state) {
  state.nextJobAt = state.hour + Math.round((BALANCE.jobs.minDays + random(state) * BALANCE.jobs.spreadDays) * 24);
}

export function progressParcels(state) {
  for (const p of [...state.parcels]) {
    if (p.where === 'bench' && !p.ready && state.hour >= p.at) {
      p.ready = true;
      log(state, 'good', `${parcelName(p)} is mended. ${parcelDef(p).done} Take it to the repairs shelf to be paid.`);
    } else if (p.where === 'transit' && state.hour >= p.at) {
      p.where = 'drive';
      p.at = state.hour + BALANCE.delivery.outsideHours;
      log(state, 'info', `Delivered to the drive: ${parcelName(p)}.`);
    } else if (p.where === 'drive' && state.hour >= p.at) leftOutside(state, p);
  }
  if (state.hour >= state.recycling.nextAt) {
    if (state.recycling.bag) log(state, 'info', `The recycling was collected: ${state.recycling.bag} boxes, flattened. The crew left the bag in next door's hedge, as is the custom.`);
    state.recycling.bag = 0;
    state.recycling.nextAt = state.hour + BALANCE.cardboard.collectDays * 24;
  }
  if (state.hour >= state.nextJobAt) {
    scheduleJob(state);
    if (state.parcels.filter((p) => p.kind === 'job').length < BALANCE.jobs.maxWaiting) {
      const waiting = new Set(state.parcels.map((p) => p.id));
      const def = pick(state, [...jobs.values()].filter((j) => !waiting.has(j.id) && j.id !== state.lastJob));
      state.lastJob = def.id;
      state.parcels.push({ uid: state.nextUid++, kind: 'job', id: def.id, where: 'drive', at: state.hour + BALANCE.jobs.patienceDays * 24, x: 0, z: 0, ready: false });
      log(state, 'info', `Somebody has left a repair on the drive: ${def.name}. ${def.note}`);
    }
  }
}

function leftOutside(state, p) {
  if (p.kind === 'cardboard') {
    state.parcels = state.parcels.filter((x) => x !== p);
    state.approval = clamp(state.approval - 2);
    log(state, 'warn', 'Your cardboard blew the length of the street. Everyone now knows what you buy. Household Approval −2.');
    return;
  }
  if (p.kind === 'job') {
    state.parcels = state.parcels.filter((x) => x !== p);
    state.rep = Math.max(0, state.rep - parcelDef(p).rep);
    log(state, 'warn', `${parcelName(p)} was collected, unmended. The word used was "disappointed".`);
    return;
  }
  p.where = 'transit';
  const heard = hears(state, 'house'); // their doorbell went, and so did you
  p.at = state.hour + (heard ? BALANCE.radio.heard : BALANCE.delivery.neighbourHours);
  state.approval = clamp(state.approval - 1);
  log(state, 'warn', heard ? `You heard next door's doorbell on 433 MHz, and then your name. They have ${parcelName(p)}, and know that you know. It will be back this evening. Household Approval −1.` : `Next door took in your parcel, ${parcelName(p)}, and will bring it round when it suits them. Household Approval −1.`);
}

export function pickUp(state, uid) {
  const p = state.parcels.find((x) => x.uid === uid);
  if (!p || p.where === 'transit') return no('It is not here yet');
  if (p.where === 'carried') return no('Somebody has got it');
  if (carried(state)) return no('Your hands are full');
  if (p.where === 'bench' && !p.ready) return no('Still being mended');
  take(p);
  delete p.slot;
  return yes(`Carrying ${parcelName(p)}.`);
}

/** Puts down whatever you are holding, or hands a finished repair over at the repairs shelf. */
export function putDown(state, { outside = false, repairShelf = false, x = 0, z = 0 } = {}) {
  const p = carried(state);
  if (!p) return no('You are not carrying anything');
  if (repairShelf && (p.kind !== 'job' || !p.ready)) return no(p.kind !== 'job' ? 'Only finished repairs go on this shelf' : 'Finish mending it before handing it over');
  if (repairShelf && p.kind === 'job') {
    const def = parcelDef(p);
    const fee = jobFee(state, def);
    state.parcels = state.parcels.filter((q) => q !== p);
    state.money += fee;
    state.ledger.income += fee;
    state.stats.earned += fee;
    state.stats.jobs++;
    state.rep += def.rep * stageOf(state).costScale;
    const text = `${def.name} collected. You were paid £${fee}.`;
    log(state, 'good', text);
    return yes(text);
  }
  Object.assign(p, { where: outside ? 'drive' : 'garage', x, z });
  if (outside) p.at = state.hour + (p.kind === 'job' ? BALANCE.jobs.patienceDays * 24 : BALANCE.delivery.outsideHours);
  return yes(`Put down ${parcelName(p)}.${outside && p.kind === 'job' && p.ready ? ' Take it to the repairs shelf to get paid.' : ''}`);
}

export function putOnBench(state) {
  const p = carried(state);
  if (p?.kind !== 'job') return no('That does not need mending. Yet');
  if (p.ready) return no('It is mended. Take it to the repairs shelf to get paid');
  if (state.parcels.some((q) => q.where === 'bench')) return no('The bench is taken');
  p.where = 'bench';
  p.at = state.hour + Math.max(1, Math.round(parcelDef(p).hours));
  const text = `${parcelName(p)} is on the bench.`;
  log(state, 'info', text);
  return yes(text);
}

/** Unpacks what you are carrying. whyNotFit has already said yes. */
export function unpack(state) {
  const p = carried(state);
  state.parcels = state.parcels.filter((q) => q !== p);
  if (p.kind === 'hw') { const item = addHardware(state, p.id); if (p.used) { item.wear = p.used.wear; if (p.used.name) item.name = p.used.name; } }
  state.cardboard += isHeavy(p) ? 2 : 1;
  return p;
}

// ---- The storage shelf: three levels, two spaces each ----
const spacesFor = (p) => (isHeavy(p) ? 2 : 1);
function freeSlot(state, p) {
  const taken = new Set(state.parcels.filter((q) => q.where === 'shelf' && q !== p).flatMap((q) => (spacesFor(q) === 2 ? [q.slot, q.slot + 1] : [q.slot])));
  const need = spacesFor(p);
  for (let i = 0; i + need <= BALANCE.storage.spaces; i += need) if (!taken.has(i) && (need === 1 || !taken.has(i + 1))) return i;
  return -1;
}
export const spacesUsed = (state) => state.parcels.filter((p) => p.where === 'shelf').reduce((n, p) => n + spacesFor(p), 0);

export function whyNotStore(state) {
  const p = carried(state);
  if (!p) return 'You are not carrying anything';
  if (p.kind === 'cardboard') return 'Cardboard goes out in the recycling bag';
  return freeSlot(state, p) < 0 ? 'The storage shelf is full' : null;
}
/** Things on the shelf stay there until you want them. Nobody next door can take them in. */
export function store(state) {
  const why = whyNotStore(state);
  if (why) return no(why);
  const p = carried(state);
  p.slot = freeSlot(state, p);
  p.where = 'shelf';
  return yes(`${parcelName(p)} put on the storage shelf.`);
}
/** After loading a file: every box on the shelf gets a real space, or goes on the floor. */
export function tidyShelf(state) {
  const shelved = state.parcels.filter((p) => p.where === 'shelf');
  for (const p of shelved) p.where = 'garage';
  for (const p of shelved) {
    const need = spacesFor(p);
    const clash = state.parcels.some((q) => q.where === 'shelf' && q.slot < p.slot + need && p.slot < q.slot + spacesFor(q));
    if (!(p.slot >= 0) || p.slot + need > BALANCE.storage.spaces || p.slot % need || clash) p.slot = freeSlot(state, p);
    if (p.slot < 0) delete p.slot; else p.where = 'shelf';
  }
}

// ---- Cardboard ----
export const bagSpace = (state) => Math.max(0, BALANCE.cardboard.bag - state.recycling.bag);
const daysToCollection = (state) => Math.max(1, Math.ceil((state.recycling.nextAt - state.hour) / 24));
const bagFull = (state) => (bagSpace(state) ? null : `The bag is full. It is collected in ${daysToCollection(state)} ${daysToCollection(state) === 1 ? 'day' : 'days'}`);

export function whyNotTakeCardboard(state) {
  if (!state.cardboard) return 'There is no cardboard';
  return carried(state) ? 'Your hands are full' : null;
}
export function takeCardboard(state) {
  const why = whyNotTakeCardboard(state);
  if (why) return no(why);
  const n = Math.min(BALANCE.cardboard.hands, state.cardboard);
  state.cardboard -= n;
  state.parcels.push({ uid: state.nextUid++, kind: 'cardboard', id: 'flat', where: 'carried', at: 0, x: 0, z: 0, ready: false, n });
  take(state.parcels.at(-1));
  return yes(`Carrying ${n} flattened ${n === 1 ? 'box' : 'boxes'}.`);
}
export function whyNotRecycle(state) {
  return carried(state)?.kind === 'cardboard' ? bagFull(state) : 'You are not carrying any cardboard';
}
const binned = (state, n) => {
  state.recycling.bag += n;
  state.recycling.total += n;
  return yes(`${n} ${n === 1 ? 'box' : 'boxes'} in the recycling. ${bagSpace(state) ? 'You feel briefly responsible.' : 'That is the bag full.'}`);
};
export function recycle(state) {
  const why = whyNotRecycle(state);
  if (why) return no(why);
  const p = carried(state);
  const n = Math.min(p.n, bagSpace(state));
  p.n -= n;
  if (!p.n) state.parcels = state.parcels.filter((q) => q !== p);
  return binned(state, n);
}
/** The whole trip in one go, for playing from the laptop only. */
export const whyNotRecycleAll = (state) => (state.cardboard ? bagFull(state) : 'There is no cardboard');
export function recycleAll(state) {
  const why = whyNotRecycleAll(state);
  if (why) return no(why);
  const n = Math.min(state.cardboard, bagSpace(state));
  state.cardboard -= n;
  return binned(state, n);
}
