import { ISP_MAX_HOMES, ISP_MONTHLY_PER_HOME, ISP_REQUEST_EVERY, ISP_UPLOAD_PER_HOME } from '../data/isp.js';
import { links } from './content.js';
import { log } from './state.js';
import { withheld } from './neighbours.js';
import { ringIncome, ringStatus, waiting } from './ring.js';
import { HOMES_PER_STOP, RING } from '../data/ring.js';

const hasAddressing = (state) => state.upgrades.includes('ipv4') || state.upgrades.includes('ipv6');
const leasedLine = (id) => Boolean(links.get(id)?.leased);

export function ispReady(state) {
  return state.stage >= 5
    && state.upgrades.includes('ispLicence')
    && state.links.some(leasedLine)
    && hasAddressing(state);
}

export const ispDemand = (state) => ispReady(state) ? state.isp.customers * ISP_UPLOAD_PER_HOME : 0;
/** Anybody cross enough has stopped paying, and is waiting for you to ask why. */
export const ispIncome = (state) => ispReady(state) ? state.isp.customers * ISP_MONTHLY_PER_HOME + ringIncome(state, ISP_MONTHLY_PER_HOME) - withheld(state) * (ISP_MONTHLY_PER_HOME + RING.extra) : 0;

export function runIsp(state, network, powered) {
  const isp = state.isp;
  if (ispReady(state) && waiting(state) && powered && network.up && network.demand + ISP_UPLOAD_PER_HOME <= network.capacity) { signUp(state); return; }
  if (!ispReady(state) || isp.request || isp.customers >= ISP_MAX_HOMES) return;
  if (!isp.nextRequestAt) isp.nextRequestAt = state.hour + ISP_REQUEST_EVERY;
  if (state.hour < isp.nextRequestAt) return;
  if (!powered || !network.up || network.demand + ISP_UPLOAD_PER_HOME > network.capacity) {
    isp.nextRequestAt = state.hour + 24;
    return;
  }
  isp.request = true;
  isp.nextRequestAt = state.hour + ISP_REQUEST_EVERY;
  const number = 5 + isp.customers * 2;
  log(state, 'info', `No. ${number} has asked to join your ISP. Connect them for £${ISP_MONTHLY_PER_HOME} a month.`, true);
}

/** Once there is fibre in the pavement outside, nobody has to be asked. */
function signUp(state) {
  if (state.hour % RING.joinEvery) return;
  const { works, dark, stops } = ringStatus(state);
  if (!works || dark) return; // nobody joins while the neighbours are complaining
  const { isp } = state;
  isp.customers++;
  isp.request = false;
  const at = ringStatus(state).stops.find((s, i) => s.homes > stops[i].homes);
  const half = Math.floor(ISP_MAX_HOMES / 2);
  const words = isp.customers === ISP_MAX_HOMES ? 'Every home on the street is yours. Adequate Telecom has sent a card. It says "Well done", and there is no name in it.'
    : isp.customers === half ? `That is half the street. The other half is looking at the first half's windows.` : `Somebody by ${at?.name ?? 'the cabinet'} has signed up, because the trench was right there. ${isp.customers} homes, ${HOMES_PER_STOP} for every stop.`;
  log(state, 'good', words, isp.customers % half === 0);
}

export function whyNotAcceptIspCustomer(state, network, powered = true) {
  if (!ispReady(state)) return 'Connect a leased line, add IPv4 or IPv6, and get the ISP licence first';
  if (!state.isp.request) return 'Nobody is waiting to join';
  if (state.isp.customers >= ISP_MAX_HOMES) return 'You have reached the 24-home limit';
  if (!powered) return 'There is no power for the garage handoff';
  if (!network.up) return 'There is no working upstream connection';
  if (network.demand + ISP_UPLOAD_PER_HOME > network.capacity) return 'There is not enough upload capacity for another home';
  return null;
}

export function acceptIspCustomer(state, network, powered = true) {
  const why = whyNotAcceptIspCustomer(state, network, powered);
  if (why) return { ok: false, text: why };
  state.isp.customers++;
  state.isp.request = false;
  const number = 3 + state.isp.customers * 2;
  const text = `No. ${number} is connected. They will pay £${ISP_MONTHLY_PER_HOME} a month, unless the internet goes off.`;
  log(state, 'good', text, true);
  return { ok: true, text };
}

export function declineIspCustomer(state) {
  if (!state.isp.request) return { ok: false, text: 'Nobody is waiting to join' };
  state.isp.request = false;
  state.isp.nextRequestAt = state.hour + ISP_REQUEST_EVERY * 2;
  const text = 'You politely declined. They will ask again after they have tried the other provider.';
  log(state, 'info', text);
  return { ok: true, text };
}
