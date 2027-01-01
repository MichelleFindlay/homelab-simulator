// Starts the game: the clock, autosave and settings.
import { BALANCE } from './data/balance.js';
import { newGame } from './engine/state.js';
import { tick } from './engine/sim.js';
import { exportSave, importSave } from './engine/save.js';
import { KEY as BOARD_KEY, createPoster, mergeBoards, readBoard, recordRun } from './board.js';
import { createSaves } from './saves.js';
import { DEFAULTS, graphicsOf } from './world/graphics.js';
import { MOTION } from './world/motion.js';
import { createApp } from './ui/app.js';
import { since, worthSaying } from './ui/messages.js';
import { showKeys } from './ui/hud.js';
import { NOT_YET } from './ui/guide.js';
import { createTogether } from './net.js';
import { createSound } from './sound.js';
import { music } from './music.js';
import { visible } from './engine/incidents.js';
import { hardware } from './engine/content.js';
import { generatorRunning } from './engine/generator.js';

const SAVE_KEY = 'home-lab-simulator.save';
const ASIDE_KEY = 'home-lab-simulator.aside';
const BACKUP_KEY = 'home-lab-simulator.backup';
const SETTINGS_KEY = 'home-lab-simulator.settings';
const DRAW_EVERY = 125;
const SAVE_EVERY = 10000;

// Storage can be switched off or full. The game still plays, it just cannot remember.
const disk = {
  read(key) { try { return localStorage.getItem(key); } catch { return null; } },
  write(key, text) { try { localStorage.setItem(key, text); return true; } catch { return false; } },
};
/** Runs belong to the player, so Patch keeps them. Graphics and the like belong to this computer, so it does. */
export const saves = createSaves({
  names: { save: SAVE_KEY, aside: ASIDE_KEY, board: BOARD_KEY, backup: BACKUP_KEY }, disk, patch: () => window.patch, mergeBoards, onChange: () => app.savesChanged(), onReplaced: (text) => game.replaced(text),
});
const store = saves;
const poster = createPoster({ onChange: () => app.scorePosted() });
let lastStage = 0;
/** The best this player has done, whichever run it was in. */
function postBest() {
  const { stage, ending } = game.state;
  poster.offer(readBoard(store)[0]?.score ?? 0, game.hasRun && (Boolean(ending) || stage !== lastStage));
  lastStage = stage;
}
const readRun = (key) => { try { return importSave(store.read(key)); } catch { return null; } };

function readSettings() {
  const settings = { autoPause: true, shortcuts: true, walk: true, sound: true, humVolume: 0.7, music: true, musicVolume: 0.6, alertVolume: 0.7, textSize: 100, jobArrow: true, keyHints: 'auto', walked: 0, rumble: 0.7, radio: true, station: 'lofi', mode: 'users', lookSpeed: 1, padSpeed: 1, character: '', player: '', guide: NOT_YET, hints: false, told: '', ...MOTION, ...DEFAULTS };
  try {
    const saved = JSON.parse(disk.read(SETTINGS_KEY));
    for (const key of Object.keys(settings)) if (typeof saved?.[key] === typeof settings[key]) settings[key] = saved[key];
  } catch { /* Unreadable settings are the same as none. */ }
  return settings;
}

const WORDS = ['copper', 'teacup', 'gusset', 'kettle', 'spanner', 'biscuit', 'drizzle', 'bracket', 'marmalade', 'grommet', 'lanyard', 'trivet'];
const word = () => WORDS[Math.floor(Math.random() * WORDS.length)];

export const game = {
  state: newGame(), hasRun: false, paused: false, speed: 1, settings: readSettings(),
  freshSeed: () => `${word()}-${word()}-${Math.floor(Math.random() * 900 + 100)}`,
  store, saves, posted: poster.info,
  save: () => exportSave(game.state),
  /** The run that was put aside when a new one was started, or null. */
  aside: () => readRun(ASIDE_KEY),
  /** The copy taken from Saves, or null. */
  backup: () => readRun(BACKUP_KEY),
  takeBackup() { if (game.hasRun) store.write(BACKUP_KEY, game.save()); },
  restore() {
    const copy = game.backup();
    if (!copy) return false;
    game.state = copy;
    game.paused = true;
    reset();
    game.changed();
    return true;
  },
  /** which: aside | backup */
  forget(which) { store.write(which === 'aside' ? ASIDE_KEY : BACKUP_KEY, ''); },
  /** The same person, back at the beginning. What they had is gone. */
  restart() {
    const { character, player, mode } = game.state;
    game.hasRun = false; // so that nothing is put aside
    game.start('', { character, player, mode });
  },
  /** Every run there is, and the list of what they scored. */
  wipe() {
    game.hasRun = false;
    game.state = newGame();
    game.paused = true;
    reset();
    return saves.clear();
  },
  /** Does something to the lab, by name. See engine/ops.js. */
  do: (name, ...args) => together.act(name, args),
  changed() { game.hasRun = true; if (together.visiting()) return; recordRun(store, game.state); postBest(); if (!store.write(SAVE_KEY, game.save()) && !warned) { warned = true; app.news('This browser will not store saves. Keep this tab open.', 'warn'); } },
  /** Changes places with the run that was put aside. */
  swap() {
    const other = game.aside();
    if (!other) return false;
    store.write(ASIDE_KEY, game.hasRun && !game.state.ending ? game.save() : '');
    game.state = other;
    game.paused = true;
    reset();
    game.changed();
    return true;
  },
  start(seed, who) {
    if (game.hasRun && !game.state.ending) store.write(ASIDE_KEY, game.save());
    game.state = newGame(seed || game.freshSeed(), { ...who, run: `${Date.now().toString(36)}-${word()}` });
    game.paused = false;
    game.speed = 1;
    reset();
    game.changed();
  },
  /** Patch has another run, played or started somewhere else, or had this one deleted. Patch is right. */
  replaced(text) {
    if (together.visiting()) return; // leaving theirs starts the page again
    let state = null;
    try { state = text ? importSave(text) : null; } catch { /* Unreadable here. It stays on Patch. */ }
    game.state = state ?? newGame();
    game.hasRun = Boolean(state);
    game.paused = true;
    reset();
    app.runReplaced(Boolean(state));
  },
  set(key, value) { game.settings[key] = value; disk.write(SETTINGS_KEY, JSON.stringify(game.settings)); },
};

let warned = false;
let hoursOwed = 0;
let lastFrame = performance.now();
let lastDraw = 0;
let lastSave = 0;
let lastPicture = 0;
const pace = { from: 0, frames: 0 };
let lastLog = null;
export let world = null;
const known = new Set();
function reset() {
  hoursOwed = 0;
  known.clear();
  arrived.clear();
  for (const inc of visible(game.state)) known.add(inc.uid);
  for (const p of game.state.parcels) if (p.where !== 'transit') arrived.add(p.uid);
  lastLog = game.state.log.at(-1);
}

const together = game.together = createTogether({
  patch: () => window.patch, game, tell: (text, kind) => app.news(text, kind), changed: () => app.draw(),
  arrived(first) {
    if (first) { reset(); app.arrive(); }
    announce();
    if (together.info.owner && performance.now() - lastSave > SAVE_EVERY) { lastSave = performance.now(); game.changed(); }
    app.draw();
    if (!app.atTitle()) app.next();
  },
});
export const sound = createSound();
export const app = createApp(game, sound);

const arrived = new Set(); // boxes that have been rung for
/** Loud in the hall, and only just there in the garage. */
const doorbellVolume = () => (world?.area() === 'house' ? 0.55 : 0.3);
let wasOn = false; // the electricity
/** What the lab sounds like, from where you are. */
function listen(d) {
  const { state, settings } = game;
  if (wasOn && !d.power.on && !app.atTitle()) app.pad.rumble('dark');
  wasOn = d.power.on;
  sound.on = settings.sound;
  sound.alerts = settings.alertVolume / 0.7;
  const { near, wall } = app.atTitle() ? { near: 0.3, wall: true } : app.walking() ? world.hearing() : { near: 0.8, wall: false };
  const machines = d.power.devices.filter((x) => x.watts > 2 && !['house', 'garden', 'outside', 'roof'].includes(hardware.get(x.id).spot) && state.hw.find((h) => h.uid === x.uid)?.status !== 'failed' && (hardware.get(x.id).cpu || hardware.get(x.id).noise > 0));
  sound.lab({ machines, noise: d.noise, power: d.power.on, near, wall, level: settings.humVolume });
  const generatorAt = app.atTitle() ? { near: 0, wall: true } : app.walking() ? world.generatorHearing() : { near: 0.2, wall: true };
  sound.generator({ running: generatorRunning(state), ...generatorAt, level: settings.humVolume });
  music.room(d.power.on, !app.walking() ? 0.8 : world.area() === 'house' ? 0.22 : 0.35 + 0.65 * near);
}

/** Announces new incidents and results. Returns true if the clock should stop for one. */
function announce() {
  const { state } = game;
  // Several things can happen in one hour, and each of them gets its turn.
  for (const entry of since(state.log, lastLog)) if (worthSaying(entry)) { app.news(entry.text, entry.kind); if (entry.kind === 'good') app.pad.rumble('good'); }
  lastLog = state.log.at(-1);
  // Somebody is at the door.
  for (const p of state.parcels) {
    if (p.where === 'transit') { arrived.delete(p.uid); continue; } // next door can bring it back
    if (arrived.has(p.uid)) continue;
    arrived.add(p.uid);
    if (p.where === 'drive' && p.kind !== 'cardboard') { sound.doorbell({ volume: doorbellVolume() }); app.pad.rumble('doorbell'); }
  }
  for (const inc of visible(state)) {
    if (known.has(inc.uid)) continue;
    known.add(inc.uid);
    if (inc.id === 'phantom-doorbell') { sound.doorbell({ volume: doorbellVolume(), wrong: true }); app.pad.rumble('doorbell'); }
    app.incidentStarted(inc);
    return !together.info.on && app.blocked();
  }
  return false;
}

let walkedFor = 0;
/** Counts how long somebody has walked about, in any run, so that the line of keys can go once they know it. */
function learnKeys(elapsed) {
  const { settings } = game;
  walkedFor += elapsed;
  if (walkedFor < 60000 || settings.keyHints !== 'auto' || !showKeys(settings)) return;
  walkedFor = 0;
  game.set('walked', settings.walked + 1);
  if (!showKeys(settings)) app.news('You know the keys by now, so that line at the bottom has gone. Settings, then Controls, brings it back.');
}

/** The frame rate, averaged over half a second. */
function countFrame(now) {
  pace.frames++;
  if (now - pace.from < 500) return;
  const box = document.getElementById('fps');
  box.hidden = !game.settings.showFps;
  box.textContent = `${Math.round((pace.frames * 1000) / (now - pace.from))} fps`;
  Object.assign(pace, { from: now, frames: 0 });
}

function frame(now) {
  const elapsed = Math.min(250, now - lastFrame);
  lastFrame = now;
  app.pad.frame(now, elapsed / 1000);
  // Alone, a question stops the clock. Together, only the host going to the opening screen does.
  const waiting = together.info.on ? app.atTitle() || Boolean(game.state.ending || game.state.pendingChoice) : app.blocked();
  if (!game.paused && !waiting && !together.following()) {
    hoursOwed += (elapsed / 1000) * BALANCE.hoursPerSecond * game.speed;
    while (hoursOwed >= 1) {
      hoursOwed--;
      tick(game.state);
      if (announce() || game.state.ending || game.state.pendingChoice) { hoursOwed = 0; lastDraw = 0; break; }
    }
    if (app.walking() && !app.atTitle()) learnKeys(elapsed);
    if (now - lastDraw > DRAW_EVERY) { lastDraw = now; app.draw(); }
    if (now - lastSave > SAVE_EVERY || game.state.ending) { lastSave = now; game.changed(); }
    app.next();
  }
  together.frame(now, world && !app.atTitle() ? world.player : null);
  app.animate(now, hoursOwed);
  if (now - lastListen > 200 && app.latest()) { lastListen = now; listen(app.latest()); }
  const limit = game.settings.fpsLimit;
  if (world && app.walking() && !(limit && now - lastPicture < 1000 / limit - 2)) {
    app.showPrompt(world.frame(Math.min(0.05, (now - lastPicture) / 1000), now));
    lastPicture = now;
    countFrame(now);
  }
  requestAnimationFrame(frame);
}

const saveIfPlaying = () => { if (game.hasRun) { game.changed(); saves.flush(); } };
document.addEventListener('visibilitychange', () => { if (document.hidden) saveIfPlaying(); });
addEventListener('pagehide', saveIfPlaying);

let lastListen = 0;
let problem;
/** Asks whoever keeps the runs for the last one. Called once, before anything is played. */
export async function recall() {
  await saves.open();
  const saved = saves.read(SAVE_KEY);
  if (saved) {
    try {
      game.state = importSave(saved);
      game.hasRun = true;
      reset();
    } catch (error) {
      problem = `The saved run could not be read. ${error.message}`;
    }
  }
  // Signing in or out somewhere else on the page: whose runs these are has changed, so start again.
  window.patch?.addEventListener?.('playerchange', () => { if ((window.patch.player?.id ?? null) !== (saves.info.player?.id ?? null)) location.reload(); });
  app.draw();
}

/** Fetches and builds the garage to walk about in, unless it is not wanted. onPart: 0 to 1. */
export async function prepare(onPart) {
  if (!game.settings.walk) return;
  const { loadModels, createWorld } = await import('./world/world.js');
  const models = await loadModels(onPart);
  try {
    world = createWorld({ view: document.getElementById('view'), models, game, app, graphics: graphicsOf(game.settings), sound });
  } catch {
    problem ??= 'This browser cannot draw the garage in 3D, so you are playing from the laptop. Nothing is missing except the walking.';
    return;
  }
  app.attachWorld(world);
  world.frame(0, performance.now());
}

/** Called once the garage door is up. */
export function begin() {
  app.showTitle(problem);
  // Opened from an invite, or reloaded in the middle of one.
  Promise.resolve(window.patch?.getLaunch?.()).then((launch) => { if (launch?.room) together.join(launch.room); }).catch(() => {});
  requestAnimationFrame(frame);
}
