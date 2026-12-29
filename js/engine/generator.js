// The generator: fuel, starting, stopping, and what happens when nobody has run it since spring.
import { BALANCE } from '../data/balance.js';
import { hardware } from './content.js';
import { chance } from './rng.js';
import { log } from './state.js';

const G = BALANCE.generator;
const no = (text) => ({ ok: false, text });
const yes = (text) => ({ ok: true, text });

export const generatorOf = (state) => state.hw.find((h) => hardware.get(h.id).genW) ?? null;
export const tankSize = (mods) => G.tank + mods.tankAdd;
/** Litres an hour at a given load. */
export const burnRate = (watts) => G.idle + (watts / 1000) * G.perKwh;
export const generatorRunning = (state) => state.generator.on && state.generator.fuel > 0 && generatorOf(state)?.status === 'ok';

export function startOdds(state) {
  const item = generatorOf(state);
  if (!item) return 0;
  const idle = (state.hour - state.generator.ranAt) / 24;
  return Math.max(0.15, G.startOdds - G.stale * Math.min(1, idle / G.staleDays) - G.wear * Math.min(1, item.wear));
}

export function whyNotStart(state) {
  if (!generatorOf(state)) return 'You do not have one';
  if (state.generator.on) return 'It is already running';
  if (state.generator.fuel < 0.5) return 'There is no fuel in it';
  return null;
}
/** by: hand | switch. */
export function startGenerator(state, by = 'hand') {
  const why = whyNotStart(state);
  if (why) return no(why);
  if (!chance(state, startOdds(state))) {
    const text = by === 'hand' ? 'It coughed, shuddered and stopped. Pull the cord again, with feeling.' : 'The generator tried to start itself, and could not. It will try again in an hour.';
    if (by !== 'hand') log(state, 'bad', text, true);
    return no(text);
  }
  Object.assign(state.generator, { on: true, auto: by === 'switch', ranAt: state.hour });
  const text = by === 'hand' ? 'It is running. So is a conversation, next door.' : 'The generator started by itself. You were told it would, and are still astonished.';
  log(state, 'good', text, by !== 'hand');
  return yes(text);
}
export function stopGenerator(state) {
  if (!state.generator.on) return no('It is not running');
  Object.assign(state.generator, { on: false, auto: false, ranAt: state.hour });
  return yes('The generator is off. The birds have started again, cautiously.');
}

export const fuelCost = (state, mods) => Math.ceil((tankSize(mods) - state.generator.fuel) * G.pricePerLitre);
export function whyNotRefuel(state, mods) {
  if (!generatorOf(state)) return 'You do not have a generator';
  const cost = fuelCost(state, mods);
  if (cost < 2) return 'The tank is full';
  return state.money < cost ? `Needs £${cost}` : null;
}
export function refuel(state, mods) {
  const why = whyNotRefuel(state, mods);
  if (why) return no(why);
  const cost = fuelCost(state, mods);
  state.money -= cost;
  state.ledger.spent += cost;
  state.generator.fuel = tankSize(mods);
  const text = `Filled up, £${cost}. Your gloves will smell of this until spring.`;
  log(state, 'info', text);
  return yes(text);
}

export function testRun(state) {
  if (state.generator.on) { state.generator.ranAt = state.hour; log(state, 'good', 'You stood and listened to it for a while. It is running. This counts.'); return; }
  const result = startGenerator(state);
  if (!result.ok) { log(state, 'warn', `Generator test: ${result.text} Better now than in the dark.`, true); return; }
  Object.assign(state.generator, { on: false, ranAt: state.hour, fuel: Math.max(0, state.generator.fuel - 0.5) });
  log(state, 'good', 'Generator test passed. It started first pull and was turned off again, looking hurt.');
}

/** One hour of running, or of deciding to. */
export function runGenerator(state, d) {
  const g = state.generator;
  if (!generatorOf(state) || generatorOf(state).status !== 'ok') { g.on = false; return; }
  if (g.on) {
    g.fuel = Math.max(0, g.fuel - burnRate(d.power.flow.gen));
    g.ranAt = state.hour;
    if (g.fuel === 0) { g.on = false; log(state, 'bad', 'The generator has run dry. The silence is very expensive.', true); } else if (d.power.grid && g.auto) { stopGenerator(state); log(state, 'info', 'The mains is back, and the generator has turned itself off.'); }
  } else if (!d.power.grid && d.mods.autoStart && g.fuel >= 0.5) startGenerator(state, 'switch');
}
