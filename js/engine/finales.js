// Endings nobody tells you about. Each one asks before it ends anything, and only once.
import { hardware } from './content.js';
import { clamp, log } from './state.js';
import { chance } from './rng.js';
import { metHoard } from './driver.js';
import { running } from './automation.js';

export const STREET = 24; // front doors
const DAY = 24;
export const justOnePi = (state) => state.stage >= 3 && state.stats.peakServices >= 15 && state.hw.filter((h) => hardware.get(h.id).cpu).length === 1 && state.hw.every((h) => h.id === 'pi' || h.id === 'sd32' || h.id === 'sd128')
  && state.hw.length <= 2 && !state.pile.length && !state.parcels.some((p) => p.kind === 'hw') && !state.auction.won.length;
export const wholeStreet = (state) => state.street.homes >= STREET;
export const headhunted = (state) => state.stage >= 5 && state.stats.jobs >= 25 && state.stats.fix >= 30 && state.rep >= 9000 && state.uptimeDays.length >= 28;
/** Whether the lab has both an opinion and a credit card. */
export const canLoop = (state) => ['ai', 'swap'].every((id) => running(state).includes(id));

const WAITING = [['enlightenment', justOnePi], ['isp', wholeStreet], ['promoted', headhunted], ['hoard', metHoard]];
export function runFinales(state) {
  if (state.hour % DAY !== 12) return;
  for (const [id, test] of WAITING) if (state.declined[id] === undefined && !state.pendingChoice && test(state)) {
    state.pendingChoice = id;
    return;
  }
}

/** Word gets round about the good Wi-Fi. */
export function runStreet(state, d) {
  if (state.hour % DAY !== 19 || state.stage < 4) return;
  const { street } = state;
  if (!street.open) return;
  if (!d.network.up || d.network.congested) {
    if (street.homes > 0 && chance(state, 0.5)) { street.homes--; state.rep = Math.max(0, state.rep - 2); log(state, 'warn', `No. ${3 + street.homes * 2} has gone back to a proper provider, "just for now". ${street.homes} homes on your Wi-Fi.`); }
    return;
  }
  if (street.homes >= STREET || !chance(state, 0.3)) return;
  street.homes++;
  const words = { 1: 'No. 5 is on your Wi-Fi. They only wanted to check the football.', 6: 'Six homes are on your Wi-Fi. One of them has complained about the speed.', 12: 'Half the street is on your Wi-Fi. Somebody has asked for a bill, so that it feels real.', 18: 'Eighteen homes. A van from Adequate Telecom drove past, slowly.', [STREET]: 'The whole street is on your Wi-Fi. There is a group chat about you. You are not in it.' }[street.homes];
  if (words) log(state, 'info', words, true);
}
export const streetIncome = (state) => state.street.homes * 3;
export const streetUp = (state) => state.street.homes * 0.15;
export function shareWifi(state, open) {
  if (state.stage < 4) return { ok: false, text: 'Your Wi-Fi does not reach the hedge yet' };
  const { street } = state;
  street.open = open === true;
  if (street.open) return { ok: true, text: 'There is no password now. The network is called "Ask At No. 3".' };
  const { homes } = street;
  street.homes = 0;
  if (homes) state.approval = clamp(state.approval - Math.min(5, homes / 4));
  if (homes) state.rep = Math.max(0, state.rep - homes * 3);
  const text = homes ? `You changed the password. ${homes} front doors opened at the same moment.` : 'The Wi-Fi has a password again.';
  log(state, homes ? 'warn' : 'info', text);
  return { ok: true, text };
}
