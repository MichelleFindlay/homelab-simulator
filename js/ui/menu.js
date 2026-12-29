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
import { MAX_PACKS, readPack } from '../engine/packs.js';
import { CHOICES, PRESETS, graphicsOf } from '../world/graphics.js';
import { keeper, personName, portrait } from './dialogs.js';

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
    h('p', { class: 'dim' }, `${characters.get(state.character)?.name ?? 'Nobody in particular'}. ${modeOf(state).name}.${state.heir ? ` Lab number ${state.heir + 1} in the family.` : ''} Seed "${state.seed}".`),
    rows(link('box', 'Incident packs', state.packs.length ? `${state.packs.length} added to this lab` : 'Disasters written by other people, as a file', 'packs')),
  ]);
}
/** message: { ok, text } about the last file. */
export function packsDialog(ctx, message) {
  const { state } = ctx;
  const mine = !ctx.together.info.on || ctx.together.info.owner;
  return shell(ctx, 'menu', 'Incident Packs', [
    h('p', { class: 'lead' }, 'A pack is a file of new things to go wrong. They join this lab, and travel with its save.'),
    message ? h('div', { class: `status ${message.ok ? 'ok' : 'bad'} pack-says`, role: message.ok ? 'status' : 'alert', 'data-key': 'says' }, message.text.split('\n').map((line) => h('p', {}, `${message.ok ? '✓' : '✕'} ${line}`))) : null,
    state.packs.length ? h('ul', { class: 'cards', 'data-key': 'list' }, state.packs.map((p) => { const pack = readPack(p.source); return h('li', { class: 'card', 'data-key': p.key }, h('div', { class: 'row between' }, h('h3', {}, pack.name), button('Take it out', 'removePack', { arg: p.key, small: true, why: mine ? null : 'Only the owner of the lab can', attrs: { 'aria-label': `Take out ${pack.name}` } })), h('p', { class: 'dim' }, `${pack.author ? `By ${pack.author}. ` : ''}${pack.list.length} ${pack.list.length === 1 ? 'incident' : 'incidents'}: ${pack.list.slice(0, 6).map((i) => i.title).join(', ')}${pack.list.length > 6 ? ' and more' : ''}.`)); })) : h('p', { class: 'empty', 'data-key': 'none' }, 'None yet. The game thought up all of this by itself.'),
    mine ? [h('label', { class: 'field', 'data-key': 'file' }, 'Choose a pack', h('input', { id: 'pack-file', type: 'file', accept: '.json,application/json' })),
      h('label', { class: 'field', 'data-key': 'text' }, 'Or paste it here', h('textarea', { id: 'pack-text', rows: 5, spellcheck: 'false' })),
      h('div', { class: 'row', 'data-key': 'go' }, button('Add it', 'addPack', { kind: 'primary', why: state.packs.length >= MAX_PACKS ? `${MAX_PACKS} is enough` : null }), button('Save an example to start from', 'examplePack'))] : h('p', { class: 'dim', 'data-key': 'visit' }, 'It is their lab, so it is up to them what goes wrong in it.'),
    h('p', { class: 'dim', 'data-key': 'foot' }, 'A pack is words and numbers. It cannot run anything, and it can only do what the game\'s own incidents can. PACKS.md explains how to write one.'),
  ], ['menu', 'This run']);
}
export function savesDialog(ctx) {
  const { state } = ctx;
  return shell(ctx, 'saves', 'Saves', [
    keeper(ctx.saves),
    rows(state ? link('download', 'Save to a file', 'For when you trust yourself more than the cloud', 'exportFile') : null,
      state ? link('copy', 'Copy the save', 'As text, to paste somewhere you will forget', 'exportCopy') : null,
      link('upload', 'Load a save file', 'Replaces the current run', 'importAsk')),
    h('p', { class: 'dim' }, 'A backup you have not restored is a rumour.'),
  ]);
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
    rows(ctx.state ? link('people', info.busy ? 'Opening the door...' : 'Invite people round', 'Opens this lab to them, and copies a link to send', 'openLab') : null),
    h('div', { class: 'join', 'data-key': 'join' }, h('label', { class: 'field' }, 'Or go round to theirs, with a code', h('input', { id: 'room-code', type: 'text', maxlength: 8, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', placeholder: 'AB12CD' })), button('Join', 'joinLab', { kind: 'primary', why: info.busy ? 'One moment' : null })),
  ]);
}
export function importDialog(ctx, message) {
  return shell(ctx, 'saves', 'Load a Save', [
    h('p', { class: 'lead' }, 'This replaces the current run. Save that to a file first if you will miss it.'),
    message ? h('p', { class: 'status bad', role: 'alert' }, `✕ ${message}`) : null,
    h('label', { class: 'field' }, 'Choose a file', h('input', { id: 'import-file', type: 'file', accept: '.json,application/json' })),
    h('label', { class: 'field' }, 'Or paste it here', h('textarea', { id: 'import-text', rows: 5, spellcheck: 'false' })),
    h('div', { class: 'row' }, button('Load', 'importRun', { kind: 'primary' })),
  ], ['saves', 'Saves']);
}
export function settingsDialog(ctx, settings) {
  return shell(ctx, 'settings', 'Settings', rows(
    link('pad', 'Controls', 'Which keys do what, and how fast you turn your head', 'controls'), link('sliders', 'Graphics', 'Shadows, resolution and the frame rate', 'graphics'),
    flip(settings, 'sound', 'speaker', 'Sound', 'Footsteps, the doorbell and bad news', 'M'), slide(settings, 'humVolume', 'services', 'How loud the servers are', 0, 1, 0.05),
    flip(settings, 'music', 'note', 'Music', 'Hold music, while loading and on the opening screen'),
    flip(settings, 'radio', 'radio', 'The garage radio', 'Music while you play. You can also walk up to it'), choose('station', 'radio', 'Station', STATIONS.map((x) => [x.id, `${x.freq} ${x.name}`]), settings.station),
    slide(settings, 'musicVolume', 'note', 'Music volume', 0, 1, 0.05),
    flip(settings, 'liveExcuses', 'chat', 'Live excuses', 'Asks a website, the API of Chaos, for each excuse. Off, or when it cannot be reached, the game uses its own'),
    flip(settings, 'autoPause', 'incidents', 'Stop for incidents', 'At the laptop, shows each incident as it happens'),
    flip(settings, 'reduceMotion', 'motion', 'Less movement', 'Also follows your system setting'),
    flip(settings, 'walk', 'walk', 'Walk around the garage', 'Off means playing entirely from the laptop. The page reloads'),
    link('info', 'Credits', 'Who made the bicycle', 'credits')));
}
const KEYS = [['W A S D', 'Walk, or use the arrow keys to walk and turn'], ['Mouse', 'Look'], ['E', 'Use whatever you are looking at, and step back from it'], ['Q', 'Put down what you are carrying'], ['Shift', 'Hurry'], ['Space', 'Pause the clock'], ['1 2 3', 'Speed'], ['F', 'Get the Fiddler Nil out, if you have one'], ['M', 'Sound, music and radio on or off'], ['Esc', 'This menu'], ['Touch', 'Left thumb walks, right thumb looks, tap the words to use things']];
export function controlsDialog(ctx, settings) {
  return shell(ctx, 'settings', 'Controls', [
    h('dl', { class: 'keys' }, KEYS.map(([k, words]) => h('div', {}, h('dt', {}, k.length > 7 || k === 'Mouse' || k === 'Touch' ? key(k) : k.split(' ').map((x) => key(x))), h('dd', {}, words)))),
    rows(slide(settings, 'lookSpeed', 'eye', 'Look speed', 0.3, 2.5, 0.1), flip(settings, 'shortcuts', 'keyboard', 'Keyboard shortcuts', 'Space, 1, 2, 3, F and M')),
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
