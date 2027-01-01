// Looks for things that stand inside each other, in the garage with report() and in the house and garden with reportHouse(). It needs the real 3D garage, so it runs in the game's own page:
// serve the folder, start a game, and in the browser's console: (await import('/tests/overlaps.js')).report()
// Each thing you can own is put in the garage by itself to see what shapes it adds, and then every thing is compared with every other.
import * as T from '../js/vendor/three.module.min.js';
import { game, app, world } from '../js/main.js';
import { hardware, upgrades } from '../js/engine/content.js';
import { addHardware, newGame } from '../js/engine/state.js';
import { STORIES } from '../js/data/stories.js';
import { SMART } from '../js/data/smart.js';
import { derive } from '../js/engine/derive.js';
import { baking } from '../js/world/bake.js';
import { buildHouse, footing, HOME_X, levelOf, SPOTS } from '../js/world/house.js';
import { UPSTAIRS } from '../js/world/upstairs.js';
import { ROOM_DOORS } from '../js/data/doors.js';
import { PLACED, createThings } from '../js/world/things.js';
import { createHomeKit } from '../js/world/homekit.js';
import { createGardenKit } from '../js/world/gardenkit.js';
import { loadModels } from '../js/world/world.js';

// Things that are made to go together: [one, the other].
const MEANT = [
  [/^upgrade rackfeet$/, /^scenery/], // feet, on the bottom of the rack
  [/^hardware (gpsantenna|loranode|discone)$/, /^hardware (gpsantenna|loranode|discone)$/], // up the same pole
  [/^upgrade row\d$/, /^upgrade row\d$/], // each row joins on to the last
  [/^upgrade catbox$/, /^cat bed$/], // the same bed, got two ways
  [/^hardware wallbattery$/, /^scenery/], // its box goes over the conduit it is wired to
  [/^upgrade greenhouse$/, /^scenery/], // its pipe goes through the wall
];
const DEEP = 0.025; // metres. Less than this is standing on something, or leaning on it

/** Every model is made of separate lumps. Returns the box around each: a workbench is a top, a back and some legs, not one big block. */
const lumps = new WeakMap();
function lumpsOf(geometry) {
  if (lumps.has(geometry)) return lumps.get(geometry);
  const { position } = geometry.attributes;
  const index = geometry.index;
  const count = index ? index.count : position.count;
  const ids = new Map();
  const up = [];
  const find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  const at = [];
  for (let i = 0; i < count; i++) {
    const v = index ? index.getX(i) : i;
    const p = [position.getX(v), position.getY(v), position.getZ(v)];
    const key = p.map((n) => Math.round(n * 2000)).join();
    if (!ids.has(key)) { ids.set(key, up.length); up.push(up.length); at.push(p); }
    const id = ids.get(key);
    if (i % 3) up[find(id)] = find(up.corner); else up.corner = id;
  }
  const boxes = new Map();
  at.forEach((p, i) => { const root = find(i); if (!boxes.has(root)) boxes.set(root, new T.Box3()); boxes.get(root).expandByPoint(new T.Vector3(...p)); });
  const out = [...boxes.values()];
  lumps.set(geometry, out);
  return out;
}
/** [middle, three directions, three half sizes] of a box after it has been put somewhere. */
function placed(box, matrix) {
  const middle = box.getCenter(new T.Vector3()).applyMatrix4(matrix);
  const half = box.getSize(new T.Vector3()).multiplyScalar(0.5).toArray();
  const axes = [0, 1, 2].map((i) => new T.Vector3().setFromMatrixColumn(matrix, i));
  const sizes = axes.map((a, i) => a.length() * half[i]);
  axes.forEach((a) => a.normalize());
  const reach = Math.hypot(...sizes);
  return { middle, axes, sizes, reach, sign: [...middle.toArray(), ...sizes].map((n) => Math.round(n * 200)).join() };
}
const seen = (mesh, scene) => { for (let o = mesh; o; o = o.parent) { if (!o.visible) return false; if (o === scene) return true; } return false; };
function pieces(scene) {
  scene.updateMatrixWorld(true);
  const out = [];
  scene.traverse((mesh) => {
    if (!mesh.isMesh || !seen(mesh, scene) || mesh.userData.kind || mesh.isSkinnedMesh || mesh.geometry.type === 'TubeGeometry') return; // a cable goes where it likes
    const { material } = mesh;
    if (material.visible === false || (material.transparent && material.opacity < 0.05)) return;
    let top = mesh;
    while (top.parent && top.parent !== scene && top.parent.parent !== scene) top = top.parent;
    const matrices = mesh.isInstancedMesh ? Array.from({ length: mesh.count }, (_, i) => { const m = new T.Matrix4(); mesh.getMatrixAt(i, m); return m.premultiply(mesh.matrixWorld); }) : [mesh.matrixWorld];
    for (const m of matrices) for (const b of lumpsOf(mesh.geometry)) {
      const p = placed(b, m);
      // In the garage or on the drive, and neither a sheet of paper nor the building.
      if (p.middle.x < -3.6 || p.middle.x > 3.6 || p.middle.z < 0 || p.middle.z > 13 || p.middle.y > 2.9 || p.sizes.some((n) => n < 0.008) || p.reach > 2.2) continue;
      out.push({ ...p, top: top.uuid, colour: material.color?.getHexString?.() ?? '' });
    }
  });
  return out;
}
/** How far two boxes are inside each other, by the shortest way out. 0 if they are not. */
function depth(a, b) {
  const gap = b.middle.clone().sub(a.middle);
  if (gap.length() > a.reach + b.reach) return 0;
  let least = Infinity;
  const test = (axis) => {
    const long = axis.length();
    if (long < 1e-4) return true;
    const n = axis.clone().divideScalar(long);
    const spread = (x) => x.axes.reduce((sum, d, i) => sum + Math.abs(d.dot(n)) * x.sizes[i], 0);
    const over = spread(a) + spread(b) - Math.abs(gap.dot(n));
    least = Math.min(least, over);
    return over > 0;
  };
  for (const n of [...a.axes, ...b.axes]) if (!test(n)) return 0;
  for (const x of a.axes) for (const y of b.axes) if (!test(x.clone().cross(y))) return 0;
  return least;
}

/** [name, what to do to a run to have it, what it stands among]. Things whose names start the same, up to the colon, are never there together. */
function everything() {
  const out = [];
  for (const u of upgrades.values()) if (!u.subject) out.push([`upgrade ${u.id}`, (s) => s.upgrades.push(u.id)]);
  out.push(['books', (s) => s.upgrades.push(...[...upgrades.values()].filter((u) => u.subject).map((u) => u.id))]);
  for (const story of STORIES) for (const part of story.parts ?? story.chapters ?? story.visits ?? []) if (part.favour?.thing) out.push([`guest: ${part.favour.thing}`, (s) => { s.neighbours.favour = { ...part.favour, id: story.id, until: s.hour + 100 }; }]);
  const box = (where, more) => (s) => s.parcels.push({ uid: 9000 + s.parcels.length, kind: 'hw', id: 'tower', where, x: 0, z: 0, at: 0, ...more });
  out.push(['parcel on the bench', (s) => s.parcels.push({ uid: 9500, kind: 'job', id: 'router', where: 'bench', ready: false, at: 1e9 })]);
  for (const slot of [0, 1, 2, 3, 4, 5]) out.push([`parcel on the shelf ${slot}`, box('shelf', { slot, id: 'minipc' })]);
  const cart = (s) => s.upgrades.push('crashcart');
  out.push(['cardboard', (s) => { s.cardboard = 24; }], ['cardboard, with the crash cart', (s) => { s.cardboard = 24; }, cart], ['cat bed', (s) => { s.flags['cat-bed'] = 1; }]);
  out.push(['the pile', (s) => { s.pile = ['tower', 'minipc', 'usbhdd', 'nas2', 'tower', 'minipc'].filter((id) => hardware.has(id)).map((id, i) => ({ uid: 9600 + i, id, at: 0 })); }]);
  // The shelves and the racks are packed by the game. What goes on a wall or a floor is put there by hand, so that is what can be wrong.
  for (let n = 2; n <= 6; n++) out.push([`racks: ${n}`, (s) => { s.upgrades.push(...[...upgrades.values()].filter((u) => u.effects?.racks).map((u) => u.id)); for (let i = 0; i < n * 9; i++) addHardware(s, 'gpu4u'); }]);
  for (const x of SMART) out.push([`smart ${x.id}`, (s) => { s.smart[x.id] = 'local'; }]);
  for (const def of hardware.values()) if (def.spot) out.push([`hardware ${def.id}`, (s) => addHardware(s, def.id)]);
  return out;
}
const loose = (p) => `${p.sign}|${p.colour}`;

/** full: the lab as it is late on, with the racks in. */
export function report(stage = 5) {
  const before = game.state;
  const was = game.paused;
  game.paused = true;
  let root = null;
  const look = (fill, among) => {
    const s = newGame('overlaps');
    Object.assign(s, { stage, money: 1e6, hour: 2000, doorOpen: false, nextIncidentAt: 1e9 });
    among?.(s);
    fill?.(s);
    game.state = s;
    app.draw();
    world.sync(derive(s));
    for (root = world.everything().garage[0]; root.parent;) root = root.parent;
    return pieces(root);
  };
  const plain = look();
  const groups = new Map([...Map.groupBy(plain, (p) => p.top)].map(([id, list], i) => [`scenery ${i} ${list.length === 1 ? '' : `(${list.length}) `}at ${list[0].middle.toArray().map((n) => n.toFixed(2)).join(', ')} #${list[0].colour}`, list]));
  const failed = [];
  const gone = new Map(); // what each thing takes the place of
  for (const [name, fill, among] of everything()) {
    try {
      // Without it, and then with it. The garage is only redrawn when something has changed.
      const without = look(among);
      const withIt = look(fill, among);
      const [old, now] = [new Set(without.map(loose)), new Set(withIt.map(loose))];
      const mine = withIt.filter((p) => !old.has(loose(p)));
      gone.set(name, new Set(without.map(loose).filter((k) => !now.has(k))));
      if (mine.length) groups.set(name, mine);
    } catch (error) { failed.push(`${name}: ${error.message}`); }
  }
  game.state = before;
  game.paused = was;
  app.draw();
  const list = [...groups];
  const found = [];
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const [[a, mine], [b, theirs]] = [list[i], list[j]];
    if (a.startsWith('scenery') && b.startsWith('scenery')) continue;
    const never = (x, y) => (x.includes(':') && x.split(':')[0] === y.split(':')[0]) || (x === 'cardboard' && /crash/.test(y)) || (x === 'upgrade crashcart' && /^cardboard/.test(y));
    if (never(a, b) || never(b, a)) continue;
    let worst = 0; let where = null;
    for (const p of mine) for (const q of theirs) {
      if (gone.get(a)?.has(loose(q)) || gone.get(b)?.has(loose(p))) continue;
      const deep = depth(p, q); if (deep > worst) { worst = deep; where = p.middle.clone().add(q.middle).multiplyScalar(0.5); } }
    const meant = MEANT.some(([x, y]) => (x.test(a) && y.test(b)) || (x.test(b) && y.test(a)));
    if (worst > DEEP && !meant) found.push({ a, b, cm: Math.round(worst * 1000) / 10, at: where.toArray().map((n) => Number(n.toFixed(2))) });
  }
  return { things: list.length, drawn: list.map(([n]) => n).filter((n) => !n.startsWith('scenery')), failed, found: found.sort((x, y) => y.cm - x.cm) };
}

// ---- The house ----
/** The same, for one object, wherever it is and whether or not it is showing. */
function piecesOf(object, skip = () => false) {
  object.updateWorldMatrix(true, true);
  const out = [];
  object.traverse((mesh) => {
    const { material } = mesh;
    if (!mesh.isMesh || mesh.userData.kind || mesh.geometry.type === 'TubeGeometry' || material.visible === false || skip(mesh)) return;
    for (const b of lumpsOf(mesh.geometry)) {
      const p = placed(b, mesh.matrixWorld);
      if (p.sizes.some((n) => n < 0.005)) continue;
      out.push({ ...p, wall: Array.isArray(material), colour: material.color?.getHexString?.() ?? '' });
    }
  });
  return out;
}
const HOME_MEANT = [
  [/^house\/shed/, /^garden kit/], // the panels are on its roof, and the boxes are on its walls
  [/^house\/lampRoundTable/, /^smart: bed-sunrise/], // the bulb
  [/^house\/bedDouble/, /^smart: bed-blanket/],
  [/^house\/bedDouble at 4\.10/, /^built at (4\.4|4\.35|3\.7)0?, 3\.3|^built at 4\.40, 3\.29/], // the spare bed, which is where things are put
  [/^apple/, /^smart: wild-birdbox/],
  [/^house\/toilet/, /^smart: flush/], [/^house\/shower/, /^smart: bath-shower/], // on the handle, and the water
  [/^attic \d+ at (6\.30, 5\.66|3\.60, 6\.96)/, /^built at 6\.00/], // the ladder comes up through the floor, and the light hangs from a beam
  [/^smart: wat-valves/, /^built/], [/^garden kit at 12\.95/, /^built at 6\.00, -0\.08/], // pipes and spikes go in the ground
  [/^smart: wx-uv/, /^smart: wx-lightning/], [/^smart: le-pergola/, /^smart: le-speakers/], // up the same pole
  [/^house\/kitchenCabinet/, /^house\/kitchenCabinet|^built at 11\.63/], // one worktop
  [/^attic \d+ at (0\.30, 5\.24|6\.00, 5\.26)/, /^built/], // everything up there sits on the joists, or between them
  [/^attic \d+ at 5\.70, 6\.32/, /^built at 5\.70, 6\.14/], // the nest hangs from a rafter
];
/** Builds another house, with one of everything in it, and looks at each piece before they are all made into one. */
export async function reportHouse({ deep = DEEP, built = false } = {}) {
  const models = await loadModels(() => {});
  const named = new Map(Object.entries(models).flatMap(([name, m]) => { const ids = []; m.scene.traverse((o) => { if (o.isMesh) ids.push([o.geometry.uuid, name]); }); return ids; }));
  const nameOf = (object) => { let name = null; object.traverse((o) => { name ??= named.get(o.geometry?.uuid) ?? null; }); return name; };
  const roots = [];
  baking.watch = (root) => { roots.push(root); };
  const list = []; // [name, what it is, its pieces]
  try {
    const home = buildHouse(models);
    home.group.position.x = 0;
    for (const root of roots.splice(0)) for (const child of [...root.children]) {
      const model = nameOf(child);
      const mine = piecesOf(child);
      if (!mine.length) continue;
      const at = child.getWorldPosition(new T.Vector3());
      if (at.x < -3.1 || at.x > 15.1 || at.z < -0.1 || at.z > 24.1) continue;
      list.push([`${model ?? (mine[0].wall ? 'wall' : 'built')} at ${at.toArray().map((n) => n.toFixed(2)).join(', ')}${model ? '' : ` #${mine[0].colour}`}`, model ? 'model' : mine[0].wall ? 'wall' : 'built', mine]);
    }
    // Every door, shut, half way and open.
    const every = new Proxy({}, { get: () => true });
    home.swingDoors({}, 0, true);
    const shut = new Map(home.group.children.map((o) => [o, o.rotation.y]));
    home.swingDoors(every, 0, true);
    const doors = home.group.children.filter((o) => o.rotation.y !== shut.get(o));
    home.swingDoors({}, 0, true);
    for (const how of ['shut', 'half open', 'open']) {
      if (how !== 'shut') home.swingDoors(every, 0.276, false);
      for (const o of doors) list.push([`door at ${o.position.toArray().map((n) => n.toFixed(2)).join(', ')} ${how}`, 'door', piecesOf(o)]);
    }
    // The attic's own odds and ends, and whatever has been printed.
    let baked = false; // the first group in it is everything that was looked at above
    for (const o of home.attic.group.children) { if (!baked && o.children.length) { baked = true; continue; } const mine = piecesOf(o); if (mine.length) list.push([`attic ${list.length} at ${mine[0].middle.toArray().map((n) => n.toFixed(2)).join(', ')} #${mine[0].colour}`, 'attic', mine]); }
    const before = new Set();
    home.group.traverse((o) => { if (o.visible) before.add(o); });
    home.setPrints([...upgrades.keys()]);
    for (const o of home.group.children) if (o.visible && !before.has(o)) list.push([`printed at ${piecesOf(o)[0].middle.toArray().map((n) => n.toFixed(2)).join(', ')}`, 'thing', piecesOf(o)]);
    // Smart things, off and on.
    roots.length = 0;
    const s = newGame('overlaps');
    const things = createThings(home.group, new T.Scene());
    const fixed = [...roots[0].children];
    const live = things.targets('house').map((hit) => hit.parent);
    for (const on of [false, true]) {
      if (on) for (const id of PLACED) s.smart[id] = 'local';
      things.sync(s, () => true, true);
      things.settle(0, true);
      // The last thing in each is the small light that says whether it is working.
      live.forEach((o, n) => list.push([`smart: ${PLACED[n]}${on ? ' (on)' : ''}`, 'thing', [...piecesOf(fixed[n]), ...piecesOf(o, (x) => x === o.children.at(-1) || !x.visible)]]));
    }
    // Home Assistant boxes by the boiler, and what stands in the garden.
    roots.length = 0;
    for (const def of hardware.values()) if (def.spot === 'house' || def.spot === 'garden') { addHardware(s, def.id); s.hw.at(-1).inside = true; }
    const d = derive(s);
    const shelf = createHomeKit(home.group, 'house');
    for (const o of roots.splice(0)) list.push(['the Home Assistant shelf', 'thing', piecesOf(o)]);
    const kitGroup = home.group.children.at(-2);
    shelf.sync(s, d);
    kitGroup.children.forEach((o) => { const mine = piecesOf(o); if (mine.length) list.push([`on the shelf ${o.position.toArray().map((n) => n.toFixed(2)).join(', ')}`, 'thing', mine]); });
    const garden = createGardenKit(home.group);
    garden.sync(s, d);
    for (const root of roots.splice(0)) for (const o of root.children) { const mine = piecesOf(o); if (mine.length) list.push([`garden kit at ${mine[0].middle.toArray().map((n) => n.toFixed(2)).join(', ')} #${mine[0].colour}`, 'garden', mine]); }
  } finally { baking.watch = null; }
  const found = [];
  const pair = (a, b) => (a === 'built' && b === 'built' ? built : !((a === 'wall' || a === 'built') && (b === 'wall' || b === 'built')) && !(a === b && ['attic', 'garden', 'door'].includes(a)) && !(a === 'door' && b === 'wall') && !(a === 'wall' && b === 'door'));
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const [[a, ka, mine], [b, kb, theirs]] = [list[i], list[j]];
    if (!pair(ka, kb) || (a.startsWith('smart') && a.replace(' (on)', '') === b.replace(' (on)', ''))) continue;
    let [worst, where] = [0, null];
    for (const p of mine) for (const q of theirs) { const n = depth(p, q); if (n > worst) { worst = n; where = p.middle.clone().add(q.middle).multiplyScalar(0.5); } }
    if (worst > deep && !HOME_MEANT.some(([x, y]) => (x.test(a) && y.test(b)) || (x.test(b) && y.test(a)))) found.push({ a, b, cm: Math.round(worst * 1000) / 10, at: where.toArray().map((n) => Number(n.toFixed(2))) });
  }
  found.sort((x, y) => y.cm - x.cm);
  // Off and on are mostly the same picture.
  const told = new Set();
  return { things: list.length, sizes: list.map(([name, , mine]) => { const box = new T.Box3(); for (const p of mine) for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) box.expandByPoint(p.middle.clone().addScaledVector(p.axes[0], i * p.sizes[0]).addScaledVector(p.axes[1], j * p.sizes[1]).addScaledVector(p.axes[2], k * p.sizes[2])); return [name, box.min.toArray(), box.max.toArray()].map((x) => (Array.isArray(x) ? x.map((n) => n.toFixed(2)).join(', ') : x)).join(' | '); }), found: found.filter(({ a, b }) => { const k = `${a}|${b}`.replaceAll(' (on)', ''); return !told.has(k) && told.add(k); }) };
}

/** Walks round the whole house from the garage door, and says who and what cannot be got to. wide: how much room you need on each side of you. Open every door first. */
export function reportWalk(world, wide = 0.24) {
  const STEP = 0.05;
  world.stand(11.35, 3.75, 0, 0, 'house');
  const { player } = world;
  const lists = [0, UPSTAIRS].map((y) => { player.y = y; return world.solids(); });
  player.y = 0;
  const free = (x, z, y) => !lists[levelOf(y)].some((b) => x + HOME_X > b.x0 - wide && x + HOME_X < b.x1 + wide && z > b.z0 - wide && z < b.z1 + wide);
  const key = (i, j, y) => `${i},${j},${levelOf(y)}`;
  const first = [Math.round(11.35 / STEP), Math.round(3.75 / STEP), 0];
  const seen = new Map([[key(...first), first]]);
  for (const [i, j, y] of seen.values()) for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const [a, b] = [i + di, j + dj];
    const [x, z] = [a * STEP, b * STEP];
    if (x < -3 || x > 15 || z < 0 || z > 24) continue;
    const next = footing(x, z, y);
    const k = key(a, b, next);
    if (!seen.has(k) && free(x, z, next)) seen.set(k, [a, b, next]);
  }
  const been = [...seen.values()].map(([i, j, y]) => [i * STEP, j * STEP, levelOf(y)]);
  const near = (x, z, level) => been.reduce((d, [a, b, n]) => (n === level ? Math.min(d, Math.hypot(a - x, b - z)) : d), Infinity);
  const wanted = Object.entries(SPOTS).map(([id, [x, y, z]]) => [id, x, z, levelOf(y), 1.3]);
  for (const d of ROOM_DOORS) for (const side of [-0.6, 0.6]) wanted.push([`${d.name}, ${side < 0 ? 'near' : 'far'} side`, ...(d.axis === 'x' ? [d.mid, d.at + side] : [d.at + side, d.mid]), d.level, 0.15]);
  wanted.push(['the garden door', 6.1, 12, 0, 0.3], ['the front door', 6.6, 0.5, 0, 0.3]);
  return { steps: been.length, stuck: wanted.map(([name, x, z, level, reach]) => ({ name, metres: Number(near(x, z, level).toFixed(2)), reach })).filter((w) => w.metres > w.reach) };
}
