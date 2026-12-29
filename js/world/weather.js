// What the weather looks like: the sky, the light, the rain and, in a storm, somebody's trampoline.
import * as T from '../vendor/three.module.min.js';
import { box, cylinder } from './garage.js';
import { colour } from './bake.js';
import { HOME_X, indoors } from './house.js';
import * as tex from './textures.js';

const SEASONS = [['#7fae52', '#7fb0d8'], ['#7d9a4c', '#6fa9dc'], ['#a08b4e', '#8fa9bb'], ['#8f9c86', '#a3b2bf']];
const LOOKS = {
  fair: { sun: 3, sky: 1.15, tint: '#fff1d8', low: '#dbe8ea' },
  rain: { sun: 0.9, sky: 1.15, tint: '#dfe6ec', top: '#8b98a3', low: '#c0c9ce', rain: 0.75, slant: 0.05, speed: 9 },
  heatwave: { sun: 3.9, sky: 1.25, tint: '#ffe2ad', top: '#6fb0e6', low: '#f3e6c4', grass: '#c2ad5c' },
  storm: { sun: 0.35, sky: 0.95, tint: '#c9d3e0', top: '#4d5763', low: '#8b959d', rain: 1, slant: 0.42, speed: 13 },
  frost: { sun: 2, sky: 1.25, tint: '#e6f0ff', top: '#a9c4dc', low: '#eef4f7', grass: '#e6ede9' },
};
const TALL = 9;

export function createWeather(scene, { sun, hemi, dome, horizon, lawns }) {
  const material = new T.LineBasicMaterial({ color: '#dbe8f0', transparent: true, opacity: 0.5 });
  const shower = (x0, x1, z0, z1, dry) => {
    const points = [];
    while (points.length < 1500 * 6) {
      const [x, y, z] = [x0 + Math.random() * (x1 - x0), Math.random() * TALL * 2, z0 + Math.random() * (z1 - z0)];
      if (!dry(x, z)) points.push(x, y, z, x, y + 0.28, z);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    const o = new T.LineSegments(g, material);
    o.frustumCulled = false;
    o.visible = false;
    scene.add(o);
    return o;
  };
  const rain = { garage: shower(-14, 14, 7.8, 24, () => false), house: shower(HOME_X - 6, HOME_X + 18, 9.9, 27, indoors) };
  const trampoline = new T.Group();
  cylinder(trampoline, 1.5, 0.03, 0, 0.85, 0, colour('#23282a'));
  const rim = new T.Mesh(new T.TorusGeometry(1.55, 0.07, 6, 28), colour('#2f6f9f'));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.87;
  trampoline.add(rim);
  for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; box(trampoline, 0.05, 0.86, 0.05, Math.cos(a) * 1.5, 0.43, Math.sin(a) * 1.5, colour('#8d9793')); }
  trampoline.position.set(-3.5, 0.5, 19.6);
  trampoline.rotation.set(0.5, 0.4, 0.35);
  scene.add(trampoline);

  let signature = '';
  let look = LOOKS.fair;
  /** Returns true if the look of things has changed. */
  function sync(hour, kind) {
    const season = Math.floor(hour / 24 / 90) % 4;
    const next = `${season}${kind}`;
    if (next === signature) return false;
    signature = next;
    look = LOOKS[kind];
    for (const { material: grass, bright } of lawns) grass.color.set(look.grass ?? SEASONS[season][0]).multiplyScalar(look.grass ? bright * 0.75 : bright);
    dome.material.map?.dispose();
    dome.material.map = tex.texture(tex.sky(look.top ?? SEASONS[season][1], look.low));
    dome.material.needsUpdate = true;
    scene.fog.color.set(look.low);
    horizon(look.low, look.grass ?? SEASONS[season][0]);
    sun.color.set(look.tint);
    sun.intensity = look.sun;
    hemi.intensity = look.sky;
    trampoline.visible = kind === 'storm';
    return true;
  }
  function animate(time, area, moving) {
    for (const [id, o] of Object.entries(rain)) {
      o.visible = Boolean(look.rain) && id === area;
      if (!o.visible) continue;
      material.opacity = 0.5 * look.rain;
      const fall = moving ? (time * look.speed) % TALL : 0;
      o.position.set(fall * look.slant - look.slant * 4, -fall, 0);
      o.rotation.z = 0;
    }
  }
  return { sync, animate };
}
