// Music: the hold music, for the loading door and the opening screen, and the garage radio while you play. Streamed, so nothing waits for it.
// Browsers keep a page quiet until somebody clicks or presses a key, so it starts then if it was not allowed to before.
import { STATIONS } from './data/radio.js';

const SETTINGS_KEY = 'home-lab-simulator.settings';
const FADE = 1.2; // seconds
const LOUD = 0.6; // of the volume setting, so that it stays behind everything
const HOLD = 'hold-music.mp3';

const options = { music: true, musicVolume: 0.6, radio: true, station: STATIONS[0].id };
try { const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY)); for (const k of Object.keys(options)) if (typeof saved?.[k] === typeof options[k]) options[k] = saved[k]; } catch { /* Nothing saved is the usual settings. */ }

let audio = null;
let file = ''; // what is in the player
let place = 'nowhere'; // or 'title', or 'game'
let power = true; // the radio is plugged in, like everything else
let near = 1; // how close the radio is
let level = 0;
let last = 0;
let running = false;
let told = null;

export const stationOf = (id) => STATIONS.find((s) => s.id === id) ?? STATIONS[0];
/** What should be playing now, or an empty string. */
const wanted = () => (document.hidden ? '' : place === 'title' ? (options.music ? HOLD : '') : place === 'game' && options.radio && power ? stationOf(options.station).file : '');
const volume = () => Math.min(1, level * level * options.musicVolume * LOUD * (place === 'game' ? near : 1));

function load(next) {
  if (!audio) { audio = new Audio(); audio.loop = true; audio.preload = 'auto'; }
  file = next;
  audio.volume = 0;
  audio.src = `assets/music/${next}`;
}
function step(now) {
  const next = wanted();
  const to = next && next === file ? 1 : 0;
  // A radio does not fade when the electricity goes.
  const part = place === 'game' && !power ? 1 : Math.min(0.1, (now - last) / 1000) / FADE;
  last = now;
  level = to > level ? Math.min(to, level + part) : Math.max(to, level - part);
  audio.volume = volume();
  if (level !== to) { requestAnimationFrame(step); return; }
  running = false;
  if (!to) { audio.pause(); if (next) update(); }
}
function fade() {
  if (running) return;
  running = true;
  last = performance.now();
  requestAnimationFrame(step);
}
async function update() {
  const next = wanted();
  if (next && (!audio || (file !== next && (audio.paused || level === 0)))) { level = 0; load(next); }
  if (next && next === file && audio.paused) {
    // Refused before the first click, or the file is missing: either way the game carries on.
    try { await audio.play(); told?.(false); } catch (error) { if (error.name !== 'AbortError') told?.(error.name === 'NotAllowedError'); return; }
  }
  if (audio) { if (document.hidden) { audio.pause(); level = 0; } else fade(); }
}
for (const type of ['pointerdown', 'keydown', 'padpress']) addEventListener(type, () => { if (wanted() && (!audio || audio.paused)) update(); });
document.addEventListener('visibilitychange', update);

export const music = {
  /** where: title, which has the hold music, game, which has the radio, or nowhere. */
  at(where) { if (place !== where) { place = where; update(); } },
  /** on: whether there is electricity. close: 1 beside the radio, down to 0. */
  room(on, close) { const cut = power !== on; power = on; if (Math.abs(close - near) > 0.02) { near = close; if (audio && !running) audio.volume = volume(); } if (cut) update(); },
  set(key, value) { options[key] = value; if (audio && !running) audio.volume = volume(); update(); },
  /** Calls back with true while the browser is waiting for a click before it allows any sound. */
  onBlocked(callback) { told = callback; },
  get playing() { return Boolean(audio && !audio.paused && audio.volume > 0); },
  get file() { return audio && !audio.paused ? file : ''; },
};
