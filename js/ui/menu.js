// The menu: the whole screen, with the garage out of focus behind it. Every page has the same frame.
import { h, button, bar } from './dom.js';
import { icon } from './icons.js';
import { money } from './format.js';
import { STAGES } from '../data/stages.js';
import { ACHIEVEMENTS } from '../data/achievements.js';
import { characters } from '../engine/content.js';
import { dateText } from '../engine/calendar.js';
import { uptime } from '../engine/derive.js';
import { scoreOf } from '../engine/score.js';
import { goalCard } from './panels.js';
import { modeOf } from '../data/modes.js';
import { STATIONS } from '../data/radio.js';
import { CHOICES, PRESETS, graphicsOf } from '../world/graphics.js';
import { face } from './gamepad.js';
import { keeper, personName, portrait, runLine } from './dialogs.js';

const key = (text) => h('kbd', { class: 'cap' }, text);
/** ctx: { state, atTitle, saves, walk }. state is null when nothing has been started. */
const TABS = [
  ['menu', 'run', 'This Run', (ctx) => ctx.state], ['medals', 'medal', 'Achievements', (ctx) => ctx.state], ['board', 'trophy', 'Leaderboard'],
  ['together', 'people', 'Together'], ['saves', 'save', 'Saves'], ['settings', 'gear', 'Settings'],
];
/** tab: which of the five is lit. up: [action, words] for the way back from a page inside a page. */
export function shell(ctx, tab, heading, body, up) {
  const out = ctx.atTitle ? 'home' : 'close';
  const { state } = ctx;
  return [h('div', { class: 'shell', 'data-key': 'shell' },
    h('header', { class: 'shell-head' },
      h('div', {}, h('h2', { id: 'dialog-title', tabindex: '-1', class: 'tape-label' }, heading),
        up ? h('button', { type: 'button', class: 'quiet', 'data-act': up[0] }, icon('back', 17), up[1]) : h('button', { type: 'button', class: 'quiet', 'data-act': 'title' }, icon('home', 17), 'Opening screen')),
      h('nav', { 'aria-label': 'Menu pages' }, TABS.filter(([, , , when]) => !when || when(ctx)).map(([id, picture, label]) => h('button', { type: 'button', class: 'shell-tab', 'data-act': id, 'data-key': id, 'aria-current': id === tab ? 'page' : null }, h('span', {}, icon(picture, 26)), label))),
      h('button', { type: 'button', class: 'quiet shut', 'data-act': out, 'aria-label': 'Close the menu' }, key('Esc'), icon('shut', 24))),
    h('div', { class: 'shell-body', 'data-key': `b-${heading}` }, h('div', { class: 'shell-page' }, body)),
    h('footer', { class: 'shell-foot' },
      state ? h('div', { class: 'me' }, portrait(state.character), h('div', {}, h('b', {}, personName(state)), h('span', {}, `Score ${scoreOf(state).toLocaleString('en-GB')}`))) : null,
      h('button', { type: 'button', class: 'quiet', 'data-act': 'newGame' }, icon('restart', 19), 'New game'),
      h('button', { type: 'button', class: 'go', 'data-act': out, 'data-main': 'yes' }, ctx.atTitle ? 'Done' : h('span', {}, 'Back', h('span', { class: 'where' }, state?.ending ? ' to the post-mortem' : ctx.walk ? ' to the garage' : ' to the lab')), icon('next', 22))))];
}

// ---- Rows ----
const row = (picture, label, hint, control, tag = 'div', attrs = {}) => h(tag, { class: 'menu-row', 'data-key': label, ...attrs }, icon(picture, 27), h('span', { class: 'row-words' }, h('b', {}, label), hint ? h('span', {}, hint) : null), control);
const link = (picture, label, hint, action) => row(picture, label, hint, icon('next', 22), 'button', { type: 'button', 'data-act': action });
const flip = (settings, id, picture, label, hint, cap) => row(picture, cap ? h('span', {}, label, ' ', key(cap)) : label, hint, h('input', { type: 'checkbox', role: 'switch', class: 'flip', 'data-setting': id, checked: settings[id] }), 'label', { 'data-key': id });
const slide = (settings, id, picture, label, min, max, step) => row(picture, label, null, h('input', { type: 'range', min, max, step, value: settings[id], 'data-setting': id }), 'label', { 'data-key': id });
const pick = (id, picture, label, value, hint) => row(picture, label, hint, h('select', { 'data-setting': id }, CHOICES[id].map(([v, words]) => h('option', { value: v, selected: v === value }, words))), 'label', { 'data-key': id });
const choose = (id, picture, label, options, value, hint) => row(picture, label, hint, h('select', { 'data-setting': id }, options.map(([v, words]) => h('option', { value: v, selected: v === value }, words))), 'label', { 'data-key': id });
const rows = (...list) => h('div', { class: 'menu-rows' }, list);

// ---- Pages ----
export function menuDialog(ctx) {
  const { state } = ctx;
  const stage = STAGES[state.stage - 1];
  const up = uptime(state);
  const figure = (n, words) => h('div', {}, h('b', { class: 'num' }, n), h('span', {}, words));
  return shell(ctx, 'menu', stage.name, [
    h('p', { class: 'lead' }, `${dateText(state.hour)}. ${stage.place}`),
    h('div', { class: 'run-figures' }, figure(money(Math.floor(state.money)), 'in the bank'), figure(up === null ? 'None yet' : `${up.toFixed(1)}%`, 'uptime, 30 days'), figure(String(Object.keys(state.services).length), 'services'), figure(String(state.hw.length), 'devices'), figure(`${Object.keys(state.medals).length}/${ACHIEVEMENTS.length}`, 'achievements')),
    h('div', { class: 'run-goal' }, goalCard(state, false)),
    rows(link('log', 'What did I miss?', 'The news, with whatever has happened since you last looked', 'news')),
    h('p', { class: 'dim' }, `${characters.get(state.character)?.name ?? 'Nobody in particular'}. ${modeOf(state).name}.${state.heir ? ` Lab number ${state.heir + 1} in the family.` : ''} Seed "${state.seed}".`),
  ]);
}
const ago = (ms) => { const n = Math.round(ms / 1000); return n < 20 ? 'just now' : n < 90 ? 'a minute ago' : `${Math.round(n / 60)} minutes ago`; };
/** runs: { aside, backup, waiting }. The clock is stopped while this is open, so a save is a save. */
export function savesDialog(ctx, { aside, backup, waiting }) {
  const { state, saves } = ctx;
  const slot = (id, name, run, empty, ...buttons) => h('section', { class: `save-slot ${run ? '' : 'empty'}`, 'data-key': id }, run ? portrait(run.character) : icon('save', 34),
    h('div', {}, h('h3', {}, name), run ? [h('p', {}, runLine(run)), h('p', { class: 'dim' }, `Score ${scoreOf(run).toLocaleString('en-GB')}${run.ending ? '. Finished' : ''}`)] : h('p', { class: 'dim' }, empty), h('div', { class: 'row' }, buttons)));
  const when = saves.where === 'browser' || saves.trouble ? null : waiting ? 'Sending the last few seconds.' : saves.sentAt ? `Last saved ${ago(Date.now() - saves.sentAt)}.` : null;
  return shell(ctx, 'saves', 'Saves', [
    h('div', { 'data-key': 'keeper' }, keeper(saves), h('p', { class: 'dim' }, `It saves by itself every few seconds.${when ? ` ${when}` : ''}`)),
    h('div', { class: 'save-slots', 'data-key': 'slots' },
      slot('now', 'The run you are playing', state, 'There is nothing here yet.', state ? [saves.where === 'browser' ? null : button('Save now', 'saveNow', { small: true }), button('Back it up', 'takeBackup', { small: true, kind: 'primary' }), button('Start it again', 'ask', { arg: 'restart', small: true })] : button('New game', 'newGame', { small: true, kind: 'primary' })),
      slot('backup', 'Your backup', backup, 'A backup you have not taken is a wish. A backup you have not restored is a rumour.', backup ? [button('Restore it', state ? 'ask' : 'restoreRun', { arg: 'restore', small: true }), button('Delete it', 'ask', { arg: 'backup', small: true })] : null),
      slot('aside', 'The run you put aside', aside, 'When you start a new game, the old one goes here.', aside ? [button(state ? 'Swap to it' : 'Carry on with it', 'swapRun', { small: true }), button('Delete it', 'ask', { arg: 'aside', small: true })] : null)),
    state || aside || backup ? h('div', { class: 'row danger', 'data-key': 'all' }, button('Delete everything and start fresh', 'ask', { arg: 'wipe', small: true })) : null,
  ]);
}
/** The things that cannot be undone. [heading, what happens, the button, what it does] */
const ASK = {
  restart: ['Start This Run Again?', 'Back to one small computer on a shelf, as the same person. Everything in this run goes, achievements included. Your backup and the run you put aside are not touched.', 'Yes, start again', 'restartRun'],
  restore: ['Restore the Backup?', 'The run you are playing is replaced by the backup, and is gone. The backup stays where it is.', 'Restore it', 'restoreRun'],
  backup: ['Delete the Backup?', 'It will not be there when you need it. That is the usual time to find out.', 'Delete the backup', 'forgetRun'],
  aside: ['Delete the Run You Put Aside?', 'It has been waiting patiently.', 'Delete that run', 'forgetRun'],
  wipe: ['Delete Everything?', 'The run you are playing, the backup, the run you put aside, and the list of your own runs, on every device. Scores already on the shared leaderboard stay there. Your settings stay too.', 'Delete all of it', 'wipeRuns'],
};
export const asks = (id) => Object.hasOwn(ASK, id);
export function askDialog(ctx, id) {
  const [heading, text, yes, action] = ASK[id];
  return shell(ctx, 'saves', heading, [h('p', { class: 'lead' }, text), h('p', {}, 'This cannot be undone.'), h('div', { class: 'row' }, button('No, go back', 'saves', { kind: 'primary' }), button(yes, action, { arg: id, kind: 'danger' }))], ['saves', 'Saves']);
}
export function togetherDialog(ctx, { info, available }) {
  const role = (p) => [p.owner ? 'Owns the lab' : 'Visiting', p.host ? 'their computer keeps the clock' : null].filter(Boolean).join(', ');
  const trouble = info.trouble ? h('p', { class: 'status warn', role: 'alert', 'data-key': 'trouble' }, `▲ ${info.trouble}`) : null;
  if (info.on) return shell(ctx, 'together', 'Together', [
    h('div', { class: 'room-code', 'data-key': 'code' }, h('span', {}, 'The code for this garage'), h('b', {}, info.code), button('Copy the invite link', 'invite', { kind: 'primary' })), trouble,
    h('ul', { class: 'menu-rows plain-list', 'data-key': 'who' }, info.players.map((p) => h('li', { class: 'menu-row', 'data-key': p.id }, icon('person', 27), h('span', { class: 'row-words' }, h('b', {}, p.name, p.me ? ' (you)' : ''), h('span', {}, role(p)))))),
    h('p', { class: 'dim', 'data-key': 'about' }, info.owner ? 'It is your lab, so it is your save. Everybody can spend your money, which is the point of friends.' : 'It is their lab and their save. Yours is where you left it, and comes back when you leave.'),
    rows(link('door', 'Leave', info.owner ? 'Close the door. You keep the lab' : 'Go back to your own', 'leaveLab')),
  ]);
  return shell(ctx, 'together', 'Together', [
    h('p', { class: 'lead' }, 'Up to four people in one garage: one lab, one bank account, and nobody admitting who bodged it.'), trouble,
    available() ? null : h('p', { class: 'dim', 'data-key': 'not' }, 'Playing together works when the game is played on Patch.'),
    rows(ctx.state ? link('people', info.busy ? 'Opening the door...' : 'Invite people round', 'Opens this lab to them, and copies a link to send', 'openLab')
      : link('people', 'Start a shared lab', 'Choose a character, then open a room and copy an invite link', 'newMultiplayerGame')),
    ctx.state ? rows(link('people', info.busy ? 'Looking for a group...' : 'Quick match', 'Find other players, or open this lab to a group', 'quickMatch')) : null,
    h('div', { class: 'join', 'data-key': 'join' }, h('label', { class: 'field' }, 'Or go round to theirs, with a code', h('input', { id: 'room-code', type: 'text', maxlength: 6, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', placeholder: 'AB12CD' })), button('Join', 'joinLab', { kind: 'primary', why: info.busy ? 'One moment' : null })),
  ]);
}
export function settingsDialog(ctx, settings) {
  return shell(ctx, 'settings', 'Settings', rows(
    link('pad', 'Controls', 'Which keys and buttons do what, and how fast you turn your head', 'controls'), link('sliders', 'Graphics', 'Shadows, resolution and the frame rate', 'graphics'),
    choose('textSize', 'search', 'Text size', [[90, 'Small'], [100, 'Normal'], [115, 'Large'], [130, 'Larger'], [150, 'Largest']], settings.textSize, 'Everything you read, on every page'),
    link('motion', 'Motion', 'Motion sickness mode, view bobbing and anything else that sways', 'motion'),
    flip(settings, 'sound', 'speaker', 'Sound', 'Footsteps, the doorbell and bad news', 'M'), slide(settings, 'humVolume', 'services', 'How loud the servers are', 0, 1, 0.05),
    slide(settings, 'alertVolume', 'incidents', 'How loud alerts and the doorbell are', 0, 1, 0.05),
    flip(settings, 'music', 'note', 'Music', 'Hold music, while loading and on the opening screen'),
    flip(settings, 'radio', 'radio', 'The garage radio', 'Music while you play. You can also walk up to it'), choose('station', 'radio', 'Station', STATIONS.map((x) => [x.id, `${x.freq} ${x.name}`]), settings.station),
    slide(settings, 'musicVolume', 'note', 'Music volume', 0, 1, 0.05),
    flip(settings, 'autoPause', 'incidents', 'Stop for incidents', 'At the laptop, shows each incident as it happens'),
    ctx.walk ? flip(settings, 'jobArrow', 'next', 'Arrow to the next job', 'A green arrow over whatever most needs you, and at the edge of the screen when it is out of sight') : null,
    flip(settings, 'walk', 'walk', 'Walk around the garage', 'Off means playing entirely from the laptop. The page reloads'),
    link('info', 'Credits', 'Who made the bicycle', 'credits')));
}
const KEYS = [['W A S D', 'Walk, or use the arrow keys to walk and turn'], ['Mouse', 'Look'], ['E', 'Use whatever you are looking at, and step back from it'], ['Q', 'Put down what you are carrying'], ['Shift', 'Hurry'], ['Space', 'Pause the clock'], ['1 2 3', 'Speed'], ['F', 'Get the Fiddler Nil out, or put it away'], ['P', 'Get your phone out, or put it away'], ['L', 'The news: what you missed'], ['N', 'Skip whatever the screwdriver is saying'], ['T', 'Skip the tutorial'], ['M', 'Sound, music and radio on or off'], ['Esc', 'This menu'], ['Touch', 'Left thumb walks, right thumb looks, tap the words to use things']];
const PAD = [['Left stick', 'Walk, or move the highlight in a menu'], ['Right stick', 'Look, or scroll'], ['bottom', 'Use whatever you are looking at, or pick'], ['right', 'Put down what you are carrying, or go back'], ['left', 'Look closer'], ['top', 'Get the Fiddler Nil out, if you have one'],
  ['Left trigger', 'Hurry'], ['Shoulders', 'Slower and faster, or the page before and after'], ['Pad up', 'The news: what you missed'], ['Pad down', 'Get your phone out'], ['Start', 'This menu'], ['Select', 'Pause the clock']];
export function controlsDialog(ctx, settings) {
  return shell(ctx, 'settings', 'Controls', [
    h('dl', { class: 'keys' }, KEYS.map(([k, words]) => h('div', {}, h('dt', {}, k.length > 7 || k === 'Mouse' || k === 'Touch' ? key(k) : k.split(' ').map((x) => key(x))), h('dd', {}, words)))),
    h('h3', {}, 'With a controller'),
    h('dl', { class: 'keys' }, PAD.map(([k, words]) => h('div', {}, h('dt', {}, ['bottom', 'right', 'left', 'top'].includes(k) ? face(k) : key(k)), h('dd', {}, words)))),
    rows(slide(settings, 'lookSpeed', 'eye', 'Look speed', 0.3, 2.5, 0.1), slide(settings, 'padSpeed', 'pad', 'Controller look speed', 0.3, 2.5, 0.1), slide(settings, 'rumble', 'pad', 'Controller vibration', 0, 1, 0.1),
      ctx.walk ? choose('keyHints', 'keyboard', 'Key hints', [['auto', 'Until I know them'], ['on', 'Always'], ['off', 'Never']], settings.keyHints, 'The line at the bottom of the screen that says what the keys do') : null,
      flip(settings, 'shortcuts', 'keyboard', 'Keyboard shortcuts', 'Space, 1, 2, 3, F, P, L, N, T and M'), link('info', 'Show the tutorial', 'Starts it again from the beginning', 'guideAgain')),
  ], ['settings', 'Settings']);
}
/** Motion sickness mode sets the finer choices itself, so they are put away while it is on. walk: whether there is a garage to walk about in. */
export function motionDialog(ctx, settings, walk) {
  const { comfort } = settings;
  return shell(ctx, 'settings', 'Motion', [
    h('p', { class: 'lead' }, 'The game is about servers falling over. You should not have to.'),
    rows(flip(settings, 'comfort', 'motion', 'Motion sickness mode', 'No bobbing or drifting, gentler hurrying and turning, and darker edges while you move'),
      comfort || !walk ? null : flip(settings, 'bob', 'walk', 'View bobbing', 'Your head goes up and down as you walk, as heads do'),
      comfort ? null : flip(settings, 'drift', 'home', 'Drifting pictures', 'The slow sway of the opening screen, and views that slide'),
      comfort || !walk ? null : flip(settings, 'gentle', 'clock', 'Gentler hurrying and turning', 'Shift, the arrow keys and the controller all calm down'),
      comfort || !walk ? null : flip(settings, 'edges', 'eye', 'Darker edges while you move', 'Less rushing past in the corner of your eye'),
      flip(settings, 'reduceMotion', 'door', 'Less movement', 'Stops doors, the cat and the fans too. Also follows your system setting')),
    walk ? rows(slide(settings, 'lookSpeed', 'eye', 'Look speed', 0.3, 2.5, 0.1), slide(settings, 'padSpeed', 'pad', 'Controller look speed', 0.3, 2.5, 0.1), slide(settings, 'fov', 'screen', 'Field of view', 55, 100, 1)) : null,
    walk ? h('p', { class: 'dim' }, 'If it still turns your stomach, try a wider field of view, or turn off "Walk around the garage" in Settings and play from the laptop.') : null,
  ], ['settings', 'Settings']);
}
/** info: what the graphics card says about itself, or null when nothing is being drawn in 3D. */
export function graphicsDialog(ctx, settings, info, needsReload) {
  const now = graphicsOf(settings);
  const up = ['settings', 'Settings'];
  if (!info) return shell(ctx, 'settings', 'Graphics', h('p', { class: 'lead' }, 'You are playing from the laptop, so there is no 3D to adjust. Turn on "Walk around the garage" in Settings.'), up);
  return shell(ctx, 'settings', 'Graphics', [
    rows(pick('gfx', 'sliders', 'Quality', settings.gfx in PRESETS || settings.gfx === 'custom' ? settings.gfx : 'auto', 'Changing anything below makes this your own'),
      pick('resolution', 'screen', 'Resolution', now.resolution), pick('shadows', 'shadow', 'Shadows', now.shadows), pick('textures', 'grid', 'Sharp textures at an angle', now.textures), pick('fpsLimit', 'clock', 'Frame rate limit', settings.fpsLimit),
      slide(settings, 'brightness', 'sun', 'Brightness', 0.5, 1.8, 0.05), slide(settings, 'fov', 'eye', 'Field of view', 55, 100, 1),
      flip({ smooth: now.smooth }, 'smooth', 'screen', 'Smooth edges', 'Multisampling. Takes effect when the page reloads'), flip(settings, 'showFps', 'clock', 'Show the frame rate', 'In the corner, judging you')),
    h('div', { class: 'row', 'data-key': 'do' }, needsReload ? button('Reload now', 'reload', { kind: 'primary' }) : null, button('Put it all back', 'graphicsReset')),
    h('table', { 'data-key': 'info' }, h('tbody', {}, info.map(([k, v]) => h('tr', {}, h('td', {}, k), h('td', { class: 'num' }, v))))),
  ], up);
}
export function medalsDialog(ctx) {
  const { state } = ctx;
  const got = ACHIEVEMENTS.filter((a) => state.medals[a.id] !== undefined);
  return shell(ctx, 'medals', 'Achievements', [
    bar('In this run', got.length, ACHIEVEMENTS.length, `${got.length} of ${ACHIEVEMENTS.length}. Nobody has asked to see them`, { warnAt: 9, badAt: 9 }),
    h('ul', { class: 'medals' }, [...got, ...ACHIEVEMENTS.filter((a) => !got.includes(a))].map((a) => h('li', { class: got.includes(a) ? 'got' : '' }, h('span', { class: 'medal', 'aria-hidden': 'true' }, got.includes(a) ? '★' : '☆'),
      h('div', {}, h('b', {}, a.name), h('p', { class: 'dim' }, a.desc), got.includes(a) ? h('p', { class: 'dim' }, `✓ ${dateText(state.medals[a.id])}`) : h('span', { class: 'sr' }, 'Not yet'))))),
  ]);
}
