// Weather, in spells of a few days, worked out from the seed so that a run can be played again.
import { dayRoll, season } from './sun.js';

const SPELL = 5;
export const WEATHER = {
  fair: { name: 'Fair', temp: 0, words: 'Nothing to report. It is nearly suspicious.' },
  rain: { name: 'Rain', temp: -2, words: 'Raining, in the ordinary way.' },
  heatwave: { name: 'Heatwave', temp: 9, words: 'It is 31 degrees outside. Your computers would like to go home.' },
  storm: { name: 'Storm', temp: -3, words: 'There is a trampoline in the road, and it is not yours yet.' },
  frost: { name: 'Hard frost', temp: -9, words: 'Everything is frozen, except the rack, which is now a radiator with opinions.' },
};
export function weatherAt(state, hour = state.hour) {
  const spell = Math.floor(hour / 24 / SPELL);
  if (spell < 3) return 'fair'; // a gentle start
  const s = season(spell * SPELL * 24);
  const r = dayRoll(state.seed, spell, 'weather');
  if (s > 0.45 && r < 0.24) return 'heatwave';
  if (s < -0.5 && r < 0.3) return 'frost';
  if (s < 0.5 && r > 0.86) return 'storm';
  return r > 0.52 ? 'rain' : 'fair';
}
export const weatherTemp = (state, hour) => WEATHER[weatherAt(state, hour)].temp;
/** Every season has an opinion about a hot rack. */
export const isHeater = (state, temp) => season(state.hour) < -0.35 && temp >= 17 && temp <= 31;
