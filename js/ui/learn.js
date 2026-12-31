// Evening classes: everything you can learn, by subject. Nothing arrives in a box, and nothing has to be switched off.
import { h, button, bar } from './dom.js';
import { effectFacts, facts, reason, status } from './panels.js';
import { upgradeFacts } from './trent.js';
import { SUBJECTS } from '../data/learning.js';
import { STAGES } from '../data/stages.js';
import { lessonsIn } from '../engine/content.js';
import { durationText } from '../engine/calendar.js';
import { knowsSoon, lessonHours, studying, studyPlan } from '../engine/study.js';
import { STUDY_QUEUE } from '../data/learning.js';
import * as act from '../engine/actions.js';

const known = (state, x) => state.upgrades.includes(x.id);
const cost = (x) => `${x.rep.toLocaleString('en-GB')} Reputation`;
const takes = (x) => `Takes ${durationText(lessonHours(x))}`;
/** What you are in the middle of. */
function nowCard(state) {
  const s = studying(state);
  if (!s) return h('p', { class: 'dim', 'data-key': 'now' }, 'You are not learning anything at the moment. Pick one, then line up a few more. The lab carries on without you.');
  return h('div', { class: 'card study', 'data-key': 'now' }, h('div', { class: 'row between' }, h('h3', {}, `Learning: ${s.def.name}`), h('span', { class: 'num' }, `${durationText(Math.max(1, s.left))} left`)),
    bar('Done', Math.round(s.done * 100), 100, `${Math.round(s.done * 100)}%`, { warnAt: 9, badAt: 9 }), waitingList(state));
}
/** What comes after it, so that nobody has to come back and press a button at three in the morning. */
function waitingList(state) {
  const plan = studyPlan(state);
  if (!plan.length) return h('p', { class: 'dim' }, `You can line up ${STUDY_QUEUE} more, and each starts when the last one is done.`);
  return h('div', { class: 'next-up' }, h('h4', {}, 'After that'), h('ol', {}, plan.map(({ def, ready }) => h('li', { 'data-key': def.id }, h('div', { class: 'row between' }, h('span', {}, def.name, h('span', { class: 'dim' }, `, done in ${durationText(ready)}`)), button('Take it off', 'unqueue', { arg: def.id, small: true, attrs: { 'aria-label': `Take ${def.name} off the list, and get ${cost(def)} back` } }))))));
}
const learnIt = (state, x) => {
  const why = act.whyNotUpgrade(state, x.id);
  return h('div', { class: 'row' }, button(state.study && !why ? 'Learn it next' : 'Learn it', 'upgrade', { arg: x.id, why, kind: why ? '' : 'primary', attrs: { 'aria-label': `Learn ${x.name}, ${cost(x)}` } }), reason(why));
};
const bonusWords = (id) => effectFacts(SUBJECTS[id].bonus).join(', ');

function subjectCard(state, id) {
  const all = lessonsIn(id);
  const have = all.filter((x) => known(state, x)).length;
  const next = all.find((x) => !known(state, x) && x.stage <= state.stage && !knowsSoon(state, x.id) && (!x.after || state.upgrades.includes(x.after) || knowsSoon(state, x.after)));
  return h('li', { class: 'card', 'data-key': id }, h('h3', {}, h('button', { type: 'button', class: 'linky', 'data-act': 'subject', 'data-arg': id }, SUBJECTS[id].name)), h('p', { class: 'dim' }, SUBJECTS[id].line),
    bar('Known', have, all.length, `${have} of ${all.length}`, { warnAt: 9, badAt: 9 }),
    have === all.length ? h('p', {}, status({ glyph: '✓', level: 'ok' }, `All of it. ${bonusWords(id)}`))
      : next ? h('div', { class: 'lesson-next' }, h('p', {}, h('b', {}, next.name), h('span', { class: 'dim' }, `, ${cost(next)}`)), facts(takes(next), upgradeFacts(next)), learnIt(state, next))
        : h('p', { class: 'dim' }, all.some((x) => knowsSoon(state, x.id)) ? 'You are on it.' : 'Nothing more to learn here yet.'),
    h('div', { class: 'row' }, button('See every lesson', 'subject', { arg: id, small: true, attrs: { 'aria-label': `See every lesson in ${SUBJECTS[id].name}` } })));
}

function lessonCard(state, x) {
  const now = state.study?.id === x.id;
  const have = known(state, x);
  const soon = state.studyNext.includes(x.id);
  const later = x.stage > state.stage;
  return h('li', { class: `card lesson ${have ? 'have' : later ? 'later' : ''}`, 'data-key': x.id }, h('div', { class: 'row between' }, h('h4', {}, x.name), have ? null : h('span', { class: 'num' }, cost(x))),
    h('p', { class: 'dim' }, x.desc), facts(have ? null : takes(x), upgradeFacts(x)),
    now ? status({ glyph: '◌', level: 'info' }, `Learning it now. ${durationText(Math.max(1, state.study.until - state.hour))} left`) : soon ? h('div', { class: 'row' }, status({ glyph: '○', level: 'info' }, 'Lined up'), button('Take it off', 'unqueue', { arg: x.id, small: true, attrs: { 'aria-label': `Take ${x.name} off the list` } })) : have ? status({ glyph: '✓', level: 'ok' }, 'You know this') : later ? status({ glyph: '○', level: 'off' }, `Starts at ${STAGES[x.stage - 1].name}`) : learnIt(state, x));
}

export function learnPage(state, d, ui) {
  const ids = Object.keys(SUBJECTS);
  const at = SUBJECTS[ui.subject] ? ui.subject : null;
  const all = ids.flatMap(lessonsIn);
  const have = all.filter((x) => known(state, x)).length;
  const figure = (n, label) => h('div', { class: 'figure' }, h('b', { class: 'num' }, n), h('span', {}, label));
  const figures = h('div', { class: 'figures' }, figure(`${have} of ${all.length}`, 'things you know'), figure(Math.floor(state.rep).toLocaleString('en-GB'), 'Reputation to spend'));
  if (at) {
    const lessons = lessonsIn(at);
    const n = lessons.filter((x) => known(state, x)).length;
    return [
      h('div', { class: 'site-head', 'data-key': 'head' }, h('div', {}, h('h2', {}, SUBJECTS[at].name), h('p', { class: 'dim' }, SUBJECTS[at].line)), figures), nowCard(state),
      h('div', { class: 'card', 'data-key': `about-${at}` }, bar('Known', n, lessons.length, `${n} of ${lessons.length}`, { warnAt: 9, badAt: 9 }), h('p', {}, n === lessons.length ? status({ glyph: '✓', level: 'ok' }, `You know all of it: ${bonusWords(at)}`) : `Know all of it, and there is something extra: ${bonusWords(at)}.`)),
      h('ul', { class: 'cards two', 'data-key': `lessons-${at}` }, lessons.map((x) => lessonCard(state, x))),
    ];
  }
  return [
    h('div', { class: 'site-head', 'data-key': 'head' }, h('div', {}, h('h2', {}, 'Evening Classes'), h('p', { class: 'dim' }, 'Paid for in Reputation, and in evenings. Nobody can see you learning, but it shows. Every lesson counts as an upgrade, and nothing goes down while you read.')), figures), nowCard(state),
    h('ul', { class: 'cards two', 'data-key': 'subjects' }, ids.map((id) => subjectCard(state, id))),
  ];
}
