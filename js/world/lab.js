// The lab itself in three dimensions: furniture for the stage, every device you own, its lights and cables, and boxes.
// Positions come from the engine's own packing, so a full shelf here is a full shelf there.
import { staying } from '../engine/stories.js';
import * as T from '../vendor/three.module.min.js';
import { box, cylinder, paint } from './garage.js';
import { colour } from './bake.js';
import * as tex from './textures.js';
import { CABLES, CELL, FIBRE, UNIT, BAY, patchLeads } from '../ui/rack.js';
import { deviceStatus } from '../ui/format.js';
import { hasBed } from '../engine/cat.js';
import { hardware, mastered, nameOf, stageOf, upgrades } from '../engine/content.js';
import { SUBJECTS } from '../data/learning.js';
import { CABINET, STOPS, STRETCHES } from '../data/ring.js';
import { NOTES, NOTE_COLOURS } from '../data/notes.js';
import { hashSeed } from '../engine/rng.js';
import { isHeavy, parcelName } from '../engine/parcels.js';
import { ROUTER_U, racksOf, routerSize, routerSlot } from '../engine/shelf.js';

import { HOME_X } from './house.js';
import { UPSTAIRS } from './upstairs.js';

const M = 0.12 / CELL; // metres per drawing unit
const RACK = { x: 0.62, bottom: 0.12, unit: UNIT * M, width: BAY * M };
const PLACES = {
  1: { x: -2.6, front: 0.36, rows: [1.56], depth: 0.3 },
  2: { x: -0.95, front: 0.5, rows: [1.2, 0.5], depth: 0.42 },
  3: { x: -0.95, front: 0.52, rows: [1.74, 1.31, 0.88, 0.45], depth: 0.44 },
};
/** The row down the middle of the garage. Each rack faces the bench. x: the front, z: the near side of the first, step: from one to the next. */
const MIDDLE = { x: 0.24, z: 2.2, step: 0.8, deep: 0.5 };
/** The crash cart, out of the way under the whiteboard by the garage door. */
export const CART = { x: 3.33, z: 6.56 };
const LADDER = { y: 2.42, x: 0.5 }; // the cable ladder overhead
/** Where the cable goes in and the light is, for each size of router. */
const ROUTERS = [{ y: 2.33, z: 0.26, light: [-1.04, 2.34, 0.243], thick: 0.006 }, { y: 2.34, z: 0.3, light: [-0.97, 2.35, 0.276], thick: 0.01 }, { y: 2.33, z: 0.33, light: [-0.86, 2.445, 0.306], thick: 0.016 }];
export const routerMount = (state) => {
  const at = routerSlot(state);
  return at === null ? null : { x: RACK.x + RACK.width / 2, y: RACK.bottom + at * RACK.unit + 0.026, z: 0.43 };
};
const placeOf = (stage) => PLACES[Math.min(3, stage.n)];
const LED = { ok: '#7ddc96', warn: '#f5c04e', bad: '#ff8f7a', off: '#59636a', info: '#8cc4ff' };

const pigeonOn = (state) => state.active.some((i) => i.id === 'gps-pigeon');

export function labColliders(state) {
  const out = [];
  if (state.stage > 1) out.push({ x0: -0.98, x1: 0.42, z0: 0, z1: 0.56 });
  if (state.hw.some((x) => hardware.get(x.id).spot === 'outside')) out.push({ x0: -3.45, x1: -2.45, z0: 8.35, z1: 9.35 });
  if (state.hw.some((x) => hardware.get(x.id).spot === 'roof')) out.push({ x0: -3.5, x1: -3.0, z0: 7.0, z1: 7.7 });
  if (state.hw.some((x) => hardware.get(x.id).spot === 'street')) out.push({ x0: CABINET.x - 0.24, x1: 3.6, z0: CABINET.z - 0.5, z1: CABINET.z + 0.5 });
  if (staying(state)) out.push({ x0: -3.6, x1: GUEST.x + 0.3, z0: GUEST.z - 0.28, z1: GUEST.z + 0.28 });
  if (state.pile.length > 2) out.push({ x0: 1.3, x1: 2.2, z0: 5.95, z1: 6.7 });
  if (stageOf(state).rackU) out.push({ x0: 0.55, x1: 1.38, z0: 0, z1: 0.62 });
  if (state.upgrades.includes('crashcart')) out.push({ x0: CART.x - 0.22, x1: 3.6, z0: CART.z - 0.27, z1: CART.z + 0.27 });
  const row = racksOf(state).length - 1;
  if (row > 0) out.push({ x0: MIDDLE.x - 0.04, x1: MIDDLE.x + MIDDLE.deep + 0.04, z0: MIDDLE.z - 0.06, z1: MIDDLE.z + (row - 1) * MIDDLE.step + 0.76 });
  return out;
}

const labels = new Map();
const labelFor = (text) => { if (!labels.has(text)) labels.set(text, tex.label(text)); return labels.get(text); };
const rackTag = (parent, text, x, y, z, maxWidth) => {
  const map = labelFor(text);
  const height = 0.025;
  const face = new T.Mesh(new T.PlaneGeometry(Math.min(maxWidth, height * map.ratio), height), new T.MeshBasicMaterial({ map, transparent: true, side: T.DoubleSide }));
  face.position.set(x, y, z);
  parent.add(face);
};
const faces = new Map();
const ledGeometry = { ok: new T.SphereGeometry(0.0085, 10, 8), warn: new T.ConeGeometry(0.013, 0.02, 3), bad: new T.BoxGeometry(0.026, 0.007, 0.007), off: new T.TorusGeometry(0.008, 0.002, 6, 14) };
const GARDEN = '#d9772b'; // the armoured cable from the shed
const WHITE_LEAD = '#dfe3e0';
const cableMaterials = Object.fromEntries([...CABLES, GARDEN, FIBRE, WHITE_LEAD, '#22282b', '#8a949a', '#59636a', LED.ok, LED.warn, LED.bad].map((c) => [c, new T.MeshStandardMaterial({ color: c, roughness: 0.6 })]));
const hitMaterial = new T.MeshBasicMaterial({ visible: false });
const flat = new T.MeshStandardMaterial({ map: tex.texture(tex.flatEdges), roughness: 0.95 });
const cell = new T.MeshStandardMaterial({ color: '#1d3358', roughness: 0.18, metalness: 0.4 });
const outline = new T.LineBasicMaterial({ color: '#ffffff' });

/** An invisible box to aim at. Outlined while you are looking at it. */
export function hitBox(parent, w, h, d, x, y, z) {
  const o = new T.Mesh(new T.BoxGeometry(w, h, d), hitMaterial);
  o.position.set(x, y, z);
  const edges = new T.LineSegments(new T.EdgesGeometry(o.geometry), outline);
  edges.visible = false;
  o.add(edges);
  o.userData.edges = edges;
  parent.add(o);
  return o;
}

export function parcelMesh(parcel) {
  if (parcel.kind === 'cardboard') {
    const size = [0.6, 0.05 + parcel.n * 0.025, 0.45];
    const o = new T.Mesh(new T.BoxGeometry(...size), flat);
    o.castShadow = o.receiveShadow = true;
    o.userData.size = size;
    return o;
  }
  const key = `${parcel.kind}:${parcel.id}`;
  if (!faces.has(key)) {
    const [side, top, front] = tex.parcelFaces(parcelName(parcel), parcel.kind).map((map) => new T.MeshStandardMaterial({ map, roughness: 0.95 }));
    faces.set(key, [side, side, top, side, front, front]);
  }
  const size = parcel.kind === 'job' ? [0.42, 0.3, 0.32] : isHeavy(parcel) ? [0.74, 0.36, 0.52] : [0.42, 0.3, 0.32];
  const o = new T.Mesh(new T.BoxGeometry(...size), faces.get(key));
  o.castShadow = o.receiveShadow = true;
  o.userData.size = size;
  return o;
}

// Where books pile up: on the bench first, between the laptop and where repairs are put down, and then on the floor beside it.
const THICK = 0.042;
const BOOKS = [{ x: -2.337, y: 0.868, z: 0.36, most: 6 }, { x: -3.38, y: 0, z: 0.28, most: 16 }, { x: -3.38, y: 0, z: 0.6, most: 40 }];
/** Under the table with the hot drinks on, where it is warm and nobody treads. */
export const CAT_BED = { x: -3.31, z: 3.2 };
const GUEST = { x: -3.26, z: 2.36 }; // the corner by the hot drinks, where neighbours leave things
const SUBJECT_INK = { net: '#3f78b5', shell: '#4c5257', safe: '#b04a3a', ops: '#3f8a63', hands: '#c98a2f', people: '#8a5aa3', self: '#4aa3a0' };
const bookPaper = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
/** The book from the library, with its cover in the colour of the subject. The pages and the ribbon stay as they were. */
function bookShape(from, ink) {
  const book = from.clone();
  const colours = book.attributes.color;
  const cover = new T.Color(ink);
  for (let i = 0; i < colours.count; i++) if (colours.getX(i) < 0.2) colours.setXYZ(i, cover.r, cover.g, cover.b);
  return book.translate(0, -0.1175, 0); // so that it turns about its middle
}
const certificates = new Map();
const certificateFor = (id) => { if (!certificates.has(id)) certificates.set(id, tex.certificate(SUBJECTS[id].name, SUBJECT_INK[id])); return certificates.get(id); };

export function createLab(scene, models = {}) {
  let group = null;
  let into = null; // what things are being added to: the garage, or one of the racks in the row
  let signature = '';
  let targets = [];
  let blinkers = [];
  let spinners = [];

  const clear = () => {
    if (!group) return;
    scene.remove(group);
    const shared = new Set(Object.values(ledGeometry));
    group.traverse((o) => { if (o.geometry && !shared.has(o.geometry)) o.geometry.dispose(); });
  };

  function led(level, x, y, z) {
    const o = new T.Group();
    const material = new T.MeshBasicMaterial({ color: LED[level], toneMapped: false });
    const shape = ledGeometry[level] ?? ledGeometry.ok;
    if (level === 'bad') for (const k of [-1, 1]) { const bar = new T.Mesh(shape, material); bar.rotation.z = (k * Math.PI) / 4; o.add(bar); } else o.add(new T.Mesh(shape, material));
    o.position.set(x, y, z);
    into.add(o);
    if (level === 'ok') blinkers.push({ material, at: Math.random() * 2, colour: new T.Color(LED.ok) });
  }

  function cable(points, colour, radius = 0.0045) {
    const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    const o = new T.Mesh(new T.TubeGeometry(curve, 18, radius, 5), cableMaterials[colour]);
    o.castShadow = true;
    into.add(o);
  }

  function furniture(stage, state, d) {
    const place = placeOf(stage);
    const width = stage.cells * CELL * M + 0.05;
    const mid = place.x + width / 2 - 0.025;
    const back = place.front - place.depth;
    const material = stage.n >= 3 ? paint.steel : paint.wood;
    for (const y of place.rows) box(group, width, 0.028, place.depth, mid, y - 0.014, back + place.depth / 2, material);
    if (stage.n === 1) for (const x of [mid - 0.4, mid + 0.4]) box(group, 0.03, 0.2, 0.03, x, place.rows[0] - 0.12, back + 0.02, paint.steel);
    if (stage.n === 2) for (const x of [mid - width / 2, mid + width / 2]) for (const z of [back, place.front]) box(group, 0.045, 1.75, 0.045, x, 0.875, z, paint.wood);
    if (stage.n >= 3) {
      for (const x of [mid - width / 2 - 0.02, mid + width / 2 + 0.02]) box(group, 0.03, 2.12, place.depth + 0.04, x, 1.06, back + place.depth / 2, paint.cabinet);
      box(group, width + 0.08, 0.03, place.depth + 0.04, mid, 2.13, back + place.depth / 2, paint.cabinet);
      box(group, width + 0.08, 0.1, place.depth + 0.04, mid, 0.05, back + place.depth / 2, paint.cabinet);
      box(group, width, 2.1, 0.02, mid, 1.06, back + 0.01, paint.dark);
    }
    if (stage.rackU) {
      const h = stage.rackU * RACK.unit;
      const cx = RACK.x + RACK.width / 2;
      for (const x of [RACK.x - 0.025, RACK.x + RACK.width + 0.025]) for (const z of [0.1, 0.56]) box(group, 0.045, h + 0.2, 0.045, x, (h + 0.2) / 2, z, paint.dark);
      for (const y of [0.09, h + 0.18]) box(group, RACK.width + 0.1, 0.04, 0.52, cx, y, 0.33, paint.dark);
      box(group, RACK.width, h, 0.01, cx, RACK.bottom + h / 2, 0.09, paint.dark);
      if (state.upgrades.includes('rackfeet')) {
        for (const x of [RACK.x - 0.025, RACK.x + RACK.width + 0.025]) for (const z of [0.1, 0.56]) box(group, 0.09, 0.05, 0.09, x, 0.035, z, paint.dark);
      }
      const rackSlots = d.shelf.rack.slots.filter((slot) => slot.rack === 0);
      if (state.upgrades.includes('blankingpanels')) {
        const { router } = d.shelf.rack;
        for (let unit = 0; unit < stage.rackU; unit++) {
          if (router !== null && unit >= router && unit < router + ROUTER_U) continue;
          if (rackSlots.some((slot) => unit >= slot.at && unit < slot.at + slot.u)) continue;
          const y = RACK.bottom + (unit + 0.5) * RACK.unit;
          box(group, RACK.width * 0.88, RACK.unit * 0.86, 0.025, cx, y, 0.6, paint.dark);
          box(group, RACK.width * 0.56, 0.008, 0.006, cx, y, 0.615, paint.steel, { cast: false });
        }
      }
      if (state.upgrades.includes('racklabels')) {
        for (const slot of rackSlots) {
          const item = state.hw[slot.index];
          rackTag(group, (item.name || hardware.get(item.id).tag).slice(0, 12).toUpperCase(), cx, RACK.bottom + slot.at * RACK.unit + 0.015, 0.616, RACK.width * 0.72);
        }
      }
      if (state.upgrades.includes('drivecaddies')) {
        for (let i = 0; i < 3; i++) {
          const y = RACK.bottom + (i * 3 + 1.5) * RACK.unit;
          box(group, 0.035, 0.1, 0.28, RACK.x + RACK.width + 0.045, y, 0.33, paint.steel);
          box(group, 0.008, 0.055, 0.16, RACK.x + RACK.width + 0.066, y, 0.33, paint.dark, { cast: false });
        }
      }
      if (state.upgrades.includes('cablecombs')) {
        box(group, RACK.width * 0.8, 0.025, 0.035, cx, h + 0.2, 0.58, paint.dark);
        for (let i = 0; i < 8; i++) box(group, 0.012, 0.045, 0.025, RACK.x + 0.08 + i * 0.065, h + 0.22, 0.58, i % 2 ? paint.steel : paint.red);
      }
    }
    if (state.upgrades.includes('cablecombs')) {
      for (const y of place.rows) {
        box(group, Math.min(0.7, width * 0.7), 0.025, 0.025, mid, y + 0.015, back + 0.035, paint.dark);
        for (let i = 0; i < 7; i++) box(group, 0.012, 0.045, 0.025, mid - 0.27 + i * 0.09, y + 0.045, back + 0.035, i % 2 ? paint.steel : paint.red);
      }
    }
    if (state.upgrades.includes('shelfbins')) {
      const x = mid + width / 2 + 0.08;
      for (let i = 0; i < 3; i++) {
        box(group, 0.14, 0.12, 0.2, x, 0.28 + i * 0.15, 0.36, paint.dark);
        box(group, 0.11, 0.025, 0.008, x, 0.28 + i * 0.15, 0.466, i === 1 ? paint.red : paint.steel, { cast: false });
      }
    }
    return { mid, width, place };
  }

  /** Rebuilds the lab when something about it has changed. Returns true if it did. */
  function sync(state, d) {
    const routerLevel = !d.power.on ? 'off' : !d.network.up ? 'bad' : d.network.congested ? 'warn' : 'ok';
    const levels = state.hw.map((item) => deviceStatus(state, d, item).level);
    const next = JSON.stringify([state.stage, routerLevel, state.links[0], Math.round(state.chaos / 12), state.temps.length, Math.round(state.debt / 9), Math.round(d.dust * 6), state.pile.map((p) => p.uid), Math.min(24, state.cardboard), state.upgrades.length, hasBed(state), state.generator.on, pigeonOn(state), state.fibre.uids, state.ring, state.neighbours.favour?.id, d.ring.dark, d.ring.homes, d.poe.loads.map((x) => x.on), state.hw.map((h, i) => [h.uid, h.id, levels[i], Math.round(h.dust * 5), h.name])]);
    if (next === signature) return false;
    signature = next;
    clear();
    group = new T.Group();
    into = group;
    scene.add(group);
    targets = [];
    blinkers = [];
    spinners = [];
    const { stage } = d;
    const { place, mid, width } = furniture(stage, state, d);
    const spots = [];

    const device = (index, x, y, z, w, depth, row = 0) => {
      const item = state.hw[index];
      const def = hardware.get(item.id);
      const level = levels[index];
      const front = tex.deviceFront(def);
      const h = front.h * M;
      const dim = level === 'off' || level === 'bad' ? 0.45 : 1;
      const dust = 1 - item.dust * 0.35;
      const tint = new T.Color(dim * dust, dim * dust * (1 - item.dust * 0.04), dim * dust * (1 - item.dust * 0.12));
      const face = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: front.map, transparent: true, alphaTest: 0.05, roughness: 0.7, color: tint }));
      face.position.set(x + w / 2, y + h / 2, z + 0.002);
      into.add(face);
      if (def.art !== 'fan') {
        const inset = def.u ? 0 : 0.012;
        const top = def.art === 'sd' || def.art === 'usb' || def.art === 'pi' ? h * 0.7 : h * 0.93;
        const body = box(into, w - inset * 2, top, depth, x + w / 2, y + top / 2, z - depth / 2, paint.dark);
        body.material = new T.MeshStandardMaterial({ color: new T.Color('#4a5257').multiply(tint).lerp(new T.Color('#8b7d62'), item.dust * 0.5), roughness: 0.75 });
      } else if (level !== 'off' && level !== 'bad') {
        const blade = box(group, 0.012, h * 0.6, 0.006, x + w / 2, y + 36 * M, z + 0.02, paint.steel, { cast: false });
        spinners.push(blade);
      }
      const ledX = x + w - (def.u ? 17 : 13) * M;
      const ledY = def.u ? y + h / 2 : y + Math.min(front.h - 8, 14) * M;
      led(level, ledX, ledY, z + 0.012);
      if (!def.u) {
        const map = labelFor(item.name ? item.name.slice(0, 14).toUpperCase() : def.tag);
        const high = Math.min(0.03, (w * 1.1) / map.ratio);
        const tag = new T.Mesh(new T.PlaneGeometry(high * map.ratio, high), new T.MeshBasicMaterial({ map }));
        tag.position.set(x + w / 2, y - 0.014, place.front + 0.004);
        group.add(tag);
      }
      const hit = hitBox(into, w + 0.01, Math.max(h, 0.07) + 0.01, depth + 0.03, x + w / 2, y + Math.max(h, 0.07) / 2, z - depth / 2 + 0.015);
      Object.assign(hit.userData, { kind: 'device', uid: item.uid });
      targets.push(hit);
      spots.push({ item, def, x: x + w / 2, y: y + h / 2, z, w, h, row });
    };
    for (const slot of d.shelf.slots) device(slot.index, place.x + slot.cell * CELL * M, place.rows[slot.row], place.front - 0.03, slot.cells * CELL * M, Math.min(0.3, place.depth - 0.06));
    for (const slot of d.shelf.rack.slots) if (!slot.rack) device(slot.index, RACK.x, RACK.bottom + slot.at * RACK.unit, 0.57, RACK.width, 0.42);
    row(state, d, device, spots);

    spotted(state, levels, d);
    pavement(state, d);

    // Cables: everything to the biggest switch, and that to the router.
    const port = ROUTERS[routerSize(state)];
    const mount = routerMount(state);
    const router = mount ? { x: mount.x, y: mount.y + 0.15, z: mount.z + 0.13, def: { u: 1 }, w: 0, h: 0 } : { x: -1.12, y: port.y, z: port.z };
    const near = spots.filter((p) => !p.row); // the row has its own way of doing things, overhead
    const hub = near.filter((p) => p.def.portsAdded && p.item.status !== 'failed').sort((a, b) => b.def.portsAdded - a.def.portsAdded)[0];
    const host = near.find((p) => p.def.cpu);
    const glass = near.find((p) => p.def.tags.includes('tengig'));
    // Every bodge adds a little more, and none of it is ever taken out again.
    const mess = state.chaos / 100 + Math.min(1, state.temps.length / 14);
    // The first shelf is right above the laptop, so nothing hangs far off that one.
    const sag = stage.n === 1 ? 0.05 + mess * 0.02 : 0.05 + mess * 0.17;
    const end = hub ?? { ...router, w: 0, h: 0 };
    near.forEach((p, i) => {
      const to = p === hub ? { ...router, w: 0, h: 0 } : end;
      const usb = p.def.art === 'usb' && host;
      if (!p.def.ports && !p.def.portsAdded && !usb) return;
      const lit = glass && state.fibre.uids.includes(p.item.uid);
      const goal = usb ? host : lit ? glass : to;
      const colour = usb ? '#8a949a' : lit ? FIBRE : CABLES[i % CABLES.length];
      if (p.def.u && goal.def?.u) {
        const side = RACK.x + RACK.width + 0.02 + (i % 4) * 0.012;
        const tidy = mount || state.hw.some((x) => x.id === 'patch') || state.upgrades.includes('cablecombs');
        const bulge = tidy ? 0 : 0.03 + (i % 3) * 0.02 + sag * 0.4;
        for (const y of [p.y, goal.y]) box(group, 0.022, 0.012, 0.022, RACK.x + RACK.width - 0.014, y, 0.582, paint.white, { cast: false });
        cable([[RACK.x + RACK.width - 0.012, p.y, 0.58], [side + bulge / 2, p.y, 0.61], [side + bulge, (p.y + goal.y) / 2, 0.62 + bulge], [side + bulge / 2, goal.y, 0.61], [RACK.x + RACK.width - 0.012, goal.y, 0.58]], colour, 0.0035);
        return;
      }
      const from = [p.def.u ? RACK.x + 0.012 : p.x + p.w * 0.2, p.y - p.h * 0.3, p.z + 0.012];
      const target = [goal.def?.u ? RACK.x + 0.012 : goal.x + goal.w * 0.1, goal.y - goal.h * 0.25, goal.z + 0.012];
      const low = Math.min(from[1], target[1]) - sag;
      cable([from, [from[0] * 0.8 + target[0] * 0.2, low, Math.max(from[2], target[2]) + 0.035], [from[0] * 0.25 + target[0] * 0.75, (low + target[1]) / 2, Math.max(from[2], target[2]) + 0.03], target], colour);
    });
    for (const { x, y, colour } of patchLeads(near.map((p) => ({ ...p, x: 0, y: p.y / M })), 0)) {
      const at = (lead, up) => [RACK.x + lead * M, up * M, 0.576];
      const [a, b] = [at(x[0], y[0]), at(x[1], y[1])];
      cable([a, [a[0], a[1], 0.6], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.012, 0.612], [b[0], b[1], 0.6], b], colour, 0.0028);
    }
    if (state.hw.some((x) => x.id === 'gardencable')) {
      // In through the ceiling, and down the back of the rack. Before there is a rack, it goes to the router.
      const [x, z] = stage.rackU ? [RACK.x + RACK.width * 0.72, 0.17] : [-0.98, 0.12];
      const low = stage.rackU ? stage.rackU * RACK.unit + 0.14 : 2.32;
      cylinder(group, 0.04, 0.025, x, 2.985, z, paint.dark);
      cable([[x, 3, z], [x, 2.85, z], [x + 0.012, (2.85 + low) / 2, z], stage.rackU ? [x, low, z + 0.02] : [-1.04, low, 0.2]], GARDEN, 0.013);
    }
    strays(state, near, mess, place, mid, width);
    notes(state, near, place, mid, width);
    fluff(d.dust, place, mid, width);
    heap(state);
    library(state);
    guest(state);
    if (mount) {
      // Up the left of the rack, where nothing else goes, and over to the ladder.
      const [side, y] = [RACK.x - 0.075, mount.y + 0.1];
      cable([[RACK.x + 0.012, y, 0.58], [side + 0.02, y, 0.61], [side, y + 0.08, 0.57], [side, LADDER.y - 0.25, 0.5], [LADDER.x, LADDER.y - 0.05, 0.3], [LADDER.x, LADDER.y + 0.15, 0.12], [LADDER.x, 3.05, 0.04]], routerLevel === 'off' ? '#59636a' : LED[routerLevel], port.thick * 0.6);
      led(routerLevel, mount.x + 0.235, mount.y + 0.148, mount.z + 0.14);
      // The aerials are shut in the rack, so a round access point does the wireless from where the router used to be. A proper one takes its place.
      if (!state.hw.some((x) => x.id === 'poeap')) {
        const [ax, ay] = [-1.35, 2.4];
        cylinder(group, 0.115, 0.02, ax, ay, 0.012, paint.white, { rx: Math.PI / 2 });
        cylinder(group, 0.09, 0.022, ax, ay, 0.032, paint.white, { rx: Math.PI / 2, top: 0.11 });
        const ring = new T.Mesh(new T.TorusGeometry(0.034, 0.004, 8, 32), new T.MeshBasicMaterial({ color: { off: '#59636a', bad: LED.bad }[routerLevel] ?? '#5aa9ff', toneMapped: false }));
        ring.position.set(ax, ay, 0.044);
        group.add(ring);
        cable([[ax, ay + 0.1, 0.014], [ax, ay + 0.35, 0.012], [ax, 3.05, 0.012]], CABLES[4 % CABLES.length], 0.005);
      }
    } else {
      cable([[-1.18, 2.33, 0.1], [-1.2, 2.7, 0.05], [-1.2, 3.05, 0.04]], routerLevel === 'off' ? '#59636a' : LED[routerLevel], port.thick);
      led(routerLevel, ...port.light);
    }

    // Somewhere to aim when you are holding a new device.
    const slotHit = hitBox(group, width + 0.05, stage.n === 1 ? 0.4 : place.rows[0] + 0.35, place.depth, mid, stage.n === 1 ? place.rows[0] + 0.1 : (place.rows[0] + 0.35) / 2, place.front - place.depth / 2);
    Object.assign(slotHit.userData, { kind: 'lab', hold: true });
    targets.push(slotHit);
    if (stage.rackU) {
      const h = stage.rackU * RACK.unit + 0.2;
      const rackHit = hitBox(group, RACK.width + 0.1, h, 0.52, RACK.x + RACK.width / 2, h / 2, 0.33);
      Object.assign(rackHit.userData, { kind: 'lab', hold: true, rack: true });
      targets.push(rackHit);
    }
    // Flattened boxes, leaning towards becoming a problem.
    if (state.cardboard) {
      const tall = 0.03 + Math.min(24, state.cardboard) * 0.03;
      const [px, pz] = state.upgrades.includes('crashcart') ? [-1.85, 6.62] : [2.78, 6.5];
      const pile = box(group, 0.62, tall, 0.5, px, tall / 2, pz, flat, { ry: 0.08 });
      const hit = hitBox(group, 0.7, Math.max(0.3, tall + 0.06), 0.58, px, Math.max(0.15, tall / 2), pz);
      hit.userData.kind = 'cardboard';
      targets.push(hit);
      pile.castShadow = true;
    }
    extras(state);
    return true;
  }

  /** The racks down the middle, and the ladder over them that carries their cables back to the wall. */
  function row(state, d, device, spots) {
    const more = d.shelf.rack.racks.slice(1);
    if (!more.length) return;
    const patch = state.hw.some((x) => x.id === 'patch');
    const tidy = patch || state.upgrades.includes('cablecombs') || Boolean(routerMount(state));
    const far = MIDDLE.z + (more.length - 1) * MIDDLE.step + RACK.width;
    const { x: over, y: top } = LADDER;
    // Two rails, and a rung every hand's width, hung from the roof.
    for (const k of [-1, 1]) box(group, 0.03, 0.05, far - 0.2, over + k * 0.16, top, (far + 0.2) / 2, paint.steel);
    for (let z = 0.35; z < far; z += 0.24) box(group, 0.32, 0.018, 0.03, over, top - 0.01, z, paint.steel, { cast: false });
    for (const z of [0.9, (far + 0.9) / 2, far - 0.15]) for (const k of [-1, 1]) cylinder(group, 0.007, 0.42, over + k * 0.16, top + 0.22, z, paint.dark);
    let lane = 0;
    more.forEach(({ total, used }, i) => {
      const g = new T.Group();
      g.position.set(MIDDLE.x, 0, MIDDLE.z + i * MIDDLE.step);
      g.rotation.y = -Math.PI / 2; // along the rack is along the garage, and its front looks at the bench
      group.add(g);
      into = g;
      const [w, h, deep] = [RACK.width, total * RACK.unit, MIDDLE.deep];
      for (const x of [-0.025, w + 0.025]) for (const z of [-0.02, -deep + 0.02]) box(g, 0.045, h + 0.2, 0.045, x, (h + 0.2) / 2, z, paint.dark);
      for (const y of [0.09, h + 0.18]) box(g, w + 0.1, 0.04, deep, w / 2, y, -deep / 2, paint.dark);
      box(g, w, h, 0.01, w / 2, RACK.bottom + h / 2, -deep + 0.03, paint.dark);
      const map = labelFor(`RACK ${String.fromCharCode(66 + i)}`);
      const sign = new T.Mesh(new T.PlaneGeometry(0.035 * map.ratio, 0.035), new T.MeshBasicMaterial({ map }));
      sign.position.set(w / 2, h + 0.18, 0.004);
      g.add(sign);
      const slots = d.shelf.rack.slots.filter((s) => s.rack === i + 1);
      if (state.upgrades.includes('rackfeet')) {
        for (const x of [-0.025, w + 0.025]) for (const z of [-0.02, -deep + 0.02]) box(g, 0.09, 0.05, 0.09, x, 0.035, z, paint.dark);
      }
      if (state.upgrades.includes('blankingpanels')) {
        for (let unit = 0; unit < total; unit++) {
          if (slots.some((slot) => unit >= slot.at && unit < slot.at + slot.u)) continue;
          const y = RACK.bottom + (unit + 0.5) * RACK.unit;
          box(g, w * 0.88, RACK.unit * 0.86, 0.025, w / 2, y, 0.02, paint.dark);
          box(g, w * 0.56, 0.008, 0.006, w / 2, y, 0.035, paint.steel, { cast: false });
        }
      }
      if (state.upgrades.includes('cablecombs')) {
        box(g, w * 0.8, 0.025, 0.035, w / 2, h + 0.2, 0.01, paint.dark);
        for (let k = 0; k < 8; k++) box(g, 0.012, 0.045, 0.025, 0.08 + k * 0.065, h + 0.22, 0.01, k % 2 ? paint.steel : paint.red);
      }
      if (state.upgrades.includes('racklabels')) {
        for (const slot of slots) {
          const item = state.hw[slot.index];
          rackTag(g, (item.name || hardware.get(item.id).tag).slice(0, 12).toUpperCase(), w / 2, RACK.bottom + slot.at * RACK.unit + 0.015, 0.037, w * 0.72);
        }
      }
      if (state.upgrades.includes('drivecaddies')) {
        for (let k = 0; k < 3; k++) {
          const y = RACK.bottom + (k * 3 + 1.5) * RACK.unit;
          box(g, 0.035, 0.1, 0.28, w + 0.045, y, -deep / 2, paint.steel);
          box(g, 0.008, 0.055, 0.16, w + 0.066, y, -deep / 2, paint.dark, { cast: false });
        }
      }
      for (const slot of slots) device(slot.index, 0, RACK.bottom + slot.at * RACK.unit, 0.005, w, 0.42, i + 1);
      // Up the side in a bundle, then along the ladder.
      const mine = spots.filter((s) => s.row === i + 1 && s.def.ports);
      mine.forEach((s, n) => {
        const colour = CABLES[(i * 2 + n) % CABLES.length];
        const side = w + 0.03 + (n % 4) * 0.008;
        const loose = tidy ? 0.02 : 0.045 + (n % 3) * 0.02;
        cable([[w - 0.012, s.y, 0.012], [side, s.y, loose], [side, s.y + 0.08, loose], [side, h + 0.2, loose * 0.6], [side - 0.05, top - 0.12, -0.16], [w * 0.75, top + 0.02, -0.24]], colour, 0.0035);
      });
      into = group;
      const bundle = Math.min(7, Math.max(used ? 1 : 0, mine.length));
      const from = MIDDLE.z + i * MIDDLE.step + w * 0.75;
      for (let n = 0; n < bundle; n++, lane++) {
        const x = over - 0.12 + ((lane * 0.031) % 0.24);
        const y = top + 0.012 + Math.floor((lane * 0.031) / 0.24) * 0.01;
        const wander = tidy ? 0 : ((lane * 37) % 7) / 140;
        cable([[x, y, from], [x + wander, y, from * 0.6 + 0.2], [x, y, 0.5], [x + 0.1, y - 0.06, 0.36], [RACK.x + 0.12 + (lane % 6) * 0.03, 2.24, 0.34]], CABLES[(i * 2 + n) % CABLES.length], 0.0045);
      }
      const hit = hitBox(g, w + 0.1, h + 0.2, deep, w / 2, (h + 0.2) / 2, -deep / 2);
      Object.assign(hit.userData, { kind: 'lab', hold: true });
      targets.push(hit);
    });
  }

  /** Cables that go somewhere, probably. More of them with every temporary fix. */
  function strays(state, spots, mess, place, mid, width) {
    const n = Math.min(16, Math.round(mess * 9));
    const ends = spots.filter((p) => !p.def.u);
    for (let i = 0; i < n; i++) {
      const dice = hashSeed(`stray${i}`);
      const from = ends.length ? ends[dice % ends.length] : { x: mid, y: place.rows[0], z: place.front, w: 0.2, h: 0 };
      const x = from.x + (((dice >>> 4) % 100) / 100 - 0.5) * from.w * 0.7;
      const across = mid + (((dice >>> 9) % 100) / 100 - 0.5) * width * 1.1;
      const loose = ((dice >>> 14) % 100) / 100;
      // The shelf it is on. The other end is somewhere along the same one.
      const shelf = Math.max(...place.rows.filter((y) => y <= from.y), Math.min(...place.rows));
      // Over the laptop they only loop off the edge of the shelf. Lower down there is nothing to hang in front of.
      const low = state.stage === 1 ? shelf - 0.04 - loose * 0.07 : Math.max(0.03, from.y - 0.2 - loose * (0.35 + mess * 0.7));
      const out = place.front + 0.05 + ((dice >>> 20) % 60) / 900;
      const colour = CABLES[dice % CABLES.length];
      if (i % 4 === 3) cable([[x, from.y, from.z + 0.012], [x + 0.03, (from.y + low) / 2, out], [x + 0.05, low, out + 0.01]], colour); // plugged in at one end only
      else cable([[x, from.y, from.z + 0.012], [(x * 2 + across) / 3, low, out], [(x + across * 2) / 3, low + 0.05, out + 0.012], [across, shelf + 0.008, place.front - 0.02]], colour);
    }
  }
  const noteFaces = new Map();
  const noteFace = (text, colour) => {
    const key = `${colour}${text}`;
    if (!noteFaces.has(key)) noteFaces.set(key, new T.MeshStandardMaterial({ map: tex.texture(tex.stickyNote(text, colour)), roughness: 0.95, side: T.DoubleSide }));
    return noteFaces.get(key);
  };
  /** Where the documentation should be. */
  function notes(state, spots, place, mid, width) {
    const n = Math.min(12, Math.max(0, Math.floor((state.debt - 12) / 7)));
    for (let i = 0; i < n; i++) {
      const dice = hashSeed(`${state.seed}note${i}`);
      const text = NOTES[dice % NOTES.length].replace('{d}', spots.length ? nameOf(spots[(dice >>> 6) % spots.length].item).split(',')[0] : 'it');
      const o = new T.Mesh(new T.PlaneGeometry(0.085, 0.085), noteFace(text, NOTE_COLOURS[(dice >>> 3) % NOTE_COLOURS.length]));
      const on = spots[(dice >>> 8) % Math.max(1, spots.length)];
      if (i % 3 === 0 || !on) o.position.set(-2.95 + ((dice >>> 5) % 100) / 100 * 1.5, 1.25 + ((dice >>> 12) % 100) / 100 * 0.2 - 0.12 * (state.stage === 1 ? 1 : 0), 0.024); // on the wall behind the bench
      else if (i % 3 === 1) o.position.set(on.x + (((dice >>> 13) % 100) / 100 - 0.5) * on.w * 0.6, on.y + on.h * 0.2, on.z + 0.02);
      else o.position.set(mid + (((dice >>> 10) % 100) / 100 - 0.5) * width * 0.9, place.rows[(dice >>> 17) % place.rows.length] - 0.055, place.front + 0.012);
      o.rotation.set(-0.12, 0, (((dice >>> 21) % 100) / 100 - 0.5) * 0.35);
      group.add(o);
    }
  }
  /** Dust goes grey along the shelves first, and then organises. */
  function fluff(dust, place, mid, width) {
    if (dust < 0.12) return;
    const film = new T.MeshStandardMaterial({ color: '#b5ab97', transparent: true, opacity: Math.min(0.75, dust * 0.9), roughness: 1, depthWrite: false });
    for (const y of place.rows) { const o = new T.Mesh(new T.PlaneGeometry(width, place.depth), film); o.rotation.x = -Math.PI / 2; o.position.set(mid, y + 0.002, place.front - place.depth / 2); o.receiveShadow = true; group.add(o); }
    const n = Math.round((dust - 0.12) * 26);
    const grey = new T.MeshStandardMaterial({ color: '#8f8778', roughness: 1, flatShading: true });
    for (let i = 0; i < n; i++) {
      const dice = hashSeed(`fluff${i}`);
      const o = new T.Mesh(new T.IcosahedronGeometry(0.018 + (dice % 7) * 0.004, 0), grey);
      o.position.set(mid + (((dice >>> 4) % 100) / 100 - 0.5) * (width + 0.8), 0.018, 0.2 + ((dice >>> 11) % 100) / 100 * 1.1);
      o.scale.y = 0.6;
      group.add(o);
    }
  }
  /** What you have learned: a book for each lesson, and a certificate for everything there is to know about something. */
  function library(state) {
    const read = state.upgrades.filter((id) => upgrades.get(id)?.subject);
    let mesh = null;
    models.book?.scene.traverse((o) => { if (o.isMesh) mesh = o; });
    if (read.length && mesh) {
      const [at, turn, size, up] = [new T.Vector3(), new T.Quaternion(), new T.Vector3(), new T.Vector3(0, 1, 0)];
      const lie = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2);
      const bySubject = {};
      let n = 0;
      for (const { x, y, z, most } of BOOKS) {
        const here = read.slice(n, n + most);
        here.forEach((id, k) => {
          const odd = hashSeed(id);
          const s = 0.92 + (odd % 5) * 0.03;
          turn.setFromAxisAngle(up, ((odd % 41) - 20) * 0.013).multiply(lie);
          (bySubject[upgrades.get(id).subject] ??= []).push(new T.Matrix4().compose(at.set(x, y + THICK * (k + 0.5), z), turn, size.set(s, s, THICK / 0.058)));
        });
        n += here.length;
        if (here.length) { const hit = hitBox(group, 0.22, here.length * THICK + 0.05, 0.28, x, y + (here.length * THICK) / 2, z); hit.userData.kind = 'books'; targets.push(hit); }
      }
      for (const [subject, places] of Object.entries(bySubject)) {
        const books = new T.InstancedMesh(bookShape(mesh.geometry, SUBJECT_INK[subject]), bookPaper, places.length);
        places.forEach((m, k) => books.setMatrixAt(k, m));
        books.castShadow = books.receiveShadow = true;
        group.add(books);
      }
    }
    mastered(state).forEach((id, i) => {
      const [x, y] = [-2.95 + (i % 4) * 0.42, 2.3 - Math.floor(i / 4) * 0.33];
      box(group, 0.39, 0.285, 0.018, x, y, 0.03, paint.wood);
      const paper = new T.Mesh(new T.PlaneGeometry(0.35, 0.248), new T.MeshStandardMaterial({ map: certificateFor(id), roughness: 0.9 }));
      paper.position.set(x, y, 0.041);
      paper.rotation.z = i % 3 === 1 ? 0.012 : 0;
      group.add(paper);
      const hit = hitBox(group, 0.42, 0.31, 0.06, x, y, 0.05);
      Object.assign(hit.userData, { kind: 'books', uid: 'wall' });
      targets.push(hit);
    });
  }

  /** Whatever a neighbour has left here. Everything stands about the middle of the corner, and faces the room. */
  function guest(state) {
    const now = staying(state);
    if (!now) return;
    const o = new T.Group();
    o.position.set(GUEST.x, 0, GUEST.z);
    o.rotation.y = Math.PI / 2;
    group.add(o);
    const paintOf = (colour, more) => new T.MeshStandardMaterial({ color: colour, roughness: 0.8, ...more });
    const crate = (h) => box(o, 0.5, h, 0.46, 0, h / 2, 0, paint.wood);
    const model = (id, y, k, z = 0) => { const m = models[id]?.scene.clone(); if (!m) return null; m.position.set(0, y, z); m.scale.setScalar(k); m.traverse((c) => { if (c.isMesh) c.castShadow = true; }); o.add(m); return m; };
    let tall = 0.9;
    ({
      computers: () => {
        for (let i = 0; i < 5; i++) {
          const [x, y, z] = [((i % 3) - 1) * 0.18, i < 3 ? 0 : 0.42, i < 3 ? 0 : 0.03];
          box(o, 0.16, 0.41, 0.4, x + (i < 3 ? 0 : 0.09), y + 0.205, z, paint.dark);
          box(o, 0.1, 0.3, 0.006, x + (i < 3 ? 0 : 0.09), y + 0.21, z + 0.203, new T.MeshBasicMaterial({ color: ['#e0457b', '#3fc7e0', '#7ddc96', '#f2b33d', '#9b6cf0'][i], toneMapped: false }), { cast: false });
        }
      },
      busstop: () => {
        tall = 2.2;
        cylinder(o, 0.2, 0.06, 0, 0.03, 0, paintOf('#8f8d86')); cylinder(o, 0.03, 2.1, 0, 1.05, 0, paint.steel);
        box(o, 0.42, 0.34, 0.03, 0, 2.0, 0.03, paintOf('#c0392b')); box(o, 0.32, 0.12, 0.006, 0, 2.03, 0.05, paint.white, { cast: false }); box(o, 0.3, 0.42, 0.03, 0, 1.35, 0.03, paint.white); box(o, 0.24, 0.3, 0.006, 0, 1.35, 0.048, paintOf('#2a6078'), { cast: false });
      },
      tank: () => {
        crate(0.5);
        box(o, 0.56, 0.03, 0.36, 0, 0.52, 0, paint.dark); box(o, 0.56, 0.04, 0.36, 0, 0.9, 0, paint.dark);
        box(o, 0.52, 0.05, 0.32, 0, 0.56, 0, paintOf('#a07c4a'));
        [['#ff7a1a', -0.15, 0.7], ['#ffd23d', 0.05, 0.78], ['#ff7a1a', 0.17, 0.66], ['#e8e4d6', -0.04, 0.64], ['#ff9a4d', -0.2, 0.8]].forEach(([colour, x, y], i) => { box(o, 0.06, 0.032, 0.014, x, y, 0.05 - i * 0.04, paintOf(colour), { ry: i }); box(o, 0.02, 0.04, 0.008, x - 0.036 * Math.cos(i), y, 0.05 - i * 0.04 + 0.036 * Math.sin(i), paintOf(colour), { ry: i }); });
        for (const x of [-0.2, 0.14]) box(o, 0.02, 0.2, 0.02, x, 0.68, -0.1, paint.green, { rz: 0.1 });
        const water = box(o, 0.52, 0.34, 0.32, 0, 0.72, 0, new T.MeshStandardMaterial({ color: '#7cc8e8', transparent: true, opacity: 0.32, roughness: 0.1, depthWrite: false }), { cast: false });
        water.renderOrder = 2;
        tall = 0.95;
      },
      stands: () => {
        for (const [x, z, r] of [[-0.17, 0.1, 0.2], [0.17, 0.08, -0.2], [0, -0.13, 0]]) {
          cylinder(o, 0.012, 1.1, x, 0.55, z, paint.dark); box(o, 0.24, 0.02, 0.02, x, 0.02, z, paint.dark, { ry: r }); box(o, 0.02, 0.02, 0.24, x, 0.02, z, paint.dark, { ry: r });
          box(o, 0.3, 0.22, 0.012, x, 1.16, z, paint.dark, { rx: -0.4, ry: r }); box(o, 0.24, 0.17, 0.006, x, 1.17, z + 0.012, paint.white, { rx: -0.4, ry: r, cast: false });
        }
        tall = 1.3;
      },
      boxes: () => { for (const [x, y, z, ry] of [[-0.02, 0, 0, 0.06], [0.03, 0.42, 0.02, -0.12]]) { const b = model('box', y, 0.95, z); if (b) { b.position.x = x; b.rotation.y = ry; } } box(o, 0.2, 0.05, 0.14, -0.05, 0.85, 0.05, paint.red, { ry: 0.4 }); box(o, 0.19, 0.04, 0.13, -0.03, 0.895, 0.05, paint.green, { ry: 0.1 }); tall = 0.95; },
      gerald: () => {
        crate(0.42);
        const fur = paintOf('#d9853b'); const pale = paintOf('#f0c08a');
        cylinder(o, 0.23, 0.07, 0, 0.455, 0, paintOf('#7a4f8a'));
        const loaf = new T.Mesh(new T.SphereGeometry(0.16, 14, 10), fur); loaf.scale.set(1.15, 0.72, 0.85); loaf.position.set(0, 0.56, 0); loaf.castShadow = true; o.add(loaf);
        const head = new T.Mesh(new T.SphereGeometry(0.078, 12, 8), fur); head.position.set(0.14, 0.6, 0.09); o.add(head);
        for (const k of [-1, 1]) { const ear = new T.Mesh(new T.ConeGeometry(0.026, 0.05, 4), fur); ear.position.set(0.14 + k * 0.042, 0.675, 0.09); o.add(ear); box(o, 0.026, 0.005, 0.004, 0.14 + k * 0.03, 0.605, 0.166, paint.dark, { cast: false }); }
        box(o, 0.03, 0.02, 0.012, 0.14, 0.582, 0.163, pale, { cast: false });
        for (let i = 0; i < 6; i++) { const a = 0.4 + i * 0.34; const bit = new T.Mesh(new T.SphereGeometry(0.03, 8, 6), i % 2 ? pale : fur); bit.position.set(-0.19 * Math.cos(a - 0.6), 0.52, 0.17 * Math.sin(a - 0.2)); o.add(bit); }
        tall = 0.7;
      },
      slugs: () => {
        crate(0.4);
        box(o, 0.46, 0.2, 0.34, 0, 0.5, 0, paintOf('#cfd8d2', { transparent: true, opacity: 0.55, depthWrite: false }), { cast: false }); box(o, 0.48, 0.03, 0.36, 0, 0.615, 0, paint.green); box(o, 0.42, 0.06, 0.3, 0, 0.44, 0, paintOf('#4a3a26'));
        [[-0.12, 0.05, 0.4], [0.08, -0.05, 1.7], [0.13, 0.09, 2.6]].forEach(([x, z, ry]) => box(o, 0.09, 0.022, 0.026, x, 0.482, z, paintOf('#6b5a3a'), { ry }));
        box(o, 0.1, 0.024, 0.028, 0.02, 0.23, 0.236, paintOf('#6b5a3a'), { rz: 0.9 }); // this one has ideas
        tall = 0.68;
      },
      marrow: () => { crate(0.36); model('pumpkin', 0.36, 0.5)?.traverse((c) => { if (c.isMesh) c.material = c.material.name === 'grass' ? paint.green : paintOf('#d8641c'); }); box(o, 0.16, 0.1, 0.004, 0.02, 0.2, 0.234, paint.white, { cast: false }); tall = 0.85; },
      backpack: () => { crate(0.44); model('backpack', 0.44, 1); tall = 0.95; },
    })[now.thing]();
    const hit = hitBox(group, 0.6, tall, 0.6, GUEST.x, tall / 2, GUEST.z);
    hit.userData.kind = 'guest';
    targets.push(hit);
  }

  /** The Pile. It is on the right as you come in, and it is not in the way, yet. */
  function heap(state) {
    if (!state.pile.length) return;
    let [layer, across, tall] = [0, 0, 0];
    let next = 0;
    state.pile.slice(0, 15).forEach((p, i) => {
      const def = hardware.get(p.id);
      const w = def.u ? 0.46 : Math.min(0.42, 0.14 + (def.cells ?? 1) * 0.07);
      const h = def.u ? 0.06 * def.u + 0.03 : 0.07 + (hashSeed(p.id) % 5) * 0.022;
      if (across + w > 0.95) { layer += tall; [across, tall] = [0, 0]; next++; }
      const o = box(group, w - 0.02, h, 0.3 + (p.uid % 3) * 0.05, 1.33 + across + w / 2, layer + h / 2, 6.32 + ((p.uid * 7) % 5) * 0.02, new T.MeshStandardMaterial({ color: ['#4a5257', '#59636a', '#3d4448', '#6a665c'][p.uid % 4], roughness: 0.8 }), { ry: (((p.uid * 13) % 20) - 10) / 45 });
      box(o, (w - 0.02) * 0.5, h * 0.3, 0.004, -w * 0.12, 0, (0.3 + (p.uid % 3) * 0.05) / 2 + 0.002, paint.dark, { cast: false });
      if (i % 2) cable([[1.4 + across, layer + h / 2, 6.5], [1.42 + across, Math.max(0.02, layer - 0.05), 6.58], [1.5 + across, 0.02, 6.62]], '#59636a');
      if (p.listed !== null) { const tag = new T.Mesh(new T.PlaneGeometry(0.1, 0.05), new T.MeshStandardMaterial({ map: labelFor('FOR SALE') })); tag.position.set(0, h * 0.2, (0.3 + (p.uid % 3) * 0.05) / 2 + 0.006); o.add(tag); }
      across += w;
      tall = Math.max(tall, h);
    });
    const high = Math.max(0.3, layer + tall);
    const hit = hitBox(group, 1.02, high + 0.06, 0.62, 1.78, high / 2, 6.34);
    hit.userData.kind = 'pile';
    targets.push(hit);
  }

  /** Things too big for the shelf: the generator on the drive, the panels on the roof, the batteries on the wall. */
  function spotted(state, levels, d) {
    const seen = {};
    state.hw.forEach((item, i) => {
      const { spot } = hardware.get(item.id);
      if (!spot || spot === 'house' || spot === 'garden') return; // drawn where they live
      const n = seen[spot] = (seen[spot] ?? -1) + 1;
      const aim = (w, h, d, x, y, z) => { const hit = hitBox(group, w, h, d, x, y, z); Object.assign(hit.userData, { kind: 'device', uid: item.uid }); targets.push(hit); };
      if (spot === 'outside') {
        box(group, 0.86, 0.62, 0.86, -2.95, 0.45, 8.85, new T.MeshStandardMaterial({ color: '#c98f2e', roughness: 0.6 }));
        box(group, 0.92, 0.1, 0.92, -2.95, 0.09, 8.85, paint.dark); box(group, 0.7, 0.05, 0.7, -2.95, 0.78, 8.85, paint.dark);
        for (let k = 0; k < 6; k++) box(group, 0.01, 0.03, 0.6, -2.515, 0.3 + k * 0.06, 8.75, paint.dark);
        cylinder(group, 0.035, 0.34, -3.2, 0.95, 9.1, paint.steel); cylinder(group, 0.05, 0.03, -2.72, 0.82, 8.7, paint.red);
        box(group, 0.012, 0.16, 0.16, -2.515, 0.62, 9.15, paint.white);
        led(state.generator.on ? 'ok' : levels[i] === 'ok' ? 'off' : levels[i], -2.505, 0.64, 9.15);
        aim(0.98, 0.95, 0.98, -2.95, 0.48, 8.85);
      } else if (spot === 'roof') {
        const [x, z, y] = [-2.35 + (n % 3) * 2.35, n < 3 ? 6.35 : 4.75, n < 3 ? 4.02 : 4.42];
        const tilt = new T.Group();
        tilt.position.set(x, y, z);
        tilt.rotation.x = 0.62;
        group.add(tilt);
        for (let k = 0; k < 4; k++) { box(tilt, 0.53, 0.03, 1.15, -0.83 + k * 0.555, 0, 0, cell); box(tilt, 0.55, 0.02, 1.17, -0.83 + k * 0.555, -0.012, 0, paint.steel); }
        for (const k of [-1, 1]) box(group, 0.05, y - 3.3, 0.05, x + k * 0.9, (y + 3.3) / 2 - 0.05, z - 0.3, paint.steel);
        if (n) return;
        // The way up. You are not allowed up, but you may look at the ladder.
        for (const k of [-1, 1]) box(group, 0.04, 3.7, 0.05, -3.25 + k * 0.19, 1.83, 7.42, paint.steel, { rx: -0.13 });
        for (let k = 0; k < 11; k++) box(group, 0.36, 0.03, 0.03, -3.25, 0.3 + k * 0.32, 7.62 - k * 0.042, paint.steel);
        aim(0.5, 2.2, 0.5, -3.25, 1.1, 7.5);
      } else if (spot === 'mast') {
        // On the pillar by the garage door, above the bin, where it can see over the roof. Everything that wants the sky shares it.
        const [x, z, top] = [2.66, 7.5, 4.55];
        const black = colour('#22282b');
        const gps = item.id === 'gpsantenna';
        const lane = { gpsantenna: 0, discone: 1 }[item.id] ?? 2;
        if (!n) {
          cylinder(group, 0.024, top - 1.62, x, (top + 1.62) / 2, z, paint.steel);
          for (const y of [2.05, 2.85]) { box(group, 0.05, 0.05, 0.3, x, y, z - 0.15, paint.steel); box(group, 0.16, 0.16, 0.015, x, y, 7.21, paint.steel); }
        }
        if (gps) {
          // The dome: a white mushroom on a flange.
          cylinder(group, 0.085, 0.025, x, top + 0.01, z, paint.steel);
          cylinder(group, 0.1, 0.06, x, top + 0.05, z, paint.white);
          const dome = new T.Mesh(new T.SphereGeometry(0.1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), paint.white);
          dome.position.set(x, top + 0.08, z); dome.castShadow = true;
          group.add(dome);
          // The box where the lightning is meant to stop.
          box(group, 0.17, 0.22, 0.1, x, 1.75, z + 0.06, colour('#aeb6ae')); box(group, 0.1, 0.05, 0.004, x, 1.79, z + 0.112, paint.red, { cast: false });
          led(levels[i], x + 0.05, 1.7, z + 0.114);
        } else if (item.id === 'discone') {
          // An umbrella that has met the wind, out on an arm of its own.
          const [ax, ay] = [x + 0.42, 3.95];
          box(group, 0.46, 0.03, 0.03, x + 0.2, 3.5, z, paint.steel);
          cylinder(group, 0.014, 0.5, ax, 3.72, z, paint.steel);
          cylinder(group, 0.022, 0.05, ax, ay, z, black);
          const rod = (from, to) => { const [p, q] = [new T.Vector3(...from), new T.Vector3(...to)]; const o = new T.Mesh(new T.CylinderGeometry(0.004, 0.004, p.distanceTo(q), 5), paint.steel); o.position.copy(p).lerp(q, 0.5); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), q.clone().sub(p).normalize()); o.castShadow = true; group.add(o); };
          for (let k = 0; k < 8; k++) { const [c, q] = [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)]; rod([ax, ay + 0.03, z], [ax + c * 0.19, ay + 0.03, z + q * 0.19]); rod([ax, ay, z], [ax + c * 0.21, ay - 0.36, z + q * 0.21]); }
          rod([ax, ay, z], [ax, ay + 0.42, z]);
        } else {
          // A white box with a coaster of sunshine and a whip. No cable: that is the point of it.
          box(group, 0.15, 0.19, 0.07, x, 3.05, z + 0.06, paint.white);
          box(group, 0.19, 0.012, 0.15, x, 3.2, z + 0.09, cell, { rx: 0.6 });
          cylinder(group, 0.007, 0.42, x - 0.06, 3.35, z + 0.06, black);
          led(levels[i], x + 0.045, 3.0, z + 0.098);
        }
        if (lane < 2) {
          // Down the pole, through the wall, along under the roof timbers, and in at the top of the rack, side by side.
          const by = lane * 0.018;
          const start = gps ? top : 3.5;
          const over = d.stage.rackU ? RACK.x + RACK.width * (0.82 - lane * 0.06) : -1.06 - lane * 0.03;
          const lands = d.stage.rackU ? RACK.bottom + d.stage.rackU * RACK.unit + 0.06 : 2.4;
          cable([[x, start, z + 0.028], [x + 0.03 + by, (start + 2.6) / 2, z + 0.03], [x + 0.03 + by, 2.3, z + 0.03], [x + by, 1.86, z + 0.06]], '#22282b', 0.007);
          cable([[x + 0.06 + by, 1.86, z + 0.05], [x + 0.09 + by, 2.2, 7.4], [x + 0.09 + by, 2.5, 7.25], [x + 0.09 + by, 2.56, 7.0]], '#22282b', 0.007);
          box(group, 0.014, 0.014, 6.6 + by, x + 0.09 + by, 2.845, 3.68 - by / 2, black); box(group, 0.014, 0.3, 0.014, x + 0.09 + by, 2.7, 6.97, black);
          box(group, x + 0.09 + by - over, 0.014, 0.014, (x + 0.09 + by + over) / 2, 2.845, 0.38 - by, black);
          cable([[over, 2.845, 0.38 - by], [over + 0.02, 2.6 + (d.stage.rackU ? 0 : 0.1), 0.38 - by], [over - 0.01, (2.6 + lands) / 2, 0.36 - by], [over, lands, 0.35 - by]], '#22282b', 0.007);
        }
        if (gps && pigeonOn(state)) {
          const bird = new T.Group();
          bird.position.set(x, top + 0.25, z);
          bird.rotation.y = 0.7;
          group.add(bird);
          const grey = colour('#7d8790');
          const blob = (r, bx, by, bz, m, sx = 1, sy = 1, sz = 1) => { const o = new T.Mesh(new T.SphereGeometry(r, 14, 10), m); o.position.set(bx, by, bz); o.scale.set(sx, sy, sz); o.castShadow = true; bird.add(o); return o; };
          blob(0.085, 0, 0, 0, grey, 0.85, 0.85, 1.35).rotation.x = -0.35;
          blob(0.045, 0, 0.115, 0.085, colour('#4f6b63'), 1, 1.25, 1); blob(0.036, 0, 0.165, 0.095, colour('#59636a'));
          box(bird, 0.012, 0.01, 0.03, 0, 0.16, 0.14, colour('#c98f2e')); box(bird, 0.09, 0.015, 0.13, 0, -0.03, -0.15, colour('#59636a'), { rx: 0.25 });
          for (const k of [-1, 1]) { blob(0.007, k * 0.03, 0.172, 0.115, colour('#e8742c')); cylinder(bird, 0.005, 0.07, k * 0.03, -0.09, 0.01, colour('#b5534a')); }
        }
        // Each has its own part of the pole to aim at, all of it above the door button, which is on the same pillar.
        const parts = ['gpsantenna', 'discone', 'loranode'].filter((id) => state.hw.some((x) => x.id === id));
        const high = 1.35 / parts.length;
        aim(0.3, high, 0.34, x, 1.645 + high * (parts.indexOf(item.id) + 0.5), z + 0.03);
      } else if (spot === 'street') {
        // Just inside the gate, with its doors to the drive and its back to the hedge.
        const { x, z } = CABINET;
        const green = colour('#2f6e48');
        const dead = levels[i] === 'bad';
        box(group, 0.44, 0.06, 0.96, x, 0.03, z, colour('#a7a49b'));
        box(group, 0.36, 1.12, 0.86, x, 0.62, z, green); box(group, 0.44, 0.05, 0.94, x, 1.2, z, colour('#24573a'));
        box(group, 0.006, 1.02, 0.012, x - 0.182, 0.62, z, colour('#1c452e'), { cast: false });
        for (const k of [-1, 1]) { box(group, 0.02, 0.12, 0.025, x - 0.19, 0.66, z + k * 0.05, paint.steel, { cast: false }); for (let v = 0; v < 5; v++) box(group, 0.008, 0.012, 0.26, x - 0.182, 0.24 + v * 0.03, z + k * 0.22, colour('#1c452e'), { cast: false }); }
        // A light for every stop on the ring, in the order you would walk past them.
        box(group, 0.008, 0.12, 0.66, x - 0.183, 0.98, z, colour('#14210b'), { cast: false });
        d.ring.stops.forEach((stop, k) => led(dead || !stop.reached ? 'off' : stop.lit ? 'ok' : 'bad', x - 0.19, 1.005 - (k > 5 ? 0.05 : 0), z + (k > 5 ? 11 - k : k) * 0.11 - 0.275));
        aim(0.46, 1.24, 0.98, x, 0.62, z);
      } else if (spot === 'dish') {
        // The other pillar, over the charger, with its back to the solar panels.
        const [x, z] = [-2.88, 7.5];
        cylinder(group, 0.026, 1.2, x, 2.95, z, paint.steel);
        for (const y of [2.46, 2.95]) { box(group, 0.05, 0.05, 0.3, x, y, z - 0.15, paint.steel); box(group, 0.16, 0.16, 0.015, x, y, 7.21, paint.steel); }
        if (models.dish) {
          const o = models.dish.scene.clone(true);
          const moved = state.active.some((k) => k.id === 'dish-nudged');
          o.scale.setScalar(0.62);
          o.position.set(x, 3.5, z);
          o.rotation.y = moved ? 1.9 : Math.PI + 0.35;
          o.traverse((m) => { if (m.isMesh) m.castShadow = true; });
          group.add(o);
        }
        box(group, 0.15, 0.2, 0.08, x, 2.68, z + 0.05, paint.white);
        led(levels[i], x + 0.045, 2.63, z + 0.094);
        // In through the wall, and along the ceiling to the router, or to the top of the rack.
        const over = d.stage.rackU ? RACK.x + RACK.width * 0.66 : -1.0;
        const lands = d.stage.rackU ? RACK.bottom + d.stage.rackU * RACK.unit + 0.06 : 2.4;
        cable([[x, 3.5, z - 0.03], [x - 0.035, 3.1, z], [x - 0.035, 2.9, z + 0.02], [x, 2.78, z + 0.05]], WHITE_LEAD, 0.006);
        cable([[x - 0.03, 2.59, z + 0.05], [x - 0.08, 2.56, 7.4], [x - 0.09, 2.58, 7.22], [x - 0.09, 2.6, 7.0]], WHITE_LEAD, 0.006);
        box(group, 0.012, 0.26, 0.012, x - 0.09, 2.72, 6.97, paint.white); box(group, 0.012, 0.012, 6.55, x - 0.09, 2.845, 3.7, paint.white);
        box(group, over - x + 0.09, 0.012, 0.012, (over + x - 0.09) / 2, 2.845, 0.43, paint.white);
        cable([[over, 2.845, 0.43], [over + 0.015, 2.65, 0.42], [over - 0.01, (2.6 + lands) / 2, 0.38], [over, lands, 0.36]], WHITE_LEAD, 0.006);
        aim(0.3, 0.8, 0.34, x, 2.62, z + 0.03);
      } else if (spot === 'nook') {
        // Small boxes on the wall by the router.
        const x = -1.78 - n * 0.24;
        const y = 2.34;
        if (item.id === 'ltebox') {
          box(group, 0.17, 0.12, 0.035, x, y, 0.02, paint.white);
          for (const k of [-1, 1]) cylinder(group, 0.007, 0.17, x + k * 0.065, y + 0.13, 0.02, paint.dark);
        } else {
          box(group, 0.12, 0.06, 0.015, x, y, 0.008, paint.steel);
          box(group, 0.1, 0.034, 0.018, x, y, 0.026, paint.dark); box(group, 0.024, 0.02, 0.01, x - 0.06, y, 0.026, paint.steel);
        }
        led(levels[i], x + 0.04, y - (item.id === 'ltebox' ? 0.035 : 0), 0.042);
        cable([[x + 0.05, y - 0.02, 0.02], [x + 0.09, y - 0.1, 0.02], [-1.5, 2.2, 0.025], [-1.2, 2.3, 0.05]], n % 2 ? '#59636a' : WHITE_LEAD, 0.004);
        aim(0.21, 0.3, 0.12, x, y + 0.04, 0.05);
      } else if (spot === 'ap') {
        const lit = d.poe.loads.find((k) => k.item === item)?.on;
        const ring = () => { const o = new T.Mesh(new T.TorusGeometry(0.034, 0.004, 8, 32), new T.MeshBasicMaterial({ color: !lit ? '#59636a' : d.network.up ? '#5aa9ff' : LED.bad, toneMapped: false })); group.add(o); return o; };
        if (!n) {
          const [x, y] = [-1.35, 2.4];
          cylinder(group, 0.125, 0.02, x, y, 0.012, paint.white, { rx: Math.PI / 2 });
          cylinder(group, 0.095, 0.022, x, y, 0.032, paint.white, { rx: Math.PI / 2, top: 0.118 });
          ring().position.set(x, y, 0.044);
          cable([[x, y + 0.11, 0.014], [x, y + 0.35, 0.012], [x, 3.05, 0.012]], WHITE_LEAD, 0.005);
          aim(0.27, 0.27, 0.08, x, y, 0.045);
        } else {
          const [x, y, z, room] = n === 1 ? [7.7, 2.55, 5.7, 'kitchen'] : [6.5, UPSTAIRS + 2.43, 4.2, 'landing'];
          cylinder(group, 0.125, 0.02, HOME_X + x, y - 0.012, z, paint.white);
          cylinder(group, 0.118, 0.022, HOME_X + x, y - 0.032, z, paint.white, { top: 0.125 });
          const o = ring(); o.position.set(HOME_X + x, y - 0.045, z); o.rotation.x = Math.PI / 2;
          aim(0.3, 0.12, 0.3, HOME_X + x, y - 0.05, z);
          targets.at(-1).userData.room = room;
        }
      } else if (spot === 'cam') {
        // Over the garage door, on the back of the house, and above the front door, on the inside.
        const [x, y, z, turn, room] = [[0.5, 2.72, 7.2, -0.1, null], [HOME_X + 11.1, 2.3, 9.34, -0.3, 'garden'], [HOME_X + 7.2, 2.3, 0.14, -0.55, 'hall']][n];
        const lit = d.poe.loads.find((k) => k.item === item)?.on;
        const eye = new T.Group();
        eye.position.set(x, y, z); eye.rotation.y = turn;
        group.add(eye);
        cylinder(eye, 0.045, 0.02, 0, 0, 0.0, paint.white, { rx: Math.PI / 2 }); cylinder(eye, 0.012, 0.09, 0, 0, 0.05, paint.white, { rx: Math.PI / 2 });
        const barrel = new T.Group(); barrel.position.set(0, -0.02, 0.15); barrel.rotation.x = 0.35; eye.add(barrel);
        cylinder(barrel, 0.042, 0.17, 0, 0, 0, paint.white, { rx: Math.PI / 2 }); cylinder(barrel, 0.036, 0.012, 0, 0, 0.088, paint.dark, { rx: Math.PI / 2 });
        box(barrel, 0.09, 0.008, 0.2, 0, 0.046, 0.01, paint.white);
        const dot = new T.Mesh(new T.SphereGeometry(0.006, 8, 6), new T.MeshBasicMaterial({ color: lit ? LED.bad : '#22282b', toneMapped: false })); dot.position.set(0.022, 0, 0.095); barrel.add(dot);
        aim(0.26, 0.24, 0.34, x, y - 0.02, z + 0.13);
        if (room) targets.at(-1).userData.room = room;
      } else {
        const z = 2.62 - n * 0.6;
        box(group, 0.16, 0.95, 0.5, 3.5, 1.96, z, paint.white); box(group, 0.01, 0.5, 0.05, 3.415, 2.04, z, paint.dark);
        led(levels[i], 3.41, 1.64, z); // high enough to clear the back of the printer's bench
        cylinder(group, 0.014, 0.56, 3.56, 2.7, z, paint.steel);
        if (!n) { box(group, 0.14, 0.4, 0.34, 3.51, 2.45, 3.12, paint.cabinet); }
        aim(0.22, 1.0, 0.54, 3.48, 1.96, z);
      }
    });
  }

  /** What the digging has done to the street: a dark strip in the pavement, a lid at every stop, and cones round whatever is open. */
  function pavement(state, d) {
    const { dug, dig } = state.ring;
    if (!dug.length && !dig) return;
    const patch = colour('#3a3d3f'); const orange = colour('#ff6a13'); const lid = colour('#59636a');
    const at = (n) => (n === 0 || n > STOPS.length ? [CABINET.x - 0.5, 15.3] : [STOPS[n - 1].x, STOPS[n - 1].z]);
    const cone = (x, z) => { cylinder(group, 0.15, 0.03, x, 0.025, z, orange); cylinder(group, 0.1, 0.46, x, 0.26, z, orange, { top: 0.025 }); cylinder(group, 0.072, 0.09, x, 0.31, z, paint.white, { top: 0.055 }); };
    const strip = (n, m) => {
      const [[ax, az], [bx, bz]] = [at(n - 1), at(n)];
      box(group, Math.abs(bx - ax) + 0.4, 0.012, Math.abs(bz - az) + 0.4, (ax + bx) / 2, 0.008, (az + bz) / 2, m, { cast: false });
      if (n === 1 || n === STRETCHES) box(group, 0.3, 0.012, 15.3 - CABINET.z, CABINET.x - 0.5, 0.01, (15.3 + CABINET.z) / 2, m, { cast: false });
    };
    for (const n of dug) strip(n, patch);
    const open = [...d.ring.cuts, ...(dig ? [dig.n] : [])];
    for (const n of open) {
      const [[ax, az], [bx, bz]] = [at(n - 1), at(n)];
      const [mx, mz] = [(ax + bx) / 2, (az + bz) / 2];
      box(group, 1.5, 0.014, 1.0, mx, 0.02, mz, colour('#4a3520'), { cast: false });
      for (const [cx, cz] of [[-1.1, -0.75], [1.1, -0.75], [-1.1, 0.75], [1.1, 0.75]]) cone(mx + cx, mz + cz);
      for (const k of [-0.75, 0.75]) { box(group, 1.9, 0.14, 0.03, mx, 0.86, mz + k, paint.white); for (let i = 0; i < 4; i++) box(group, 0.24, 0.145, 0.034, mx - 0.72 + i * 0.48, 0.86, mz + k, paint.red); for (const e of [-0.85, 0.85]) box(group, 0.05, 0.9, 0.05, mx + e, 0.45, mz + k, orange); }
    }
    // A small green post by each lid, with a light on top, so that you can see round the ring from the gate.
    for (const stop of d.ring.stops) if (stop.reached) {
      const back = stop.z > 20 ? 0.75 : -0.75;
      box(group, 0.62, 0.014, 0.46, stop.x, 0.018, stop.z, lid, { cast: false });
      cylinder(group, 0.075, 0.95, stop.x, 0.475, stop.z + back, colour('#2f6e48'));
      const lamp = new T.Mesh(new T.SphereGeometry(0.1, 12, 8), new T.MeshBasicMaterial({ color: stop.lit ? LED.ok : LED.bad, toneMapped: false }));
      lamp.position.set(stop.x, 1.02, stop.z + back);
      group.add(lamp);
    }
  }

  /** Upgrades you can see. The garage fills up with them. */
  function extras(state) {
    const has = (id) => state.upgrades.includes(id);
    const add = {
      wireless: () => { cylinder(group, 0.004, 0.55, -3.42, 1.22, 3.62, paint.steel, { rx: 0.5 }); cylinder(group, 0.004, 0.55, -3.42, 1.22, 3.3, paint.steel, { rx: -0.5 }); },
      catbox: () => { const card = new T.MeshStandardMaterial({ color: '#b98a56', roughness: 0.95 }); box(group, 0.5, 0.02, 0.62, CAT_BED.x, 0.012, CAT_BED.z, card); for (const k of [-1, 1]) { box(group, 0.02, 0.24, 0.62, CAT_BED.x + k * 0.25, 0.12, CAT_BED.z, card); box(group, 0.5, 0.24, 0.02, CAT_BED.x, 0.12, CAT_BED.z + k * 0.31, card); } box(group, 0.44, 0.03, 0.56, CAT_BED.x, 0.04, CAT_BED.z, paint.red); },
      mat: () => box(group, 1.3, 0.015, 0.6, -1.9, 0.012, 1.15, paint.dark),
      labels: () => box(group, 0.09, 0.05, 0.14, -1.2, 0.885, 0.6, paint.cloth),
      biscuits: () => cylinder(group, 0.08, 0.13, -3.36, 0.89, 2.86, paint.cloth),
      doormat: () => box(group, 0.7, 0.012, 1.0, -3.1, 0.012, 4.9, paint.wood),
      trolley: () => { box(group, 0.4, 1.15, 0.03, -3.45, 0.6, 4.02, paint.red, { ry: Math.PI / 2, rz: 0 }); box(group, 0.25, 0.02, 0.4, -3.33, 0.04, 4.02, paint.steel); for (const z of [3.8, 4.24]) cylinder(group, 0.1, 0.05, -3.49, 0.1, z, paint.dark, { rx: Math.PI / 2 }); },
      whiteboard: () => { box(group, 0.03, 0.8, 1.2, 3.57, 1.75, 6.25, paint.steel); box(group, 0.01, 0.74, 1.14, 3.55, 1.75, 6.25, paint.white); for (let i = 0; i < 5; i++) box(group, 0.004, 0.012, 0.25 + ((i * 37) % 50) / 100, 3.543, 1.98 - i * 0.1, 6.1 + (i % 2) * 0.2, i % 2 ? paint.red : paint.cloth); },
      rug: () => box(group, 0.03, 0.95, 1.35, -3.57, 1.9, 0.95, colour('#76504a')),
      chair: () => { box(group, 0.5, 0.09, 0.5, -2.1, 0.47, 1.75, paint.cloth); box(group, 0.5, 0.6, 0.08, -2.1, 0.8, 2.02, paint.cloth); cylinder(group, 0.03, 0.4, -2.1, 0.24, 1.75, paint.steel); for (const a of [0, 1.57]) box(group, 0.5, 0.04, 0.05, -2.1, 0.05, 1.75, paint.dark, { ry: a }); },
      toolkit: () => { box(group, 0.45, 0.85, 0.7, 3.33, 0.43, 2.55, paint.red); for (let i = 0; i < 4; i++) box(group, 0.02, 0.02, 0.5, 3.1, 0.2 + i * 0.19, 2.55, paint.steel); },
      dehumidifier: () => {
        const [x, z] = [1.56, 0.17];
        box(group, 0.24, 0.36, 0.22, x, 0.4, z, paint.white);
        for (let k = 0; k < 6; k++) box(group, 0.18, 0.014, 0.012, x, 0.36 + k * 0.032, z + 0.112, paint.steel, { rx: 0.5 });
        // The tank, with today's garage in it.
        box(group, 0.24, 0.17, 0.2, x, 0.125, z, paint.dark);
        box(group, 0.15, 0.1, 0.006, x, 0.12, z + 0.102, colour('#6fb7d6', { roughness: 0.2 }));
        for (const k of [-0.08, 0.08]) box(group, 0.03, 0.04, 0.18, x + k, 0.02, z, paint.dark);
        for (const k of [-0.06, 0.06]) box(group, 0.014, 0.04, 0.02, x + k, 0.6, z, paint.dark);
        box(group, 0.134, 0.014, 0.02, x, 0.622, z, paint.dark);
        led('ok', x + 0.08, 0.565, z + 0.112);
      },
      aircon: () => { box(group, 0.42, 0.8, 0.38, -3.0, 0.4, 6.7, paint.white); box(group, 0.3, 0.1, 0.01, -3.0, 0.62, 6.505, paint.dark); },
      robot: () => cylinder(group, 0.17, 0.08, 0.9, 0.05, 6.5, paint.dark),
      crashcart: () => {
        // Drawn facing forwards, then turned to face the room.
        const o = new T.Group();
        o.position.set(CART.x, 0, CART.z);
        o.rotation.y = -Math.PI / 2;
        group.add(o);
        for (const y of [0.25, 0.8]) box(o, 0.5, 0.03, 0.4, 0, y, 0, paint.steel);
        for (const x of [-0.22, 0.22]) for (const z of [-0.17, 0.17]) box(o, 0.025, 0.8, 0.025, x, 0.4, z, paint.steel);
        box(o, 0.16, 0.012, 0.12, 0, 0.821, -0.1, paint.dark); box(o, 0.04, 0.08, 0.03, 0, 0.86, -0.12, paint.dark);
        box(o, 0.4, 0.27, 0.03, 0, 1.02, -0.1, paint.dark); box(o, 0.37, 0.235, 0.004, 0, 1.02, -0.083, colour('#24476e'), { cast: false });
        box(o, 0.34, 0.016, 0.12, 0, 0.823, 0.09, paint.dark);
      },
      plaque: () => box(group, 0.3, 0.15, 0.02, 1.9, 2.55, 0.02, new T.MeshStandardMaterial({ color: '#c9a24a', metalness: 0.7, roughness: 0.35 })),
      sign: () => { const map = labelFor('COMPUTERS MENDED'); box(group, 0.05, 1.3, 0.05, 2.95, 0.65, 14.4, paint.wood); for (const k of [0, Math.PI]) { const o = new T.Mesh(new T.PlaneGeometry(1.3, 1.3 / map.ratio), new T.MeshStandardMaterial({ map })); o.position.set(2.95, 1.42, 14.4 + (k ? -0.03 : 0.03)); o.rotation.y = k; group.add(o); } },
      greenhouse: () => {
        const pane = new T.MeshStandardMaterial({ color: '#cfe8e0', transparent: true, opacity: 0.32, roughness: 0.2 });
        cylinder(group, 0.09, 0.5, 3.45, 2.05, 7.35, paint.steel, { rx: Math.PI / 2 });
        cylinder(group, 0.09, 1.9, 4.35, 2.05, 7.6, paint.steel, { rz: Math.PI / 2 });
        box(group, 1.7, 2.1, 1.7, 6.1, 1.05, 8.2, pane, { cast: false });
        for (const k of [-1, 1]) box(group, 1.8, 0.03, 1.02, 6.1, 2.33, 8.2 + k * 0.44, pane, { cast: false, rx: k * 0.52 });
        for (const x of [5.25, 6.1, 6.95]) for (const z of [7.35, 9.05]) box(group, 0.05, 2.1, 0.05, x, 1.05, z, paint.white);
        for (const x of [5.6, 6.1, 6.6]) { cylinder(group, 0.16, 1.7, x, 0.85, 8.2, paint.green, { top: 0.08 }); for (let i = 0; i < 4; i++) cylinder(group, 0.05, 0.08, x + (i % 2 ? 0.14 : -0.14), 0.9 + i * 0.22, 8.34, paint.red); }
      },
      coldaisle: () => {
        // It is a shower curtain, on a rail, down the side of the rack.
        const film = new T.MeshStandardMaterial({ color: '#cfe3ea', transparent: true, opacity: 0.4, roughness: 0.25, side: T.DoubleSide, depthWrite: false });
        const x = 1.415;
        cylinder(group, 0.01, 0.66, x, 2.12, 0.34, paint.steel, { rx: Math.PI / 2 });
        for (let k = 0; k < 9; k++) {
          const z = 0.05 + k * 0.072;
          box(group, 0.004, 1.95, 0.078, x, 1.12, z, film, { cast: false, ry: k % 2 ? 0.45 : -0.45 });
          if (k % 2) cylinder(group, 0.016, 0.006, x, 2.12, z, paint.white, { rx: Math.PI / 2 });
        }
      },
    };
    for (const id of Object.keys(add)) if (id === 'catbox' ? hasBed(state) : has(id)) add[id]();
  }

  function animate(time, moving) {
    for (const b of blinkers) {
      const t = (time + b.at) % 2;
      b.material.color.copy(b.colour).multiplyScalar(moving && ((t > 1.36 && t < 1.44) || (t > 1.6 && t < 1.68)) ? 0.35 : 1);
    }
    if (moving) for (const o of spinners) o.rotation.z = time * 14;
  }
  return { sync, animate, targets: () => targets };
}
