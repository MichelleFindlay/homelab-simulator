// The Volt Face XL, parked nose out, with its charger on the wall. Coming out of the garage it is on the right, and the parcels are on the left.
import * as T from '../vendor/three.module.min.js';
import { box, cylinder, paint } from './garage.js';
import { hitBox } from './lab.js';
import * as tex from './textures.js';
import { carFitted, hasCar, percentOf } from '../engine/car.js';

const PARKED = { x: -1.33, z: 11.1 };
const SIZE = { w: 2.12, l: 4.4 };
export const CAR_SOLID = { x0: PARKED.x - 1.08, x1: PARKED.x + 1.08, z0: PARKED.z - SIZE.l / 2, z1: PARKED.z + SIZE.l / 2 };
const CHARGER = { x: -2.62, y: 1.72, z: 7.26 };
const COLOURS = { charge: '#57b8ff', give: '#7dff9a', backup: '#7dff9a', loop: '#ff4f3f', busy: '#ffc857', dark: '#30201c', hold: '#dfe8e2', away: '#30201c' };

export function createCar(scene, put) {
  const group = new T.Group();
  scene.add(group);
  group.visible = false;
  const body = put('suv', 0, 0, { k: 0.94, parent: group });
  // Its paint is in the corners of the model: the grey ones are the body, and the darker ones the trim.
  body.traverse((m) => {
    if (!m.isMesh) return;
    m.material = m.material.clone();
    m.material.roughness = 0.45;
    m.geometry = m.geometry.clone();
    const ink = m.geometry.attributes.color;
    for (let i = 0; i < ink.count; i++) { const g = ink.getY(i); if (Math.abs(g - 0.125) < 0.004) ink.setXYZ(i, 0.42, 0.56, 0.05); else if (Math.abs(g - 0.068) < 0.004) ink.setXYZ(i, 0.028, 0.036, 0.034); }
  });
  const glow = new T.MeshBasicMaterial({ color: COLOURS.hold });
  const sign = (text, w, x, y, z, ry, more = {}) => {
    const map = tex.label(text, more);
    const o = new T.Mesh(new T.PlaneGeometry(w, w / map.ratio), new T.MeshStandardMaterial({ map }));
    o.position.set(x, y, z);
    o.rotation.y = ry;
    group.add(o);
  };
  const half = SIZE.l / 2;
  sign('V0LT FACE', 0.5, 0, 0.62, -half - 0.012, Math.PI, { back: '#f3d54a', ink: '#1b1f1d' });
  sign('N0T A CAR', 0.5, 0, 0.5, half + 0.012, 0, { back: '#f4f1e6', ink: '#1b1f1d' });
  box(group, 0.9, 0.03, 0.02, 0, 0.74, half + 0.005, glow, { cast: false });

  // The charger, and a lead that only reaches when there is something to reach.
  const wall = new T.Group();
  scene.add(wall);
  wall.visible = false;
  box(wall, 0.26, 0.4, 0.12, CHARGER.x, CHARGER.y, CHARGER.z, paint.white);
  box(wall, 0.16, 0.025, 0.01, CHARGER.x, CHARGER.y + 0.12, CHARGER.z + 0.064, glow, { cast: false });
  const bolt = cylinder(wall, 0.045, 0.05, CHARGER.x, CHARGER.y - 0.08, CHARGER.z + 0.075, paint.dark, { rx: Math.PI / 2 });
  bolt.castShadow = false;
  const port = new T.Vector3(PARKED.x - 0.8, 0.86, PARKED.z - half + 0.1);
  const lead = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([
    new T.Vector3(CHARGER.x, CHARGER.y - 0.1, CHARGER.z + 0.1), new T.Vector3(CHARGER.x + 0.3, 0.6, CHARGER.z + 0.34), new T.Vector3(CHARGER.x + 0.42, 0.04, CHARGER.z + 0.8), new T.Vector3(port.x + 0.05, 0.4, port.z - 0.3), port,
  ]), 40, 0.016, 6), new T.MeshStandardMaterial({ color: '#e8772e', roughness: 0.6 }));
  lead.castShadow = true;
  wall.add(lead);
  const socket = box(group, 0.12, 0.1, 0.03, 0.5, 0.95, -half - 0.02, paint.dark, { cast: false });

  const hit = hitBox(scene, 2.1, 1.7, SIZE.l, PARKED.x, 0.9, PARKED.z);
  const wallHit = hitBox(scene, 0.34, 0.5, 0.3, CHARGER.x, CHARGER.y, CHARGER.z + 0.05);
  for (const x of [hit, wallHit]) Object.assign(x.userData, { kind: 'car', absent: true, outside: true });

  group.position.set(PARKED.x, 0, PARKED.z);
  let shown = '';
  let owned = false;
  return {
    hits: [hit, wallHit],
    parked: () => owned,
    /** It never leaves the drive. While somebody is using it, the lead is out and the lights are off. Returns true when its shadow has changed. */
    sync(state, d) {
      const mode = d.power.car?.mode ?? 'away';
      glow.color.set(COLOURS[mode === 'hold' && d.power.car?.sun > 1 ? 'charge' : mode] ?? COLOURS.hold);
      if (mode !== 'away' && percentOf(state) < 15) glow.color.set('#ff9a3c');
      owned = hasCar(state);
      const now = `${owned}${Boolean(state.car.trip)}${state.car.fitted}`;
      if (now === shown) return false;
      shown = now;
      wall.visible = owned;
      lead.visible = !state.car.trip;
      socket.visible = carFitted(state, 'socket');
      for (const x of [hit, wallHit]) x.userData.absent = !owned;
      return true;
    },
    /** It is not in the picture on the opening screen. Returns true when that has changed. */
    show(on) { const seen = owned && on; if (group.visible === seen) return false; group.visible = seen; return true; },
  };
}
