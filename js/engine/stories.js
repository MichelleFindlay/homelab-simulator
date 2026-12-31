// The neighbours' stories: a part each time you go round, and now and then something to look after in the garage.
import { STORIES, STORY } from '../data/stories.js';
import { applyEffects } from './effects.js';
import { clamp, log } from './state.js';

export const storyOf = new Map(STORIES.map((s) => [s.id, s]));
export const favourOf = (id) => storyOf.get(id)?.parts.find((p) => p.favour)?.favour ?? null;
/** What is standing in the garage now, with how long it has left. */
export function staying(state) {
  const { favour } = state.neighbours;
  return favour ? { ...favourOf(favour.id), id: favour.id, left: Math.max(0, favour.until - state.hour) } : null;
}
/** Where somebody's story has got to. told: how many parts. ready: there is another waiting for you. */
export function storySoFar(state, id) {
  const story = storyOf.get(id);
  if (!story) return null;
  const { told = 0, next = 0 } = state.neighbours.stories[id] ?? {};
  const done = told >= story.parts.length;
  const busy = state.neighbours.offer === id || state.neighbours.favour?.id === id;
  const part = story.parts[told];
  // Only one thing can be looked after at a time, so nobody asks while there is something there.
  const wait = Boolean(part?.favour) && Boolean(state.neighbours.favour || state.neighbours.offer);
  return { story, told, done, busy, ready: !done && !busy && !wait && state.hour >= next };
}
/** Tells the next part, if there is one. Returns its words, or null. */
export function tell(state, id) {
  const now = storySoFar(state, id);
  if (!now?.ready) return null;
  const part = now.story.parts[now.told];
  const book = state.neighbours;
  book.stories[id] = { told: now.told + 1, next: state.hour + STORY.again };
  if (part.favour) { book.offer = id; return `${part.text} ${part.favour.ask}`; }
  if (now.told + 1 === now.story.parts.length) applyEffects(state, now.story.reward);
  return part;
}
const mood = (state, id, by) => { state.neighbours.mood[id] = clamp((state.neighbours.mood[id] ?? 50) + by); };
/** Yes or no, to whatever was asked. */
export function answerFavour(state, yes) {
  const book = state.neighbours;
  const favour = favourOf(book.offer);
  if (!favour) return { ok: false, text: 'Nobody has asked you for anything' };
  const id = book.offer;
  book.offer = null;
  if (yes) book.favour = { id, until: state.hour + favour.hours };
  else mood(state, id, -STORY.no);
  const text = yes ? favour.yes : favour.no;
  log(state, yes ? 'good' : 'info', text, yes);
  return { ok: true, text };
}
export function runStories(state) {
  const book = state.neighbours;
  if (!book.favour || state.hour < book.favour.until) return;
  const { id } = book.favour;
  const favour = favourOf(id);
  book.favour = null;
  mood(state, id, STORY.done);
  applyEffects(state, favour.thanks);
  log(state, 'good', `Gone home: ${favour.name}. ${favour.done}`, true);
  book.stories[id].next = state.hour + STORY.again;
}
