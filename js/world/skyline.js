// Everything past the fence: streets of houses, trees, and rooftops and hills all the way round, so there is no edge to the world.
import * as T from '../vendor/three.module.min.js';
import { box, cylinder } from './garage.js';
import { colour, pattern } from './bake.js';
import * as tex from './textures.js';

let bricks;
let slates;
const TONES = ['#ffffff', '#e9d2c0', '#d8c9c4', '#f3e2c8'];
const materials = () => {
  bricks ??= TONES.map((color) => pattern(tex.texture(tex.bricks, { repeat: [1, 1] }), [1.8, 1.2], { color }));
  slates ??= ['#ffffff', '#c9cfd6'].map((color) => pattern(tex.texture(tex.tiles, { repeat: [1, 1] }), [2, 2], { color, side: T.DoubleSide }));
};
const gable = (parent, x, y, z, half, high, material, ry) => { const o = new T.Mesh(new T.ShapeGeometry(new T.Shape([new T.Vector2(-half, 0), new T.Vector2(half, 0), new T.Vector2(0, high)])), material); o.position.set(x, y, z); o.rotation.y = ry; parent.add(o); };

/** A house with its long side along x, and windows front and back. n: which one, so that they differ. */
export function villa(parent, x, z, { w = 9, d = 7, h = 5.2, ry = 0, n = 0 } = {}) {
  materials();
  const g = new T.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  parent.add(g);
  const wall = bricks[n % bricks.length];
  const roof = slates[(n >> 1) % slates.length];
  const white = colour('#e8e4d8');
  const glass = colour('#8fb0bf', { roughness: 0.15 });
  box(g, w, h, d, 0, h / 2, 0, wall);
  const rise = 2;
  for (const k of [-1, 1]) {
    box(g, w + 0.5, 0.08, Math.hypot(d / 2 + 0.3, rise), 0, h + rise / 2, k * (d / 4 + 0.1), roof, { rx: k * Math.atan2(rise, d / 2 + 0.3) });
    gable(g, (k * w) / 2, h, 0, d / 2, rise - 0.15, colour('#93604f', { side: T.DoubleSide }), Math.PI / 2);
    for (const y of [1.5, 4.1]) for (const wx of [-w / 3.6, w / 3.6]) { box(g, 1.35, 1.25, 0.1, wx, y, (k * d) / 2, white, { cast: false }); box(g, 1.1, 1.05, 0.14, wx, y, (k * d) / 2, glass, { cast: false }); }
  }
  box(g, 0.95, 2.05, 0.12, 0, 1.03, d / 2, colour(['#39597a', '#8a2f2a', '#2f6e48', '#3f3a35'][n % 4]));
  box(g, 0.7, 1.3, 0.7, w * 0.28, h + 2, 0, wall);
  if (n % 3 === 1) box(g, 1.6, 0.04, 1, -w * 0.2, h + 1.05, d / 4 + 0.55, colour('#1d3358', { roughness: 0.25, metalness: 0.4 }), { rx: Math.atan2(rise, d / 2 + 0.3) });
}
/** A round-headed tree made of three lumps. */
export function tree(parent, x, z, n = 0) {
  const high = 2.2 + (n % 4) * 0.6;
  cylinder(parent, 0.16, high, x, high / 2, z, colour('#6a5138'), { top: 0.11 });
  for (let i = 0; i < 3; i++) {
    const o = new T.Mesh(new T.IcosahedronGeometry(1.25 - i * 0.25 + (n % 3) * 0.15, 0), colour(['#4f7f45', '#5f8f4a', '#6f9150', '#47744a'][(n + i) % 4], { flatShading: true }));
    o.position.set(x + Math.sin(n + i * 2.1) * 0.6, high + 0.5 + i * 0.7, z + Math.cos(n * 1.7 + i * 2.1) * 0.6);
    o.rotation.set(n, i, n * 0.5);
    o.castShadow = true;
    parent.add(o);
  }
}
export function lamppost(parent, x, z, ry = 0) {
  const g = new T.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  parent.add(g);
  cylinder(g, 0.07, 5, 0, 2.5, 0, colour('#59636a'), { top: 0.05 });
  box(g, 0.08, 0.08, 1.1, 0, 5, 0.5, colour('#59636a'));
  box(g, 0.22, 0.09, 0.5, 0, 4.95, 1.05, colour('#fff0c4'));
}
export function car(parent, x, z, paint, ry = 0) {
  const g = new T.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  parent.add(g);
  const body = colour(paint, { roughness: 0.35, metalness: 0.2 });
  box(g, 4.1, 0.62, 1.7, 0, 0.62, 0, body);
  box(g, 2.2, 0.55, 1.5, -0.15, 1.18, 0, colour('#2f3d46', { roughness: 0.15 }));
  box(g, 2.0, 0.06, 1.42, -0.15, 1.47, 0, body);
  for (const wx of [-1.3, 1.3]) for (const wz of [-0.8, 0.8]) cylinder(g, 0.32, 0.2, wx, 0.32, wz, colour('#1d2022'), { rx: Math.PI / 2 });
  for (const wz of [-0.55, 0.55]) { box(g, 0.05, 0.12, 0.3, 2.06, 0.68, wz, colour('#fff3d8')); box(g, 0.05, 0.12, 0.3, -2.06, 0.68, wz, colour('#c0392b')); }
}
/** Fills the gaps behind the nearest houses. rows: [z, how it faces, first n]. gap: a stretch of x to leave alone. */
export function suburbs(parent, { x0, x1, rows }) {
  for (const [z, ry, first] of rows) {
    let n = first;
    for (let x = x0 + (first % 3) * 2; x < x1; x += 12.4, n++) { villa(parent, x, z, { n, ry }); if (n % 2) tree(parent, x + 6.2, z + 1.5, n); }
  }
}

// ---- The horizon: two rings, a long way off, which go where you go ----
const noise = (i, k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
function ring(radius, height) {
  const points = [];
  const steps = 220;
  const at = (i) => { const a = (i / steps) * Math.PI * 2; return [Math.cos(a) * radius, Math.sin(a) * radius]; };
  for (let i = 0; i < steps; i++) {
    const [ax, az] = at(i);
    const [bx, bz] = at(i + 1);
    const [ha, hb] = height(i, steps);
    points.push(ax, -4, az, bx, -4, bz, bx, hb, bz, ax, -4, az, bx, hb, bz, ax, ha, az);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  return new T.Mesh(g, new T.MeshBasicMaterial({ side: T.DoubleSide, fog: false, toneMapped: false }));
}
/** Hangs on the sky, and is coloured by the weather. */
export function createHorizon(dome) {
  const wave = (i, steps) => { const a = (i / steps) * Math.PI * 2; return 9 + Math.sin(a * 3 + 1) * 3 + Math.sin(a * 7) * 1.6 + Math.sin(a * 13 + 2) * 0.7; };
  const hills = ring(118, (i, steps) => [wave(i, steps), wave(i + 1, steps)]);
  // Roofs come in pairs of slopes. Trees come in lumps.
  const roofs = ring(100, (i) => {
    const plot = Math.floor(i / 4);
    const tall = 4.6 + noise(plot, 1) * 2;
    if (noise(plot, 2) < 0.35) { const lump = (k) => 3.4 + noise(i + k, 3) * 2.6; return [lump(0), lump(1)]; }
    return [[tall, tall], [tall, tall + 1.7], [tall + 1.7, tall], [3, 3]][i % 4];
  });
  dome.add(hills, roofs);
  const tint = new T.Color();
  return (low, grass) => {
    hills.material.color.set(low).lerp(tint.set(grass), 0.24).multiplyScalar(0.95);
    roofs.material.color.set(low).lerp(tint.set('#5f6f66'), 0.42);
  };
}
