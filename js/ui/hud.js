// What you see while walking about: a few numbers, what needs doing, and what E would do.
import { h, button } from './dom.js';
import { money } from './format.js';
import { clockText, dateText, durationText } from '../engine/calendar.js';
import { goalProgress } from '../engine/actions.js';
import { carried, parcelName } from '../engine/parcels.js';
import { titleOf, visible } from '../engine/incidents.js';
import { untold } from '../engine/receipts.js';
import { hasFiddler } from '../engine/fiddler.js';
import { FERRET } from '../data/fiddler.js';
import { hardware } from '../engine/content.js';
import { friendOf } from '../engine/friends.js';
import { incidentPlace } from './places.js';
import { BALANCE } from '../data/balance.js';
import { STAGES } from '../data/stages.js';
import { studying } from '../engine/study.js';
import { milestones } from '../engine/milestones.js';
import { neighbourOf } from '../engine/neighbours.js';
import { staying } from '../engine/stories.js';
import { deviceNameOf } from './panels.js';

/** The two or three things most worth doing now, most pressing first. */
export function tasks(state, d) {
  const out = [];
  const holding = carried(state);
  if (holding) {
    const spot = holding.kind === 'hw' ? hardware.get(holding.id).spot : null;
    const where = spot === 'house' ? 'It goes on the small shelf over the workbench, or indoors, over the washing machines' : spot === 'street' ? 'Take it to the shelf, and it will find its own way to the gate' : spot === 'garden' ? 'Take it through the house to the garden. It goes by the shed' : holding.kind === 'cardboard' ? 'Take it out to the recycling bag, by the bin' : holding.kind !== 'job' ? (state.stage >= 4 ? 'Take it to the shelves or the rack' : 'Take it to the shelf') : holding.ready ? 'Take it to the repairs shelf to be paid' : 'Take it to the workbench';
    out.push(['▪', `Carrying: ${parcelName(holding)}. ${where}.`]);
  }
  for (const inc of visible(state)) {
    const at = incidentPlace(inc);
    out.push(inc.fixUntil !== null ? ['◌', `${titleOf(inc)}: being fixed.`] : ['▲', `${titleOf(inc)}. Go to ${at.words ?? `the ${deviceNameOf(state, at.uid)}`}.`, 'warn']);
  }
  const { knock } = state.neighbours;
  if (knock) out.push(['▪', `${neighbourOf.get(knock.id).name} is at the door, about the internet. See Street, on the laptop.`]);
  const { offer } = state.neighbours;
  if (offer) out.push(['▪', `${neighbourOf.get(offer).name} has asked you for something. See Street, on the laptop.`]);
  const outside = state.parcels.filter((p) => p.where === 'drive').length;
  if (outside) out.push(['▪', `${outside === 1 ? 'A parcel is' : `${outside} parcels are`} on the drive.${state.doorOpen ? '' : ' Open the garage door.'}`]);
  const inside = state.parcels.filter((p) => p.where === 'garage').length;
  if (inside) out.push(['▪', `${inside === 1 ? 'A parcel is' : `${inside} parcels are`} on the garage floor.`]);
  if (state.cardboard > BALANCE.cardboard.ignoreUpTo && holding?.kind !== 'cardboard') out.push(['▪', `${state.cardboard} flattened boxes. The household would like them in the recycling bag.`]);
  if (state.parcels.some((p) => p.where === 'bench' && p.ready)) out.push(['✓', 'A repair on the bench is mended. Take it to the repairs shelf to be paid.']);
  if (!Object.keys(state.services).length) out.push(['▪', 'Install something to run. The laptop is on the workbench.']);
  if (d.dust > 0.45) out.push(['▪', 'The lab is getting dusty, which makes it hot.']);
  if (state.calls.length) out.push(['▪', `${friendOf(state.calls[0].friend).name} is on the phone${state.calls.length > 1 ? `, and ${state.calls.length - 1} more` : ''}. Answer on Natter, on the laptop.`]);
  if (state.auction.won.length) out.push(['▪', 'Something you won is waiting in a car park. See Going Once, on the laptop.']);
  if (untold(state).length) out.push(['▪', 'Somebody will ask about the bank statement. Get in first, on Natter.']);
  if (state.fiddler.tempt) out.push(['▪', `${FERRET} has had an idea. Get the Fiddler Nil out.`]);
  if (state.alerts.unread > 150) out.push(['▪', `${Math.floor(state.alerts.unread)} unread alerts. One of them may mean it.`]);
  if (state.debt > 60) out.push(['▪', 'Almost nothing is written down. Past you is planning something.']);
  if (state.generator.on && d.power.grid) out.push(['▪', 'The generator is running, and the mains is on.']);
  const goal = goalProgress(state);
  if (goal.met) out.push(['✓', goal.last ? 'You have outgrown this garage. See the laptop.' : `Ready to move to ${STAGES[state.stage].name}. Use the laptop.`]);
  if (!out.length) {
    const soon = milestones(state, d).find((m) => !m.done);
    const part = soon?.items.find((i) => i.have < i.need);
    if (part) out.push(['○', `${soon.name}. ${part.label}: ${part.have} of ${part.need}.`]);
    const next = goal.items.find((i) => i.have < i.need);
    if (next && !part) out.push(['○', `${next.label}: ${next.money ? money(next.have) : next.have} of ${next.money ? money(next.need) : next.need} for ${goal.last ? 'the finish' : STAGES[state.stage].name}.`]);
  }
  const guest = staying(state);
  if (guest) out.push(['◌', `${guest.name}: here for another ${durationText(Math.max(1, guest.left))}.`]);
  const lesson = studying(state);
  if (lesson) out.push(['◌', `Learning ${lesson.def.name}: ${durationText(Math.max(1, lesson.left))} left.${state.studyNext.length ? ` ${state.studyNext.length} more lined up.` : ''}`]);
  return out.slice(0, 4);
}

const small = (label, value, low) => h('div', { class: `stat ${low ? 'low' : ''}` }, h('span', {}, label), h('b', { class: 'num' }, low ? `▲ ${value}` : value));

const LEARNED = 20; // minutes of walking about, by which time you know which key is which
/** Whether to show the line that says what the keys do. */
export const showKeys = ({ keyHints, walked }) => keyHints === 'on' || (keyHints === 'auto' && walked < LEARNED);

/** What to press to start the clock again, for whatever they are playing with. */
export const howToResume = ({ usingPad, touch }) => (usingPad ? 'Press Select to start it.' : touch ? 'Tap Resume to start it.' : 'Press Space to start it.');

export function hudNodes(state, d, game) {
  return [
    h('div', { class: 'hud-stats', 'data-key': 'stats' },
      h('span', { class: 'num' }, `${clockText(state.hour)}, ${dateText(state.hour)}`),
      small('Money', money(Math.floor(state.money)), state.money < 0),
      small('Reputation', Math.floor(state.rep)), small('Sanity', Math.round(state.sanity), state.sanity < 30),
      small('Household', Math.round(state.approval), state.approval < 30), small('Chaos', Math.round(state.chaos), state.chaos > 70)),
    h('ul', { class: 'hud-tasks', 'data-key': 'tasks', 'aria-label': 'To do' }, game.paused ? h('li', { class: 'paused' }, h('span', { 'aria-hidden': 'true' }, 'Ⅱ'), h('span', {}, `The clock is paused. ${howToResume(game)}`)) : null, tasks(state, d).map(([glyph, text, level]) => h('li', { class: level ?? '' }, h('span', { 'aria-hidden': 'true' }, glyph), h('span', {}, text)))),
    h('div', { class: 'hud-right', 'data-key': 'right' },
      button(game.paused ? '▶ Resume' : game.touch ? 'Ⅱ Pause' : `Ⅱ ${game.speed}x`, 'pause', { small: true, attrs: { 'aria-label': game.paused ? 'Paused. Resume' : `Running at ${game.speed} times speed. Pause` } }),
      game.touch ? button(`Speed ${game.speed}x`, 'faster', { small: true, attrs: { 'aria-label': `Speed ${game.speed} times. Change it` } }) : null,
      button(game.touch ? 'Phone' : 'Phone (P)', 'phone', { small: true, attrs: { title: 'P', 'aria-label': 'Phone' } }),
      button(game.touch ? 'News' : 'News (L)', 'news', { small: true, attrs: { title: 'L', 'aria-label': 'News: what you missed' } }),
      button('Menu', 'menu', { small: true }),
      hasFiddler(state) ? button('Fiddler (F)', 'openFiddler', { small: true, attrs: { title: 'F', 'aria-label': 'Fiddler' } }) : null,
      carried(state) ? button('Put down', 'drop', { small: true }) : null),
    showKeys(game.settings) ? h('p', { class: 'hud-keys', 'data-key': 'keys' }, game.usingPad ? 'Left stick to move, right stick to look. Bottom button use, right button put down, left trigger hurry, shoulders speed, up for news, down for your phone, Select pause, Start menu.' : `W A S D or arrows to move. Mouse to look. E use, Q put down, Shift hurry, Space pause, 1 2 3 speed, P phone, L news, Esc menu.${hasFiddler(state) ? ' F Fiddler Nil.' : ''}`) : null,
  ];
}
