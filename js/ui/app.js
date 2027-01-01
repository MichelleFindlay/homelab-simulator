// Connects the page to the game: draws the current state and turns clicks and keys into actions.
import { h, button, render } from './dom.js';
import * as panels from './panels.js';
import { icon } from './icons.js';
import { addressOf, crumbs, openSites, siteOf, trusted, groupNav, tabOf, tabsFor } from './sites.js';
import * as dialogs from './dialogs.js';
import * as menus from './menu.js';
import { wireTerminal } from './termpage.js';
import { signed, signedMoney } from './format.js';
import { derive, uptime } from '../engine/derive.js';
import { characters } from '../engine/content.js';
import { clockText, dateText } from '../engine/calendar.js';
import { WEATHER } from '../engine/weather.js';
import { titleOf } from '../engine/incidents.js';
import { hudNodes, tasks } from './hud.js';
import { meterDigits, meterNow, windowNodes } from './windows.js';
import { music } from '../music.js';
import { online, readBoard, readOnline } from '../board.js';
import { cardFile, cardPicture } from './card.js';
import { CUSTOM, DEFAULTS, graphicsOf } from '../world/graphics.js';
import { motionNow } from '../world/motion.js';
import { migrateActions } from './migrate.js';
import { postMortem, postMortemText } from '../engine/postmortem.js';
import { BALANCE } from '../data/balance.js';
import { visible } from '../engine/incidents.js';
import { SERVER_NAMES } from '../data/words.js';
import { FERRET, TOOLS } from '../data/fiddler.js';
import { hasFiddler, whyNotFiddle } from '../engine/fiddler.js';
import { excuse } from '../excuses.js';
import { createGamepad, face } from './gamepad.js';
import { createMessages } from './messages.js';
import { press, says, startGame, step } from './games.js';
import { segueCard } from './driver.js';
import { FINISHED, MEND_HINT, STEPS, guideAt, guideCard, hintCard, hintNow } from './guide.js';
import { startClock, track } from '../telemetry.js';
import { hear } from '../noises.js';
import { drawFiddler } from './fiddler.js';
import { isLocalDevHost, unlockAllFeatures, unlockToStage } from '../engine/devtools.js';
import { STAGES } from '../data/stages.js';

const $ = (id) => document.getElementById(id);
const PLACE_KEYS = ['tab', 'kind', 'product', 'category', 'subject', 'place', 'layout', 'neighbour']; // what the browser's Back button remembers
const MUST_ANSWER = ['title', 'clash', 'sentience', 'gameover'];

export function createApp(game, sound) {
  const ui = { tab: 'home', kind: null, product: null, category: null, subject: null, place: null, layout: null, neighbour: null, last: {}, plan: {}, picks: [], drag: null, search: {}, past: [], future: [], selected: null, manage: null, dialog: null, dialogAt: 0, view: null, viewStage: null, walk: false, inPerson: false, device: null, devToolsOpen: false,
    atTitle: false, live: null, window: null, meterLast: null, part: 0, pick: null, portrait: dialogs.portrait, settings: game.settings, mode: null, heir: false, tool: null, game: null, fiddled: null, newsSeen: null, newsFrom: null };
  let latest = null; // the last derive(), for the parts drawn every frame
  let world = null;
  let place = 'laptop'; // or 'garage', when there is one to walk about in
  const dialog = $('dialog');
  const localDev = isLocalDevHost(window.location.hostname);

  // ---- Camera: pulls back to show more of the garage as the lab grows ----
  const still = () => motionNow(game.settings).still;
  function aimCamera(stage) {
    if (ui.viewStage === stage.n) return;
    const from = ui.view;
    const forward = ui.viewStage !== null && stage.n === ui.viewStage + 1;
    ui.viewStage = stage.n;
    ui.view = [...stage.scene.view];
    if (!forward || !motionNow(game.settings).drift) return;
    const start = performance.now();
    const step = (now) => {
      if (ui.viewStage !== stage.n) return;
      const t = Math.min(1, Math.max(0, (now - start) / 1800));
      const ease = t * t * (3 - 2 * t);
      ui.view = stage.scene.view.map((n, i) => from[i] + (n - from[i]) * ease);
      document.querySelector('.rack')?.setAttribute('viewBox', ui.view.join(' '));
      if (t < 1) requestAnimationFrame(step);
    };
    ui.view = from;
    requestAnimationFrame(step);
  }

  // ---- The tutorial ----
  const touch = game.touch = matchMedia('(pointer: coarse)').matches;
  const guideCtx = () => ({ walk: Boolean(world), at: place, pad: Boolean(game.usingPad), touch });
  /** The step on the screen now, or null. Somebody else's lab has somebody else to explain it. */
  function guideStep() {
    const from = game.settings.guide;
    if (from < 0 || from >= STEPS.length || ui.atTitle || !game.hasRun || game.state.ending || game.together.visiting()) return null;
    const n = guideAt(from, game.state, guideCtx());
    if (n !== from) { game.set('guide', n); if (n < STEPS.length) track('tutorial_step', { step: STEPS[n].id }); }
    return n === FINISHED ? null : n;
  }
  let asked = false; // whether something is about to go wrong on purpose
  function startGuide() { game.set('hints', false); game.set('told', ''); game.set('guide', 0); track('tutorial_step', { step: STEPS[0].id }); }
  /** Something the tutorial left for later, if now is later. */
  const hint = () => (!game.settings.hints || game.settings.guide !== FINISHED || ui.atTitle || !game.hasRun || game.state.ending || game.together.visiting() ? null : hintNow(game.state, game.settings.told));
  /** What the marker goes over in the garage, or null. */
  const guideTarget = () => { const n = guideStep(); return n === null || place !== 'garage' ? null : STEPS[n].words(game.state, guideCtx())[1] ?? null; };
  function drawGuide() {
    const n = guideStep();
    const shown = n !== null && !ui.dialog;
    // Asked for once the drawing is over, because it changes the lab.
    if (shown && !asked && STEPS[n].begin?.(game.state)) { asked = true; setTimeout(() => { asked = false; if (guideStep() === n && STEPS[n].begin(game.state)) { game.do('practise'); game.changed(); draw(); } }, 1500); }
    const tip = n === null && !ui.dialog ? hint() : null;
    $('guide').hidden = !shown && !tip;
    if (shown) render($('guide'), guideCard(n, game.state, guideCtx()));
    else if (tip) render($('guide'), hintCard(tip, game.state, guideCtx()));
    return n;
  }

  /** Everything on the page is measured against this. */
  function sizeText() { document.documentElement.style.fontSize = `${(16 * Math.min(200, Math.max(70, game.settings.textSize || 100))) / 100}px`; document.documentElement.classList.toggle('big-text', game.settings.textSize > 110); }
  sizeText();

  // ---- Drawing ----
  function draw() {
    const { state } = game;
    const d = derive(state);
    const devWidget = $('dev-tools');
    if (devWidget) {
      devWidget.hidden = !localDev || !game.hasRun || game.together.info.on;
      if (!devWidget.hidden) render(devWidget, [
        h('details', { class: 'dev-tools', open: ui.devToolsOpen ? true : null },
          h('summary', {}, 'Developer unlocks'),
          h('p', { class: 'dim' }, 'Local testing only. Stage jumps add test funds and reputation. Unlock all includes the full-height middle rack rows.'),
          h('div', { class: 'dev-stage-buttons' }, STAGES.filter((stage) => stage.n > state.stage).map((stage) =>
            button(`Unlock Stage ${stage.n}`, 'devStage', { arg: stage.n, small: true }))),
          button('Unlock all features', 'devUnlockAll', { kind: 'primary' })),
      ]);
    }
    document.documentElement.classList.toggle('reduce-motion', game.settings.reduceMotion);
    if (world) {
      world.sync(d);
    }
    latest = d;
    if (ui.window === 'device' && !state.hw.some((x) => x.uid === ui.device)) { close(); return; }
    const guided = drawGuide();
    const lit = guided === null ? null : STEPS[guided].words(state, guideCtx())[2];
    const aside = guided === null && $('guide').hidden && !ui.dialog && !ui.atTitle && !state.ending ? segueCard(state) : null;
    $('segue').hidden = !aside;
    if (aside) render($('segue'), aside);
    if (ui.live && $('live')) render($('live'), ui.live(state, d));
    if (world && place === 'garage') { render($('hud'), hudNodes(state, d, game)); return; }
    const { weather } = d;
    render($('top'),
      h('h1', { class: 'tape-label brand' }, 'Homelab Simulator'),
      h('p', { class: 'clock' }, h('b', { class: 'num' }, clockText(state.hour)), h('span', { class: 'date' }, dateText(state.hour)), h('span', { class: 'sky', title: WEATHER[weather].words }, WEATHER[weather].name)),
      h('div', { class: 'speeds', role: 'group', 'aria-label': 'Speed' },
        button(game.paused ? '▶ Paused' : 'Ⅱ Pause', 'pause', { attrs: { 'aria-pressed': String(game.paused), class: `btn speed pause ${game.paused ? 'on' : ''}` } }),
        BALANCE.speeds.map((n) => button(`${n}x`, 'speed', { arg: n, attrs: { 'aria-pressed': String(!game.paused && game.speed === n), 'aria-label': `Speed ${n} times`, class: `btn speed ${!game.paused && game.speed === n ? 'on' : ''}` } }))),
      button('Phone (P)', 'phone', { attrs: { title: 'P', 'aria-label': 'Phone' } }), button('News (L)', 'news', { attrs: { title: 'L', 'aria-label': 'News: what you missed' } }), button('Menu', 'menu'), world ? button('Close the lid', 'leave', { kind: 'primary', attrs: { title: 'E or Esc' } }) : null);
    render($('meters'), panels.meterTiles(state, d, uptime(state)));
    aimCamera(d.stage);
    const sites = openSites(state, Boolean(world));
    if (!sites.some((x) => x.id === ui.tab)) ui.tab = 'home';
    const news = { incidents: [visible(state).filter((i) => i.fixUntil === null).length, 'undecided'], auction: [state.auction.won.length, 'to collect'], natter: [state.calls.length, 'on the phone'], trent: [state.parcels.filter((p) => p.where === 'drive').length, 'on the drive'] };
    const site = siteOf(ui.tab);
    if (site.group) ui.last = { ...ui.last, [site.group]: ui.tab };
    const [now, litTab] = [tabOf(ui.tab), lit && sites.some((x) => x.id === lit) ? tabOf(lit) : lit];
    render($('tabs'), tabsFor(sites, ui.last).map(({ id, label, to }) => h('button', {
      type: 'button', role: 'tab', id: `tab-${id}`, 'data-key': id, 'data-act': 'tab', 'data-arg': to, 'aria-controls': 'panel', title: label,
      'aria-selected': String(now === id), tabindex: now === id ? 0 : -1, class: `site-${id}${id === litTab && id !== now ? ' guide-here' : ''}`,
    }, icon(id, 16), h('span', {}, label), news[id]?.[0] ? h('span', { class: 'badge' }, `${news[id][0]}`, h('span', { class: 'sr' }, ` ${news[id][1]}`)) : null)));
    const safe = trusted(site, state);
    render($('bar'),
      h('button', { type: 'button', class: 'nav-btn', 'data-act': 'back', 'aria-label': 'Back', 'aria-disabled': ui.past.length ? null : 'true', title: ui.past.length ? 'Back' : 'Nowhere to go back to' }, icon('back')),
      h('button', { type: 'button', class: 'nav-btn', 'data-act': 'forward', 'aria-label': 'Forward', 'aria-disabled': ui.future.length ? null : 'true', title: ui.future.length ? 'Forward' : 'Nowhere to go forward to' }, icon('forward')),
      h('p', { class: `address ${safe ? 'safe' : 'unsafe'}` }, h('span', { class: 'trust' }, safe ? icon('lock', 14) : '▲', h('span', {}, safe ? 'Secure' : 'Not secure, you signed it yourself')), h('span', { class: 'num' }, addressOf(site, ui))));
    $('panel').setAttribute('aria-labelledby', `tab-${tabOf(ui.tab)}`);
    $('panel').className = `site site-${ui.tab}`;
    render($('panel'), h('div', { 'data-key': ui.tab, class: 'page' }, groupNav(site, sites, lit), crumbs(site, ui), site.page(state, d, ui)));
  }
  /** Goes somewhere in the browser, remembering where it was. */
  function browse(to) {
    const here = Object.fromEntries(PLACE_KEYS.map((k) => [k, ui[k]]));
    if (PLACE_KEYS.every((k) => !(k in to) || to[k] === here[k])) { draw(); return; }
    ui.past = [...ui.past, here].slice(-40);
    ui.future = [];
    Object.assign(ui, to);
    draw();
    $('panel').scrollTop = 0;
  }
  function travel(from, onto) {
    const to = ui[from].pop();
    if (!to) return;
    ui[onto].push(Object.fromEntries(PLACE_KEYS.map((k) => [k, ui[k]])));
    Object.assign(ui, to);
    draw();
    $('panel').scrollTop = 0;
  }

  // ---- The laptop, and everywhere that is not the laptop ----
  function attend() {
    if (!world) return;
    const walking = place === 'garage';
    document.body.classList.toggle('walking', walking);
    $('hud').hidden = $('aim').hidden = !walking || ui.atTitle;
    if (!walking || ui.dialog) { $('prompt').hidden = true; $('prompt-more').hidden = true; }
    world.setActive(walking && !ui.dialog);
    if (ui.dialog || ui.atTitle) $('guide').hidden = true;
    world.showcase(ui.atTitle ? (ui.dialog === 'character' ? 'character' : 'title') : null, ui.dialog === 'character' ? ui.pick : game.state.character);
  }
  function openLaptop(tab) {
    place = 'laptop';
    if (tab) ui.tab = tab;
    attend();
    draw();
    scrollTo(0, 0);
    const urgent = visible(game.state).find((i) => i.fixUntil === null);
    if (urgent && !tab) ui.tab = 'incidents';
    draw();
    $(`tab-${tabOf(ui.tab)}`).focus({ preventScroll: true });
  }
  function leaveLaptop() {
    if (!world) return;
    place = 'garage';
    document.activeElement?.blur();
    attend();
    draw();
    world.lock();
  }
  function attachWorld(made) {
    world = made;
    ui.walk = true;
    place = 'garage';
    document.body.classList.add('has-world');
    $('view').hidden = false;
    attend();
    draw();
  }
  function done(result) {
    if (result.text) toast(result.text, result.ok ? 'info' : 'warn');
    if (result.ok) game.changed();
    draw();
  }
  function openDevice(uid) {
    const { state } = game;
    if (!state.hw.some((x) => x.uid === uid)) return;
    ui.device = uid;
    openWindow('device');
  }
  /** A window for one thing in the garage, which keeps itself up to date and does not stop the clock. */
  function openWindow(kind, about) {
    if (about !== undefined) ui[kind] = about;
    if (kind === 'meter') ui.meterLast = game.do('readMeter').value;
    ui.inAttic = world?.inAttic() ?? false;
    openLive(`window win-${kind}`, (state, d) => windowNodes(kind, state, d, ui));
    ui.window = kind;
    attend();
  }
  function openLive(kind, nodes) {
    const first = h('div', { id: 'live' }, nodes(game.state, derive(game.state)));
    open(kind, [first]);
    ui.live = nodes;
  }
  function openIncident(inc, inPerson = false) {
    ui.inPerson = inPerson;
    open('incident', dialogs.incidentDialog(game.state, derive(game.state), inc, inPerson, inc.id === 'loose-card' && guideStep() !== null ? MEND_HINT : null));
  }

  // ---- Dialogs ----
  function open(kind, nodes) {
    ui.dialog = kind.split(' ')[0];
    ui.live = ui.window = null;
    ui.dialogAt = performance.now();
    dialog.className = `dialog-${kind}`;
    document.body.classList.toggle('at-title', ui.atTitle);
    const box = $('toast');
    dialog.replaceChildren(...nodes.flat(Infinity).filter((n) => n instanceof Node), box);
    if (ui.atTitle) messages.clear(); else messages.dismiss();
    if (!dialog.open) dialog.showModal();
    attend();
    dialog.scrollTop = 0;
    $('dialog-title').focus();
  }
  function close() {
    // From the opening screen, closing something goes back to the opening screen.
    if (ui.atTitle) { showTitle(); return; }
    if (ui.window === 'missed') ui.newsSeen = game.state.log.at(-1);
    ui.dialog = ui.live = ui.window = null;
    if (dialog.open) dialog.close();
    document.body.classList.remove('at-title');
    document.body.append($('toast'));
    ui.inPerson = false;
    ui.device = ui.game = ui.fiddled = null;
    attend();
    if (world && place === 'garage') { draw(); world.lock(); }
    next();
  }
  let ended = false; // whether this ending has been counted
  /** Shows whatever the game is waiting on, if anything. */
  function next() {
    const { state } = game;
    if (ui.window && (state.ending || state.pendingChoice)) { close(); return; }
    if (ui.dialog) return;
    if (game.saves.info.clash) open('clash', dialogs.clashDialog(game.saves.info, game.aside()));
    else if (state.ending) {
      if (!ended) { ended = true; track('run_ended', { ending: state.ending.id, stage: state.stage, day: Math.floor(state.hour / 24) }); }
      open('gameover', dialogs.gameOverDialog(state));
    }
    else if (state.pendingChoice) open('sentience', dialogs.choiceDialog(state));
  }
  function showTitle(message) {
    ui.atTitle = true;
    music.at('title');
    ui.pick = ui.live = ui.window = null;
    if (world) place = 'garage';
    draw();
    if (game.saves.info.clash) { open('clash', dialogs.clashDialog(game.saves.info, game.aside())); return; }
    open('title', dialogs.titleDialog({ run: game.hasRun ? game.state : null, aside: game.aside(), message, saves: game.saves.info, tune: game.settings.music }));
  }
  /** Patch has stopped answering, or started again, or has a different idea of where you had got to. */
  let warned = false;
  function savesChanged() {
    const { clash, trouble } = game.saves.info;
    if (clash) { if (ui.atTitle || ui.window || !ui.dialog) { ui.dialog = null; ui.window = null; ui.live = null; if (ui.atTitle) showTitle(); else next(); } return; }
    if (trouble && !warned) news(dialogs.troubleText(trouble), 'warn');
    else if (!trouble && warned) news('Patch is answering again. Your run is saved.', 'good');
    warned = Boolean(trouble);
  }
  /** What every page of the menu needs to know. */
  const about = () => ({ together: game.together, state: game.hasRun ? game.state : null, atTitle: ui.atTitle, saves: game.saves.info, walk: ui.walk });
  function showSaves() {
    if (game.hasRun && !game.together.visiting()) game.changed();
    const runs = { aside: game.aside(), backup: game.backup() };
    openLive('saves full', () => menus.savesDialog(about(), { ...runs, waiting: game.saves.waiting() }));
  }
  /** Straight into a run that has just been swapped for another. */
  function intoRun(words) { startClock(); freshRun(); leaveTitle(); close(); draw(); toast(words, 'good'); }
  function showTogether() { openLive('together full', () => menus.togetherDialog(about(), game.together)); }
  function leaveTitle() {
    music.at('game');
    ui.atTitle = false;
    document.body.classList.remove('at-title');
  }
  function showCharacters() {
    ui.atTitle = true;
    music.at('title');
    if (world) place = 'garage';
    ui.pick = characters.has(game.settings.character) ? game.settings.character : [...characters.keys()][0];
    ui.mode = game.settings.mode;
    ui.heir = false;
    const fixed = { name: game.settings.player, seed: game.freshSeed(), run: game.hasRun ? game.state : null, aside: game.aside() };
    openLive('character', () => dialogs.characterDialog({ ...fixed, pick: ui.pick, mode: ui.mode, heir: ui.heir }));
    attend();
  }
  const board = { there: false, list: null, error: null, posted: game.posted };
  function scorePosted() { if (ui.dialog === 'board') { draw(); refreshOnline(); } }
  function showBoard() {
    Object.assign(board, { there: online(), list: null, error: null });
    if (game.hasRun) game.changed();
    const list = readBoard(game.store);
    openLive('board full', () => dialogs.boardDialog(about(), { list, current: game.hasRun ? game.state.run : null, online: board }));
    if (board.there) refreshOnline();
  }
  async function refreshOnline() {
    try { board.list = await readOnline(); } catch { board.error = 'Patch did not answer. It may be having an incident of its own.'; }
    if (ui.dialog === 'board') draw();
  }
  const drawnSmooth = graphicsOf(game.settings).smooth;
  function showGraphics() {
    openLive('graphics full', () => menus.graphicsDialog(about(), game.settings, world?.info() ?? null, graphicsOf(game.settings).smooth !== drawnSmooth));
  }
  function setGraphic(key, value) {
    // Changing one thing starts from what is on screen now and makes it your own.
    if (CUSTOM.includes(key) && game.settings.gfx !== 'custom') {
      const now = graphicsOf(game.settings);
      for (const k of CUSTOM) game.set(k, now[k]);
      game.set('gfx', 'custom');
    }
    game.set(key, value);
    world?.setGraphics(graphicsOf(game.settings));
    draw();
    // The browser remembers what was clicked, so say again what each control should show.
    for (const node of dialog.querySelectorAll('[data-setting]')) {
      const shown = node.dataset.setting === 'gfx' ? game.settings.gfx : graphicsOf(game.settings)[node.dataset.setting] ?? game.settings[node.dataset.setting];
      if (node.type === 'checkbox') node.checked = shown; else node.value = String(shown);
    }
  }

  function say(text, kind) {
    const box = $('toast');
    // Anything outside an open dialog is dimmed and silent to screen readers, so go inside it.
    const home = dialog.open ? dialog : document.body;
    if (box.parentNode !== home) home.append(box);
    box.className = `show ${kind}`;
    box.textContent = text;
  }
  const messages = createMessages({ show: say, hide: () => { $('toast').className = ''; } });
  const { reply: toast, news } = messages;

  function incidentStarted(inc) {
    sound.alert();
    pad.rumble('trouble');
    if (game.settings.autoPause && !ui.dialog && place === 'laptop') openIncident(inc);
    else news(`Incident: ${titleOf(inc)}. ${place !== 'garage' ? 'See the Incidents tab.' : world.area() === 'house' ? 'It is in the garage. It is always in the garage.' : 'Follow the yellow sign.'}`, 'bad');
  }

  // ---- Actions ----
  const run = (result) => {
    toast(result.text, result.ok ? 'info' : 'warn');
    if (result.ok) game.changed();
    draw();
    return result.ok;
  };

  function decide(uid, choice) {
    const { state } = game;
    const before = { ...state };
    const inc = state.active.find((i) => i.uid === uid);
    const result = game.do('decideIncident', uid, choice, Boolean(ui.inPerson));
    if (!result.ok || choice === 'fix') { if (result.ok) close(); run(result); return; }
    const diff = (key, label) => {
      const n = Math.round(state[key] - before[key]);
      return n ? `${label} ${key === 'money' ? signedMoney(n) : signed(n)}` : null;
    };
    const changes = [diff('money', 'Money'), diff('rep', 'Reputation'), diff('sanity', 'Sanity'), diff('approval', 'Household'), diff('chaos', 'Chaos')].filter(Boolean);
    game.changed();
    draw();
    open('outcome', dialogs.outcomeDialog({ heading: `${choice === 'bodge' ? 'Bodged' : 'Ignored'}: ${titleOf(inc)}`, text: result.text, changes }));
  }

  function downloadUrl(name, url) {
    const link = h('a', { href: url, download: name });
    document.body.append(link);
    link.click();
    link.remove();
  }
  async function copy(text, done) {
    try {
      await navigator.clipboard.writeText(text);
      toast(done, 'good');
    } catch {
      // Clipboard access can be refused, so offer the text to copy by hand.
      const box = h('textarea', { rows: 8, readonly: true, 'aria-label': 'Copy this text' });
      box.value = text;
      dialog.append(box);
      box.select();
      toast('Your browser would not let me copy. The text is selected at the bottom, copy it yourself.', 'warn');
    }
  }

  const split = (arg) => { const [a, b] = arg.split(':'); return [a, b]; };
  const report = () => postMortemText(postMortem(game.state));
  const ACTIONS = {
    devStage: (stage) => {
      if (!localDev || game.together.info.on) return;
      unlockToStage(game.state, Number(stage));
      game.changed();
      draw();
      toast(`Stage ${game.state.stage} unlocked with test funds.`, 'good');
    },
    devUnlockAll: () => {
      if (!localDev || game.together.info.on) return;
      unlockAllFeatures(game.state);
      game.paused = true;
      game.changed();
      draw();
      toast('All stages, upgrades and attic improvements unlocked. The clock is paused.', 'good');
    },
    use: () => world?.use(),
    useMore: () => world?.use(true),
    airMode: (id) => run(game.do('setClimate', 'mode', id)),
    airTarget: (n) => run(game.do('setClimate', 'target', Number(n))),
    phone: () => openWindow('phone'),
    phoneHomeAssistant: () => { close(); openLaptop('smart'); },
    drop: () => world?.drop(),
    leave: () => leaveLaptop(),
    bringIn: (uid) => run(game.do('bringIn', Number(uid))),
    clean: (uid) => run(game.do('clean', [Number(uid)])),
    lift: (uid) => { if (run(game.do('pickUp', Number(uid)))) close(); },
    recycleAll: () => run(game.do('recycleAll')),
    category: (id) => browse({ category: ui.category === id ? null : id }),
    place: (id) => browse({ place: id }),
    subject: (id) => browse({ tab: 'learn', subject: id || null }),
    trentKind: (id) => { ui.search.trent = ''; clearSearch('trent'); browse({ kind: id || null, product: null }); },
    product: (id) => { ui.search.trent = ''; clearSearch('trent'); browse({ product: id }); },
    seeProduct: (id) => { ui.search.trent = ''; clearSearch('trent'); browse({ tab: 'trent', product: id }); },
    back: () => travel('past', 'future'),
    forward: () => travel('future', 'past'),
    window: (id) => run(game.do('setWindow', id)),
    front: (id) => run(game.do('setFront', id)),
    patch: () => run(game.do('patchAll')),
    automate: (id) => run(game.do('automate', id)),
    hostFriend: (id) => run(game.do('hostFriend', id)),
    dropFriend: (id) => run(game.do('dropFriend', id)),
    answer: (arg) => { const [uid, how] = split(arg); run(game.do('answer', Number(uid), how)); },
    talk: (id) => run(game.do('talk', id)),
    rummage: () => run(game.do('rummage')),
    workOut: (uid) => { const inc = game.state.active.find((i) => i.uid === Number(uid)); if (run(game.do('workOut', Number(uid))) && ui.dialog === 'incident') openIncident(inc, ui.inPerson); },
    joinPool: (uid) => run(game.do('joinPool', Number(uid))),
    leavePool: (uid) => run(game.do('leavePool', Number(uid))),
    poolAll: () => run(game.do('poolAll')),
    gatherPool: () => run(game.do('gatherPool')),
    joinCluster: (uid) => run(game.do('join', Number(uid))),
    clusterAll: () => run(game.do('joinAll')),
    leaveCluster: (uid) => run(game.do('leave', Number(uid))),
    convert: (arg) => { const [id, way] = split(arg); run(game.do('convert', id, way ?? 'local')); },
    rescue: (id) => run(game.do('rescue', id)),
    unsmart: (id) => run(game.do('unsmart', id)),
    chase: (key) => run(game.do('chase', key)),
    triage: () => run(game.do('triage')),
    setLevel: (id) => run(game.do('setLevel', id)),
    undo: (uid) => run(game.do('undo', Number(uid))),
    settle: (id) => run(game.do('settle', id)),
    // You go up there yourself, if there is a you.
    atticVisit: () => { if (run(game.do('atticVisit')) && world) { close(); world.climb(true); } },
    atticUp: () => { close(); world?.climb(true); },
    atticDown: () => { if (game.state.attic.active) run(game.do('atticLeave')); close(); if (world?.inAttic()) world.climb(false); },
    atticHoard: () => run(game.do('atticHoard')),
    buyDriver: (id) => run(game.do('buyDriver', id)),
    holdDriver: (id) => run(game.do('holdDriver', id)),
    spaghettron: () => openWindow('spaghettron'),
    printPick: (id) => { ui.printItem = id; draw(); },
    printMat: (id) => { ui.printMat = id; draw(); },
    startPrint: (arg) => { const [id, mat, watch] = arg.split(':'); run(game.do('startPrint', id, mat, watch === 'watch')); },
    watchPrint: (arg) => run(game.do('watchPrint', arg === 'yes')),
    stopPrint: () => run(game.do('stopPrint')),
    levelPrinter: () => run(game.do('levelPrinter')),
    newNozzle: () => run(game.do('newNozzle')),
    buySpool: (id) => run(game.do('buySpool', id)),
    buyPart: (id) => run(game.do('buyPart', id)),
    fitPrinter: (id) => run(game.do('fitPrinter', id)),
    askGear: (from) => run(game.do('askGear', from)),
    makeArt: () => run(game.do('makeArt')),
    car: () => openWindow('car'),
    carPart: (id) => run(game.do('buyCarPart', id)),
    carPermit: () => run(game.do('askPermit')),
    carLink: (id) => run(game.do('linkCar', id)),
    carHand: (what) => run(game.do('handCar', what || null)),
    carSet: (arg) => { const [key, value] = arg.split(':'); run(game.do('setCar', key, value === 'none' ? null : key === 'first' ? value : Number(value))); },
    carKeep: (id) => run(game.do('setCircuit', id, !game.state.car.keep.includes(id))),
    carRule: (id) => run(game.do('setCarRule', id, !game.state.car.rules.includes(id))),
    guideNext: () => {
      const n = guideStep();
      const tip = n === null ? hint() : null;
      if (tip) { game.set('told', `${game.settings.told} ${tip.id}`.trim()); draw(); return; }
      if (n === null || STEPS[n].done) return;
      const last = n + 1 >= STEPS.length;
      game.set('guide', last ? FINISHED : n + 1);
      if (last) { game.set('hints', true); track('tutorial_ended', { finished: true, step: STEPS[n].id }); }
      draw();
    },
    guideSkip: () => {
      const n = guideStep();
      if (n === null) { if (hint()) { game.set('hints', false); draw(); } return; }
      track('tutorial_ended', { finished: false, step: STEPS[n].id });
      game.set('guide', FINISHED);
      draw();
      toast('Tutorial put away. It is under Settings, Controls, if you want it back.');
    },
    guideAgain: () => {
      startGuide();
      if (!game.hasRun || ui.atTitle) { toast('The tutorial will start when you do.', 'good'); return; }
      close();
      draw();
    },
    skipSegue: () => run(game.do('skipSegue')),
    atticSearch: () => run(game.do('atticSearch')),
    atticTrace: () => run(game.do('atticTrace')),
    atticClear: () => run(game.do('atticClear')),
    atticRetrieve: (uid) => run(game.do('atticRetrieve', Number(uid))),
    atticLeave: () => run(game.do('atticLeave')),
    atticUpgrade: (id) => run(game.do('atticUpgrade', id)),
    explainMoney: (arg) => { const [uid, story] = split(arg); run(game.do('explain', Number(uid), story)); },
    shareWifi: (open) => run(game.do('shareWifi', open === 'open')),
    denyCat: () => run(game.do('denyCat')),
    shoo: () => run(game.do('shoo')),
    bid: (uid) => run(game.do('bid', Number(uid))),
    collect: () => run(game.do('collect')),
    listForSale: (uid) => run(game.do('listForSale', Number(uid))),
    reuse: (uid) => run(game.do('reuse', Number(uid))),
    tip: (uid) => run(game.do('tip', Number(uid))),
    retire: (uid) => { if (run(game.do('retire', Number(uid)))) { ui.selected = null; draw(); } },
    thump: (uid) => run(game.do('thump', Number(uid))),
    search: (uid) => again(Number(uid), game.do('search', Number(uid))),
    excuse: (uid) => {
      const result = game.do('giveExcuse', Number(uid));
      again(Number(uid), result.ok ? { ok: true, text: `You said: "${excuse().replace(/\.$/, '')}." ${result.text}` } : result);
    },
    rename: (uid) => { const box = nameBox(uid); if (box && run(game.do('rename', Number(uid), box.value))) box.value = game.state.hw.find((x) => x.uid === Number(uid))?.name ?? ''; },
    suggestName: (uid) => { const taken = new Set(game.state.hw.map((x) => x.name)); const free = SERVER_NAMES.filter((n) => !taken.has(n)); const box = nameBox(uid); if (box && free.length) { box.value = free[Math.floor(Math.random() * free.length)]; box.focus(); } },
    holiday: () => {
      const result = game.do('goAway');
      if (!result.ok) { run(result); return; }
      game.changed();
      if (ui.dialog) close();
      draw();
      if (!game.state.ending && !game.state.pendingChoice) open('outcome', dialogs.holidayDialog(result.value));
    },
    radio: () => { setSound('radio', !game.settings.radio); sound.play('click', { volume: 0.5 }); draw(); },
    station: (id) => { setSound('station', id); if (!game.settings.radio) setSound('radio', true); sound.play('click', { volume: 0.4, rate: 1.4 }); draw(); },
    openFiddler: () => { if (hasFiddler(game.state)) openWindow('fiddler'); },
    fiddle: (id) => { const why = whyNotFiddle(game.state, id); if (why) { toast(why, 'warn'); return; } ui.tool = id; ui.fiddled = null; ui.game = startGame(TOOLS.find((t) => t.id === id).game); draw(); $('dialog-title').focus(); dialog.scrollTop = 0; },
    fiddleFor: (id) => { ui.tool = id; fiddled(game.do('fiddle', id, 0, true)); },
    stopFiddling: () => { ui.game = null; ui.fiddled = `${FERRET} looks at you. Nothing has been used up.`; draw(); },
    padKey: (key) => padKey(key),
    pet: () => fiddled(game.do('pet')),
    tempt: (choice) => fiddled(game.do('tempt', choice)),
    mode: (id) => { ui.mode = id; draw(); },
    heir: () => { ui.heir = !ui.heir; draw(); },
    doThing: (id) => run(game.do('use', id)),
    flick: (id) => run(game.do('flick', id)),
    survey: () => run(game.do('surveyAntenna')),
    standbyOn: (id) => run(game.do('setStandby', id, true)), standbyOff: (id) => run(game.do('setStandby', id, false)),
    tune: (arg) => { const [slot, id] = arg.split(':'); run(game.do('tuneRadio', Number(slot), id)); },
    feedOn: () => run(game.do('setFeed', true)), feedOff: () => run(game.do('setFeed', false)),
    fibreFit: (uid) => run(game.do('fitFibre', Number(uid))), fibreDrop: (uid) => run(game.do('dropFibre', Number(uid))),
    poeOn: (uid) => run(game.do('setPoe', Number(uid), true)), poeOff: (uid) => run(game.do('setPoe', Number(uid), false)),
    meshSay: (id) => run(game.do('meshSay', id)), meshAsk: (id) => run(game.do('meshAsk', id)),
    genStart: () => run(game.do('startGenerator')),
    genStop: () => run(game.do('stopGenerator')),
    refuel: () => run(game.do('refuel')),
    music: () => { game.set('music', !game.settings.music); music.set('music', game.settings.music); showTitle(); },
    medals: () => open('medals full', menus.medalsDialog(about())),
    pause: () => { game.paused = !game.paused; game.together.pace(); draw(); },
    faster: () => ACTIONS.speed(BALANCE.speeds[(BALANCE.speeds.indexOf(game.speed) + 1) % BALANCE.speeds.length]),
    speed: (n) => { game.speed = Number(n); game.paused = false; game.together.pace(); draw(); },
    together: () => showTogether(),
    openLab: async () => { await game.together.open(); if (game.together.info.on) game.changed(); },
    quickMatch: async () => { await game.together.quickMatch(); if (game.together.info.on && game.together.info.owner) game.changed(); },
    joinLab: async () => { const code = $('room-code').value; await game.together.join(code); },
    invite: () => game.together.invite(),
    leaveLab: () => { game.together.leave(); },
    /** What has happened since the last time this was opened. */
    news: () => { ui.newsFrom = ui.newsSeen; openWindow('missed'); },
    menu: () => open('menu full', menus.menuDialog(about())),
    signIn: async () => {
      if (game.hasRun) game.changed();
      await game.saves.flush();
      // Signing in loads the page again. Getting here at all means they would rather not.
      try { await window.patch.signIn({ reason: 'keep_save' }); toast('Not signed in. Your run stays in this browser.', 'info'); } catch { toast('Patch would not open the door. Try again in a minute.', 'warn'); }
    },
    clash: (choice) => { game.choose(choice); freshRun(); draw(); if (ui.atTitle) showTitle(); else close(); toast('Settled. The other one is put aside, on the opening screen.', 'good'); },
    title: () => showTitle(),
    home: () => { ui.startTogether = false; showTitle(); },
    resume: () => {
      leaveTitle();
      const { state } = game;
      ui.newsSeen ??= state.log.at(-1);
      ended = Boolean(state.ending); // counted when it happened
      if (reminded || state.ending || state.hour < 24) { close(); draw(); return; }
      startClock();
      track('run_resumed', { stage: state.stage, day: Math.floor(state.hour / 24) });
      reminded = true;
      draw();
      open('recap', dialogs.recapDialog(state, tasks(state, derive(state))));
    },
    newGame: () => { ui.startTogether = false; showCharacters(); },
    // One click from the opening screen to the garage. The tutorial says what the introduction would have.
    quickStart: () => {
      ui.startTogether = false;
      const character = characters.has(game.settings.character) ? game.settings.character : [...characters.keys()][0];
      game.set('character', character);
      startClock();
      track('run_started', { quick: true, character, mode: game.settings.mode });
      game.start('', { character, player: game.settings.player, mode: game.settings.mode });
      freshRun();
      leaveTitle();
      if (game.settings.guide !== FINISHED) startGuide();
      close();
      draw();
    },
    newMultiplayerGame: () => { ui.startTogether = true; showCharacters(); },
    pick: (id) => { ui.pick = id; attend(); draw(); },
    swapRun: () => { if (game.swap()) { freshRun(); leaveTitle(); close(); draw(); toast('Welcome back. The clock is paused.', 'good'); } },
    board: () => showBoard(),
    settings: () => open('settings full', menus.settingsDialog(about(), game.settings)),
    controls: () => open('controls full', menus.controlsDialog(about(), game.settings)),
    motion: () => openLive('motion full', () => menus.motionDialog(about(), game.settings, Boolean(world))),
    saves: () => showSaves(),
    ask: (id) => { if (menus.asks(id)) open('ask full', menus.askDialog(about(), id)); },
    saveNow: async () => { game.changed(); await game.saves.flush(); if (game.saves.info.trouble) toast(dialogs.troubleText(game.saves.info.trouble), 'warn'); else toast('Saved. Patch has it.', 'good'); if (ui.dialog === 'saves') showSaves(); },
    takeBackup: () => { game.changed(); game.takeBackup(); showSaves(); toast('Backed up. You have not tested it.', 'good'); },
    restoreRun: () => { if (!game.restore()) { toast('There is no backup to restore.', 'warn'); return; } intoRun('Restored, from a backup, on purpose. The clock is paused.'); },
    restartRun: () => { game.restart(); intoRun('One small computer, one shelf. Off you go again.'); },
    forgetRun: (which) => { game.forget(which); showSaves(); toast('Deleted.', 'good'); },
    wipeRuns: async () => { await game.wipe(); freshRun(); showTitle(); toast(game.saves.info.trouble ? 'Deleted here. Patch will be told as soon as it answers.' : 'All of it is gone. The garage is very quiet.', 'good'); },
    graphics: () => showGraphics(),
    graphicsReset: () => { for (const [key, value] of Object.entries(DEFAULTS)) game.set(key, value); setGraphic('gfx', 'auto'); },
    reload: async () => { if (game.hasRun) game.changed(); await game.saves.flush(); location.reload(); },
    credits: () => open('credits full', dialogs.creditsDialog(about())),
    close,
    tab: (id) => browse({ tab: id }),
    siteHome: () => { for (const id of Object.keys(ui.search)) { ui.search[id] = ''; clearSearch(id); } browse({ kind: null, product: null, category: null, subject: null, place: null, layout: null, neighbour: null }); $('panel').scrollTop = 0; },
    neighbour: (id) => { browse({ tab: 'street', neighbour: ui.neighbour === id ? null : id }); $('neighbour')?.scrollIntoView({ block: 'nearest' }); },
    visit: (id) => run(game.do('visit', id)),
    favour: (yes) => run(game.do('answerFavour', yes === 'yes')),
    openStreet: (id) => { close(); openLaptop('street'); ui.neighbour = id; draw(); $('neighbour')?.scrollIntoView({ block: 'nearest' }); },
    offAndOn: () => run(game.do('offAndOn')),
    unqueue: (id) => run(game.do('unqueue', id)),
    openLearning: () => { close(); openLaptop('learn'); },
    digStretch: (n) => run(game.do('digStretch', Number(n))),
    select: (uid) => { ui.selected = uid === '' || Number(uid) === ui.selected ? null : Number(uid); if (ui.selected !== null && ui.tab !== 'home') browse({ tab: 'home' }); else draw(); if (ui.selected !== null) $('inspector')?.scrollIntoView({ block: 'nearest' }); },
    manage: (id) => { ui.manage = ui.manage === id ? null : id; draw(); },
    explain: (id) => open('explain', dialogs.explainDialog(id, game.state, derive(game.state))),
    deploy: (id) => run(game.do('deploy', id)),
    remove: (id) => run(game.do('remove', id)),
    moveHost: (arg) => { const [id, uid] = split(arg); run(game.do('move', id, 'host', Number(uid))); },
    moveVol: (arg) => { const [id, uid] = split(arg); run(game.do('move', id, 'vol', Number(uid))); },
    ...migrateActions({ ui, game, latest: () => latest, draw, toast, run, browse }),
    order: (id) => run(game.do('order', id)),
    sell: (uid) => { if (run(game.do('sell', Number(uid)))) { ui.selected = null; draw(); } },
    repair: (uid) => run(game.do('repair', Number(uid))),
    upgrade: (id) => run(game.do('upgrade', id)),
    link: (id) => run(game.do('switchLink', id)),
    acceptIspCustomer: () => run(game.do('acceptIspCustomer')),
    declineIspCustomer: () => run(game.do('declineIspCustomer')),
    activity: (id) => run(game.do('doActivity', id)),
    decide: (arg) => { const [uid, choice] = split(arg); decide(Number(uid), choice); },
    advance: () => { if (run(game.do('advanceStage'))) { track('stage_reached', { stage: game.state.stage, day: Math.floor(game.state.hour / 24) }); open('intro', dialogs.introDialog(game.state.stage)); } },
    signoff: () => { if (run(game.do('signOff'))) next(); },
    ending: (id) => { game.do('chooseEnding', id); game.changed(); draw(); close(); },
    newRun: () => {
      const startTogether = ui.startTogether;
      ui.startTogether = false;
      const player = $('player').value.trim();
      game.set('character', ui.pick);
      game.set('player', player);
      game.set('mode', ui.mode);
      const from = ui.heir ? dialogs.ancestor(game.hasRun ? game.state : null, game.aside()) : null;
      startClock();
      track('run_started', { quick: false, character: ui.pick, mode: ui.mode });
      game.start($('seed').value.trim(), { character: ui.pick, player, mode: ui.mode, from });
      freshRun();
      leaveTitle();
      if (game.settings.guide !== FINISHED) startGuide();
      draw();
      open('intro', dialogs.introDialog(1, ui.walk, game.state.heir ? game.state.log.find((e) => e.text.startsWith('You have taken over'))?.text : null, game.settings.guide !== FINISHED));
      if (startTogether) game.together.open().then(() => {
        if (game.together.info.on) game.changed();
        else if (game.together.info.trouble) toast(game.together.info.trouble, 'warn');
      });
    },
    copyReport: () => copy(report(), 'Post-mortem copied. Share it responsibly.'),
    saveCard: () => { const { run, seed } = game.state; const url = cardPicture(game.state); if (url) downloadUrl(`home-lab-${(seed || run).replace(/[^\w-]+/g, '-')}.png`, url); else toast('This browser cannot draw the picture.', 'warn'); },
    shareCard: async () => {
      try { await navigator.share({ files: [await cardFile(game.state)], title: 'Homelab Simulator' }); } catch (error) { if (error?.name !== 'AbortError') toast('Your browser would not share it. Save the picture instead.', 'warn'); }
    },
  };

  /** Sound that belongs to this computer, and is heard at once. */
  function setSound(key, value) { game.set(key, value); music.set(key, value); }
  /** Something done about an incident without deciding it, so its window has to be drawn again. */
  function again(uid, result) {
    const inc = game.state.active.find((i) => i.uid === uid);
    if (run(result) && inc && ui.dialog === 'incident') { openIncident(inc, ui.inPerson); toast(result.text); }
  }
  const nameBox = (uid) => (dialog.open ? dialog : document).querySelector(`[data-name="${uid}"]`);
  function fiddled(result) {
    ui.game = null;
    if (!result.ok) { toast(result.text, 'warn'); draw(); return; }
    ui.fiddled = result.text;
    sound.play(result.value === false ? 'click' : 'alert', { volume: 0.3, rate: 1.6 });
    game.changed();
    draw();
  }
  function padKey(key) {
    if (!ui.game || ui.game.done) return;
    ui.game.pressed = ui.game.t;
    press(ui.game, key);
    sound.play('click', { volume: 0.25, rate: 1.8 });
  }
  let over = 0; // how long the finished game has been on the screen
  /** The Fiddler Nil's screen, and the game on it. */
  function runFiddler(now, dt) {
    const g = ui.game;
    if (g && !g.done) { step(g, dt); over = 0; }
    const canvas = $('fiddler-screen');
    if (canvas) drawFiddler(canvas, game.state, ui, now, still());
    if (!g) return;
    const line = $('fiddler-says');
    const text = says(g);
    if (line && line.textContent !== text) line.textContent = text;
    if (g.done && (over += dt) > 0.8) fiddled(game.do('fiddle', ui.tool, Math.round(g.score * 1000) / 1000, false));
  }

  function clearSearch(id) { const box = document.querySelector(`[data-search="${id}"]`); if (box) box.value = ''; }

  let reminded = false; // whether they have been told where they left off. Once a visit is enough
  function freshRun() {
    reminded = true;
    ended = false;
    messages.clear();
    ui.newsSeen = game.state.log.at(-1);
    if (world) { place = 'garage'; world.comeIn(); }
    ui.selected = ui.manage = ui.viewStage = ui.term = null;
    Object.assign(ui, { tab: 'home', kind: null, product: null, category: null, subject: null, place: null, layout: null, neighbour: null, plan: {}, picks: [], search: {}, past: [], future: [] });
  }

  function activate(node) {
    const { act: name, arg = '' } = node.dataset;
    // A dialog that has only just opened should not swallow a click meant for the lab.
    if (dialog.contains(node) && performance.now() - ui.dialogAt < 300) return;
    if (node.getAttribute('aria-disabled') === 'true') { toast(node.title || 'Not possible right now.', 'warn'); return; }
    if (game.together.visiting() && ['newGame', 'quickStart', 'newMultiplayerGame', 'newRun', 'swapRun', 'takeBackup', 'restoreRun', 'restartRun', 'forgetRun', 'wipeRuns', 'clash'].includes(name)) { toast('You are in somebody else\'s lab. Leave it first, from Together.', 'warn'); return; }
    ACTIONS[name](arg);
  }

  document.addEventListener('click', (event) => {
    const node = event.target.closest('[data-act]');
    if (node) activate(node);
  });
  document.addEventListener('toggle', (event) => {
    if (event.target.matches('#dev-tools details')) ui.devToolsOpen = event.target.open;
  }, true);
  document.addEventListener('change', (event) => {
    const key = event.target.dataset?.setting;
    if (!key) return;
    const { type, value, checked } = event.target;
    const to = type === 'checkbox' ? checked : typeof game.settings[key] === 'number' ? Number(value) : value;
    if (key in DEFAULTS) { setGraphic(key, to); return; }
    game.set(key, to);
    if (['music', 'radio', 'station', 'musicVolume'].includes(key)) music.set(key, to);
    if (key === 'textSize') sizeText();
    if (key === 'alertVolume') { sound.alerts = to / 0.7; sound.alert(); } // so that you know what you have chosen
    if (key === 'rumble') pad.rumble('doorbell');
    // The garage is only loaded when it is wanted.
    if (key === 'walk') { ACTIONS.reload(); return; }
    draw();
  });
  document.addEventListener('input', (event) => {
    const { search } = event.target.dataset ?? {};
    if (search) { ui.search[search] = event.target.value; draw(); return; }
    const key = event.target.dataset?.setting;
    if (key === 'musicVolume') { game.set(key, Number(event.target.value)); music.set(key, Number(event.target.value)); }
    if (event.target.type === 'range' && key in DEFAULTS) { game.set(key, Number(event.target.value)); world?.setGraphics(graphicsOf(game.settings)); }
  });
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    if (!MUST_ANSWER.includes(ui.dialog)) close();
  });
  // A browser can shut a dialog without asking first, when Escape is pressed twice with nothing clicked in between.
  dialog.addEventListener('close', () => {
    if (dialog.open || !ui.dialog) return;
    if (MUST_ANSWER.includes(ui.dialog)) dialog.showModal(); else close();
  });
  document.addEventListener('keydown', (event) => {
    const { target, key } = event;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (key === 'Escape' && ui.dialog && !event.isComposing) {
      event.preventDefault();
      // The press that let go of the mouse, and so opened the menu, is not also the one that shuts it.
      if (!event.repeat && performance.now() - ui.dialogAt > 200 && !MUST_ANSWER.includes(ui.dialog)) close();
      return;
    }
    if (target.getAttribute?.('role') === 'tab') {
      const open = tabsFor(openSites(game.state, Boolean(world)), ui.last);
      const at = open.findIndex((x) => x.id === tabOf(ui.tab));
      const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: open.length - 1 }[key];
      if (to !== undefined) {
        event.preventDefault();
        ACTIONS.tab(open[(to + open.length) % open.length].to);
        $(`tab-${tabOf(ui.tab)}`).focus();
        return;
      }
    }
    if (target.closest?.('.device') && (key === 'Enter' || key === ' ')) { event.preventDefault(); activate(target.closest('.device')); return; }
    const typing = target.closest?.('input, textarea, select');
    if (ui.game && !typing) {
      const pad = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', ' ': 'ok', Enter: 'ok' }[key];
      if (pad && !(pad === 'ok' && target.closest?.('button'))) { event.preventDefault(); if (pad !== 'ok' || !event.repeat) padKey(pad); return; }
    }
    if (typing && target.dataset.name && key === 'Enter') { event.preventDefault(); ACTIONS.rename(target.dataset.name); return; }
    // The two things in your pockets, and the news. The same key puts them away again, or swaps one for the other.
    const pocket = { f: 'fiddler', p: 'phone', l: 'missed' }[key.toLowerCase()];
    if (pocket && game.settings.shortcuts && !typing && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey && !ui.game && !ui.atTitle && game.hasRun && (!ui.dialog || ['fiddler', 'phone', 'missed'].includes(ui.window))) {
      event.preventDefault();
      if (ui.window === pocket) close(); else if (pocket === 'missed') ACTIONS.news(); else if (pocket === 'phone' || hasFiddler(game.state)) openWindow(pocket); else toast('You have not got a Fiddler Nil. Trent has.', 'warn');
      return;
    }
    if (ui.window && !typing && key.toLowerCase() === 'e' && !event.repeat) { event.preventDefault(); close(); return; }
    if (!ui.dialog && !$('guide').hidden && !typing && !event.repeat) {
      if (key === 'Enter' && !target.closest?.('button, a, summary, [tabindex="0"]')) { event.preventDefault(); ACTIONS.guideNext(); return; }
      if (key.toLowerCase() === 't' && game.settings.shortcuts) { event.preventDefault(); ACTIONS.guideSkip(); return; }
    }
    // Out of a search box, and off the laptop with it. The terminal has its own way out: see termpage.js.
    if (world && !ui.dialog && typing && place !== 'garage' && key === 'Escape' && target.id !== 'term-line') { event.preventDefault(); leaveLaptop(); return; }
    if (world && !ui.dialog && !typing) {
      const letter = key.toLowerCase();
      if (place === 'garage') {
        if (letter === 'e' && !event.repeat) { event.preventDefault(); ACTIONS.use(); return; }
        if (letter === 'r' && !event.repeat) { ACTIONS.useMore(); return; }
        if (letter === 'q' && !event.repeat) { ACTIONS.drop(); return; }
        if (key === 'Escape') { event.preventDefault(); if (!event.repeat) ACTIONS.menu(); return; }
      } else if ((letter === 'e' && !event.repeat) || key === 'Escape') { event.preventDefault(); leaveLaptop(); return; }
    }
    if (game.settings.shortcuts && !typing && key.toLowerCase() === 'm' && !event.repeat) { const on = !game.settings.sound; game.set('sound', on); setSound('music', on); setSound('radio', on); toast(on ? 'Sound on' : 'Sound off'); for (const box of dialog.querySelectorAll('[data-setting="sound"], [data-setting="music"], [data-setting="radio"]')) box.checked = on; draw(); return; }
    if (!game.settings.shortcuts || ui.dialog || target.closest?.('button, input, textarea, a') && key === ' ' || typing) return;
    if (key.toLowerCase() === 'n' && !$('segue').hidden && !event.repeat) { ACTIONS.skipSegue(); return; }
    if (key === ' ') { event.preventDefault(); ACTIONS.pause(); }
    else if (['1', '2', '3'].includes(key)) ACTIONS.speed(BALANCE.speeds[Number(key) - 1]);
  });

  wireTerminal({ ui, game, draw, still });

  // ---- Controllers ----
  const padding = () => ui.window === 'fiddler' && ui.game && !ui.game.done;
  const later = (by) => {
    const at = BALANCE.speeds.indexOf(game.speed) + by;
    if (at >= 0 && at < BALANCE.speeds.length) { ACTIONS.speed(BALANCE.speeds[at]); toast(`${BALANCE.speeds[at]}x`); }
  };
  /** The next page along, in the menu or on the laptop. */
  function turnPage(by) {
    const tabs = [...(dialog.open ? dialog.querySelectorAll('.shell-tab') : $('tabs').querySelectorAll('[role="tab"]'))];
    const at = tabs.findIndex((x) => x.getAttribute('aria-current') === 'page' || x.getAttribute('aria-selected') === 'true');
    const id = tabs[(at + by + tabs.length) % tabs.length]?.id;
    const to = tabs[(at + by + tabs.length) % tabs.length];
    if (!to) return;
    activate(to);
    (id ? $(id) : dialog.querySelector('.shell-tab[aria-current="page"]'))?.focus();
  }
  function goBack() {
    if (!dialog.open) { leaveLaptop(); return; }
    const up = dialog.querySelector('.shell-head .quiet[data-act]:not([data-act="title"]):not(.shut)');
    if (up) activate(up);
    else dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
  }
  const PAD_ACTS = {
    use: () => ACTIONS.use(), more: () => ACTIONS.useMore(), drop: () => ACTIONS.drop(), menu: () => ACTIONS.menu(),
    fiddler: () => { const n = guideStep(); if (n !== null ? !STEPS[n].done : hint()) ACTIONS.guideNext(); else if (hasFiddler(game.state)) openWindow('fiddler'); },
    pause: () => { if (!ui.atTitle && !ui.dialog) { ACTIONS.pause(); toast(game.paused ? 'Paused' : 'Off we go'); } },
    slower: () => later(-1), faster: () => later(1), previous: () => turnPage(-1), next: () => turnPage(1), back: goBack,
    news: () => ACTIONS.news(), phone: () => ACTIONS.phone(),
    start: () => { if (!dialog.open) ACTIONS.menu(); else if (!MUST_ANSWER.includes(ui.dialog)) close(); },
    up: () => padKey('up'), down: () => padKey('down'), left: () => padKey('left'), right: () => padKey('right'), ok: () => padKey('ok'),
  };
  const pad = createGamepad({
    mode: () => (padding() ? 'game' : world && place === 'garage' && !ui.dialog ? 'walk' : 'menu'),
    scope: () => (dialog.open ? dialog : document.body), act: (name) => PAD_ACTS[name](), player: () => world?.player ?? null, speed: () => game.settings.padSpeed, rumble: () => game.settings.rumble,
    changed(on) {
      game.usingPad = on;
      $('prompt').dataset.text = '';
      $('prompt-more').querySelector('.key').replaceChildren(on ? face('left') : h('kbd', {}, 'R'));
      if (latest) draw();
    },
  });

  /** The line under the cross-hair: [words, what it does], or null. */
  function showPrompt(offer) {
    const box = $('prompt');
    $('prompt-more').hidden = !offer?.[2];
    const text = offer?.[0] ?? '';
    box.hidden = !text;
    if (!text || (box.dataset.text === text && box.dataset.can === String(Boolean(offer[1])))) return;
    box.dataset.text = text;
    box.dataset.can = String(Boolean(offer[1]));
    box.replaceChildren(...(offer[1] ? [pad.using() ? face('bottom') : h('kbd', {}, 'E'), ` ${text}`] : [text]));
  }

  const mark = { at: 0, last: 0 };
  /** Every frame: the parts of the electricity meter that never stop. part: how far through the hour it is. */
  function animate(now, part) {
    const dt = Math.min(0.1, (now - mark.last) / 1000);
    mark.last = now;
    ui.part = part;
    if (ui.window === 'fiddler') { runFiddler(now, dt); return; }
    if (ui.window !== 'meter' || !latest) return;
    const { load, on } = latest.power;
    $('meter-digits').textContent = meterDigits(meterNow(game.state, latest, part));
    if (!on || game.paused || still()) return;
    mark.at = (mark.at + dt * game.speed * (0.12 + Math.sqrt(load) / 60)) % 1;
    $('meter-mark').setAttribute('x', String(Math.round(mark.at * 290 - 25)));
  }

  return {
    guideTarget, guiding: () => guideStep() !== null, pad, latest: () => latest, animate, openWindow, savesChanged, scorePosted,
    draw, toast, news, next, showTitle, incidentStarted, attachWorld, openLaptop, openDevice, openIncident, done, showPrompt,
    walkMenu: () => { if (!ui.dialog && place === 'garage') ACTIONS.menu(); },
    walking: () => world !== null && place === 'garage',
    blocked: () => ui.dialog !== null && !ui.window,
    atTitle: () => ui.atTitle,
    /** Straight into the garage, from the opening screen: somebody is expecting you. */
    arrive() { if (!ui.atTitle) return; freshRun(); leaveTitle(); close(); draw(); },
  };
}
