// What time it really is. A receiver in the rack listens to the satellites through an antenna outside, and tells everything else.
// It takes a while to be sure (acquiring), and for a while afterwards it can manage without the sky (holdover).
import { BALANCE } from '../data/balance.js';
import { hardware } from './content.js';
import { log } from './state.js';
import { dayRoll } from './sun.js';
import { weatherAt } from './weather.js';

const T = BALANCE.time;
/** fix: hours of good signal, up to T.lock. held: hours since the last good fix, or null when there is nothing worth trusting. survey: hours done, or null when nobody has asked. */
export const newTime = () => ({ fix: 0, held: null, survey: null, asked: 0 });

const working = (state, tag) => state.hw.find((h) => h.status !== 'failed' && hardware.get(h.id).tags.includes(tag)) ?? null;
export const timeServer = (state) => working(state, 'ntp');
export const gpsAntenna = (state) => working(state, 'gps');
export const surveyed = (state) => (state.time.survey ?? 0) >= T.survey;
/** How long it stays honest without the sky. knowing exactly where the antenna is helps. */
export const holdFor = (state) => (surveyed(state) ? T.holdSurveyed : T.hold);
/** Whether the lab's own clock can be believed, as long as it is switched on. */
export const clockGood = (state) => Boolean(timeServer(state)) && state.time.held !== null;

/** How many satellites can be heard. Rain does not matter to them. Snow on the dome does. */
export function satellites(state, blocked) {
  if (blocked || !gpsAntenna(state)) return 0;
  const lost = { frost: 3, storm: 1 }[weatherAt(state)] ?? 0;
  return 7 + Math.floor(dayRoll(state.seed, state.hour, 'sky') * 6) - lost;
}
/** Where they are, for the picture: { n, az, el } in degrees. */
export const skyNow = (state, count) => Array.from({ length: count }, (_, i) => ({
  n: 1 + ((i * 11 + 4) % 32), az: (i * 137.5 + state.hour * (i % 2 ? 5 : -4) + 3600000) % 360, el: 16 + ((i * 29 + state.hour * 2) % 66),
}));

/** kind: none | off | searching | locked | hold. ns: how far out the clock might be, in nanoseconds. */
export function timeStatus(state, { powerOn, networkUp, blocked }) {
  const server = timeServer(state);
  const antenna = gpsAntenna(state);
  const sats = powerOn && server ? satellites(state, blocked) : 0;
  const { fix, held } = state.time;
  const good = powerOn && clockGood(state);
  const kind = !server ? 'none' : !powerOn ? 'off' : !good ? 'searching' : fix >= T.lock && sats >= T.need ? 'locked' : 'hold';
  const stratum = good ? 1 : powerOn && networkUp ? 3 : 16;
  const ns = kind === 'locked' ? (surveyed(state) ? 18 : 140) : kind === 'hold' ? 200 + held * 1100 : stratum === 3 ? 14e6 : 9e8;
  return { server, antenna, sats, kind, good, blocked: Boolean(blocked), stratum, ns, left: good ? Math.max(0, holdFor(state) - held) : 0 };
}

export function whyNotSurvey(state) {
  if (!timeServer(state)) return 'Needs a time server';
  if (!gpsAntenna(state)) return 'Needs an antenna to survey';
  if (surveyed(state)) return 'Done. It knows exactly where it is, which is more than most of us';
  if (state.time.survey !== null) return 'Already under way';
  return state.time.fix < T.lock ? 'Wait for it to lock on first' : null;
}
export function surveyAntenna(state) {
  const why = whyNotSurvey(state);
  if (why) return { ok: false, text: why };
  state.time.survey = 0;
  return { ok: true, text: `Survey started. The antenna will spend ${T.survey} hours working out where it is. Do not lean on it.` };
}

/** One hour. d: the derived state. */
export function runTime(state, d) {
  const { time } = state;
  const now = d.time;
  if (!now.antenna) time.survey = null; // the next one will be somewhere else
  if (!now.server || !d.power.on) { time.fix = 0; time.held = null; return; }
  const was = time.fix;
  time.fix = now.sats >= T.need ? Math.min(T.lock, was + 1) : 0;
  if (time.fix >= T.lock) {
    if (time.held === null) log(state, 'good', 'The time server has locked on. The garage is now Stratum 1, and knows what time it is to within a few hundred nanoseconds. Dinner is still at "about six".', true);
    time.held = 0;
    if (time.survey !== null && time.survey < T.survey && ++time.survey === T.survey) log(state, 'good', 'The survey is done. The antenna knows where it is, to the centimetre. It has not moved. It was never going to.');
  } else if (time.held !== null) {
    if (time.held === 0) log(state, 'warn', `The time server has lost the satellites. It is counting in its head, and is good for about ${holdFor(state)} hours.`);
    if (++time.held > holdFor(state)) {
      time.held = null;
      log(state, 'bad', 'The time server has lost count. The lab is back to asking the internet what time it is, like everybody else.', true);
    }
  }
  if (d.services.ntppool?.status === 'up') time.asked += T.askedPerHour;
}
