// Patches, open ports, the bots that try them, and a kettle with plans.
import { services } from './content.js';
import { hasHub } from './hub.js';
import { clamp, log } from './state.js';

// front: how outside services are reached. share: how much of each one the internet can poke at.
export const FRONTS = {
  open: { name: 'A port for each thing', hint: 'Simple. Every service has its own door, and every door has a bot leaning on it', share: 1, income: 1 },
  proxy: { name: 'Everything behind the proxy', hint: 'One front door. Needs Reverse Proxy', share: 0.3, income: 1, needs: 'proxy' },
  tunnel: { name: 'Only through the tunnel', hint: 'Almost nothing to attack, and a little harder to use, so income is down 6%. Needs Private Tunnel', share: 0.06, income: 0.94, needs: 'vpn' },
};
export const DECAY = 1.1; // patch points lost a day

export function securityStatus(state, statuses) {
  const works = (id) => ['up', 'degraded'].includes(statuses[id]?.status);
  const chosen = FRONTS[state.front];
  // A proxy that is down is a hole in the wall where the proxy was.
  const front = chosen.needs && !works(chosen.needs) ? 'open' : state.front;
  const open = Object.keys(state.services).filter((id) => services.get(id).up);
  const things = Object.keys(state.smart).length * (state.upgrades.includes('vlans') ? 0.03 : 0.14);
  const exposure = open.length * FRONTS[front].share + things;
  const guard = works('bouncer') ? 0.4 : 1;
  const bots = Math.round((exposure * 37 + 11) * (1 + (state.hour % 24) / 40));
  return { front, chosen: state.front, open, exposure, bots, patch: state.patch, risk: Math.min(0.12, exposure * 0.0011 * guard * (1.05 - state.patch / 100) ** 1.5 * 2), income: FRONTS[front].income };
}
export const riskWord = (risk) => (risk < 0.002 ? 'Low' : risk < 0.008 ? 'Rising' : risk < 0.02 ? 'High' : 'You are basically a honeypot');

export function whyNotFront(state, id) {
  const f = FRONTS[id];
  if (!f) return 'No such thing';
  if (state.front === id) return 'In use';
  return f.needs && !state.services[f.needs] ? `Needs ${services.get(f.needs).name}` : null;
}
export function setFront(state, id) {
  const why = whyNotFront(state, id);
  if (why) return { ok: false, text: why };
  state.front = id;
  const text = `From now on: ${FRONTS[id].name.toLowerCase()}.`;
  log(state, 'info', text);
  return { ok: true, text };
}
export function whyNotPatch(state) { return state.patch > 92 ? 'Everything is up to date. Enjoy the four hours' : null; }
/** by: hand | auto. Patching by hand restarts a few things. */
export function patchAll(state, by = 'hand') {
  const why = whyNotPatch(state);
  if (why) return { ok: false, text: why };
  const were = Math.round(100 - state.patch);
  state.patch = 100;
  state.stats.patches++;
  const night = state.window === 'night';
  if (by === 'hand' && !night && !state.upgrades.includes('rolling')) for (const s of Object.values(state.services).slice(-2)) s.downUntil = Math.max(s.downUntil, state.hour + 1);
  if (by === 'hand') state.sanity = clamp(state.sanity - (night ? 2 : 1));
  const text = `Patched: ${were * 7 + 3} updates, one of which updates the thing that does the updates.${by === 'hand' && !night ? ' Two services restarted to think about it.' : ''}`;
  log(state, 'good', text);
  return { ok: true, text };
}

const KETTLE = [[25, 'The kettle has asked what a "domain controller" is.'], [50, 'The kettle has its own email address. You did not give it one.'], [80, 'The kettle is hosting something. It says it is "just a small project".']];
export function runSecurity(state) {
  state.patch = Math.max(0, state.patch - (DECAY * (state.services.updater ? 0.45 : 1)) / 24);
  if (!hasHub(state) || state.upgrades.includes('vlans')) { state.kettle = Math.max(0, state.kettle - 0.02); return; }
  const next = Math.min(100, state.kettle + (0.22 + (state.smart['kitchen-kettle'] !== undefined ? 0.2 : 0)) / 24);
  for (const [at, text] of KETTLE) if (state.kettle < at && next >= at) log(state, 'warn', text);
  state.kettle = next;
}
