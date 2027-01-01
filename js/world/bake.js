// Turns hundreds of small still things into one mesh for each material, so a house full of gadgets is cheap to draw.
import * as T from '../vendor/three.module.min.js';

const shared = new Map();
/** A plain painted material, one for each colour. */
export function colour(hex, more = {}) {
  const key = hex + JSON.stringify(more);
  if (!shared.has(key)) shared.set(key, new T.MeshStandardMaterial({ color: hex, roughness: 0.8, ...more }));
  return shared.get(key);
}
/** A patterned material, laid across walls and floors at its real size. metres: how much one picture covers. */
export function pattern(map, metres, more = {}) {
  const m = new T.MeshStandardMaterial({ map, roughness: 0.9, ...more });
  m.userData.metres = metres;
  return m;
}

const PARTS = { position: 3, normal: 3, uv: 2, color: 3 };
function add(buckets, mesh, matrix, material, from, count, geometry) {
  const has = Object.keys(PARTS).filter((k) => geometry.attributes[k] || k === 'uv');
  const key = `${material.uuid}${has.join()}${mesh.castShadow}`;
  if (!buckets.has(key)) buckets.set(key, { material, cast: mesh.castShadow, data: Object.fromEntries(has.map((k) => [k, []])) });
  const { data } = buckets.get(key);
  const turn = new T.Matrix3().getNormalMatrix(matrix);
  const flip = matrix.determinant() < 0;
  const p = new T.Vector3();
  const n = new T.Vector3();
  const { position, normal, uv, color } = geometry.attributes;
  const tile = material.userData.metres;
  for (let i = from; i < from + count; i++) {
    const corner = flip ? from + Math.floor((i - from) / 3) * 3 + (2 - ((i - from) % 3)) : i;
    const v = geometry.index ? geometry.index.getX(corner) : corner;
    p.fromBufferAttribute(position, v).applyMatrix4(matrix);
    n.fromBufferAttribute(normal, v).applyMatrix3(turn).normalize();
    data.position.push(p.x, p.y, p.z);
    data.normal.push(n.x, n.y, n.z);
    if (tile) {
      const flat = Math.abs(n.y) > 0.7;
      const side = Math.abs(n.x) > Math.abs(n.z);
      data.uv.push((flat || !side ? p.x : p.z) / tile[0], (flat ? p.z : p.y) / tile[1]);
    } else data.uv.push(uv ? uv.getX(v) : 0, uv ? uv.getY(v) : 0);
    if (color) data.color.push(color.getX(v), color.getY(v), color.getZ(v));
  }
}
/** tests/overlaps.js looks at what things are made of here, before they are all one. */
export const baking = { watch: null };
/** Returns a group that looks the same as root, in as few pieces as possible. root is not changed. */
export function bake(root) {
  baking.watch?.(root);
  root.updateMatrixWorld(true);
  const undo = root.matrixWorld.clone().invert();
  const buckets = new Map();
  root.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const matrix = undo.clone().multiply(mesh.matrixWorld);
    const { geometry } = mesh;
    const total = geometry.index ? geometry.index.count : geometry.attributes.position.count;
    if (Array.isArray(mesh.material)) for (const g of geometry.groups) add(buckets, mesh, matrix, mesh.material[g.materialIndex], g.start, g.count, geometry);
    else add(buckets, mesh, matrix, mesh.material, 0, total, geometry);
  });
  const out = new T.Group();
  for (const { material, cast, data } of buckets.values()) {
    const g = new T.BufferGeometry();
    for (const [key, list] of Object.entries(data)) g.setAttribute(key, new T.Float32BufferAttribute(list, PARTS[key]));
    const mesh = new T.Mesh(g, material);
    mesh.castShadow = cast && !material.transparent;
    mesh.receiveShadow = true;
    out.add(mesh);
  }
  return out;
}
