// The other people in the garage: who they are, where they are walking, and what they are carrying.
import * as T from '../vendor/three.module.min.js';
import { CHARACTERS } from '../data/characters.js';
import { HOME_X } from './house.js';
import { label } from './textures.js';

/** A copy of a person with bones of their own. */
function copyOf(source) {
  const copy = source.clone(true);
  const bones = new Map();
  (function pair(a, b) { bones.set(a, b); a.children.forEach((child, i) => pair(child, b.children[i])); }(source, copy));
  source.traverse((from) => {
    if (!from.isSkinnedMesh) return;
    const to = bones.get(from);
    to.bind(new T.Skeleton(from.skeleton.bones.map((b) => bones.get(b)), from.skeleton.boneInverses.map((m) => m.clone())), from.bindMatrix.clone());
  });
  copy.traverse((o) => { o.visible = true; if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  return copy;
}

export function createOthers(scene, models, game) {
  const people = new Map(); // id -> { group, moves, walk, idle, look, name, tag }
  const { others } = game.together;
  function drop(id) {
    const p = people.get(id);
    p.group.removeFromParent();
    p.moves.stopAllAction();
    p.tag.material.map.dispose();
    p.tag.material.dispose();
    people.delete(id);
  }
  function make({ id, look, name }) {
    const which = CHARACTERS.some((c) => c.id === look) ? look : CHARACTERS[[...id].reduce((n, c) => n + c.charCodeAt(0), 0) % CHARACTERS.length].id; // nobody chose, so anybody will do
    const { scene: source, animations } = models[`people/${which}`];
    const body = copyOf(source);
    body.position.set(0, 0, 0);
    body.rotation.set(0, 0, 0);
    body.scale.setScalar(1);
    const group = new T.Group();
    group.add(body);
    const map = label(name.slice(0, 20) || 'Somebody');
    const tag = new T.Sprite(new T.SpriteMaterial({ map, toneMapped: false }));
    tag.scale.set(0.11 * map.ratio, 0.11, 1);
    tag.position.y = 2.05;
    group.add(tag);
    scene.add(group);
    const moves = new T.AnimationMixer(body);
    const clip = (n) => moves.clipAction(animations.find((a) => a.name === n));
    const entry = { group, body, moves, walk: clip('walk'), idle: clip('idle'), look, name, tag, going: false };
    entry.idle.play();
    people.set(id, entry);
    return entry;
  }
  const turn = (from, to, much) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * much;
  const idOf = (p) => p.by || game.together.info.ownerId;
  return {
    /** Which body a carried parcel hangs from, so that it moves when they arrive. */
    carrier: (p) => { const who = people.get(idOf(p)); return who ? who.group.uuid : 'nobody'; },
    give(p, mesh) {
      const who = people.get(idOf(p));
      if (!who) { mesh.removeFromParent(); return; }
      who.group.add(mesh);
      mesh.position.set(0, 0.66, 0.5);
    },
    frame(dt, still, area) {
      for (const id of people.keys()) if (!others.has(id)) drop(id);
      for (const o of others.values()) {
        if (!o.seen) continue;
        let p = people.get(o.id);
        if (p && (p.look !== o.look || p.name !== o.name)) { drop(o.id); p = null; }
        if (!p) { p = make(o); p.group.position.set(o.x, o.y, o.z); p.group.rotation.y = o.yaw + Math.PI; }
        const far = Math.hypot(o.x - p.group.position.x, o.z - p.group.position.z);
        const much = far > 3 || still ? 1 : Math.min(1, dt * 12);
        p.group.position.x += (o.x - p.group.position.x) * much;
        p.group.position.y += (o.y - p.group.position.y) * much;
        p.group.position.z += (o.z - p.group.position.z) * much;
        p.group.rotation.y = turn(p.group.rotation.y, o.yaw + Math.PI, much);
        p.group.visible = (o.x > HOME_X / 2) === (area === 'house');
        const going = o.moving && !still;
        if (going !== p.going) { p.going = going; const [on, off] = going ? [p.walk, p.idle] : [p.idle, p.walk]; on.reset().play(); on.crossFadeFrom(off, 0.2); }
        if (!still) p.moves.update(dt);
      }
    },
    count: () => people.size,
  };
}
