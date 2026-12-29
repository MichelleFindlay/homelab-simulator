// Documentation debt. Everything you change and do not write down comes back as a question.
import { clamp } from './state.js';
import { chance, hashSeed } from './rng.js';

export const owe = (state, n) => { state.debt = clamp(state.debt + n * (state.services.wiki ? 0.65 : 1) * (state.upgrades.includes('ascode') ? 0.7 : 1)); };
export const debtWord = (debt) => (debt < 20 ? 'Written down' : debt < 45 ? 'Mostly in your head' : debt < 70 ? 'Folklore' : 'Archaeology');
/** Whether past you left enough to go on. Decided once, when the incident starts. */
export const isMystery = (state) => state.debt > 40 && chance(state, Math.min(0.85, (state.debt - 40) / 55));

const NOTES = [
  '"You know what this is. — you"', '"Fixed it. Do NOT touch the other one."', '"See the other document."', '"Obvious, so not writing it down."',
  '"Temporary!!"', '"Ask me."', '"It only works if the lid is off. I will explain later."', '"TODO: explain"', '"Password is the usual, but the other usual."',
  '"If you are reading this, it has happened again, and I am sorry. Actually, I am not."',
];
/** What past you wrote instead of something useful. */
export const pastNote = (inc) => NOTES[hashSeed(`${inc.id}${inc.uid}`) % NOTES.length];

export function writeUp(state) {
  state.debt = clamp(state.debt - 45);
  for (const inc of state.active) inc.unclear = false;
}
export function workOut(state, uid) {
  const inc = state.active.find((i) => i.uid === uid);
  if (!inc?.unclear) return { ok: false, text: 'It is already clear' };
  inc.unclear = false;
  state.sanity = clamp(state.sanity - 4);
  return { ok: true, text: 'You read four hundred lines of your own history. The villain was you, in March, at speed. Sanity −4.' };
}
