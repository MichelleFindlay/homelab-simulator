// The Spaghettron 3000, on the second bench: it moves when it prints, and what it is printing grows.
import * as T from '../vendor/three.module.min.js';
import { PRINT_BENCH, box, cylinder, paint } from './garage.js';
import { hitBox } from './lab.js';
import { materialOf } from '../engine/printer.js';
import * as tex from './textures.js';

const TALL = 0.15;

export function createPrinter(scene) {
  const group = new T.Group();
  group.visible = false;
  scene.add(group);
  // Drawn facing forwards, then turned to face the room with the bench it stands on.
  const o = new T.Group();
  o.position.set(PRINT_BENCH.x - 0.06, PRINT_BENCH.top + 0.013, PRINT_BENCH.z + 0.35);
  o.rotation.y = -Math.PI / 2;
  group.add(o);
  box(o, 0.42, 0.025, 0.34, 0, 0, 0, paint.dark);
  for (const dx of [-0.17, 0.17]) for (const dz of [-0.13, 0.13]) box(o, 0.025, 0.34, 0.025, dx, 0.18, dz, paint.steel);
  box(o, 0.38, 0.025, 0.025, 0, 0.36, -0.13, paint.steel);
  for (const dx of [-0.17, 0.17]) box(o, 0.025, 0.025, 0.28, dx, 0.36, 0, paint.steel);
  const name = tex.label('SPAGHETTRON 3000');
  const plate = new T.Mesh(new T.PlaneGeometry(0.26, 0.26 / name.ratio), new T.MeshStandardMaterial({ map: name, roughness: 0.7 }));
  plate.position.set(0, 0.005, 0.1715);
  o.add(plate);

  // The parts that move
  const bed = new T.Group();
  o.add(bed);
  box(bed, 0.3, 0.014, 0.22, 0, 0.05, 0, paint.red);
  const sheet = box(bed, 0.26, 0.006, 0.19, 0, 0.06, 0, new T.MeshStandardMaterial({ color: '#e8e4d8', roughness: 0.6 }));
  const string = new T.MeshStandardMaterial({ color: '#52b9a2', roughness: 0.6 });
  const print = new T.Mesh(new T.CylinderGeometry(0.036, 0.052, 1, 7), string);
  print.castShadow = true;
  bed.add(print);
  const beam = box(o, 0.34, 0.018, 0.018, 0, 0.25, -0.02, paint.steel);
  const head = new T.Group();
  o.add(head);
  box(head, 0.055, 0.06, 0.05, 0, 0.03, 0, paint.dark); cylinder(head, 0.004, 0.022, 0, -0.01, 0, paint.steel, { top: 0.012 });
  const lamp = new T.MeshBasicMaterial({ color: '#7dff9a', toneMapped: false });
  box(o, 0.012, 0.012, 0.004, 0.16, 0.005, 0.172, lamp, { cast: false });
  const spool = new T.Group();
  spool.position.set(-0.24, 0.22, -0.06);
  o.add(spool);
  const roll = new T.Mesh(new T.TorusGeometry(0.055, 0.02, 10, 24), string);
  roll.rotation.y = Math.PI / 2; spool.add(roll);
  for (let i = 0; i < 3; i++) box(spool, 0.006, 0.13, 0.012, 0.024, 0, 0, paint.dark, { rx: (i * Math.PI) / 3 });

  // The things that can be fitted
  const extras = { bed: sheet, probe: new T.Group(), dryer: new T.Group(), enclosure: new T.Group(), alarm: new T.Group(), cutoff: new T.Group() };
  box(extras.probe, 0.01, 0.045, 0.01, 0.036, 0, 0, paint.white); head.add(extras.probe);
  box(extras.dryer, 0.13, 0.15, 0.2, -0.34, 0.07, -0.02, paint.white); box(extras.dryer, 0.004, 0.03, 0.06, -0.273, 0.1, 0.02, new T.MeshBasicMaterial({ color: '#ffb45a', toneMapped: false }), { cast: false });
  const glass = new T.MeshStandardMaterial({ color: '#cfe3ea', transparent: true, opacity: 0.16, roughness: 0.15, depthWrite: false });
  for (const [w, high, d, x, y, z] of [[0.46, 0.42, 0.004, 0, 0.2, 0.19], [0.004, 0.42, 0.38, -0.205, 0.2, 0], [0.004, 0.42, 0.38, 0.23, 0.2, 0], [0.46, 0.004, 0.38, 0, 0.41, 0]]) box(extras.enclosure, w, high, d, x, y, z, glass, { cast: false });
  for (const x of [-0.205, 0.23]) box(extras.enclosure, 0.014, 0.42, 0.014, x, 0.2, 0.19, paint.dark);
  box(extras.enclosure, 0.45, 0.014, 0.014, 0.012, 0.41, 0.19, paint.dark); cylinder(extras.enclosure, 0.03, 0.16, 0.17, 0.48, -0.14, paint.steel);
  box(extras.cutoff, 0.07, 0.05, 0.06, 0.3, 0.02, 0.08, paint.dark); cylinder(extras.cutoff, 0.017, 0.014, 0.3, 0.05, 0.08, paint.red);
  for (const id of ['dryer', 'enclosure', 'cutoff']) o.add(extras[id]);
  cylinder(extras.alarm, 0.055, 0.03, 0, 0, 0, paint.white); cylinder(extras.alarm, 0.006, 0.034, 0.03, 0, 0, paint.red);
  extras.alarm.position.set(PRINT_BENCH.x - 0.3, 2.82, PRINT_BENCH.z + 0.77);
  group.add(extras.alarm);

  // Untitled (Bed Adhesion)
  const art = new T.Group();
  art.position.set(PRINT_BENCH.x + 0.08, PRINT_BENCH.top, PRINT_BENCH.z + 0.84);
  group.add(art);
  box(art, 0.16, 0.03, 0.16, 0, 0.015, 0, paint.wood);
  const colours = ['#52b9a2', '#d9822b', '#4a5a86', '#c94f8a'].map((c) => new T.MeshStandardMaterial({ color: c, roughness: 0.6 }));
  colours.forEach((m, k) => {
    const points = Array.from({ length: 16 }, (_, i) => new T.Vector3(Math.sin(i * 1.9 + k * 2.1) * (0.075 - i * 0.002), 0.03 + i * 0.019 + Math.sin(i * 2.7 + k) * 0.02, Math.cos(i * 1.6 + k * 1.3) * (0.075 - i * 0.002)));
    const tangle = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points), 90, 0.0075, 5), m);
    tangle.castShadow = true;
    art.add(tangle);
  });
  box(art, 0.05, 0.035, 0.03, 0.02, 0.35, 0, colours[1], { ry: 0.5, rz: 0.4 });

  const hit = hitBox(scene, 0.46, 0.5, 0.56, PRINT_BENCH.x - 0.04, PRINT_BENCH.top + 0.22, PRINT_BENCH.z + 0.37);
  Object.assign(hit.userData, { kind: 'spaghettron', absent: true, outside: false });

  let shown = '';
  let job = null;
  let hour = 0;
  return {
    hit,
    /** Returns true when its shadow has changed. */
    sync(state) {
      const { printer } = state;
      job = printer.job;
      hour = state.hour;
      const has = state.upgrades.includes('printer');
      const grown = job && job.id !== 'level' ? Math.max(0.02, (hour - job.at) / (job.until - job.at)) : 0;
      const now = JSON.stringify([has, printer.fitted, printer.art, job?.id, job?.mat, Math.round(grown * 12)]);
      if (now === shown) return false;
      shown = now;
      group.visible = has;
      hit.userData.absent = !has;
      for (const [id, x] of Object.entries(extras)) if (id !== 'bed') x.visible = printer.fitted.includes(id);
      sheet.material.color.set(printer.fitted.includes('bed') ? '#3a3f42' : '#e8e4d8');
      art.visible = printer.art;
      if (job?.mat) string.color.set(materialOf.get(job.mat).colour);
      lamp.color.set(job ? '#ffc857' : '#7dff9a');
      print.visible = grown > 0;
      print.scale.y = Math.max(0.002, grown * TALL);
      print.position.y = 0.063 + print.scale.y / 2;
      const top = 0.063 + print.scale.y + 0.021;
      head.position.set(0, grown ? top : 0.24, 0);
      beam.position.y = head.position.y + 0.035;
      bed.position.z = 0;
      return true;
    },
    /** t: seconds, or null when nothing should move. */
    animate(t) {
      if (!group.visible || !job || t === null) return;
      head.position.x = Math.sin(t * 2.3) * 0.045 + Math.sin(t * 7.1) * 0.012;
      bed.position.z = Math.cos(t * 1.9) * 0.028;
      spool.rotation.x = t * 0.25;
    },
  };
}
