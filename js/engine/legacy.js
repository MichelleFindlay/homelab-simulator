// New Game+. You inherit your last lab: its pile, its names, and whatever the person who had it before you did not write down.
import { hardware, incidents } from './content.js';
import { YEAR } from './temporary.js';

const KEEP = 5;
export const canInherit = (old) => Boolean(old) && old.stage >= 2;
const followUps = () => new Set([...incidents.values()].map((i) => i.when?.flag).filter(Boolean));

/** What somebody would be left, without leaving it to them. */
export function estate(old) {
  const kit = [...old.hw.filter((h) => h.status !== 'failed').map((h) => ({ id: h.id, name: h.name, wear: h.wear })), ...old.pile]
    .filter((h) => !hardware.get(h.id).spot && hardware.get(h.id).price >= 15);
  const dear = [...kit].sort((a, b) => hardware.get(b.id).price - hardware.get(a.id).price).slice(0, 2);
  const rest = kit.filter((k) => !dear.includes(k)).sort((a, b) => Number(Boolean(b.name)) - Number(Boolean(a.name)) || b.wear - a.wear).slice(0, KEEP - dear.length);
  const bites = followUps();
  return { kit: [...dear, ...rest], flags: Object.keys(old.flags).filter((f) => bites.has(f)).slice(0, 4), temps: old.temps.filter((t) => old.hour - t.at > YEAR / 3).slice(-4) };
}
export function inherit(state, old) {
  const { kit, flags, temps } = estate(old);
  state.heir = (old.heir ?? 0) + 1;
  for (const k of kit) state.pile.push({ uid: state.nextUid++, id: k.id, wear: Math.min(0.85, k.wear + 0.12), at: 0, listed: null, ...(k.name ? { name: k.name } : {}) });
  for (const f of [...flags, 'inherited']) state.flags[f] = 0;
  // Their ages carry on. Some of these are older than this run.
  for (const t of temps) state.temps.push({ uid: state.nextUid++, id: t.id, at: Math.min(0, t.at - old.hour), ...(t.on ? { on: t.on } : {}) });
  state.debt = 55;
  state.chaos = Math.min(40, state.chaos + 8);
  return `You have taken over somebody's garage. They left a pile of kit, ${flags.length + 1} undocumented ${flags.length ? 'arrangements' : 'arrangement'} and a note reading "should be fine". The handwriting is yours.`;
}
