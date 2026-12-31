// The tutorial. It watches what you do and moves on when you have done it, so there is nothing to click through until the end.
import { h, button } from './dom.js';
import { face } from './gamepad.js';
import { hardware } from '../engine/content.js';
import { carried } from '../engine/parcels.js';
import { canPractise, practising, visible } from '../engine/incidents.js';

/** Kept with the settings: which step it is on, or one of these. */
export const NOT_YET = -1;
export const FINISHED = 99;

const key = (text) => h('kbd', { class: 'cap' }, text);
const kit = (state) => state.parcels.filter((p) => p.kind === 'hw');
const fitted = (state) => state.hw.length > 2; // a new lab has the computer and its memory card

const ORDER = (state, { at }) => (at === 'laptop' ? [`Services need somewhere to live. Open Trent and order a ${hardware.get('sd32').name}. It is the cheapest thing in the shop, and it shows.`, null, 'trent'] : ['Go back to the laptop, and order a memory card from Trent.', 'laptop']);

/** Bringing a parcel in takes several goes, and can go backwards. Returns [words, where to go]. */
function fetching(state, { walk, pad, touch, at }) {
  const holding = carried(state);
  if (holding?.kind === 'hw') return [`Carry it to the shelf over the workbench, and use the shelf to fit it. ${touch ? 'Put down, at the top, lets go of it' : pad ? 'The right button puts it down' : 'Q puts it down'}, if your arms get tired.`, 'lab'];
  if (!kit(state).length) return ORDER(state, { at });
  const here = kit(state).filter((p) => p.where === 'drive' || p.where === 'garage');
  if (!here.length) return [`The first one comes the same day. ${touch ? 'Speed, at the top, hurries the clock.' : pad ? 'The shoulder buttons change the clock.' : 'Press 3 to hurry the clock, 1 to slow it down and Space to stop it.'} You will hear the doorbell.`, null];
  if (!walk) return ['Your parcel has come. Open Trent, press Parcels at the top, and carry it in.', null, 'trent'];
  if (at === 'laptop') return [`Your parcel has come. Close the lid${pad || touch ? '' : ', with E or Esc'}, and go and get it.`, null];
  if (here.some((p) => p.where === 'garage')) return ['Your parcel is on the garage floor. Pick it up.', 'parcel'];
  if (!state.doorOpen) return ['Your parcel is outside. The button for the garage door is on the wall beside it.', 'doorbutton'];
  return ['The door is open. Go out to the drive and pick up the box.', 'parcel'];
}

/** Something small goes wrong on purpose. Returns [words, where to go, which tab]. */
function mending(state, { walk, pad, touch, at }) {
  const inc = practising(state);
  if (!inc) return ['Something is about to go wrong. It always is.'];
  if (inc.fixUntil !== null) return [`You are mending it. A fix takes a few hours, and then it stays fixed.${touch ? ' Speed, at the top, hurries the clock.' : pad ? '' : ' Press 3 to hurry the clock.'}`];
  if (at === 'laptop') return [`The memory card has already worked loose. Open Incidents and choose Fix.${walk ? ' Or close the lid and go to it, which takes half the time.' : ''}`, null, 'incidents'];
  return [`The memory card has already worked loose. Go to the yellow sign, look at the card and ${touch ? 'tap the words' : pad ? 'press the bottom button' : 'press E'}, then choose Fix. Mending a thing in person takes half the time.`];
}
/** Said inside the window that asks what to do about it, because that covers up the card. */
export const MEND_HINT = 'Tutorial: Fix costs money and takes a few hours, then it is properly mended. Bodge is quick and free, adds Chaos, and some bodges come back. Ignore does nothing, and hopes. Choose Fix this time.';

/**
 * done(state, ctx): whether it has been done. words(state, ctx): [what to do, what to put the marker over, which tab to light].
 * A step with no done waits to be told. ctx: { walk, at: 'garage' | 'laptop', pad, touch }.
 */
export const STEPS = [
  { id: 'laptop', title: 'Find the laptop', walking: true, done: (state, ctx) => ctx.at === 'laptop',
    words: (state, { pad, touch }) => [`${touch ? 'Your left thumb walks and your right thumb looks.' : pad ? 'The left stick walks and the right stick looks.' : 'W A S D or the arrow keys walk, and the mouse looks. If the mouse does nothing, click the picture.'} The laptop is on the workbench, under the green arrow. Look at it and ${touch ? 'tap the words' : pad ? 'press the bottom button' : 'press E'}. Everything in the garage works like that.`, 'laptop'] },
  { id: 'install', title: 'Install something', done: (state) => Object.keys(state.services).length > 0,
    words: (state, { at }) => at === 'laptop' ? ['Open Services and install the Ad Blocker, or anything else you fancy. Services earn money and Reputation, and use up memory and disk.', null, 'services'] : ['Go back to the laptop, and install something from Services.', 'laptop'] },
  { id: 'order', title: 'Buy some hardware', done: (state) => fitted(state) || kit(state).length > 0,
    words: (state, ctx) => ORDER(state, ctx) },
  { id: 'fetch', title: 'Fetch the parcel', done: fitted, words: fetching },
  { id: 'mend', title: 'Mend something', done: (state) => !practising(state) && !canPractise(state), begin: canPractise, words: mending },
  { id: 'goal', title: 'Where this is going',
    words: (state, { walk }) => [`The Start page has a list of goals. Meet them all and you can move somewhere bigger. ${walk ? 'The top left of the screen says what most needs doing. ' : ''}The rest is explained when it happens, which is when it is interesting.`] },
];

/**
 * What the tutorial leaves out, said once each, the first time it matters. Only for somebody who finished the tutorial.
 * when(state): whether it matters now. The first in the list goes first.
 */
export const HINTS = [
  { id: 'dead', title: 'That one is dead', when: (state) => state.hw.some((x) => x.status === 'failed'),
    words: (state, { walk }) => `A dead machine takes everything on it down too. ${walk ? 'Use it where it stands' : 'Pick it on the Start page'} to repair it.` },
  { id: 'trouble', title: 'This one is real', when: (state) => visible(state).some((i) => i.id !== 'loose-card' && i.fixUntil === null),
    words: (state, { walk }) => `It gets mended the same way as the memory card. ${walk ? 'Look for the yellow sign, or Incidents on the laptop' : 'Look under Incidents'}, and decide within ten days, or it is ignored for you.` },
  { id: 'repair', title: 'Somebody wants something mended', when: (state) => state.parcels.some((p) => p.kind === 'job' && p.where === 'drive'),
    words: (state, { walk }) => `Neighbours leave repairs on the drive, and they pay. ${walk ? 'Carry it to the workbench, wait, then take it to the repairs shelf by the garage door.' : 'Open Trent, press Parcels, put it on the bench, and hand it back when it is done.'}` },
  { id: 'meters', title: 'Four things to watch', when: (state) => state.sanity < 70 || state.approval < 64 || state.chaos > 15,
    words: () => 'Reputation is what strangers think. Sanity and Household are you and the people you live with, and if either runs out, so does the game. Chaos is everything you meant to write down.' },
];
/** told: the ids already said, with spaces between. */
export const hintNow = (state, told) => HINTS.find((x) => !told.split(' ').includes(x.id) && x.when(state)) ?? null;

/** The step to show now, from the one it was on: past everything already done, and FINISHED after the last. */
export function guideAt(from, state, ctx) {
  let n = Math.max(0, from);
  while (n < STEPS.length && ((STEPS[n].walking && !ctx.walk) || STEPS[n].done?.(state, ctx))) n++;
  return n < STEPS.length ? n : FINISHED;
}

/** ctx.at: with the mouse busy looking about, the buttons say which key does it. */
export function hintCard(hint, state, ctx) {
  const keys = ctx.at === 'garage' && !ctx.touch;
  return [
    h('div', { class: 'guide-head', 'data-key': 'head' }, h('h2', {}, hint.title)),
    h('p', { 'data-key': 'words', 'aria-live': 'polite' }, hint.words(state, ctx)),
    h('div', { class: 'row', 'data-key': 'do' },
      button(['Right', keys ? [' ', ctx.pad ? face('top') : key('Enter')] : null], 'guideNext', { kind: 'primary', small: true, attrs: { 'data-key': 'next' } }),
      button(['No more tips', keys && !ctx.pad ? [' ', key('T')] : null], 'guideSkip', { small: true, attrs: { 'data-key': 'skip' } })),
  ];
}

export function guideCard(n, state, ctx) {
  const step = STEPS[n];
  const shown = STEPS.filter((x) => ctx.walk || !x.walking);
  const last = n === STEPS.length - 1;
  const keys = ctx.at === 'garage' && !ctx.touch; // the mouse is busy looking, so say which key does it
  return [
    h('div', { class: 'guide-head', 'data-key': 'head' }, h('h2', {}, step.title), h('span', { class: 'num' }, `${shown.indexOf(step) + 1} of ${shown.length}`)),
    h('p', { 'data-key': 'words', 'aria-live': 'polite' }, step.words(state, ctx)[0]),
    h('div', { class: 'row', 'data-key': 'do' },
      step.done ? null : button([last ? 'Off you go' : 'Right', keys ? [' ', ctx.pad ? face('top') : key('Enter')] : null], 'guideNext', { kind: 'primary', small: true, attrs: { 'data-key': 'next' } }),
      button(['Skip the tutorial', keys && !ctx.pad ? [' ', key('T')] : null], 'guideSkip', { small: true, attrs: { 'data-key': 'skip' } })),
  ];
}
