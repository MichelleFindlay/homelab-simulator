// The report at the end. The jokes are chosen from the seed, so a shared run reads the same.
import { ACTION_ITEMS, ENDINGS, ROOT_CAUSES } from '../data/endings.js';
import { incidents, mastered, stageOf, upgrades } from './content.js';
import { mostBlamed } from './record.js';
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

const count = (n, one, many = `${one}s`) => `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`;
/** The six things worth telling anybody. [what, how much, and what to make of it] */
export function summary(state) {
  const { record } = state;
  const up = record.total ? (record.up / record.total) * 100 : uptime(state);
  const guilty = mostBlamed(state);
  const lessons = state.upgrades.filter((id) => upgrades.get(id).subject).length;
  const certificates = mastered(state).length;
  return [
    ['Uptime, the whole run', up === null ? 'None' : `${(Math.floor(up * 100) / 100).toFixed(2)}%`, up === null ? 'Nothing was ever up' : up >= 99.9 ? 'Three nines. Insufferable' : up >= 99 ? 'Two nines, and a story for each' : up >= 95 ? 'Better than the trains' : 'It was up when you looked'],
    ['Worst outage', record.worst ? durationText(record.worst.hours) : 'None', record.worst ? record.worst.why ? incidents.get(record.worst.why).title : `${count(record.worst.most, 'service')} down at once` : 'Nobody will believe you'],
    ['Most blamed', guilty?.name ?? 'DNS', guilty ? `${count(guilty.n, 'incident')}. ${guilty.name === 'DNS' ? 'It always was' : typeof guilty.who === 'number' ? 'It says it was DNS' : 'No hard feelings'}` : 'On principle'],
    ['Spent at Trent', `£${Math.round(record.trent).toLocaleString('en-GB')}`, record.trent ? 'On essentials' : 'Nobody believes it'],
    ['Lessons learned', String(lessons), certificates ? `${count(certificates, 'certificate')}, home-made` : lessons ? 'And no certificate' : 'It shows'],
    ['Incidents', state.stats.incidents.toLocaleString('en-GB'), `${state.stats.fix} fixed, ${state.stats.bodge} bodged, ${state.stats.ignore} ignored`],
  ];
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
