// The report at the end. The jokes are chosen from the seed, so a shared run reads the same.
import { ACTION_ITEMS, ENDINGS, ROOT_CAUSES } from '../data/endings.js';
import { stageOf } from './content.js';
import { meets } from './conditions.js';
import { derive, uptime } from './derive.js';
import { dateText, durationText } from './calendar.js';
import { hashSeed, pick, random } from './rng.js';

const MAX_TIMELINE = 14;

/** Keeps the start, the end and the most eventful parts of the middle. */
export function trimTimeline(timeline, max = MAX_TIMELINE) {
  if (timeline.length <= max) return timeline;
  const rank = { bad: 3, good: 1, warn: 2, info: 0 };
  const keep = new Set([0, timeline.length - 1]);
  timeline.map((e, i) => ({ i, score: rank[e.kind] + (e.text.startsWith('Moved to') ? 5 : 0) - (e.text.startsWith('Incident:') ? 1.5 : 0) }))
    .sort((a, b) => b.score - a.score || b.i - a.i)
    .forEach(({ i }) => { if (keep.size < max) keep.add(i); });
  return timeline.filter((_, i) => keep.has(i));
}

export function postMortem(state) {
  const ending = ENDINGS[state.ending.id];
  const dice = { rng: (hashSeed(state.seed) ^ state.hour) >>> 0 };
  const d = derive(state);
  const fitting = ROOT_CAUSES.filter((r) => Object.keys(r.when).length && meets(r.when, state, d));
  const general = ROOT_CAUSES.filter((r) => !Object.keys(r.when).length);
  const rootCause = pick(dice, fitting.length && random(dice) < 0.75 ? fitting : general).text;
  const actions = [];
  while (actions.length < 3) {
    const item = pick(dice, ACTION_ITEMS);
    if (!actions.includes(item)) actions.push(item);
  }
  const up = uptime(state);
  return {
    ...ending, rootCause, actions, seed: state.seed,
    duration: durationText(state.ending.hour), stage: stageOf(state).name,
    stats: [
      ['Reached', stageOf(state).name],
      ['Lasted', durationText(state.ending.hour)],
      ['Uptime, last 30 days', up === null ? 'None attempted' : `${up.toFixed(1)}%`],
      ['Incidents', `${state.stats.incidents} (${state.stats.fix} fixed, ${state.stats.bodge} bodged, ${state.stats.ignore} ignored)`],
      ['Most services at once', String(state.stats.peakServices)],
      ['Longest perfect run', `${state.stats.bestUptimeDays} days`],
      ['Electricity used', `${Math.round(state.stats.kwh).toLocaleString('en-GB')} kWh`],
      ...(state.temps.length ? [['Temporary fixes still in place', String(state.temps.length)]] : []),
      ...(state.hw.some((h) => h.name) ? [['Survived by', state.hw.filter((h) => h.name && h.status !== 'failed').map((h) => h.name).slice(0, 8).join(', ') || 'Nobody with a name']] : []),
      ['Final Chaos', `${Math.round(state.chaos)} of 100`],
    ],
    timeline: trimTimeline(state.timeline).map((e) => ({ when: dateText(e.hour), text: e.text })),
  };
}

export function postMortemText(pm) {
  return [
    `POST-MORTEM: ${pm.title}`, `Severity: ${pm.severity}`, '', pm.text, '',
    'SUMMARY', ...pm.stats.map(([k, v]) => `- ${k}: ${v}`), '',
    'TIMELINE', ...pm.timeline.map((e) => `- ${e.when}: ${e.text}`), '',
    'ROOT CAUSE', pm.rootCause, '',
    'ACTION ITEMS', ...pm.actions.map((a) => `- ${a}`), '',
    `Home Lab Simulator, seed "${pm.seed}"`,
  ].join('\n');
}
