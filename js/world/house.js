// Indoors, the conservatory and the back garden. A place of its own, well away from the garage: the doors take you there.
// Metres from the front left corner of the house: x to the right, z from the front door towards the garden.
import * as T from '../vendor/three.module.min.js';
import { box, cylinder } from './garage.js';
import { hitBox } from './lab.js';
import { bake, colour, pattern } from './bake.js';
import * as tex from './textures.js';
import { UPSTAIRS, TALL, UPSTAIRS_SPOTS, buildUpstairs, footing, levelOf, roomUpstairs, ATTIC, atticRoof } from './upstairs.js';
import { createAttic, HATCH } from './attic.js';
import { suburbs, tree, villa } from './skyline.js';
import { ROOM_DOORS } from '../data/doors.js';

export const HOME_X = 300; // how far away the house is
const UP = 2.55;
const THICK = 0.12;
export const HOUSE_MODELS = ['loungeSofa', 'loungeChair', 'televisionModern', 'tvCabinet', 'tableCoffee', 'bookcaseOpen', 'lampRoundFloor', 'rugRectangle', 'pottedPlant', 'speaker', 'kitchenStove', 'kitchenFridge', 'kitchenSink', 'kitchenCabinet', 'wallMountedKitchenCabinet', 'kitchenCoffeeMachine', 'toaster', 'table', 'chair', 'washer', 'dryer', 'bathtub', 'toilet', 'bathroomSink', 'shower', 'bedDouble', 'bedsideTableWithDrawer', 'lampRoundTable', 'standingCoatRack', 'trashcan', 'tub', 'bbq', 'shed', 'coop'];
const [S, E, W] = [Math.PI, Math.PI / 2, -Math.PI / 2];
/** Where each of the household is to be found: x, height, z, which way they face, and what they are doing. */
export const SPOTS = { pat: [3.5, 0.32, 6.55, W, 'sit'], sam: [10.3, UPSTAIRS, 1.35, S, 'idle'], robin: [10.35, 0, 8.45, -2.4, 'idle'], kit: [2.35, UPSTAIRS + 0.3, 1.35, W, 'sit'] };

const planks = (base, l) => tex.canvas(512, 512, (x, w, h) => {
  for (let row = 0; row < 8; row++) {
    const shift = (row * 197) % 512;
    for (let i = -1; i < 2; i++) {
      x.fillStyle = `hsl(${base} ${34 + ((row * 7 + i * 5) % 9)}% ${l + ((row * 13 + i * 11) % 9)}%)`;
      x.fillRect(i * 512 + shift, row * 64, 512, 64);
      for (let k = 0; k < 14; k++) { x.fillStyle = `rgba(40,22,8,${0.03 + (k % 4) * 0.015})`; x.fillRect(i * 512 + shift + ((k * 83) % 400), row * 64 + ((k * 29) % 60), 90 + ((k * 31) % 90), 1.5); }
      x.fillStyle = 'rgba(30,16,6,.55)';
      x.fillRect(i * 512 + shift, row * 64, 2, 64);
    }
    x.fillStyle = 'rgba(30,16,6,.5)';
    x.fillRect(0, row * 64, w, 2);
  }
  x.globalAlpha = 1;
});
const checks = (a, b, line) => tex.canvas(256, 256, (x) => { for (const [i, j] of [[0, 0], [0, 1], [1, 0], [1, 1]]) { x.fillStyle = (i + j) % 2 ? a : b; x.fillRect(i * 128, j * 128, 128, 128); } x.strokeStyle = line; x.lineWidth = 3; x.strokeRect(0, 0, 128, 128); x.strokeRect(128, 128, 128, 128); x.strokeRect(0, 128, 128, 128); x.strokeRect(128, 0, 128, 128); });
const paper = (base, mark) => tex.canvas(256, 256, (x, w, h) => { x.fillStyle = base; x.fillRect(0, 0, w, h); x.strokeStyle = mark; x.lineWidth = 3; for (const [cx, cy] of [[64, 64], [192, 192]]) for (let i = 0; i < 5; i++) { x.beginPath(); x.ellipse(cx, cy, 9, 34, (i * Math.PI) / 5, 0, 7); x.stroke(); } });

// The furniture arrives in one set of colours. These are ours.
const DYE = { carpet: '#4f7f8a', carpetWhite: '#e9e4d6', carpetDarker: '#3d6670', carpetBlue: '#5b7f9f', wood: '#b98a5a', woodDark: '#8f6440', metal: '#a9b2b4', metalMedium: '#7f8b8f', metalDark: '#4d585c', metalLight: '#d3dadb', plant: '#4f8f5a', lamp: '#fff0c4', glass: '#cfe3e8', _defaultMat: '#efece4', white: '#efece4' };

export function buildHouse(models) {
  const group = new T.Group();
  group.position.x = HOME_X;
  const still = new T.Group();
  const colliders = [];
  let level = 0; // which floor is being built
  let [lift, tall] = [0, UP];
  const storey = (n) => { level = n; [lift, tall] = n ? [UPSTAIRS, TALL] : [0, UP]; };
  const solid = (x0, x1, z0, z1) => colliders.push({ x0: x0 + HOME_X, x1: x1 + HOME_X, z0, z1, level });

  const white = colour('#f0ece2', { roughness: 0.6 });
  const plaster = colour('#f3efe6', { roughness: 1 });
  const wood = colour('#8a6844');
  const glass = colour('#d8ecf2', { transparent: true, opacity: 0.16, roughness: 0.05 });
  const brick = pattern(tex.texture(tex.bricks, { repeat: [1, 1] }), [1.8, 1.2]);
  const slates = pattern(tex.texture(tex.tiles, { repeat: [1, 1] }), [2, 2], { side: T.DoubleSide });
  const lawn = pattern(tex.texture(tex.ground('#86ad66', 9000, 0.14), { repeat: [1, 1] }), [3, 3], { color: '#7da456' });
  const paving = pattern(tex.texture(checks('#c9c2b3', '#bdb5a5', '#a29a8a'), { repeat: [1, 1] }), [1.2, 1.2]);
  const wall = {
    hall: colour('#d8cdb4', { roughness: 1 }), bedroom: pattern(tex.texture(paper('#b9c4cf', '#a5b3c1'), { repeat: [1, 1] }), [0.6, 0.6]), bathroom: pattern(tex.texture(checks('#e9f0ee', '#dfe9e8', '#c3cfce'), { repeat: [1, 1] }), [0.4, 0.4], { roughness: 0.35 }),
    utility: colour('#c9d2c0', { roughness: 1 }), living: colour('#cfae8c', { roughness: 1 }), kitchen: colour('#dfd6ae', { roughness: 1 }), out: brick,
  };

  // ---- Floors and ceilings ----
  const floors = [
    ['hall', 4.8, 7.4, 0, 4.6, pattern(tex.texture(checks('#3f4a4a', '#d9d2c2', '#8a8578'), { repeat: [1, 1] }), [0.7, 0.7], { roughness: 0.45 })],
    ['bedroom', 0, 4.8, 0, 4.6, pattern(tex.texture(tex.ground('#8f8576', 14000, 0.2), { repeat: [1, 1] }), [1.4, 1.4], { roughness: 1 })],
    ['bathroom', 7.4, 12, 0, 2.7, pattern(tex.texture(checks('#6f97a0', '#5f8791', '#4a6d76'), { repeat: [1, 1] }), [0.6, 0.6], { roughness: 0.35 })],
    ['utility', 7.4, 12, 2.7, 4.6, pattern(tex.texture(checks('#a9a294', '#9f988a', '#857f72'), { repeat: [1, 1] }), [0.8, 0.8])],
    ['living', 0, 6.05, 4.6, 9.2, pattern(tex.texture(planks(27, 40), { repeat: [1, 1] }), [1.5, 1.2], { roughness: 0.55 })],
    ['kitchen', 6.05, 12, 4.6, 9.2, pattern(tex.texture(checks('#ded8c8', '#8fa79a', '#7a8f84'), { repeat: [1, 1] }), [0.9, 0.9], { roughness: 0.4 })],
    ['conservatory', 3.4, 8.8, 9.2, 12.4, paving],
  ];
  for (const [id, x0, x1, z0, z1, material] of floors) {
    box(still, x1 - x0, 0.1, z1 - z0, (x0 + x1) / 2, -0.05, (z0 + z1) / 2, material, { cast: false });
    if (id !== 'hall' && id !== 'conservatory') box(still, x1 - x0, 0.1, z1 - z0, (x0 + x1) / 2, UP + 0.05, (z0 + z1) / 2, plaster);
  }
  // Over the stairs there is a hole.
  box(still, 1.72, 0.1, 4.6, 6.54, UP + 0.05, 2.3, plaster);
  box(still, 0.88, 0.1, 2.15, 5.24, UP + 0.05, 3.525, plaster);

  // ---- Walls. Each run says what is on either side of it, and where the holes are ----
  const door = (at, w = 1) => ({ at, w, y0: 0, y1: 2.08 });
  const pane = (at, w, y0 = 0.9, y1 = 2.1) => ({ at, w, y0, y1, glass: true });
  function run(axis, at, from, to, low, high, holes = []) {
    const along = axis === 'x';
    const faces = along ? [white, white, white, white, high, low] : [high, low, white, white, white, white];
    const piece = (a, b, y0, y1) => { if (b - a > 0.001 && y1 - y0 > 0.001) { const mid = (a + b) / 2; box(still, along ? b - a : THICK, y1 - y0, along ? THICK : b - a, along ? mid : at, lift + (y0 + y1) / 2, along ? at : mid, faces); } };
    const bar = (a, b, y0, y1, deep = 0.18, material = white) => box(still, along ? b - a : deep, y1 - y0, along ? deep : b - a, along ? (a + b) / 2 : at, lift + (y0 + y1) / 2, along ? at : (a + b) / 2, material, { cast: false });
    const block = (a, b) => (along ? solid(a, b, at - 0.07, at + 0.07) : solid(at - 0.07, at + 0.07, a, b));
    let last = along ? from - THICK / 2 : from;
    const end = along ? to + THICK / 2 : to;
    let start = last;
    const foot = level ? -0.12 : 0; // down to the ceiling below
    for (const { at: mid, w, y0, y1, glass: isWindow, shut } of holes) {
      const [a, b] = [mid - w / 2, mid + w / 2];
      piece(last, a, foot, tall); piece(a, b, foot, y0); piece(a, b, y1, tall);
      bar(last, a, 0, 0.1, 0.15);
      bar(a - 0.05, a, Math.max(0, y0 - 0.05), y1 + 0.05); bar(b, b + 0.05, Math.max(0, y0 - 0.05), y1 + 0.05); bar(a - 0.05, b + 0.05, y1, y1 + 0.06);
      if (isWindow) { bar(a - 0.08, b + 0.08, y0 - 0.05, y0, 0.26); bar(mid - 0.025, mid + 0.025, y0, y1, 0.07); bar(a, b, y0 + (y1 - y0) * 0.68, y0 + (y1 - y0) * 0.68 + 0.04, 0.07); bar(a, b, y0, y1, 0.02, glass); bar(a, b, 0, 0.1, 0.15); }
      if (!isWindow && !shut) { block(start, a); start = b; }
      last = b;
    }
    piece(last, end, foot, tall);
    bar(last, end, 0, 0.1, 0.15);
    block(start, end);
  }
  run('x', 0, 0, 4.8, wall.out, wall.bedroom, [pane(2.4, 1.8)]);
  run('x', 0, 4.8, 7.4, wall.out, wall.hall, [{ ...door(6.6), shut: true }]);
  run('x', 0, 7.4, 12, wall.out, wall.bathroom, [pane(9.3, 0.9, 1.45, 2.15)]);
  run('x', 2.7, 7.4, 12, wall.bathroom, wall.utility);
  run('x', 4.6, 0, 4.8, wall.bedroom, wall.living);
  run('x', 4.6, 4.8, 6.05, wall.hall, wall.living, [door(5.4, 1.05)]);
  run('x', 4.6, 6.05, 7.4, wall.hall, wall.kitchen, [door(6.75, 1.05)]);
  run('x', 4.6, 7.4, 12, wall.utility, wall.kitchen);
  run('x', 9.2, 0, 6.05, wall.living, wall.out, [pane(2, 1.9, 0.85), door(4.9, 1.4)]);
  run('x', 9.2, 6.05, 12, wall.kitchen, wall.out, [door(7.5, 1.05), pane(10, 1.8, 1.0)]);
  run('z', 0, 0, 4.6, wall.out, wall.bedroom);
  run('z', 0, 4.6, 9.2, wall.out, wall.living);
  run('z', 4.8, 0, 4.6, wall.bedroom, wall.hall, [door(3.85)]);
  run('z', 7.4, 0, 2.7, wall.hall, wall.bathroom, [door(1.32)]);
  run('z', 7.4, 2.7, 4.6, wall.hall, wall.utility, [door(3.7, 0.95)]);
  run('z', 6.05, 4.6, 9.2, wall.living, wall.kitchen);
  run('z', 12, 0, 2.7, wall.bathroom, wall.out);
  run('z', 12, 2.7, 4.6, wall.utility, wall.out, [{ ...door(3.75, 0.9), shut: true }]);
  run('z', 12, 4.6, 9.2, wall.kitchen, wall.out, [pane(6.9, 1.3, 1.15)]);

  // The two doors that go somewhere else
  const leaf = (x, z, ry, paint) => { const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry; still.add(g); box(g, 0.98, 2.06, 0.06, 0, 1.03, 0, colour(paint)); for (const [px, py, w, h] of [[-0.22, 0.45, 0.32, 0.55], [0.22, 0.45, 0.32, 0.55], [-0.22, 1.3, 0.32, 0.7], [0.22, 1.3, 0.32, 0.7]]) box(g, w, h, 0.02, px, py, 0.035, colour(paint, { roughness: 0.5 })); return g; };
  const front = leaf(6.6, 0, 0, '#8a2f2a');
  box(front, 0.76, 0.2, 0.012, 0, 1.83, 0.034, colour('#cfe6ee', { emissive: '#9fc4d4', emissiveIntensity: 0.6 }));
  leaf(12, 3.75, W, '#e6e1d4').scale.x = 0.9;
  cylinder(still, 0.025, 0.06, 11.92, 1.02, 3.42, colour('#8d9793'), { rz: E });
  box(still, 1.0, 0.015, 0.55, 6.6, 0.01, 0.5, colour('#6a5236', { roughness: 1 }));

  // The stairs
  for (let i = 0; i < 13; i++) {
    const y = (i + 1) * 0.2;
    box(still, 0.8, y, 0.22, 5.26, y / 2, 2.98 - i * 0.22, white);
    box(still, 0.5, 0.012, 0.225, 5.26, y + 0.006, 2.98 - i * 0.22, colour('#8a3f3a', { roughness: 1 }), { cast: false });
    if (i % 2 === 0 && i < 9) box(still, 0.025, 0.85, 0.025, 5.64, y + 0.42, 2.98 - i * 0.22, white);
  }
  box(still, 0.05, 0.05, 2.35, 5.64, 1.86, 2.04, wood, { rx: 0.738 });
  box(still, 0.09, 1.15, 0.09, 5.64, 0.57, 3.05, wood);
  solid(5.66, 5.72, 0, 2.95); solid(5.58, 5.72, 2.95, 3.1);

  // ---- Furniture ----
  const dyed = (m) => { const found = DYE[m.name]; return found ? colour(found, { roughness: /metal|glass/.test(m.name) ? 0.45 : 0.85 }) : m; };
  const put = (name, x, z, { y = 0, ry = 0, k = 1, block = true, kx = 1 } = {}) => {
    const g = models[`house/${name}`].scene.clone(true);
    g.traverse((m) => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; m.material = Array.isArray(m.material) ? m.material.map(dyed) : dyed(m.material); } });
    g.scale.multiplyScalar(k);
    g.scale.x *= kx;
    g.rotation.y = ry;
    g.position.set(x, y, z);
    still.add(g);
    g.updateMatrixWorld(true);
    if (block) { const b = new T.Box3().setFromObject(g); solid(b.min.x, b.max.x, b.min.z, b.max.z); }
    return g;
  };
  const on = { block: false };
  // Living room
  put('tvCabinet', 0.36, 6.9, { ry: E });
  put('televisionModern', 0.42, 6.9, { ry: E, y: 0.62, ...on });
  put('speaker', 0.3, 5.75, { ry: E }); put('speaker', 0.3, 8.05, { ry: E });
  put('rugRectangle', 2.2, 6.9, { ry: E, y: 0.005, ...on });
  put('loungeSofa', 3.65, 6.9, { ry: W });
  put('tableCoffee', 2.05, 6.9, { ry: E });
  put('loungeChair', 2.0, 5.15, {});
  put('bookcaseOpen', 0.55, 4.95, {});
  put('lampRoundFloor', 3.75, 5.45, { ry: W });
  put('pottedPlant', 0.4, 8.85, {});
  // Kitchen
  put('kitchenFridge', 8.24, 4.98, {});
  put('kitchenStove', 9.13, 5.11, {});
  put('kitchenCabinet', 9.99, 5.11, {}); put('kitchenCabinet', 10.85, 5.11, {});
  put('kitchenCabinet', 11.5, 5.95, { ry: W }); put('kitchenSink', 11.5, 6.81, { ry: W }); put('kitchenCabinet', 11.5, 7.67, { ry: W });
  box(still, 0.62, 0.9, 0.9, 11.63, 0.45, 5.11, colour(DYE.wood)); box(still, 0.62, 0.03, 0.9, 11.63, 0.885, 5.11, white);
  put('wallMountedKitchenCabinet', 9.99, 4.88, { y: 1.5, ...on }); put('wallMountedKitchenCabinet', 10.85, 4.88, { y: 1.5, ...on });
  put('kitchenCoffeeMachine', 10.4, 5.03, { y: 0.9, ...on }); put('toaster', 11.0, 5.0, { y: 0.9, ry: 0.2, ...on });
  put('trashcan', 11.65, 8.72, { ry: W });
  put('table', 9.0, 7.25, { k: 1.12 });
  for (const [x, z, ry] of [[8.6, 6.55, 0], [9.4, 6.5, 0.2], [8.45, 7.95, S], [7.85, 7.25, E]]) put('chair', x, z, { ry: ry, block: false });
  solid(8.3, 9.7, 6.4, 6.8);
  box(still, 0.34, 0.02, 0.24, 9.0, 0.742, 7.4, colour('#2b3134')); box(still, 0.34, 0.22, 0.015, 9.0, 0.85, 7.27, colour('#2b3134'), { rx: 0.25 }); cylinder(still, 0.04, 0.09, 9.32, 0.775, 7.45, colour('#3f7f8a'));
  // Bedroom
  put('bedDouble', 1.2, 2.3, { ry: E });
  put('bedsideTableWithDrawer', 0.36, 0.92, { ry: E, k: 0.95 }); put('bedsideTableWithDrawer', 0.36, 3.68, { ry: E, k: 0.95 });
  put('lampRoundTable', 0.38, 0.92, { y: 0.5, ry: E, k: 0.9, ...on });
  put('bookcaseOpen', 4.45, 1.5, { ry: W });
  put('pottedPlant', 4.35, 0.4, {});
  put('rugRectangle', 3.1, 2.4, { ry: E, y: 0.004, k: 0.8, ...on });
  // Bathroom. The bath is short, because the door opens towards it, and the corner in front of the shower is kept clear
  put('bathtub', 9.45, 0.59, { k: 0.9, kx: 0.94 }); put('shower', 11.34, 0.66, { ry: E }); put('toilet', 10.2, 2.14, { ry: S }); put('bathroomSink', 9.2, 2.34, { ry: S });
  box(still, 0.9, 0.03, 0.6, 11.35, 0.015, 1.6, colour('#d9b8a8', { roughness: 1 }), { cast: false });
  // Utility room
  put('washer', 8.45, 3.16, {}); put('dryer', 9.28, 3.16, {});
  box(still, 0.8, 2.0, 0.36, 11.0, 1.0, 4.36, colour('#a9b7a4')); box(still, 0.01, 1.8, 0.01, 11.0, 1.05, 4.175, colour('#6a7568')); solid(10.6, 11.4, 4.18, 4.6);
  solid(11.36, 11.84, 2.8, 3.3); solid(10.4, 11.3, 2.75, 3.2);
  put('standingCoatRack', 7.1, 4.3, { k: 0.8 }).scale.y /= 0.8; // thin enough for the corner
  // Pictures, all of somewhere quieter
  const picture = (x, y, z, ry, w, h, sky, land) => { const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; still.add(g); box(g, w + 0.06, h + 0.06, 0.02, 0, 0, 0.01, wood); box(g, w, h, 0.01, 0, 0, 0.02, colour(sky)); box(g, w, h * 0.4, 0.01, 0, -h * 0.3, 0.022, colour(land)); box(g, w * 0.16, w * 0.16, 0.01, w * 0.24, h * 0.24, 0.023, colour('#f6e2a4')); };
  picture(2.0, 1.75, 4.67, 0, 0.8, 0.5, '#8fb7c9', '#6f8f5a'); picture(3.1, 1.7, 4.67, 0, 0.4, 0.5, '#d9a07a', '#5f5a7a'); picture(0.07, 1.75, 3.9, E, 0.5, 0.4, '#a9c4d4', '#c9b58a');
  picture(4.73, 1.6, 2.7, W, 0.6, 0.42, '#c9d4c4', '#4f7a6a'); picture(6.12, 1.65, 7.2, E, 0.7, 0.45, '#e2c79a', '#a86a4a'); picture(9.0, 2.0, 2.77, 0, 0.5, 0.3, '#9fc0cc', '#7a9a8a');
  // Radiators
  for (const [x, z] of [[2.0, 9.08], [2.4, 0.12]]) { for (let i = 0; i < 12; i++) box(still, 0.09, 0.5, 0.07, x - 0.6 + i * 0.105, 0.4, z, white); }

  // ---- The conservatory ----
  const frame = (w, h, d, x, y, z, more) => box(still, w, h, d, x, y, z, white, more);
  const sheet = (w, h, d, x, y, z, more) => box(still, w, h, d, x, y, z, glass, { cast: false, ...more });
  for (const x of [3.4, 8.8]) {
    box(still, 0.14, 0.55, 3.2, x, 0.275, 10.8, brick);
    frame(0.18, 0.05, 3.24, x, 0.57, 10.8); frame(0.08, 0.1, 3.2, x, 2.3, 10.8);
    for (const z of [9.3, 10.35, 11.4, 12.36]) frame(0.08, 1.8, 0.08, x, 1.45, z);
    sheet(0.02, 1.7, 3.1, x, 1.43, 10.8);
    solid(x - 0.1, x + 0.1, 9.2, 12.45);
  }
  for (const [a, b] of [[3.4, 5.5], [6.7, 8.8]]) {
    box(still, b - a, 0.55, 0.14, (a + b) / 2, 0.275, 12.4, brick);
    frame(b - a, 0.05, 0.18, (a + b) / 2, 0.57, 12.4);
    for (const x of [a + 0.04, (a + b) / 2, b - 0.04]) frame(0.08, 1.8, 0.08, x, 1.45, 12.4);
    sheet(b - a, 1.7, 0.02, (a + b) / 2, 1.43, 12.4);
    solid(a, b, 12.3, 12.5);
  }
  frame(5.5, 0.1, 0.1, 6.1, 2.3, 12.4);
  const slope = Math.atan2(0.5, 3.2);
  for (let i = 0; i <= 5; i++) frame(0.06, 0.06, 3.3, 3.4 + i * 1.08, 2.58, 10.8, { rx: slope });
  sheet(5.5, 0.02, 3.3, 6.1, 2.6, 10.8, { rx: slope });
  put('loungeChair', 4.1, 11.4, { ry: 2.4, k: 0.9 }); put('pottedPlant', 3.85, 9.65, {}); put('pottedPlant', 8.35, 9.7, { k: 1.15 }); put('pottedPlant', 8.4, 11.9, { k: 0.8 });
  put('tableCoffee', 8.25, 10.9, { ry: E, k: 0.75 });
  for (let i = 0; i < 4; i++) { cylinder(still, 0.07, 0.12, 8.25, 0.405, 10.5 + i * 0.26, colour('#b0633f'), { top: 0.09 }); cylinder(still, 0.08, 0.16 + (i % 3) * 0.05, 8.25, 0.55, 10.5 + i * 0.26, colour(['#4f8f5a', '#7aa04f', '#3f7f6a'][i % 3]), { top: 0.01 }); }

  buildUpstairs({ still, white, plaster, wood, wall, brick, planks, checks, paper, run, door, pane, put, solid, storey });

  storey(2);
  const attic = createAttic(group, solid);
  storey(0);

  // ---- The house from outside ----
  const clear = colour('#8fb0bf', { roughness: 0.1 });
  const rise = 2.1;
  for (const k of [-1, 1]) box(still, 12.8, 0.08, Math.hypot(5, rise), 6, UP + 2.63 + rise / 2, 4.6 + k * 2.45, slates, { rx: k * Math.atan2(rise, 5) });
  box(still, 0.7, 1.5, 0.7, 2, UP + 5.0, 4.0, brick);
  const gable = (x, z, half, y, high) => { const o = new T.Mesh(new T.ShapeGeometry(new T.Shape([new T.Vector2(-half, 0), new T.Vector2(half, 0), new T.Vector2(0, high)])), gableBrick); o.position.set(x, y, z); o.rotation.y = E; still.add(o); };
  const gableBrick = pattern(brick.map, [1.8, 1.2], { side: T.DoubleSide });
  for (const x of [0, 12]) gable(x, 4.6, 4.65, UP + 2.6, rise - 0.12);
  frame(12.6, 0.12, 0.14, 6, UP + 2.6, 9.42);

  // ---- The garden ----
  box(still, 250, 0.1, 250, 6, -0.08, 20, lawn, { cast: false });
  box(still, 14.6, 0.04, 5.0, 7.3, 0, 11.6, paving, { cast: false });
  box(still, 0.9, 0.04, 7.8, 6.1, 0, 17.9, paving, { cast: false });
  box(still, 1.4, 0.12, 0.5, 6.1, 0.03, 12.72, paving, { cast: false });
  const board = pattern(tex.texture(planks(31, 52), { repeat: [1, 1] }), [1.2, 1.6]);
  const fence = (x0, x1, z0, z1) => {
    const along = x1 > x0;
    const long = along ? x1 - x0 : z1 - z0;
    box(still, along ? long : 0.05, 1.7, along ? 0.05 : long, (x0 + x1) / 2, 0.9, (z0 + z1) / 2, board);
    for (let d = 0; d <= long + 0.01; d += long / Math.round(long / 2)) box(still, 0.1, 1.9, 0.1, along ? x0 + d : x0, 0.95, along ? z0 : z0 + d, wood);
    solid(x0 - 0.12, x1 + 0.12, z0 - 0.12, z1 + 0.12);
  };
  fence(-3, -3, 11, 24); fence(-3, -3, 9.2, 9.8); fence(15, 15, 9.2, 24); fence(-3, 15, 24, 24);
  solid(-3.2, -2.8, 9.5, 11.2); solid(-3.2, 0, 8.9, 9.25); solid(12, 15.2, 8.9, 9.25);
  fence(-3, 0, 9.2, 9.2); fence(12, 15, 9.2, 9.2);
  put('tub', 0.6, 11.8, { k: 0.52 });
  put('bbq', 11.9, 11.35, { k: 1 });
  put('shed', 13.2, 21.9, { ry: S, k: 0.68 }); // it comes with a roof. gardenkit.js puts the panels on it
  put('coop', -1.4, 22.2, { ry: S, k: 0.62 });
  solid(-1.75, 0.4, 14.6, 16.65);
  // Pond
  cylinder(still, 1.65, 0.05, 11.2, 0, 17.4, colour('#8f8a7c'), { top: 1.6 });
  cylinder(still, 1.4, 0.06, 11.2, 0.004, 17.4, colour('#3f6f7a', { roughness: 0.08 }));
  for (let i = 0; i < 15; i++) { const a = (i / 15) * S * 2; cylinder(still, 0.16 + (i % 3) * 0.05, 0.16, 11.2 + Math.cos(a) * 1.55, 0.04, 17.4 + Math.sin(a) * 1.55, colour(['#9a958a', '#87837a', '#a8a294'][i % 3]), { top: 0.1 }); }
  for (const [x, z] of [[10.7, 17.9], [11.8, 17.1], [11.4, 18.3]]) { cylinder(still, 0.17, 0.015, x, 0.045, z, colour('#4f8f5a')); cylinder(still, 0.04, 0.05, x, 0.07, z, colour('#f0b8c8'), { top: 0.07 }); }
  for (let i = 0; i < 6; i++) cylinder(still, 0.012, 0.8 + (i % 3) * 0.2, 12.5 + (i % 2) * 0.12, 0.4, 17.9 + i * 0.08, colour('#6f8f4a'));
  solid(9.6, 12.8, 16.0, 19.0);
  // Vegetables
  for (const [w, d, x, z] of [[2.6, 0.06, 8.7, 20.4], [2.6, 0.06, 8.7, 22], [0.06, 1.6, 7.4, 21.2], [0.06, 1.6, 10, 21.2]]) box(still, w, 0.28, d, x, 0.14, z, wood);
  box(still, 2.55, 0.22, 1.55, 8.7, 0.11, 21.2, colour('#4a3626', { roughness: 1 }));
  for (let i = 0; i < 18; i++) { const x = 7.75 + (i % 6) * 0.38; const z = 20.8 + Math.floor(i / 6) * 0.42; cylinder(still, 0.12, 0.2 + (i % 4) * 0.05, x, 0.32, z, colour(['#5f9a4f', '#7fb05a', '#4f8a5a'][Math.floor(i / 6)]), { top: 0.02 }); }
  solid(7.3, 10.1, 20.3, 22.1);
  // Greenhouse
  const frost = colour('#cfe8e0', { transparent: true, opacity: 0.22, roughness: 0.1 });
  for (const z of [21.6, 23.4]) box(still, 2.4, 1.6, 0.02, 3, 0.8, z, frost, { cast: false });
  for (const x of [1.8, 4.2]) box(still, 0.02, 1.6, 1.8, x, 0.8, 22.5, frost, { cast: false });
  for (const k of [-1, 1]) box(still, 2.4, 0.02, 1.05, 3, 1.86, 22.5 + k * 0.45, frost, { cast: false, rx: k * 0.52 });
  for (const x of [1.8, 3, 4.2]) { for (const z of [21.6, 23.4]) frame(0.04, 1.6, 0.04, x, 0.8, z); for (const k of [-1, 1]) frame(0.04, 0.04, 1.05, x, 1.86, 22.5 + k * 0.45, { rx: k * 0.52 }); }
  for (const x of [2.2, 2.7, 3.2, 3.8]) { cylinder(still, 0.15, 1.3, x, 0.65, 22.8, colour('#4f8f4a'), { top: 0.05 }); for (let i = 0; i < 3; i++) cylinder(still, 0.045, 0.07, x + (i % 2 ? 0.1 : -0.1), 0.6 + i * 0.22, 22.67, colour('#d0432f')); }
  solid(1.7, 4.3, 21.5, 23.5);
  solid(4.9, 5.9, 22.2, 23.2); solid(13.5, 14.7, 9.8, 11.4); solid(1.8, 2.2, 18.4, 18.8); solid(-2.5, -1.9, 18.1, 18.7); solid(0.05, 1.15, 19.95, 20.3);
  for (const x of [10.05, 12.55]) for (const z of [10.75, 13.25]) solid(x - 0.07, x + 0.07, z - 0.07, z + 0.07);
  for (const x of [3, 9.2]) solid(x - 0.06, x + 0.06, 13.34, 13.46);
  // Flowers along the fence
  for (let i = 0; i < 46; i++) { const x = i < 23 ? 14.55 : -2.6; const z = 13.4 + (i % 23) * 0.44; if (i < 23 ? z > 20.5 && z < 23.4 : (z > 13.8 && z < 15.6) || (z > 17.9 && z < 18.9)) continue; // the shed, the tap and the hedgehog were here first
    cylinder(still, 0.13, 0.28 + (i % 4) * 0.08, x + (i % 3) * 0.08, 0.15, z, colour(['#5f8f4a', '#4f7f4a'][i % 2]), { top: 0.05 }); cylinder(still, 0.05, 0.06, x + (i % 3) * 0.08, 0.34 + (i % 4) * 0.06, z, colour(['#e8778a', '#f0c84a', '#b88ad8', '#f4f0e4', '#e8864a'][i % 5]), { top: 0.08 }); }

  const planted = (name, x, z, ry, k) => { const g = models[name].scene.clone(true); g.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); g.position.set(x, 0, z); g.rotation.y = ry; g.scale.multiplyScalar(k); still.add(g); };
  planted('apple', 10.45, 22.65, 1, 0.8); solid(10.2, 10.7, 22.35, 22.95);
  planted('birch', -5.5, 16, 0, 1); planted('birch', 17.6, 14, 2, 1.1); planted('apple', 18, 22, 0, 1); planted('birch', 3, 27, 1, 1.2); planted('apple', 11, 28, 0.5, 1.1);
  for (let x = -10; x < 24; x += 4) { planted('hedge', x, 25.2, 0, 1); planted('hedge', x, -5, 0, 1); }
  for (const z of [3, 7]) planted('hedge', 14.6, z, E, 1);
  // Next door, and the one behind
  for (const [x, z, w, d] of [[-13, 4, 9, 8], [25, 4, 9, 8], [-4, 38, 10, 7], [9, 39, 10, 7], [22, 38, 10, 7], [0, -16, 10, 7], [13, -16, 10, 7]]) {
    box(still, w, 5.2, d, x, 2.6, z, brick);
    for (const k of [-1, 1]) box(still, w + 0.5, 0.08, Math.hypot(d / 2 + 0.3, 2), x, 6.2, z + k * (d / 4 + 0.1), slates, { rx: k * Math.atan2(2, d / 2 + 0.3) });
    for (const k of [-1, 1]) gable(x + (k * w) / 2, z, d / 2, 5.2, 1.85);
    for (const y of [1.5, 4.1]) for (const wx of [-w / 3.6, w / 3.6]) for (const k of [-1, 1]) { box(still, 1.35, 1.25, 0.1, x + wx, y, z + (k * d) / 2, white); box(still, 1.1, 1.05, 0.14, x + wx, y, z + (k * d) / 2, clear, { cast: false }); }
  }

  for (const [z, first] of [[8, 2], [24, 5]]) for (const [k, x] of [[0, -22], [1, 34], [2, -36], [3, 48], [4, -50], [5, 62]]) { villa(still, x, z, { n: first + k, ry: E }); tree(still, x + 7, z + 6, k + first); }
  suburbs(still, { x0: -70, x1: 84, rows: [[54, S, 2], [70, 0, 5], [-34, 0, 4], [-52, S, 1]] });
  for (const [x, n] of [[-17, 1], [-10, 2], [16, 3], [23, 5], [29, 0]]) tree(still, x, 30 + (n % 3) * 2, n);
  for (const x of [-30, 34, 46, -42]) { villa(still, x, 40, { n: Math.abs(x), ry: S }); villa(still, x, -16, { n: Math.abs(x) + 1 }); }

  const base = bake(still);
  group.add(base);

  const prints = new Map();
  const print = (id, draw) => {
    const object = new T.Group();
    object.visible = false;
    draw(object);
    group.add(object);
    prints.set(id, object);
  };
  print('familyprints', (o) => {
    const blue = colour('#43a9d1');
    const orange = colour('#e49a39');
    const violet = colour('#a36fd1');
    // A small robot for Kit, on the desk.
    box(o, 0.16, 0.025, 0.14, 0.52, UPSTAIRS + 0.75, 1.4, colour('#394b62'));
    box(o, 0.09, 0.11, 0.07, 0.52, UPSTAIRS + 0.82, 1.4, blue);
    box(o, 0.12, 0.075, 0.08, 0.52, UPSTAIRS + 0.91, 1.4, orange);
    for (const x of [0.49, 0.55]) box(o, 0.018, 0.018, 0.012, x, UPSTAIRS + 0.92, 1.442, colour('#fff4ce'));
    box(o, 0.025, 0.07, 0.025, 0.455, UPSTAIRS + 0.82, 1.4, violet);
    box(o, 0.025, 0.07, 0.025, 0.585, UPSTAIRS + 0.82, 1.4, violet);
    // A tiny house for the coffee table, and a spinner beside it.
    box(o, 0.17, 0.12, 0.14, 2.0, 0.52, 6.9, colour('#e9d7b6'));
    box(o, 0.19, 0.08, 0.16, 2.0, 0.62, 6.9, colour('#cf6952'), { rz: 0.75 });
    box(o, 0.045, 0.07, 0.012, 2.0, 0.5, 6.977, blue);
    for (const [x, z, c] of [[2.18, 6.74, orange], [2.24, 6.79, violet], [2.3, 6.74, blue]]) cylinder(o, 0.035, 0.012, x, 0.48, z, c);
    // A small cable keeper for Sam's desk, printed in the household colours.
    for (let i = 0; i < 3; i++) {
      box(o, 0.045, 0.025, 0.08, 10.6 + i * 0.06, UPSTAIRS + 0.79, 0.58, [blue, orange, violet][i]);
      box(o, 0.02, 0.045, 0.04, 10.612 + i * 0.06, UPSTAIRS + 0.82, 0.58, colour('#3b4248'));
    }
  });
  print('gardenprints', (o) => {
    // On the table in the conservatory, in front of the plants that were there first.
    for (const [z, c, leaf] of [[10.56, '#e26f82', '#57945b'], [10.84, '#57a6c8', '#7caf55'], [11.12, '#e3b94f', '#4b8055']]) {
      cylinder(o, 0.085, 0.12, 8.06, 0.41, z, colour(c), { top: 0.07 });
      cylinder(o, 0.045, 0.12, 8.06, 0.52, z, colour(leaf), { top: 0.015 });
    }
    cylinder(o, 0.012, 0.4, 8.45, 0.55, 11.02, colour('#8d9793'));
    const vane = new T.Group();
    vane.position.set(8.45, 0.77, 11.02);
    o.add(vane);
    box(vane, 0.22, 0.035, 0.02, 0, 0, 0, colour('#e49a39'));
    box(vane, 0.07, 0.08, 0.025, 0.12, 0, 0, colour('#43a9d1'));
  });

  // ---- Lamps. There are six, and whichever floor you are on has them ----
  const LAMPS = [
    [['living', 2.6, 2.0, 6.9, 9], ['kitchen', 9, 2.35, 7, 10], ['hall', 6.5, 2.3, 2.6, 6], ['bedroom', 2.4, 2.1, 2.3, 7], ['bathroom', 9.6, 2.35, 1.6, 5], ['utility', 9.8, 2.35, 3.8, 5]],
    [['spareroom', 2.8, 2.1, 6.9, 8], ['boxroom', 9.7, 2.15, 2.3, 8], ['landing', 6.4, 2.15, 1.7, 6], ['kitroom', 2.4, 2.1, 2.4, 6], ['upbath', 7.6, 2.15, 6.9, 5], ['airing', 10.6, 2.15, 6.9, 4]],
  ];
  const lamps = LAMPS[0].map(() => { const light = new T.PointLight('#ffe6c0', 1, 7.5, 1.4); group.add(light); return light; });
  const shades = LAMPS.flatMap((list, n) => list.filter(([room]) => !['living', 'bedroom'].includes(room)).map(([room, x, , z]) => { const o = new T.Mesh(new T.CylinderGeometry(0.16, 0.13, 0.05, 20), new T.MeshBasicMaterial({ color: '#fff3d8', toneMapped: false })); o.position.set(x, (n ? UPSTAIRS + TALL : UP) - 0.03, z); group.add(o); return o; }));
  let lit = [1, {}];
  let storeyLit = 0;
  /** power: 1 on, 0 when the street has no electricity. rooms: { name: [how bright, colour] } where a lamp has been told something. */
  const setLamps = (power, rooms) => {
    lit = [power, rooms];
    if (storeyLit === 2) {
      // Daylight through the slates and your phone's torch, until there is a proper bulb and something to run it.
      const on = attic.lit() && power > 0;
      lamps.forEach((l, i) => { l.intensity = i < 3 ? (on ? 7 * power : 2.1) : 0; l.color.set(on ? '#ffe6c0' : '#b9cbe6'); l.position.set([3.6, 9, 6.5][i % 3], ATTIC + 1.5, 4.6); });
      return;
    }
    LAMPS[storeyLit].forEach(([room, x, y, z, bright], i) => { lamps[i].position.set(x, y + (storeyLit ? UPSTAIRS : 0), z); lamps[i].intensity = bright * power * (rooms[room]?.[0] ?? 1); lamps[i].color.set(rooms[room]?.[1] ?? '#ffe6c0'); });
    for (const o of shades) o.material.color.set('#fff3d8').multiplyScalar(0.12 + 0.88 * power);
  };
  const setStorey = (n) => { if (n !== storeyLit) { storeyLit = n; attic.group.visible = n === 2; setLamps(...lit); } };
  setLamps(1, {});

  // ---- The conservatory door: two leaves, which open outwards ----
  const leaves = [[5.5, 1], [6.7, -1]].map(([x, k]) => {
    const g = new T.Group();
    g.position.set(x, 0, 12.4);
    group.add(g);
    for (const [w, h, px, py] of [[0.08, 2.2, 0.04, 1.13], [0.08, 2.2, 0.55, 1.13], [0.59, 0.1, 0.295, 2.2], [0.59, 0.16, 0.295, 0.11], [0.59, 0.05, 0.295, 1.0]]) box(g, w, h, 0.05, k * px, py, 0, white);
    box(g, 0.45, 1.95, 0.015, k * 0.295, 1.16, 0, glass, { cast: false });
    cylinder(g, 0.012, 0.14, k * 0.53, 1.05, 0.05, colour('#c9a24a')); cylinder(g, 0.012, 0.14, k * 0.53, 1.05, -0.05, colour('#c9a24a'));
    return { g, k };
  });
  let ajar = -1;
  /** open: 0 to 1. Returns true if it moved. */
  const setGardenDoor = (open) => { if (open === ajar) return false; ajar = open; for (const { g, k } of leaves) g.rotation.y = -k * open * 1.9; return true; };
  setGardenDoor(0);
  const threshold = { x0: HOME_X + 5.5, x1: HOME_X + 6.7, z0: 12.34, z1: 12.46, level: 0 };

  const doors = [['frontdoor', 1, 2.06, 0.1, 6.6, 1.03, 0.03], ['garagedoor', 0.1, 2.06, 0.9, 11.95, 1.03, 3.75]].map(([kind, ...where]) => { const hit = hitBox(group, ...where); hit.userData.kind = kind; return hit; });
  const gardenDoor = hitBox(group, 1.2, 2.1, 0.12, 6.1, 1.1, 12.4);
  Object.assign(gardenDoor.userData, { kind: 'gardendoor', rooms: ['conservatory', 'garden'] });
  doors.push(gardenDoor);
  for (const [kind, room, ...where] of UPSTAIRS_SPOTS) { const hit = hitBox(group, ...where); Object.assign(hit.userData, { kind, room }); doors.push(hit); }
  // ---- The doors between the rooms ----
  const [doorPaint, panelPaint, brass] = [colour('#efe9da', { roughness: 0.55 }), colour('#e2dac6', { roughness: 0.6 }), colour('#c9a24a', { metalness: 0.5, roughness: 0.4 })];
  const roomDoors = ROOM_DOORS.map((def) => {
    const { id, axis, at, mid, w, hinge, swing, rooms, level: n } = def;
    const y = n ? UPSTAIRS : 0;
    const along = axis === 'x';
    const pivot = new T.Group(); // at the hinges, with the door reaching away along its own x
    const end = mid + (hinge * w) / 2;
    pivot.position.set(along ? end : at, y, along ? at : end);
    const shut = along ? (hinge > 0 ? S : 0) : (hinge > 0 ? E : W);
    // Which way to turn so that it ends up on the side it should.
    const reach = new T.Vector3(1, 0, 0).applyAxisAngle(new T.Vector3(0, 1, 0), shut + 0.1);
    const turn = Math.sign(along ? reach.z : reach.x) === swing ? 1 : -1;
    group.add(pivot);
    const wide = w - 0.03;
    box(pivot, wide, 2.05, 0.045, wide / 2 + 0.01, 1.03, 0, doorPaint);
    for (const side of [-1, 1]) {
      for (const [px, py, pw, ph] of [[0.27, 0.5, 0.33, 0.62], [0.73, 0.5, 0.33, 0.62], [0.27, 1.42, 0.33, 0.92], [0.73, 1.42, 0.33, 0.92]]) box(pivot, pw * wide, ph, 0.008, px * wide, py, side * 0.024, panelPaint, { cast: false });
      cylinder(pivot, 0.022, 0.05, wide - 0.06, 1.0, side * 0.05, brass, { rx: E }); box(pivot, 0.1, 0.018, 0.018, wide - 0.1, 1.0, side * 0.075, brass);
    }
    const hit = hitBox(pivot, wide, 2.05, 0.1, wide / 2, 1.03, 0);
    Object.assign(hit.userData, { kind: 'roomdoor', uid: id, rooms });
    doors.push(hit);
    const [a, b] = [mid - w / 2, mid + w / 2];
    const block = { ...(along ? { x0: a + HOME_X, x1: b + HOME_X, z0: at - 0.05, z1: at + 0.05 } : { x0: at - 0.05 + HOME_X, x1: at + 0.05 + HOME_X, z0: a, z1: b }), level: n };
    return { id, pivot, shut, turn, block, v: -1 };
  });
  /** Moves them towards how they should be. Returns true while any is still swinging. */
  const swingDoors = (open, dt, snap) => {
    let busy = false;
    for (const r of roomDoors) {
      const goal = open[r.id] ? 1 : 0;
      if (r.v === goal) continue;
      r.v = snap || r.v < 0 || Math.abs(goal - r.v) < dt / 0.55 ? goal : r.v + Math.sign(goal - r.v) * (dt / 0.55);
      r.pivot.rotation.y = r.shut + r.turn * r.v * 1.56;
      busy = true;
    }
    return busy;
  };
  /** What is in the way of somebody whose feet are at y. */
  const solids = (y) => { const n = levelOf(y); const list = colliders.filter((c) => (c.level ?? 0) === n); if (!n && ajar < 0.6) list.push(threshold); for (const r of roomDoors) if (r.block.level === n && r.v < 0.6) list.push(r.block); return list; };
  const setPrints = (owned) => {
    let changed = false;
    for (const [id, object] of prints) {
      const visible = owned.includes(id);
      if (object.visible !== visible) { object.visible = visible; changed = true; }
    }
    return changed;
  };
  return { attic, relight: () => setLamps(...lit), group, colliders, solids, lawn, doors, setLamps, setStorey, setGardenDoor, setPrints, swingDoors };
}
/** Under a roof, so it does not rain on you. */
export const indoors = (x, z) => z < 9.2 || (z < 12.45 && x > HOME_X + 3.4 && x < HOME_X + 8.8);
export { ATTIC, HATCH, atticRoof, footing, levelOf, roomUpstairs };
