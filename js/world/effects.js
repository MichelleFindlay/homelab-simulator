// Small things that move: what you see for a moment when something smart does its job, and water, air and steam that keep going.
import * as T from '../vendor/three.module.min.js';
import { canvas, texture } from './textures.js';

const shape = (draw) => texture(canvas(64, 64, draw));
const faces = {};
const FACES = {
  dot: (x) => { const g = x.createRadialGradient(32, 32, 2, 32, 32, 30); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); },
  drop: (x) => { x.fillStyle = '#fff'; x.beginPath(); x.moveTo(32, 6); x.quadraticCurveTo(52, 36, 32, 56); x.quadraticCurveTo(12, 36, 32, 6); x.fill(); },
  note: (x) => { x.fillStyle = '#fff'; x.beginPath(); x.ellipse(22, 48, 11, 8, -0.4, 0, 7); x.fill(); x.fillRect(29, 10, 4, 38); x.beginPath(); x.moveTo(31, 10); x.quadraticCurveTo(50, 18, 44, 34); x.quadraticCurveTo(44, 22, 31, 22); x.fill(); },
  star: (x) => { x.fillStyle = '#fff'; x.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 8 : 28; x.lineTo(32 + Math.cos((i * Math.PI) / 4) * r, 32 + Math.sin((i * Math.PI) / 4) * r); } x.fill(); },
  ring: (x) => { x.strokeStyle = '#fff'; x.lineWidth = 5; x.beginPath(); x.arc(32, 32, 26, 0, 7); x.stroke(); },
  crumb: (x) => { x.fillStyle = '#fff'; x.beginPath(); x.arc(32, 32, 14, 0, 7); x.fill(); },
};
const face = (name) => (faces[name] ??= shape((x) => FACES[name](x)));

/** What each sight is made of. n: how many, size and life: metres and seconds, up: how fast it rises, out: how far it spreads, fall: how it drops. */
const SIGHTS = {
  ping: { face: 'ring', colour: '#8fd0ff', n: 3, size: 0.12, grow: 4.2, life: 1.1, stagger: 0.28 },
  steam: { face: 'dot', colour: '#f2f5f5', n: 14, size: 0.12, grow: 2.6, life: 2.2, up: 0.42, out: 0.12, stagger: 0.09, soft: 0.5 },
  water: { face: 'drop', colour: '#8fd4f5', n: 16, size: 0.045, life: 1.0, up: 1.3, out: 0.5, fall: 3.4, stagger: 0.03 },
  notes: { face: 'note', colour: '#ffd479', n: 6, size: 0.1, life: 2.2, up: 0.4, out: 0.3, stagger: 0.24 },
  crumbs: { face: 'crumb', colour: '#c08a4a', n: 14, size: 0.03, life: 1.0, up: 0.8, out: 0.45, fall: 3.2, stagger: 0.03 },
  spark: { face: 'star', colour: '#ffe28a', n: 7, size: 0.08, life: 0.8, up: 0.15, out: 0.45, stagger: 0.02 },
  air: { face: 'dot', colour: '#c9ecff', n: 10, size: 0.06, grow: 1.6, life: 1.4, up: 0.05, out: 0.9, stagger: 0.05, soft: 0.6 },
};
const POOL = 48;

/** Returns { at(position, sight), frame(dt), clear() }. Everything is drawn on top of what it came from, never through walls. */
export function createSights(scene) {
  const pool = Array.from({ length: POOL }, () => {
    const o = new T.Sprite(new T.SpriteMaterial({ transparent: true, depthWrite: false, toneMapped: false }));
    o.visible = false;
    scene.add(o);
    return { o, age: 0, wait: 0, live: false };
  });
  let next = 0;
  function at(where, name, plain = false) {
    const s = SIGHTS[name] ?? SIGHTS.ping;
    const n = plain ? 1 : s.n;
    for (let i = 0; i < n; i++) {
      const p = pool[next];
      next = (next + 1) % POOL;
      const turn = (i / n) * Math.PI * 2 + 0.4;
      Object.assign(p, { live: true, age: 0, wait: i * (s.stagger ?? 0), s: plain ? { ...s, up: 0, out: 0, fall: 0, grow: 1.5, life: 1.2, size: 0.16 } : s, x: where.x, y: where.y, z: where.z, vx: Math.cos(turn) * (s.out ?? 0), vz: Math.sin(turn) * (s.out ?? 0), vy: (s.up ?? 0) * (0.75 + ((i * 7) % 5) / 9) });
      p.o.material.map = face(p.s.face);
      p.o.material.color.set(p.s.colour);
      p.o.material.needsUpdate = true;
      p.o.visible = false;
    }
  }
  function frame(dt) {
    for (const p of pool) {
      if (!p.live) continue;
      if (p.wait > 0) { p.wait -= dt; continue; }
      p.age += dt;
      const t = p.age / p.s.life;
      if (t >= 1) { p.live = false; p.o.visible = false; continue; }
      p.o.visible = true;
      p.o.position.set(p.x + p.vx * p.age, p.y + p.vy * p.age - 0.5 * (p.s.fall ?? 0) * p.age ** 2, p.z + p.vz * p.age);
      p.o.scale.setScalar(p.s.size * (1 + ((p.s.grow ?? 1) - 1) * t));
      p.o.material.opacity = (p.s.soft ?? 1) * Math.min(1, (1 - t) * 1.8);
    }
  }
  return { at, frame, clear() { for (const p of pool) { p.live = false; p.o.visible = false; } }, showing: () => pool.filter((p) => p.live).length };
}

/** Something that keeps flowing. from, to: where it starts and ends. arc: how high it goes on the way. Returns { o, go(seconds) }. */
export function flow({ from, to, n = 14, arc = 0, spread = 0.05, size = 0.05, colour = '#a9dcf5', speed = 1, kind = 'dot', opacity = 0.75 }) {
  const g = new T.BufferGeometry();
  const at = new Float32Array(n * 3);
  g.setAttribute('position', new T.BufferAttribute(at, 3));
  const o = new T.Points(g, new T.PointsMaterial({ map: face(kind), color: colour, size, transparent: true, opacity, depthWrite: false, toneMapped: false }));
  o.frustumCulled = false;
  const go = (time) => {
    for (let i = 0; i < n; i++) {
      const t = (time * speed + i / n) % 1;
      const wide = spread * (0.3 + t);
      for (let k = 0; k < 3; k++) at[i * 3 + k] = from[k] + (to[k] - from[k]) * t + Math.sin(i * (4.1 + k * 2.3) + k) * wide;
      at[i * 3 + 1] += Math.sin(t * Math.PI) * arc;
    }
    g.attributes.position.needsUpdate = true;
  };
  go(0);
  return { o, go };
}
