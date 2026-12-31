// Picks incidents, and carries out Fix, Bodge and Ignore.
import { fixedWith, useDriver, valueOf } from './driver.js';
import { BALANCE } from '../data/balance.js';
import { modeOf } from '../data/modes.js';
import { hardware, incidents, nameOf, services, upgrades, stageOf } from './content.js';
import { meets } from './conditions.js';
import { applyEffects } from './effects.js';
import { clamp, log } from './state.js';
import { chance, pickWeighted, random } from './rng.js';
import { cableFor } from './drawer.js';
import { isMystery, owe } from './docs.js';
import { isBuried } from './alerts.js';
import { remember } from './temporary.js';
import { blame } from './record.js';
import { fondness, grit, temper } from './luck.js';

export const fillText = (text, inc) => text.replaceAll('{target}', inc.targetName ?? 'it').replaceAll('{cable}', cableFor(inc));
/** What an incident is called, if anybody wrote enough down to know. */
/** The incidents anybody knows about. The rest are somewhere in the alerts. */
export const visible = (state) => state.active.filter((i) => !i.buried);
export const titleOf = (inc) => (inc.unclear ? '???' : incidents.get(inc.id).title);

function targetsFor(state, def, derived) {
  if (def.target.service) {
    const tag = def.target.service;
    return Object.keys(state.services)
      .filter((id) => derived.services[id].status === 'up' && (tag === 'any' || services.get(id).tags.includes(tag)));
  }
  const busy = new Set(state.active.map((i) => i.target));
  return state.hw.filter((h) => h.status === 'ok' && !busy.has(h.uid) && hardware.get(h.id).tags.includes(def.target.hw)).map((h) => h.uid);
}

const targetName = (state, target) => {
  if (target == null) return null;
  if (typeof target === 'string') return services.get(target).name;
  return nameOf(state.hw.find((h) => h.uid === target));
};

export function isBlocked(state, id) {
  return state.upgrades.some((u) => upgrades.get(u).blocks?.includes(id));
}

export function eligible(state, derived) {
  const cooldown = BALANCE.incidents.cooldownDays * 24;
  return [...incidents.values()].filter((def) => {
    if (!def.weight || state.stage < def.stages[0] || state.stage > def.stages[1]) return false;
    if (state.active.some((i) => i.id === def.id) || isBlocked(state, def.id)) return false;
    const seen = state.seen[def.id];
    if (seen && !def.when?.flag && state.hour - seen.last < cooldown) return false;
    if (def.when?.flag && state.hour - state.flags[def.when.flag] < 6 * 24) return false; // let the bodge settle in
    return meets(def.when, state, derived) && (!def.target || targetsFor(state, def, derived).length > 0);
  });
}

export function startIncident(state, id, target = null) {
  const def = incidents.get(id);
  if (target != null && state.active.some((i) => i.target === target && i.id === id)) return null;
  const inc = {
    uid: state.nextUid++, id, target, targetName: targetName(state, target),
    at: state.hour, deadline: state.hour + BALANCE.incidents.patienceHours, fixUntil: null, unclear: isMystery(state),
  };
  if (isBuried(state)) inc.buried = true;
  if (inc.unclear) state.stats.mysteries++;
  if (def.clears) delete state.flags[def.clears];
  state.active.push(inc);
  applyEffects(state, def.start, inc);
  const seen = state.seen[id] ?? { count: 0, last: 0 };
  state.seen[id] = { count: seen.count + 1, last: state.hour };
  state.stats.incidents++;
  blame(state, inc);
  if (!inc.buried) log(state, 'warn', inc.unclear ? 'Incident: ???. There is a note. It is from you, and it is no help.' : `Incident: ${def.title}${inc.targetName ? ` (${inc.targetName})` : ''}.`, true);
  return inc;
}

const PRACTICE = 'loose-card';
/** Something small to learn on: the last memory card fitted has worked loose. Once a run. */
const practiceCard = (state) => state.hw.findLast((h) => h.status === 'ok' && hardware.get(h.id).tags.includes('sd'));
export const practising = (state) => state.active.find((i) => i.id === PRACTICE) ?? null;
export const canPractise = (state) => !state.seen[PRACTICE] && Boolean(practiceCard(state));
export function practise(state) {
  if (!canPractise(state)) return { ok: false, text: 'You have had your practice' };
  const inc = startIncident(state, PRACTICE, practiceCard(state).uid);
  inc.unclear = false;
  delete inc.buried;
  return { ok: true, text: '' };
}

export function scheduleNext(state) {
  const { meanDays, minDays } = BALANCE.incidents;
  const mean = meanDays[Math.min(state.stage, meanDays.length) - 1] * (1 - state.chaos / 220) * modeOf(state).every;
  const days = Math.min(mean * 2.2, minDays + -Math.log(1 - random(state)) * Math.max(1, mean - minDays));
  state.nextIncidentAt = state.hour + Math.round(days * 24);
}

export function maybeStartIncident(state, derived) {
  if (state.hour < state.nextIncidentAt) return;
  scheduleNext(state);
  if (state.active.length >= Math.max(BALANCE.incidents.maxActive, modeOf(state).active)) return;
  const options = eligible(state, derived);
  if (!options.length) return;
  const def = pickWeighted(state, options.map((o) => ({ value: o, weight: (o.weight * fondness(state, o.id) * (o.id === 'it-was-dns' ? modeOf(state).dns : 1)) / (1 + 2 * (state.seen[o.id]?.count ?? 0)) })));
  startIncident(state, def.id, def.target ? pickWeighted(state, targetsFor(state, def, derived).map((t) => ({ value: t, weight: typeof t === 'number' ? temper(state, t) : 1 }))) : null);
}

/** A part from the Drawer of Cables makes the next fix free. */
export const fixCost = (state, def, inc = null) => (state.drawer.part || inc?.tip === 'genius' ? 0 : Math.round(def.fix.cost * stageOf(state).costScale * modeOf(state).fix * (inc?.tip === 'old' ? 0.5 : 1)));
export function badIgnorePenalty(state) {
  const { costScale } = stageOf(state);
  return { money: Math.round(BALANCE.badIgnore.money * costScale), rep: Math.round(BALANCE.badIgnore.rep * costScale) };
}
/** Some of them put up a fight. The one you learn on does not. */
export const stubborn = (state, inc) => (inc.id === PRACTICE ? 1 : grit(state, inc));
/** Going and looking at the thing halves the time. */
export const fixHours = (derived, def, inPerson = false, unclear = false, tip = null, stubborn = 1) => Math.max(1, Math.round(def.fix.hours * stubborn * derived.mods.fixTimeMul * (inPerson ? 0.5 : 1) * (unclear ? 1.7 : 1) * (tip === 'genius' ? 0.5 : 1)));

const close = (state, inc) => { state.active = state.active.filter((i) => i !== inc); };

/** choice: fix | bodge | ignore. Returns null when it is allowed, or the reason it is not. */
export function whyNotDecide(state, inc, choice) {
  if (!inc) return 'That incident is over';
  if (inc.fixUntil !== null) return 'A fix is already under way';
  if (choice === 'fix' && state.money - fixCost(state, incidents.get(inc.id), inc) < -BALANCE.overdraft) return 'You cannot afford it';
  return null;
}

export function decide(state, inc, choice, derived, { byDefault = false, inPerson = false } = {}) {
  const def = incidents.get(inc.id);
  state.stats[choice]++;
  if (choice === 'fix') {
    const cost = fixCost(state, def, inc);
    if (inc.tip !== 'genius') state.drawer.part = false;
    owe(state, 1.5);
    state.money -= cost;
    state.ledger.spent += cost;
    inc.fixUntil = state.hour + fixHours(derived, def, inPerson, inc.unclear, inc.tip, stubborn(state, inc));
    const text = `Fixing "${def.title}": ${def.fix.label.toLowerCase()}.`;
    log(state, 'info', text);
    const used = useDriver(state, { value: valueOf(state, inc.target) });
    if (used.id) inc.driver = used.id;
    if (inc.tip === 'old' && chance(state, 0.4)) { state.chaos = clamp(state.chaos + 6); log(state, 'warn', 'The advice from 2009 has also switched on something called "legacy mode". Chaos +6.'); }
    return used.text ? `${text} ${used.text}` : text;
  }
  close(state, inc);
  if (choice === 'bodge') {
    owe(state, 5);
    remember(state, inc);
    applyEffects(state, def.bodge.effects, inc);
    const text = fillText(def.bodge.text, inc);
    log(state, 'warn', `Bodged. ${text}`, true);
    return text;
  }
  let roll = random(state);
  const outcome = def.ignore.outcomes.find((o) => (roll -= o.p) < 0) ?? def.ignore.outcomes.at(-1);
  applyEffects(state, outcome.effects, inc);
  if (!outcome.good) {
    const { money, rep } = badIgnorePenalty(state);
    applyEffects(state, { money, rep }, inc);
  }
  const text = fillText(outcome.text, inc);
  log(state, outcome.good ? 'good' : 'bad', `${byDefault ? 'Ignored by default' : 'Ignored'}. ${text}`, true);
  return text;
}

export function progressIncidents(state, derived) {
  for (const inc of [...state.active]) {
    if (inc.fixUntil !== null && state.hour >= inc.fixUntil) {
      const def = incidents.get(inc.id);
      close(state, inc);
      applyEffects(state, def.fix.effects, inc);
      state.chaos = clamp(state.chaos - BALANCE.chaos.fixRelief);
      log(state, 'good', `Fixed. ${fillText(def.fix.text, inc)}`, true);
      fixedWith(state, inc.driver);
    } else if (inc.fixUntil === null && state.hour >= inc.deadline) {
      decide(state, inc, 'ignore', derived, { byDefault: true });
    }
  }
}
