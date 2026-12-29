// Automation saves time. When it makes a mistake, it makes it everywhere at once.
import { AUTOMATIONS } from '../data/automation.js';
import { hardware } from './content.js';
import { clamp, log } from './state.js';
import { patchAll } from './security.js';
import { recycleAll } from './parcels.js';
import { refuel, generatorOf } from './generator.js';
import { answerAll } from './friends.js';
import { runAssistant } from './desperate.js';
import { chance } from './rng.js';

const by = new Map(AUTOMATIONS.map((a) => [a.id, a]));
export function whyNotAutomate(state, id) {
  const def = by.get(id);
  if (!def || def.stage > state.stage) return 'Not available yet';
  if (state.auto[id] === undefined && state.rep < def.rep) return `Needs ${def.rep} Reputation`;
  return null;
}
/** Written once, then switched on and off as you like. */
export function automate(state, id) {
  const why = whyNotAutomate(state, id);
  if (why) return { ok: false, text: why };
  const def = by.get(id);
  if (state.auto[id] === undefined) { state.rep -= def.rep; state.auto[id] = false; }
  state.auto[id] = !state.auto[id];
  const text = `${def.name}: ${state.auto[id] ? 'on. You will never have to think about it again, until you do' : 'off. Back to doing it by hand, like an animal'}.`;
  log(state, 'info', text);
  return { ok: true, text };
}
export const running = (state) => Object.keys(state.auto).filter((id) => state.auto[id]);

export function runAutomation(state, d) {
  const on = new Set(running(state));
  if (!on.size) return;
  if (on.has('patch') && state.hour % 168 === 147) patchAll(state, 'auto');
  if (on.has('dust') && d.dust > 0.35) for (const h of state.hw) if (!hardware.get(h.id).spot) h.dust = 0;
  if (on.has('cardboard') && state.cardboard > 3) recycleAll(state);
  if (on.has('docs')) state.debt = clamp(state.debt - 0.8);
  if (on.has('support')) answerAll(state);
  if (on.has('fuel') && generatorOf(state) && state.generator.fuel < 15) refuel(state, d.mods);
  if (on.has('ai')) runAssistant(state);
  if (on.has('swap')) {
    const worn = state.hw.find((h) => h.status === 'ok' && h.wear > 0.7 && hardware.get(h.id).price < state.money * 0.5);
    if (worn) {
      const { price, name } = hardware.get(worn.id);
      state.money -= price; state.ledger.spent += price; worn.wear = 0;
      log(state, 'info', `Replaced by automation, before it wore out: ${name}, £${price}.`);
    }
  }
}
/** Daily chance that something goes wrong with all of it. */
export const oopsChance = (state) => running(state).length * 0.0022 * (1 + state.chaos / 60);
export const wentWrong = (state) => running(state).length > 0 && chance(state, oopsChance(state));
