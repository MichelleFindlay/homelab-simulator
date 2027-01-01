// The walk-around garage: what you can see, what you are looking at, and what E does to it.
import { staying } from '../engine/stories.js';
import * as T from '../vendor/three.module.min.js';
import { buildGarage, loadModels, BICYCLE, DOOR, PRINT_BENCH, STORE, cylinder } from './garage.js';
import { CART, CAT_BED, createLab, hitBox, labColliders, parcelMesh, routerMount } from './lab.js';
import { routerSize } from '../engine/shelf.js';
import { ATTIC, atticRoof, buildHouse, footing, HATCH, HOME_X, levelOf, roomUpstairs, SPOTS } from './house.js';
import { createGardenKit } from './gardenkit.js';
import { createAir } from './airside.js';
import { createSights } from './effects.js';
import { ROOM_DOORS } from '../data/doors.js';
import { hasReader } from '../engine/access.js';
import { actOf, howIs, isOn, verbOf } from '../engine/scenes.js';
import { racksOf } from '../engine/shelf.js';
import { createThings } from './things.js';
import { createHomeKit } from './homekit.js';
import { createOthers } from './others.js';
import { hear } from '../noises.js';
import { createPrinter } from './printer.js';
import { CAR_SOLID, createCar } from './car.js';
import { hasCar, percentOf } from '../engine/car.js';
import { busyPrinting } from '../engine/printer.js';
import { driverMesh } from './driver.js';
import { bare, driverNow } from '../engine/driver.js';
import { UPSTAIRS } from './upstairs.js';
import { whyNotClearWasps, whyNotRetrieveAttic, whyNotSearchAttic, whyNotTraceCable, whyNotVisitHoard } from '../engine/attic.js';
import { createWeather } from './weather.js';
import { createPlayer } from './player.js';
import { STATIONS } from '../data/radio.js';
import { catHost, whyNotShoo } from '../engine/cat.js';
import { SHADOW_SIZE } from './graphics.js';
import { edgesAfter, motionNow } from './motion.js';
import { label, sharpness } from './textures.js';
import { BALANCE } from '../data/balance.js';
import { CHARACTERS } from '../data/characters.js';
import { deviceStatus } from '../ui/format.js';
import { incidentPlace, jobTarget } from '../ui/places.js';
import * as act from '../engine/actions.js';
import { carried, isHeavy, parcelName, whyNotRecycle, whyNotStore } from '../engine/parcels.js';
import { hardware, nameOf, upgrades } from '../engine/content.js';
import { titleOf, visible } from '../engine/incidents.js';
import { smartThings, whySilent } from '../engine/smart.js';
import { answers } from '../engine/hub.js';
import { HOUSEHOLD } from '../data/household.js';
import { whyNotTalk } from '../engine/people.js';

export { loadModels };
const REACH = 2.3;
const WARNING = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const x = c.getContext('2d');
  x.fillStyle = '#f5c04e';
  x.strokeStyle = '#1b1503';
  x.lineWidth = 7;
  x.lineJoin = 'round';
  x.beginPath(); x.moveTo(48, 8); x.lineTo(90, 84); x.lineTo(6, 84); x.closePath(); x.stroke(); x.fill();
  x.fillStyle = '#1b1503';
  x.fillRect(43, 32, 10, 28); x.fillRect(43, 66, 10, 10);
  return new T.CanvasTexture(c);
})();
/** Where the tutorial would like you to go. */
const ARROW = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const x = c.getContext('2d');
  x.fillStyle = '#7ddc96';
  x.strokeStyle = '#06210f';
  x.lineWidth = 7;
  x.lineJoin = 'round';
  x.beginPath(); x.moveTo(34, 8); x.lineTo(62, 8); x.lineTo(62, 44); x.lineTo(86, 44); x.lineTo(48, 88); x.lineTo(10, 44); x.lineTo(34, 44); x.closePath(); x.stroke(); x.fill();
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return map;
})();

/** Throws if the browser cannot do 3D, so the caller can carry on without it. */
export function createWorld({ view, models, game, app, graphics, sound }) {
  const renderer = new T.WebGLRenderer({ canvas: view, antialias: graphics.smooth, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  const camera = new T.PerspectiveCamera(70, 1, 0.04, 150);
  const garage = buildGarage(models);
  const { scene } = garage;
  scene.add(camera);
  const lab = createLab(scene, models);
  const home = buildHouse(models);
  scene.add(home.group);
  const things = createThings(home.group, scene);
  const kit = createHomeKit(home.group, 'house');
  const benchKit = createHomeKit(scene, 'garage');
  const garden = createGardenKit(home.group);
  const air = createAir(scene, home.group);
  const sights = createSights(scene);
  const others = createOthers(scene, models, game);
  const weather = createWeather(scene, { sun: garage.sun, hemi: garage.hemi, dome: garage.dome, horizon: garage.setHorizon, lawns: [{ material: garage.lawn.material, bright: 1.7 }, { material: home.lawn, bright: 1.75 }] });
  const still = () => motionNow(game.settings).still;

  let active = false;
  let door = game.state.doorOpen ? 1 : 0;
  let gardenDoor = 0;
  let shadowsStale = true;
  let looking = null;
  let area = 'garage'; // or 'house', which is indoors and the garden
  let hands = null;
  let run = game.state;
  const parcels = new Map(); // uid -> { mesh, hit }
  const markers = [];
  const arrow = new T.Sprite(new T.SpriteMaterial({ map: ARROW, depthTest: false, sizeAttenuation: false, toneMapped: false }));
  arrow.scale.setScalar(0.075);
  arrow.renderOrder = 10; // over windows and other see-through things
  arrow.visible = false;
  scene.add(arrow);

  const player = createPlayer(camera, view, { isActive: () => active, onUnlock: () => app.walkMenu(), onStep: () => sound.play('step', { volume: 0.25, rate: 0.9 + Math.random() * 0.2 }) });

  // ---- Places that never move ----
  const fixed = [
    ['laptop', 0.55, 0.42, 0.45, -2.0, 1.03, 0.5], ['notebook', 0.24, 0.16, 0.28, -1.45, 0.92, 0.55], ['bench', 0.5, 0.4, 0.5, -2.7, 1.05, 0.5],
    ['repairShelf', 0.55, 0.25, 0.9, -3.36, 0.84, 5.95],
    ['meter', 0.2, 0.5, 0.68, 3.5, 1.55, 3.2], ['router', 0.4, 0.3, 0.3, -1.12, 2.36, 0.18], ['kettle', 0.4, 0.42, 0.36, -3.3, 0.98, 3.02], ['radio', 0.36, 0.4, 0.32, -3.38, 0.98, 3.48],
    ['housedoor', 0.2, 2.1, 1.0, -3.5, 1.05, 4.9], ['doorbutton', 0.26, 0.32, 0.2, 2.85, 1.26, 6.93], ['doorbutton', 0.26, 0.32, 0.2, 2.85, 1.26, 7.3],
    ['freezer', 0.75, 1.9, 0.65, 2.05, 0.95, 0.4], ['bicycle', 0.65, 1.0, 1.2, 3.15, 0.55, 1.35], ['mower', 0.8, 0.9, 0.9, -3.05, 0.5, 1.55], ['bin', 0.7, 1.1, 0.8, 3.3, 0.55, 7.75],
    ['storage', 0.6, 1.9, 1.56, STORE.x, 0.97, STORE.z], ['recycling', 0.66, 0.75, 0.6, 3.25, 0.38, 8.65], ['climate', 0.12, 0.34, 0.44, -3.55, 1.45, 2.36], ['photo', 0.06, 0.5, 0.42, -3.57, 1.75, 3.2], ['drawer', 0.5, 0.8, 0.6, 3.36, 0.4, 3.35],
  ].map(([kind, ...where]) => { const hit = hitBox(scene, ...where); hit.userData.kind = kind; hit.userData.outside = where[5] > DOOR.z; return hit; });
  // The printer's bench is a bench like the other one, once you have it.
  const secondBench = hitBox(scene, 0.55, 0.4, 1.1, PRINT_BENCH.x, 1.05, PRINT_BENCH.z - 0.35);
  Object.assign(secondBench.userData, { kind: 'bench', second: true, absent: true, outside: false });
  fixed.push(secondBench);
  const spaghettron = createPrinter(scene);
  fixed.push(spaghettron.hit);
  const voltface = createCar(scene, garage.put);
  fixed.push(...voltface.hits);
  // Things you bought that only stand there. Pointing at one says what it is.
  const bought = [
    ['dehumidifier', 0.28, 0.64, 0.26, 1.56, 0.32, 0.18], ['coldaisle', 0.05, 2.0, 0.66, 1.415, 1.12, 0.34], ['aircon', 0.44, 0.82, 0.4, -3.0, 0.41, 6.7], ['robot', 0.36, 0.12, 0.36, 0.9, 0.06, 6.5],
    ['toolkit', 0.47, 0.87, 0.72, 3.33, 0.44, 2.55], ['crashcart', 0.44, 1.2, 0.54, CART.x, 0.6, CART.z],
  ].map(([id, ...where]) => { const hit = hitBox(scene, ...where); Object.assign(hit.userData, { kind: 'bought', uid: id, absent: true, outside: false }); return hit; });
  fixed.push(...bought);
  // The screwdriver in use lies on the bench. The hit box is bigger than it is, because it is very small.
  const DRIVER_AT = { x: -1.67, y: 0.885, z: 0.6 };
  const driverSpot = new T.Group();
  driverSpot.position.set(DRIVER_AT.x, DRIVER_AT.y, DRIVER_AT.z);
  driverSpot.rotation.y = 0.12;
  scene.add(driverSpot);
  // The rest of them stand in a pot, so that you can see what you own.
  const pot = new T.Group();
  pot.position.set(-1.28, DRIVER_AT.y - 0.005, 0.36);
  cylinder(pot, 0.04, 0.095, 0, 0.0475, 0, new T.MeshStandardMaterial({ color: '#4f7f8a', roughness: 0.5 }), { top: 0.046 });
  scene.add(pot);
  const spares = new T.Group();
  pot.add(spares);
  let driverShown = null;
  const driverHit = hitBox(scene, 0.13, 0.1, 0.24, DRIVER_AT.x, DRIVER_AT.y + 0.04, DRIVER_AT.z);
  Object.assign(driverHit.userData, { kind: 'driver', outside: false });
  const potHit = hitBox(scene, 0.14, 0.24, 0.14, -1.28, DRIVER_AT.y + 0.11, 0.36);
  Object.assign(potHit.userData, { kind: 'driver', outside: false });
  fixed.push(driverHit, potHit);
  let mendOn = null; // which bench the current repair was put down on
  const doorHit = hitBox(scene, DOOR.half * 2, DOOR.height, 0.12, 0, DOOR.height / 2, DOOR.z - 0.06);
  Object.assign(doorHit.userData, { kind: 'doorbutton', both: true });
  fixed.push(doorHit);

  // ---- The people: one of them stands on the drive on the opening screen ----
  const people = Object.fromEntries(CHARACTERS.map(({ id }) => {
    const { scene: person, animations } = models[`people/${id}`];
    person.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    person.position.set(1.35, 0, 8.7);
    person.rotation.y = 0.12;
    person.visible = false;
    scene.add(person);
    const moves = new T.AnimationMixer(person);
    const clip = (name) => moves.clipAction(animations.find((a) => a.name === name));
    clip('idle').play();
    moves.addEventListener('finished', () => { moves.stopAllAction(); clip('idle').reset().play(); });
    return [id, { person, moves, clip, hello: clip('emote-yes'), idle: clip('idle') }];
  }));
  // The household have the same models, and are at home.
  const folk = HOUSEHOLD.map((def) => {
    const [x, y, z, , pose] = SPOTS[def.id];
    const hit = hitBox(home.group, 0.6, pose === 'sit' ? 1.3 : 1.75, 0.6, x, y + (pose === 'sit' ? 0.65 : 0.88), z);
    Object.assign(hit.userData, { kind: 'person', uid: def.id });
    if (pose !== 'sit') home.colliders.push({ x0: HOME_X + x - 0.2, x1: HOME_X + x + 0.2, z0: z - 0.2, z1: z + 0.2, level: levelOf(y) });
    return { def, hit, ...people[def.model] };
  });
  function seatFolk(atHome) {
    for (const { def, person, moves, clip } of folk) {
      const [x, y, z, ry, pose] = SPOTS[def.id];
      person.visible = atHome;
      person.scale.setScalar(atHome ? 0.86 : 1);
      person.position.set(...(atHome ? [HOME_X + x, y, z] : [1.35, 0, 8.7]));
      person.rotation.y = atHome ? ry : 0.12;
      moves.stopAllAction();
      clip(atHome ? pose : 'idle').reset().play();
      moves.update(0.3);
    }
  }
  let show = null;
  let showing = null;
  function showcase(kind, id) {
    if (kind && area === 'house') go('garage');
    if (kind && !show) { door = 1; shadowsStale = true; }
    if (!kind && show) { door = game.state.doorOpen ? 1 : 0; shadowsStale = true; }
    show = kind;
    const next = kind ? id ?? CHARACTERS[0].id : null;
    if (next === showing) return;
    if (showing) people[showing].person.visible = false;
    showing = next;
    shadowsStale = true;
    if (!next) return;
    const { person, hello, idle } = people[next];
    person.visible = true;
    if (kind !== 'character' || still()) return;
    idle.stop();
    hello.reset().setLoop(T.LoopOnce, 1).play();
  }
  /** The camera for the opening screen: from the street, looking in. The subject sits clear of the menu. */
  const eye = new T.Vector3();
  function aimShowcase(now) {
    const t = motionNow(game.settings).drift ? now / 1000 : 0;
    const tall = camera.aspect < 0.9;
    const near = show === 'character';
    if (near) eye.set(1.35 + Math.sin(t * 0.3) * 0.15, 1.25, tall ? 14.2 : 12); else eye.set(0.2 + Math.sin(t * 0.12) * 0.7, 1.6, 14.4 + Math.sin(t * 0.09) * 0.4);
    camera.position.copy(eye);
    if (near) camera.lookAt(tall ? 1.35 : 0.25, tall ? -0.75 : 0.95, 8.7); else camera.lookAt(tall ? 0.6 : -0.9, tall ? -1.1 : 1.35, 6);
  }

  // ---- Between the garage and the house ----
  const ENTER = { house: [HOME_X + 11.35, 3.86, Math.PI / 2], garage: [-2.95, 4.9, -Math.PI / 2] };
  /** Just inside the garage, by the door to the house: the one place no rack is ever put. */
  function comeIn() {
    go('garage');
    const [x, z] = ENTER.garage;
    const [lx, lz] = [-2.0, 0.5]; // the laptop, which is what you came for
    Object.assign(player, { x, y: 0, z, yaw: Math.atan2(x - lx, z - lz), pitch: -0.12 });
  }
  comeIn(); // however the game was started
  function go(to) {
    if (area === to) return;
    area = to;
    const [x, z, yaw] = ENTER[to];
    Object.assign(player, { x, y: 0, z, yaw, pitch: -0.08 });
    seatFolk(to === 'house');
    for (const l of garage.indoors) l.visible = to === 'garage';
    home.group.visible = to === 'house';
    aimSun(true);
    if (!still()) view.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 450, easing: 'ease-out' });
  }
  /** The sun only throws shadows near you, so it follows you round the garden. */
  const sunAt = new T.Vector3();
  function aimSun(now) {
    if (area === 'garage') sunAt.set(0, 0, 8); else sunAt.set(HOME_X + Math.round((player.x - HOME_X) / 3) * 3, 0, Math.round(player.z / 3) * 3);
    if (!now && garage.sun.target.position.equals(sunAt)) return;
    garage.sun.target.position.copy(sunAt);
    garage.sun.position.copy(sunAt).add(new T.Vector3(9, 15, 16));
    garage.dome.position.set(sunAt.x, 0, sunAt.z);
    shadowsStale = true;
  }
  home.group.visible = false;
  /** How high the ground is where somebody is standing. */
  const ground = (x, z, y) => (area === 'house' ? footing(x - HOME_X, z, y) : 0);

  player.roof = (z, y) => (area === 'house' && levelOf(y) === 2 ? atticRoof(z) - 0.1 : Infinity);
  const inAttic = () => area === 'house' && levelOf(player.y) === 2;
  /** Through the hatch, one way or the other. */
  function climb(up) {
    go('house');
    const [x, z, yaw] = up ? HATCH.up : HATCH.down;
    Object.assign(player, { x: HOME_X + x, y: up ? ATTIC : UPSTAIRS, z, yaw, pitch: -0.1 });
    sound.play('step', { volume: 0.5, rate: 0.7 });
    if (!still()) view.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 500, easing: 'ease-out' });
  }

  // ---- Employee of the month ----
  const frameArt = new T.Group();
  frameArt.position.set(-3.585, 1.75, 3.2);
  frameArt.rotation.y = Math.PI / 2;
  const print = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6, transparent: true });
  const plain = (w, h, z, material) => { const o = new T.Mesh(new T.PlaneGeometry(w, h), material); o.position.z = z; frameArt.add(o); return o; };
  plain(0.4, 0.48, 0.004, new T.MeshStandardMaterial({ color: '#8a6a2a', roughness: 0.5 }));
  plain(0.35, 0.43, 0.008, new T.MeshStandardMaterial({ color: '#d9e2dc' }));
  plain(0.32, 0.32, 0.012, print).position.y = 0.045;
  const caption = label('EMPLOYEE OF THE MONTH');
  plain(0.33, 0.33 / caption.ratio, 0.012, new T.MeshStandardMaterial({ map: caption })).position.y = -0.17;
  scene.add(frameArt);
  const prints = new T.TextureLoader();
  let framed;
  function framePhoto(id) {
    if (framed === id) return;
    framed = id;
    frameArt.visible = Boolean(id);
    if (id) prints.load(`assets/portraits/${id}.webp`, (map) => { map.colorSpace = T.SRGBColorSpace; print.map = map; print.needsUpdate = true; });
  }

  // ---- The cat ----
  const cat = new T.Group();
  cat.add(models.cat.scene);
  models.cat.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  scene.add(cat);
  cat.position.set(1.2, 0, 3.6);
  const mixer = new T.AnimationMixer(models.cat.scene);
  const clips = Object.fromEntries(models.cat.animations.map((a) => [a.name, mixer.clipAction(a)]));
  clips.Idle.play();
  const catHit = hitBox(cat, 0.3, 0.4, 0.55, 0, 0.2, 0);
  catHit.userData.kind = 'cat';
  // With racks down the middle it keeps to the side with the carpet.
  const NARROW = [[-1.2, 2.6], [0.1, 1.0], [-2.2, 5.6], [-0.5, 5.7], [-0.5, 3.4]];
  const HAUNTS = [[1.2, 3.6], [0.2, 1.0], [-1.2, 2.6], [2.2, 4.8], [-2.2, 5.6], [0.4, 5.8]];
  // Where it goes when it is not on patrol: which building, x, y, z, and which way it faces.
  const BEDS = { sofa: ['house', 3.62, 0.42, 7.35, -1.9], conservatory: ['house', 6.4, 0.005, 11.2, 2.6], bed: ['house', 9.28, 0.86, 3.2, 0.2], box: ['garage', 3.2, 0.72, 5.86, -2], heatbox: ['garage', CAT_BED.x, 0.06, CAT_BED.z, 1.7] };
  let catGoal = null;
  let catRest = 6;
  let catAt = null; // the place it was last put
  let catPlace = 'garage';
  const spotOfDevice = (uid) => [[benchKit, 'garage'], [lab, 'garage'], [garden, 'house'], [kit, 'house']].flatMap(([k, where]) => k.targets().filter((t) => t.userData.uid === uid).map((t) => [t, where]))[0];
  /** Puts the cat where the game says it is. Nobody sees it move. Nobody ever does. */
  function placeCat(state) {
    const host = catHost(state);
    const at = host ? `on${host.uid}` : BEDS[state.cat.spot] ? state.cat.spot : 'patrol';
    const found = host && spotOfDevice(host.uid);
    if (at !== catAt || found) {
      let [where, x, y, z, ry] = BEDS[at] ?? ['garage', racksOf(state).length > 1 ? -0.5 : 1.2, 0, 3.6, 0];
      if (found) {
        const [t, place] = found;
        const p = t.getWorldPosition(new T.Vector3());
        const { height } = t.geometry.parameters;
        [where, x, y, z, ry] = [place, p.x - (place === 'house' ? HOME_X : 0), p.y + height / 2 - 0.012, p.z, 1.5];
      } else if (host) [where, x, y, z] = ['garage', -2.4, 0.87, 0.35];
      if (at !== catAt || catPlace !== where || cat.position.y !== y) {
        if (catGoal) { catGoal = null; clips.Walk.stop(); clips.Idle.reset().play(); }
        catPlace = where;
        cat.position.set(x + (where === 'house' ? HOME_X : 0), y, z);
        cat.rotation.y = ry;
        shadowsStale = true;
      }
      catAt = at;
    }
    cat.visible = catPlace === area;
    catHit.userData.room = catPlace === 'house' ? roomAt(cat.position.x - HOME_X, cat.position.z, cat.position.y) : undefined;
  }
  function moveCat(dt) {
    mixer.update(dt);
    if (catAt !== 'patrol') return;
    if (!catGoal) {
      catRest -= dt;
      if (catRest > 0 || still()) return;
      const haunts = racksOf(game.state).length > 1 ? NARROW : HAUNTS;
      catGoal = haunts[Math.floor(Math.random() * haunts.length)];
      clips.Walk.reset().play().crossFadeFrom(clips.Idle, 0.3);
    }
    const dx = catGoal[0] - cat.position.x;
    const dz = catGoal[1] - cat.position.z;
    const far = Math.hypot(dx, dz);
    if (far < 0.06) {
      catGoal = null;
      catRest = 8 + Math.random() * 25;
      clips.Idle.reset().play().crossFadeFrom(clips.Walk, 0.3);
      return;
    }
    const turn = Math.atan2(dx, dz) - cat.rotation.y;
    cat.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 5);
    cat.position.x += (dx / far) * dt * 0.55;
    cat.position.z += (dz / far) * dt * 0.55;
    shadowsStale = true;
  }

  // ---- Parcels and the van ----
  /** Boxes that were on the floor where a rack is now have been shoved to one side. */
  const aside = (p) => (p.where === 'garage' && p.x > -0.1 && p.x < 1.1 && labColliders(game.state).some((b) => p.x > b.x0 - 0.3 && p.x < b.x1 + 0.3 && p.z > b.z0 - 0.3 && p.z < b.z1 + 0.3) ? [1.25, p.z] : [p.x, p.z]);
  // Once there is a car, parcels go to the left of it as you come out, and anything already standing in its place is moved over.
  const leftOfCar = (p) => (p.x || p.z ? [p.x < CAR_SOLID.x1 + 0.35 ? 0.5 + (p.uid % 3) * 0.75 : p.x, p.z] : [0.5 + (p.uid % 3) * 0.75, 8.9 + (Math.floor(p.uid / 3) % 5) * 0.8]);
  const spotFor = (p) => (p.where === 'drive' && hasCar(game.state) ? leftOfCar(p) : p.x || p.z ? aside(p) : [-1.5 + (p.uid % 5) * 0.75, 9.3 + (Math.floor(p.uid / 5) % 3) * 0.8]);
  let vanAt = null; // seconds into its visit
  function moveVan(dt) {
    if (vanAt === null) return;
    vanAt += dt;
    const ease = (t) => 1 - (1 - t) ** 2;
    if (vanAt < 3) garage.van.position.x = -90 + 90 * ease(vanAt / 3);
    else if (vanAt < 5) { if (garage.van.position.x !== 0) { garage.van.position.x = 0; sound.play('close', { volume: 0.25 }); sound.play('alert', { volume: 0.12, rate: 0.8 }); } } else garage.van.position.x = 95 * ((vanAt - 5) / 3) ** 2;
    if (vanAt > 8) { vanAt = null; garage.van.position.x = -90; }
    shadowsStale = true;
  }
  function syncParcels(state, first) {
    const here = state.parcels.filter((p) => p.where !== 'transit');
    for (const [uid, entry] of parcels) {
      if (here.some((p) => p.uid === uid)) continue;
      entry.mesh.removeFromParent();
      entry.mesh.geometry.dispose();
      parcels.delete(uid);
      shadowsStale = true;
    }
    hands = null;
    for (const p of here) {
      let entry = parcels.get(p.uid);
      if (!entry) {
        const mesh = parcelMesh(p);
        const [w, h, depth] = mesh.userData.size;
        const hit = hitBox(mesh, w + 0.04, h + 0.04, depth + 0.04, 0, 0, 0);
        Object.assign(hit.userData, { kind: 'parcel', uid: p.uid });
        entry = { mesh, hit, late: false, where: '' };
        parcels.set(p.uid, entry);
        if (!first && p.where === 'drive') {
          if (p.kind === 'job') sound.play('parcel', { volume: 0.4 });
          else if (!still()) { entry.late = true; if (vanAt === null || vanAt > 3) vanAt = 0; }
        }
      }
      if (entry.late && (vanAt === null || vanAt > 3.4)) { entry.late = false; shadowsStale = true; }
      entry.mesh.visible = !entry.late;
      const theirs = p.where === 'carried' && carried(state) !== p;
      const spot = `${p.where === 'drive' && hasCar(state) ? 'left' : p.where}${p.x}${p.z}${p.slot ?? ''}${theirs ? others.carrier(p) : ''}`;
      const held = p.where === 'carried';
      if (held && carried(state) === p) hands = p;
      if (entry.where === spot) continue;
      entry.where = spot;
      shadowsStale = true;
      const { mesh } = entry;
      const [w, h] = mesh.userData.size;
      mesh.rotation.set(0, 0, 0);
      if (theirs) others.give(p, mesh);
      else if (held) {
        camera.add(mesh);
        mesh.position.set(0, -0.36 - h * 0.25, -0.5 - w * 0.35);
      } else {
        scene.add(mesh);
        if (p.where === 'bench' && mendOn === secondBench) { mesh.position.set(PRINT_BENCH.x - 0.05, PRINT_BENCH.top + h / 2, PRINT_BENCH.z - 0.35); mesh.rotation.y = -Math.PI / 2; }
        else if (p.where === 'bench') mesh.position.set(-2.7, 0.87 + h / 2, 0.5);
        else if (p.where === 'shelf') {
          const wide = isHeavy(p);
          mesh.position.set(STORE.x, STORE.levels[Math.floor(p.slot / 2)] + h / 2, STORE.z + (wide ? 0 : (p.slot % 2 ? 0.36 : -0.36)));
          mesh.rotation.y = -Math.PI / 2;
        }
        else {
          const [x, z] = spotFor(p);
          mesh.position.set(x, h / 2, z);
          mesh.rotation.y = ((p.uid * 37) % 60 - 30) / 60;
        }
      }
    }
  }

  // ---- What E does ----
  const undecided = (state) => visible(state).filter((i) => i.fixUntil === null);
  const incidentAt = (state, kind, uid) => undecided(state).find((i) => { const at = incidentPlace(i); return at.kind === kind && (at.uid === undefined || at.uid === uid); });
  const done = (result, noise = 'click') => { sound.play(result.ok ? noise : 'click', { volume: 0.5 }); if (result.ok && noise === 'parcel') app.pad.rumble('touch'); app.done(result); };
  const nearby = (uid) => {
    const whereIs = (t) => t.getWorldPosition(new T.Vector3());
    const it = lab.targets().find((t) => t.userData.uid === uid);
    const at = it && whereIs(it);
    return at ? lab.targets().filter((t) => t.userData.kind === 'device' && whereIs(t).distanceTo(at) < 0.75).map((t) => t.userData.uid) : [uid];
  };

  /** What you do before a door with a reader on it opens. Without electricity there is a key under the flowerpot. */
  const card = (door) => (!hasReader(game.state, door) ? '' : latest?.power.on ? 'Tap your card. ' : game.state.access.fail === 'open' ? 'It failed open. ' : 'Use the key from under the flowerpot. ');
  const swipe = (door) => { if (latest?.power.on && air.tap(door)) sound.gadget('card'); };
  const cross = (inwards) => { swipe('house'); game.do('passDoor', inwards); };
  /** Shows what a smart thing just did, wherever you asked for it from. */
  let actedAt = game.state.acted.n;
  function acted(state) {
    if (state.acted.n === actedAt) return;
    actedAt = state.acted.n;
    const { id } = state.acted;
    const at = id.startsWith('scene:') ? null : things.whereIs(id, area, new T.Vector3());
    if (at) sights.at(at.add(new T.Vector3(0, 0.05, 0)), actOf(id)?.sight, still());
    hear(sound, state, Boolean(at), area === 'garage');
  }

  const livesAt = (p) => (p?.kind === 'hw' ? hardware.get(p.id).spot : null);
  const forIndoors = (p) => ['house', 'garden'].includes(livesAt(p));
  const NOT_INDOORS = 'They have asked you not to bring any more of it indoors';
  /** Returns [prompt, what to do], or null when there is nothing to say. */
  function offer(target) {
    const { state } = game;
    const { kind, uid } = target.userData;
    const holding = carried(state);
    if (kind === 'lab' || kind === 'homeshelf' || kind === 'gardenspot' || (holding && kind === 'device')) {
      if (!holding) return null;
      const lives = livesAt(holding);
      if (lives === 'garden' && target.userData.room !== 'garden') return ['This one goes in the garden, by the shed. Through the house, and out of the conservatory', null];
      if (lives !== 'garden' && kind === 'gardenspot') return null;
      if (kind === 'homeshelf' && lives !== 'house') return null;
      const why = act.whyNotFit(state);
      const where = lives === 'house' ? (area === 'house' ? ' on the shelf' : ' on the shelf over the workbench') : '';
      return why ? [why, null] : [`Fit the ${parcelName(holding)}${where}`, () => done(game.do('fit', area === 'house'), 'parcel')];
    }
    if (kind === 'storage' && holding) {
      const why = whyNotStore(state);
      return why ? [why, null] : [`Put the ${parcelName(holding)} on the shelf`, () => done(game.do('store'), 'parcel')];
    }
    if (kind === 'recycling' && holding?.kind === 'cardboard') {
      const why = whyNotRecycle(state);
      return why ? [why, null] : ['Put it in the recycling bag', () => done(game.do('recycle'), 'parcel')];
    }
    if (kind === 'cardboard') return holding ? ['Your hands are full. Q puts it down', null] : ['Pick up the cardboard', () => done(game.do('takeCardboard'), 'parcel')];
    if (kind === 'bench') {
      const mending = state.parcels.find((p) => p.where === 'bench');
      if (holding?.kind === 'job' && !holding.ready) return mending ? ['The bench is taken', null] : [`Mend ${parcelName(holding)}`, () => { mendOn = target; done(game.do('putOnBench'), 'parcel'); }];
      if (mending?.ready && !holding) return [`Pick up ${parcelName(mending)}, mended`, () => done(game.do('pickUp', mending.uid), 'parcel')];
      return ['Look at the workbench', () => app.openWindow('bench')];
    }
    if (kind === 'repairShelf') {
      if (holding?.kind === 'job' && holding.ready) return [`Hand over ${parcelName(holding)} for payment`, () => done(game.do('putDown', { repairShelf: true }), 'parcel')];
      return [holding?.kind === 'job' ? 'Finish mending it on the workbench first' : 'Finished repairs go here to be paid', null];
    }
    if (kind === 'parcel') {
      const p = state.parcels.find((x) => x.uid === uid);
      if (!p || p.where === 'carried') return null;
      if (p.where === 'bench') return offer({ userData: { kind: 'bench' } });
      return holding ? ['Your hands are full. Q puts it down', null] : [`Pick up ${parcelName(p)}`, () => done(game.do('pickUp', uid), 'parcel')];
    }
    if (kind === 'thing') {
      const def = smartThings.get(uid);
      const set = isOn(state, uid);
      const name = def.name.replace(/^A /, '');
      const more = () => app.openWindow('thing', uid);
      if (set === undefined) return [`Look at the ${name}`, more];
      if (latest && whySilent(state, latest, uid)) return [`See why the ${name} is not answering`, more];
      return [`${verbOf(state, uid)}: ${name}${actOf(uid).press ? '' : `, which is ${howIs(state, uid).toLowerCase()}`}`, () => app.done(game.do('use', uid)), more];
    }
    if (kind.startsWith('attic')) {
      const { attic, driver } = state;
      const closer = () => app.openWindow('attic');
      const act = (words, why, name, ...args) => (why ? [why, null, closer] : [words, () => done(game.do(name, ...args), 'step'), closer]);
      if (kind === 'attichatch') return ['Climb back down', () => { if (attic.active) game.do('atticLeave'); climb(false); app.draw(); }, closer];
      if (kind === 'atticsearch') return act('Search the eaves', whyNotSearchAttic(state), 'atticSearch');
      if (kind === 'atticcable') return attic.cableStage >= 4 ? ['The original Pi. It is still blinking', null, closer] : act(attic.cableStage ? 'Trace the next length of cable' : 'Trace the mystery cable', whyNotTraceCable(state), 'atticTrace');
      if (kind === 'atticwasps') return act('Deal with the wasps', whyNotClearWasps(state), 'atticClear');
      if (kind === 'atticstash') return act(`Bring the ${target.userData.name} downstairs`, whyNotRetrieveAttic(state, uid), 'atticRetrieve', uid);
      if (kind === 'atticabout') return ['See how the attic is doing', closer];
      return driver.hoard === 1 ? act('Look behind the water tank', whyNotVisitHoard(state), 'atticHoard') : driver.hoard ? ['Nod to the Something Else', () => app.toast('It nods back. It is holding one of yours.')] : ['Look at the water tank', () => app.toast('Forty gallons, a ball valve, and a definite feeling of being counted.')];
    }
    if (kind === 'bought') { const def = upgrades.get(uid); return [`Look at the ${def.name.replace(/^A /, '')}`, () => app.toast(def.desc)]; }
    if (kind === 'person') { const { name } = HOUSEHOLD.find((p) => p.id === uid); return [whyNotTalk(state, uid) ? `See how ${name} is` : `Talk to ${name}`, () => app.openWindow('person', uid)]; }
    if (kind === 'frontdoor') return ['Take the family out', () => app.openWindow('frontdoor')];
    if (kind === 'garagedoor') return [`${card('house')}Go back to the garage`, () => { cross(false); go('garage'); sound.play('open', { volume: 0.4, rate: 1.3 }); refresh(); }];
    if (kind === 'gardendoor') { const shut = !state.gardenDoor; return [shut ? 'Open the conservatory door' : 'Close the conservatory door', () => { game.do('setGardenDoor', shut); sound.play(shut ? 'open' : 'close', { volume: 0.35, rate: 1.4 }); app.done({ ok: true, text: '' }); }]; }
    if (kind === 'housedoor') return holding && !forIndoors(holding) ? [NOT_INDOORS, null] : [`${card('house')}Go indoors`, () => { cross(true); go('house'); sound.play('open', { volume: 0.4, rate: 1.3 }); refresh(); }];
    if (kind === 'roomdoor') { const { name } = ROOM_DOORS.find((x) => x.id === uid); const shut = !state.doors[uid]; return [`${shut ? 'Open' : 'Close'} the ${name}`, () => { game.do('setRoomDoor', uid, shut); sound.play(shut ? 'open' : 'close', { volume: 0.35, rate: 1.25 }); refresh(); }]; }
    if (kind === 'climate' && state.stage < 4) return null;
    const inc = incidentAt(state, kind, uid);
    if (inc && kind !== 'laptop') return [`See to it: ${titleOf(inc)}`, () => app.openIncident(inc, true)];
    if (kind === 'device') {
      const item = state.hw.find((h) => h.uid === uid);
      if (!item) return null;
      const name = nameOf(item);
      if (item.status === 'ok' && item.dust > 0.35) return [`Blow the dust out of the ${name}`, () => done(game.do('clean', nearby(uid)), 'step')];
      return [`Check the ${name}`, () => app.openDevice(uid)];
    }
    const open = state.doorOpen;
    const look = (words) => () => [words, () => app.openWindow(kind)];
    return {
      laptop: () => ['Use the laptop', () => app.openLaptop()],
      notebook: look('Open the notebook'),
      kettle: look(state.upgrades.includes('kettle') ? 'See about the kettle' : 'See about the flask'),
      drawer: look('Open the Drawer of Cables'),
      driver: look(driverNow(state) ? `Look at the ${bare(driverNow(state))}` : 'Look at where the screwdriver was'),
      spaghettron: look(busyPrinting(state) ? 'See how the print is going' : 'Use the Spaghettron 3000'),
      car: look(state.car.trip ? `See to the Volt Face. ${HOUSEHOLD.find((p) => p.id === state.car.trip.who).name} is using it` : `See to the Volt Face, ${Math.round(percentOf(state))}%`),
      cat: look(whyNotShoo(state) ? 'Attend to the cat' : `Attend to the cat, which is on ${nameOf(catHost(state))}`),
      radio: look(game.settings.radio ? 'Turn the radio off, or over' : 'Turn the radio on'),
      pile: look('Face the pile'),
      kitdesk: look('See what Kit is running'), lofthatch: () => [state.stage < 3 ? 'Look up at the loft hatch' : state.attic.active ? 'Continue the attic visit' : 'Open the attic hatch', () => app.openWindow('lofthatch')], sparebed: look('Look at the spare room'), boxdesk: look('Look at Sam\'s desk'), airing: look('Look in the airing cupboard'),
      meter: look('Read the electricity meter'),
      router: look('Look at the router'),
      storage: look('Look along the storage shelf'),
      recycling: look('Check the recycling bag'),
      photo: look('Admire the photograph'),
      guest: look(`Look at ${staying(state)?.name.replace(/^(The|A) /, (w) => w.toLowerCase()) ?? 'the empty corner'}`),
      books: look(uid ? 'Admire your certificates' : 'Look at what you have read'),
      freezer: look('Look in the freezer'),
      bicycle: look('Consider the bicycle'),
      mower: look('Consider the mower'),
      bin: look('Check the bin'),
      climate: look('See to the air in here'),
      doorbutton: () => [`${card('garage')}${open ? 'Close the garage door' : 'Open the garage door'}`, () => { swipe('garage'); game.do('setDoor', !open); sound.play(open ? 'close' : 'open', { volume: 0.7, rate: 0.6 }); app.done({ ok: true, text: '' }); }],
    }[kind]?.() ?? null;
  }

  // ---- Looking ----
  /** Which room somewhere indoors is in, so that nothing is reached through a wall. */
  function roomAt(x, z, y = 0) {
    if (levelOf(y)) return levelOf(y) === 2 ? 'attic' : roomUpstairs(x, z);
    if (z > 9.2) return z < 12.4 && x > 3.4 && x < 8.8 ? 'conservatory' : 'garden';
    if (z > 4.6) return x < 6.05 ? 'living' : 'kitchen';
    if (x < 4.8) return 'bedroom';
    if (x < 7.4) return 'hall';
    return z < 2.7 ? 'bathroom' : 'utility';
  }
  const inRoom = (t, room) => (t.userData.rooms ? t.userData.rooms.includes(room) : roomOf(t) === room);
  const indoorTargets = () => [...home.doors, ...home.attic.targets(), ...folk.map((p) => p.hit), ...kit.targets(), ...garden.targets(), ...lab.targets().filter((t) => t.userData.room), ...things.targets('house')];
  const roomOf = ({ userData: { kind, uid, room } }) => room ?? (kind === 'thing' ? (uid === 'le-awning' ? 'garden' : smartThings.get(uid).place) : kind === 'person' ? roomAt(SPOTS[uid][0], SPOTS[uid][2], SPOTS[uid][1]) : kind === 'frontdoor' ? 'hall' : 'utility');
  const ray = new T.Raycaster();
  ray.far = REACH;
  const middle = new T.Vector2(0, 0);
  const point = new T.Vector3();
  function find() {
    const outside = player.z > DOOR.z;
    const holding = Boolean(carried(game.state));
    const all = area === 'house' ? [...indoorTargets(), ...(catPlace === 'house' ? [catHit] : [])].filter((t) => !t.userData.hold || holding) : [...fixed, ...things.targets('garage'), ...(catPlace === 'garage' ? [catHit] : []), ...benchKit.targets(), ...lab.targets().filter((t) => !t.userData.room), ...[...parcels.values()].filter((p) => p.mesh.visible && p.where[0] !== 'c').map((p) => p.hit)]
      .filter((t) => !t.userData.absent && (!t.userData.hold || holding) && (t.userData.both || t.userData.outside === undefined || t.userData.outside === outside)
        && (t.userData.kind !== 'doorbutton' || !t.userData.both || door < 0.5));
    ray.setFromCamera(middle, camera);
    const shut = door < 0.5;
    const room = area === 'house' && roomAt(player.x - HOME_X, player.z, player.y);
    const reachable = (t) => { t.getWorldPosition(point); if (room) return inRoom(t, room); return !shut || t.userData.both || (point.z > DOOR.z) === outside; };
    // The shelf is around the boxes on it, so it comes last unless you have something to put there.
    const struck = ray.intersectObjects(all, false);
    if (!holding) struck.sort((a, b) => (a.object.userData.kind === 'storage') - (b.object.userData.kind === 'storage') || a.distance - b.distance);
    for (const { object } of struck) if (reachable(object) && offer(object)) return object;
    // Nothing dead ahead: take the nearest thing roughly in front, which helps on touch and keyboard.
    const facing = camera.getWorldDirection(new T.Vector3());
    let best = null;
    let bestScore = 0.93;
    for (const t of all) {
      if (t.userData.both || ['lab', 'gardendoor'].includes(t.userData.kind)) continue;
      t.getWorldPosition(point).sub(camera.position);
      const far = point.length();
      const score = point.normalize().dot(facing);
      if (far < REACH && score > bestScore && reachable(t) && offer(t)) { best = t; bestScore = score; }
    }
    return best;
  }

  /** more: the other thing you can do with it, usually to look closer. */
  function use(more = false) {
    if (!active || !looking) return;
    const [text, first, second] = offer(looking) ?? [];
    const go = more ? second : first;
    if (more && !go) return;
    if (go) go(); else if (text) app.toast(text, 'warn');
    refresh();
  }
  function drop() {
    const { state } = game;
    if (!active || !carried(state) || area === 'house') return;
    const reach = 0.75;
    let x = player.x - Math.sin(player.yaw) * reach;
    let z = player.z - Math.cos(player.yaw) * reach;
    if (colliders().some((b) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1)) { x = player.x; z = player.z; }
    const outside = z > DOOR.z;
    if (outside) z = Math.max(z, DOOR.z + 0.6);
    done(game.do('putDown', { outside, x, z }), 'parcel');
    refresh();
  }

  const colliders = () => (area === 'house' ? home.solids(player.y) : [...garage.colliders, ...(voltface.parked() ? [CAR_SOLID] : []), ...labColliders(game.state), ...(door < 0.85 ? [{ x0: -DOOR.half, x1: DOOR.half, z0: DOOR.z - 0.12, z1: DOOR.z + 0.05 }] : [])]);

  // ---- Pointing things out ----
  const whereIs = (t) => t?.getWorldPosition(new T.Vector3()) ?? null;
  const THROUGH = new T.Vector3(HOME_X + 11.8, 1.95, 3.75); // over the door between the house and the garage
  /** Where a place is, from jobTarget() or incidentPlace(). Anything through a wall is at the door between here and there. */
  function standing(at) {
    if (!at) return null;
    const match = (t) => t.userData.kind === at.kind && !t.userData.absent && (at.uid === undefined || t.userData.uid === at.uid);
    const indoors = [...kit.targets(), ...garden.targets(), ...lab.targets().filter((t) => t.userData.room)].find(match);
    if (area === 'house') return whereIs(indoors) ?? THROUGH.clone();
    const here = [...lab.targets().filter((t) => !t.userData.room), ...benchKit.targets(), ...fixed, ...[...parcels.values()].map((e) => e.hit)].filter(match);
    // Some things are in two places, such as the door button. The rack only matters to what goes in one.
    const choice = here.filter((t) => at.rack === undefined || Boolean(t.userData.rack) === at.rack);
    const near = (choice.length ? choice : here).map(whereIs).sort((a, b) => Math.hypot(a.x - player.x, a.z - player.z) - Math.hypot(b.x - player.x, b.z - player.z))[0];
    return near ?? (indoors ? whereIs(fixed.find((t) => t.userData.kind === 'housedoor')) : null);
  }
  const way = document.getElementById('way');
  const seen = new T.Vector3();
  /** When the arrow is out of sight, another at the edge of the screen says which way to turn. */
  function pointTheWay() {
    let side = '';
    if (arrow.visible && active && !show) {
      seen.copy(arrow.position).applyMatrix4(camera.matrixWorldInverse);
      const ahead = seen.z < 0;
      const across = ahead ? seen.x / -seen.z / (Math.tan((camera.fov * Math.PI) / 360) * camera.aspect) : Infinity;
      if (!ahead || Math.abs(across) > 0.97) side = seen.x < 0 ? 'left' : 'right';
    }
    if (way.dataset.side === side) return;
    way.dataset.side = side;
    way.hidden = !side;
  }

  // ---- Keeping up with the game ----
  let latest = null;
  function sync(d) {
    const { state } = game;
    const first = run !== state;
    run = state;
    latest = d;
    if (first) { actedAt = state.acted.n; if (!show) comeIn(); for (const [, e] of parcels) e.mesh.removeFromParent(); parcels.clear(); door = state.doorOpen ? 1 : 0; vanAt = null; garage.van.position.x = -90; }
    if (lab.sync(state, d)) shadowsStale = true;
    syncParcels(state, first);
    garage.setPower(!d.power.on ? 0 : d.power.onBattery ? 0.5 : 1);
    const inHand = driverNow(state)?.id ?? '';
    const rest = Object.keys(state.driver.have).filter((id) => id !== inHand || state.driver.have[id] > 1);
    if (`${inHand}|${rest}` !== driverShown) {
      driverShown = `${inHand}|${rest}`;
      spares.clear();
      rest.forEach((id, i) => {
        // Handle up, leaning on the rim.
        const lean = new T.Group();
        const turn = (i / Math.max(1, rest.length)) * Math.PI * 2;
        const o = driverMesh(id);
        o.rotation.x = -Math.PI / 2;
        lean.add(o);
        lean.position.set(Math.cos(turn) * 0.02, 0.115, Math.sin(turn) * 0.02);
        lean.rotation.set(Math.sin(turn) * 0.22, 0, -Math.cos(turn) * 0.22);
        spares.add(lean);
      });
      driverSpot.clear();
      if (inHand) driverSpot.add(driverMesh(inHand));
      shadowsStale = true;
    }
    if (spaghettron.sync(state)) shadowsStale = true;
    if (voltface.sync(state, d)) shadowsStale = true;
    if (garage.setGate(hasCar(state))) shadowsStale = true;
    if (home.attic.sync(state)) { home.relight(); shadowsStale = true; }
    for (const hit of bought) hit.userData.absent = !state.upgrades.includes(hit.userData.uid);
    if (garage.setEmpties(state.upgrades.includes('crashcart'))) shadowsStale = true;
    const printing = state.upgrades.includes('printer');
    if (garage.setPrinterBench(printing)) {
      shadowsStale = true;
      secondBench.userData.absent = !printing;
      const at = printing ? BICYCLE.outside : BICYCLE.inside;
      const bike = fixed.find((t) => t.userData.kind === 'bicycle');
      bike.position.set(at.x, bike.position.y, at.z);
      bike.userData.outside = printing;
    }
    if (weather.sync(state.hour, d.weather)) shadowsStale = true;
    if (things.sync(state, (id) => answers(state, d, id), d.power.grid)) shadowsStale = true;
    for (const k of [kit, benchKit, garden]) if (k.sync(state, d)) shadowsStale = true;
    if (air.sync(state, d)) shadowsStale = true;
    acted(state);
    const size = routerSize(state);
    const mount = routerMount(state);
    const mountedAt = mount ? `${mount.x}:${mount.y}:${mount.z}` : '';
    if (size !== routerIs || mountedAt !== routerMountedAt) {
      routerIs = size;
      routerMountedAt = mountedAt;
      garage.setRouter(size, mount);
      const hit = fixed.find((t) => t.userData.kind === 'router');
      if (mount) hit.position.set(mount.x, mount.y + 0.09, mount.z + 0.02);
      else hit.position.set(-1.12, 2.36, 0.18);
      hit.scale.set([1, 1.25, 1.75][size], mount ? 0.74 : [1, 1.25, 1.85][size], 1.15);
      shadowsStale = true;
    }
    placeCat(state);
    garage.setRadio(game.settings.radio && d.power.on, STATIONS.findIndex((x) => x.id === game.settings.station) / (STATIONS.length - 1));
    light();
    if (home.setPrints(state.upgrades)) shadowsStale = true;
    garage.setBag(state.recycling.bag / BALANCE.cardboard.bag);
    framePhoto(state.character);
    garage.flask.visible = !state.upgrades.includes('kettle');
    garage.kettle.visible = !garage.flask.visible;
    const load = hands ? (isHeavy(hands) ? 0.55 : 0.85) : 1;
    player.speed = hands ? Math.min(1, load * d.mods.carryMul) : 1;
    // A warning over each thing that needs you.
    const spots = undecided(state).map((inc) => standing(incidentPlace(inc))).filter(Boolean);
    while (markers.length < spots.length) {
      const m = new T.Sprite(new T.SpriteMaterial({ map: WARNING, depthTest: false, sizeAttenuation: false, toneMapped: false }));
      m.scale.setScalar(0.055);
      scene.add(m);
      markers.push(m);
    }
    // And an arrow over whatever the tutorial is talking about, or else over the next job.
    const wanted = app.guideTarget();
    const taught = app.guiding();
    const goal = taught ? (!wanted || area !== 'garage' ? null : whereIs((wanted === 'parcel' ? [...parcels.values()].filter((e) => e.mesh.visible && !e.where.startsWith('carried') && !e.where.startsWith('bench') && game.state.parcels.find((p) => p.uid === e.hit.userData.uid)?.kind === 'hw').map((e) => e.hit) : wanted === 'lab' ? lab.targets() : fixed).find((t) => wanted === 'parcel' || t.userData.kind === wanted || (wanted === 'lab' && t.userData.kind === 'device'))))
      : game.settings.jobArrow && !app.atTitle() ? standing(jobTarget(state)) : null;
    arrow.visible = Boolean(goal);
    // Over a yellow sign, rather than on top of it.
    arrow.center.y = goal && spots.some((p) => p.distanceTo(goal) < 0.3) ? -0.2 : 0.5;
    if (goal) arrow.position.copy(goal).add(new T.Vector3(0, 0.34, 0));
    markers.forEach((m, i) => { m.visible = Boolean(spots[i]); if (spots[i]) m.position.copy(spots[i]).add(new T.Vector3(0, 0.24, 0.1)); });
  }
  let routerIs = -1;
  let routerMountedAt = '';
  const refresh = () => app.draw();

  function resize() {
    const w = Math.max(1, innerWidth);
    const h = Math.max(1, innerHeight);
    renderer.setPixelRatio(Math.max(0.4, (Math.min(devicePixelRatio, 2) * graphics.resolution) / 100));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = graphics.fov + (w < h ? 12 : 0);
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  /** Takes effect at once, except smooth edges, which the browser fixes when the page loads. */
  function setGraphics(next) {
    const { shadows, textures } = graphics;
    graphics = next;
    renderer.toneMappingExposure = 0.72 * next.brightness;
    resize();
    if (next.shadows !== shadows || !next.ready) {
      const size = SHADOW_SIZE[next.shadows];
      for (const [light, share] of [[garage.sun, 1], [garage.lamps[0].light, 0.5]]) {
        light.castShadow = Boolean(size);
        if (size) light.shadow.mapSize.setScalar(size * share);
        light.shadow.map?.dispose();
        light.shadow.map = null;
      }
      shadowsStale = true;
    }
    if (next.textures !== textures || !next.ready) {
      sharpness.level = Math.min(next.textures, renderer.capabilities.getMaxAnisotropy());
      scene.traverse((o) => { for (const m of [o.material].flat()) for (const map of [m?.map, m?.bumpMap]) if (map && map.anisotropy !== sharpness.level) { map.anisotropy = sharpness.level; map.needsUpdate = true; } });
    }
    next.ready = true;
  }
  setGraphics(graphics);
  /** What is doing the drawing, for the Graphics menu. */
  function info() {
    const gl = renderer.getContext();
    const more = gl.getExtension('WEBGL_debug_renderer_info');
    const size = renderer.getDrawingBufferSize(new T.Vector2());
    return [
      ['Drawn with', `WebGL ${gl.getParameter(gl.VERSION).match(/\d+(\.\d+)?/)?.[0] ?? '2.0'}`],
      ['Graphics card', String(more ? gl.getParameter(more.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).slice(0, 90)],
      ['Picture size', `${size.x} by ${size.y}`],
      ['Smooth edges', gl.getContextAttributes().antialias ? `On, ${gl.getParameter(gl.SAMPLES)} samples` : 'Off'],
      ['Triangles', renderer.info.render.triangles.toLocaleString('en-GB')],
    ];
  }

  /** Darkens the edges of the picture, for people whose stomach disagrees with their eyes. */
  const edges = document.getElementById('edges');
  let dark = 0;
  let faced = player.yaw; // at the last picture: the mouse turns you between them
  function shade(to) {
    if (to === dark) return;
    dark = to;
    edges.style.opacity = to.toFixed(3);
  }

  /** One picture. dt in seconds. */
  /** How bright each room is. A corridor with a motion sensor waits in the gloom until somebody walks along it, unless its switch is smart and on. */
  function light() {
    const { state } = game;
    const lamp = (id, dim = 1) => [things.lit(id) || state.smart[id] === undefined ? dim : 0.12];
    const sensed = (ids, otherwise) => { const mine = ids.filter((id) => things.lit(id)); return mine.length ? [mine.some((id) => things.sees(id)) ? 1 : 0.3] : otherwise; };
    const hall = things.lit('light-switch') ? [1] : sensed(['pir-hall', 'pir-stairs'], lamp('light-switch'));
    home.setLamps(latest?.power.grid ? 1 : 0, { hall, landing: sensed(['pir-landing'], [1]), kitchen: lamp('light-dimmer', state.smart['light-dimmer'] === undefined ? 1 : 0.6), bedroom: state.smart['light-strip'] !== undefined && things.lit('light-strip') ? [0.9, '#c9a0ff'] : [1] });
  }
  /** Whoever walks along the corridors sets off the sensors. moved: how far, this frame. */
  function sense(moved, now) {
    const level = levelOf(player.y);
    const { fresh, gone } = things.watch(area === 'house' && moved > 0.0005 && level < 2 ? { x: player.x - HOME_X, z: player.z, upstairs: level === 1 } : null, now);
    if (fresh.length) sound.gadget('relay', { near: true, on: true });
    if (fresh.length || gone) light();
  }

  // The automatic garage door. It shuts only what it opened, so a door you left up on purpose stays up.
  const doorEye = { near: false, until: 0, opened: false };
  const byDoor = ({ x, z }) => Math.abs(x) < 2.6 && z > DOOR.z - 1.8 && z < DOOR.z + 2.6;
  function watchDoor(now) {
    const { state } = game;
    const near = area === 'garage' && byDoor(player);
    const arrived = near && !doorEye.near;
    doorEye.near = near;
    if (near || [...game.together.others.values()].some(byDoor)) doorEye.until = now + 3500;
    if (!state.doorOpen) doorEye.opened = false;
    const want = arrived && !state.doorOpen ? true : doorEye.opened && now > doorEye.until ? false : null;
    if (want === null || !things.lit('sec-autodoor')) return;
    doorEye.opened = false;
    if (!game.do('autoDoor', want).ok) return;
    doorEye.opened = want;
    sound.play(want ? 'open' : 'close', { volume: area === 'garage' ? 0.7 : 0.25, rate: 0.6 });
    app.done({ ok: true, text: '' });
  }

  function frame(dt, now) {
    player.sensitivity = game.settings.lookSpeed;
    const motion = motionNow(game.settings);
    const { x, z } = player;
    player.update(dt, colliders(), active, motion, ground);
    shade(motion.edges && !show ? edgesAfter(dark, Math.hypot(player.x - x, player.z - z), player.yaw - faced, dt) : 0);
    faced = player.yaw;
    sense(Math.hypot(player.x - x, player.z - z), now);
    if (active && !show) watchDoor(now);
    home.setStorey(area === 'house' ? levelOf(player.y) : 0);
    if (voltface.show(!show)) shadowsStale = true;
    spaghettron.animate(still() || game.paused ? null : now / 1000);
    home.attic.animate(still() ? 0 : now / 1000);
    const ajar = game.state.gardenDoor ? 1 : 0;
    if (gardenDoor !== ajar) { gardenDoor = still() ? ajar : Math.abs(ajar - gardenDoor) < dt / 0.7 ? ajar : gardenDoor + Math.sign(ajar - gardenDoor) * (dt / 0.7); home.setGardenDoor(gardenDoor); shadowsStale = true; }
    if (show) { aimShowcase(now); people[showing].moves.update(still() ? 0 : dt); if (show === 'character') shadowsStale = true; }
    const goal = show || game.state.doorOpen ? 1 : 0;
    if (door !== goal) {
      door = still() ? goal : Math.abs(goal - door) < dt / 1.6 ? goal : door + Math.sign(goal - door) * (dt / 1.6);
      shadowsStale = true;
    }
    garage.setDoor(door);
    if (home.swingDoors(game.state.doors, dt, still())) shadowsStale = true;
    if (things.settle(dt, still())) shadowsStale = true;
    sights.frame(dt);
    air.animate(now / 1000, dt, still());
    moveCat(dt);
    moveVan(dt);
    if (latest && [...parcels.values()].some((p) => p.late)) syncParcels(game.state, false);
    lab.animate(now / 1000, !still());
    weather.animate(now / 1000, area, !still());
    if (!still()) { things.animate(now / 1000, area); garden.animate(now / 1000); }
    if (area === 'house') { aimSun(); if (!still()) for (const { moves } of folk) moves.update(dt); }
    others.frame(dt, still(), area);
    const found = active && !show ? find() : null;
    if (looking && looking !== found) looking.userData.edges.visible = false;
    looking = found;
    if (looking) looking.userData.edges.visible = !looking.userData.both;
    if (shadowsStale) { renderer.shadowMap.needsUpdate = true; shadowsStale = false; }
    renderer.render(scene, camera);
    pointTheWay();
    return looking ? offer(looking) : null;
  }

  return {
    frame, sync, showcase, setGraphics, info, use, drop, sound, player, renderer,
    setActive(on) { active = on; if (!on) player.unlock(); },
    sights, lock: () => player.lock(),
    /** For tests and for the title screen: stand somewhere, facing somewhere. */
    comeIn,
    stand(x, z, yaw, pitch = -0.1, where = 'garage', y = 0) { go(where); Object.assign(player, { x: x + (where === 'house' ? HOME_X : 0), y, z, yaw, pitch }); },
    /** How close the lab is, 1 beside it, and whether there is a wall in the way. */
    hearing: () => (show || area === 'house' ? { near: levelOf(player.y) ? 0.1 : 0.5, wall: true } : { near: 1 - Math.min(1, Math.max(0, Math.hypot(player.x + 0.3, player.z - 0.6) - 1) / 12), wall: player.z > DOOR.z && door < 0.4 }),
    generatorHearing: () => ({
      near: 1 - Math.min(1, Math.max(0, Math.hypot(player.x + 2.95, player.z - 8.85) - 1) / 12),
      wall: area === 'house' || (player.z <= DOOR.z && door < 0.4),
    }),
    climb, inAttic,
    room: () => (area === 'house' ? roomAt(player.x - HOME_X, player.z, player.y) : 'garage'),
    area: () => area,
    target: () => looking?.userData ?? null,
    solids: colliders,
    everything: () => ({ house: indoorTargets(), garage: [...fixed.filter((t) => !t.userData.absent), ...things.targets('garage'), ...benchKit.targets(), ...lab.targets()] }),
    status: (uid) => deviceStatus(game.state, latest, game.state.hw.find((h) => h.uid === uid)),
  };
}
