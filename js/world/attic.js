// The attic: the real space under the real roof. You can stand up in the middle, and nowhere else.
import * as T from '../vendor/three.module.min.js';
import { box, cylinder } from './garage.js';
import { bake, colour, pattern } from './bake.js';
import { hitBox } from './lab.js';
import { driverMesh } from './driver.js';
import * as tex from './textures.js';
import { ATTIC, atticRoof } from './upstairs.js';
import { hardware } from '../engine/content.js';
import { DRIVERS } from '../data/drivers.js';

const [MID, E, W] = [4.6, Math.PI / 2, -Math.PI / 2];
const SLOPE = Math.atan2(2.1, 5);
/** Where the hatch is, and where you stand after coming up through it, or going back down. */
export const HATCH = { x: 6.5, z: 3.4, up: [7.5, 4.55, E], down: [6.5, 3.35, 0] };
const TANK = { x: 10.5, z: 5.35 };
/** The cable you did not run: from the hatch, along the rafters, to the oldest thing in the house. */
const CABLE = [[6.2, 3.0], [4.6, 3.1], [3.2, 5.6], [1.6, 5.75], [0.75, 5.5]];

export function createAttic(home, solid) {
  const group = new T.Group();
  group.visible = false;
  home.add(group);
  const still = new T.Group();
  const timber = colour('#9a7448', { roughness: 0.9 });
  const old = colour('#6f5233', { roughness: 1 });
  const wool = pattern(tex.texture(tex.ground('#cfa79a', 9000, 0.25), { repeat: [1, 1] }), [1.2, 1.2], { roughness: 1 });
  const brick = pattern(tex.texture(tex.bricks, { repeat: [1, 1] }), [1.8, 1.2], { side: T.DoubleSide });
  const card = colour('#c0935a', { roughness: 1 });
  const at = (parent, w, h, d, x, y, z, material, more) => box(parent, w, h, d, x, ATTIC + y, z, material, more);

  // ---- The timbers ----
  for (let x = 0.3; x < 12; x += 0.6) for (const k of [-1, 1]) box(still, 0.05, 0.13, 5.25, x, 6.14, MID + k * 2.45, timber, { rx: k * SLOPE });
  at(still, 11.8, 0.17, 0.04, 6, 1.89, MID, old);
  for (const k of [-1, 1]) at(still, 11.8, 0.14, 0.09, 6, 0.88, MID + k * 2.3, old);
  for (const x of [2.7, 5.1, 7.5, 9.9]) at(still, 0.05, 0.1, 1.5, x, 1.74, MID, timber);
  // The ends of the house, from the inside.
  for (const x of [0.03, 11.97]) { const o = new T.Mesh(new T.ShapeGeometry(new T.Shape([new T.Vector2(-4.9, -0.06), new T.Vector2(4.9, -0.06), new T.Vector2(0, 2.03)])), brick); o.position.set(x, ATTIC, MID); o.rotation.y = E; still.add(o); }
  at(still, 0.7, 2.0, 0.7, 2, 0.95, 4.0, brick);
  solid(1.6, 2.4, 3.6, 4.4);
  solid(-0.4, 12.4, 0, MID - 2.45); solid(-0.4, 12.4, MID + 2.45, 9.2); solid(-0.4, 0.06, 0, 9.2); solid(11.94, 12.4, 0, 9.2);

  // ---- The hatch, with the landing's light coming up through it ----
  const glow = new T.MeshBasicMaterial({ color: '#ffe9bd', toneMapped: false });
  at(still, 0.62, 0.01, 0.62, HATCH.x, 0.05, HATCH.z, glow, { cast: false });
  for (const [w, d, x, z] of [[0.82, 0.08, 0, -0.37], [0.82, 0.08, 0, 0.37], [0.08, 0.66, -0.37, 0], [0.08, 0.66, 0.37, 0]]) at(still, w, 0.14, d, HATCH.x + x, 0.05, HATCH.z + z, timber);
  at(still, 0.68, 0.04, 0.68, HATCH.x, 0.36, HATCH.z - 0.46, colour('#f4f0e6'), { rx: -1.25 });

  // ---- The water tank ----
  cylinder(still, 0.5, 0.85, TANK.x, ATTIC + 0.55, TANK.z, colour('#2b3134', { roughness: 0.8 }), { top: 0.54 });
  cylinder(still, 0.57, 0.04, TANK.x, ATTIC + 0.99, TANK.z, colour('#23282a'));
  for (const z of [-0.35, 0.35]) at(still, 1.2, 0.12, 0.1, TANK.x, 0.06, TANK.z + z, old);
  cylinder(still, 0.016, 1.6, TANK.x - 1.1, ATTIC + 0.2, TANK.z + 0.42, colour('#b87a4a', { metalness: 0.5 }), { rz: E });
  solid(TANK.x - 0.52, TANK.x + 0.52, TANK.z - 0.5, TANK.z + 0.5);

  // ---- What everybody keeps up here ----
  const label = colour('#f4f0e4');
  const carton = (x, z, w, h, d, ry, y = 0) => { at(still, w, h, d, x, y + h / 2, z, card, { ry }); at(still, w * 0.18, h + 0.006, d + 0.006, x, y + h / 2, z, colour('#a87f48'), { ry }); at(still, w * 0.4, h * 0.3, d + 0.01, x + 0.02, y + h * 0.55, z, label, { ry }); };
  for (const b of [[3.6, 2.55, 0.6, 0.45, 0.45, 0.1], [4.3, 2.5, 0.5, 0.38, 0.45, -0.2], [3.65, 2.55, 0.45, 0.3, 0.4, 0.3, 0.45], [5.0, 2.45, 0.55, 0.42, 0.4, 0.05], [8.6, 6.75, 0.65, 0.42, 0.45, 0.15], [9.3, 6.7, 0.5, 0.5, 0.45, -0.1], [7.9, 6.8, 0.5, 0.35, 0.42, 0.3], [8.6, 6.75, 0.42, 0.26, 0.36, -0.2, 0.42]]) carton(...b);
  // The tree, in its bag, and the suitcase nobody has been brave enough to open.
  cylinder(still, 0.13, 1.5, 9.4, ATTIC + 0.15, 2.65, colour('#3f6f4a', { roughness: 1 }), { rz: E, top: 0.09 });
  at(still, 0.7, 0.2, 0.45, 11.1, 0.12, 3.0, colour('#7a3f34'), { ry: 0.4 }); at(still, 0.14, 0.03, 0.05, 11.1, 0.23, 3.0, colour('#c9a24a'), { ry: 0.4 });
  for (let i = 0; i < 4; i++) at(still, 0.33 - i * 0.02, 0.05, 0.25, 0.8, 0.03 + i * 0.05, 3.4, colour(['#a3281f', '#3f7f8a', '#c9a24a', '#5f5a7a'][i]), { ry: i * 0.3 });

  // ---- The floor: joists and wool until somebody pays for boards ----
  const joists = new T.Group();
  joists.add(new T.Group());
  at(still, 11.9, 0.04, 9.6, 6, -0.03, MID, wool, { cast: false }); // it carries on past the boards
  for (let x = 0.3; x < 12; x += 0.45) if (Math.abs(x - HATCH.x) > 0.4) at(joists, 0.05, 0.08, 9, x, 0, MID, timber, { cast: false });
  for (const [x0, x1] of [[0.2, 6.0], [7.0, 11.8]]) at(joists, x1 - x0, 0.025, 0.42, (x0 + x1) / 2, 0.055, MID, old, { cast: false }); // one plank, to stand on
  const boards = new T.Group();
  const planks = [colour('#b98d58', { roughness: 0.8 }), colour('#ab7f4c', { roughness: 0.8 }), colour('#c39a66', { roughness: 0.8 })];
  for (let i = 0; i < 26; i++) { const z = 1.9 + i * 0.21; const over = Math.abs(z - HATCH.z) < 0.5; for (const [x0, x1] of over ? [[0.06, HATCH.x - 0.4], [HATCH.x + 0.4, 11.94]] : [[0.06, 11.94]]) at(boards, x1 - x0, 0.03, 0.2, (x0 + x1) / 2, 0.02, z, planks[(i * 7) % 3], { cast: false }); }

  // ---- What can be fitted ----
  const fitted = { boarding: boards, lighting: new T.Group(), ventilation: new T.Group(), sensors: new T.Group(), ladder: new T.Group() };
  const bulb = new T.MeshBasicMaterial({ color: '#fff3d8', toneMapped: false });
  for (const x of [3.6, 9]) { at(fitted.lighting, 0.012, 0.22, 0.012, x, 1.72, MID, colour('#23282a')); const o = new T.Mesh(new T.SphereGeometry(0.045, 14, 10), bulb); o.position.set(x, ATTIC + 1.58, MID); fitted.lighting.add(o); }
  for (const x of [0.07, 11.93]) { at(fitted.ventilation, 0.03, 0.34, 0.5, x, 1.15, MID, colour('#e8e4d8')); for (let i = 0; i < 6; i++) at(fitted.ventilation, 0.05, 0.02, 0.44, x, 1.02 + i * 0.05, MID, colour('#8d9793'), { rz: 0.5 }); }
  at(fitted.sensors, 0.03, 0.12, 0.18, 2.4, 1.2, 4.0, colour('#f0ece2')); at(fitted.sensors, 0.032, 0.06, 0.12, 2.402, 1.21, 4.0, new T.MeshBasicMaterial({ color: '#7fd0a8', toneMapped: false }));
  for (const k of [-0.2, 0.2]) at(fitted.ladder, 0.04, 0.95, 0.06, HATCH.x + k, 0.42, HATCH.z + 0.3, colour('#a9b2b4', { metalness: 0.4 }), { rx: 0.15 });
  for (let i = 0; i < 3; i++) at(fitted.ladder, 0.4, 0.03, 0.06, HATCH.x, 0.2 + i * 0.27, HATCH.z + 0.27 + i * 0.04, colour('#a9b2b4', { metalness: 0.4 }));

  // ---- The cable, the nest, and the original Pi ----
  const lengths = CABLE.slice(1).map(([x, z], i) => {
    const [x0, z0] = CABLE[i];
    const curve = new T.CatmullRomCurve3([new T.Vector3(x0, ATTIC + 0.09, z0), new T.Vector3((x0 + x) / 2 + 0.08, ATTIC + 0.08, (z0 + z) / 2 - 0.1), new T.Vector3(x, ATTIC + 0.09, z)]);
    const o = new T.Mesh(new T.TubeGeometry(curve, 16, 0.012, 6), colour('#59636a'));
    group.add(o);
    return o;
  });
  const [plain, traced] = [colour('#59636a'), colour('#e2b93c', { emissive: '#6a4f08' })];
  const pi = new T.Group();
  at(pi, 0.16, 0.05, 0.11, 0.6, 0.1, 5.45, colour('#4f8f5a')); at(pi, 0.05, 0.03, 0.05, 0.57, 0.135, 5.45, colour('#23282a')); at(pi, 0.006, 0.16, 0.006, 0.66, 0.18, 5.42, colour('#23282a'));
  const blink = new T.Mesh(new T.SphereGeometry(0.01, 8, 6), new T.MeshBasicMaterial({ color: '#7dff9a', toneMapped: false }));
  blink.position.set(0.64, ATTIC + 0.14, 5.5); pi.add(blink);
  const nest = new T.Group();
  const paper = pattern(tex.texture(tex.ground('#b9a78a', 5000, 0.35), { repeat: [1, 1] }), [0.3, 0.3], { roughness: 1 });
  for (const [r, y] of [[0.13, 0], [0.17, -0.1], [0.14, -0.21]]) { const o = new T.Mesh(new T.SphereGeometry(r, 14, 10), paper); o.position.set(5.7, ATTIC + 1.08 + y, 6.25); o.scale.y = 0.75; nest.add(o); }
  const wasps = Array.from({ length: 7 }, () => { const o = new T.Mesh(new T.SphereGeometry(0.012, 6, 5), new T.MeshBasicMaterial({ color: '#f2c230' })); nest.add(o); return o; });

  // ---- Something else ----
  const other = new T.Group();
  const eyes = [-0.07, 0.07].map((k) => { const o = new T.Mesh(new T.SphereGeometry(0.026, 12, 9), new T.MeshBasicMaterial({ color: '#ffe27a', toneMapped: false })); o.position.set(TANK.x + 0.7 + k * 0.75, ATTIC + 0.4, TANK.z - 0.8 - k * 0.75); other.add(o); return o; });
  const fluff = new T.Mesh(new T.SphereGeometry(0.26, 18, 12), colour('#1b1820', { roughness: 1 }));
  fluff.position.set(TANK.x + 0.88, ATTIC + 0.3, TANK.z - 0.62); fluff.scale.y = 1.15; other.add(fluff);
  const hoard = new T.Group();
  for (let i = 0; i < 16; i++) { const o = driverMesh(DRIVERS[i % DRIVERS.length].id); o.position.set(TANK.x - 0.35 + i * 0.075, ATTIC + 0.075, TANK.z - 0.82); o.scale.setScalar(0.8 + i * 0.045); hoard.add(o); }
  at(hoard, 0.42, 0.09, 0.4, TANK.x + 0.88, 0.1, TANK.z - 0.62, colour('#8a3f5a', { roughness: 1 })); at(hoard, 0.4, 0.09, 0.38, TANK.x + 0.92, 0.1, TANK.z - 1.15, colour('#3f6f8a', { roughness: 1 }));

  const base = bake(still);
  group.add(base, joists, pi, nest, other, hoard, ...Object.values(fitted));

  // ---- What you can point at ----
  const target = (kind, w, h, d, x, y, z, more = {}) => { const hit = hitBox(group, w, h, d, x, ATTIC + y, z); Object.assign(hit.userData, { kind, room: 'attic', ...more }); return hit; };
  const wasp = target('atticwasps', 0.45, 0.55, 0.45, 5.7, 0.98, 6.25);
  const hints = [target('attichatch', 0.8, 0.3, 0.8, HATCH.x, 0.14, HATCH.z), target('atticsearch', 2.1, 0.75, 0.65, 4.3, 0.38, 2.5), target('atticsearch', 2.0, 0.75, 0.65, 8.6, 0.38, 6.75), target('attictank', 1.15, 1.1, 1.15, TANK.x, 0.55, TANK.z), target('attictank', 0.6, 0.7, 0.6, TANK.x + 0.88, 0.35, TANK.z - 0.62)];
  const cables = CABLE.slice(1).map(([x, z], i) => target('atticcable', 0.5, 0.3, 0.5, i ? CABLE[i][0] : 5.4, 0.12, i ? CABLE[i][1] : 3.05, { step: i }));
  const chimney = target('atticabout', 0.74, 1.4, 0.74, 2, 1.0, 4.0);
  const boxes = new T.Group();
  group.add(boxes);
  let stash = [];
  let shown = '';
  let live = null;

  return {
    group,
    lit: () => fitted.lighting.visible,
    targets: () => [...hints, chimney, ...(nest.visible ? [wasp] : []), ...cables.filter((x) => x.userData.step === Math.min(live?.cableStage ?? 0, cables.length - 1)), ...stash],
    /** Returns true when something up here has changed. */
    sync(state) {
      const { attic, driver } = state;
      live = attic;
      const now = JSON.stringify([attic.upgrades, attic.cableStage, attic.wasps, attic.stash.map((x) => x.uid), driver.hoard]);
      if (now === shown) return false;
      shown = now;
      for (const [id, o] of Object.entries(fitted)) o.visible = attic.upgrades.includes(id);
      joists.visible = !boards.visible;
      lengths.forEach((o, i) => { o.material = i < attic.cableStage ? traced : plain; });
      pi.visible = attic.cableStage >= lengths.length;
      nest.visible = attic.wasps;
      other.visible = driver.hoard > 0;
      hoard.visible = driver.hoard === 2;
      for (const hit of stash) hit.removeFromParent();
      boxes.clear();
      stash = attic.stash.map((item, i) => {
        const [x, z] = [3.0 + i * 0.62, 6.35];
        at(boxes, 0.46, 0.3, 0.36, x, 0.2, z, card, { ry: (i % 3) * 0.12 - 0.1 }); at(boxes, 0.24, 0.1, 0.365, x, 0.22, z, label, { ry: (i % 3) * 0.12 - 0.1 });
        return target('atticstash', 0.52, 0.42, 0.44, x, 0.22, z, { uid: item.uid, name: hardware.get(item.id).name });
      });
      return true;
    },
    animate(t) {
      if (!group.visible) return;
      blink.visible = t % 1.4 < 0.9;
      if (nest.visible) wasps.forEach((o, i) => o.position.set(5.7 + Math.sin(t * (2.1 + i * 0.3) + i) * 0.3, ATTIC + 0.98 + Math.sin(t * (2.9 + i * 0.2) + i * 2) * 0.22, 6.2 + Math.cos(t * (2.4 + i * 0.25) + i) * 0.28));
      if (other.visible) for (const o of eyes) o.scale.y = t % 5.3 < 0.14 ? 0.08 : 1;
    },
  };
}
