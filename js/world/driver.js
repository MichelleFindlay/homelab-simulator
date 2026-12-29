// The screwdriver on the workbench. Each one is a different shape, so you can see from the door which is left.
import * as T from '../vendor/three.module.min.js';
import { driverOf } from '../engine/driver.js';

/** Lies along z with its tip towards the wall. About twenty centimetres. */
export function driverMesh(id) {
  const def = driverOf.get(id);
  const g = new T.Group();
  const shine = (color, metalness = 0, roughness = 0.5) => new T.MeshStandardMaterial({ color, metalness, roughness });
  const [grip, metal] = [shine(def.handle), shine(def.tip, 0.55, 0.35)];
  const add = (geometry, material, x, y, z, turn = [0, 0, 0]) => { const m = new T.Mesh(geometry, material); m.position.set(x, y, z); m.rotation.set(...turn); m.castShadow = true; g.add(m); };
  const rod = (r, len, material, z, top = r, sides = 12) => add(new T.CylinderGeometry(top, r, len, sides), material, 0, 0.016, z, [-Math.PI / 2, 0, 0]);
  if (id === 'butter') { add(new T.BoxGeometry(0.014, 0.007, 0.09), grip, 0, 0.005, 0.055); add(new T.BoxGeometry(0.019, 0.003, 0.11), metal, 0, 0.005, -0.045); }
  else if (id === 'freebie') { add(new T.BoxGeometry(0.008, 0.008, 0.13), grip, 0, 0.006, -0.02); add(new T.BoxGeometry(0.05, 0.008, 0.008), grip, 0.021, 0.006, 0.045); }
  else if (id === 'good') { rod(0.015, 0.09, grip, 0.055, 0.013); rod(0.004, 0.11, metal, -0.045); }
  else if (id === 'limited') { rod(0.017, 0.085, grip, 0.055, 0.011, 6); rod(0.004, 0.11, metal, -0.04, 0.003); add(new T.TorusGeometry(0.015, 0.003, 6, 20), metal, 0, 0.016, 0.012); }
  else {
    // The bend is the whole point of it.
    const k = id === 'mini' ? 0.6 : 1;
    const at = [[0.028, 0.095], [0.026, 0.06], [0.002, 0.035], [0, 0]].map(([x, z]) => new T.Vector3(x * k, 0.013 * k, z * k));
    add(new T.TubeGeometry(new T.CatmullRomCurve3(at), 20, 0.011 * k, 10), grip, 0, 0, 0);
    add(new T.SphereGeometry(0.017 * k, 14, 10), grip, 0.028 * k, 0.017 * k, 0.098 * k);
    add(new T.CylinderGeometry(0.003 * k, 0.004 * k, 0.1 * k, 10), metal, 0, 0.013 * k, -0.05 * k, [-Math.PI / 2, 0, 0]);
  }
  return g;
}
