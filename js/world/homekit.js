// The Home Assistant hardware. It can live over the workbench, or indoors: a shelf over the washing machines, and a Voice in each of three rooms.
// Drawn from the shapes and sizes of the real things, with nobody's logo on them.
import * as T from '../vendor/three.module.min.js';
import { box, cylinder } from './garage.js';
import { bake, colour } from './bake.js';
import { hitBox } from './lab.js';
import { hardware } from '../engine/content.js';
import { deviceStatus } from '../ui/format.js';

const HOMES = {
  house: { x: 9.0, y: 1.24, z: 2.9, width: 1.7, depth: 0.27, wall: 2.772, room: 'utility', kind: 'homeshelf' },
  garage: { x: -2.42, y: 1.54, z: 0.15, scale: 1.4, width: 1.8, depth: 0.27, wall: 0.02, kind: 'homeshelf' },
};
/** Where each sort lives along the shelf. The aerials go at the ends, away from each other, as the instructions beg. */
const ALONG = { zwa2: [-0.74], hagreen: [-0.42], hayellow: [-0.2], aux2: [0.06], zbt1: [0.3], zbt2: [0.5, 0.74] };
const VOICES_ALONG = [0.62, 0.84, -0.58];
const VOICES = [[8.62, 0.733, 7.6, 2.6, 'kitchen'], [2.05, 0.461, 6.75, Math.PI / 2, 'living'], [0.27, 0.501, 3.86, Math.PI / 2, 'bedroom']];
const [WHITE, SHADE, DARK] = ['#eef1ef', '#c9d0cd', '#2a2f31'];
const LEDS = { ok: '#7ddc96', warn: '#f5c04e', bad: '#ff8f7a', off: '#59636a' };

/** Each returns [width, height, depth, where the light is, and its shape when all is well]. */
const DRAW = {
  hagreen(g) { box(g, 0.112, 0.022, 0.112, 0, 0.021, 0, colour('#dfe7e0', { roughness: 0.25 })); box(g, 0.108, 0.012, 0.108, 0, 0.006, 0, colour('#7fa58d')); box(g, 0.03, 0.002, 0.004, -0.03, 0.033, 0.045, colour('#4f9a6c')); return [0.112, 0.032, 0.112, [0.035, 0.026, 0.057]]; },
  hayellow(g) { box(g, 0.123, 0.036, 0.123, 0, 0.018, 0, colour('#f0bd2a', { roughness: 0.3 })); box(g, 0.1, 0.002, 0.03, 0, 0.037, 0.03, colour('#b98d12')); return [0.123, 0.036, 0.123, [0.04, 0.022, 0.063]]; },
  zbt2(g) { box(g, 0.082, 0.016, 0.082, 0, 0.008, 0, colour(WHITE)); cylinder(g, 0.0085, 0.15, 0, 0.09, -0.012, colour(WHITE)); cylinder(g, 0.0115, 0.012, 0, 0.02, -0.012, colour(SHADE)); return [0.082, 0.165, 0.082, [0.025, 0.01, 0.042]]; },
  zwa2(g) { box(g, 0.125, 0.02, 0.125, 0, 0.01, 0, colour(WHITE)); cylinder(g, 0.014, 0.295, 0, 0.167, 0, colour(WHITE)); cylinder(g, 0.018, 0.016, 0, 0.026, 0, colour(SHADE)); return [0.125, 0.315, 0.125, [0.04, 0.012, 0.064]]; },
  zbt1(g) { box(g, 0.026, 0.012, 0.07, 0, 0.007, 0, colour(WHITE)); box(g, 0.012, 0.006, 0.016, 0, 0.007, -0.042, colour('#a9b1b4', { metalness: 0.6, roughness: 0.4 })); box(g, 0.05, 0.004, 0.1, 0, 0.0, 0, colour(DARK)); return [0.05, 0.02, 0.1, [0, 0.014, 0.034]]; },
  aux2(g) { box(g, 0.13, 0.032, 0.09, 0, 0.016, 0, colour(WHITE)); for (const [x, c] of [[-0.045, DARK], [-0.02, '#c03a2c'], [0.0, '#e9e9e4']]) cylinder(g, 0.006, 0.012, x, 0.016, 0.047, colour(c), { rx: Math.PI / 2 }); box(g, 0.018, 0.014, 0.004, 0.03, 0.015, 0.045, colour(DARK)); return [0.13, 0.034, 0.09, [0.052, 0.022, 0.046]]; },
  voicepe(g) { box(g, 0.084, 0.018, 0.084, 0, 0.01, 0, colour(WHITE, { roughness: 0.5 })); cylinder(g, 0.022, 0.008, 0, 0.022, 0, colour(SHADE)); cylinder(g, 0.0185, 0.003, 0, 0.027, 0, colour(WHITE)); box(g, 0.003, 0.006, 0.012, 0.043, 0.01, 0.01, colour(DARK)); return [0.084, 0.03, 0.084, null]; },
};

/** where: house or garage. */
export function createHomeKit(parent, where) {
  const SHELF = HOMES[where];
  const group = new T.Group();
  parent.add(group);
  // The shelf is always there. It used to have washing powder on it, or paint.
  const still = new T.Group();
  box(still, SHELF.width, 0.025, SHELF.depth, SHELF.x, SHELF.y - 0.0125, SHELF.z, colour('#b98a56'));
  for (const k of [-0.7, 0, 0.7]) box(still, 0.025, 0.12, 0.2, SHELF.x + k, SHELF.y - 0.085, SHELF.z - 0.03, colour('#8f979b'));
  parent.add(bake(still));
  const shelfHit = hitBox(parent, SHELF.width, 0.45, SHELF.depth + 0.04, SHELF.x, SHELF.y + 0.18, SHELF.z);
  Object.assign(shelfHit.userData, { kind: SHELF.kind, hold: true, room: SHELF.room });
  let targets = [];
  let signature = '';
  /** Returns true if anything looks different. */
  function sync(state, d) {
    const mine = state.hw.filter((h) => hardware.get(h.id).spot === 'house' && (where === 'house') === Boolean(h.inside));
    const levels = mine.map((h) => (!d.power.grid ? 'off' : deviceStatus(state, d, h).level));
    const next = JSON.stringify([mine.map((h) => [h.uid, h.id]), levels]);
    if (next === signature) return false;
    signature = next;
    group.traverse((o) => { if (o.isMesh || o.isLineSegments) o.geometry.dispose(); });
    group.clear();
    targets = [];
    const seen = {};
    mine.forEach((item, i) => {
      const n = seen[item.id] = (seen[item.id] ?? -1) + 1;
      const [x, y, z, ry, room] = item.id === 'voicepe' ? (where === 'house' ? VOICES[n % VOICES.length] : [SHELF.x + VOICES_ALONG[n % 3], SHELF.y, SHELF.z + 0.02, 0]) : [SHELF.x + ALONG[item.id][n % ALONG[item.id].length], SHELF.y, SHELF.z + 0.02, 0, SHELF.room];
      const g = new T.Group();
      g.position.set(x, y, z);
      g.rotation.y = ry;
      g.scale.setScalar(SHELF.scale ?? 1); // over the bench they are seen from further off
      group.add(g);
      const [w, h, depth, at] = DRAW[item.id](g);
      const level = LEDS[levels[i]] ? levels[i] : 'ok';
      const glow = new T.MeshBasicMaterial({ color: LEDS[level], toneMapped: false });
      if (at) {
        const o = new T.Mesh(level === 'ok' ? new T.SphereGeometry(0.0035, 8, 6) : level === 'off' ? new T.TorusGeometry(0.0035, 0.001, 5, 12) : new T.ConeGeometry(0.006, 0.01, 3), glow);
        o.position.set(...at);
        g.add(o);
      } else {
        const ring = new T.Mesh(new T.TorusGeometry(0.0255, 0.0022, 6, 28), level === 'ok' ? new T.MeshBasicMaterial({ color: '#6fd0f0', toneMapped: false }) : glow);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.02;
        g.add(ring);
      }
      // A lead down the wall, because radio is wireless and nothing else is.
      if (item.id !== 'voicepe') box(group, 0.006, 0.26, 0.004, x, y - 0.13, SHELF.wall, colour(DARK), { cast: false });
      const hit = hitBox(g, Math.max(0.15, w + 0.03), Math.max(0.12, h + 0.05), Math.max(0.15, depth + 0.03), 0, Math.max(0.05, h / 2), 0);
      Object.assign(hit.userData, { kind: 'device', uid: item.uid, room });
      targets.push(hit);
    });
    return true;
  }
  return { sync, targets: () => [shelfHit, ...targets] };
}
