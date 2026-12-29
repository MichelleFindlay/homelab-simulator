// The Spaghettron 3000: what it is doing, how likely that is to work, what it has made, and what happens when nobody is watching it.
import { ART_AT, FITTINGS, GEAR, MATERIALS, NEVER, PRINTS, QUEST_AFTER, SPOOL } from '../data/printer.js';
import { BALANCE } from '../data/balance.js';
import { applyEffects } from './effects.js';
import { startIncident } from './incidents.js';
import { clamp, log } from './state.js';
import { chance, random } from './rng.js';

const P = BALANCE.printer;
const no = (text) => ({ ok: false, text });
const yes = (text) => ({ ok: true, text });
// cal: how level it is, 0 to 1. fitted: what has been added to it. gear: 0 for fine, 1 for cracked, 2 for mended. from: who mended it, or is going to.
export const newPrinter = () => ({ job: null, fil: { basic: 500, tough: 0, heatproof: 0, flexible: 0 }, parts: [], fitted: [], cal: 0.55, wear: 0, scrap: 0, done: 0, failed: 0, art: false, gear: 0, from: null, gearAt: null, giftAt: null });
const unit = (n) => clamp(n, 0, 1);
export const materialOf = new Map(MATERIALS.map((x) => [x.id, x]));
export const printOf = new Map([...PRINTS, GEAR].map((x) => [x.id, x]));
export const fittingOf = new Map(FITTINGS.map((x) => [x.id, x]));

export const hasPrinter = (state) => state.upgrades.includes('printer');
export const fitted = (state, id) => state.printer.fitted.includes(id);
export const partOf = (state, id) => state.printer.parts.find((x) => x.id === id);
/** Printing, or prodding its own bed. */
export const busyPrinting = (state) => Boolean(state.printer.job);
export const isVented = (state, d) => state.doorOpen || state.upgrades.includes('door') || (d.climate.canRecover && d.climate.mode !== 'off');
const trouble = (state) => state.active.some((i) => i.id === 'printer-nest' || i.id === 'printer-smoke');

export function printerWatts(state) {
  if (!hasPrinter(state)) return 0;
  const { job } = state.printer;
  return (fitted(state, 'dryer') ? P.dryerW : 0) + (job ? (materialOf.get(job.mat)?.watts ?? 60) * (fitted(state, 'enclosure') ? 0.85 : 1) : 0);
}
export const printerNoise = (state) => (busyPrinting(state) ? P.noise * (fitted(state, 'enclosure') ? 0.45 : 1) : 0);
/** What the parts in place are worth. A bad one does less. */
export function partEffects(state) {
  return state.printer.parts.map(({ id, quality }) => {
    const good = 0.5 + quality / 2;
    return Object.fromEntries(Object.entries(printOf.get(id).effects).map(([key, n]) => [key, key.endsWith('Mul') ? 1 - (1 - n) * good : n * good]));
  });
}

/** Everything that decides whether it works, in points: { odds, causes: [[why, points]], risk, sits, softens }. */
export function oddsFor(state, d, id, matId) {
  const def = printOf.get(id);
  const mat = materialOf.get(matId);
  const { printer } = state;
  const causes = [[`${def.name}, on a good day`, def.base], [`${mat.name} filament`, mat.ease]];
  const cal = fitted(state, 'probe') ? Math.max(printer.cal, P.probeKeeps) : printer.cal;
  causes.push([`Calibration at ${Math.round(cal * 100)}%`, -(1 - cal) * P.calibration]);
  const wet = Math.max(0, d.climate.humidity - 45) / 50;
  causes.push([`Damp, ${Math.round(d.climate.humidity)}%${fitted(state, 'dryer') ? ', and a dryer' : ''}`, -wet * mat.damp * (fitted(state, 'dryer') ? 0.15 : 1)]);
  const cold = Math.max(0, 16 - d.temp) * (fitted(state, 'enclosure') ? 0.2 : 1);
  const hot = Math.max(0, d.temp - 32);
  causes.push([`The garage is at ${Math.round(d.temp)}°C`, -cold * 0.015 - hot * 0.012]);
  causes.push([`Nozzle ${Math.round(printer.wear * 100)}% worn`, -printer.wear * P.wear]);
  if (fitted(state, 'bed')) causes.push(['Textured Bed', 0.05]);
  if (fitted(state, 'enclosure')) causes.push(isVented(state, d) ? ['Enclosure, no draughts', 0.03] : ['Enclosure with nowhere for the air to go', -0.08]);
  if (printer.gear === 1) causes.push(['A cracked drive gear', -P.cracked]);
  if (printer.gear === 2 && printer.from === 'self') causes.push(['A gear it made itself, out of spite', 0.03]);
  const odds = clamp(causes.reduce((n, [, x]) => n + x, 0), 0.05, 0.97);
  return { odds, causes: causes.filter(([, x]) => Math.abs(x) >= 0.005), risk: riskFor(state, matId, def.hours), sits: Math.round(d.temp + def.near), softens: mat.heat };
}
const riskEach = (state, matId) => P.risk * (matId === 'heatproof' ? 1.5 : 1) * (fitted(state, 'alarm') ? 0.5 : 1) * (fitted(state, 'cutoff') ? 0.2 : 1);
/** The chance of something getting too hot over the whole print, if you leave it to it. */
export const riskFor = (state, matId, hours) => 1 - (1 - riskEach(state, matId)) ** hours;

const whyNotTouch = (state) => (!hasPrinter(state) ? 'You have not got a printer' : busyPrinting(state) ? 'It is busy' : trouble(state) ? 'See to what it did last time first' : null);
export function whyNotPrint(state, d, id, matId) {
  const never = NEVER.find((x) => x.id === id);
  if (never) return `No. ${never.why}`;
  const def = printOf.get(id);
  const mat = materialOf.get(matId);
  if (!def || !mat) return 'It does not know how to make that';
  const why = whyNotTouch(state);
  if (why) return why;
  if (id === 'gear' && state.printer.gear !== 1) return 'Its gear is fine';
  if (!d.power.on) return 'There is no electricity';
  if (mat.needs && !fitted(state, mat.needs)) return `${mat.name} needs the ${fittingOf.get(mat.needs).name}`;
  if (mat.needs && !isVented(state, d)) return 'The fumes have nowhere to go. Open the garage door, or fit the Vented Door';
  return state.printer.fil[matId] < def.grams ? `Needs ${def.grams} g of ${mat.name}` : null;
}
/** watch: whether you are going to sit with it. */
export function startPrint(state, d, id, matId, watch) {
  const why = whyNotPrint(state, d, id, matId);
  if (why) return no(why);
  const def = printOf.get(id);
  const { printer } = state;
  if (fitted(state, 'probe')) printer.cal = Math.max(printer.cal, P.probeKeeps);
  const { odds } = oddsFor(state, d, id, matId);
  printer.fil[matId] -= def.grams;
  const hours = matId === 'flexible' ? Math.max(1, Math.round(def.hours * (0.7 + random(state) * 1.1))) : def.hours;
  printer.job = { id, mat: matId, at: state.hour, until: state.hour + hours, odds, watch: watch === true };
  const text = `Printing: ${def.name}, in ${mat(matId)}. ${matId === 'flexible' ? 'It will be done when it is done.' : `${hours} hours.`} ${watch === true ? 'You have pulled up a chair.' : 'You have gone to do something else, and are thinking about it.'}`;
  log(state, 'info', text);
  return yes(text);
}
const mat = (id) => materialOf.get(id).name;
export function watchPrint(state, watch) {
  if (!state.printer.job || state.printer.job.id === 'level') return no('There is nothing to watch');
  state.printer.job.watch = watch === true;
  return yes(watch === true ? 'You sit down and watch the first layer. All of it.' : 'You leave it alone with its thoughts.');
}
export function stopPrint(state) {
  const { job } = state.printer;
  if (!job) return no('It is not doing anything');
  state.printer.job = null;
  if (job.id === 'level') return yes('It stops prodding.');
  const done = (state.hour - job.at) / Math.max(1, job.until - job.at);
  const waste = Math.round(printOf.get(job.id).grams * done);
  state.printer.scrap += waste;
  state.printer.fil[job.mat] += printOf.get(job.id).grams - waste;
  return yes(`Stopped. ${waste ? `${waste} g of it is scrap.` : 'It had barely started.'}`);
}
export function levelPrinter(state) {
  const why = whyNotTouch(state) ?? (state.printer.cal > 0.97 ? 'It is as level as the garage allows' : null);
  if (why) return no(why);
  state.printer.job = { id: 'level', mat: null, at: state.hour, until: state.hour + (fitted(state, 'probe') ? 1 : 2), odds: 1, watch: false };
  return yes(fitted(state, 'probe') ? 'The probe gets on with it.' : 'You slide a piece of paper under the nozzle, sixteen times, and feel for the drag.');
}

const short = (state, price) => (!hasPrinter(state) ? 'You have not got a printer' : state.money < price ? `Needs £${price}` : null);
const pay = (state, price) => { state.money -= price; state.ledger.spent += price; };
export const whyNotNozzle = (state) => short(state, P.nozzle) ?? whyNotTouch(state) ?? (state.printer.wear < 0.05 ? 'That one is nearly new' : null);
export function newNozzle(state) {
  const why = whyNotNozzle(state);
  if (why) return no(why);
  pay(state, P.nozzle);
  state.printer.wear = 0;
  return yes('New nozzle. The old one has gone in the drawer, with the other old ones.');
}
export const whyNotSpool = (state, id) => (materialOf.has(id) ? short(state, materialOf.get(id).price) ?? (state.printer.fil[id] >= P.mostGrams ? 'You have plenty of that' : null) : 'No such thing');
export function buySpool(state, id) {
  const why = whyNotSpool(state, id);
  if (why) return no(why);
  pay(state, materialOf.get(id).price);
  state.printer.fil[id] += SPOOL;
  return yes(`A kilo of ${mat(id)}. It is a kilo of string.`);
}
export const whyNotFit = (state, id) => (!fittingOf.has(id) ? 'No such thing' : fitted(state, id) ? 'Already fitted' : busyPrinting(state) ? 'Wait until it has finished' : short(state, fittingOf.get(id).price));
export function fitPrinter(state, id) {
  const why = whyNotFit(state, id);
  if (why) return no(why);
  const def = fittingOf.get(id);
  pay(state, def.price);
  state.printer.fitted = FITTINGS.map((x) => x.id).filter((x) => x === id || fitted(state, x));
  const text = `${def.name}: fitted. ${id === 'alarm' ? 'It is above the printer, and not in the drawer with its battery out.' : id === 'cutoff' ? 'It has its hand on the plug.' : 'The printer seems pleased, or is warming up.'}`;
  log(state, 'info', text);
  return yes(text);
}
/** Puts one in place, and throws the old one on the heap. */
function place(state, part) {
  const old = partOf(state, part.id);
  if (old && !old.bought) state.printer.scrap += printOf.get(part.id).grams;
  state.printer.parts = [...state.printer.parts.filter((x) => x.id !== part.id), part];
}
const shopPart = (state, id) => ({ id, mat: null, quality: 1, heat: 140, at: state.hour, bought: true });
export const whyNotBuyPart = (state, id) => (!PRINTS.find((x) => x.id === id)?.buy ? 'Nobody sells those' : partOf(state, id)?.bought ? 'You have a proper one' : short(state, printOf.get(id).buy));
export function buyPart(state, id) {
  const why = whyNotBuyPart(state, id);
  if (why) return no(why);
  pay(state, printOf.get(id).buy);
  place(state, shopPart(state, id));
  return yes(`${printOf.get(id).name}: bought, and fitted. It is smooth on every side, and has no story.`);
}

// ---- The Recursive Upgrade: the printer needs a part, and there is a printer right there ----
export const whyNotGear = (state, from) => (!hasPrinter(state) || state.printer.gear !== 1 ? 'Its gear is fine' : state.printer.gearAt !== null ? 'One is already on its way' : from === 'buy' ? short(state, P.gearPrice) : from === 'dave' ? null : 'Nobody by that name has one');
export function askGear(state, from) {
  const why = whyNotGear(state, from);
  if (why) return no(why);
  const { printer } = state;
  printer.from = from;
  if (from === 'buy') {
    pay(state, P.gearPrice);
    printer.gearAt = state.hour + 60;
    return yes('Ordered. It weighs nine grams and is coming in a box the size of a microwave.');
  }
  printer.gearAt = state.hour + 24;
  state.sanity = clamp(state.sanity - 3);
  return yes('Dave has one. Dave has had one since you mentioned it. He will bring it round tomorrow, and stay. Sanity −3.');
}
function mendGear(state, from) {
  Object.assign(state.printer, { gear: 2, from, gearAt: null });
  log(state, 'good', { self: 'The printer has printed the part that was broken in the printer. It is running on it now. You have told everybody, and nobody has understood why you are shouting.', dave: 'Dave has fitted his gear. It is purple. He would like it back, one day, and will bring it up at weddings.', buy: 'The proper gear has come, and fits. That is all there is to say about it.' }[from], true);
  if (from === 'self') state.sanity = clamp(state.sanity + 8);
}

export const whyNotArt = (state) => (state.printer.art ? 'One is enough. One was too many' : state.printer.scrap < ART_AT ? `Needs ${ART_AT} g of scrap. You have ${Math.round(state.printer.scrap)} g` : null);
export function makeArt(state) {
  const why = whyNotArt(state);
  if (why) return no(why);
  state.printer.scrap -= ART_AT;
  state.printer.art = true;
  state.sanity = clamp(state.sanity + 6);
  state.approval = clamp(state.approval - 4);
  const text = 'You have glued every failure together and called it "Untitled (Bed Adhesion)". It is on the end of the bench. It is terrible. Sanity +6, Household −4.';
  log(state, 'good', text, true);
  return yes(text);
}

// ---- The hours going by ----
function finish(state) {
  const { printer } = state;
  const { id, mat: matId, odds } = printer.job;
  printer.job = null;
  if (id === 'level') { printer.cal = 1; log(state, 'info', 'The printer is level. The bench is not, but they have reached an understanding.'); return; }
  const def = printOf.get(id);
  printer.cal = unit(printer.cal - (fitted(state, 'probe') ? 0.01 : 0.06));
  if (!chance(state, odds)) { spoil(state, def, 'It let go of the bed at about the half-way point, and carried on without it.', true); return; }
  printer.done++;
  if (id === 'gear') { mendGear(state, 'self'); return; }
  if (def.gift) {
    const fresh = printer.giftAt === null || state.hour - printer.giftAt >= P.giftDays * 24;
    if (fresh) { printer.giftAt = state.hour; applyEffects(state, def.gift); }
    log(state, 'good', fresh ? `${def.name}: finished. Kit has named it. It is already on the sofa, and under Pat.` : `${def.name}: finished. Kit has one. Kit says thank you, in the voice.`);
    return;
  }
  const m = materialOf.get(matId);
  const quality = Math.round(clamp(0.4 + odds * 0.5 + (random(state) * 2 - 1) * m.swing - (def.wants && def.wants !== matId ? 0.25 : 0), 0.1, 1) * 100) / 100;
  place(state, { id, mat: matId, quality, heat: Math.round(m.heat + (quality - 0.5) * 12), at: state.hour, bought: false });
  log(state, 'good', `${def.name}: printed and fitted. Quality ${Math.round(quality * 100)}%. ${quality > 0.85 ? 'You have run your thumb over it nine times.' : quality > 0.6 ? 'From this side, it is perfect.' : 'It is the right colour.'}`);
}
function spoil(state, def, why, nest) {
  const { printer } = state;
  printer.job = null;
  printer.failed++;
  printer.scrap += Math.round(def.grams * 0.9);
  log(state, 'warn', `${def.name}: failed. ${why}`);
  if (nest && !trouble(state) && (printer.failed === 1 || chance(state, P.nest))) startIncident(state, 'printer-nest');
}
/** It got too hot, with nobody there. */
function overheat(state, def) {
  if (fitted(state, 'cutoff')) { spoil(state, def, 'It got too hot, and the cut-off pulled the plug. Nothing else happened. This is what £22 looks like.', false); return; }
  spoil(state, def, 'Nobody was watching.', false);
  const inc = startIncident(state, 'printer-smoke');
  if (!inc) return;
  // Everybody knows about this one.
  delete inc.buried;
  inc.unclear = false;
  state.printer.wear = unit(state.printer.wear + 0.5);
  applyEffects(state, fitted(state, 'alarm') ? { approval: -3, sanity: -2 } : { approval: -10, sanity: -6 });
  log(state, 'bad', fitted(state, 'alarm') ? 'The smoke alarm went off, and you got there while it was still only a smell.' : 'There was no alarm, so it was the cat that told you.', true);
}
/** Once a day: does each printed thing hold? */
function wearParts(state, d) {
  for (const part of state.printer.parts) {
    if (part.bought) continue;
    const def = printOf.get(part.id);
    const over = d.temp + def.near - part.heat;
    if (!chance(state, over > 0 ? Math.min(0.6, 0.08 + over * 0.02) : P.fails * (1.2 - part.quality) ** 2)) continue;
    state.printer.parts = state.printer.parts.filter((x) => x !== part);
    state.printer.scrap += def.grams;
    const inc = state.active.length < BALANCE.incidents.maxActive ? startIncident(state, 'printer-soft') : null;
    if (inc) inc.targetName = def.name;
    log(state, 'warn', `${def.name}: ${over > 0 ? `gone soft. It was ${Math.round(d.temp + def.near)}°C in there, and it was good for ${part.heat}°C.` : 'snapped, along a layer, the way they do.'}`);
    return; // one a day is plenty
  }
}
/** The one that let go comes back as a proper one. See the incident. */
export function partBack(state, name) {
  const def = PRINTS.find((x) => x.name === name);
  if (def?.buy) place(state, shopPart(state, def.id));
}

export function runPrinter(state, d) {
  if (!hasPrinter(state)) return;
  const { printer } = state;
  if (printer.gearAt !== null && state.hour >= printer.gearAt) mendGear(state, printer.from);
  if (state.hour % 24 === 0) { printer.cal = unit(printer.cal - (fitted(state, 'probe') ? 0.002 : 0.01)); wearParts(state, d); }
  const { job } = printer;
  if (!job) {
    if (printer.gear === 0 && printer.done >= QUEST_AFTER) {
      printer.gear = 1;
      log(state, 'warn', 'The printer has cracked its own drive gear. It still goes, with a tick. Somebody could lend you one, or sell you one. Or there is the other way.', true);
    }
    return;
  }
  const def = printOf.get(job.id);
  if (!d.power.on) { if (def) spoil(state, def, 'The electricity went off, and it has forgotten where it was.', false); else printer.job = null; return; }
  if (def) {
    printer.wear = unit(printer.wear + P.wearPerHour * (job.mat === 'heatproof' ? 1.6 : 1));
    if (fitted(state, 'enclosure') && !isVented(state, d)) { state.approval = clamp(state.approval - 0.1); state.sanity = clamp(state.sanity - 0.1); }
    if (job.watch) state.sanity = clamp(state.sanity - P.watchSanity);
    else if (chance(state, riskEach(state, job.mat))) { overheat(state, def); return; }
  }
  if (state.hour >= job.until) finish(state);
}
