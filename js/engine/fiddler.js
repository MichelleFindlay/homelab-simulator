// The Fiddler Nil. The page plays the games and says how they went, 0 to 1. This decides what comes of it.
import { doorTo } from './access.js';
import { CHAT, DESKTOP, FERRET, FINDS, FOBS, LEVELS, SULKS, TEMPTATIONS, TOOLS, TREATS } from '../data/fiddler.js';
import { incidents, nameOf } from './content.js';
import { clamp, log } from './state.js';
import { chance, hashSeed, pick, random } from './rng.js';
import { repairHardware } from './effects.js';
import { surface } from './alerts.js';
import { cheer } from './people.js';

const no = (text) => ({ ok: false, text });
const by = new Map(TOOLS.map((t) => [t.id, t]));
const REST = 16; // hours before the same tool finds anything new
export const newFiddler = () => ({ xp: 0, mood: 70, petAt: 0, used: {}, fobs: 0, desk: 0, tempt: null, nextTempt: 0, awkward: [] });
export const hasFiddler = (state) => state.upgrades.includes('fiddler');
export const levelOf = (state) => Math.min(LEVELS.length, 1 + Math.floor(Math.sqrt(state.fiddler.xp / 3)));
export const rankOf = (state) => LEVELS[levelOf(state) - 1];
export const nextLevelAt = (state) => (levelOf(state) >= LEVELS.length ? null : 3 * levelOf(state) ** 2);
export const isSulking = (state) => state.fiddler.mood < 25;
/** What the kit and the ferret add to how well you did. */
export const helpWith = (state, tool) => levelOf(state) * 0.025 + (state.upgrades.includes('fidantenna') && ['subghz', 'ble'].includes(tool) ? 0.2 : 0) + (state.upgrades.includes('fidwifi') && ['badusb', 'nfc'].includes(tool) ? 0.15 : 0) + (state.upgrades.includes('fidfirmware') ? 0.08 : 0);

export function whyNotFiddle(state, tool) {
  if (!hasFiddler(state)) return 'You do not have a Fiddler Nil. This is the longest it has ever been true';
  if (!by.has(tool)) return 'It does not have one of those, yet';
  if (isSulking(state)) return `${FERRET} is sulking. Make a fuss of it first`;
  const ready = (state.fiddler.used[tool] ?? -Infinity) + REST;
  if (state.hour < ready) return `Nothing new for ${ready - state.hour} hours`;
  return tool === 'nfc' && state.drawer.draws < 1 && state.fiddler.fobs === 0 ? 'There is a fob in the Drawer of Cables. Have a rummage first' : null;
}
/** Anything nobody can explain is suddenly explained. Works however bad the documentation is. */
function clues(state) {
  const found = [];
  for (const inc of state.active) if (inc.unclear || inc.buried) {
    const hid = inc.buried;
    inc.unclear = false;
    if (hid) surface(state, inc, `${FERRET} heard something.`);
    found.push(incidents.get(inc.id).title);
  }
  if (found.length) state.stats.clues += found.length;
  return found.length ? ` It also explains something: ${found.map((t) => `"${t}"`).join(' and ')}.` : '';
}
const over = (state, id) => { const inc = state.active.find((i) => i.id === id && i.fixUntil === null); if (inc) { state.active = state.active.filter((i) => i !== inc); state.stats.fix++; } return inc; };

const WORKS = {
  subghz(state) {
    const bell = over(state, 'phantom-doorbell');
    if (bell) {
      state.rep += 4 * state.stage;
      cheer(state, 'pat', 10);
      const ferret = hashSeed(`bell${bell.uid}`) % 2;
      if (ferret) state.stats.ferretDidIt++;
      return ferret ? `The Phantom Doorbell: it transmits at 3am, from inside the house, from this drawer, from the thing in your hand. It was ${FERRET}. It was lonely.` : 'The Phantom Doorbell: next door\'s bell is on the same channel as yours, and next door\'s cat has learned to press it. You have moved to channel 4. The cat has not been told.';
    }
    if (over(state, 'garage-ghost')) { doorTo(state, false, 'Nobody'); state.rep += 3 * state.stage; return 'The garage door: it was a taxi. Every time it turned round in the road, it pressed your button. You have changed the code, and waved.'; }
    state.rep += state.stage;
    return pick(state, FINDS.subghz);
  },
  nfc(state) {
    if (state.fiddler.fobs < FOBS.length) { state.rep += 2 * state.stage; return `The mystery fob: ${FOBS[state.fiddler.fobs++]}`; }
    state.approval = clamp(state.approval + 1.5);
    return 'You made a spare of your own front door fob. The household has stopped hiding one under the gnome. Household Approval +1.5.';
  },
  ir(state) {
    const telly = over(state, 'telly');
    const gain = telly ? 7 : 2;
    state.approval = clamp(state.approval + gain);
    cheer(state, 'pat', telly ? 25 : 6);
    return telly ? `The telly is on. You did it from the doorway, without speaking, like a gunslinger. Household Approval +${gain}.` : `The remote has vanished. You turned the telly on anyway. Household Approval +${gain}.`;
  },
  ble(state) {
    const n = Math.min(state.fiddler.desk, DESKTOP.length - 1);
    if (state.fiddler.desk >= DESKTOP.length) { state.rep += state.stage; return 'Nine headphones, a toothbrush, and DESKTOP-7F3K, which you have put back in the loft, running.'; }
    state.fiddler.desk++;
    state.rep += (n === DESKTOP.length - 1 ? 15 : 2) * state.stage;
    return DESKTOP[n];
  },
  gpio(state) {
    const dead = state.hw.find((h) => h.status === 'failed');
    if (!dead) { state.rep += state.stage; return pick(state, FINDS.gpio); }
    repairHardware(state, dead.uid, 'bodge');
    state.active = state.active.filter((i) => i.target !== dead.uid);
    state.stats.revived++;
    return `${nameOf(dead)} was dead. You poked pin 7. It is not dead now. Do not poke pin 7 again.`;
  },
  badusb(state) {
    state.debt = clamp(state.debt - 9);
    state.patch = Math.min(100, state.patch + 25);
    return 'It typed your whole server setup in four seconds, including the comments. Documentation Debt −9, and some of the patches.';
  },
};
const FAILS = {
  subghz: 'Static. And, very faintly, a man reading out bingo numbers.', nfc: 'It says it is a fob. You knew that.', ir: 'The telly is off. The fan is on. The blind has come down.', ble: 'You have found the kettle. You always find the kettle.',
};
/** score: how the game went. asked: whether the ferret was left to do it alone. */
export function fiddle(state, tool, score = 0, asked = false) {
  const why = whyNotFiddle(state, tool);
  if (why) return no(why);
  const f = state.fiddler;
  const mine = asked === true ? 0.3 + random(state) * 0.35 : Math.min(1, Math.max(0, Number(score) || 0));
  const good = mine + helpWith(state, tool) >= 0.6;
  f.used[tool] = state.hour;
  f.xp += good ? 2 : 1;
  f.mood = clamp(f.mood + 6);
  state.stats.fiddles++;
  let text;
  if (good) text = `${WORKS[tool](state)}${clues(state)}`;
  else if (tool === 'badusb') { state.approval = clamp(state.approval - 2); state.sanity = clamp(state.sanity - 1); state.stats.chatted++; text = `${pick(state, CHAT)} Household Approval −2.`; }
  else if (tool === 'gpio') { const h = state.hw.find((x) => x.status === 'failed'); state.sanity = clamp(state.sanity - 1); text = h ? 'It is still dead, but now it smells of something. Sanity −1.' : 'That was 5 volts. The LED is a very small crater. Sanity −1.'; }
  else text = FAILS[tool];
  // Community firmware is exciting in both directions.
  if (state.upgrades.includes('fidfirmware') && chance(state, 0.07)) { f.mood = clamp(f.mood - 20); f.xp = Math.max(0, f.xp - 2); text += ` Then the community firmware restarted it, and ${FERRET} came back as a dolphin for a minute.`; }
  log(state, good ? 'good' : 'info', `Fiddler Nil, ${by.get(tool).name}: ${text}`);
  return { ok: true, text, value: good };
}
export const whyNotPet = (state) => (!hasFiddler(state) ? 'There is no ferret' : state.hour < state.fiddler.petAt ? `${FERRET} has had enough for now. ${state.fiddler.petAt - state.hour} hours` : null);
export function pet(state) {
  const why = whyNotPet(state);
  if (why) return no(why);
  const f = state.fiddler;
  f.petAt = state.hour + 10;
  f.mood = clamp(f.mood + 35);
  f.xp += 0.5;
  state.sanity = clamp(state.sanity + 0.5);
  return { ok: true, text: pick(state, TREATS) };
}

export const temptation = (state) => TEMPTATIONS.find((t) => t.id === state.fiddler.tempt?.id) ?? null;
/** choice: fiddle | leave */
export function tempt(state, choice) {
  const t = temptation(state);
  if (!t) return no('The moment has passed');
  const f = state.fiddler;
  f.tempt = null;
  f.nextTempt = state.hour + (18 + Math.round(random(state) * 24)) * 24;
  if (choice !== 'fiddle') { state.rep += state.stage; const text = `${t.name}: you left it alone. ${FERRET} is disappointed. You feel like an adult, which is worse. Reputation +${state.stage}.`; log(state, 'info', text); return { ok: true, text }; }
  f.xp += 2;
  f.mood = clamp(f.mood + 25);
  state.sanity = clamp(state.sanity + 6);
  f.awkward.push({ id: t.id, at: state.hour + 30 + Math.round(random(state) * 60) });
  state.stats.naughty++;
  const text = `${t.laugh} Sanity +6.`;
  log(state, 'info', `${t.name}: ${text}`);
  return { ok: true, text };
}
export function runFiddler(state) {
  if (!hasFiddler(state)) return;
  const f = state.fiddler;
  const was = f.mood;
  f.mood = clamp(f.mood - (state.upgrades.includes('fidhat') ? 0.2 : 0.45));
  if (was >= 25 && f.mood < 25) log(state, 'info', pick(state, SULKS));
  if (!f.nextTempt) f.nextTempt = state.hour + 9 * 24;
  if (!f.tempt && state.hour >= f.nextTempt) {
    const t = pick(state, TEMPTATIONS);
    f.tempt = { id: t.id, until: state.hour + 72 };
    log(state, 'info', `${t.name}. ${t.ask}`);
  } else if (f.tempt && state.hour >= f.tempt.until) { f.tempt = null; f.nextTempt = state.hour + 20 * 24; }
  for (const a of [...f.awkward]) if (state.hour >= a.at) {
    f.awkward = f.awkward.filter((x) => x !== a);
    const cost = 7 * state.stage;
    state.rep = Math.max(0, state.rep - cost);
    state.approval = clamp(state.approval - 3);
    log(state, 'warn', `${TEMPTATIONS.find((t) => t.id === a.id).later} Reputation −${cost}, Household Approval −3.`, true);
  }
}
