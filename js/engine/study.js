// Learning things, which takes evenings. One lesson at a time: you have one head. A few more can wait their turn.
import { STUDY_HOURS, STUDY_QUEUE, SUBJECTS } from '../data/learning.js';
import { mastered, upgrades } from './content.js';
import { durationText } from './calendar.js';
import { log } from './state.js';

export const lessonHours = (def) => def.hours ?? STUDY_HOURS[def.stage - 1];
/** What is being learned, how far it has got (0 to 1) and how long is left. Or null. */
export function studying(state) {
  if (!state.study) return null;
  const def = upgrades.get(state.study.id);
  const left = Math.max(0, state.study.until - state.hour);
  return { def, left, done: Math.min(1, 1 - left / lessonHours(def)) };
}
/** What is lined up, and how long until each one is learned. */
export function studyPlan(state) {
  let at = studying(state)?.left ?? 0;
  return state.studyNext.map((id) => { const def = upgrades.get(id); at += lessonHours(def); return { def, ready: at }; });
}
/** Being learned, or about to be: good enough to line up whatever comes after it. */
export const knowsSoon = (state, id) => state.study?.id === id || state.studyNext.includes(id);
export function whyNotStudy(state, id) {
  if (state.study?.id === id) return 'You are learning it now';
  if (state.studyNext.includes(id)) return 'Lined up already';
  return state.study && state.studyNext.length >= STUDY_QUEUE ? `${STUDY_QUEUE} lined up is plenty. ${durationText(Math.max(1, state.study.until - state.hour))} until there is room` : null;
}
const begin = (state, id) => { state.study = { id, until: state.hour + lessonHours(upgrades.get(id)) }; };
/** Paid for already: see upgrade() in actions.js. */
export function startStudy(state, id) {
  const def = upgrades.get(id);
  const wait = Boolean(state.study);
  if (wait) state.studyNext.push(id);
  else begin(state, id);
  const text = wait ? `Lined up: ${def.name}. You will start it after ${upgrades.get(state.studyNext.at(-2) ?? state.study.id).name}.` : `You have started learning: ${def.name}. It will take ${durationText(lessonHours(def))}.`;
  log(state, 'info', text);
  return text;
}
/** Takes a lesson off the list, with anything that needed it, and gives the Reputation back. */
export function unqueue(state, id) {
  if (!state.studyNext.includes(id)) return { ok: false, text: 'That is not lined up' };
  const gone = [id];
  for (const x of state.studyNext) if (gone.includes(upgrades.get(x).after)) gone.push(x);
  state.studyNext = state.studyNext.filter((x) => !gone.includes(x));
  for (const x of gone) state.rep += upgrades.get(x).rep;
  const text = `${gone.map((x) => upgrades.get(x).name).join(' and ')} can wait. Your Reputation is back.`;
  log(state, 'info', text);
  return { ok: true, text };
}
export function runStudy(state) {
  if (state.study && state.hour < state.study.until) return;
  if (state.study) finish(state, state.study.id);
  if (state.studyNext.length) begin(state, state.studyNext.shift());
}
function finish(state, id) {
  state.study = null;
  if (state.upgrades.includes(id)) return;
  const before = mastered(state);
  state.upgrades.push(id);
  const next = state.studyNext[0];
  log(state, 'good', `Learned: ${upgrades.get(id).name}.${next ? ` Next: ${upgrades.get(next).name}.` : ''}`, true);
  const now = mastered(state).find((x) => !before.includes(x));
  if (now) log(state, 'good', `That is everything there is to know about ${SUBJECTS[now].name}. You have been told so by a certificate, which you printed. It is on the wall, over the workbench.`, true);
}
