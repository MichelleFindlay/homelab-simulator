// Upstairs: a landing, Kit's room, the box room Sam works in, a spare room, a bathroom and an airing cupboard with pretensions.
import * as T from '../vendor/three.module.min.js';
import { box, cylinder } from './garage.js';
import { colour, pattern } from './bake.js';
import * as tex from './textures.js';

export const UPSTAIRS = 2.67; // height of the floor
export const TALL = 2.43;
const [S, E, W] = [Math.PI, Math.PI / 2, -Math.PI / 2];
const HOLE = 2.45; // how far the stairwell reaches from the front of the house
const HALF = 1.34; // feet above this are upstairs
export const ATTIC = 5.24; // the attic floor
const HIGH = 4; // feet above this are in the attic
/** The underside of the rafters, which is what you hit your head on. z: from the front of the house. */
export const atticRoof = (z) => 6.04 + (2.45 - Math.abs(z - 4.6)) * 0.42;

/** Which floor somebody is on. y: how high their feet are. */
export const levelOf = (y) => (y > HIGH ? 2 : y > HALF ? 1 : 0);
/** How high the floor is under somebody whose feet were at y. x, z: from the corner of the house. */
export function footing(x, z, y) {
  if (y > HIGH) return ATTIC;
  const up = y > HALF;
  if (x < 4.8 || x > 5.69 || z > 3.09 || z < -0.2 || (y > UPSTAIRS - 0.45 && z > HOLE - 0.05)) return up ? UPSTAIRS : 0;
  return Math.min(1, Math.max(0, (3.09 - z) / 2.59)) * UPSTAIRS;
}
export function roomUpstairs(x, z) {
  if (z > 4.6) return x < 6.05 ? 'spareroom' : x < 9.2 ? 'upbath' : 'airing';
  return x < 4.8 ? 'kitroom' : x < 7.4 ? 'landing' : 'boxroom';
}
/** Things up here worth a look: kind, size, where. room says which wall not to reach through. */
export const UPSTAIRS_SPOTS = [
  ['kitdesk', 'kitroom', 0.75, 0.7, 1.3, 0.45, 3.65, 1.4], ['lofthatch', 'landing', 0.8, 0.12, 0.8, 6.5, 5.03, 3.4], ['sparebed', 'spareroom', 1.7, 0.8, 1.6, 4.1, 3.0, 8.2],
  ['boxdesk', 'boxroom', 1.3, 0.75, 0.7, 10.3, 3.6, 0.5], ['airing', 'airing', 0.7, 1.7, 1.2, 11.5, 3.6, 7.6],
];

export function buildUpstairs({ still, white, plaster, wood, wall, brick, planks, checks, paper, run, door, pane, put, solid, storey }) {
  const top = UPSTAIRS;
  storey(1);
  const lie = (x0, x1, z0, z1, material) => box(still, x1 - x0, 0.06, z1 - z0, (x0 + x1) / 2, top - 0.03, (z0 + z1) / 2, material, { cast: false });
  const carpet = (hex) => pattern(tex.texture(tex.ground(hex, 14000, 0.2), { repeat: [1, 1] }), [1.4, 1.4], { roughness: 1 });
  const landing = carpet('#7f8f86');
  lie(0, 4.8, 0, 4.6, carpet('#5f6f8f')); lie(5.68, 7.4, 0, 4.6, landing); lie(4.8, 5.68, HOLE, 4.6, landing);
  lie(7.4, 12, 0, 4.6, pattern(tex.texture(planks(25, 46), { repeat: [1, 1] }), [1.5, 1.2], { roughness: 0.6 }));
  lie(0, 6.05, 4.6, 9.2, carpet('#a08f7c'));
  lie(6.05, 9.2, 4.6, 9.2, pattern(tex.texture(checks('#d8dede', '#8fa9ae', '#6f868c'), { repeat: [1, 1] }), [0.5, 0.5], { roughness: 0.35 }));
  lie(9.2, 12, 4.6, 9.2, pattern(tex.texture(planks(29, 50), { repeat: [1, 1] }), [1.5, 1.2]));
  box(still, 12, 0.08, 9.2, 6, top + TALL + 0.04, 4.6, plaster);

  const rooms = {
    kit: pattern(tex.texture(paper('#3f4f6f', '#55668a'), { repeat: [1, 1] }), [0.7, 0.7]), landing: colour('#ddd3bc', { roughness: 1 }), box: colour('#b9c7bd', { roughness: 1 }),
    spare: pattern(tex.texture(paper('#e2cfc0', '#cfae9c'), { repeat: [1, 1] }), [0.6, 0.6]), bath: wall.bathroom, airing: colour('#e6dfcd', { roughness: 1 }), out: brick,
  };
  run('x', 0, 0, 4.8, rooms.out, rooms.kit, [pane(2.4, 1.6)]);
  run('x', 0, 4.8, 7.4, rooms.out, rooms.landing, [pane(6.6, 0.8, 1.0)]);
  run('x', 0, 7.4, 12, rooms.out, rooms.box, [pane(10.3, 1.5, 1.05)]);
  run('x', 4.6, 0, 4.8, rooms.kit, rooms.spare);
  run('x', 4.6, 4.8, 6.05, rooms.landing, rooms.spare, [door(5.4, 1.0)]);
  run('x', 4.6, 6.05, 7.4, rooms.landing, rooms.bath, [door(6.75, 1.0)]);
  run('x', 4.6, 7.4, 9.2, rooms.box, rooms.bath);
  run('x', 4.6, 9.2, 12, rooms.box, rooms.airing, [door(10.6, 0.95)]);
  run('x', 9.2, 0, 6.05, rooms.spare, rooms.out, [pane(2.2, 1.5)]);
  run('x', 9.2, 6.05, 9.2, rooms.bath, rooms.out, [pane(7.6, 0.9, 1.25)]);
  run('x', 9.2, 9.2, 12, rooms.airing, rooms.out, [pane(10.6, 1.1)]);
  run('z', 0, 0, 4.6, rooms.out, rooms.kit);
  run('z', 0, 4.6, 9.2, rooms.out, rooms.spare);
  run('z', 4.8, 0, 4.6, rooms.kit, rooms.landing, [door(3.55, 0.98)]);
  run('z', 7.4, 0, 4.6, rooms.landing, rooms.box, [door(2.4, 0.98)]);
  run('z', 6.05, 4.6, 9.2, rooms.spare, rooms.bath);
  run('z', 9.2, 4.6, 9.2, rooms.bath, rooms.airing);
  run('z', 12, 0, 4.6, rooms.box, rooms.out);
  run('z', 12, 4.6, 9.2, rooms.airing, rooms.out);
  // A white band where one floor meets the other, outside.
  for (const z of [-0.06, 9.26]) box(still, 12.3, 0.16, 0.08, 6, 2.6, z, white, { cast: false });
  for (const x of [-0.06, 12.06]) box(still, 0.08, 0.16, 9.4, x, 2.6, 4.6, white, { cast: false });

  // The banisters, so that nobody goes down the quick way
  for (let z = 0.8; z <= HOLE; z += 0.165) box(still, 0.03, 0.85, 0.03, 5.69, top + 0.42, z, white);
  for (let x = 4.95; x < 5.68; x += 0.165) box(still, x > 5.6 ? 0.08 : 0.03, 0.85, 0.03, x, top + 0.42, HOLE + 0.02, white);
  box(still, 0.06, 0.05, HOLE - 0.72, 5.69, top + 0.87, (HOLE + 0.78) / 2, wood); box(still, 0.9, 0.05, 0.06, 5.25, top + 0.87, HOLE + 0.02, wood);
  for (const z of [0.76, HOLE + 0.02]) box(still, 0.09, 1.0, 0.09, 5.69, top + 0.5, z, wood);
  solid(5.66, 5.72, 0.72, HOLE + 0.04); solid(4.8, 5.72, HOLE - 0.02, HOLE + 0.06);

  const up = (name, x, z, more = {}) => put(name, x, z, { ...more, y: top + (more.y ?? 0) });
  const on = { block: false };
  const add = (w, h, d, x, y, z, hex, more) => box(still, w, h, d, x, top + y, z, colour(hex), more);
  // ---- Landing ----
  up('pottedPlant', 7.12, 0.35, {}); up('rugRectangle', 6.53, 3.6, { ry: 0, k: 0.48, ...on });
  add(0.75, 0.03, 0.75, 6.5, TALL - 0.015, 3.4, '#d9d2c2'); add(0.65, 0.02, 0.65, 6.5, TALL - 0.035, 3.4, '#f4f0e6'); add(0.1, 0.02, 0.03, 6.5, TALL - 0.05, 3.68, '#8d9793');
  // ---- Kit ----
  up('bedDouble', 3.05, 1.21, { ry: S, kx: 0.72 });
  add(0.7, 0.05, 1.5, 0.45, 0.72, 1.4, '#2b3036'); for (const z of [0.75, 2.05]) add(0.6, 0.7, 0.05, 0.45, 0.35, z, '#23282a');
  add(0.05, 0.42, 0.72, 0.25, 1.05, 1.35, '#15181b'); add(0.01, 0.37, 0.66, 0.279, 1.05, 1.35, '#58b98a'); add(0.012, 0.16, 0.2, 0.282, 0.98, 1.25, '#8a6844'); add(0.012, 0.1, 0.34, 0.284, 0.91, 1.4, '#4f8f3a');
  add(0.05, 0.3, 0.5, 0.3, 0.98, 2.0, '#15181b', { ry: -0.35 }); add(0.16, 0.02, 0.42, 0.55, 0.755, 1.35, '#3a4148'); add(0.4, 0.46, 0.2, 0.45, 0.24, 0.98, '#15181b');
  for (const [y, c] of [[0.36, '#e8558a'], [0.24, '#58c4e8'], [0.12, '#9a6ae8']]) add(0.012, 0.03, 0.14, 0.656, y, 0.98, c);
  solid(0, 0.82, 0.65, 2.15);
  up('chair', 1.12, 1.55, { ry: W, ...on }); up('bookcaseOpen', 0.5, 4.25, { ry: 0 });
  up('rugRectangle', 2.3, 3.0, { ry: 0.12, k: 0.8, ...on }); up('speaker', 4.4, 0.4, { ry: 0 });
  for (const [x, y, w, h, a, b] of [[1.3, 1.55, 0.5, 0.7, '#e8a83c', '#a3281f'], [2.05, 1.6, 0.42, 0.6, '#58c4e8', '#2b3a6f'], [2.8, 1.5, 0.6, 0.45, '#9ad06a', '#2f4a2a']]) { add(w, h, 0.012, x, y, 4.53, a); add(w * 0.7, h * 0.35, 0.014, x, y - h * 0.18, 4.525, b); add(w * 0.35, h * 0.2, 0.014, x, y + h * 0.24, 4.525, '#f4f0e4'); }
  add(0.5, 0.16, 0.4, 3.6, 0.08, 3.9, '#5b7f9f', { ry: 0.4 }); add(0.34, 0.1, 0.44, 1.75, 0.05, 3.55, '#a3281f', { ry: -0.6 }); add(0.3, 0.05, 0.3, 4.0, 0.025, 2.9, '#d9a07a', { ry: 0.7 }); // the floor, which is storage
  // ---- The box room ----
  add(1.7, 0.05, 0.62, 10.3, 0.73, 0.5, '#b98a5a'); for (const x of [9.5, 11.1]) add(0.05, 0.72, 0.55, x, 0.36, 0.5, '#8f6440');
  add(0.6, 0.38, 0.03, 10.3, 1.05, 0.34, '#23282a'); add(0.55, 0.33, 0.01, 10.3, 1.05, 0.36, '#cfe0ee'); for (let i = 0; i < 6; i++) add(0.15, 0.13, 0.012, 10.12 + (i % 3) * 0.18, 1.12 - Math.floor(i / 3) * 0.15, 0.364, ['#a86a4a', '#5f7f9f', '#8f6f9f', '#6f8f5a', '#c9a24a', '#5f5a7a'][i]);
  add(0.34, 0.02, 0.24, 10.3, 0.765, 0.58, '#a9b2b4'); cylinder(still, 0.04, 0.09, 10.85, top + 0.8, 0.55, colour('#a3281f')); add(0.1, 0.03, 0.17, 9.85, 0.77, 0.55, '#23282a');
  solid(9.42, 11.18, 0.14, 0.82);
  up('bookcaseOpen', 7.85, 4.11, { ry: E, block: true }); up('lampRoundFloor', 11.6, 0.42, {}); up('rugRectangle', 9.9, 2.3, { k: 0.85, ...on });
  for (const [x, z, w, h, r] of [[11.5, 3.9, 0.62, 0.45, 0.1], [11.55, 3.85, 0.5, 0.38, -0.2], [11.45, 3.2, 0.5, 0.5, 0.3], [8.0, 0.45, 0.6, 0.5, 0], [8.05, 0.45, 0.5, 0.4, 0.2]]) { const y = (x === 11.55 ? 0.45 : x === 8.05 ? 0.5 : 0) + h / 2; add(w, h, 0.45, x, y, z, '#c0935a', { ry: r }); add(0.07, h + 0.004, 0.455, x, y, z, '#efe0bd', { ry: r }); }
  solid(11.1, 11.9, 2.9, 4.2); solid(7.6, 8.4, 0.1, 0.75);
  // ---- The spare room ----
  up('bedDouble', 4.1, 8.0, { ry: 0 }); up('bedsideTableWithDrawer', 2.75, 8.8, { ry: S }); up('lampRoundTable', 2.75, 8.8, { y: 0.52, ...on });
  add(0.5, 1.9, 1.5, 0.32, 0.95, 5.6, '#a88a64'); add(0.012, 1.7, 0.02, 0.58, 0.95, 5.6, '#5f4a30'); for (const z of [5.5, 5.7]) add(0.02, 0.16, 0.02, 0.585, 0.95, z, '#c9a24a'); solid(0.05, 0.62, 4.85, 6.35);
  add(0.5, 0.9, 0.16, 3.7, 1.0, 7.4, '#23282a', { rx: -1.35 }); add(0.42, 0.06, 0.3, 4.4, 0.62, 7.6, '#d8d4c8', { ry: 0.5 }); add(0.42, 0.06, 0.3, 4.35, 0.68, 7.62, '#59636a', { ry: 0.2 }); add(0.3, 0.12, 0.3, 3.7, 0.65, 8.1, '#8d9793', { ry: 0.3 }); // the guest is a pile of keyboards
  up('rugRectangle', 2.2, 6.9, { ry: E, k: 0.85, ...on }); up('pottedPlant', 0.4, 8.8, {});
  // ---- The bathroom ----
  up('bathtub', 6.75, 7.6, { ry: E }); up('toilet', 8.64, 8.55, { ry: W }); up('bathroomSink', 8.85, 6.4, { ry: W }); add(0.8, 0.03, 0.5, 7.9, 0.015, 7.4, '#7f9fb0', { cast: false });
  add(0.02, 0.6, 0.5, 9.12, 1.45, 6.4, '#cfe3e8');
  // ---- The airing cupboard, which is a room, and warm ----
  cylinder(still, 0.3, 1.25, 11.55, top + 0.63, 5.15, colour('#b0632f', { roughness: 0.4 })); cylinder(still, 0.02, 1.1, 11.55, top + 1.8, 5.15, colour('#b87a4a')); solid(11.2, 11.95, 4.7, 5.5);
  for (const y of [0.35, 0.8, 1.25, 1.7]) { add(0.55, 0.03, 2.4, 11.68, y, 7.6, '#e8e4d8'); for (let i = 0; i < 5; i++) add(0.4, 0.09 + ((i * 3 + y * 7) % 3) * 0.05, 0.34, 11.68, y + 0.08, 6.65 + i * 0.47, ['#e9e4d6', '#8fa9ae', '#cfae9c', '#7f8f86', '#d8c9c4'][(i + Math.round(y * 4)) % 5]); }
  solid(11.35, 11.95, 6.35, 8.85);
  up('washer', 9.7, 8.7, { ry: S }); add(0.6, 0.35, 0.42, 9.7, 1.12, 8.7, '#d8d4c8');
  // Pictures
  for (const [x, z, ry, c] of [[7.33, 3.75, W, '#8fb7c9'], [6.12, 5.6, E, '#d9a07a'], [3.2, 4.67, 0, '#9fb87a']]) { const g = new T.Group(); g.position.set(x, top + 1.6, z); g.rotation.y = ry; still.add(g); box(g, 0.56, 0.44, 0.02, 0, 0, 0.01, wood); box(g, 0.5, 0.38, 0.01, 0, 0, 0.02, colour(c)); box(g, 0.5, 0.14, 0.01, 0, -0.12, 0.022, colour('#5f7a5a')); }
  storey(0);
}
