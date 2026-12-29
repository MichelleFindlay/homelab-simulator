// The six ten-second games inside the Fiddler Nil. Each is a small lump of state: make one, press things, let time pass, read the score.
// Nothing in here draws or touches the page, so it can all be tested.
export const SECONDS = 10;
export const KEYS = ['up', 'left', 'ok', 'right', 'down'];
const ARROWS = ['up', 'left', 'right', 'down'];
export const GLYPH = { up: '▲', left: '◀', ok: '●', right: '▶', down: '▼' };
const clamp = (n, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
const words = { up: 'up', left: 'left', right: 'right', down: 'down' };

const GAMES = {
  // Slide the dial to the station, and stay on it.
  tune: {
    make: (r) => { const at = 0.12 + r() * 0.76; return { at, dial: at > 0.5 ? 0.05 : 0.95, held: 0 }; },
    press(g, key) { if (key === 'left' || key === 'right') g.dial = clamp(g.dial + (key === 'left' ? -0.035 : 0.035)); },
    step(g, dt) { if (this.near(g)) g.held += dt; if (g.held >= 2) finish(g, 1); },
    near: (g) => Math.abs(g.dial - g.at) < 0.045,
    late: (g) => clamp(g.held / 2) * 0.9,
    say(g) { const off = Math.abs(g.dial - g.at); return this.near(g) ? `Clear. Stay there: ${Math.max(0, 2 - g.held).toFixed(0)}` : off < 0.12 ? 'Nearly. There is a voice in the static' : off < 0.3 ? 'Warmer. Left and right turn the dial' : 'Static. Left and right turn the dial'; },
  },
  // Four blocks light up, in an order.
  repeat: {
    make: (r) => ({ order: Array.from({ length: 4 }, () => ARROWS[Math.floor(r() * 4)]), typed: [] }),
    press(g, key) { if (g.t < this.show || key === 'ok') return; g.typed.push(key); if (g.typed.length === g.order.length) finish(g, this.late(g)); },
    show: 3,
    late: (g) => g.typed.filter((k, i) => k === g.order[i]).length / g.order.length,
    say(g) { return g.t < this.show ? `Watch: ${g.order.slice(0, 1 + Math.floor(g.t / 0.75)).map((k) => words[k]).join(', ')}` : `Your turn. ${g.typed.length} of ${g.order.length} pressed`; },
    lit: (g) => (g.t < 3 ? g.order[Math.floor(g.t / 0.75)] : null),
  },
  // Press while the marker is in the striped part.
  stop: {
    make: (r) => ({ zone: 0.2 + r() * 0.6, tries: [], from: 0 }),
    press(g, key) { if (key !== 'ok') return; g.tries.push(Math.abs(this.at(g) - g.zone) < 0.13); g.zone = 0.2 + ((g.zone * 7.3) % 1) * 0.6; if (g.tries.length === 3) finish(g, this.late(g)); },
    at: (g) => { const p = (g.t * 0.55) % 2; return p > 1 ? 2 - p : p; },
    late: (g) => g.tries.filter(Boolean).length / 3,
    say(g) { return `${Math.abs(this.at(g) - g.zone) < 0.13 ? 'Now' : 'Wait'}. ${g.tries.length} of 3 sent, ${g.tries.filter(Boolean).length} hit`; },
  },
  // Walk towards the signal.
  hunt: {
    make: (r) => { const it = { x: Math.floor(r() * 9), y: Math.floor(r() * 5) }; return { it, me: { x: it.x > 4 ? 0 : 8, y: it.y > 2 ? 0 : 4 }, steps: 0 }; },
    press(g, key) { const [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0], ok: [0, 0] }[key]; g.me = { x: clamp(g.me.x + dx, 0, 8), y: clamp(g.me.y + dy, 0, 4) }; g.steps++; if (this.far(g) === 0) finish(g, 1); },
    far: (g) => Math.abs(g.me.x - g.it.x) + Math.abs(g.me.y - g.it.y),
    late(g) { return clamp(0.7 - this.far(g) * 0.12); },
    say(g) { const bars = Math.max(0, 5 - Math.ceil(this.far(g) / 2)); return `Signal: ${bars} of 5. The arrows walk about`; },
  },
  // One press, at the right voltage.
  volts: {
    make: (r) => ({ shift: r() * 2 }),
    press(g, key) { if (key === 'ok') { g.sent = this.at(g); finish(g, clamp(1.25 - Math.abs(g.sent - 3.3) / 0.75)); } },
    at: (g) => { const p = (g.t * 0.42 + g.shift) % 2; return (p > 1 ? 2 - p : p) * 5; },
    late: () => 0,
    say(g) { return `${this.at(g).toFixed(1)} volts. Press at 3.3`; },
  },
  // The arrows, in order, before the cursor leaves.
  type: {
    make: (r) => ({ order: Array.from({ length: 7 }, () => ARROWS[Math.floor(r() * 4)]), n: 0, wrong: 0 }),
    press(g, key) { if (key === 'ok') return; if (key === g.order[g.n]) g.n++; else g.wrong++; if (g.n === g.order.length) finish(g, this.late(g)); },
    late: (g) => clamp(g.n / g.order.length - g.wrong * 0.12),
    say(g) { return `Press: ${words[g.order[g.n]] ?? 'done'}. ${g.n} of ${g.order.length} typed${g.wrong ? `, ${g.wrong} wrong` : ''}`; },
  },
};
export const rulesOf = (kind) => GAMES[kind];
function finish(g, score) { g.done = true; g.score = clamp(score); }

export const startGame = (kind, random = Math.random) => ({ kind, t: 0, done: false, score: 0, ...GAMES[kind].make(random) });
export function press(g, key) { if (!g.done && KEYS.includes(key)) GAMES[g.kind].press(g, key); return g; }
export function step(g, dt) {
  if (g.done) return g;
  g.t += dt;
  GAMES[g.kind].step?.(g, dt);
  if (!g.done && g.t >= SECONDS) finish(g, GAMES[g.kind].late(g));
  return g;
}
export const says = (g) => (g.done ? (g.score >= 0.6 ? 'Got it' : 'Lost it') : GAMES[g.kind].say(g));
