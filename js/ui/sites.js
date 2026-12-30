// Every site the laptop's browser knows. when: whether its tab is there yet. at: for things you walk up to instead.
import { homePage, automationPage, clusterPage, natterPage, securityPage, smartPage } from './pages.js';
import { incidentsPanel, logPanel, networkPanel, powerPanel, servicesPanel, storagePanel } from './panels.js';
import { trentPage } from './trent.js';
import { radioPage } from './radio.js';
import { terminalPage } from './termpage.js';
import { auctionPage, gardenPage } from './later.js';
import { hardware, upgrades } from '../engine/content.js';
import { PLACES } from '../data/smart.js';

const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const SITES = [
  { id: 'home', label: 'Start', page: homePage, path: () => '' },
  { id: 'trent', label: 'Trent', page: trentPage, host: 'www.trent.example', path: (ui) => (ui.product ? slug((hardware.get(ui.product) ?? upgrades.get(ui.product)).name) : ui.kind ?? '') },
  { id: 'services', label: 'Services', page: servicesPanel, path: (ui) => ({ host: 'move/computers', vol: 'move/disks' }[ui.layout] ?? ui.category ?? '') },
  { id: 'storage', label: 'Storage', page: storagePanel, path: () => 'disks' },
  { id: 'incidents', label: 'Incidents', page: incidentsPanel, host: 'status.garage.lan', path: () => '' },
  { id: 'terminal', label: 'Terminal', page: terminalPage, host: 'lab.garage.lan', path: () => 'shell' },
  { id: 'natter', label: 'Natter', page: natterPage, host: 'natter.example', path: () => 'family' },
  { id: 'auction', label: 'Going Once', page: auctionPage, host: 'www.goingonce.example', path: () => 'near-you', when: (s) => s.stage >= 2 },
  { id: 'security', label: 'Security', page: securityPage, host: 'doorman.garage.lan', path: () => '', when: (s) => s.stage >= 2 },
  { id: 'automation', label: 'Automation', page: automationPage, path: () => 'flows', when: (s) => s.stage >= 2 },
  { id: 'smart', label: 'Smart Home', page: smartPage, host: 'house.garage.lan', path: (ui) => (PLACES[ui.place] ? ui.place : ''), when: (s) => s.stage >= 2 },
  { id: 'air', label: 'Radio', page: radioPage, host: 'radio.garage.lan', path: () => 'live', when: (s) => s.hw.some((x) => ['sdr', 'loranode'].includes(x.id)) },
  { id: 'garden', label: 'Garden', page: gardenPage, host: 'shed.garage.lan', path: () => '', when: (s) => s.stage >= 3 },
  { id: 'cluster', label: 'Cluster', page: clusterPage, path: () => 'vote', when: (s) => s.stage >= 5 },
  { id: 'power', label: 'Power', page: powerPanel, path: () => 'meter', at: true },
  { id: 'network', label: 'Network', page: networkPanel, host: '192.168.1.1', path: () => '', at: true },
  { id: 'log', label: 'Log', page: logPanel, path: () => 'today', at: true },
];
export const siteOf = (id) => SITES.find((x) => x.id === id);
/** walking: the meter, the router and the notebook are objects in the garage, so they have no tab. */
export const openSites = (state, walking) => SITES.filter((x) => (!x.when || x.when(state)) && !(walking && x.at));
export const addressOf = (site, ui) => `https://${site.host ?? `${site.id}.garage.lan`}/${site.path(ui)}`;
/** Your own sites are only as trusted as you are. */
export const trusted = (site, state) => Boolean(site.host?.endsWith('.example')) || state.upgrades.includes('autocert');
