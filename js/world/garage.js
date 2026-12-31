// The garage and the bit of the world you can see from it. Metres: x across, y up, z from the back wall to the street.
import * as T from '../vendor/three.module.min.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import * as tex from './textures.js';
import { CHARACTERS } from '../data/characters.js';
import { HOUSE_MODELS } from './house.js';
import { bake, colour, pattern } from './bake.js';
import { car, createHorizon, lamppost, suburbs, tree, villa } from './skyline.js';

export const ROOM = { half: 3.6, depth: 7, height: 3 };
export const STORE = { z: 4.75, x: 3.3, levels: [0.155, 0.755, 1.355] };
/** The bench the printer lives on, against the right-hand wall. top: how high the worktop is. */
export const PRINT_BENCH = { x: 3.23, z: 1.13, top: 0.865 };
/** Where the bicycle leans: indoors, until its place is wanted for the printer. */
export const BICYCLE = { inside: { x: 3.15, z: 1.35 }, outside: { x: 3.15, z: 10.35 } };
export const DOOR = { half: 2.4, height: 2.35, z: 7 };
const MODELS = ['bench', 'toolcase', 'freezer', 'box', 'bicycle', 'mower', 'tyre', 'hoe', 'laptop', 'van', 'hedge', 'cat', 'birch', 'apple', 'bin', 'suv', 'dish', 'book', 'pumpkin', 'backpack'];

/** Downloads every model. onPart is told how many have arrived, from 0 to 1. */
export async function loadModels(onPart) {
  const loader = new GLTFLoader();
  const wanted = [...MODELS, ...HOUSE_MODELS.map((n) => `house/${n}`), ...CHARACTERS.map((c) => `people/${c.id}`)];
  let done = 0;
  const loaded = await Promise.all(wanted.map(async (name) => {
    const gltf = await loader.loadAsync(`assets/models/${name}.glb`);
    onPart(++done / wanted.length);
    return [name, gltf];
  }));
  return Object.fromEntries(loaded);
}

const mat = (color, more = {}) => new T.MeshStandardMaterial({ color, roughness: 0.85, ...more });
export const paint = {
  wood: mat('#7a5a3a'), dark: mat('#23282a'), steel: mat('#8d9793', { roughness: 0.5, metalness: 0.5 }), white: mat('#e8e4d8', { roughness: 0.6 }),
  green: mat('#4f7564'), cabinet: mat('#57695f', { roughness: 0.6 }), red: mat('#a3281f'), cloth: mat('#39597a', { roughness: 1 }),
};

export function box(parent, w, h, d, x, y, z, material, { cast = true, ry = 0, rx = 0, rz = 0 } = {}) {
  const o = new T.Mesh(new T.BoxGeometry(w, h, d), material);
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  o.castShadow = cast;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}
export function cylinder(parent, r, h, x, y, z, material, { top = r, rx = 0, rz = 0 } = {}) {
  const o = new T.Mesh(new T.CylinderGeometry(top, r, h, 20), material);
  o.position.set(x, y, z);
  o.rotation.set(rx, 0, rz);
  o.castShadow = o.receiveShadow = true;
  parent.add(o);
  return o;
}

function wallMaterial(color, w, h, y0) {
  const at = (source, colour) => { const t = tex.texture(source, { repeat: [w / 2.1, h / 1.8], colour }); t.offset.y = y0 / 1.8; return t; };
  return new T.MeshStandardMaterial({ color, roughness: 0.8, map: at(tex.blocks.colour, true), bumpMap: at(tex.blocks.bump, false), bumpScale: 2 });
}

/** Builds everything that never changes. colliders are { x0, x1, z0, z1 } boxes you cannot walk through. */
export function buildGarage(models) {
  const scene = new T.Scene();
  const colliders = [];
  const solid = (x0, x1, z0, z1) => colliders.push({ x0, x1, z0, z1 });
  const plane = (w, h, material, x, y, z, rx, ry = 0) => {
    const o = new T.Mesh(new T.PlaneGeometry(w, h), material);
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, 0);
    o.receiveShadow = true;
    scene.add(o);
    return o;
  };
  const { half, depth, height } = ROOM;

  // Walls: painted green to waist height, cream above.
  const split = 1.25;
  const wall = (w, x, z, ry) => {
    plane(w, split, wallMaterial('#4f7c68', w, split, 0), x, split / 2, z, 0, ry);
    plane(w, height - split, wallMaterial('#e8dfc9', w, height - split, split), x, (height + split) / 2, z, 0, ry);
  };
  wall(half * 2, 0, 0, 0);
  wall(depth, -half, depth / 2, Math.PI / 2);
  wall(depth, half, depth / 2, -Math.PI / 2);
  const cheek = half - DOOR.half;
  for (const k of [-1, 1]) {
    wall(cheek, k * (DOOR.half + cheek / 2), depth - 0.02, Math.PI);
    solid(k < 0 ? -half - 0.3 : DOOR.half, k < 0 ? -DOOR.half : half + 0.3, depth - 0.05, depth + 0.25);
    solid(k < 0 ? -half - 1 : half, k < 0 ? -half : half + 1, -1, depth + 0.2);
  }
  solid(-half, half, -1, 0.02);
  plane(half * 2, height - DOOR.height, wallMaterial('#e8dfc9', half * 2, height - DOOR.height, DOOR.height), 0, (height + DOOR.height) / 2, depth - 0.02, 0, Math.PI);
  plane(half * 2, depth, new T.MeshStandardMaterial({ map: tex.texture(tex.concrete, { repeat: [3, 3] }), roughness: 0.75, color: '#c9c6bc' }), 0, 0.004, depth / 2, -Math.PI / 2);

  // Roof timbers, and an outer shell that keeps the sun out.
  const roofWood = mat('#a8845c', { roughness: 0.9 });
  plane(half * 2, depth, mat('#75695b', { roughness: 1 }), 0, height - 0.002, depth / 2, Math.PI / 2);
  for (let z = 0.3; z < depth; z += 0.8) box(scene, half * 2, 0.14, 0.06, 0, height - 0.07, z, roofWood);
  const brick = (w, h) => new T.MeshStandardMaterial({ map: tex.texture(tex.bricks, { repeat: [w / 1.8, h / 1.2] }), roughness: 0.95 });
  const slate = (w, h) => new T.MeshStandardMaterial({ map: tex.texture(tex.tiles, { repeat: [w / 2, h / 2] }), roughness: 0.9, side: T.DoubleSide });
  box(scene, half * 2 + 0.6, 0.2, depth + 0.6, 0, height + 0.24, depth / 2, mat('#3d3a36'));
  for (const k of [-1, 1]) {
    box(scene, 0.25, height + 0.2, depth, k * (half + 0.14), height / 2 + 0.1, depth / 2, brick(depth, height));
    box(scene, cheek + 0.3, height + 0.2, 0.2, k * (DOOR.half + (cheek + 0.3) / 2), height / 2 + 0.1, depth + 0.1, brick(cheek, height));
  }
  box(scene, half * 2 + 0.5, height - DOOR.height + 0.2, 0.2, 0, (height + DOOR.height) / 2 + 0.1, depth + 0.1, brick(half * 2, 0.8));
  box(scene, half * 2 + 0.4, height, 0.2, 0, height / 2, -0.12, brick(half * 2, height));
  box(scene, half * 2 + 0.9, 0.14, 0.5, 0, height + 0.4, depth + 0.15, paint.white);

  // Strip light
  const tube = new T.MeshBasicMaterial({ color: '#fff6df' });
  for (const [x, z] of [[0, 1.6], [0, 4.6]]) {
    box(scene, 1.5, 0.05, 0.14, x, height - 0.165, z, paint.steel, { cast: false });
    cylinder(scene, 0.022, 1.4, x, height - 0.215, z, tube, { rz: Math.PI / 2 }).castShadow = false;
  }

  // Outside
  const flat = (w, d, x, y, z, source, repeat, color = '#fff') => plane(w, d, new T.MeshStandardMaterial({ map: tex.texture(source, { repeat }), roughness: 0.95, color }), x, y, z, -Math.PI / 2);
  const lawn = flat(250, 250, 0, -0.03, 20, tex.ground('#6f9150'), [82, 82]);
  flat(5.4, 7.4, 0, 0.002, 10.7, tex.concrete, [1.8, 2.4], '#d6d2c6');
  flat(230, 1.8, 0, 0, 15.3, tex.ground('#a7a49b'), [86, 1]);
  box(scene, 230, 0.12, 0.14, 0, 0, 16.25, mat('#8f8d86'), { cast: false });
  flat(230, 6, 0, -0.02, 19.3, tex.ground('#55585a'), [75, 2]);
  flat(230, 1.8, 0, 0, 23.2, tex.ground('#a7a49b'), [86, 1]);
  const house = (x, z, w, d, h, ry = 0) => {
    const g = new T.Group();
    g.position.set(x, 0, z);
    g.rotation.y = ry;
    scene.add(g);
    box(g, w, h, d, 0, h / 2, 0, brick(w, h));
    const rise = 2;
    const slope = Math.hypot(d / 2 + 0.4, rise);
    for (const k of [-1, 1]) {
      const o = new T.Mesh(new T.PlaneGeometry(w + 0.6, slope), slate(w, slope));
      o.position.set(0, h + rise / 2, k * (d / 4 + 0.2));
      o.rotation.x = -k * (Math.PI / 2 - Math.atan2(rise, d / 2 + 0.4));
      o.castShadow = true;
      g.add(o);
    }
    const gable = new T.Shape([new T.Vector2(-d / 2, 0), new T.Vector2(d / 2, 0), new T.Vector2(0, rise - 0.1)]);
    for (const k of [-1, 1]) {
      const o = new T.Mesh(new T.ShapeGeometry(gable), mat('#93604f', { side: T.DoubleSide }));
      o.position.set(k * w / 2, h, 0);
      o.rotation.y = Math.PI / 2;
      g.add(o);
    }
    const glass = mat('#7f9fb0', { roughness: 0.15 });
    for (const y of h > 4 ? [1.5, 4.1] : [1.5]) for (const wx of [-w / 3.6, w / 3.6]) {
      box(g, 1.35, 1.25, 0.1, wx, y, d / 2, paint.white);
      for (const k of [-1, 1]) box(g, 0.56, 1.08, 0.04, wx + k * 0.31, y, d / 2 + 0.05, glass, { cast: false });
    }
    box(g, 0.95, 2.05, 0.1, 0, 1.03, d / 2, paint.cloth);
    return g;
  };
  house(-9.2, 2.6, 10.6, 7.4, 5.4);
  house(15.5, 2, 9, 7, 5.2);

  const clone = (name) => { const o = models[name].scene.clone(true); o.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); return o; };
  /** Stands a model on the floor with the middle of its footprint at x, z. */
  const put = (name, x, z, { y = 0, ry = 0, rz = 0, k = 1, parent = scene } = {}) => {
    const g = new T.Group();
    g.add(clone(name));
    g.scale.setScalar(k);
    g.rotation.set(0, ry, rz);
    g.updateMatrixWorld(true);
    const b = new T.Box3().setFromObject(g);
    g.position.set(x - (b.min.x + b.max.x) / 2, y - b.min.y, z - (b.min.z + b.max.z) / 2);
    parent.add(g);
    return g;
  };
  for (let i = 0; i < 2; i++) { put('hedge', 4.1, 9.4 + i * 4, { ry: Math.PI / 2 }); put('hedge', -4.1, 9.4 + i * 4, { ry: Math.PI / 2 }); }
  // The rest of the street, and the streets behind it.
  const town = new T.Group();
  const face = Math.PI;
  for (let i = 0; i < 13; i++) { const x = -83 + i * 14; villa(town, x, 30.3, { n: i, ry: face }); if (Math.abs(x) > 24) { villa(town, x + 1.5, 2.5, { n: i + 5 }); tree(town, x + 8, 10.5, i); } tree(town, x + 7, 28 + (i % 3), i + 2); }
  suburbs(town, { x0: -82, x1: 84, rows: [[46, face, 1], [60, 0, 4], [76, face, 2], [-14, 0, 3], [-30, face, 6], [-48, 0, 1]] });
  for (let x = -70; x <= 70; x += 20) { lamppost(town, x + 4, 23.9, face); if (Math.abs(x) > 5) lamppost(town, x - 6, 14.65); }
  [[-31, 21.4, '#3f6f9f'], [-14.5, 21.4, '#a3281f'], [9, 21.4, '#d8d4c8'], [26, 21.4, '#2f6e48'], [44, 21.4, '#59636a'], [-52, 21.4, '#c98f2e'], [31, 17.2, '#8f9aa0'], [-38, 17.2, '#23282a']].forEach(([x, z, c], i) => car(town, x, z, c, i % 2 ? face : 0));
  for (let x = -68; x < 70; x += 4) { if (Math.abs(x) > 5) put('hedge', x + 0.3, 14.1, { parent: town }); put('hedge', x, 25, { parent: town }); }
  // The end of the drive: two short walls, and a gate. It stands open once there is a car on the drive.
  const gateWood = colour('#8f7350');
  const gates = [];
  for (const k of [-1, 1]) {
    const pier = pattern(tex.texture(tex.bricks, { repeat: [1, 1] }), [1.8, 1.2]);
    box(town, 1.0, 0.85, 0.24, k * 3.25, 0.42, 14.72, pier); box(town, 1.06, 0.07, 0.32, k * 3.25, 0.88, 14.72, colour('#c9c2b3'));
    box(town, 0.36, 1.15, 0.36, k * 2.68, 0.57, 14.72, pier); box(town, 0.46, 0.09, 0.46, k * 2.68, 1.19, 14.72, colour('#c9c2b3'));
    const leaf = new T.Group();
    // It hangs from its own post, so that it can swing.
    const hinge = new T.Group();
    hinge.position.set(k * 2.45, 0, 14.72);
    leaf.position.x = k * -1.2;
    hinge.add(leaf);
    scene.add(hinge);
    gates.push([hinge, k]);
    for (let i = 0; i < 5; i++) box(leaf, 2.4, 0.09, 0.035, 0, 0.22 + i * 0.17, 0, gateWood);
    for (const x of [-1.16, 1.16]) box(leaf, 0.09, 0.98, 0.07, x, 0.55, 0, gateWood);
    box(leaf, 2.45, 0.08, 0.03, 0, 0.56, 0.03, gateWood, { rz: k * 0.27 });
  }
  const latch = box(scene, 0.16, 0.1, 0.1, 0, 0.72, 14.72, paint.steel);
  const setGate = (open) => { if (latch.visible === !open) return false; latch.visible = !open; for (const [hinge, k] of gates) hinge.rotation.y = open ? k * 1.72 : 0; return true; };
  scene.add(bake(town));
  put('birch', -6.4, 10.6); put('apple', 7, 10); put('birch', 9.5, 26.5, { ry: 1 }); put('apple', -5, 27);
  put('bin', 3.3, 7.75, { ry: 0.2 });
  solid(2.9, 3.7, 7.2, 8.15);
  solid(3.5, 9, 7, 15.2); solid(-9, -3.5, 7, 15.2);
  solid(-40, 40, 14.5, 40);
  solid(-40, -8.9, 0, 40); solid(8.9, 40, 0, 40);

  // The things that were in here first
  put('bench', -2.05, 0.42);
  // The second bench, along the right-hand wall. It needs the bicycle's place, so the bicycle goes out on the drive.
  const printerBench = put('bench', PRINT_BENCH.x, PRINT_BENCH.z, { ry: -Math.PI / 2 });
  printerBench.visible = false;
  const bicycle = put('bicycle', BICYCLE.inside.x, BICYCLE.inside.z, { ry: 0.12 });
  const bicycleHome = bicycle.position.clone();
  const wallSolid = { x0: 2.75, x1: 3.6, z0: 0.6, z1: 2.0 };
  const driveSolid = { x0: 2.75, x1: 3.6, z0: 0, z1: 0 };
  colliders.push(wallSolid, driveSolid);
  const setPrinterBench = (visible) => {
    if (printerBench.visible === visible) return false;
    printerBench.visible = visible;
    const { inside, outside } = BICYCLE;
    bicycle.position.copy(bicycleHome);
    if (visible) { bicycle.position.x += outside.x - inside.x; bicycle.position.z += outside.z - inside.z; }
    Object.assign(wallSolid, visible ? { x0: 2.85, z0: 0.08, z1: 2.18 } : { x0: 2.75, z0: 0.6, z1: 2.0 });
    Object.assign(driveSolid, visible ? { z0: outside.z - 0.88, z1: outside.z + 0.88 } : { z0: 0, z1: 0 });
    return true;
  };
  put('toolcase', -2.4, 0.5, { ry: 0.3 });
  put('freezer', 2.05, 0.38);
  put('box', 2.0, 0.36, { y: 1.9, ry: 0.12, k: 0.95 });
  put('mower', -3.05, 1.55, { ry: 0.75 });
  put('tyre', -1.35, 0.72, { k: 0.85, ry: 0.15 });
  put('hoe', 2.75, 0.14, { rz: 0.05 });
  const empties = [put('box', 3.2, 5.9, { ry: -0.35 }), put('box', 3.22, 5.85, { ry: 0.2, y: 0.43, k: 0.8 })];
  solid(-3.1, -1.0, 0, 0.78); solid(1.72, 2.4, 0, 0.72); solid(-3.6, -2.6, 1.1, 2.0); solid(2.9, 3.6, 5.6, 6.2);
  const emptiesSolid = colliders.at(-1);
  let emptiesMoved = false;
  /** The empty boxes give up their corner to the crash cart, and go by the other side of the garage door. Returns whether they moved. */
  const setEmpties = (moved) => {
    if (moved === emptiesMoved) return false;
    emptiesMoved = moved;
    const by = moved ? [-5.72, 0.7] : [5.72, -0.7];
    for (const o of empties) { o.position.x += by[0]; o.position.z += by[1]; }
    Object.assign(emptiesSolid, moved ? { x0: -2.78, x1: -2.24, z0: 6.34, z1: 6.9 } : { x0: 2.9, x1: 3.6, z0: 5.6, z1: 6.2 });
    return true;
  };

  // The storage shelf, for deliveries that can wait
  for (const y of [0.14, 0.74, 1.34, 1.9]) box(scene, 0.56, 0.03, 1.5, 3.3, y, STORE.z, paint.steel);
  for (const x of [3.05, 3.55]) for (const z of [STORE.z - 0.75, STORE.z + 0.75]) box(scene, 0.04, 1.92, 0.04, x, 0.96, z, paint.dark);
  const goodsIn = tex.label('GOODS IN', { back: '#233128', ink: '#f5eacb' });
  const goodsSign = new T.Mesh(new T.PlaneGeometry(0.52, 0.52 / goodsIn.ratio), new T.MeshStandardMaterial({ map: goodsIn }));
  goodsSign.position.set(STORE.x, 1.8, STORE.z + 0.758);
  scene.add(goodsSign);
  solid(3.0, 3.6, STORE.z - 0.78, STORE.z + 0.78);

  // A salvaged shelf, patched and braced beside the internal door.
  const repairedShelf = new T.Group();
  for (const y of [0.68, 1.16, 1.64, 1.82]) box(repairedShelf, 0.34, 0.045, 0.84, -3.37, y, 5.95, paint.wood);
  for (const x of [-3.55, -3.2]) for (const z of [5.55, 6.35]) box(repairedShelf, 0.045, 1.82, 0.045, x, 0.92, z, paint.wood);
  for (const z of [5.55, 6.35]) box(repairedShelf, 0.035, 0.035, 0.035, -3.37, 0.46, z, paint.steel);
  scene.add(repairedShelf);
  const repairsLabel = tex.label('REPAIRS', { back: '#233128', ink: '#f5eacb' });
  const repairsSign = new T.Mesh(new T.PlaneGeometry(0.42, 0.12), new T.MeshStandardMaterial({ map: repairsLabel, transparent: true, side: T.DoubleSide }));
  repairsSign.position.set(-3.15, 1.37, 5.95);
  repairsSign.rotation.y = Math.PI / 2;
  scene.add(repairsSign);
  solid(-3.59, -3.12, 5.48, 6.42);

  // The recycling bag
  const bag = new T.Group();
  bag.position.set(3.25, 0, 8.65);
  const weave = mat('#2f6f8f', { roughness: 1 });
  for (const k of [-1, 1]) { box(bag, 0.03, 0.6, 0.55, k * 0.3, 0.3, 0, weave, { rz: k * -0.06 }); box(bag, 0.62, 0.6, 0.03, 0, 0.3, k * 0.27, weave, { rx: k * 0.06 }); }
  box(bag, 0.6, 0.02, 0.54, 0, 0.01, 0, weave);
  for (const k of [-1, 1]) box(bag, 0.24, 0.12, 0.012, 0, 0.66, k * 0.29, paint.white);
  const bagLabel = tex.label('CARDBOARD ONLY');
  const sign = new T.Mesh(new T.PlaneGeometry(0.48, 0.48 / bagLabel.ratio), new T.MeshStandardMaterial({ map: bagLabel }));
  sign.position.set(-0.325, 0.36, 0);
  sign.rotation.y = -Math.PI / 2;
  bag.add(sign);
  const bagFill = box(bag, 0.55, 1, 0.48, 0, 0, 0, new T.MeshStandardMaterial({ map: tex.texture(tex.flatEdges), roughness: 0.95 }));
  scene.add(bag);
  const setBag = (part) => { bagFill.visible = part > 0; bagFill.scale.y = Math.max(0.02, part * 0.66); bagFill.position.y = 0.02 + bagFill.scale.y / 2; };
  solid(2.9, 3.6, 8.3, 9.0);

  // House door, with a step
  const inside = new T.Group();
  scene.add(inside);
  box(inside, 0.08, 2.1, 1.0, -half + 0.03, 1.05, 4.9, paint.white);
  box(inside, 0.05, 1.98, 0.86, -half + 0.08, 1.0, 4.9, paint.cloth);
  cylinder(inside, 0.03, 0.06, -half + 0.13, 1.0, 5.22, paint.steel, { rz: Math.PI / 2 });

  // Little table for hot drinks
  box(inside, 0.5, 0.05, 0.9, -half + 0.28, 0.8, 3.2, paint.wood);
  for (const [x, z] of [[-3.55, 2.8], [-3.1, 2.8], [-3.55, 3.6], [-3.1, 3.6]]) box(inside, 0.05, 0.8, 0.05, x, 0.4, z, paint.wood);
  solid(-3.6, -3.05, 2.72, 3.68);
  const flask = new T.Group();
  cylinder(flask, 0.05, 0.24, 0, 0.12, 0, paint.green); cylinder(flask, 0.045, 0.07, 0, 0.275, 0, paint.steel);
  const kettle = new T.Group();
  cylinder(kettle, 0.1, 0.2, 0, 0.11, 0, paint.steel, { top: 0.07 }); cylinder(kettle, 0.02, 0.03, 0, 0.225, 0, paint.dark);
  box(kettle, 0.03, 0.16, 0.025, 0.12, 0.13, 0, paint.dark); box(kettle, 0.07, 0.025, 0.025, 0.09, 0.21, 0, paint.dark); box(kettle, 0.07, 0.03, 0.03, -0.1, 0.16, 0, paint.steel, { rz: -0.5 });
  for (const g of [flask, kettle]) { g.position.set(-half + 0.28, 0.825, 3.05); inside.add(g); }
  // The radio. It is on, unless you have done something about it.
  const radio = new T.Group();
  radio.position.set(-half + 0.2, 0.825, 3.46);
  radio.rotation.y = Math.PI / 2;
  inside.add(radio);
  box(radio, 0.28, 0.16, 0.09, 0, 0.08, 0, paint.red); box(radio, 0.13, 0.11, 0.006, -0.06, 0.08, 0.047, paint.dark);
  for (let i = 0; i < 5; i++) box(radio, 0.12, 0.006, 0.004, -0.06, 0.04 + i * 0.02, 0.051, paint.steel, { cast: false });
  box(radio, 0.2, 0.012, 0.02, 0, 0.19, 0, paint.steel); for (const k of [-1, 1]) box(radio, 0.012, 0.035, 0.02, k * 0.1, 0.172, 0, paint.steel);
  for (const x of [0.04, 0.1]) cylinder(radio, 0.014, 0.014, x, 0.045, 0.05, paint.white, { rx: Math.PI / 2 });
  cylinder(radio, 0.003, 0.3, 0.12, 0.3, -0.03, paint.steel, { rz: -0.35 });
  const dial = new T.MeshBasicMaterial({ color: '#ffcf7a', toneMapped: false });
  box(radio, 0.1, 0.035, 0.004, 0.075, 0.115, 0.047, dial, { cast: false });
  const needle = box(radio, 0.003, 0.032, 0.003, 0.075, 0.115, 0.051, paint.red, { cast: false });
  /** at: where on the dial, 0 to 1. */
  const setRadio = (playing, at) => { dial.color.set(playing ? '#ffcf7a' : '#4a4436'); needle.position.x = 0.03 + at * 0.09; };
  const mug = cylinder(inside, 0.04, 0.09, -half + 0.42, 0.87, 3.22, paint.green);

  // Consumer unit
  box(inside, 0.1, 0.42, 0.6, half - 0.05, 1.55, 3.2, paint.white);
  box(inside, 0.02, 0.12, 0.5, half - 0.11, 1.56, 3.2, paint.dark);
  for (let i = 0; i < 6; i++) box(inside, 0.03, 0.06, 0.04, half - 0.125, 1.56, 3.0 + i * 0.08, i === 0 ? paint.red : paint.steel);
  cylinder(inside, 0.018, 1.2, half - 0.04, 2.36, 3.2, paint.steel);

  // Door buttons, one each side of the wall
  for (const z of [depth - 0.05, depth + 0.23]) { box(inside, 0.12, 0.18, 0.05, 2.85, 1.25, z, paint.steel); cylinder(inside, 0.032, 0.03, 2.85, 1.27, z + (z < depth ? -0.035 : 0.035), paint.red, { rx: Math.PI / 2 }); }

  // The router the internet company sent
  const router = new T.Group();
  router.position.set(-1.12, 2.3, 0.17);
  // Three of them, each with more aerials and less shame. Only one is ever showing.
  const routers = [(g) => {
    box(g, 0.3, 0.02, 0.24, 0, -0.01, 0, paint.wood);
    box(g, 0.21, 0.07, 0.14, 0, 0.035, 0, paint.white);
    for (const k of [-1, 1]) cylinder(g, 0.006, 0.16, k * 0.085, 0.13, -0.05, paint.white);
  }, (g) => {
    box(g, 0.46, 0.022, 0.28, 0, -0.011, 0, paint.wood);
    box(g, 0.36, 0.1, 0.2, 0, 0.05, 0, paint.dark); box(g, 0.36, 0.012, 0.205, 0, 0.104, 0, paint.red, { cast: false });
    for (const [x, tilt] of [[-0.165, 0.22], [-0.07, 0.07], [0.07, -0.07], [0.165, -0.22]]) { cylinder(g, 0.009, 0.26, x - tilt * 0.12, 0.22, -0.085, paint.dark, { rz: tilt }); cylinder(g, 0.013, 0.05, x, 0.105, -0.085, paint.steel); }
    for (let i = 0; i < 5; i++) box(g, 0.012, 0.006, 0.004, -0.12 + i * 0.03, 0.07, 0.102, new T.MeshBasicMaterial({ color: i === 3 ? '#f5c04e' : '#7ddc96', toneMapped: false }), { cast: false });
  }, (g) => {
    box(g, 0.66, 0.026, 0.34, 0, -0.013, 0, paint.steel);
    for (const [y, h] of [[0.045, 0.085], [0.145, 0.1]]) box(g, 0.56, h, 0.26, 0, y, 0, paint.dark);
    for (const k of [-1, 1]) box(g, 0.04, 0.21, 0.27, k * 0.29, 0.1, 0, paint.steel);
    for (let i = 0; i < 12; i++) { box(g, 0.028, 0.022, 0.004, -0.2 + i * 0.036, 0.035, 0.132, paint.steel, { cast: false }); box(g, 0.01, 0.006, 0.004, -0.2 + i * 0.036, 0.056, 0.133, new T.MeshBasicMaterial({ color: i % 5 === 4 ? '#f5c04e' : '#7ddc96', toneMapped: false }), { cast: false }); }
    box(g, 0.2, 0.05, 0.004, -0.13, 0.148, 0.132, new T.MeshBasicMaterial({ color: '#7cc4ff', toneMapped: false }), { cast: false });
    // On the wall the aerials stand up. In the rack they fold out flat behind.
    const [up, folded] = [new T.Group(), new T.Group()];
    folded.visible = false;
    g.add(up, folded);
    g.userData = { up, folded };
    for (let i = 0; i < 8; i++) { const a = -0.245 + i * 0.07; cylinder(up, 0.011, 0.34, a * 1.18, 0.36, -0.1, paint.dark, { rz: -a * 0.9 }); cylinder(up, 0.016, 0.06, a, 0.2, -0.1, paint.steel); cylinder(folded, 0.011, 0.17, a, 0.17, -0.215, paint.dark, { rx: Math.PI / 2 }); }
    box(up, 0.22, 0.02, 0.16, 0.12, 0.205, 0.03, paint.steel); cylinder(up, 0.07, 0.03, 0.12, 0.23, 0.03, paint.red, { top: 0.05 }); // something on top, spinning, for no reason
  }].map((draw, i) => { const g = new T.Group(); draw(g); g.visible = i === 0; router.add(g); return g; });
  /** size: 0 to 2, by which broadband you have. */
  const setRouter = (size, mount = null) => {
    routers.forEach((g, i) => { g.visible = i === size; });
    const { up, folded } = routers[2].userData;
    up.visible = !mount;
    folded.visible = Boolean(mount);
    if (mount) router.position.set(mount.x, mount.y, mount.z);
    else router.position.set(-1.12, 2.3, 0.17);
  };
  inside.add(router);

  // Laptop, notebook
  const laptop = put('laptop', -2.0, 0.5, { y: 0.865, k: 1.15 });
  const screen = new T.MeshBasicMaterial({ map: tex.texture(tex.laptopScreen, { repeat: [1, 1] }), toneMapped: false });
  const glass = new T.Mesh(new T.PlaneGeometry(0.284, 0.176), screen);
  glass.position.set(0, -0.0048, 0.108);
  glass.rotation.x = Math.PI / 2;
  laptop.getObjectByName('lid').add(glass);
  const notebook = new T.Group();
  notebook.position.set(-1.45, 0.875, 0.55);
  notebook.rotation.y = -0.2;
  box(notebook, 0.16, 0.02, 0.22, 0, 0, 0, paint.cloth); box(notebook, 0.145, 0.004, 0.2, 0, 0.012, 0, paint.white); cylinder(notebook, 0.005, 0.15, 0.1, 0.01, 0, paint.red, { rx: Math.PI / 2 });
  inside.add(notebook);

  // Garage door: five panels on a curved track
  const door = new T.Group();
  scene.add(door);
  const panelH = DOOR.height / 5;
  const pane = new T.MeshStandardMaterial({ color: '#f4dca0', emissive: '#e6c580', emissiveIntensity: 0.25, roughness: 0.3 });
  const panels = Array.from({ length: 5 }, (_, i) => {
    const g = new T.Group();
    box(g, DOOR.half * 2, panelH - 0.012, 0.05, 0, 0, 0, paint.green);
    if (i === 3) for (const x of [-1.6, -0.53, 0.53, 1.6]) box(g, 0.75, 0.22, 0.06, x, 0, 0, pane);
    door.add(g);
    return g;
  });
  const setDoor = (open) => {
    // Each panel runs up the frame, round the corner and back along the ceiling.
    panels.forEach((g, i) => {
      const run = panelH * (i + 0.5) + open * (DOOR.height + 0.05);
      const over = run - DOOR.height;
      const bend = T.MathUtils.clamp((over + panelH / 2) / panelH, 0, 1);
      g.position.set(0, Math.min(run, DOOR.height + 0.06 * bend), DOOR.z - 0.06 - Math.max(0, over));
      g.rotation.x = -bend * Math.PI / 2;
    });
  };
  setDoor(0);

  // Light: a sunny day outside, and strip lights that go off with the power.
  const hemi = new T.HemisphereLight('#dfeaf2', '#6b6a55', 1.15);
  scene.add(hemi);
  const sun = new T.DirectionalLight('#fff1d8', 3);
  sun.position.set(9, 15, 24);
  sun.target.position.set(0, 0, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -12, near: 1, far: 45 });
  sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target);
  const lamps = [[0, 1.9, 34, true], [0, 4.7, 22, false]].map(([x, z, power, shadow]) => {
    const l = new T.SpotLight('#ffe9c4', power, 12, 1.25, 0.9, 1.5);
    l.position.set(x, 2.8, z + 0.3);
    l.target.position.set(x, 0, z - 0.3);
    l.castShadow = shadow;
    l.shadow.mapSize.set(1024, 1024);
    l.shadow.bias = -0.0004;
    l.shadow.normalBias = 0.02;
    scene.add(l, l.target);
    return { light: l, power };
  });
  // Light bounced off the walls, so that the corners are only dim.
  const bounce = [[0, 1.3], [0, 5.2]].map(([x, z]) => {
    const l = new T.PointLight('#ffeed2', 7, 9, 1.3);
    l.position.set(x, 1.9, z + 0.8);
    scene.add(l);
    return { light: l, power: 7 };
  });
  const dome = new T.Mesh(new T.SphereGeometry(125, 24, 12), new T.MeshBasicMaterial({ map: tex.texture(tex.sky('#6fa3cf', '#dbe8ea')), side: T.BackSide, fog: false, toneMapped: false }));
  scene.add(dome);
  const setHorizon = createHorizon(dome);
  scene.fog = new T.Fog('#d5e2e4', 34, 125);

  const setPower = (level) => {
    // 1 mains, 0.55 running on the battery, 0 off
    for (const { light, power } of [...lamps, ...bounce]) light.intensity = power * level;
    tube.color.set('#fff6df').multiplyScalar(0.12 + 0.88 * level);
    screen.color.set(level ? '#ffffff' : '#8a8a8a');
  };
  // The Drawer of Cables. It has not closed since 2016.
  const chest = new T.Group();
  chest.position.set(3.36, 0, 3.35);
  chest.rotation.y = -Math.PI / 2;
  scene.add(chest);
  box(chest, 0.52, 0.72, 0.42, 0, 0.36, 0, paint.wood);
  for (const y of [0.13, 0.34]) { box(chest, 0.46, 0.18, 0.02, 0, y, 0.215, paint.green); box(chest, 0.12, 0.02, 0.03, 0, y, 0.235, paint.steel); }
  box(chest, 0.46, 0.18, 0.02, 0, 0.56, 0.36, paint.green); box(chest, 0.42, 0.02, 0.16, 0, 0.48, 0.28, paint.wood);
  ['#c0392b', '#e0b23a', '#3f7fb0', '#23282a', '#6fae6a', '#d8d4c8', '#b0632f'].forEach((c, i) => { const loop = new T.Mesh(new T.TorusGeometry(0.05 + (i % 3) * 0.018, 0.007, 5, 16), new T.MeshStandardMaterial({ color: c, roughness: 0.7 })); loop.position.set(-0.16 + i * 0.055, 0.64 + (i % 2) * 0.03, 0.29 + (i % 3) * 0.03); loop.rotation.set(i * 0.9, i * 1.3, i); loop.castShadow = true; chest.add(loop); });
  solid(3.1, 3.6, 3.07, 3.63);
  const van = put('van', -90, 18.2, { ry: Math.PI / 2 });
    const indoors = [...lamps, ...bounce].map((l) => l.light);
  return { scene, colliders, setRadio, setHorizon, setDoor, setBag, setPower, setPrinterBench, setEmpties, setGate, put, van, router, setRouter, laptop, flask, kettle, mug, notebook, sun, hemi, dome, lawn, lamps, indoors };
}
