import { ATTIC_UPGRADES } from '../data/attic.js';
import { STAGES } from '../data/stages.js';
import { links, upgrades } from './content.js';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

export const isLocalDevHost = (hostname) => LOCAL_HOSTS.has(hostname);

export function unlockToStage(state, target) {
  const stage = Math.min(STAGES.length, Math.max(state.stage, Math.floor(target)));
  if (stage > state.stage) {
    for (let i = state.stage; i < stage; i++) state.stageHours[i] = state.hour;
    state.stage = stage;
  }
  state.money = Math.max(state.money, 100_000);
  state.rep = Math.max(state.rep, 100_000);
  state.sanity = 100;
  state.approval = 100;
  state.chaos = 0;
  state.pendingChoice = null;
  state.ending = null;
}

export function unlockAllFeatures(state) {
  unlockToStage(state, STAGES.length);
  state.upgrades = [...new Set([...state.upgrades, ...upgrades.keys()])];
  state.attic.upgrades = [...new Set([...state.attic.upgrades, ...ATTIC_UPGRADES.map(({ id }) => id)])];
  state.links = [...links.values()].filter((link) => link.leased).map(({ id }) => id);
  state.isp.nextRequestAt = state.hour;
}
