// Services, laid out by the machine they are on. Drag them about, or pick several and put them somewhere. Nothing moves until you say so.
import { h, button, bar } from './dom.js';
import { gigabytes, trimNumber, STATUS, deviceStatus } from './format.js';
import { services } from '../engine/content.js';
import { CATEGORIES } from '../data/services.js';
import { KINDS, deviceNames, emptyPlan, heldUp, layoutOf, tidyPlan, whyNotLand, whyNotLift, whyNotMigrate } from '../engine/migrate.js';
import { badge, facts, status } from './panels.js';

const WORDS = {
  host: { tab: 'By computer', size: 'Memory', what: 'computer', intro: 'What runs where. Drag a service to another computer, or pick a few and put them there together.' },
  vol: { tab: 'By disk', size: 'Disk', what: 'disk', intro: 'What is stored where. Drag a service\'s data to another disk, or pick a few and put them there together.' },
};
const many = (n) => `${n} ${n === 1 ? 'service' : 'services'}`;
const gb = (n) => gigabytes(Math.round(n * 10) / 10);
const sizeOf = (def, kind) => (kind === 'host' ? def.ram : def.gb);
const hue = (def) => (Object.keys(CATEGORIES).indexOf(def.cat) * 137) % 360;

/** The buttons that choose between the list and the two ways of laying it out. */
export const layoutSwitch = (ui) => h('div', { class: 'chips', role: 'group', 'aria-label': 'Show services', 'data-key': 'layouts' },
  [['', 'List'], ['host', WORDS.host.tab], ['vol', WORDS.vol.tab]].map(([id, label]) => button(label, 'layout', { arg: id, small: true, attrs: { 'data-key': `v${id}`, 'aria-pressed': String((ui.layout ?? '') === id) } })));

function chip(state, d, ui, kind, plan, names, id) {
  const def = services.get(id);
  const why = whyNotLift(state, kind, id);
  const from = id in plan ? names.get(state.services[id][kind]) : null;
  const picked = ui.picks.includes(id);
  const s = STATUS[d.services[id].status];
  return h('li', { 'data-key': id }, h('button', {
    type: 'button', class: `svc ${from ? 'planned' : ''} ${ui.drag?.ids.includes(id) ? 'lifted' : ''}`, 'data-act': 'pickService', 'data-arg': id, 'data-svc': id,
    'aria-pressed': String(picked), 'aria-disabled': why ? 'true' : null, title: why ?? `${def.name}: ${d.services[id].reason}`,
  }, badge(def), h('span', { class: 'svc-name' }, picked ? '✓ ' : '', def.name, from ? h('small', {}, `from ${from}`) : null),
  h('span', { class: 'num' }, gb(sizeOf(def, kind))), h('span', { class: `status ${s.level}` }, h('span', { 'aria-hidden': 'true' }, s.glyph), h('span', { class: 'sr' }, ` ${s.word}`))));
}

function lane(state, d, ui, kind, plan, names, x) {
  const words = WORDS[kind];
  const name = names.get(x.uid);
  const over = ui.drag?.over === x.uid;
  const refuse = over ? ui.drag.ids.map((id) => whyNotLand(state, kind, id, x.uid)).find(Boolean) : null;
  const scale = Math.max(x.size, x.used);
  const part = (gbs) => `width:${((gbs / scale) * 100).toFixed(2)}%`;
  const note = x.over ? ` ✕ ${gb(x.over)} too much` : '';
  return h('section', { class: `card lane ${over ? (refuse ? 'refuse' : 'over') : ''} ${x.over ? 'full' : ''}`, 'data-key': `m${x.uid}`, 'data-lane': x.uid, 'aria-label': name },
    h('div', { class: 'lane-head' }, h('h4', {}, name), status(deviceStatus(state, d, x.item))),
    h('div', { class: `bar ${x.over ? 'bad' : 'ok'}` },
      h('div', { class: 'bar-text' }, h('span', {}, words.size), h('span', { class: 'num' }, `${gb(x.used)} of ${gb(x.size)}${note}`)),
      h('div', { class: 'pieces', 'aria-hidden': 'true' }, x.ids.map((id) => h('i', { 'data-key': id, class: id in plan ? 'planned' : '', style: `${part(sizeOf(services.get(id), kind))};--hue:${hue(services.get(id))}`, title: services.get(id).name })),
        x.copies > 0 ? h('i', { 'data-key': 'copies', class: 'copies', style: part(x.copies), title: 'Second copies' }) : null)),
    kind === 'host' ? bar('Processor', x.cpu, x.def.cpu, `${trimNumber(x.cpu)} of ${x.def.cpu}`) : null,
    facts(kind === 'host' && x.def.gpu && 'Has a GPU', kind === 'host' && state.nodes.includes(x.uid) && 'In the cluster', kind === 'vol' && x.def.redundant && 'Survives one dead disk', x.copies > 0 && `${gb(x.copies)} of second copies`),
    x.ids.length ? h('ul', { class: 'svcs' }, x.ids.map((id) => chip(state, d, ui, kind, plan, names, id)))
      : h('p', { class: 'empty svcs' }, refuse ?? 'Nothing here. Enjoy it while it lasts.'),
    h('div', { class: 'row lane-foot' },
      ui.picks.length ? button(`Put ${ui.picks.length} here`, 'putHere', { arg: x.uid, small: true, kind: 'primary', why: ui.picks.map((id) => whyNotLand(state, kind, id, x.uid)).find(Boolean) ?? null, attrs: { 'data-key': 'put', 'aria-label': `Put ${many(ui.picks.length)} on ${name}` } }) : null,
      button('Pick all', 'pickLane', { arg: x.uid, small: true, why: x.ids.length ? null : 'Nothing here to pick', attrs: { 'data-key': 'all', 'aria-label': `Pick everything on ${name}` } }),
      button('Empty it', 'emptyLane', { arg: x.uid, small: true, why: x.ids.length ? null : 'It is empty already', attrs: { 'data-key': 'empty', 'aria-label': `Empty ${name}, spreading its services over the others` } })));
}

export function migratePage(state, d, ui) {
  const kind = ui.layout;
  const words = WORDS[kind];
  ui.plan = tidyPlan(state, kind, ui.plan);
  ui.picks = ui.picks.filter((id) => !whyNotLift(state, kind, id));
  const { plan } = ui;
  const names = deviceNames(state);
  const lanes = layoutOf(state, kind, plan);
  const moving = Object.keys(plan);
  const waiting = heldUp(state, moving);
  const why = moving.length ? whyNotMigrate(state, kind, plan) : `Put something on another ${words.what} first`;
  const seen = [...moving, ...waiting].some((id) => services.get(id).household);
  return [
    h('div', { class: 'site-head' }, h('div', {}, h('h2', {}, 'Move services'), h('p', { class: 'dim' }, words.intro)), layoutSwitch(ui)),
    lanes.length < 2 ? h('p', { class: 'empty', 'data-key': 'one' }, `You have ${lanes.length ? 'one' : 'no'} ${words.what}. There is nowhere to move anything, which does keep things simple.`) : null,
    h('div', { class: 'lanes', 'data-key': `lanes-${kind}` }, lanes.map((x) => lane(state, d, ui, kind, plan, names, x))),
    h('div', { class: `card plan ${moving.length || ui.picks.length ? '' : 'idle'}`, 'data-key': 'plan', role: 'group', 'aria-label': 'The plan' },
      h('div', {}, h('b', {}, moving.length ? `${many(moving.length)} to move` : 'Nothing planned'),
        h('p', { class: 'dim' }, moving.length ? [`Off for ${KINDS[kind].hours} hours while ${moving.length === 1 ? 'it moves' : 'they move'}.`, waiting.length ? ` ${many(waiting.length)} will wait for ${moving.length === 1 ? 'it' : 'them'}: ${waiting.slice(0, 3).map((id) => services.get(id).name).join(', ')}${waiting.length > 3 ? ` and ${waiting.length - 3} more` : ''}.` : '', seen ? ' The household will notice.' : '']
          : ui.picks.length ? `${many(ui.picks.length)} picked. Choose where to put ${ui.picks.length === 1 ? 'it' : 'them'}.` : 'Nothing moves until you press the button.'),
        moving.length && why ? h('p', { class: 'why' }, `▲ ${why}`) : null),
      h('div', { class: 'row' },
        button(moving.length ? `Move ${many(moving.length)}` : 'Move', 'runPlan', { why, kind: why ? '' : 'primary', attrs: { 'data-key': 'go' } }),
        button('Start again', 'undoPlan', { why: moving.length || ui.picks.length ? null : 'There is nothing to undo', attrs: { 'data-key': 'undo' } }))),
  ];
}

/** Everything the page can do, including being dragged about. */
export function migrateActions({ ui, game, draw, toast, run, browse }) {
  const clear = () => { ui.plan = {}; ui.picks = []; };
  /** Returns whether they were allowed to go there. */
  function place(ids, uid) {
    const kind = ui.layout;
    const why = ids.map((id) => whyNotLift(game.state, kind, id) ?? (game.state.services[id][kind] === uid ? null : whyNotLand(game.state, kind, id, uid))).find(Boolean);
    if (why) { toast(`${why}.`, 'warn'); return false; }
    ui.plan = tidyPlan(game.state, kind, { ...ui.plan, ...Object.fromEntries(ids.map((id) => [id, uid])) });
    ui.picks = ui.picks.filter((id) => !ids.includes(id));
    return true;
  }
  const laneOf = (uid) => layoutOf(game.state, ui.layout, ui.plan).find((x) => x.uid === Number(uid));
  wireDrag({ ui, draw, toast, place, whyNot: (id) => whyNotLift(game.state, ui.layout, id) });
  return {
    layout: (kind) => { if ((ui.layout ?? '') !== kind) clear(); browse({ tab: 'services', layout: kind || null }); },
    pickService: (id) => { ui.picks = ui.picks.includes(id) ? ui.picks.filter((x) => x !== id) : [...ui.picks, id]; draw(); },
    pickLane: (uid) => {
      const ids = laneOf(uid).ids.filter((id) => !whyNotLift(game.state, ui.layout, id));
      ui.picks = ids.every((id) => ui.picks.includes(id)) ? ui.picks.filter((id) => !ids.includes(id)) : [...new Set([...ui.picks, ...ids])];
      draw();
    },
    putHere: (uid) => {
      const [first] = ui.picks;
      if (!place(ui.picks, Number(uid))) return;
      draw();
      document.querySelector(`[data-svc="${first}"]`)?.focus({ preventScroll: true });
    },
    emptyLane: (uid) => {
      const { plan, left } = emptyPlan(game.state, ui.layout, ui.plan, Number(uid));
      ui.plan = plan;
      ui.picks = [];
      draw();
      if (left.length) toast(`${many(left.length)} had nowhere else to go.`, 'warn');
    },
    undoPlan: () => { clear(); draw(); },
    runPlan: () => { if (run(game.do('migrate', ui.layout, ui.plan))) { clear(); draw(); } },
  };
}

const EDGE = 70; // px from the top or bottom where the page starts to scroll by itself
function wireDrag({ ui, draw, toast, place, whyNot }) {
  let held = null; // { id, x, y, started, ghost }
  let swallow = false; // the click that ends a drag is not a click
  const laneAt = (x, y) => Number(document.elementFromPoint(x, y)?.closest('[data-lane]')?.dataset.lane) || null;

  function drop(finish) {
    if (!held) return;
    const { started, ghost } = held;
    held = null;
    ghost?.remove();
    document.body.classList.remove('dragging');
    const drag = ui.drag;
    ui.drag = null;
    if (!started) return;
    swallow = true;
    setTimeout(() => { swallow = false; });
    if (finish && drag.over !== null) place(drag.ids, drag.over);
    draw();
  }
  function begin() {
    const why = whyNot(held.id);
    if (why) { toast(`${why}.`, 'warn'); held = null; return; }
    held.started = true;
    const ids = ui.picks.includes(held.id) ? [...ui.picks] : [held.id];
    ui.drag = { ids, over: null };
    held.ghost = h('div', { class: 'svc ghost site-services', 'aria-hidden': 'true' }, badge(services.get(held.id)), h('span', { class: 'svc-name' }, services.get(held.id).name, ids.length > 1 ? h('small', {}, `and ${ids.length - 1} more`) : null));
    document.body.append(held.ghost);
    document.body.classList.add('dragging');
    requestAnimationFrame(creep);
    draw();
  }
  function hover() {
    const over = laneAt(held.x, held.y);
    held.ghost.style.transform = `translate(${held.x + 10}px, ${held.y + 8}px)`;
    if (over !== ui.drag.over) { ui.drag.over = over; draw(); }
  }
  /** Scrolls while something is held near the top or bottom. */
  function creep() {
    if (!held?.started) return;
    if (!ui.layout || !document.querySelector('.lanes')) { drop(false); return; }
    const panel = document.getElementById('panel');
    const own = panel.scrollHeight > panel.clientHeight + 1 && getComputedStyle(panel).overflowY !== 'visible';
    const box = own ? panel.getBoundingClientRect() : { top: 0, bottom: innerHeight };
    const by = held.y < box.top + EDGE ? -9 : held.y > box.bottom - EDGE ? 9 : 0;
    if (by) { (own ? panel : window).scrollBy(0, by); hover(); }
    requestAnimationFrame(creep);
  }

  document.addEventListener('pointerdown', (event) => {
    const node = event.target.closest?.('[data-svc]');
    if (!node || event.button !== 0 || !event.isPrimary) return;
    // A finger on the name scrolls the page. A finger on the coloured square drags.
    if (event.pointerType === 'touch' && !event.target.closest('.app-badge')) return;
    held = { id: node.dataset.svc, x: event.clientX, y: event.clientY, x0: event.clientX, y0: event.clientY, pointer: event.pointerId, started: false };
  });
  document.addEventListener('pointermove', (event) => {
    if (!held || event.pointerId !== held.pointer) return;
    held.x = event.clientX;
    held.y = event.clientY;
    if (!held.started && Math.hypot(held.x - held.x0, held.y - held.y0) > 6) begin();
    if (held?.started) hover();
  });
  document.addEventListener('pointerup', (event) => { if (event.pointerId === held?.pointer) drop(true); });
  document.addEventListener('pointercancel', (event) => { if (event.pointerId === held?.pointer) drop(false); });
  addEventListener('blur', () => drop(false));
  document.addEventListener('click', (event) => { if (swallow) { swallow = false; event.stopPropagation(); event.preventDefault(); } }, true);
  // While something is in your hand, Esc puts it back, and no other key does anything.
  document.addEventListener('keydown', (event) => {
    if (!held?.started) return;
    event.stopImmediatePropagation();
    event.preventDefault();
    if (event.key === 'Escape') drop(false);
  }, true);
}
