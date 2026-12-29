// Physical space. Devices are packed biggest first, so what you see is what really fits.
// Things measured in rack units go in the rack, from the floor up, heaviest first.
import { BALANCE } from '../data/balance.js';
import { hardware, links, stageOf } from './content.js';

/** The upgrades that each add a rack to the row, in order. */
export const ROW = ['row1', 'row2', 'row3'];

/** How tall each rack is: the one that came with the stage, and then the row down the middle. */
export const racksOf = (state) => {
  const stage = stageOf(state);
  return stage.rackU ? [stage.rackU, ...ROW.filter((id) => state.upgrades.includes(id)).map(() => stage.rackU)] : [];
};

/** Returns { fits, slots: [{ index, row, cell, cells }], used, total, rack: { slots: [{ index, at, u, rack }], used, total, racks: [{ used, total }] } }.
    index refers to the id list. at counts units up from the bottom of its rack. heights: of each rack, if there are more than the stage's own. keep: units to leave free in the first. */
export function packShelf(ids, stage, heights = stage.rackU ? [stage.rackU] : [], keep = 0) {
  const free = Array(stage.rows).fill(0); // next free cell in each row
  const slots = [];
  let fits = true;
  const racks = heights.map((total) => ({ used: 0, total, held: [] }));
  const rack = { slots: [], used: 0, total: heights.reduce((n, u) => n + u, 0), racks };
  const heavy = (id) => (hardware.get(id).ups ? 100 : hardware.get(id).cpu ? 0 : -50) + hardware.get(id).u;
  const racked = ids.map((id, index) => ({ id, index, u: hardware.get(id).u })).filter((x) => x.u);
  // Batteries and switches get first pick, so they stay in the rack by the wall. Then the computers, biggest first.
  const first = (id) => (hardware.get(id).cpu ? 0 : 1);
  for (const x of [...racked].sort((a, b) => first(b.id) - first(a.id) || b.u - a.u || a.index - b.index)) {
    rack.used += x.u;
    const r = racks.findIndex((one, n) => one.used + x.u <= one.total - (n ? 0 : keep));
    if (r === -1) { fits = false; continue; }
    racks[r].used += x.u;
    racks[r].held.push(x);
  }
  // In each one, the heaviest things go at the bottom.
  racks.forEach((one, r) => {
    let at = 0;
    for (const { index, u } of one.held.sort((a, b) => heavy(b.id) - heavy(a.id) || a.index - b.index)) { rack.slots.push({ index, u, at, rack: r }); at += u; }
    delete one.held;
  });
  const order = ids.map((id, index) => ({ index, cells: hardware.get(id).cells })).filter((x) => x.cells)
    .sort((a, b) => b.cells - a.cells || a.index - b.index);
  for (const { index, cells } of order) {
    const row = free.findIndex((next) => next + cells <= stage.cells);
    if (row === -1) { fits = false; continue; }
    slots.push({ index, row, cell: free[row], cells });
    free[row] += cells;
  }
  return { fits, slots, used: order.reduce((n, o) => n + o.cells, 0), total: stage.rows * stage.cells, rack };
}

/** How tall the biggest router is in a rack, and the unit its top goes at: eye level. */
export const ROUTER_U = 4;
export const ROUTER_TOP = 24;
/** Which router you have: 0 to 2, by broadband. */
export const routerSize = (state) => Math.min(2, Math.max(0, [...links.keys()].indexOf(state.links[0])));

/** Packs what you own. The biggest router goes in the rack by the wall at U24, or as near as whole devices allow, and what is above it moves up.
    Its place is rack.router: units up from the bottom, or null when it is on the wall. It never takes the last space from a device. */
export function packLab(state) {
  const stage = stageOf(state);
  const ids = state.hw.map((x) => x.id);
  const heights = racksOf(state);
  if (routerSize(state) === 2 && stage.rackU) {
    const packed = packShelf(ids, stage, heights, ROUTER_U);
    if (packed.fits) {
      const { rack } = packed;
      const mine = rack.slots.filter((x) => !x.rack);
      const want = ROUTER_TOP - ROUTER_U;
      const top = rack.racks[0].used;
      const at = top <= want ? want : [...mine.map((x) => x.at), top].reduce((a, b) => (Math.abs(b - want) < Math.abs(a - want) ? b : a));
      for (const x of mine) if (x.at >= at) x.at += ROUTER_U;
      rack.router = at;
      return packed;
    }
  }
  const packed = packShelf(ids, stage, heights);
  packed.rack.router = null;
  return packed;
}
/** Where the router is in the rack, or null. */
export const routerSlot = (state) => packLab(state).rack.router;
