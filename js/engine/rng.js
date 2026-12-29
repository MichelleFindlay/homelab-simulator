// Seeded random numbers. The generator's whole state is one integer kept in the save,
// so a run can be reproduced exactly from its seed and the player's actions.
export function hashSeed(text) {
  let h = 2166136261;
  for (const ch of String(text)) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function random(state) {
  state.rng = (state.rng + 0x6d2b79f5) >>> 0;
  let t = state.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const chance = (state, p) => random(state) < p;

export const pick = (state, list) => list[Math.floor(random(state) * list.length)];

export function pickWeighted(state, entries) {
  const total = entries.reduce((sum, e) => sum + e.weight, 0);
  let roll = random(state) * total;
  for (const entry of entries) {
    roll -= entry.weight;
    if (roll < 0) return entry.value;
  }
  return entries.at(-1).value;
}
