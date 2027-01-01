// What each smart thing sounds like. Nothing here is a recording: every noise is made of tones and hiss, on the spot.
// Each one gets (at, { tone, hiss }, on): when to start, what to make it with, and whether the thing was going on or off.
//   tone(hz, at, seconds, loudness, shape, hzAtTheEnd)    hiss(at, seconds, loudness, filter, hz, hzAtTheEnd)

const clunk = (at, { tone, hiss }, hz = 160, loud = 0.12) => { hiss(at, 0.05, loud * 1.4, 'lowpass', 900); tone(hz, at, 0.08, loud, 'triangle', hz * 0.6); };
const click = (at, { tone, hiss }, loud = 0.2) => { hiss(at, 0.025, loud, 'highpass', 2600); tone(240, at, 0.03, loud * 0.25, 'square'); };
const whirr = (at, { tone, hiss }, on, hz, long = 1.3) => { const [a, b] = on ? [hz * 0.5, hz] : [hz, hz * 0.4]; tone(a, at, long, 0.03, 'sawtooth', b); hiss(at, long, 0.09, 'bandpass', a * 4, b * 5); };
const beep = (at, { tone }, hz, long = 0.1) => tone(hz, at, long, 0.05, 'square');

export const GADGETS = {
  ping: (at, { tone }) => { tone(1320, at, 0.09, 0.07); tone(1760, at + 0.1, 0.16, 0.07); },
  card: (at, { tone }) => tone(2350, at, 0.13, 0.08, 'square'),
  alarm: (at, { tone }) => { for (const wait of [0, 0.32, 0.64]) tone(3100, at + wait, 0.2, 0.07, 'square'); },
  scene: (at, { tone, hiss }) => { [392, 523, 659].forEach((hz, i) => tone(hz, at + i * 0.09, 0.4, 0.06)); hiss(at + 0.3, 0.03, 0.2, 'highpass', 2500); },
  done: (at, { tone }) => [784, 988, 1175, 1568].forEach((hz, i) => tone(hz, at + i * 0.13, i === 3 ? 0.4 : 0.14, 0.06, 'triangle')),

  // Switches and heat
  relay: (at, kit, on) => { click(at, kit); click(at + 0.07, kit, on ? 0.12 : 0.06); },
  dimmer: (at, kit, on) => { click(at, kit, 0.12); kit.tone(on ? 180 : 420, at + 0.03, 0.5, 0.025, 'sine', on ? 420 : 180); },
  twinkle: (at, { tone }, on) => { const notes = [1047, 1319, 1568, 2093]; (on ? notes : notes.toReversed()).forEach((hz, i) => tone(hz, at + i * 0.08, 0.22, 0.04)); },
  radiator: (at, kit) => { [0, 0.31, 0.5, 0.92].forEach((wait, i) => kit.tone(620 + i * 130, at + wait, 0.04, 0.09, 'triangle')); kit.hiss(at, 1.1, 0.04, 'bandpass', 1500); },
  boiler: (at, kit, on) => { click(at, kit); if (on) { kit.hiss(at + 0.25, 0.25, 0.16, 'lowpass', 300, 900); kit.hiss(at + 0.45, 1.3, 0.1, 'lowpass', 420); } else kit.hiss(at + 0.1, 0.6, 0.07, 'lowpass', 500, 120); },
  fan: (at, kit, on) => whirr(at, kit, on, 130),
  aircon: (at, kit, on) => { kit.tone(on ? 260 : 340, at, 0.35, 0.03, 'triangle', on ? 340 : 260); beep(at, kit, 1568, 0.07); kit.hiss(at + 0.2, 1.4, 0.11, 'lowpass', on ? 250 : 900, on ? 1000 : 200); },
  charge: (at, kit, on) => { clunk(at, kit, 140, 0.16); kit.tone(on ? 100 : 200, at + 0.18, 0.9, 0.04, 'triangle', on ? 200 : 90); if (on) beep(at + 1.1, kit, 1175); },

  // Kitchen and laundry
  kettle: (at, { tone, hiss }) => { click(at, { tone, hiss }); hiss(at + 0.1, 1.9, 0.12, 'bandpass', 500, 2400); for (let i = 0; i < 8; i++) tone(160 + (i % 3) * 45, at + 0.9 + i * 0.1, 0.07, 0.05, 'sine', 330); click(at + 1.95, { tone, hiss }, 0.3); },
  coffee: (at, { tone, hiss }) => { tone(95, at, 0.8, 0.05, 'sawtooth', 110); hiss(at, 0.8, 0.16, 'bandpass', 1500, 1900); hiss(at + 1, 1.2, 0.1, 'highpass', 2600, 4800); },
  oven: (at, kit, on) => { for (const wait of on ? [0, 0.16] : [0]) beep(at + wait, kit, on ? 1047 : 784); whirr(at + 0.35, kit, on, 90, 1); },
  fridge: (at, kit) => { kit.hiss(at, 0.12, 0.14, 'lowpass', 700, 200); kit.tone(100, at + 0.1, 1, 0.035, 'triangle'); clunk(at + 1.2, kit, 110); },
  wash: (at, kit, on) => { if (!on) { clunk(at, kit); kit.hiss(at + 0.1, 0.9, 0.09, 'lowpass', 900, 150); return; } clunk(at, kit); for (let i = 0; i < 4; i++) kit.hiss(at + 0.2 + i * 0.36, 0.34, 0.11, 'bandpass', i % 2 ? 1100 : 600, i % 2 ? 600 : 1100); },
  tumble: (at, kit, on) => { clunk(at, kit); if (on) for (let i = 0; i < 5; i++) kit.tone(75, at + 0.25 + i * 0.26, 0.12, 0.13, 'sine', 50); whirr(at + 0.15, kit, on, 70, 1.4); },
  hoover: (at, kit, on) => { if (on) [880, 1175].forEach((hz, i) => kit.tone(hz, at + i * 0.1, 0.1, 0.045, 'triangle')); else [1175, 880].forEach((hz, i) => kit.tone(hz, at + i * 0.1, 0.1, 0.045, 'triangle')); whirr(at + 0.25, kit, on, 210, 1.3); },
  mop: (at, { hiss }) => { for (let i = 0; i < 3; i++) hiss(at + i * 0.42, 0.38, 0.09, 'bandpass', i % 2 ? 2600 : 1400, i % 2 ? 1400 : 2600); },
  lid: (at, kit) => { kit.tone(300, at, 0.18, 0.03, 'sawtooth', 420); clunk(at + 0.4, kit, 130, 0.2); },

  // Doors, blinds and locks
  motor: (at, { tone, hiss }, on) => { tone(on ? 120 : 165, at, 1.1, 0.045, 'sawtooth', on ? 165 : 120); hiss(at, 1.1, 0.04, 'bandpass', 700); hiss(at + 1.08, 0.06, 0.2, 'lowpass', 500); },
  blinds: (at, { tone, hiss }, on) => { tone(on ? 190 : 150, at, 1.1, 0.03, 'sawtooth', on ? 150 : 200); for (let i = 0; i < 13; i++) hiss(at + i * 0.08, 0.03, 0.12, 'bandpass', (on ? 2600 : 1700) + i * (on ? -70 : 70)); },
  curtains: (at, { hiss }) => { hiss(at, 0.9, 0.12, 'bandpass', 1400, 3200); for (let i = 0; i < 7; i++) hiss(at + i * 0.11, 0.02, 0.09, 'highpass', 4000); },
  bolt: (at, kit, on) => { kit.hiss(at, 0.16, 0.1, 'bandpass', on ? 1200 : 2200, on ? 2200 : 1200); clunk(at + 0.17, kit, on ? 210 : 290, 0.2); },
  gate: (at, kit, on) => { kit.tone(on ? 420 : 700, at, 0.5, 0.025, 'sawtooth', on ? 720 : 380); clunk(at + 0.55, kit, 240, 0.18); },
  flap: (at, kit) => [0, 0.13, 0.23, 0.3].forEach((wait, i) => clunk(at + wait, kit, 330, 0.12 / (i + 1))),
  awning: (at, kit, on) => { kit.tone(on ? 95 : 125, at, 1.4, 0.04, 'sawtooth', on ? 125 : 95); kit.hiss(at + 0.2, 1.1, 0.06, 'bandpass', 900, 1500); clunk(at + 1.4, kit, 100, 0.14); },
  arm: (at, kit, on) => (on ? [880, 880, 880, 1320] : [1320, 880]).forEach((hz, i) => beep(at + i * 0.17, kit, hz, 0.09)),
  shutter: (at, kit) => { beep(at, kit, 1976, 0.05); click(at + 0.16, kit, 0.22); click(at + 0.24, kit, 0.16); },
  intercom: (at, kit) => { kit.hiss(at, 1.2, 0.07, 'bandpass', 1900); for (let i = 0; i < 5; i++) kit.tone(170 + (i * 47) % 90, at + 0.15 + i * 0.17, 0.12, 0.045, 'sawtooth', 200); click(at + 1.2, kit); },

  // Music, voices and screens
  telly: (at, kit, on) => { if (!on) { kit.tone(900, at, 0.25, 0.04, 'sine', 60); return; } click(at, kit); kit.hiss(at + 0.05, 0.4, 0.07, 'highpass', 3000); [392, 494, 587, 784].forEach((hz, i) => kit.tone(hz, at + 0.45 + i * 0.12, 0.25, 0.05, 'triangle')); },
  notes: (at, { tone }, on) => (on ? [523, 659, 784, 1047] : [784, 523]).forEach((hz, i) => tone(hz, at + i * 0.16, 0.2, 0.07, 'triangle')),
  voice: (at, { tone }) => { tone(1175, at, 0.12, 0.05); [210, 260, 190, 240, 170].forEach((hz, i) => tone(hz, at + 0.25 + i * 0.13, 0.11, 0.05, 'triangle', hz * (i % 2 ? 1.2 : 0.85))); },
  boing: (at, { tone }) => { tone(160, at, 0.14, 0.1, 'triangle', 520); tone(520, at + 0.14, 0.35, 0.07, 'triangle', 210); },

  // Animals
  miaow: (at, { tone }) => { tone(520, at, 0.18, 0.05, 'sawtooth', 880); tone(880, at + 0.17, 0.4, 0.05, 'sawtooth', 430); },
  feeder: (at, { tone, hiss }) => { for (let i = 0; i < 11; i++) hiss(at + i * 0.055, 0.05, 0.13, 'bandpass', 1800 + (i % 3) * 700); tone(560, at + 0.9, 0.15, 0.04, 'sawtooth', 900); tone(900, at + 1.04, 0.3, 0.04, 'sawtooth', 480); },
  birds: (at, { tone }) => { for (let i = 0; i < 6; i++) tone(2600 + (i % 3) * 420, at + i * 0.15, 0.08, 0.04, 'sine', 3400 - (i % 2) * 900); },
  cluck: (at, kit, on) => { whirr(at, kit, on, 110, 0.6); [0.7, 0.86, 0.98, 1.2].forEach((wait, i) => kit.tone(i === 3 ? 480 : 380, at + wait, i === 3 ? 0.28 : 0.07, 0.06, 'sawtooth', i === 3 ? 760 : 300)); },
  snuffle: (at, { hiss }) => { for (let i = 0; i < 5; i++) hiss(at + i * 0.19, 0.12, 0.12, 'bandpass', 500 + (i % 2) * 260, 800); },
  scrape: (at, { hiss }) => { for (let i = 0; i < 3; i++) hiss(at + i * 0.3, 0.24, 0.12, 'highpass', 1800, 3400); },

  // Water, weather and the garden
  water: (at, { tone, hiss }) => { hiss(at, 1.4, 0.12, 'bandpass', 900, 1700); for (let i = 0; i < 5; i++) tone(500 + i * 90, at + 0.12 + i * 0.17, 0.07, 0.04, 'sine', 900 + i * 60); },
  tap: (at, kit, on) => { kit.tone(on ? 260 : 420, at, 0.3, 0.035, 'triangle', on ? 420 : 200); kit.hiss(at + 0.1, on ? 1.4 : 0.35, 0.12, 'bandpass', on ? 700 : 1600, on ? 1600 : 500); },
  sprinkler: (at, kit, on) => { if (!on) { kit.hiss(at, 0.5, 0.09, 'highpass', 3000, 900); return; } for (let i = 0; i < 9; i++) kit.hiss(at + i * 0.15, 0.09, 0.13, 'highpass', 2600 + (i % 2) * 500); },
  flush: (at, { tone, hiss }) => { tone(160, at, 0.06, 0.1, 'square', 90); hiss(at + 0.08, 0.5, 0.16, 'bandpass', 700, 1500); hiss(at + 0.5, 1.3, 0.2, 'lowpass', 1400, 260); hiss(at + 1.8, 1.4, 0.05, 'highpass', 3600, 4200); },
  drip: (at, { tone }) => { for (let i = 0; i < 4; i++) tone(700 + (i % 2) * 240, at + i * 0.32, 0.08, 0.08, 'sine', 1300); },
  bubbles: (at, kit, on) => { whirr(at, kit, on, 60, 1.5); if (on) for (let i = 0; i < 12; i++) kit.tone(230 + (i * 71) % 260, at + 0.2 + i * 0.1, 0.07, 0.05, 'sine', 520 + (i * 53) % 200); },
  mower: (at, kit, on) => { beep(at, kit, 1319, 0.08); whirr(at + 0.2, kit, on, 165, 1.6); if (on) for (let i = 0; i < 8; i++) kit.hiss(at + 0.6 + i * 0.13, 0.08, 0.07, 'highpass', 3200); },
  wind: (at, { hiss }) => { hiss(at, 0.9, 0.12, 'bandpass', 350, 900); hiss(at + 0.7, 0.9, 0.09, 'bandpass', 900, 300); },
  thunder: (at, { tone, hiss }) => { hiss(at, 0.05, 0.25, 'highpass', 3000); hiss(at + 0.25, 1.8, 0.28, 'lowpass', 260, 70); tone(55, at + 0.25, 1.2, 0.08, 'sine', 35); },
  sizzle: (at, { hiss }) => { hiss(at, 1.4, 0.1, 'highpass', 4200, 5200); for (let i = 0; i < 6; i++) hiss(at + 0.1 + i * 0.2, 0.03, 0.14, 'bandpass', 2400); },
  engine: (at, { tone, hiss }) => { for (let i = 0; i < 9; i++) tone(70, at + i * 0.09, 0.07, 0.1, 'sawtooth', 48); hiss(at, 0.9, 0.09, 'lowpass', 500); },
};

const LIST = `
relay: light-switch light-porch energy-plug bath-mirror gl-path gl-security gl-steps go-sockets odd-dashboard pir-hall pir-stairs pir-landing
dimmer: light-dimmer bed-sunrise
twinkle: light-strip gl-festoon odd-tags
radiator: heat-thermostat heat-valves heat-floor bath-towel bed-blanket
boiler: heat-water gr-heater
fan: heat-fan heat-dehumidifier heat-purifier bath-extractor fun-projector
aircon: heat-aircon
charge: energy-ev
bolt: sec-lock acc-parcelbox sec-autodoor
arm: sec-alarm
shutter: sec-camera gs-camera
motor: win-skylight win-opener gr-vents le-pergola
gate: sec-gate
blinds: win-blinds
curtains: win-curtains
awning: le-awning
alarm: safe-smoke safe-heat safe-co gs-drive gs-beam aq-flood
drip: safe-leak wat-drip leak-toilet leak-upbath leak-uptoilet
flush: flush-down flush-up
tap: safe-valve bath-shower wat-hose
oven: kitchen-oven
fridge: kitchen-fridge
kettle: kitchen-kettle
coffee: kitchen-coffee
wash: kitchen-dishwasher kitchen-washer
tumble: kitchen-dryer
hoover: clean-vacuum
mop: clean-mop
lid: clean-bins go-bin gr-compost
telly: fun-tv
voice: fun-speaker odd-presence
notes: fun-multiroom le-speakers
boing: odd-button
miaow: bath-scales
feeder: pet-feeder
flap: pet-flap odd-letterbox
scrape: pet-litter
birds: wild-birdbox wild-feeder
cluck: wild-coop
snuffle: wild-hedgehog
intercom: acc-intercom
sprinkler: wat-valves
water: pet-fountain aq-pump aq-butt
bubbles: le-hottub le-pool
mower: gr-mower
wind: wx-wind
thunder: wx-lightning
sizzle: le-bbq
engine: go-motorbike`;
const NOISE = new Map(LIST.trim().split('\n').flatMap((line) => { const [name, ids] = line.split(': '); return ids.split(' ').map((id) => [id, name]); }));

/** The noise a smart thing makes. Anything that only tells you a number goes ping. */
export const noiseOf = (id) => NOISE.get(id) ?? 'ping';
export const noisy = () => [...NOISE.keys()];

/**
 * The noise of whatever was just asked for. near: whether you are in the same place as it. If not, you hear it from down the hall,
 * which is better than not hearing it. finished: a job that has come to its own end.
 */
export function hear(sound, state, near, inGarage) {
  const { id, over } = state.acted;
  if (id.startsWith('scene:')) return sound.gadget('scene');
  if (over) return sound.gadget('done', { near });
  if (id === 'sec-doorbell') return sound.doorbell({ volume: near ? 0.5 : 0.25 });
  if (id === 'sec-garage') return sound.play(state.doorOpen ? 'open' : 'close', { volume: inGarage ? 0.7 : 0.25, rate: 0.6 });
  return sound.gadget(noiseOf(id), { near, on: state.smart[id] !== false });
}
