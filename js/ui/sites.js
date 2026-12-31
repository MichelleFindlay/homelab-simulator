// Every site the laptop's browser knows. when: whether its tab is there yet. at: for things you walk up to instead.
import { homePage, automationPage, clusterPage, natterPage, securityPage, smartPage } from './pages.js';
import { incidentsPanel, logPanel, networkPanel, powerPanel, servicesPanel, storagePanel } from './panels.js';
import { KINDS, kindOf, trentPage } from './trent.js';
import { radioPage } from './radio.js';
import { terminalPage } from './termpage.js';
import { learnPage } from './learn.js';
import { SUBJECTS } from '../data/learning.js';
import { streetPage } from './street.js';
import { auctionPage, gardenPage } from './later.js';
import { hardware, upgrades } from '../engine/content.js';
import { PLACES } from '../data/smart.js';
import { CATEGORIES } from '../data/services.js';
import { h, button } from './dom.js';
import { icon } from './icons.js';

const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const SITES = [
  { id: 'home', label: 'Start', page: homePage, path: () => '' },
  { id: 'trent', label: 'Trent', page: trentPage, host: 'www.trent.example', path: (ui) => (ui.product ? slug((hardware.get(ui.product) ?? upgrades.get(ui.product)).name) : ui.kind ?? '') },
  { id: 'services', label: 'Services', page: servicesPanel, path: (ui) => ({ host: 'move/computers', vol: 'move/disks' }[ui.layout] ?? ui.category ?? '') },
  { id: 'storage', label: 'Storage', page: storagePanel, path: () => 'disks' },
  { id: 'incidents', label: 'Incidents', page: incidentsPanel, host: 'status.garage.lan', path: () => '' },
  { id: 'terminal', label: 'Terminal', page: terminalPage, host: 'lab.garage.lan', path: () => 'shell' },
  { id: 'learn', label: 'Learning', page: learnPage, host: 'www.eveningclasses.example', path: (ui) => (SUBJECTS[ui.subject] ? slug(SUBJECTS[ui.subject].name) : '') },
  { id: 'natter', label: 'Natter', page: natterPage, host: 'natter.example', path: () => 'family' },
  { id: 'auction', label: 'Going Once', page: auctionPage, host: 'www.goingonce.example', path: () => 'near-you', when: (s) => s.stage >= 2 },
  { id: 'security', label: 'Security', page: securityPage, host: 'doorman.garage.lan', path: () => '', when: (s) => s.stage >= 2 },
  { id: 'automation', group: 'house', label: 'Automation', page: automationPage, path: () => 'flows', when: (s) => s.stage >= 2 },
  { id: 'smart', group: 'house', label: 'Smart Home', page: smartPage, host: 'house.garage.lan', path: (ui) => (PLACES[ui.place] ? ui.place : ''), when: (s) => s.stage >= 2 },
  { id: 'air', group: 'house', label: 'Radio', page: radioPage, host: 'radio.garage.lan', path: () => 'live', when: (s) => s.hw.some((x) => ['sdr', 'loranode'].includes(x.id)) },
  { id: 'garden', group: 'house', label: 'Garden', page: gardenPage, host: 'shed.garage.lan', path: () => '', when: (s) => s.stage >= 3 },
  { id: 'cluster', label: 'Cluster', page: clusterPage, path: () => 'vote', when: (s) => s.stage >= 5 },
  { id: 'street', label: 'Street', page: streetPage, host: 'street.garage.lan', path: () => 'ring', when: (s) => s.stage >= 6 },
  { id: 'power', label: 'Power', page: powerPanel, path: () => 'meter', at: true },
  { id: 'network', label: 'Network', page: networkPanel, host: '192.168.1.1', path: () => '', at: true },
  { id: 'log', label: 'Log', page: logPanel, path: () => 'today', at: true },
];
const capital = (text) => text[0].toUpperCase() + text.slice(1);
const thing = (id) => hardware.get(id) ?? upgrades.get(id);
/** Where you are inside a site, from its front page down: [what it is called, the kind of page, if you can go back up to it]. Empty on the front page itself. */
export function trail(ui) {
  const kind = (id) => ({ orders: 'Parcels', broadband: 'Broadband' }[id] ?? KINDS[id]);
  switch (ui.tab) {
    case 'trent':
      if (ui.search.trent?.trim()) return [['Search results']];
      if (ui.product && thing(ui.product)) return [[KINDS[kindOf(thing(ui.product))], kindOf(thing(ui.product))], [thing(ui.product).name]];
      return ui.kind && kind(ui.kind) ? [[kind(ui.kind)]] : [];
    case 'services': return ui.layout ? [['Move services']] : CATEGORIES[ui.category] ? [[CATEGORIES[ui.category]]] : [];
    case 'learn': return SUBJECTS[ui.subject] ? [[SUBJECTS[ui.subject].name]] : [];
    case 'smart': return PLACES[ui.place] ? [[capital(PLACES[ui.place].replace('the ', ''))]] : [];
    default: return [];
  }
}
/** The way home from a page inside a site. Nothing, on a front page: you are there. */
export function crumbs(site, ui) {
  const steps = trail(ui);
  if (!steps.length) return null;
  return h('nav', { class: 'crumbs', 'aria-label': 'Where you are', 'data-key': 'crumbs' },
    button(`‹ ${site.label.endsWith('Home') ? site.label : `${site.label} home`}`, 'siteHome', { small: true, attrs: { 'data-key': 'home' } }),
    steps.map(([name, up], i) => [h('span', { 'aria-hidden': 'true', class: 'dim' }, '›'), up ? button(name, 'trentKind', { arg: up, small: true, kind: 'linky' }) : h('span', { 'aria-current': i === steps.length - 1 ? 'page' : null }, name)]));
}
export const siteOf = (id) => SITES.find((x) => x.id === id);
/** walking: the meter, the router and the notebook are objects in the garage, so they have no tab. */
export const openSites = (state, walking) => SITES.filter((x) => (!x.when || x.when(state)) && !(walking && x.at));
/** Sites that share a tab, and what the tab says. */
const GROUPS = { house: 'Home' };
export const tabOf = (id) => siteOf(id).group ?? id;
const within = (open, group) => { const all = open.filter((x) => x.group === group); return [...all.filter((x) => x.id === 'smart'), ...all.filter((x) => x.id !== 'smart')]; };
/** The tabs along the top: { id, label, to }. to: the site it opens, which for a shared tab is the one you were last on. */
export function tabsFor(open, last = {}) {
  const out = [];
  for (const site of open) {
    const id = tabOf(site.id);
    if (out.some((x) => x.id === id)) continue;
    const shared = site.group && within(open, id);
    out.push({ id, label: GROUPS[id] ?? site.label, to: shared ? (shared.find((x) => x.id === last[id]) ?? shared[0]).id : site.id });
  }
  return out;
}
/** The way between the sites behind one tab. Nothing, if there is only one. */
export function groupNav(site, open, lit) {
  if (!site.group) return null;
  const all = within(open, site.group);
  return all.length < 2 ? null : h('nav', { class: 'group-nav', 'aria-label': GROUPS[site.group], 'data-key': 'group' }, all.map((x) => h('button', { type: 'button', 'data-key': x.id, 'data-act': 'tab', 'data-arg': x.id, 'aria-current': x === site ? 'page' : null, class: x.id === lit && x !== site ? 'guide-here' : null }, icon(x.id, 16), x.label)));
}
export const addressOf = (site, ui) => `https://${site.host ?? `${site.id}.garage.lan`}/${site.path(ui)}`;
/** Your own sites are only as trusted as you are. */
export const trusted = (site, state) => Boolean(site.host?.endsWith('.example')) || state.upgrades.includes('autocert');
