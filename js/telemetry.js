// Tells Patch how far people get, so the slow parts can be found. Only on Patch, and only moments of play:
// never names, seeds, or anything typed. Everywhere else it does nothing.
let began = performance.now();

/** name: snake_case. props: up to twelve numbers, booleans or short fixed words. seconds: real time since this run was started or opened. */
export function track(name, props = {}) {
  try { window.patch?.track?.(name, { ...props, seconds: Math.round((performance.now() - began) / 1000) }); } catch { /* Counting is never worth stopping a game for. */ }
}
export function startClock() { began = performance.now(); }
