// The time server's own page: where the satellites are, and how sure it is about the time.
import { h, s, button, bar } from './dom.js';
import { reason, status } from './panels.js';
import { BALANCE } from '../data/balance.js';
import { durationText } from '../engine/calendar.js';
import { holdFor, skyNow, surveyed, whyNotSurvey } from '../engine/time.js';

const T = BALANCE.time;
/** 140 ns, 27 µs, 14 ms: whichever is easiest to read. */
export const howFarOut = (ns) => (ns < 1000 ? `${Math.round(ns)} ns` : ns < 1e6 ? `${(ns / 1000).toFixed(ns < 1e4 ? 1 : 0)} µs` : `${Math.round(ns / 1e6)} ms`);

export function timeWords(state, time) {
  if (time.kind === 'none') return ['▲', 'warn', 'An antenna with nobody listening. It needs the time server, in the rack'];
  if (time.kind === 'off') return ['○', 'off', 'Off. It will have to start again when the power is back'];
  if (time.kind === 'locked') return ['●', 'ok', `Locked on to ${time.sats} satellites`];
  if (time.kind === 'hold') return ['▲', 'warn', `Holdover. Counting in its head, for another ${durationText(Math.max(1, time.left))}`];
  if (!time.antenna) return ['✕', 'bad', 'No antenna. It is indoors, and the time is outdoors'];
  if (time.blocked) return ['✕', 'bad', 'Something is between it and the sky'];
  return ['▲', 'warn', `Listening. Sure of itself in ${durationText(Math.max(1, T.lock - state.time.fix))}`];
}

/** The whole sky, seen from the pole: the middle is straight up, and the edge is next door's roof. */
function skyPlot(state, time) {
  const at = ({ az, el }) => { const r = 44 * (1 - el / 90); const a = (az * Math.PI) / 180; return [60 + Math.sin(a) * r, 60 - Math.cos(a) * r]; };
  return s('svg', { viewBox: '0 0 120 120', class: 'sky-plot', role: 'img', 'aria-label': `${time.sats} satellites overhead` },
    [44, 29, 15].map((r) => s('circle', { cx: 60, cy: 60, r, class: 'ring' })), s('path', { d: 'M60 16v88M16 60h88', class: 'ring' }),
    [['N', 60, 11], ['E', 111, 63], ['S', 60, 115], ['W', 9, 63]].map(([t, x, y]) => s('text', { x, y, class: 'compass' }, t)),
    skyNow(state, time.sats).map((sat) => { const [x, y] = at(sat); return s('g', {}, s('circle', { cx: x, cy: y, r: 5.4, class: time.kind === 'locked' ? 'sat' : 'sat unsure' }), s('text', { x, y: y + 2, class: 'prn' }, String(sat.n))); }));
}

export function timeSection(state, d) {
  const { time } = d;
  const [glyph, level, words] = timeWords(state, time);
  const why = whyNotSurvey(state);
  const { survey, asked } = state.time;
  const row = (label, value) => h('tr', { 'data-key': label }, h('td', {}, label), h('td', { class: 'num' }, value));
  return h('div', { class: 'card time-card', 'data-key': 'time' }, h('h3', {}, 'What time it is'),
    h('p', { 'data-key': 'say' }, status({ glyph, level }, words)),
    h('div', { class: 'time-face', 'data-key': 'face' }, skyPlot(state, time), h('table', {}, h('tbody', {},
      row('Stratum', time.stratum === 16 ? '16, which means no' : time.stratum === 1 ? '1' : `${time.stratum}, from the internet`), row('Satellites', `${time.sats}, and it needs ${T.need}`),
      row('Could be out by', howFarOut(time.ns)), row('Without the sky', `Good for ${holdFor(state)} hours`), asked ? row('Strangers told the time', Math.floor(asked).toLocaleString('en-GB')) : null))),
    time.kind === 'searching' && time.sats ? bar('Being sure', state.time.fix, T.lock, `${state.time.fix} of ${T.lock} hours`, { warnAt: 9, badAt: 9 }) : null,
    survey !== null && !surveyed(state) ? bar('Survey', survey, T.survey, `${survey} of ${T.survey} hours`, { warnAt: 9, badAt: 9 }) : null,
    h('p', { class: 'dim', 'data-key': 'use' }, time.good ? 'Every log in the lab agrees about what happened first, so fixes are quicker and Chaos builds more slowly.' : 'Once it is locked on, fixes are quicker, Chaos builds more slowly and the clocks stop arguing.'),
    h('div', { class: 'row', 'data-key': 'survey' }, button('Survey the antenna', 'survey', { why, kind: why ? '' : 'primary' }), why ? reason(why) : h('span', { class: 'dim' }, `Takes ${T.survey} hours. Then it is more exact, and lasts ${T.holdSurveyed} hours without the sky.`)));
}
