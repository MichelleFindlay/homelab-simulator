// Services, laid out by the machine they are on. Drag them about, or pick several and put them somewhere. Nothing moves until you say so.
import { h, button, bar } from './dom.js';
import { gigabytes, trimNumber, STATUS, deviceStatus } from './format.js';
import { services } from '../engine/content.js';
import { CATEGORIES } from '../data/services.js';
import { deviceNames, emptyPlan, heldUp, hoursFor, layoutOf, tidyPlan, whyNotLand, whyNotLift, whyNotMigrate } from '../engine/migrate.js';
import { badge, facts, status } from './panels.js';

const WORDS = {
  host: { tab: 'By computer', size: 'Memory', what: 'computer', intro: 'What runs where. Drag a service to another computer, or pick a few and put them there together.' },
  vol: { tab: 'By disk', size: 'Disk', what: 'disk', intro: 'What is stored where. Drag a service\'s data to another disk, or pick a few and put them there together.' },
};
/** The cluster runs things as one machine, and the pool stores them as one disk, so each has one lane. */
const GROUP = -1;
const membersOf = (state, kind) => { const all = kind === 'host' ? state.nodes : state.pool.disks; return all.length > 1 ? all : []; };
const groupName = (kind) => (kind === 'host' ? 'The cluster' : 'The storage pool');
/** The device a service would really go to: itself, or whichever part of the group has most room. Null when none has. */
function placeFor(state, kind, plan, id, uid) {
  if (uid !== GROUP) return uid;
  const members = membersOf(state, kind);
  if (members.includes(state.services[id][kind])) return state.services[id][kind];
  if (members.includes(plan[id])) return plan[id];
  const def = services.get(id);
  const full = (x) => (kind === 'host' ? (x.cpu + def.cpu) / x.def.cpu : x.used / x.size);
  return layoutOf(state, kind, plan).filter((x) => members.includes(x.uid) && !whyNotLand(state, kind, id, x.uid) && x.used + sizeOf(def, kind) <= x.size).sort((a, b) => full(a) - full(b))[0]?.uid ?? null;
}
const whyNotPlace = (state, kind, plan, id, uid) => {
  const to = placeFor(state, kind, plan, id, uid);
  if (to === null) return `${groupName(kind)} has no room for ${services.get(id).name}`;
  return to === state.services[id][kind] ? null : whyNotLand(state, kind, id, to);
};
/** The lanes to draw: the group first, then everything that is still on its own. */
function lanesOf(state, d, kind, plan) {
  const members = membersOf(state, kind);
  const names = deviceNames(state);
  const all = layoutOf(state, kind, plan).map((x) => ({ ...x, name: names.get(x.uid), cores: x.def.cpu, mark: deviceStatus(state, d, x.item) }));
  const inside = all.filter((x) => members.includes(x.uid));
  if (!inside.length) return all;
  const sum = (key) => inside.reduce((n, x) => n + (x[key] ?? 0), 0);
  const ok = kind === 'host' ? d.cluster.ok : d.pool.ok;
  const group = { uid: GROUP, name: groupName(kind), ids: inside.flatMap((x) => x.ids), size: sum('size'), used: sum('used'), over: sum('over'), cpu: sum('cpu'), cores: sum('cores'), copies: sum('copies'), parts: inside.length,
    def: { gpu: inside.some((x) => x.def.gpu), redundant: ok }, mark: [ok ? { glyph: '●', level: 'ok' } : { glyph: '▲', level: 'warn' }, ok ? 'Working' : 'Too few of it here'] };
  return [group, ...all.filter((x) => !members.includes(x.uid))];
}
const many = (n) => `${n} ${n === 1 ? 'service' : 'services'}`;
const gb = (n) => gigabytes(Math.round(n * 10) / 10);
const sizeOf = (def, kind) => (kind === 'host' ? def.ram : def.gb);
const hue = (def) => (Object.keys(CATEGORIES).indexOf(def.cat) * 137) % 360;

/** The buttons that choose between the list and the two ways of laying it out. */
/** 1 hour, or 1 to 3 hours if only some of it is on the fibre. */
const offFor = (state, kind, plan) => {
  const hours = Object.entries(plan).map(([id, uid]) => hoursFor(state, kind, id, uid));
  const [low, high] = [Math.min(...hours), Math.max(...hours)];
  return `${low === high ? high : `${low} to ${high}`} ${high === 1 ? 'hour' : 'hours'}`;
};

export const layoutSwitch = (ui) => h('div', { class: 'chips', role: 'group', 'aria-label': 'Show services', 'data-key': 'layouts' },
  [['', 'List'], ['host', WORDS.host.tab], ['vol', WORDS.vol.tab]].map(([id, label]) => button(label, 'layout', { arg: id, small: true, attrs: { 'data-key': `v${id}`, 'aria-pressed': String((ui.layout ?? '') === id) } })));

function chip(state, d, ui, kind, plan, names, id) {
  const def = services.get(id);
  const why = whyNotLift(state, kind, id);
  const home = state.services[id][kind];
  const from = id in plan ? (membersOf(state, kind).includes(home) ? groupName(kind).toLowerCase() : names.get(home)) : null;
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
  const { name } = x;
  const over = ui.drag?.over === x.uid;
  const refuse = over ? ui.drag.ids.map((id) => whyNotPlace(state, kind, plan, id, x.uid)).find(Boolean) : null;
  const scale = Math.max(x.size, x.used);
  const part = (gbs) => `width:${((gbs / scale) * 100).toFixed(2)}%`;
  const note = x.over ? ` ✕ ${gb(x.over)} too much` : '';
  return h('section', { class: `card lane ${over ? (refuse ? 'refuse' : 'over') : ''} ${x.over ? 'full' : ''}`, 'data-key': `m${x.uid}`, 'data-lane': x.uid, 'aria-label': name },
    h('div', { class: 'lane-head' }, h('h4', {}, name), status(...[x.mark].flat())),
    h('div', { class: `bar ${x.over ? 'bad' : 'ok'}` },
      h('div', { class: 'bar-text' }, h('span', {}, words.size), h('span', { class: 'num' }, `${gb(x.used)} of ${gb(x.size)}${note}`)),
      h('div', { class: 'pieces', 'aria-hidden': 'true' }, x.ids.map((id) => h('i', { 'data-key': id, class: id in plan ? 'planned' : '', style: `${part(sizeOf(services.get(id), kind))};--hue:${hue(services.get(id))}`, title: services.get(id).name })),
        x.copies > 0 ? h('i', { 'data-key': 'copies', class: 'copies', style: part(x.copies), title: 'Second copies' }) : null)),
    kind === 'host' ? bar('Processor', x.cpu, x.cores, `${trimNumber(x.cpu)} of ${x.cores}`) : null,
    facts(kind === 'host' && x.def.gpu && 'Has a GPU', x.parts && `${x.parts} ${WORDS[kind].what}s, sharing it out between them`, kind === 'vol' && x.def.redundant && 'Survives one dead disk', x.copies > 0 && `${gb(x.copies)} of second copies`),
    x.ids.length ? h('ul', { class: 'svcs' }, x.ids.map((id) => chip(state, d, ui, kind, plan, names, id)))
      : h('p', { class: 'empty svcs' }, refuse ?? 'Nothing here. Enjoy it while it lasts.'),
    h('div', { class: 'row lane-foot' },
      ui.picks.length ? button(`Put ${ui.picks.length} here`, 'putHere', { arg: x.uid, small: true, kind: 'primary', why: ui.picks.map((id) => whyNotPlace(state, kind, plan, id, x.uid)).find(Boolean) ?? null, attrs: { 'data-key': 'put', 'aria-label': `Put ${many(ui.picks.length)} on ${name}` } }) : null,
      button('Pick all', 'pickLane', { arg: x.uid, small: true, why: x.ids.length ? null : 'Nothing here to pick', attrs: { 'data-key': 'all', 'aria-label': `Pick everything on ${name}` } }),
      x.uid === GROUP ? null : button('Empty it', 'emptyLane', { arg: x.uid, small: true, why: x.ids.length ? null : 'It is empty already', attrs: { 'data-key': 'empty', 'aria-label': `Empty ${name}, spreading its services over the others` } })));
}

export function migratePage(state, d, ui) {
  const kind = ui.layout;
  const words = WORDS[kind];
  ui.plan = tidyPlan(state, kind, ui.plan);
  ui.picks = ui.picks.filter((id) => !whyNotLift(state, kind, id));
  const { plan } = ui;
  const names = deviceNames(state);
  const lanes = lanesOf(state, d, kind, plan);
  const moving = Object.keys(plan);
  const waiting = heldUp(state, moving);
  const why = moving.length ? whyNotMigrate(state, kind, plan) : `Put something on another ${words.what} first`;
  const seen = [...moving, ...waiting].some((id) => services.get(id).household);
  return [
    h('div', { class: 'site-head' }, h('div', {}, h('h2', {}, 'Move services'), h('p', { class: 'dim' }, words.intro)), layoutSwitch(ui)),
    lanes.length < 2 ? h('p', { class: 'empty', 'data-key': 'one' }, `You have ${lanes.length ? 'one' : 'no'} ${words.what}. There is nowhere to move anything, which does keep things simple.`) : null,
    // A NAS is storage. A computer only happens to have a disk in it. They do not belong in one row.
    (kind === 'vol' ? [['Storage', lanes.filter((x) => !x.cores || x.def.kind === 'storage' || x.uid === GROUP)], ['Disks inside computers', lanes.filter((x) => x.cores && x.def.kind !== 'storage' && x.uid !== GROUP)]] : [[null, lanes]])
      .filter(([, list]) => list.length).map(([title, list]) => [title ? h('h3', { 'data-key': `h-${title}` }, title) : null,
        h('div', { class: 'lanes', 'data-key': `lanes-${kind}-${title}` }, list.map((x) => lane(state, d, ui, kind, plan, names, x)))]),
    h('div', { class: `card plan ${moving.length || ui.picks.length ? '' : 'idle'}`, 'data-key': 'plan', role: 'group', 'aria-label': 'The plan' },
      h('div', {}, h('b', {}, moving.length ? `${many(moving.length)} to move` : 'Nothing planned'),
        h('p', { class: 'dim' }, moving.length ? [`Off for ${offFor(state, kind, plan)} while ${moving.length === 1 ? 'it moves' : 'they move'}.`, waiting.length ? ` ${many(waiting.length)} will wait for ${moving.length === 1 ? 'it' : 'them'}: ${waiting.slice(0, 3).map((id) => services.get(id).name).join(', ')}${waiting.length > 3 ? ` and ${waiting.length - 3} more` : ''}.` : '', seen ? ' The household will notice.' : '']
          : ui.picks.length ? `${many(ui.picks.length)} picked. Choose where to put ${ui.picks.length === 1 ? 'it' : 'them'}.` : 'Nothing moves until you press the button.'),
        moving.length && why ? h('p', { class: 'why' }, `▲ ${why}`) : null),
      h('div', { class: 'row' },
        button(moving.length ? `Move ${many(moving.length)}` : 'Move', 'runPlan', { why, kind: why ? '' : 'primary', attrs: { 'data-key': 'go' } }),
        button('Start again', 'undoPlan', { why: moving.length || ui.picks.length ? null : 'There is nothing to undo', attrs: { 'data-key': 'undo' } }))),
  ];
}

/** Everything the page can do, including being dragged about. */
export function migrateActions({ ui, game, latest, draw, toast, run, browse }) {
  const clear = () => { ui.plan = {}; ui.picks = []; };
  /** Returns whether they were allowed to go there. */
  function place(ids, uid) {
    const kind = ui.layout;
    let plan = { ...ui.plan };
    for (const id of ids) {
      const why = whyNotLift(game.state, kind, id) ?? whyNotPlace(game.state, kind, plan, id, uid);
      if (why) { toast(`${why}.`, 'warn'); return false; }
      plan = { ...plan, [id]: placeFor(game.state, kind, plan, id, uid) };
    }
    ui.plan = tidyPlan(game.state, kind, plan);
    ui.picks = ui.picks.filter((id) => !ids.includes(id));
    return true;
  }
  const laneOf = (uid) => lanesOf(game.state, latest(), ui.layout, ui.plan).find((x) => x.uid === Number(uid));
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
