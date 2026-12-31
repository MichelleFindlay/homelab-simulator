// Everything that appears in the dialog. The clock stops while one is open.
import { icon } from './icons.js';
import { h, button } from './dom.js';
import { money, signed, signedMoney } from './format.js';
import { BALANCE } from '../data/balance.js';
import { MODES } from '../data/modes.js';
import { STAGES } from '../data/stages.js';
import { CHOICES, ENDINGS } from '../data/endings.js';
import { choicesFor } from '../engine/actions.js';
import { canInherit } from '../engine/legacy.js';
import { STATIONS } from '../data/radio.js';
import { characters, incidents } from '../engine/content.js';
import { dateText, durationText } from '../engine/calendar.js';
import { importSave } from '../engine/save.js';
import { scoreOf, scoreParts } from '../engine/score.js';
import { titleOf } from '../engine/incidents.js';
import { shell } from './menu.js';
import { canType } from '../engine/terminal.js';
import { postMortem } from '../engine/postmortem.js';
import { canShareCard, cardPicture, cardWords } from './card.js';
import { effectFacts, facts, incidentAbout, incidentChoices } from './panels.js';

const title = (text) => h('h2', { id: 'dialog-title', tabindex: '-1' }, text);

export const personName = (state) => state.player || characters.get(state.character)?.name || 'Somebody';
/** One line about a run, for the buttons that carry on with it. */
export const runLine = (state) => `${personName(state)}, ${STAGES[state.stage - 1].name}, ${dateText(state.hour)}, ${money(Math.floor(state.money))}`;

/** A character's picture, or a blank for runs from before there were any. */
export function portrait(id, label = '') {
  return h('img', { class: 'portrait', src: characters.has(id) ? `assets/portraits/${id}.webp` : BLANK, alt: label, width: 160, height: 160 });
}
const BLANK = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'%3E%3Ccircle cx='20' cy='15' r='7' fill='%237f9186'/%3E%3Cpath d='M6 40a14 14 0 0 1 28 0' fill='%237f9186'/%3E%3C/svg%3E";

// ---- Who is keeping the run ----
export const troubleText = (trouble) => ({
  too_big: 'Patch has run out of room for your runs, so nothing new is being saved. Delete the backup or the run put aside, in Saves.',
  not_signed_in: 'Patch has signed you out, so nothing is being saved. Sign in again from the menu.',
}[trouble] ?? 'Patch is not answering, so your run is only saved on this computer. It will keep trying.');
/** One line on where the run is, so nobody has to wonder. */
export const keeperText = ({ where, player, trouble }) => (trouble ? troubleText(trouble) : {
  account: `Saved on Patch as ${player?.name || player?.handle || 'you'}. Carry on from any device.`,
  guest: 'Saved by Patch, in this browser only. Sign in and it follows you to any device.',
  browser: 'Saved in this browser. When the game is played on Patch, Patch keeps your runs.',
}[where]);
export const keeper = (saves) => h('div', { class: 'row keeper' }, h('span', { class: saves.trouble ? 'status warn' : 'dim' }, `${saves.trouble ? '▲ ' : ''}${keeperText(saves)}`),
  saves.where === 'guest' || saves.trouble === 'not_signed_in' ? button('Sign in to Patch', 'signIn', { small: true }) : null);

/** Two saves, one player: another device or tab, or a run from before signing in. aside: already put away, and about to be replaced. */
export function clashDialog({ clash, where }, aside) {
  const about = (text) => { try { return importSave(text); } catch { return null; } };
  const [mine, theirs] = [about(clash.mine), about(clash.theirs)];
  const card = (label, state, choice) => h('button', { type: 'button', class: 'title-choice', 'data-act': 'clash', 'data-arg': choice, 'aria-disabled': state ? null : 'true', title: state ? null : 'This one cannot be read' }, h('b', {}, label), h('span', {}, state ? `${runLine(state)}. Score ${scoreOf(state).toLocaleString('en-GB')}` : 'This one cannot be read'));
  return [
    h('p', { class: 'eyebrow' }, '▲ Split brain'),
    title('Two Runs, One of You'),
    h('p', {}, `The run on this computer and the one ${where === 'account' ? 'in your Patch account' : 'Patch is keeping'} have gone different ways. Both think they are in charge. Pick the one to carry on with. The other is put aside, not lost.`),
    h('div', { class: 'title-menu' }, card('Carry on with this computer\'s', mine, 'mine'), card(where === 'account' ? 'Carry on with the one in your account' : 'Carry on with the one Patch has', theirs, 'theirs')),
    aside ? h('div', { class: 'aside-note' }, h('p', {}, `There is only room to put one run aside, and there is one there already (${runLine(aside)}). It will be replaced.`)) : null,
  ];
}

/** The opening screen. run: the one in progress. aside: the one put away when a new one was started. */
export function titleDialog({ run, aside, message, saves, tune }) {
  const choice = (label, line, action, kind = '') => h('button', { type: 'button', class: `title-choice ${kind}`, 'data-act': action }, h('b', {}, label), line ? h('span', {}, line) : null);
  const live = run && !run.ending;
  const fresh = !run && !aside; // never played, so nothing to choose between yet
  return [
    h('h2', { id: 'dialog-title', tabindex: '-1', class: 'title-sign' }, h('span', { class: 'tape-label' }, 'Home Lab'), ' ', h('span', { class: 'tape-label' }, 'Simulator')),
    h('p', {}, 'One small computer, one garage and a household with questions.'),
    message ? h('p', { class: 'status bad', role: 'alert' }, `✕ ${message}`) : null,
    h('div', { class: 'title-menu' },
      live ? choice('Continue', runLine(run), 'resume', 'primary') : null,
      fresh ? choice('Start playing', 'Straight into the garage', 'quickStart', 'primary') : null,
      choice('New game', live ? 'Your current run is put aside, not lost' : 'Choose who you are, and how hard it is', 'newGame', live || fresh ? '' : 'primary'),
      aside ? choice(live ? 'Swap to the run you put aside' : 'Bring back the run you put aside', runLine(aside), 'swapRun') : null,
      choice('Play together', 'Invite friends, join a lab, or find a group', 'together'),
      choice('Leaderboard', null, 'board')),
    h('div', { class: 'row' }, button('Graphics', 'graphics', { small: true }), button('Settings', 'settings', { small: true }), button('Saves', 'saves', { small: true }), button('Credits', 'credits', { small: true }), button(tune ? '♪ Music on' : '♪ Music off', 'music', { small: true, attrs: { 'aria-pressed': String(tune) } })),
    h('button', { type: 'button', class: 'pad-chip', 'data-act': 'controls' }, icon('pad', 26), h('span', { class: 'pad-idle' }, h('b', {}, 'Works with a controller'), h('span', {}, 'Console or PC, by cable or Bluetooth')), h('span', { class: 'pad-live' }, h('b', {}, 'Controller connected'), h('span', {}, 'See what the buttons do'))),
    keeper(saves),
  ];
}

/** Whose lab a new run could take over: the one in progress, or the one put aside. */
export const ancestor = (run, aside) => (canInherit(run) ? run : canInherit(aside) ? aside : null);
export function characterDialog({ pick, name, seed, run, aside, mode, heir }) {
  const old = ancestor(run, aside);
  const chosen = characters.get(pick);
  const live = run && !run.ending;
  const start = chosen.start ?? {};
  return [
    title('Who are you?'),
    h('div', { class: 'people', role: 'group', 'aria-label': 'Characters' }, [...characters.values()].map((c) => h('button', { type: 'button', 'data-key': c.id, class: 'person', 'data-act': 'pick', 'data-arg': c.id, 'aria-pressed': String(c.id === pick) },
      portrait(c.id), h('span', {}, c.name)))),
    h('div', { class: 'person-about', 'aria-live': 'polite', 'data-key': 'about' }, h('h3', {}, chosen.name), h('p', {}, chosen.desc),
      facts(effectFacts(chosen.effects), start.money && `Starts with ${money(BALANCE.start.money + start.money)}`, start.chaos && `Starts at ${BALANCE.start.chaos + start.chaos} Chaos`)),
    h('label', { class: 'field', 'data-key': 'name' }, 'Your name, for the leaderboard', h('input', { id: 'player', type: 'text', maxlength: 20, value: name, autocomplete: 'off', spellcheck: 'false', placeholder: chosen.name })),
    h('fieldset', { class: 'picker', 'data-key': 'mode' }, h('legend', {}, 'How seriously are you taking this?'), MODES.map((m) => h('button', { type: 'button', class: 'pick-card', 'data-key': m.id, 'data-act': 'mode', 'data-arg': m.id, 'aria-pressed': String(m.id === mode) }, h('b', {}, m.name), h('span', {}, m.desc), h('span', { class: 'num' }, `Score ×${m.score}`)))),
    old ? h('button', { type: 'button', class: 'pick-card heir', 'data-key': 'heir', 'data-act': 'heir', 'aria-pressed': String(Boolean(heir)) }, h('b', {}, 'New Game+: take over the last lab'), h('span', {}, `The person before you (${runLine(old)}) left some kit, some very old temporary fixes and no documentation.`)) : null,
    h('details', { 'data-key': 'seed' }, h('summary', {}, 'Seed'), h('label', { class: 'field' }, h('span', { class: 'dim' }, 'The same seed, character and decisions give the same run.'), h('input', { id: 'seed', type: 'text', maxlength: 40, value: seed, autocomplete: 'off', spellcheck: 'false' }))),
    live ? h('p', { class: 'aside-note', 'data-key': 'aside' }, `Your current run (${runLine(run)}) will be put aside. You can bring it back from the opening screen.${aside ? ` It takes the place of the one already there (${runLine(aside)}), which will be gone.` : ''}`) : null,
    h('div', { class: 'row', 'data-key': 'go' }, button(live ? 'Start the new game' : 'Start', 'newRun', { kind: 'primary' }), button('Back', 'home')),
  ];
}

/** Nobody has to press anything: the best score goes up by itself. */
const postedLine = ({ state, best }) => (state === 'guest' ? h('div', { class: 'row' }, h('span', { class: 'dim' }, 'You are playing as a guest, so your score is not up here.'), button('Sign in to Patch', 'signIn', { kind: 'primary' }))
  : h('p', { class: state === 'failed' ? 'status warn' : 'dim' }, state === 'posted' ? `Your best is posted by itself. Patch has you at ${best.toLocaleString('en-GB')}.` : state === 'failed' ? '▲ Patch would not take your score just now. It will be tried again by itself.' : 'Your best score is posted by itself, as you play.'));
export function boardDialog(ctx, { list, current, online }) {
  const reached = (e) => (e.ending ? ENDINGS[e.ending].title : e.run === current ? `${STAGES[e.stage - 1].name}, still going` : STAGES[e.stage - 1].name);
  return shell(ctx, 'board', 'Leaderboard', [
    h('h3', {}, 'Your runs'),
    list.length ? h('table', { class: 'board' }, h('thead', {}, h('tr', {}, ['', 'Who', 'Got to', 'Score'].map((t, i) => h('th', { scope: 'col', class: i === 3 ? 'num' : '' }, t || h('span', { class: 'sr' }, 'Place'))))),
      h('tbody', {}, list.slice(0, 15).map((e, i) => h('tr', { class: e.run === current ? 'me' : '' }, h('td', { class: 'num' }, String(i + 1)),
        h('td', { class: 'who' }, portrait(e.character), h('span', {}, h('b', {}, e.name || characters.get(e.character)?.name || 'Somebody'), h('span', { class: 'dim' }, characters.get(e.character)?.name ?? 'Nobody in particular'))),
        h('td', {}, reached(e), h('span', { class: 'dim' }, durationText(e.hour))), h('td', { class: 'num' }, e.score.toLocaleString('en-GB'))))))
      : h('p', { class: 'empty' }, 'Nobody yet. Get something running and you will be first, and also last.'),
    h('h3', {}, 'Everyone, on Patch'),
    !online.there ? h('p', { class: 'dim' }, 'The shared leaderboard opens when the game is played on Patch.')
      : online.error ? h('p', { class: 'status warn' }, `▲ ${online.error}`)
        : !online.list ? h('p', { class: 'dim' }, 'Asking Patch')
          : online.list.length ? h('table', { class: 'board' }, h('tbody', {}, online.list.map((e) => h('tr', {}, h('td', { class: 'num' }, String(e.rank)), h('td', {}, h('b', {}, e.name)), h('td', { class: 'num' }, e.score.toLocaleString('en-GB')))))) : h('p', { class: 'empty' }, 'Nobody yet.'),
    online.there ? postedLine(online.posted) : null,
  ]);
}

/** guided: the tutorial is about to say all of this, one thing at a time. */
export function introDialog(stageNumber, walk = false, heir = null, guided = false) {
  const stage = STAGES[stageNumber - 1];
  return [title(stage.name), h('p', { class: 'dim' }, stage.place), h('p', {}, stage.intro), heir ? h('p', { class: 'aside-note' }, heir) : null,
    guided ? h('p', {}, 'There is a short tutorial. It waits for you to do each thing, and you can skip it whenever you like.') : null,
    stageNumber === 1 && !guided ? h('ol', {},
      walk ? h('li', {}, 'Walk to the laptop on the workbench and press E. Everything is ordered, installed and worried about from there.') : null,
      h('li', {}, 'Install a few services. They start earning within the day.'),
      walk ? h('li', {}, 'Hardware is left on the drive. Open the garage door, carry the box in, and press E at the shelf to fit it.') : h('li', {}, 'Hardware takes a day or three to arrive. When it does, carry it in from your parcels on Trent.'),
      h('li', {}, 'Watch Capacity. Memory and disk are hard limits.'),
      h('li', {}, 'When you meet the goals, move to The Shelf.')) : null,
    h('div', { class: 'row' }, button(stageNumber === 1 ? 'Begin' : 'Carry on', 'close', { kind: 'primary' }))];
}

/** For somebody coming back: the garage was paused, so this is all there is to know. todo: from tasks() in hud.js. */
export function recapDialog(state, todo) {
  const n = Object.keys(state.services).length;
  const lately = state.log.filter((e) => e.kind !== 'info').slice(-3).reverse();
  return [
    h('p', { class: 'eyebrow' }, dateText(state.hour)), title('Where Were You?'),
    h('p', {}, `${STAGES[state.stage - 1].name}, with ${n} ${n === 1 ? 'service' : 'services'} and ${money(Math.floor(state.money))}. Nothing has happened since. The garage waited.`),
    h('h3', {}, 'What needs doing'), h('ul', { class: 'plain' }, todo.map(([glyph, text]) => h('li', {}, h('span', { 'aria-hidden': 'true' }, `${glyph} `), text))),
    lately.length ? [h('h3', {}, 'Before you left'), h('ul', { class: 'plain' }, lately.map((e) => h('li', { class: 'dim' }, e.text)))] : null,
    h('div', { class: 'row' }, button('Carry on', 'close', { kind: 'primary' })),
  ];
}

/** hint: something the tutorial wants said here. */
export function incidentDialog(state, d, inc, inPerson = false, hint = null) {
  return [
    h('p', { class: 'eyebrow' }, '▲ Incident'),
    title(titleOf(inc)), hint ? h('p', { class: 'guide-note' }, hint) : null, incidentAbout(inc), incidentChoices(state, d, inc, inPerson),
    inPerson ? h('p', { class: 'dim' }, 'You are standing in front of it, so a fix takes half as long.') : null,
    !inPerson && canType(inc) ? h('p', { class: 'dim' }, 'Somebody who could type would look at the logs in the Terminal, and be done in half the time.') : null,
    h('p', { class: 'dim' }, `You have ${money(Math.floor(state.money))}. Chaos is ${Math.round(state.chaos)} of 100.`),
    h('div', { class: 'row' }, button('Decide later', 'close', { small: true }), h('span', { class: 'dim' }, 'It waits in the Incidents tab for ten days.')),
  ];
}

export function outcomeDialog({ heading, text, changes }) {
  return [title(heading), h('p', { class: 'outcome' }, text),
    changes.length ? h('p', { class: 'facts' }, changes.map((c) => h('span', {}, c))) : null,
    h('div', { class: 'row' }, button('Carry on', 'close', { kind: 'primary' }))];
}

export function explainDialog(id, state, d) {
  const table = (rows, end) => h('table', {}, h('tbody', {},
    rows.map(([label, value]) => h('tr', {}, h('td', {}, label), h('td', { class: 'num' }, value))),
    end ? h('tr', { class: 'total' }, h('th', { scope: 'row' }, end[0]), h('td', { class: 'num' }, end[1])) : null));
  const settle = (reasons, target) => table(reasons.map(([l, n]) => [l, signed(n)]), ['Settles at', String(Math.round(target))]);
  const body = {
    money: () => ['Money', table([
      ['Services', signedMoney(d.income)], ['What is left of your wages', signedMoney(BALANCE.wagePerMonth)],
      ['Electricity', signedMoney(-d.power.monthlyCost)], ['Internet', signedMoney(-d.network.monthlyCost)],
    ], ['Each month', signedMoney(d.net)]), `Stay below zero for ${BALANCE.bankruptDays} days and the bank steps in.`],
    uptime: () => ['Uptime', null, 'The share of time your services worked over the last 30 days. Struggling counts as up. Installing does not count at all.'],
    rep: () => ['Reputation', null, `Working services add it, broken ones lose it faster. You spend it on upgrades and on moving up. Right now: ${signed(d.repPerDay, 1)} a day.`],
    sanity: () => ['Sanity', settle(d.sanityReasons, d.sanityTarget), 'It drifts towards that number. At zero, there are goats.'],
    approval: () => ['Household Approval', settle(d.approvalReasons, d.approvalTarget), 'It drifts towards that number. At zero, the lab goes out with the recycling.'],
    chaos: () => ['Chaos', null, `Bodges add it. So does having a lot of things, slowly. Fixing and writing it down reduce it. More Chaos means more incidents. At 100, something happens. Bodges still waiting to come back: ${[...incidents.values()].some((i) => i.when?.flag in state.flags) ? 'yes' : 'none'}.`],
  }[id]();
  return [title(body[0]), body[1], h('p', { class: 'dim' }, body[2]), h('div', { class: 'row' }, button('Close', 'close', { kind: 'primary' }))];
}

export const GARAGE_MODELS = ['Hardback Book', 'Pupil Backpack', 'City Bicycle', 'Push Lawn Mower', 'Fridge Freezer', 'Field Workbench', 'Tool Case', 'Tire', 'Cardboard Delivery Box', 'Garden Hoe', 'Laptop', 'Boxy Delivery Van', 'Clipped Boundary Hedge Run', 'Cat', 'Birch Tree', 'Apple Tree', 'Family Crossover SUV', 'Roll-Out Wheelie Bin', 'Round Jetted Suite Tub', 'Backyard Barbecue Grill', 'Backyard Garden Shed', 'Chicken Coop'];

export function creditsDialog(ctx) {
  return shell(ctx, 'settings', 'Credits', [
    h('p', {}, 'The garage, the drive and the garden use these low-poly models by Polyfork, from Patch\'s asset library:'),
    h('ul', {}, GARAGE_MODELS.map((name) => h('li', {}, name))),
    h('p', { class: 'dim' }, 'Licensed CC BY 4.0 (creativecommons.org/licenses/by/4.0). Posed and lit, not otherwise changed, except that the SUV and the books have been repainted. Links to each one are in CREDITS.md.'),
    h('p', { class: 'dim' }, 'The people are from Kenney\'s Mini Characters and the furniture is from Kenney\'s Furniture Kit, both CC0. The furniture has been repainted.'),
    h('p', {}, 'Music, on the opening screen and on the radio:'),
    h('ul', {}, STATIONS.map((x) => h('li', {}, `${x.track}${/MacLeod/.test(x.track) ? ' (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 (creativecommons.org/licenses/by/4.0)' : ' (OpenGameArt.org), CC0'}`))),
    h('p', { class: 'dim' }, 'All of it was converted to MP3 for this game, and made the same loudness.'),
    h('p', { class: 'dim' }, 'Sounds by Kenney, CC0. 3D drawing by three.js, MIT licence. The way the installer is sorted, and the idea of a home lab in one catalogue, come from community-scripts.org. Everything else, the humming and the doorbell included, was made for this game.'),
    h('p', { class: 'dim' }, 'Home Assistant and the names of its hardware belong to the Open Home Foundation and Nabu Casa. They are here because people love them. Neither has any connection with this game, and the pictures are ours.'),
  ], ['settings', 'Settings']);
}

/** The questions that can end a run. Some of them can be waved away. */
export function choiceDialog(state) {
  const about = CHOICES[state.pendingChoice];
  return [title(about.title), h('p', {}, about.text),
    h('div', { class: 'choices' }, choicesFor(state).map((c) => h('div', { class: 'choice' },
      h('button', { type: 'button', class: 'choice-btn', 'data-act': 'ending', 'data-arg': c.id }, h('span', { class: 'choice-text' }, c.label), h('span', { class: 'dim' }, c.hint)))))];
}

/** What a week without you was like. */
export function holidayDialog({ title: heading, lines, text }) {
  return [h('p', { class: 'eyebrow' }, 'You are back'), title(heading), h('p', { class: 'outcome' }, text),
    h('table', {}, h('tbody', {}, lines.map(([k, v]) => h('tr', {}, h('td', {}, k), h('td', { class: 'num' }, v))))),
    h('div', { class: 'row' }, button('Unpack', 'close', { kind: 'primary' }))];
}

export function gameOverDialog(state) {
  const pm = postMortem(state);
  const picture = cardPicture(state);
  return [
    h('p', { class: 'eyebrow' }, `Post-mortem, ${pm.severity}`),
    title(pm.title), h('p', { class: 'outcome' }, pm.text),
    picture ? h('img', { class: 'end-card', src: picture, width: 1200, height: 675, alt: cardWords(state) }) : null,
    h('div', { class: 'row' }, picture && canShareCard() ? button('Share the picture', 'shareCard', { kind: 'primary' }) : null, picture ? button('Save the picture', 'saveCard', { kind: canShareCard() ? '' : 'primary' }) : null, button('Copy the post-mortem', 'copyReport'), button('New game', 'newGame'), button('Leaderboard', 'board'), button('Opening screen', 'title')),
    h('h3', {}, `Score: ${scoreOf(state).toLocaleString('en-GB')}`),
    h('table', {}, h('tbody', {}, scoreParts(state).map(([k, v]) => h('tr', {}, h('td', {}, k), h('td', { class: 'num' }, v.toLocaleString('en-GB')))))),
    h('h3', {}, 'Root cause'), h('p', { class: 'root-cause' }, pm.rootCause),
    h('h3', {}, 'Summary'),
    h('table', {}, h('tbody', {}, pm.stats.map(([k, v]) => h('tr', {}, h('th', { scope: 'row' }, k), h('td', { class: 'num' }, v))))),
    h('h3', {}, 'Timeline'),
    h('ol', { class: 'timeline' }, pm.timeline.map((e) => h('li', {}, h('span', { class: 'when' }, e.when), h('span', {}, e.text)))),
    h('h3', {}, 'Action items'), h('ul', {}, pm.actions.map((a) => h('li', {}, a))),
    h('p', { class: 'dim' }, `Seed "${pm.seed}"`),
  ];
}
