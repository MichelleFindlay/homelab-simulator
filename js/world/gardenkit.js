// The garden office: a computer in the shed, and whatever joins it to the house. Where the shed is comes from house.js.
import * as T from '../vendor/three.module.min.js';
import { box, cylinder } from './garage.js';
import { bake, colour } from './bake.js';
import { hitBox } from './lab.js';
import { hardware } from '../engine/content.js';
import { deviceStatus } from '../ui/format.js';

const LEDS = { ok: '#7ddc96', warn: '#f5c04e', bad: '#ff8f7a', off: '#59636a' };
const [WHITE, STEEL, DARK] = ['#eef1ef', '#8d9793', '#23282a'];
/** Each draws one thing, and returns where its light goes, and the size and middle of the box to aim at. */
const DRAW = {
  // On a bracket beside the shed door, in a weatherproof box with a window.
  shednode(g) { box(g, 0.4, 0.5, 0.2, 12.0, 1.15, 20.62, colour('#c9d0cd')); box(g, 0.32, 0.3, 0.01, 12.0, 1.2, 20.515, colour(DARK)); for (let i = 0; i < 4; i++) box(g, 0.24, 0.012, 0.008, 12.0, 1.12 + i * 0.05, 20.508, colour('#59636a')); box(g, 0.05, 0.9, 0.05, 12.0, 0.45, 20.66, colour('#8a6844')); return [[12.12, 1.02, 20.51], [0.5, 0.7, 0.35, 12.0, 1.1, 20.6]]; },
  // It comes up out of the flower bed at both ends. The middle is where the spade goes.
  gardencable(g) { for (const [x, z, long, ry] of [[12.6, 18.6, 3.9, 0], [12.25, 14.2, 5.0, 0]]) box(g, 0.035, 0.03, long, x, 0.02, z, colour('#d9772b'), { ry }); box(g, 0.4, 0.03, 0.035, 12.42, 0.02, 16.68, colour('#d9772b')); cylinder(g, 0.02, 0.9, 11.75, 0.45, 20.68, colour('#d9772b')); box(g, 0.02, 0.5, 0.3, 12.95, 0.32, 18.0, colour('#f5c04e')); box(g, 0.03, 0.5, 0.03, 12.95, 0.1, 18.0, colour(DARK)); return [[12.93, 0.44, 18.0], [0.35, 0.7, 0.5, 12.85, 0.35, 18.0]]; },
  gardenradio(g) { cylinder(g, 0.025, 2.4, 11.35, 1.2, 20.75, colour(STEEL)); for (const [x, y, z, ry] of [[11.35, 2.35, 20.62, Math.PI], [11.75, 2.55, 9.45, 0]]) { const d = new T.Group(); d.position.set(x, y, z); d.rotation.y = ry; g.add(d); cylinder(d, 0.19, 0.06, 0, 0, 0, colour(WHITE), { rx: Math.PI / 2, top: 0.12 }); cylinder(d, 0.015, 0.14, 0, 0, 0.08, colour(DARK), { rx: Math.PI / 2 }); } return [[11.35, 1.3, 20.71], [0.45, 1.7, 0.4, 11.35, 1.6, 20.7]]; },
  // Flat on both slopes of the shed, from the eaves to just under the ridge.
  gardensolar(g) {
    const [x, z, ridge, eaves, half] = [13.2, 21.9, 2.754, 1.7, 1.36];
    const slope = Math.atan2(ridge - eaves, half);
    for (const side of [-1, 1]) {
      const p = new T.Group();
      p.position.set(x + side * (half / 2 + 0.06), (ridge + eaves) / 2 - 0.045, z);
      p.rotation.z = -side * slope;
      g.add(p);
      for (let i = 0; i < 4; i++) {
        const along = -0.975 + i * 0.65;
        box(p, 1.4, 0.03, 0.63, 0, 0.05, along, colour(STEEL));
        box(p, 1.35, 0.03, 0.58, 0, 0.056, along, colour('#1d3358', { roughness: 0.2, metalness: 0.4 }));
        for (const k of [-0.45, -0.225, 0, 0.225, 0.45]) box(p, 0.008, 0.004, 0.58, k, 0.072, along, colour('#7fa7cf'), { cast: false });
        box(p, 1.35, 0.004, 0.008, 0, 0.072, along, colour('#7fa7cf'), { cast: false });
      }
    }
    // The inverter, on the front under the gable.
    box(g, 0.2, 0.26, 0.12, 13.62, 1.72, 20.6, colour(WHITE));
    return [[13.68, 1.79, 20.535], [2.9, 1.3, 2.9, x, 2.3, z]];
  },
  wxstation(g) { cylinder(g, 0.03, 2.1, 5.1, 1.05, 20.6, colour(STEEL)); box(g, 0.7, 0.03, 0.03, 5.1, 2.0, 20.6, colour(STEEL)); for (let i = 0; i < 4; i++) cylinder(g, 0.09 - (i % 2) * 0.02, 0.035, 5.1, 1.35 + i * 0.05, 20.6, colour(WHITE)); cylinder(g, 0.07, 0.14, 4.78, 2.08, 20.6, colour(WHITE), { top: 0.09 }); return [[5.13, 1.6, 20.56], [0.8, 2.0, 0.35, 5.1, 1.15, 20.6]]; },
};

export function createGardenKit(parent) {
  const group = new T.Group();
  parent.add(group);
  let targets = [];
  let signature = '';
  let vane = null;
  const spot = hitBox(parent, 2.4, 2.1, 1.2, 13.0, 1.05, 20.9);
  Object.assign(spot.userData, { kind: 'gardenspot', hold: true, room: 'garden' });
  /** Returns true if anything looks different. */
  function sync(state, d) {
    const mine = state.hw.filter((h) => hardware.get(h.id).spot === 'garden');
    const levels = mine.map((h) => deviceStatus(state, d, h).level);
    const next = JSON.stringify([mine.map((h) => [h.uid, h.id]), levels]);
    if (next === signature) return false;
    signature = next;
    group.traverse((o) => { if (o.isMesh || o.isLineSegments) o.geometry.dispose(); });
    group.clear();
    targets = [];
    vane = null;
    const still = new T.Group();
    mine.forEach((item, i) => {
      const [at, [w, h, depth, x, y, z]] = DRAW[item.id](still);
      const level = LEDS[levels[i]] ? levels[i] : 'ok';
      const light = new T.Mesh(level === 'ok' ? new T.SphereGeometry(0.012, 8, 6) : level === 'off' ? new T.TorusGeometry(0.012, 0.003, 5, 12) : new T.ConeGeometry(0.018, 0.03, 3), new T.MeshBasicMaterial({ color: LEDS[level], toneMapped: false }));
      light.position.set(...at);
      group.add(light);
      const hit = hitBox(group, w, h, depth, x, y, z);
      Object.assign(hit.userData, { kind: 'device', uid: item.uid, room: 'garden' });
      targets.push(hit);
      if (item.id === 'wxstation') { vane = new T.Group(); vane.position.set(5.42, 2.08, 20.6); group.add(vane); for (let k = 0; k < 3; k++) { const a = (k * Math.PI * 2) / 3; box(vane, 0.12, 0.012, 0.012, Math.cos(a) * 0.06, 0, Math.sin(a) * 0.06, colour(DARK), { ry: -a }); const cup = new T.Mesh(new T.SphereGeometry(0.03, 8, 6), colour(DARK)); cup.position.set(Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12); vane.add(cup); } }
    });
    group.add(bake(still));
    return true;
  }
  return { sync, targets: () => [spot, ...targets], animate(time) { if (vane) vane.rotation.y = time * 5; } };
}
