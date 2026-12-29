// What is allowed to move, kept apart from the drawing so that it can be tested, and so the menu and the garage agree.
export const MOTION = { comfort: false, bob: true, drift: true, gentle: false, edges: false, reduceMotion: false };

/**
 * settings: the player's. reduced: whether the computer itself asks for less movement.
 * Motion sickness mode wins over the finer choices without forgetting them, so turning it off puts them back.
 */
export function motionOf(settings, reduced = false) {
  const { comfort } = settings;
  const still = settings.reduceMotion || reduced; // things in the room stop moving too
  return {
    still,
    bob: settings.bob && !comfort && !still,
    drift: settings.drift && !comfort && !still,
    gentle: settings.gentle || comfort,
    edges: settings.edges || comfort,
  };
}
export const motionNow = (settings) => motionOf(settings, matchMedia('(prefers-reduced-motion: reduce)').matches);

/** How dark the edges are, 0 to 1. was: a moment ago. moved: metres. turned: radians. Fades, because a blink would be worse than nothing. */
export function edgesAfter(was, moved, turned, dt) {
  if (dt <= 0) return was;
  const goal = Math.min(1, moved / dt / 2.5 + Math.abs(turned) / dt / 1.2);
  const next = was + (goal - was) * Math.min(1, dt * 6);
  return next < 0.01 && goal === 0 ? 0 : next;
}
