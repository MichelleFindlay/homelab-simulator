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
const POST_EVERY = 120000; // milliseconds between posts, while a score is only creeping up
/**
 * Puts a player's best score on the shared board by itself. Guests have nowhere to put one, so nothing is sent, and nobody is asked to sign in for it.
 * info.state: off (not on Patch) | guest | posted | failed. info.best: what Patch has kept. onChange: called when either is different.
 */
export function createPoster({ patch = () => window.patch, now = () => Date.now(), onChange = () => {} } = {}) {
  const info = { state: 'off', best: 0 };
  let [busy, next] = [false, 0];
  return {
    info,
    /** now: true for a moment worth posting at once, such as the end of a run. */
    async offer(score, urgent = false) {
      const p = patch();
      if (busy || !p?.has?.('data') || !(score > info.best) || (!urgent && now() < next)) return;
      busy = true;
      next = now() + POST_EVERY;
      try {
        if (await p.getPlayer()) { info.best = Math.max(score, Number(await p.score(STAT, score)) || 0); info.state = 'posted'; } else info.state = 'guest';
      } catch { info.state = 'failed'; }
      busy = false;
      onChange(info);
    },
  };
}
