// The leaderboard. Your own runs are kept with your save. The shared one is only there when Patch is running the game.
import { ENDINGS } from './data/endings.js';
import { STAGES } from './data/stages.js';
import { characters } from './engine/content.js';
import { scoreOf } from './engine/score.js';

export const KEY = 'home-lab-simulator.board';
const KEEP = 50;
const STAT = 'score'; // must exist in the game's settings on Patch, written by players, best kept

const text = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
const number = (v) => (Number.isFinite(v) ? v : 0);
const ordered = (list) => list.sort((a, b) => b.score - a.score || a.hour - b.hour).slice(0, KEEP);

function listOf(text_) {
  let raw;
  try { raw = JSON.parse(text_); } catch { return []; }
  if (!Array.isArray(raw)) return [];
  return ordered(raw.filter((e) => e && typeof e === 'object' && typeof e.run === 'string').map((e) => ({
    run: text(e.run, 60), name: text(e.name, 20), character: characters.has(e.character) ? e.character : null, seed: text(e.seed, 40),
    score: number(e.score), hour: number(e.hour), stage: STAGES[e.stage - 1] ? e.stage : 1, ending: Object.hasOwn(ENDINGS, e.ending) ? e.ending : null,
  })));
}

export const readBoard = (store) => listOf(store.read(KEY));

/** Two boards as one, as text: each run once, as far as it got. */
export function mergeBoards(a, b) {
  const runs = new Map();
  for (const entry of [...listOf(a), ...listOf(b)]) if (!(runs.get(entry.run)?.hour >= entry.hour)) runs.set(entry.run, entry);
  return runs.size ? JSON.stringify(ordered([...runs.values()])) : null;
}

/** Adds a run, or brings its line up to date. A run that has not earned a point is not worth a line. */
export function recordRun(store, state) {
  const score = scoreOf(state);
  if (!score) return;
  const entry = { run: state.run, name: state.player, character: state.character, seed: state.seed, score, hour: state.hour, stage: state.stage, ending: state.ending?.id ?? null };
  store.write(KEY, JSON.stringify(ordered([...readBoard(store).filter((e) => e.run !== entry.run), entry])));
}

export const online = () => Boolean(window.patch?.has?.('data'));
export async function readOnline() {
  const page = await window.patch.leaderboard(STAT, { limit: 25 });
  return page.entries.map(({ rank, player, value }) => ({ rank, name: player.name || player.handle, score: value }));
}
/** Asks the player to sign in first if need be. Returns the score Patch kept, or null if they would rather not. */
export async function postOnline(score) {
  if (!await window.patch.getPlayer({ signIn: true, reason: 'post_score' })) return null;
  return window.patch.score(STAT, score);
}
