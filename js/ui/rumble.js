// What a controller does in your hands. Every feeling is a few short pulses: [starts after, lasts, heavy motor, light motor], in milliseconds and from 0 to 1.
export const FEELINGS = {
  touch: [[0, 60, 0.15, 0.35]], // a box picked up, or put down
  good: [[0, 90, 0.15, 0.6], [150, 160, 0.25, 0.8]],
  doorbell: [[0, 140, 0.5, 0.5], [280, 220, 0.7, 0.4]], // ding, dong
  trouble: [[0, 350, 0.9, 0.5]],
  dark: [[0, 600, 1, 0.3], [700, 250, 0.5, 0]], // everything spinning down
};
const ORDER = Object.keys(FEELINGS); // a later one interrupts an earlier one, and never the other way round
const lasts = (feeling) => Math.max(...FEELINGS[feeling].map(([after, long]) => after + long));

/** pad() -> the controller in use, or null. level() -> 0 to 1. later, clock: so that tests need not wait. */
export function createRumble({ pad, level, later = (fn, ms) => setTimeout(fn, ms), clock = () => performance.now() }) {
  let now = { rank: -1, until: 0 };
  /** Returns true if it was felt. Not every controller has motors, and not every browser will run them. */
  return function rumble(feeling) {
    const rank = ORDER.indexOf(feeling);
    const loud = Math.min(1, Math.max(0, level()));
    if (rank < 0 || !loud || !pad()?.vibrationActuator?.playEffect) return false;
    if (clock() < now.until && rank < now.rank) return false;
    const mine = now = { rank, until: clock() + lasts(feeling) };
    for (const [after, duration, strong, weak] of FEELINGS[feeling]) {
      const pulse = () => {
        if (now !== mine) return; // something more important is going on
        try { pad()?.vibrationActuator?.playEffect('dual-rumble', { duration, strongMagnitude: strong * loud, weakMagnitude: weak * loud })?.catch?.(() => {}); } catch { /* Not this one, then. */ }
      };
      if (after) later(pulse, after); else pulse();
    }
    return true;
  };
}
