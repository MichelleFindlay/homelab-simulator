// The air in the garage: how hot it is, how damp it is, what the air conditioning does about it, and where the heat goes next.
import { BALANCE } from '../data/balance.js';
import { ambientTemp } from './environment.js';
import { weatherAt, weatherTemp } from './weather.js';

const clamp = (n, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
export const MODES = {
  off: { name: 'Off', hint: 'The door is also a kind of air conditioning' },
  out: { name: 'Heat outside', hint: 'Cools the garage, and warms the drive for nobody' },
  house: { name: 'Heat into the house', hint: 'Lovely in January. Unforgivable in July', needs: 'recover' },
  auto: { name: 'Let it decide', hint: 'Into the house when it is cold out, onto the drive when it is not', needs: 'atmos' },
};
export const newClimate = () => ({ mode: 'out', target: 24 });
/** Outdoors swings about twice as much as a garage does. */
export const outsideTemp = (state) => 11 + (ambientTemp(state.hour) - BALANCE.ambient.mean) * 2 + weatherTemp(state, state.hour);

/** raw: what the temperature would be with no air conditioning. heatW: what the machines are putting out. */
export function climateStatus(state, mods, raw, heatW, mains) {
  const C = BALANCE.climate;
  const out = outsideTemp(state);
  const units = mods.cooling;
  const canRecover = mods.recover > 0;
  let { mode } = state.climate;
  if (mode === 'house' && !canRecover) mode = 'out';
  if (mode === 'auto') mode = mods.atmos && canRecover && out < C.coldBelow ? 'house' : 'out';
  const running = mains && state.climate.mode !== 'off';
  const removed = running ? clamp(raw - state.climate.target, 0, units * C.perUnit) : 0;
  const cold = clamp((C.coldBelow - out) / 9);
  const hot = clamp((out - C.hotAbove) / 5);
  const moved = running && mode === 'house' ? Math.min(heatW * 0.7, C.recoverW * mods.recover) : 0;
  const most = 3 * mods.recover;
  const damp = clamp({ rain: 80, storm: 84, frost: 46, heatwave: 52 }[weatherAt(state)] ?? 63, 0, 100) - (state.upgrades.includes('dehumidifier') ? 10 : 0) - removed * 0.6 + (state.doorOpen ? 5 : 0);
  const humidity = mods.atmos && running ? 48 : clamp(damp, 20, 95);
  const temp = raw - removed;
  return {
    units, raw, removed, temp, humidity, out, mode: running ? mode : 'off', canRecover, smart: Boolean(mods.atmos), moved,
    watts: removed * C.wattsPerDegree * (moved ? 0.85 : 1) + (running && moved ? 40 : 0) + (mods.atmos && running ? 15 : 0),
    most: units * C.perUnit, flatOut: running && units > 0 && removed >= units * C.perUnit - 0.01 && temp > state.climate.target + 0.5,
    points: moved ? cold * Math.min(most, moved / 180) - hot * Math.min(most, moved / 180) : 0,
    saving: moved * cold * 0.72 * C.gasPerKwh, // pounds a month off the heating
    wear: humidity > 74 && state.stage >= 4 ? 1.12 : 1,
    word: temp > 36 ? 'Soup' : temp > 30 ? 'Greenhouse' : humidity > 74 ? 'Swamp' : temp < 12 ? 'Larder' : temp <= 26 && humidity <= 60 ? 'Alpine, for a garage' : 'Garage',
  };
}
export const whyNotMode = (id, mods) => (!Object.hasOwn(MODES, id) ? 'No such thing' : MODES[id].needs === 'recover' && !mods.recover ? 'Needs a Heat Pump' : MODES[id].needs === 'atmos' && !mods.atmos ? 'Needs Atmosphere Management' : null);
export function setClimate(state, key, value, d) {
  if (key === 'target' && Number.isFinite(value)) {
    state.climate.target = Math.round(clamp(value, BALANCE.climate.lowest, BALANCE.climate.highest));
    return { ok: true, text: `Aiming for ${state.climate.target}°.${state.climate.target <= 17 ? ' You will want a jumper. The servers will not thank you.' : ''}` };
  }
  if (key !== 'mode') return { ok: false, text: 'It does not have a button for that' };
  const why = whyNotMode(value, d.mods);
  if (why) return { ok: false, text: why };
  state.climate.mode = value;
  return { ok: true, text: `${MODES[value].name}. ${MODES[value].hint}.` };
}
