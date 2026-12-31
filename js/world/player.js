// Walking and looking: keyboard, mouse and touch, all turned into the same few numbers.
import * as T from '../vendor/three.module.min.js';

const EYE = 1.62;
const RADIUS = 0.24;
const KEYS = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', KeyD: 'right', ArrowLeft: 'turnLeft', ArrowRight: 'turnRight', ShiftLeft: 'run', ShiftRight: 'run', PageUp: 'lookUp', PageDown: 'lookDown' };

export function createPlayer(camera, view, { onUnlock, isActive, onStep }) {
  const held = new Set();
  const stick = { x: 0, y: 0, id: null, from: null };
  const drag = { id: null, x: 0, y: 0 };
  const player = { x: 0.4, y: 0, z: 4.2, yaw: 0.35, pitch: -0.12, speed: 1, sensitivity: 1, locked: false, moving: false, pad: null };
  let stride = 0;
  let expectUnlock = false;
  let wanted = false; // the mouse was refused: browsers do that straight after Escape, until something else is pressed
  let settling = false; // taking hold of the mouse can report one enormous movement that nobody made

  const look = (dx, dy, scale = 0.0022) => {
    player.yaw -= dx * scale * player.sensitivity;
    player.pitch = T.MathUtils.clamp(player.pitch - dy * scale * player.sensitivity, -1.4, 1.35);
  };
  const lock = async () => {
    if (player.locked || !view.requestPointerLock || matchMedia('(pointer: coarse)').matches) return;
    try { await view.requestPointerLock(); wanted = false; if (!isActive()) unlock(); } catch { wanted = true; /* Refused: dragging still turns the view. */ }
  };
  const unlock = () => { held.clear(); wanted = false; if (document.pointerLockElement) { expectUnlock = true; document.exitPointerLock(); } };

  document.addEventListener('pointerlockchange', () => {
    player.locked = document.pointerLockElement === view;
    settling = player.locked;
    if (!player.locked) { held.clear(); if (!expectUnlock && isActive()) onUnlock(); }
    expectUnlock = false;
  });
  document.addEventListener('mousemove', (e) => {
    if (!player.locked) return;
    if (settling) { settling = false; return; }
    if (isActive()) look(e.movementX, e.movementY);
  });
  view.addEventListener('pointerdown', (e) => {
    if (!isActive()) return;
    if (e.pointerType === 'mouse') lock();
    if (e.pointerType !== 'mouse' && e.clientX < innerWidth * 0.4 && stick.id === null) Object.assign(stick, { id: e.pointerId, from: [e.clientX, e.clientY] });
    else if (drag.id === null) Object.assign(drag, { id: e.pointerId, x: e.clientX, y: e.clientY });
    if (e.pointerType !== 'mouse') view.setPointerCapture(e.pointerId);
  });
  view.addEventListener('pointermove', (e) => {
    if (e.pointerId === stick.id) {
      const reach = 55;
      stick.x = T.MathUtils.clamp((e.clientX - stick.from[0]) / reach, -1, 1);
      stick.y = T.MathUtils.clamp((e.clientY - stick.from[1]) / reach, -1, 1);
    } else if (e.pointerId === drag.id && !player.locked && isActive()) {
      look(e.clientX - drag.x, e.clientY - drag.y, 0.005);
      Object.assign(drag, { x: e.clientX, y: e.clientY });
    }
  });
  const release = (e) => {
    if (e.pointerId === stick.id) Object.assign(stick, { id: null, x: 0, y: 0 });
    if (e.pointerId === drag.id) drag.id = null;
  };
  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);
  addEventListener('keydown', (e) => {
    if (!KEYS[e.code] || !isActive() || e.ctrlKey || e.metaKey || e.altKey) return;
    held.add(KEYS[e.code]);
    if (wanted && !e.repeat) lock();
    e.preventDefault();
  });
  addEventListener('keyup', (e) => held.delete(KEYS[e.code]));
  addEventListener('blur', () => held.clear());

  const hits = (x, z, boxes) => boxes.some((b) => x > b.x0 - RADIUS && x < b.x1 + RADIUS && z > b.z0 - RADIUS && z < b.z1 + RADIUS);

  /** Moves the player on by dt seconds, sliding along anything solid. bob and gentle: see motion.js. floor(x, z, y): how high the ground is, for somebody whose feet are at y. */
  function update(dt, boxes, active, { bob, gentle }, floor) {
    const swing = gentle ? 0.6 : 1; // how fast keys and sticks turn you. The mouse goes as fast as you do
    const on = (k) => (active && held.has(k) ? 1 : 0);
    player.yaw += (on('turnLeft') - on('turnRight')) * dt * 2.1 * swing;
    player.pitch = T.MathUtils.clamp(player.pitch + (on('lookUp') - on('lookDown')) * dt * 1.4 * swing, -1.4, 1.35);
    const pad = active ? player.pad : null; // see ui/gamepad.js
    if (pad) {
      player.yaw -= pad.turn * dt * 2.7 * swing;
      player.pitch = T.MathUtils.clamp(player.pitch - pad.tilt * dt * 1.9 * swing, -1.4, 1.35);
    }
    let side = on('right') - on('left') + (active ? stick.x : 0) + (pad?.x ?? 0);
    let ahead = on('up') - on('down') - (active ? stick.y : 0) - (pad?.y ?? 0);
    const size = Math.hypot(side, ahead);
    if (size > 1) { side /= size; ahead /= size; }
    player.moving = size > 0.1;
    const pace = 2.9 * player.speed * (on('run') || pad?.run ? (gentle ? 1.2 : 1.6) : 1) * dt;
    const dx = (side * Math.cos(player.yaw) - ahead * Math.sin(player.yaw)) * pace;
    const dz = (-side * Math.sin(player.yaw) - ahead * Math.cos(player.yaw)) * pace;
    const stuck = hits(player.x, player.z, boxes); // furniture can arrive where you are standing
    if (stuck || !hits(player.x + dx, player.z, boxes)) player.x += dx;
    if (stuck || !hits(player.x, player.z + dz, boxes)) player.z += dz;
    player.y = floor(player.x, player.z, player.y);
    if (player.moving) {
      const before = Math.floor(stride);
      stride += pace / 0.72;
      if (Math.floor(stride) !== before) onStep();
    }
    camera.position.set(player.x, player.y + EYE + (bob && player.moving ? Math.abs(Math.sin(stride * Math.PI)) * 0.022 : 0), player.z);
    camera.position.y = Math.min(camera.position.y, player.roof?.(player.z, player.y) ?? Infinity); // you duck without being asked
    camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ');
  }
  return Object.assign(player, { update, lock, unlock });
}
