// The air in the garage and the cards on the doors: air conditioners, ducts, vents in the house, the controller on the wall, and the readers.
import * as T from '../vendor/three.module.min.js';
import { box, cylinder } from './garage.js';
import { colour } from './bake.js';
import { flow } from './effects.js';
import * as tex from './textures.js';
import { hasReader } from '../engine/access.js';

const [E, S] = [Math.PI / 2, Math.PI];
const [WHITE, GREY, DARK] = ['#eef1ef', '#8d9793', '#23282a'];
/** Where the readers are: which door, which building, x, y, z, and which way they face. */
const READERS = [
  ['garage', 'garage', 2.62, 1.3, 6.985, S], ['garage', 'garage', 2.62, 1.3, 7.215, 0],
  ['house', 'garage', -3.575, 1.3, 4.22, E], ['house', 'house', 11.93, 1.3, 4.36, -E],
];
/** Vents in the house: x, y, z, which way they face. */
const VENTS = [[4.87, 2.2, 1.0, E], [0.08, 2.2, 5.3, E], [7.8, 2.25, 9.13, S], [11.93, 2.25, 1.9, -E]];

export function createAir(garage, home) {
  const built = {}; // name -> { o, moving }
  const lights = {};
  const moving = [];
  const make = (name, parent, draw) => {
    const o = new T.Group();
    o.visible = false;
    parent.add(o);
    built[name] = o;
    draw(o);
    return o;
  };
  const bulb = (name, hex) => (lights[name] ??= new T.MeshBasicMaterial({ color: hex, toneMapped: false }));
  const runs = (name, parent, what) => { const f = flow(what); f.o.visible = false; parent.add(f.o); moving.push({ name, f }); };
  const spins = (name, o, axis, speed) => moving.push({ name, spin: (t) => { o.rotation[axis] = (t * speed) % (S * 2); } });

  // Two wall units and their boxes outside
  [[-3.46, 1.75, E, 2.42], [3.46, 1.35, -E, 2.65]].forEach(([x, z, ry, y], i) => make(`unit${i}`, garage, (o) => {
    const g = new T.Group();
    g.position.set(x, y, z); // the second one clears the wall batteries
    g.rotation.y = ry;
    o.add(g);
    box(g, 1.0, 0.3, 0.2, 0, 0, 0, colour(WHITE)); box(g, 0.96, 0.02, 0.01, 0, 0.08, 0.102, colour(GREY));
    const flap = box(g, 0.86, 0.015, 0.1, 0, -0.14, 0.12, colour(GREY), { rx: 0.7 });
    flap.castShadow = false;
    box(g, 0.1, 0.035, 0.004, 0.36, 0.01, 0.102, bulb('unit', '#7cc4ff'), { cast: false });
    runs('cool', g, { from: [0, -0.16, 0.16], to: [0, -1.1, 1.5], n: 34, spread: 0.42, size: 0.07, speed: 0.42, colour: '#bfe6ff', opacity: 0.42 });
    const out = new T.Group();
    out.position.set(i ? 1.55 : -1.55, 2.66, 7.38);
    o.add(out);
    box(out, 0.8, 0.52, 0.28, 0, 0, 0, colour(WHITE)); for (const k of [-1, 1]) box(out, 0.04, 0.05, 0.34, k * 0.3, -0.28, -0.02, colour(GREY));
    cylinder(out, 0.21, 0.02, -0.13, 0, 0.14, colour(DARK), { rx: E });
    const fan = new T.Group();
    fan.position.set(-0.13, 0, 0.155);
    for (let k = 0; k < 3; k++) box(fan, 0.36, 0.05, 0.006, 0, 0, 0, colour(GREY), { rz: (k * S) / 3, cast: false });
    out.add(fan);
    spins('cool', fan, 'z', 11);
    for (let k = 0; k < 5; k++) box(out, 0.4, 0.008, 0.008, -0.13, -0.16 + k * 0.08, 0.165, colour(WHITE), { cast: false });
  }));
  // The controller
  make('panel', garage, (o) => {
    box(o, 0.03, 0.26, 0.36, -3.575, 1.45, 2.36, colour(WHITE));
    box(o, 0.004, 0.15, 0.28, -3.558, 1.475, 2.36, bulb('panel', '#8fd0a4'), { cast: false });
    for (let k = 0; k < 4; k++) box(o, 0.01, 0.03, 0.05, -3.558, 1.355, 2.25 + k * 0.073, colour(GREY), { cast: false });
  });
  // The heat pump: a tank by the house door, and a duct over the top of everything
  const pipe = (o, r, from, to, material = '#b9c2c4') => {
    const [a, b] = [new T.Vector3(...from), new T.Vector3(...to)];
    const p = new T.Mesh(new T.CylinderGeometry(r, r, a.distanceTo(b), 14), colour(material, { metalness: 0.5, roughness: 0.45 }));
    p.position.copy(a).lerp(b, 0.5);
    p.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    p.castShadow = true;
    o.add(p);
    const rings = Math.floor(a.distanceTo(b) / 0.5);
    for (let i = 1; i < rings; i++) { const ring = new T.Mesh(new T.TorusGeometry(r + 0.004, 0.009, 6, 16), colour(GREY)); ring.position.copy(a).lerp(b, i / rings); ring.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), b.clone().sub(a).normalize()); o.add(ring); }
  };
  make('ducts', garage, (o) => {
    box(o, 0.62, 0.16, 0.44, 0.97, 2.62, 0.45, colour(WHITE)); // the hood over the rack
    pipe(o, 0.12, [0.66, 2.62, 0.45], [-3.34, 2.62, 0.45]); pipe(o, 0.12, [-3.34, 2.62, 0.33], [-3.34, 2.62, 5.66]); pipe(o, 0.12, [-3.22, 2.62, 5.66], [-3.75, 2.62, 5.66]);
    runs('heat', o, { from: [-3.34, 2.45, 0.6], to: [-3.34, 2.45, 5.6], n: 14, spread: 0.03, size: 0.06, speed: 0.22, colour: '#ffb27a', opacity: 0.7 });
  });
  for (const [x, y, z, ry] of VENTS) {
    const g = new T.Group();
    g.position.set(x, y, z);
    g.rotation.y = ry;
    (built.vents ??= make('vents', home, () => {})).add(g);
    box(g, 0.46, 0.2, 0.02, 0, 0, 0.01, colour(WHITE), { cast: false });
    for (let k = 0; k < 5; k++) box(g, 0.4, 0.012, 0.03, 0, -0.07 + k * 0.035, 0.025, colour(GREY), { rx: 0.5, cast: false });
    runs('heat', g, { from: [0, 0, 0.05], to: [0, -0.45, 0.9], n: 14, spread: 0.2, size: 0.07, speed: 0.3, colour: '#ffcf9f', opacity: 0.5 });
  }
  // The readers
  const label = tex.label('TAP CARD');
  READERS.forEach(([door, where, x, y, z, ry], i) => make(`reader${i}`, where === 'house' ? home : garage, (o) => {
    o.userData.door = door;
    o.position.set(x, y, z);
    o.rotation.y = ry;
    box(o, 0.1, 0.17, 0.03, 0, 0, 0.015, colour(DARK));
    box(o, 0.07, 0.012, 0.004, 0, 0.055, 0.032, bulb(door, '#ff7a6a'), { cast: false });
    const sign = new T.Mesh(new T.PlaneGeometry(0.085, 0.085 / label.ratio), new T.MeshBasicMaterial({ map: label }));
    sign.position.set(0, -0.045, 0.032);
    o.add(sign);
    for (let k = 1; k < 4; k++) { const arc = new T.Mesh(new T.TorusGeometry(0.008 * k, 0.0016, 4, 10, 1.6), colour(WHITE)); arc.position.set(-0.012, 0.012, 0.032); arc.rotation.z = -0.8; o.add(arc); }
  }));

  let signature = '';
  let state = null;
  const flashed = { garage: 0, house: 0 };
  let going = new Set();
  /** Returns true if anything looks different. */
  function sync(s, d) {
    state = s;
    const has = (id) => s.upgrades.includes(id);
    const { climate } = d;
    const next = JSON.stringify([has('splitac'), has('splitac2'), has('heatpump'), has('ducts'), s.stage >= 4, hasReader(s, 'garage'), hasReader(s, 'house'), climate.mode, climate.removed > 0.05, climate.moved > 0, d.power.on]);
    if (next === signature) return false;
    signature = next;
    built.unit0.visible = has('splitac'); built.unit1.visible = has('splitac2');
    built.ducts.visible = has('heatpump'); built.vents.visible = has('heatpump');
    built.vents.children.forEach((g, i) => { g.visible = i === 0 || has('ducts'); });
    built.panel.visible = s.stage >= 4;
    READERS.forEach(([door], i) => { built[`reader${i}`].visible = hasReader(s, door); });
    going = new Set([...(climate.removed > 0.05 ? ['cool'] : []), ...(climate.moved > 0 ? ['heat'] : [])]);
    for (const m of moving) if (m.f) m.f.o.visible = going.has(m.name);
    lights.unit.color.set(going.has('cool') ? '#7cc4ff' : '#4d5a60');
    lights.panel.color.set(!d.power.on ? '#2a3133' : climate.moved ? '#ffb27a' : '#8fd0a4');
    for (const door of ['garage', 'house']) lights[door].color.set(d.power.on ? '#ff7a6a' : '#3a4144');
    return true;
  }
  /** Somebody tapped a card. */
  function tap(door) { if (!state || !hasReader(state, door)) return false; flashed[door] = 1.2; lights[door].color.set('#6fe08c'); return true; }
  function animate(time, dt, still) {
    for (const door of ['garage', 'house']) if (flashed[door] > 0 && (flashed[door] -= dt) <= 0) lights[door].color.set('#ff7a6a');
    if (still) return;
    for (const m of moving) if (going.has(m.name)) (m.f ? m.f.go : m.spin)(time);
  }
  return { sync, tap, animate };
}
