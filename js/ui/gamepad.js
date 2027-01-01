// Controllers. Turns any pad with the standard layout into the same actions as the keys: walking about, and a highlight to move in the menus.
import { h, s } from './dom.js';
import { createRumble } from './rumble.js';

const B = { bottom: 0, right: 1, left: 2, top: 3, shoulderL: 4, shoulderR: 5, triggerL: 6, select: 8, start: 9, stickL: 10, up: 12, down: 13, west: 14, east: 15 };
const DEAD = 0.15;
const PICKABLE = 'button, a[href], input, select, textarea, summary, [tabindex="0"], [data-act]';

/** A stick as { x, y, size }, still until it is really being pushed. */
export function stick(x = 0, y = 0) {
  const far = Math.hypot(x, y);
  if (far < DEAD) return { x: 0, y: 0, size: 0 };
  const size = Math.min(1, (far - DEAD) / (1 - DEAD));
  return { x: (x / far) * size, y: (y / far) * size, size };
}

/** Which of some boxes is next in a direction, as an index, or -1. Near and in line beats far and off to one side. */
export function nextBox(from, boxes, dir) {
  const across = dir === 'left' || dir === 'right';
  const sign = dir === 'right' || dir === 'down' ? 1 : -1;
  const mid = (b, wide) => (wide ? b.left + b.right : b.top + b.bottom) / 2;
  let [best, least] = [-1, Infinity];
  boxes.forEach((b, i) => {
    const ahead = sign * (mid(b, across) - mid(from, across));
    if (ahead <= 1) return;
    const gap = Math.max(0, across ? (sign > 0 ? b.left - from.right : from.left - b.right) : (sign > 0 ? b.top - from.bottom : from.top - b.bottom));
    const aside = Math.max(0, across ? Math.max(b.top - from.bottom, from.top - b.bottom) : Math.max(b.left - from.right, from.left - b.right));
    // Side by side things only count as sideways, not as down.
    if (!gap && aside) return;
    const cost = gap + aside * 2.5 + Math.min(Math.abs(mid(b, !across) - mid(from, !across)), across ? Math.abs(b.top - from.top) : Math.abs(b.left - from.left)) * 0.15 + ahead * 0.05;
    if (cost < least) [best, least] = [i, cost];
  });
  return best;
}

/** The four face buttons, with the one to press filled in. */
export const face = (which) => h('kbd', { class: 'face', 'aria-label': `${which} button` }, s('svg', { viewBox: '0 0 20 20', width: 18, height: 18, 'aria-hidden': 'true' },
  [['top', 10, 4], ['right', 16, 10], ['bottom', 10, 16], ['left', 4, 10]].map(([id, cx, cy]) => s('circle', { cx, cy, r: id === which ? 3.6 : 2.4, fill: id === which ? '#131a16' : 'none', stroke: '#131a16', 'stroke-width': 1.3 }))));

/** app: { mode() -> 'walk' | 'menu' | 'game', scope() -> element, act(name), player() -> player or null, speed() -> look speed, rumble() -> how hard it shakes, 0 to 1, changed(using) }. */
export function createGamepad(app) {
  let was = [];
  let using = false;
  let held = null; // the one being played with
  const rumble = createRumble({ pad: () => held, level: app.rumble });
  let heading = null; // the way the highlight is being pushed, and when it moves again
  let again = 0;
  let last = null; // where the highlight was, for when what it was on goes away

  function use(on) {
    if (using === on) return;
    using = on;
    document.body.classList.toggle('using-pad', on);
    app.changed(on);
  }
  addEventListener('keydown', () => use(false));
  addEventListener('pointerdown', () => use(false));

  // A closed section still gives sizes for what is in it, so ask whether it is really drawn.
  const seen = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden' && !el.closest('details:not([open]) > :not(summary)'); };
  const choices = () => [...app.scope().querySelectorAll(PICKABLE)].filter((el) => !el.disabled && el.type !== 'hidden' && !el.closest('[inert]') && seen(el));
  function focus(el) {
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    last = el.getBoundingClientRect();
  }
  const current = () => { const el = document.activeElement; return el && el !== document.body && app.scope().contains(el) && el.matches(PICKABLE) && seen(el) ? el : null; };
  /** The highlight, put somewhere sensible if there isn't one. */
  function settle() {
    const all = choices();
    if (!all.length) return null;
    const near = last && all.map((el) => { const r = el.getBoundingClientRect(); return Math.hypot(r.left - last.left, r.top - last.top); });
    const el = near && Math.min(...near) < 160 ? all[near.indexOf(Math.min(...near))]
      : all.find((x) => x.matches('[data-main], .primary')) ?? all.find((x) => !x.closest('.shell-head')) ?? all[0];
    focus(el);
    return el;
  }
  function move(dir) {
    const el = current();
    if (!el) { settle(); return; }
    const step = { left: -1, right: 1 }[dir];
    if (step && el.type === 'range') {
      for (let i = 0; i < Math.max(1, Math.round((el.max - el.min) / el.step / 20)); i++) if (step > 0) el.stepUp(); else el.stepDown();
      for (const kind of ['input', 'change']) el.dispatchEvent(new Event(kind, { bubbles: true }));
      return;
    }
    if (step && el.matches('select')) {
      const to = Math.min(el.options.length - 1, Math.max(0, el.selectedIndex + step));
      if (to !== el.selectedIndex) { el.selectedIndex = to; el.dispatchEvent(new Event('change', { bubbles: true })); }
      return;
    }
    const all = choices().filter((x) => x !== el && !x.contains(el) && !el.contains(x));
    const next = nextBox(el.getBoundingClientRect(), all.map((x) => x.getBoundingClientRect()), dir);
    if (next >= 0) focus(all[next]);
  }
  function pick() {
    const el = current() ?? settle();
    if (!el || el.matches('select, textarea, input[type="range"], input[type="text"], input:not([type])')) return;
    last = el.getBoundingClientRect();
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  }
  function scroll(by) {
    const scope = app.scope();
    const can = (el) => el.scrollHeight > el.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(el).overflowY);
    let el = current();
    while (el && el !== scope && !can(el)) el = el.parentElement;
    if (!el || !can(el)) el = [scope, ...scope.querySelectorAll('.shell-body, #panel, .page, div, section')].find(can) ?? document.scrollingElement;
    el.scrollTop += by;
  }

  /** Once a frame. dt in seconds. */
  function frame(now, dt) {
    let pads = [];
    try { pads = [...navigator.getGamepads?.() ?? []].filter((p) => p?.connected && p.mapping === 'standard'); } catch { /* Not allowed here. */ }
    const player = app.player();
    // With more than one plugged in, whichever is being pressed.
    const pad = pads.find((p) => p.buttons.some((b) => b.pressed) || Math.hypot(p.axes[0], p.axes[1]) > 0.5) ?? pads[0];
    held = pad ?? null;
    if (!pad || document.hidden) { was = []; heading = null; if (player) player.pad = null; return; }
    const down = pad.buttons.map((b) => b.pressed || b.value > 0.5);
    const hit = (id) => down[B[id]] && !was[B[id]];
    const pressed = down.some((on, i) => on && !was[i]);
    const left = stick(pad.axes[0], pad.axes[1]);
    const right = stick(pad.axes[2], pad.axes[3]);
    if (pressed || left.size > 0.5 || right.size > 0.5) use(true);
    if (pressed) dispatchEvent(new Event('padpress')); // the sound may be waiting for a sign of life

    const mode = app.mode();
    if (player) player.pad = mode === 'walk' ? { x: left.x, y: left.y, turn: right.x * right.size * app.speed(), tilt: right.y * right.size * app.speed(), run: down[B.triggerL] || down[B.stickL] } : null;
    if (mode === 'walk') {
      heading = null;
      for (const [id, name] of [['bottom', 'use'], ['left', 'more'], ['right', 'drop'], ['top', 'fiddler'], ['select', 'pause'], ['start', 'menu'], ['shoulderL', 'slower'], ['shoulderR', 'faster'], ['up', 'news'], ['down', 'phone']]) if (hit(id)) { app.act(name); break; }
    } else {
      const lean = left.size > 0.5 ? (Math.abs(left.x) > Math.abs(left.y) ? (left.x > 0 ? 'right' : 'left') : left.y > 0 ? 'down' : 'up') : null;
      const dir = down[B.up] ? 'up' : down[B.down] ? 'down' : down[B.west] ? 'left' : down[B.east] ? 'right' : lean;
      if (dir !== heading) { heading = dir; again = now + 380; if (dir) { if (mode === 'game') app.act(dir); else move(dir); } }
      else if (dir && now >= again) { again = now + 110; if (mode === 'game') app.act(dir); else move(dir); }
      if (right.size && mode === 'menu') scroll(right.y * right.size * 1100 * dt);
      if (hit('bottom')) { if (mode === 'game') app.act('ok'); else pick(); }
      else if (hit('right')) app.act('back');
      else if (hit('start')) app.act('start');
      else if (hit('select')) app.act('pause');
      else if (hit('shoulderL')) app.act('previous');
      else if (hit('shoulderR')) app.act('next');
    }
    was = down;
  }
  return {
    frame, using: () => using,
    /** Only for somebody who is holding it. */
    rumble: (feeling) => using && !document.hidden && rumble(feeling),
  };
}
