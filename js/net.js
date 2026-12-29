// Playing together. One lab, several people in it. Patch passes the messages on.
// The room's host runs the clock and sends the state to everyone. The rest send what they do, by name, and see it at once.
// The lab belongs to whoever opened it: only they save it, whoever's computer is running the clock at the time.
import { importSave } from './engine/save.js';
import { perform } from './engine/ops.js';
import { actAs, letGo, setHands } from './engine/parcels.js';

const PIECE = 12000; // characters in a message. Patch takes 16 KB
const POSE_EVERY = 50;
const MAX = 4;
const words = (error) => ({
  room_not_found: 'There is no lab with that code. Codes have six letters and numbers.', bad_code: 'That does not look like a code. Codes have six letters and numbers.', room_full: 'That garage is full. Four people is the limit, and one of them has to stand sideways.',
  room_needs_update: 'One of you has an older version of the game. Reload the page, both of you.', room_unreachable: 'Patch could not reach that garage. Try again in a minute.',
  run_required: 'Start or continue a lab before looking for a group.', too_big: 'The lab state was too large to send. Try again with a smaller lab.', too_fast: 'Patch is receiving updates too quickly. Wait a moment and try again.',
}[error?.code] ?? 'Patch would not open the door. Try again in a minute.');

async function through(bytes, stream) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer()); }
export async function pack(text) {
  const bytes = await through(new TextEncoder().encode(text), new CompressionStream('deflate-raw'));
  let out = '';
  for (let i = 0; i < bytes.length; i += 8192) out += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(out);
}
export const unpack = async (text) => new TextDecoder().decode(await through(Uint8Array.from(atob(text), (c) => c.charCodeAt(0)), new DecompressionStream('deflate-raw')));

/** patch: returns window.patch, if there is one. tell(text, kind): shows a message. changed(): something on the Together page is different. arrived(first): a newer state is in. */
export function createTogether({ patch, game, tell, changed, arrived }) {
  const info = { on: false, busy: false, code: '', owner: false, host: false, players: [], ownerId: null, trouble: '' };
  const others = new Map(); // id -> { id, name, look, x, z, yaw, moving, seen }
  let room = null;
  let sent = { at: 0, hour: -1, dirty: false, n: 0 };
  let mine = 0; // the last thing I did, by number
  let waiting = { since: 0 }; // for the host to have seen it
  const heard = new Map(); // id -> the last thing the host has done for them
  let pieces = { n: -1, parts: [] };
  let newest = -1;
  let working = Promise.resolve();
  let lastPose = 0;
  let had = false; // whether I have been sent a state yet
  let ran = false; // whether the clock was mine a moment ago
  let goingHome = false; // a visitor on the way out, whose own save must not be written over by the lab they are leaving

  const available = () => Boolean(patch()?.rooms && (patch().has?.('rooms') ?? true));
  const hands = (id) => (id === info.ownerId ? '' : id);
  const look = () => ({ t: 'hi', look: game.settings.character || game.state.character || '' });
  const following = () => info.on && !info.host;
  function refresh() {
    if (!room) return;
    info.host = room.isHost;
    info.players = room.players.map((p) => ({ id: p.id, name: p.name, me: p.id === room.me.id, owner: p.id === info.ownerId, host: p.id === room.host }));
    for (const p of room.players) if (p.id !== room.me.id) others.set(p.id, { look: '', x: 0, y: 0, z: 0, yaw: 0, moving: false, seen: false, ...others.get(p.id), id: p.id, name: p.name });
    for (const id of others.keys()) if (!room.players.some((p) => p.id === id)) others.delete(id);
    changed();
  }
  function failed(error) { info.trouble = words(error); changed(); }
  function send(message, to) { try { room?.send(message, to ? { to } : undefined); } catch (error) { failed(error); } }

  /** The host's: tells everyone how things stand. */
  function broadcast(to) {
    if (!info.on || !info.host) return;
    const n = ++sent.n;
    Object.assign(sent, { at: performance.now(), hour: game.state.hour, dirty: false });
    const text = JSON.stringify(game.state);
    const extra = { paused: game.paused, speed: game.speed, heard: Object.fromEntries(heard) };
    working = working.then(async () => {
      const packed = await pack(text);
      const of = Math.ceil(packed.length / PIECE);
      for (let i = 0; i < of; i++) send({ t: 'state', n, i, of, part: packed.slice(i * PIECE, (i + 1) * PIECE), ...(i ? {} : extra) }, to);
    }).catch(failed);
  }
  async function receive(message, from) {
    if (from !== room.host || info.host || !Number.isInteger(message.of) || message.of > 40) return;
    if (message.n !== pieces.n || pieces.from !== from) pieces = { n: message.n, from, parts: [], extra: null };
    pieces.parts[message.i] = String(message.part);
    if (message.i === 0) pieces.extra = message;
    if (pieces.parts.filter(Boolean).length < message.of) return;
    const { parts, extra, n } = pieces;
    const state = importSave(await unpack(parts.join('')));
    if (!room || info.host || (newest.from === from && n <= newest.n)) return;
    // An answer from before the last thing I did would undo it for a moment. Wait for the next one.
    if ((extra.heard?.[room.me.id] ?? 0) < mine && performance.now() - waiting.since < 3000) return;
    newest = { from, n };
    game.state = state;
    game.paused = extra.paused === true;
    game.speed = [1, 2, 4].includes(extra.speed) ? extra.speed : 1;
    const first = !had;
    had = true;
    arrived(first);
  }
  function listen() {
    room.on('message', (m, from) => {
      if (!m || typeof m !== 'object') return;
      if (m.t === 'state') receive(m, from).catch(failed);
      else if (m.t === 'hi') { const p = others.get(from); if (p) { p.look = String(m.look ?? '').slice(0, 30); if (m.ask) send(look(), from); changed(); } }
      else if (m.t === 'do' && info.host) {
        let result = { ok: false };
        try { result = perform(game.state, m.name, m.args, hands(from)); } catch { /* Refused, and the next state puts them right. */ }
        heard.set(from, Number(m.n) || 0);
        if (result.ok) game.changed();
        broadcast();
        changed();
      } else if (m.t === 'pace' && info.host) { game.paused = m.paused === true; if ([1, 2, 4].includes(m.speed)) game.speed = m.speed; heard.set(from, Number(m.n) || 0); broadcast(); arrived(false); }
    });
    room.on('stream', (bytes, from) => {
      const p = others.get(from);
      if (!p || bytes.byteLength < 20) return;
      const [x, z, yaw, flags, y] = new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + 20));
      if ([x, z, yaw, y].every(Number.isFinite)) Object.assign(p, { x, y, z, yaw, moving: flags > 0.5, seen: true });
    });
    room.on('join', (p) => { refresh(); tell(`${p.name} has come round.`, 'good'); if (info.host) broadcast(p.id); });
    room.on('leave', (p) => {
      others.delete(p.id);
      heard.delete(p.id);
      refresh();
      takeOver();
      tell(p.id === info.ownerId ? `${p.name} has gone, and it is their lab. Carry on, but nothing is being saved.` : `${p.name} has gone home.`, 'info');
    });
    room.on('player', refresh);
    room.on('data', () => { info.ownerId = room.data?.owner ?? info.ownerId; refresh(); });
    room.on('host', () => { refresh(); mine = 0; takeOver(); });
    room.on('error', failed);
    room.on('close', ({ code, message } = {}) => { if (!room || code === 'left') return; finish(message || 'The connection to the others was lost.'); });
  }
  /** After anybody comes or goes: whoever has the clock tidies up, and says so if they did not have it before. */
  function takeOver() {
    const mineNow = info.host;
    if (mineNow && letGo(game.state, room.players.map((x) => hands(x.id)))) { sent.dirty = true; changed(); }
    if (mineNow && !ran) { if (room.players.length > 1) tell('Your computer is running the clock now.', 'info'); broadcast(); }
    ran = mineNow;
  }
  function enter(joined, owner) {
    room = joined;
    Object.assign(info, { on: true, busy: false, code: room.code, owner, ownerId: owner ? room.me.id : room.data?.owner ?? null, trouble: '' });
    others.clear();
    heard.clear();
    Object.assign(sent, { at: 0, dirty: true });
    mine = 0;
    newest = -1;
    had = owner && room.isHost;
    setHands(hands(room.me.id));
    listen();
    refresh();
    ran = info.host;
    send({ ...look(), ask: true });
  }
  /** The others have gone, or I have. The owner keeps playing. A visitor's own lab is where they left it. */
  function finish(why) {
    const visiting = info.on && !info.owner;
    if (visiting) goingHome = true;
    room = null;
    Object.assign(info, { on: false, busy: false, host: false, owner: false, players: [], code: '', ownerId: null });
    others.clear();
    setHands('');
    if (visiting) { location.reload(); return; }
    letGo(game.state, ['']);
    game.changed();
    if (why) tell(why, 'warn');
    changed();
  }
  async function attempt(job) {
    if (info.on || info.busy) return;
    if (!available()) { info.trouble = 'Playing together works when the game is played on Patch.'; changed(); return; }
    Object.assign(info, { busy: true, trouble: '' });
    changed();
    try { await job(); } catch (error) { info.trouble = words(error); }
    info.busy = false;
    changed();
  }
  const nick = () => { const name = game.settings.player?.trim(); return name ? { name } : {}; };

  return {
    info, others, available, following,
    /** Somebody else's lab: nothing here is mine to save. */
    visiting: () => goingHome || (info.on && !info.owner),
    open: () => attempt(async () => {
      const made = await patch().rooms.create({ max: MAX, keep: 30, ...nick() });
      made.setData({ owner: made.me.id });
      enter(made, true);
      await invite();
    }),
    join: (code) => attempt(async () => {
      const joined = await patch().rooms.join(String(code).trim().toUpperCase(), nick());
      const owner = joined.data?.owner === joined.me.id;
      if (!owner && joined.isHost) { joined.leave(); throw Object.assign(new Error('empty'), { code: 'room_not_found' }); }
      if (!owner && game.hasRun) game.changed(); // put my own away safely first
      enter(joined, owner);
    }),
    quickMatch: () => attempt(async () => {
      if (!game.hasRun) throw Object.assign(new Error('run_required'), { code: 'run_required' });
      const matched = await patch().rooms.quickMatch({ max: MAX, keep: 30, ...nick() });
      let owner = matched.data?.owner === matched.me.id;
      if (!matched.data?.owner && matched.isHost) {
        matched.setData({ owner: matched.me.id });
        owner = true;
      } else if (!matched.data?.owner) {
        matched.leave();
        throw Object.assign(new Error('empty'), { code: 'room_not_found' });
      }
      if (!owner) game.changed();
      enter(matched, owner);
    }),
    invite,
    leave() { const was = room; if (!was) return; const visiting = !info.owner; room = null; try { was.leave(); } catch { /* Gone already. */ } room = visiting ? was : null; finish('You closed the door. The lab is yours again.'); },
    /** Does something to the lab: here, and wherever the clock is. */
    act(name, args) {
      const result = info.on ? perform(game.state, name, args, hands(room.me.id)) : perform(game.state, name, args);
      if (!info.on || !result.ok) return result;
      this.tell(name, args);
      return result;
    },
    pace() {
      if (!info.on) return;
      if (info.host) broadcast();
      else { waiting.since = performance.now(); send({ t: 'pace', paused: game.paused, speed: game.speed, n: ++mine }); }
    },
    /** Every frame. me: { x, z, yaw, moving }, or null when not walking about. */
    frame(now, me) {
      if (!info.on) return;
      if (info.host && room.players.length > 1) {
        const every = game.speed > 1 ? 500 : 1000;
        if ((sent.dirty && now - sent.at > 120) || (sent.hour !== game.state.hour && now - sent.at > every)) broadcast();
      }
      if (me && now - lastPose > POSE_EVERY) {
        lastPose = now;
        try { room.stream(new Uint8Array(new Float32Array([me.x, me.z, me.yaw, me.moving ? 1 : 0, me.y ?? 0]).buffer)); } catch (error) { failed(error); }
      }
    },
    /** Something already done here, which the others have not heard about. */
    tell(name, args) {
      if (info.host) sent.dirty = true;
      else if (info.on) { waiting.since = performance.now(); send({ t: 'do', name, args, n: ++mine }); }
    },
    asMe: (fn) => actAs(info.on ? hands(room.me.id) : '', fn),
  };
  async function invite() {
    try { const { copied, link } = await room.invite(); info.link = link; tell(copied ? 'Invite link copied. Send it to somebody patient.' : `Send them this: ${link}`, 'good'); } catch { tell(`Tell them the code: ${info.code}`, 'info'); }
    changed();
  }
}
