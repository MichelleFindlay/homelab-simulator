import { ISP_MAX_HOMES, ISP_MONTHLY_PER_HOME, ISP_REQUEST_EVERY, ISP_UPLOAD_PER_HOME } from '../data/isp.js';
import { links } from './content.js';
import { log } from './state.js';

const hasAddressing = (state) => state.upgrades.includes('ipv4') || state.upgrades.includes('ipv6');
const leasedLine = (id) => Boolean(links.get(id)?.leased);

export function ispReady(state) {
  return state.stage >= 5
    && state.upgrades.includes('ispLicence')
    && state.links.some(leasedLine)
    && hasAddressing(state);
}

export const ispDemand = (state) => ispReady(state) ? state.isp.customers * ISP_UPLOAD_PER_HOME : 0;
export const ispIncome = (state) => ispReady(state) ? state.isp.customers * ISP_MONTHLY_PER_HOME : 0;

export function runIsp(state, network, powered) {
  const isp = state.isp;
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
