// Draws the garage and the lab in it. Positions come from the engine's own packing, so a full shelf is really full.
import { h, s } from './dom.js';
import { hardware, nameOf, services } from '../engine/content.js';
import { ROUTER_U } from '../engine/shelf.js';
import { deviceStatus, batteryText } from './format.js';

export const CELL = 36;
const ROW = 104;
const LEFT = 84;
const TOP = 26;
const SCALE = 0.9; // lab units to garage picture units
export const UNIT = 17; // height of one rack unit
export const BAY = 208; // width of the rack
export const CABLES = ['#e0b13e', '#5fa8d8', '#d9705f', '#7dbb86', '#b495d6', '#d5d0c0'];

export const FIBRE = '#35c4c0'; // the colour everybody agreed on

const rect = (x, y, w, height, attrs = {}) => s('rect', { x, y, width: w, height, ...attrs });
const vents = (x, y, count, gap = 5, length = 14) => Array.from({ length: count }, (_, i) => rect(x + i * gap, y, 2, length, { fill: '#0008', rx: 1 }));

/** A disk in its caddy, with a handle, a light and a sticker. Or the hole where one would go. */
const disk = (x, y, w, height, i, empty = false) => {
  const hole = rect(x, y, w, height, { fill: '#0d1012', stroke: '#6f797f', 'stroke-width': 0.6 });
  if (empty) return hole;
  return [hole, rect(x + 1, y + 1, w - 2, height - 2, { rx: 0.6, fill: '#465057' }),
    rect(x + 2, y + 2, w * 0.42, Math.max(2, height * 0.32), { fill: ['#d5d0c0', '#c9d6de', '#d8c9a4'][i % 3] }),
    rect(x + 2, y + height - 2.6, w * 0.5, 0.9, { fill: '#15191b' }),
    rect(x + w - 5, y + 1.8, 2.4, height - 3.6, { rx: 0.6, fill: ['#5fa8d8', '#d9705f'][Number(i % 5 === 3)] }),
    rect(x + w - 7.6, y + height - 3, 1.5, 1.5, { fill: i % 4 === 2 ? '#f5c04e' : '#7ddc96' })];
};

// Each drawing gets the space it has (width) and returns [height, nodes]. Origin is the bottom left.
export const ART = {
  pi: (w) => [26, [
    rect(2, -20, w - 4, 16, { rx: 3, fill: '#2f7d4f', stroke: '#17442a' }),
    rect(8, -17, 14, 9, { fill: '#1b1f1d' }), rect(26, -16, 8, 5, { fill: '#c9ccc4' }), rect(38, -17, 9, 9, { fill: '#8e958f' }),
    rect(6, -4, 5, 4, { fill: '#777' }), rect(w - 12, -4, 5, 4, { fill: '#777' }),
  ]],
  sd: (w) => [28, [
    s('path', { d: `M7 0V-20l6-6h${w - 21}v26z`, fill: '#3c4650', stroke: '#1c2227' }),
    [0, 1, 2].map((i) => rect(13 + i * 5, -23, 3, 6, { fill: '#d9b64c' })),
  ]],
  minipc: (w) => [36, [
    rect(3, -32, w - 6, 30, { rx: 4, fill: '#3a4148', stroke: '#1d2226' }), vents(12, -25, 9),
    rect(w - 34, -12, 16, 4, { fill: '#cfd3c8', rx: 1 }),
  ]],
  tower: (w) => [86, [
    rect(5, -84, w - 10, 84, { rx: 3, fill: '#2f363b', stroke: '#14181b' }),
    rect(15, -74, w - 30, 9, { fill: '#1b2024' }), rect(15, -61, w - 30, 9, { fill: '#1b2024' }),
    s('circle', { cx: w / 2, cy: -26, r: 17, fill: '#1b2024', stroke: '#4b555c' }),
    s('path', { class: 'spin', d: `M${w / 2} -40v28M${w / 2 - 14} -26h28`, stroke: '#4b555c', 'stroke-width': 4 }),
  ]],
  server: (w) => [32, [
    rect(2, -30, w - 4, 28, { rx: 2, fill: '#4b5358', stroke: '#1d2226' }),
    Array.from({ length: 8 }, (_, i) => disk(12 + i * 20, -25, 17, 18, i, i === 5)),
  ]],
  nas2: (w) => nas(w, 2),
  nas4: (w) => nas(w, 4),
  usb: (w) => [22, [rect(6, -18, w - 12, 16, { rx: 4, fill: '#23282c', stroke: '#59636a' }), rect(14, -8, 18, 2, { fill: '#59636a' })]],
  switch: (w) => [20, [rect(3, -16, w - 6, 15, { rx: 2, fill: '#31558a', stroke: '#17294a' }), ports(9, -9, 5)]],
  switch16: (w) => [26, [rect(3, -23, w - 6, 22, { rx: 2, fill: '#31558a', stroke: '#17294a' }), ports(10, -18, 8), ports(10, -9, 8)]],
  fan: (w) => [62, [
    rect(w / 2 - 14, -4, 28, 4, { fill: '#59636a', rx: 1 }), rect(w / 2 - 2, -14, 4, 12, { fill: '#59636a' }),
    s('circle', { cx: w / 2, cy: -36, r: 24, fill: '#1b2024', stroke: '#8a949a', 'stroke-width': 2 }),
    s('path', { class: 'spin', d: `M${w / 2} -36q14 -16 0 -20q-14 4 0 20q14 16 0 20q-14 -4 0 -20`, fill: '#8a949a' }),
  ]],
};
const ports = (x, y, count) => Array.from({ length: count }, (_, i) => [rect(x + i * 11, y, 8, 6, { fill: '#0b1017', stroke: '#8fa6c4', 'stroke-width': 0.4 }),
  i % 4 !== 3 && [rect(x + i * 11 + 1.5, y + 1.2, 5, 4.4, { rx: 0.5, fill: CABLES[(i + count) % CABLES.length] }), rect(x + i * 11 + 2.6, y + 1.2, 2.8, 1.3, { fill: '#eef2ea' })]]);
const bays = (w, u, colour, nodes) => [u * UNIT, [rect(0, -u * UNIT + 1, w, u * UNIT - 2, { rx: 1.5, fill: colour, stroke: '#0c0f11' }), rect(0, -u * UNIT + 1, 7, u * UNIT - 2, { fill: '#8a949a' }), rect(w - 7, -u * UNIT + 1, 7, u * UNIT - 2, { fill: '#8a949a' }), nodes]];
Object.assign(ART, {
  r1u: (w) => bays(w, 1, '#3f474c', [Array.from({ length: 4 }, (_, i) => disk(12 + i * 23, -13, 20, 9, i)), vents(108, -13, 8, 5, 9)]),
  r2u: (w) => bays(w, 2, '#3f474c', Array.from({ length: 12 }, (_, i) => disk(12 + (i % 4) * 27, -30 + Math.floor(i / 4) * 9.4, 25, 7.8, i, i === 10))),
  gpu4u: (w) => bays(w, 4, '#23282b', [[42, 106].map((cx) => [s('circle', { cx, cy: -34, r: 25, fill: '#101315', stroke: '#6f797f' }), s('path', { class: 'spin', d: `M${cx} -34q15 -16 0 -21q-15 5 0 21q15 16 0 21q-15 -5 0 -21`, fill: '#566068' })]), rect(142, -58, 4, 48, { fill: '#8fd0a4' })]),
  switch24: (w) => bays(w, 1, '#31558a', [ports(14, -14, 12), ports(14, -7, 12)]),
  poe24: (w) => bays(w, 1, '#3d4a63', [ports(14, -14, 12), ports(14, -7, 12), rect(152, -13, 14, 9, { rx: 1, fill: '#0b1017', stroke: '#8d9793', 'stroke-width': 0.5 }), s('path', { d: 'M160 -12.500l-4 5h3l-1.500 4 4-5h-3z', fill: '#f5c04e' })]),
  poe8: (w) => [22, [rect(3, -18, w - 6, 17, { rx: 2, fill: '#3d4a63', stroke: '#17294a' }), ports(9, -10, 7), s('path', { d: `M${w - 13} -16l-4 6h3l-1.500 5 5-6.500h-3.200z`, fill: '#f5c04e' })]],
  switch10g: (w) => bays(w, 1, '#20262a', [Array.from({ length: 8 }, (_, i) => [rect(14 + i * 17, -12.5, 13, 8, { fill: '#0b0e10', stroke: '#9aa6ab', 'stroke-width': 0.6 }), rect(16 + i * 17, -10.8, 9, 4.6, { fill: i % 4 === 3 ? '#2b3236' : FIBRE }), rect(14 + i * 17, -15, 4, 1.4, { fill: i % 4 === 3 ? '#59636a' : '#7ddc96' })]),
    s('text', { x: 172, y: -5.5, fill: '#aeb6ae', style: 'font:700 8px monospace;text-anchor:middle' }, '10G')]),
  patch: (w) => bays(w, 1, '#16191b', [Array.from({ length: 16 }, (_, i) => [rect(14 + i * 10, -11, 7, 6, { fill: CABLES[i % 5] }), rect(15.5 + i * 10, -9.6, 4, 3.4, { fill: '#0b0e10' }), rect(15 + i * 10, -14.5, 5, 1.8, { fill: '#aeb6ae' })])]),
  timeserver: (w) => bays(w, 1, '#e4e0d2', [rect(13, -14, 58, 11, { rx: 1, fill: '#1c0d08', stroke: '#8d9793', 'stroke-width': 0.6 }), s('text', { x: 42, y: -5.6, class: 'lcd', fill: '#ff9a4d', style: 'fill:#ff9a4d' }, '12:00:00'),
    [80, 91].map((x) => [s('circle', { cx: x, cy: -8.5, r: 3.2, fill: '#c4a24a', stroke: '#6b5a1f', 'stroke-width': 0.6 }), s('circle', { cx: x, cy: -8.5, r: 1, fill: '#1b1f22' })]), rect(102, -11.5, 9, 6.5, { fill: '#0b1017', stroke: '#8d9793', 'stroke-width': 0.5 }), rect(103.5, -10.3, 6, 4.6, { fill: CABLES[1] })]),
  fantray: (w) => bays(w, 1, '#2a3034', [30, 66, 102, 138].map((x) => [rect(x - 14, -13, 28, 9, { fill: '#0d1012', stroke: '#6f797f', 'stroke-width': 0.6 }), [-7, 7].map((k) => [s('circle', { cx: x + k, cy: -8.5, r: 3.7, fill: '#23292d', stroke: '#59636a', 'stroke-width': 0.6 }), s('path', { d: `M${x + k - 3} -8.5h6M${x + k} -11.5v6`, stroke: '#8a949a', 'stroke-width': 0.9 })])])),
  ups: (w) => bays(w, 2, '#1b1f22', [rect(14, -27, 46, 19, { fill: '#26402f', stroke: '#55705f' }), s('text', { x: 37, y: -14, class: 'lcd' }, 'UPS'), vents(76, -26, 12, 6, 18)]),
});
function nas(w, bays) {
  const each = (w - 24) / bays;
  return [64, [
    rect(4, -62, w - 8, 61, { rx: 4, fill: '#24292d', stroke: '#0f1214' }),
    Array.from({ length: bays }, (_, i) => [
      rect(12 + i * each, -54, each - 3, 36, { rx: 2, fill: '#39424a', stroke: '#59636a', 'stroke-width': 0.8 }),
      rect(14 + i * each, -51, each - 7, 11, { rx: 0.6, fill: ['#d5d0c0', '#c9d6de'][i % 2] }), rect(15.5 + i * each, -48.5, (each - 7) * 0.6, 1.4, { fill: '#59636a' }), rect(15.5 + i * each, -45.5, (each - 7) * 0.4, 1.4, { fill: '#59636a' }),
      rect(14 + i * each, -36, each - 7, 1.4, { fill: '#1d2226' }), rect(14 + i * each, -32.5, each - 7, 1.4, { fill: '#1d2226' }),
      rect(14 + i * each, -25, each - 7, 4, { rx: 1, fill: '#aeb6ae' }), rect(14 + i * each, -28.5, 2, 2, { fill: '#7ddc96' }),
    ]),
  ]];
}

/** Short leads from the patch panel to the switch, when the two are near each other. In drawing units from the left of the rack.
    placed: things with a def and a y, the middle of each one. down: 1 if y goes down the page, 0 if it goes up. */
export function patchLeads(placed, down = 1) {
  const panel = placed.find((p) => p.def.art === 'patch');
  const hub = panel && placed.filter((p) => p.def.art === 'switch24' && Math.abs(p.y - panel.y) <= UNIT * 4.5).sort((a, b) => Math.abs(a.y - panel.y) - Math.abs(b.y - panel.y))[0];
  if (!hub) return [];
  const drop = down ? 1 : -1;
  return [0, 1, 2, 4, 5, 6, 8, 9, 10].map((i) => ({ x: [17.5 + i * 10, 18 + i * 11], y: [panel.y + 0.6 * drop, hub.y - (i % 2 ? 2.5 : -4.5) * drop], colour: CABLES[(i + 12) % CABLES.length] }));
}

export const LED = { ok: '#7ddc96', warn: '#f5c04e', bad: '#ff8f7a', off: '#59636a', info: '#8cc4ff' };

/** A status light with its own shape: circle, triangle, cross or empty ring. */
function led(x, y, level, uid) {
  const shape = {
    ok: s('circle', { cx: x, cy: y, r: 4, fill: LED.ok }),
    warn: s('path', { d: `M${x} ${y - 6}l6 10h-12z`, fill: LED.warn }),
    bad: s('path', { d: `M${x - 4} ${y - 4}l8 8m0 -8l-8 8`, stroke: LED.bad, 'stroke-width': 3 }),
    off: s('circle', { cx: x, cy: y, r: 3.5, fill: 'none', stroke: LED.off, 'stroke-width': 1.6 }),
  }[level];
  return s('g', { 'data-key': `led-${level}`, class: `led ${level}`, style: `animation-delay:-${(uid * 0.37) % 2}s` },
    s('rect', { x: x - 8, y: y - 8, width: 16, height: 16, rx: 3, fill: '#0b0f0dcc' }), shape);
}

function cable(x1, y1, x2, y2, colour, chaos, key) {
  const sag = 8 + Math.abs(x2 - x1) * 0.07 + chaos * 0.55;
  const midY = Math.max(y1, y2) + sag;
  return s('path', { 'data-key': key, class: 'cable', stroke: colour,
    d: `M${x1} ${y1}C${x1 + (x2 - x1) * 0.2} ${midY} ${x1 + (x2 - x1) * 0.8} ${midY} ${x2} ${y2}` });
}

/** What the shelves are made of, which depends how far you have got. */
function furniture(stage, width, shelfY) {
  const left = LEFT - 8;
  const height = shelfY(stage.rows - 1) + 16;
  const planks = Array.from({ length: stage.rows }, (_, row) => rect(left, shelfY(row), width, 16, { class: 'plank' }));
  if (stage.rows === 1) {
    return [rect(left, shelfY(0) + 16, width, 7, { class: 'shade' }),
      [left + 40, left + width - 50].map((x) => s('path', { class: 'bracket', d: `M${x} ${shelfY(0) + 16}v26M${x} ${shelfY(0) + 40}l22 -24` })), planks];
  }
  if (stage.rows === 2) {
    return [rect(left + 4, 14, width - 8, height - 14, { class: 'shade' }),
      [left, left + width - 9].map((x) => rect(x, 0, 9, height + 6, { class: 'upright' })), planks];
  }
  return [rect(left - 6, 2, width + 12, height + 8, { class: 'cabinet', rx: 3 }), rect(left, 10, width, height - 10, { class: 'inside' }), planks];
}

/** Snap-in panels over the empty units. taken: { at, u } of everything in this rack. */
const blanks = (x, total, taken) => s('g', { 'data-key': `blanks${x}` }, Array.from({ length: total }, (_, i) => {
  if (taken.some(({ at, u }) => i >= at && i < at + u)) return null;
  const y = TOP + (24 - i - 1) * UNIT;
  return [rect(x + 1, y + 1, BAY - 2, UNIT - 2, { rx: 1, fill: '#2a3034', stroke: '#0c0f11', 'stroke-width': 0.8 }), rect(x + 44, y + UNIT / 2 - 1, BAY - 88, 2, { rx: 1, fill: '#77827f' }),
    [7, BAY - 7].map((k) => s('circle', { cx: x + k, cy: y + UNIT / 2, r: 1.6, fill: '#8a949a' }))];
}));

/** The biggest router, in the rack. y: what it stands on. */
function rackRouter(x, y, wan, word) {
  return s('g', { 'data-key': 'rackrouter', transform: `translate(${x} ${y})` },
    s('title', {}, `Router: ${word}`),
    rect(0, 0, BAY, 5, { fill: '#8a949a' }),
    Array.from({ length: 8 }, (_, i) => rect(24 + i * 21.2, -60, 12, 5, { rx: 2, fill: '#3a4247' })), // the aerials, folded away behind
    rect(14, -56, BAY - 28, 27, { rx: 2, fill: '#23292d', stroke: '#59636a' }), rect(14, -28, BAY - 28, 27, { rx: 2, fill: '#23292d', stroke: '#59636a' }),
    rect(28, -50, 60, 15, { rx: 1, fill: '#7cc4ff' }),
    Array.from({ length: 12 }, (_, i) => [rect(26 + i * 11, -20, 8, 7, { fill: '#0b1017', stroke: '#8a949a', 'stroke-width': 0.5 }), i % 5 < 3 && rect(27.5 + i * 11, -18.6, 5, 4.8, { fill: CABLES[i % CABLES.length] }), rect(28 + i * 11, -24, 3, 1.6, { fill: i % 5 === 4 ? LED.warn : LED.ok })]),
    led(BAY - 28, -42, wan, 3),
    s('g', { class: 'tape' }, rect(BAY - 97, -49, 53, 13, { rx: 1 }), s('text', { x: BAY - 70.5, y: -39.2 }, 'ROUTER')));
}

function rackFrame(x, units, name = '') {
  const height = units * UNIT;
  return s('g', { 'data-key': `rackframe${name}`, transform: `translate(${x} ${TOP - (units - 24) * UNIT})` },
    rect(-14, -12, BAY + 28, height + 26, { class: 'rackframe', rx: 3 }), rect(0, 0, BAY, height, { class: 'inside' }),
    Array.from({ length: units }, (_, i) => [
      rect(-9, i * UNIT + 6, 4, 4, { class: 'hole' }), rect(BAY + 5, i * UNIT + 6, 4, 4, { class: 'hole' }),
      (units - i) % 4 === 0 ? s('text', { x: 9, y: i * UNIT + 12, class: 'unit' }, String(units - i)) : null]),
    name && s('g', { class: 'tape' }, rect(BAY / 2 - 28, -13, 56, 13, { rx: 1 }), s('text', { x: BAY / 2, y: -3.2 }, name)),
    [-6, BAY - 8].map((fx) => rect(fx, height + 14, 14, 7, { fill: '#0c0f11' })));
}

export function rackView(state, d, selected, view) {
  const { stage } = d;
  const shelfWidth = stage.cells * CELL + 16;
  const shelfY = (row) => TOP + (row + 1) * ROW - 14;
  const rackX = LEFT + shelfWidth + 24;
  const racks = d.shelf.rack.racks;
  const rackAt = (n) => rackX + n * (BAY + 38);
  const rackTop = TOP - (stage.rackU - 24) * UNIT;
  const { router } = d.shelf.rack;
  const mounted = router !== null;
  const place = (index, x, y, w, rack = 0) => {
    const item = state.hw[index];
    const def = hardware.get(item.id);
    const [deviceHeight, art] = ART[def.art](w);
    return { item, def, w, art, deviceHeight, x, y, rack, key: `hw${item.uid}` };
  };
  const placed = [
    ...d.shelf.slots.map((slot) => place(slot.index, LEFT + slot.cell * CELL, shelfY(slot.row), slot.cells * CELL)),
    ...d.shelf.rack.slots.map((slot) => place(slot.index, rackAt(slot.rack), TOP + (24 - slot.at) * UNIT, BAY, slot.rack)),
  ].sort((a, b) => a.item.uid - b.item.uid);

  const routerBase = TOP + (24 - router) * UNIT - 6;
  const routerAt = mounted ? { x: rackX + BAY - 3, y: routerBase } : { x: 40, y: shelfY(0) };
  const alive = (p) => p.item.status !== 'failed';
  const hub = placed.filter((p) => p.def.portsAdded && alive(p) && !p.rack).sort((a, b) => b.def.portsAdded - a.def.portsAdded)[0];
  const plug = (p) => (p.def.u ? { x: p.x + p.w - 3, y: p.y - UNIT / 2 } : { x: p.x + p.w / 2 + 6, y: p.y - p.deviceHeight + 8 });
  const hubPoint = hub ? (hub.def.u ? plug(hub) : { x: hub.x + hub.w / 2, y: hub.y - hub.deviceHeight + 8 }) : { x: routerAt.x, y: routerAt.y - 14 };
  const firstHost = placed.find((p) => p.def.cpu);
  const tidy = mounted || state.upgrades.includes('cablecombs') || placed.some((p) => p.def.art === 'patch');
  let lane = 0;
  const cables = [];
  const sideCables = [];
  placed.forEach((p, i) => {
    const from = plug(p);
    const colour = CABLES[i % CABLES.length];
    const key = `c${p.key}`;
    const plugIn = (at) => rect(at.x - 5, at.y - 2.5, 7, 5, { 'data-key': `${key}p${at.y}`, rx: 1, fill: '#d5d0c0', stroke: '#0b0f0d', 'stroke-width': 0.6 });
    if (p === hub && mounted) {
      const to = { x: routerAt.x, y: routerAt.y - 15 };
      if (p.def.u) sideCables.push(s('path', { 'data-key': key, class: 'cable thin', stroke: CABLES[1], d: `M${from.x} ${from.y}h9V${to.y}h-9` }), plugIn(from), plugIn(to));
      else cables.push(cable(from.x, from.y, rackX, to.y, CABLES[1], state.chaos, key));
    } else if (p === hub) cables.push(cable(from.x, from.y, routerAt.x, routerAt.y - 14, CABLES[1], state.chaos, key));
    else if (p.def.ports || p.def.portsAdded) {
      if (p.rack && hubPoint) {
        // From a rack further along: up the side, over the top and down to the switch.
        const out = 6 + (lane++ % 4) * 3;
        const to = hub?.def.u || (!hub && mounted) ? hubPoint.x : rackX + BAY;
        sideCables.push(s('path', { 'data-key': key, class: 'cable thin', stroke: colour, d: `M${from.x} ${from.y}h${out}V${rackTop - 16 - out}H${to + out}V${hubPoint.y}H${hubPoint.x}` }), plugIn(from));
      } else if (p.def.u && hub?.def.u) {
        // Down the side of the rack: straight with a patch panel, a mess without.
        const out = tidy ? 5 + (lane++ % 4) * 3 : 12 + ((p.item.uid * 7) % 14) + state.chaos * 0.2;
        sideCables.push(s('path', { 'data-key': key, class: 'cable thin', stroke: colour,
          d: tidy ? `M${from.x} ${from.y}h${out}V${hubPoint.y}h${-out}` : `M${from.x} ${from.y}C${from.x + out * 2} ${from.y + 14} ${from.x + out * 2} ${hubPoint.y - 14} ${hubPoint.x} ${hubPoint.y}` }), plugIn(from));
      } else cables.push(cable(p.def.u ? p.x + 3 : from.x, from.y, hubPoint.x, hubPoint.y, colour, state.chaos, key));
    } else if (p.def.art === 'usb' && firstHost) cables.push(cable(from.x, from.y, firstHost.x + firstHost.w / 2, firstHost.y - 12, '#8a949a', state.chaos, key));
  });

  const wan = !d.power.on ? 'off' : !d.network.up ? 'bad' : d.network.congested ? 'warn' : 'ok';
  const wanWord = { off: 'no power', bad: 'no internet', warn: 'upload full', ok: 'connected' }[wan];

  const drawDevice = (p) => {
    const status = deviceStatus(state, d, p.item);
    const hosted = Object.entries(state.services).filter(([, v]) => v.host === p.item.uid || v.vol === p.item.uid).map(([id]) => services.get(id).name);
    // What you call it, if it has a name and the label maker has room.
    const tag = p.item.name ? (p.item.name.length > 14 ? `${p.item.name.slice(0, 13).trim()}…` : p.item.name) : p.def.tag;
    const tagWidth = tag.length * 7.4 + 8;
    const tagAt = p.def.u ? { x: p.w - 30 - tagWidth, y: -p.deviceHeight / 2 - 6 } : { x: p.w / 2 - tagWidth / 2, y: 2 };
    return s('g', {
      'data-key': p.key, class: `device ${selected === p.item.uid ? 'selected' : ''} ${p.item.status === 'failed' ? 'dead' : ''}`,
      transform: `translate(${p.x} ${p.y})`, tabindex: 0, role: 'button', 'data-act': 'select', 'data-arg': p.item.uid,
      'aria-pressed': String(selected === p.item.uid),
      'aria-label': `${nameOf(p.item)}. ${status.word}.${hosted.length ? ` Used by ${hosted.join(', ')}.` : ''}`,
    },
    s('title', {}, `${nameOf(p.item)}: ${status.word}`),
    s('g', { class: 'body' }, p.art),
    p.def.u ? rect(-2, -p.deviceHeight, p.w + 4, p.deviceHeight, { class: 'hit', rx: 2 }) : rect(0, -p.deviceHeight - 4, p.w, p.deviceHeight + 20, { class: 'hit', rx: 4 }),
    led(p.w - (p.def.u ? 17 : 13), p.def.u ? -p.deviceHeight / 2 : -Math.min(p.deviceHeight - 8, 14), status.level, p.item.uid),
    s('g', { class: 'tape' }, rect(tagAt.x, tagAt.y, tagWidth, 13, { rx: 1 }), s('text', { x: tagAt.x + tagWidth / 2, y: tagAt.y + 9.8 }, tag)));
  };

  // More racks need more of the picture: move up along the wall, and stand further back.
  const { y } = stage.scene;
  const wide = SCALE * (rackAt(racks.length) - 10);
  const x = racks.length > 1 ? Math.min(stage.scene.x, 1392 - wide) : stage.scene.x;
  const [left, top, across, high] = view;
  const shown = racks.length > 1 ? [Math.max(0, Math.min(left, x - 20)), top, 0, high] : view;
  if (racks.length > 1) shown[2] = Math.min(1400, Math.max(left + across, x + wide + 16)) - shown[0];
  const leads = patchLeads(placed.filter((p) => p.def.u && !p.rack).map((p) => ({ def: p.def, y: p.y - p.deviceHeight / 2 })));
  const power = d.power.on ? (d.power.onBattery ? 'battery' : 'on') : 'off';
  const drawing = s('svg', { viewBox: shown.map((n) => n.toFixed(1)).join(' '), class: `rack stage-${state.stage} power-${power}`, role: 'group', 'aria-label': `${stage.place}. ${placed.length} devices.` },
    s('image', { href: 'assets/garage.webp', x: 0, y: 0, width: 1400, height: 800, preserveAspectRatio: 'none' }),
    // The bicycle goes out on the drive when the printer needs its place: the same corner of the picture, without it.
    state.upgrades.includes('printer') ? s('image', { 'data-key': 'nobike', href: 'assets/garage-nobike.webp', x: 1140, y: 428, width: 260, height: 246, preserveAspectRatio: 'none' }) : null,
    rect(0, 0, 1400, 800, { class: 'gloom' }),
    s('g', { transform: `translate(${x} ${y}) scale(${SCALE})` },
      s('g', { 'data-key': `furniture${stage.n}` },
        stage.rows > 1 ? s('ellipse', { cx: rackX / 2 + (stage.rackU ? 130 : 0), cy: shelfY(stage.rows - 1) + 22, rx: (stage.rackU ? rackX + BAY : rackX) * 0.52, ry: 16, class: 'ground' }) : null,
        furniture(stage, shelfWidth, shelfY)),
      racks.map(({ total }, n) => [rackFrame(rackAt(n), total, racks.length > 1 ? `RACK ${String.fromCharCode(65 + n)}` : ''),
        state.upgrades.includes('blankingpanels') ? blanks(rackAt(n), total, [...d.shelf.rack.slots.filter((slot) => slot.rack === n), ...(mounted && !n ? [{ at: router, u: ROUTER_U }] : [])]) : null]),
      // The router, and the line to the outside world.
      s('path', { d: mounted ? `M${rackX + 3} ${routerBase - 42}h-14V-420` : `M${routerAt.x - 22} ${routerAt.y - 20}V-420`, class: `cable wan ${wan}` }),
      mounted ? null : rect(6, routerAt.y, LEFT - 14, 6, { class: 'plank' }),
      cables,
      mounted ? rackRouter(rackX, routerBase, wan, wanWord) : null,
      mounted ? s('g', { 'data-key': 'ap', transform: 'translate(40 34)' }, s('title', {}, `Access point: ${wan === 'off' ? 'no power' : 'on'}`), s('path', { d: 'M0 -20V-420', stroke: '#d8d5c8', 'stroke-width': 3 }),
        s('circle', { r: 22, fill: '#eef1ef', stroke: '#8a949a' }), s('circle', { r: 17, fill: 'none', stroke: '#d5dad6' }), s('circle', { r: 6.5, fill: 'none', stroke: wan === 'off' ? '#59636a' : wan === 'bad' ? LED.bad : '#5aa9ff', 'stroke-width': 2 })) : null,
      mounted ? null : s('g', { transform: `translate(8 ${routerAt.y})` },
        s('title', {}, `Router from the internet company: ${wanWord}`),
        rect(0, -22, 62, 22, { rx: 4, fill: '#d8d5c8', stroke: '#6b685e' }),
        s('path', { d: 'M8 -22v-18M54 -22v-18', stroke: '#d8d5c8', 'stroke-width': 3 }),
        led(50, -11, wan, 3)),
      mounted ? null : s('g', { class: 'tape' }, rect(12, routerAt.y + 8, 53, 13, { rx: 1 }), s('text', { x: 38.5, y: routerAt.y + 17.8 }, 'ROUTER')),
      placed.map(drawDevice), sideCables,
      leads.map(({ x: [a, b], y: [from, to], colour }, i) => s('path', { 'data-key': `lead${i}`, class: 'cable thin', stroke: colour, d: `M${rackX + a} ${from}C${rackX + a} ${from + (to - from) * 0.6 + 5} ${rackX + b} ${from + (to - from) * 0.4 + 5} ${rackX + b} ${to}` }))));

  const note = { off: '✕ The power is off', battery: `▲ Running on battery, about ${batteryText(d.power.ups?.claimed)} left` }[power];
  return h('div', { class: 'rack-wrap' },
    h('div', { class: 'rack-head' }, h('h2', {}, stage.name), h('span', { class: 'dim' }, stage.place)),
    h('div', { class: 'garage-view' }, drawing, note ? h('p', { class: `power-note ${power}` }, note) : null));
}
