// Text messages across the village, with no internet and no electricity bill. There are four other people on it.
import { CHATTER, OUTAGE, VILLAGE } from '../data/air.js';
import { BALANCE } from '../data/balance.js';
import { hardware, incidents } from './content.js';
import { clamp, log } from './state.js';
import { chance, pick, random } from './rng.js';
import { parcelName } from './parcels.js';
import { weatherAt } from './weather.js';

const M = BALANCE.mesh;
const by = new Map(VILLAGE.map((x) => [x.id, x]));
export const villagerOf = (id) => by.get(id) ?? null;
/** who: how each of them is with you: { warm, hiAt, askAt, helped }. msgs: { hour, from, text }, from '' for you. due: replies on their way. */
export const newMesh = () => ({ who: Object.fromEntries(VILLAGE.map((x) => [x.id, { warm: 0, hiAt: -999, askAt: -999, helped: 0 }])), msgs: [], due: [], nextAt: 0, dark: false });

/** It has its own small solar panel, so nothing in the garage can stop it. */
export const meshNode = (state) => state.hw.find((x) => x.status !== 'failed' && hardware.get(x.id).tags.includes('lora')) ?? null;
const post = (state, from, text) => { state.mesh.msgs.push({ hour: state.hour, from, text }); if (state.mesh.msgs.length > 40) state.mesh.msgs.shift(); };
/** Bad weather sits on the hill, and the hill is where Keith is. */
const lost = (state) => weatherAt(state) === 'storm' && chance(state, M.lost);

export function whyNotSay(state, id) {
  if (!meshNode(state)) return 'Needs the LoRa radio, on its pole';
  const who = state.mesh.who[id];
  if (!who || !by.has(id)) return 'Nobody by that name';
  if (state.mesh.due.some((x) => x.from === id)) return 'Waiting for an answer';
  const left = who.hiAt + M.again - state.hour;
  return left > 0 ? `You only just spoke. Give it ${left} ${left === 1 ? 'hour' : 'hours'}` : null;
}
export function meshSay(state, id) {
  const why = whyNotSay(state, id);
  if (why) return { ok: false, text: why };
  const who = state.mesh.who[id];
  who.hiAt = state.hour;
  post(state, '', `${by.get(id).name}, are you there?`);
  if (lost(state)) { post(state, '', '(not delivered: it is raining sideways on the hill)'); return { ok: true, text: 'It did not get through. There is a storm sitting on the hill.' }; }
  who.warm = Math.min(M.mostWarm, who.warm + 1);
  state.sanity = clamp(state.sanity + 0.6);
  state.mesh.due.push({ at: state.hour + 1 + Math.floor(random(state) * 4), from: id, kind: 'hi' });
  return { ok: true, text: `Sent, one letter at a time. ${by.get(id).name} will answer when ${id === 'boat' ? 'the boat is the right side of the lock' : 'they see it'}.` };
}

const inPost = (state) => state.parcels.filter((p) => p.where === 'transit' && p.at > state.hour + M.post).sort((a, b) => a.at - b.at)[0] ?? null;
const STREET = ['street-duct', 'green-cabinet'];
const hole = (state) => state.active.find((i) => !i.buried && incidents.get(i.id).impact?.routes?.some((r) => STREET.includes(r)) && (i.fixUntil === null || i.fixUntil > state.hour + M.repair)) ?? null;
const holes = (state) => STREET.filter((r) => (state.routesOut[r] ?? 0) > state.hour + M.repair);
/** Whether there is anything for each of them to do. */
const NOTHING = {
  maureen: (state) => (inPost(state) ? null : 'There is nothing in the post that would be quicker'),
  keith: (state) => (hole(state) || holes(state).length ? null : 'There is no hole for him to look at'),
};
export function whyNotAsk(state, id) {
  if (!meshNode(state)) return 'Needs the LoRa radio, on its pole';
  const who = state.mesh.who[id];
  if (!who || !by.has(id)) return 'Nobody by that name';
  if (state.mesh.due.some((x) => x.from === id)) return 'Waiting for an answer';
  if (who.warm < M.warm) return `You hardly know each other. Say hello ${M.warm - who.warm} more ${M.warm - who.warm === 1 ? 'time' : 'times'}`;
  const left = who.askAt + M.favour - state.hour;
  if (left > 0) return `They only just did. Ask again in ${Math.ceil(left / 24)} ${left <= 24 ? 'day' : 'days'}`;
  return NOTHING[id]?.(state) ?? null;
}
export function meshAsk(state, id) {
  const why = whyNotAsk(state, id);
  if (why) return { ok: false, text: why };
  const who = state.mesh.who[id];
  who.askAt = state.hour;
  who.warm -= M.spend;
  post(state, '', `${by.get(id).name}, could you do me a favour?`);
  state.mesh.due.push({ at: state.hour + 1 + Math.floor(random(state) * 2), from: id, kind: 'help' });
  return { ok: true, text: `Asked. ${by.get(id).name} is thinking about it.` };
}
/** What each of them actually does. Returns what to write in the log. */
const HELP = {
  maureen(state) {
    const p = inPost(state);
    if (!p) return 'By the time Maureen looked, it had gone.';
    p.at = state.hour + M.post;
    return `Maureen found your parcel, ${parcelName(p)}. It will be on the drive within ${M.post} hours.`;
  },
  keith(state) {
    const inc = hole(state);
    if (inc) { inc.fixUntil = state.hour + M.repair; return `Big Keith has gone down the hole with a spade. The cable will be back in ${M.repair} hours, and nobody is to ask how.`; }
    const cut = holes(state);
    for (const r of cut) state.routesOut[r] = state.hour + M.repair;
    return cut.length ? `Big Keith is joining the cable up himself. ${M.repair} hours.` : 'Big Keith went to look, and it had been mended already. He is a little disappointed.';
  },
  vicar(state) { state.sanity = clamp(state.sanity + 6); state.approval = clamp(state.approval + 1); return 'The Vicar sent a kind word. Sanity +6. You did have some water.'; },
  boat(state, d) {
    if (state.hw.some((x) => hardware.get(x.id).genW)) {
      const room = Math.max(0, BALANCE.generator.tank + d.mods.tankAdd - state.generator.fuel);
      state.generator.fuel += Math.min(M.fuel, room);
      return `A can of diesel by the bins. ${Math.round(Math.min(M.fuel, room))} litres went in the generator.`;
    }
    state.drawer.part = true;
    return 'An ice cream tub by the bins, with a part in it that fits something. Your next fix is free.';
  },
};

/** One hour. */
export function runMesh(state, d) {
  const { mesh } = state;
  if (!meshNode(state)) { mesh.due = []; return; }
  for (const x of mesh.due.filter((y) => y.at <= state.hour)) {
    const who = by.get(x.from);
    if (x.kind === 'help') {
      const said = HELP[x.from](state, d);
      mesh.who[x.from].helped++;
      post(state, x.from, who.did);
      log(state, 'good', said, true);
    } else post(state, x.from, pick(state, who.hi));
  }
  mesh.due = mesh.due.filter((x) => x.at > state.hour);
  const dark = !d.power.on || !d.network.up;
  if (dark && !mesh.dark) { const [from, text] = pick(state, OUTAGE); post(state, from, text); log(state, 'good', `The internet is off, and the mesh radio is not. ${by.get(from).name}: "${text}"`); }
  mesh.dark = dark;
  if (state.hour < mesh.nextAt) return;
  if (mesh.nextAt) { const [from, text] = pick(state, CHATTER); post(state, from, text); }
  mesh.nextAt = state.hour + 36 + Math.floor(random(state) * 72);
}
