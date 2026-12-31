// What the picture at the end is made from. It is only ever added to, and changes nothing.
import { CULPRITS } from '../data/culprits.js';
import { hardware, incidents, nameOf, services } from './content.js';

const NAMES = 160; // how many things can be blamed at once
const SHARE = 1 / 3; // how much has to be down for it to be an outage, and not a Tuesday
// out: { hours, most, why }, the outage going on now. why: the incident that did it. worst: the same, with at.
// blame: [{ who, name, n }]. who: a machine's uid, or the name of anything else. cause: the last incident that turned something off, and is still felt.
export const newRecord = () => ({ up: 0, total: 0, out: null, worst: null, blame: [], cause: null, trent: 0 });

export const atTrent = (state, price) => { state.record.trent += price; };
export const causedBy = (state, inc) => { if (inc) state.record.cause = inc.id; };
/** Each machine answers for itself. Everything else answers for its kind: the cat, the kettle, DNS. */
export function blame(state, inc) {
  let [who, name] = [CULPRITS[inc.id], CULPRITS[inc.id]];
  if (typeof inc.target === 'number') {
    const item = state.hw.find((x) => x.uid === inc.target);
    if (!item) return;
    [who, name] = [item.uid, item.name ? nameOf(item) : hardware.get(item.id).name];
  } else if (!who && inc.target) who = name = services.get(inc.target)?.name;
  if (!who) return;
  const { record } = state;
  const seen = record.blame.find((x) => x.who === who);
  if (seen) Object.assign(seen, { name, n: seen.n + 1 });
  else if (record.blame.length < NAMES) record.blame.push({ who, name, n: 1 });
}
export const mostBlamed = (state) => state.record.blame.reduce((best, x) => (x.n > (best?.n ?? 0) ? x : best), null);
/** How often one machine has been the reason. */
export const historyOf = (state, uid) => state.record.blame.find((x) => x.who === uid)?.n ?? 0;
const size = (o) => (o ? o.hours * o.most : 0);

/** Which incident to put on an outage: one that turns everything off, then whatever last left something off, then a dead machine. */
function reason(state) {
  const now = (test) => state.active.find((i) => { const def = incidents.get(i.id); return test(def.impact ?? {}, def.start ?? {}); })?.id;
  const felt = state.powerOutUntil > state.hour || Object.values(state.routesOut).some((h) => h > state.hour) || Object.values(state.services).some((x) => x.downUntil > state.hour);
  return now((impact, start) => impact.power || impact.all || start.powerOut) ?? (felt ? state.record.cause : null) ?? now((impact) => impact.routes || impact.down) ?? state.active.find((i) => ['dead-host', 'dead-disk', 'dead-sd'].includes(i.id))?.id ?? null;
}
export function keepRecord(state, d) {
  const { record } = state;
  let [up, total] = [0, 0];
  for (const { status } of Object.values(d.services)) if (status !== 'busy') { total++; if (status !== 'down') up++; }
  record.up += up;
  record.total += total;
  const down = total - up;
  if (total && down / total >= SHARE) {
    record.out ??= { hours: 0, most: 0, why: null };
    record.out.hours++;
    record.out.most = Math.max(record.out.most, down);
    record.out.why ??= reason(state);
    if (size(record.out) > size(record.worst)) record.worst = { ...record.out, at: state.hour };
  } else record.out = null;
}
