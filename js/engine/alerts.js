// Monitoring fatigue. Everything you run tells you about everything. Somewhere in there is the one that matters.
import { CLUES, BY_HAND } from '../data/terminal.js';
import { FALSE_ALARMS } from '../data/words.js';
import { incidents, nameOf, services } from './content.js';
import { clamp, log } from './state.js';
import { chance, hashSeed } from './rng.js';

export const LEVELS = {
  all: { name: 'Everything', hint: 'Nothing is missed, until there is too much of it to read', each: 0.42 },
  rules: { name: 'What matters', hint: 'A fifth of the noise. Once in a while a rule is wrong', each: 0.09, rep: 80 },
  none: { name: 'Nothing', hint: 'Lovely. You find out about incidents when somebody rings', each: 0 },
};
const NOTICE = 60; // hours before somebody tells you
const LIST = 24;
export const alertsPerDay = (state) => (state.stage < 2 ? 0 : (Object.keys(state.services).length + state.hw.length) * LEVELS[state.alerts.level].each * (1 + state.chaos / 90));
export const buryChance = ({ stage, alerts: { level, unread } }) => (stage < 2 ? 0 : level === 'none' ? 1 : level === 'rules' ? 0.06 + clamp((unread - 80) / 300, 0, 0.5) : clamp((unread - 60) / 240, 0, 0.75));
export const isBuried = (state) => { const p = buryChance(state); return p > 0 && chance(state, p); };

/** Digs an incident out of the pile, however that happened. */
export function surface(state, inc, how) {
  if (!inc.buried) return;
  delete inc.buried;
  const late = Math.round(state.hour - inc.at);
  log(state, 'warn', `${how} "${inc.unclear ? '???' : incidents.get(inc.id).title}"${inc.targetName ? ` (${inc.targetName})` : ''} had been going on for ${late < 24 ? `${Math.max(1, late)} hours` : `${Math.round(late / 24)} days`}.`, true);
}
export function runAlerts(state) {
  const { alerts } = state;
  const now = alertsPerDay(state) / 24;
  alerts.total += now;
  alerts.unread = Math.min(999, alerts.unread + now);
  for (const inc of state.active) if (inc.buried && state.hour - inc.at >= NOTICE) {
    state.rep = Math.max(0, state.rep - 2 * state.stage);
    surface(state, inc, 'Somebody rang to ask whether you knew.');
  }
}
const pickFrom = (list, n) => list[n % list.length];
/** What the page shows, newest first. The one that matters looks exactly like the others. */
export function alertLines(state) {
  const { unread, total, gone } = state.alerts;
  const out = [];
  const names = [state.hw.map(nameOf), Object.keys(state.services).map((id) => services.get(id).name)];
  for (let n = Math.floor(total); n > 0 && out.length < Math.min(LIST, Math.floor(unread)); n--) {
    if (gone.includes(n)) continue;
    const dice = hashSeed(`${state.seed}alert${n}`);
    out.push({ key: `n${n}`, text: pickFrom(FALSE_ALARMS, dice).replaceAll('{d}', pickFrom(names[0], dice >>> 5)).replaceAll('{s}', pickFrom(names[1].length ? names[1] : ['Nothing'], dice >>> 7)) });
  }
  for (const inc of state.active) if (inc.buried) {
    const says = CLUES[inc.id]?.says?.[0] ?? BY_HAND[inc.id]?.[1] ?? incidents.get(inc.id).desc.split('. ')[0];
    out.splice(hashSeed(`where${inc.uid}`) % (out.length + 1), 0, { key: `i${inc.uid}`, text: `${inc.targetName ?? 'Lab'}: ${says.replaceAll('{unit}', inc.targetName ?? 'it').replaceAll('{target}', inc.targetName ?? 'it')}` });
  }
  return out;
}
/** Looks into one line. Finding the real one costs nothing but having read it. */
export function chase(state, key) {
  const inc = state.active.find((i) => i.buried && `i${i.uid}` === key);
  if (inc) {
    surface(state, inc, 'You spotted it in the alerts.');
    state.stats.spotted++;
    return { ok: true, text: 'That one was real. You found it by reading, like an animal.' };
  }
  const n = Number(String(key).slice(1));
  if (!alertLines(state).some((l) => l.key === key)) return { ok: false, text: 'It has gone' };
  state.alerts.gone = [...state.alerts.gone, n].slice(-60);
  state.alerts.unread = Math.max(0, state.alerts.unread - 1);
  return { ok: true, text: 'That was nothing. It will be nothing again tomorrow.' };
}
export const whyNotTriage = (state) => (state.alerts.unread < 5 && !state.active.some((i) => i.buried) ? 'There is hardly anything to read' : null);
export function triage(state) {
  const why = whyNotTriage(state);
  if (why) return { ok: false, text: why };
  const n = Math.floor(state.alerts.unread);
  const cost = n < 60 ? 1 : n < 200 ? 2 : 4;
  state.alerts.unread = 0;
  state.alerts.gone = [];
  state.sanity = clamp(state.sanity - cost);
  const real = state.active.filter((i) => i.buried);
  for (const inc of real) surface(state, inc, `Under ${n} other alerts:`);
  const text = real.length ? `You read ${n} alerts. ${real.length === 1 ? 'One of them was' : `${real.length} of them were`} real. Sanity −${cost}.` : `You read ${n} alerts. None of them were anything. Sanity −${cost}.`;
  return { ok: true, text };
}
export function whyNotLevel(state, id) {
  if (!Object.hasOwn(LEVELS, id)) return 'No such setting';
  if (state.alerts.level === id) return 'In use';
  return LEVELS[id].rep && !state.alerts.rules && state.rep < LEVELS[id].rep ? `Needs ${LEVELS[id].rep} Reputation, once, to write the rules` : null;
}
export function setLevel(state, id) {
  const why = whyNotLevel(state, id);
  if (why) return { ok: false, text: why };
  if (LEVELS[id].rep && !state.alerts.rules) { state.rep -= LEVELS[id].rep; state.alerts.rules = true; }
  state.alerts.level = id;
  const text = `You will now be told about: ${LEVELS[id].name.toLowerCase()}.`;
  log(state, 'info', text);
  return { ok: true, text };
}
