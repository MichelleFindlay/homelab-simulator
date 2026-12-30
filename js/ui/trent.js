// Trent: everything from A to Trent. The shop, which has decided it is a website of some importance.
import { h, button } from './dom.js';
import { driverShelf } from './driver.js';
import { printerStrip } from './printer.js';
import { icon, picture } from './icons.js';
import { gigabytes, money } from './format.js';
import { byStage, effectFacts, laterNote, linkCards, reason, status } from './panels.js';
import { REVIEWS, REVIEW_POOL, TRENT_JOKES } from '../data/reviews.js';
import { hardware, services, upgrades } from '../engine/content.js';
import * as act from '../engine/actions.js';
import { jobFee, parcelDef, parcelName, whyNotRecycleAll } from '../engine/parcels.js';
import { PROTOCOLS } from '../engine/hub.js';
import { WINDOWS, windowAt } from '../engine/changes.js';
import { clockText, dateText, durationText } from '../engine/calendar.js';
import { hashSeed } from '../engine/rng.js';
import { BALANCE } from '../data/balance.js';
import { STANDBY } from '../data/links.js';

const HARD = { compute: 'Computers', storage: 'Storage', network: 'Networking', power: 'Power', cooling: 'Cooling and Tidying', smarthome: 'Smart Home' };
const KINDS = { ...HARD, drivers: 'Screwdrivers', fit: 'Things to Fit', visit: 'Transportation', learn: 'Learning' };
const kindOf = (def) => (hardware.has(def.id) ? def.kind : act.arrivesInBox(def) ? 'fit' : def.visit ? 'visit' : 'learn');
const HINT = { drivers: 'These come through the letterbox. If you have lost one, so does that.', visit: 'They bring their own van, so there is nothing to carry.', learn: 'Paid for in Reputation. Nobody can see you learning, but it shows.', fit: 'Improvements. These arrive in a box, and go in when you say so.' };
const SPOTS = { outside: 'Stands by the garage door', roof: 'Goes on the garage roof', mast: 'Goes on a pole outside, by the garage door', dish: 'Goes on a pole outside, up by the roof', nook: 'Goes on the garage wall, by the router', ap: 'Goes on the garage wall, then the kitchen and landing ceilings', cam: 'Watches the drive, then the garden, then the hall', wall: 'Goes on the garage wall', house: 'Lives on the small shelf over the workbench, or indoors', garden: 'Goes in the garden, by the shed' };
const defOf = (id) => hardware.get(id) ?? upgrades.get(id);

export const itemFacts = (def, state) => {
  const [low, high] = def.watts;
  return [def.cpu && `${def.cpu} processor`, def.ram && `${def.ram} GB memory`, def.gb && `${gigabytes(def.gb)} disk${def.redundant ? ', mirrored' : ''}`,
    def.portsAdded && `Adds ${def.portsAdded} ports`, def.genW && `Makes up to ${def.genW.toLocaleString('en-GB')} W`, def.solarW && `Up to ${def.solarW.toLocaleString('en-GB')} W in full sun`, effectFacts(def.effects),
    def.hub && 'Home Assistant inside, so it works when the lab does not', def.stick && 'Speaks Zigbee or Thread, one of them', def.radio && `Speaks ${def.radio.map((p) => PROTOCOLS[p].name).join(' and ')}`,
    high > 0 && (low === high ? `Uses ${low} W` : `Uses ${low} to ${high} W`), def.spot ? SPOTS[def.spot] : def.u ? `${def.u}U of rack` : `${def.cells} shelf space`, def.gpu && 'Has a GPU', def.tags?.includes('ntp') && ['Needs the GPS antenna', 'Fixes 10% quicker', 'Slows Chaos'], def.tags?.includes('gps') && 'For the time server', def.tags?.includes('lora') && ['Works with no internet and no mains', 'Four people to talk to', 'Favours, once they know you'], def.tags?.includes('sdr') && ['Listens to one thing at a time', 'Better with the listening antenna'], def.tags?.includes('aerial') && ['For the USB radio stick', 'Five times the range'],
    ...STANDBY.filter((x) => def.tags?.includes(x.kit)).map((x) => [`Backup internet, ${money(x.monthly)} a month`, 'Takes over by itself', `${x.up} Mbps up`]), def.poe && `${def.poe} W for things with no plug`, def.poeW && `Needs ${def.poeW} W from a PoE switch`, def.tags?.includes('ap') && 'Household +1.5', def.tags?.includes('cam') && 'Break-ins 12% less likely', def.tags?.includes('tengig') && ['Moves take a third of the time', 'Pool and cluster copy three times quicker', `${money(BALANCE.fibre.cost)} for each thing you connect`],
    def.ups && `Stores ${(def.ups.wh / 1000).toFixed(1)} kWh, carries ${def.ups.maxW.toLocaleString('en-GB')} W`, def.ports && 'Uses 1 port', def.noise > 0 && `Noise ${def.noise}`,
    def.max && `Limit ${def.max}`, state.hw.some((x) => x.id === def.id) && `You own ${state.hw.filter((x) => x.id === def.id).length}`].flat().filter(Boolean);
};
const upgradeFacts = (def) => [...effectFacts(def.effects), def.after && `Follows ${upgrades.get(def.after).name}`, def.requiresService && `Needs ${services.get(def.requiresService).name}`,
  def.requiresLeasedLine && 'Needs a leased line',
  def.requiresLink && `Needs ${def.requiresLink === 'lease-a' || def.requiresLink === 'lease-b' ? 'a leased line' : def.requiresLink}`,
  def.requiresLinks?.length && 'Needs both independent leased lines',
  def.requiresAnyUpgrade?.length && `Needs ${def.requiresAnyUpgrade.map((id) => upgrades.get(id).name).join(' or ')}`,
  def.blocks?.length && `Prevents ${def.blocks.length === 1 ? 'one kind' : `${def.blocks.length} kinds`} of incident`].filter(Boolean);
const factsOf = (def, state) => (hardware.has(def.id) ? itemFacts(def, state) : upgradeFacts(def));
const priceOf = (def) => (hardware.has(def.id) ? money(def.price) : [def.money && money(def.money), def.rep && `${def.rep.toLocaleString('en-GB')} Reputation`].filter(Boolean).join(' + ') || 'Free');

const roll = (id, n) => (hashSeed(`trent:${id}`) >>> 3) % n;
function stars(id) {
  const score = REVIEWS[id] ? REVIEWS[id][0] - 0.5 + roll(id, 5) / 10 : 3.1 + roll(id, 19) / 10;
  const shown = Math.min(5, score);
  return h('p', { class: 'stars' }, h('span', { class: 'star-row', 'aria-hidden': 'true', style: `--full:${(shown / 5) * 100}%` }, '★★★★★'), h('span', {}, `${shown.toFixed(1)}`, h('span', { class: 'sr' }, ' out of 5 stars')), h('span', { class: 'dim' }, `${(37 + roll(`${id}n`, 4100)).toLocaleString('en-GB')} opinions`));
}
const arrives = (def) => ({ visit: 'Comes round straight away', learn: 'Starts straight away' }[kindOf(def)] ?? 'Left on the drive in a day or three');

function buy(def, state) {
  const hard = hardware.has(def.id);
  const why = hard ? act.whyNotOrder(state, def.id) : act.whyNotUpgrade(state, def.id);
  const label = hard || act.arrivesInBox(def) ? 'Buy now' : def.visit ? 'Book' : 'Learn it';
  return h('div', { class: 'buy' }, button(label, hard ? 'order' : 'upgrade', { arg: def.id, why, kind: 'buy-btn', attrs: { 'aria-label': `${label}: ${def.name}, ${priceOf(def)}` } }), reason(why));
}
function product(def, state) {
  return h('li', { class: 'product', 'data-key': def.id },
    h('div', { class: 'pic-box' }, picture(def, !hardware.has(def.id))),
    h('h4', {}, h('button', { type: 'button', class: 'linky', 'data-act': 'product', 'data-arg': def.id }, def.name)),
    stars(def.id), h('p', { class: 'price' }, priceOf(def)), h('p', { class: 'blurb' }, def.desc),
    h('p', { class: 'spec' }, factsOf(def, state).slice(0, 4).join(' · ')), buy(def, state));
}
const grid = (list, state, label) => h('ul', { class: 'products', 'aria-label': label, 'data-key': `g-${label}` }, list.map((def) => product(def, state)));

function productPage(def, state, all) {
  const own = REVIEWS[def.id];
  const pool = [0, 1].map((i) => REVIEW_POOL[(roll(def.id, REVIEW_POOL.length) + i * 7) % REVIEW_POOL.length]);
  const more = all.filter((x) => x !== def && kindOf(x) === kindOf(def)).sort((a, b) => roll(def.id + a.id, 1e6) - roll(def.id + b.id, 1e6)).slice(0, 4);
  return [
    h('p', { class: 'crumbs', 'data-key': 'crumbs' }, button('Trent', 'trentKind', { arg: '', small: true, kind: 'linky' }), ' › ', button(KINDS[kindOf(def)], 'trentKind', { arg: kindOf(def), small: true, kind: 'linky' }), ` › ${def.name}`),
    h('div', { class: 'product-page', 'data-key': `page-${def.id}` },
      h('div', { class: 'pic-box big' }, picture(def, !hardware.has(def.id))),
      h('div', { class: 'product-about' }, h('h2', {}, def.name), stars(def.id), h('p', {}, def.desc), h('ul', {}, factsOf(def, state).map((f) => h('li', {}, f)))),
      h('div', { class: 'buy-box' }, h('p', { class: 'price' }, priceOf(def)), h('p', { class: 'dim' }, arrives(def)), state.upgrades.includes(def.id) ? status({ glyph: '✓', level: 'ok' }, 'You have this') : buy(def, state), h('p', { class: 'dim' }, TRENT_JOKES[roll(def.id, TRENT_JOKES.length)]))),
    h('h3', { 'data-key': 'rh' }, 'What people said'),
    h('ul', { class: 'reviews', 'data-key': 'reviews' }, [own, ...pool].filter(Boolean).map(([n, who, text]) => h('li', {}, h('p', { class: 'stars' }, h('span', { class: 'star-row', 'aria-hidden': 'true', style: `--full:${n * 20}%` }, '★★★★★'), h('span', { class: 'sr' }, `${n} out of 5 stars. `), h('b', {}, who)), h('p', {}, text)))),
    more.length ? [h('h3', { 'data-key': 'mh' }, 'People who bought this also regretted'), grid(more, state, 'Also regretted')] : null,
  ];
}

/** When upgrades go in. Also used on the Automation page, where the bookings are. */
export function windowPicker(state) {
  return h('fieldset', { class: 'picker', 'data-key': 'window' }, h('legend', {}, 'When should upgrades go in?'),
    Object.entries(WINDOWS).map(([id, w]) => h('button', { type: 'button', class: 'pick-card', 'data-act': 'window', 'data-arg': id, 'data-key': id, 'aria-pressed': String(state.window === id) },
      h('b', {}, w.name), h('span', {}, w.hint), id === 'day' ? null : h('span', { class: 'num' }, `Next: ${clockText(windowAt(state, id))}`))));
}
export const booked = (state) => (state.changes.length ? h('ul', { class: 'plain', 'data-key': 'booked' }, state.changes.map((c) => h('li', { 'data-key': c.id }, h('b', {}, upgrades.get(c.id).name), h('span', { class: 'dim' }, ` ${clockText(c.at)}, in ${durationText(Math.max(1, c.at - state.hour))}`)))) : null);

function orders(state, ui) {
  const words = (p) => {
    if (p.where === 'transit') return `On its way, about ${durationText(Math.max(1, p.at - state.hour))}`;
    if (p.where === 'bench') return p.ready ? 'Mended, on the bench' : `On the bench, ${durationText(Math.max(1, p.at - state.hour))} left`;
    return { drive: 'Left on the drive', garage: 'On the garage floor', shelf: 'On the storage shelf', carried: 'In your hands' }[p.where];
  };
  const list = state.parcels.filter((p) => p.kind !== 'cardboard');
  const why = whyNotRecycleAll(state);
  return [
    h('h2', {}, 'Your Parcels'),
    list.length ? h('ul', { class: 'cards' }, list.map((p) => {
      const waiting = p.where === 'transit' || (p.where === 'bench' && !p.ready);
      const verb = p.kind !== 'job' ? 'Carry it in and fit it' : p.ready ? 'Hand it back' : 'Put it on the bench';
      const step = p.where === 'transit' ? 1 : p.where === 'drive' ? 2 : 3;
      return h('li', { 'data-key': `p${p.uid}`, class: 'card order' },
        p.kind === 'job' ? null : h('div', { class: 'pic-box small' }, picture(defOf(p.id), p.kind === 'upgrade')),
        h('div', {}, h('div', { class: 'row between' }, h('h4', {}, parcelName(p)), p.kind === 'job' ? h('span', { class: 'num' }, `Pays ${money(jobFee(state, parcelDef(p)))}`) : null),
          p.kind === 'job' ? h('p', { class: 'dim' }, parcelDef(p).note) : h('p', { class: 'steps', 'aria-hidden': 'true' }, ['Ordered', 'On its way', 'On the drive', 'Indoors'].map((w, i) => h('span', { class: i <= step ? 'on' : '' }, w))),
          h('div', { class: 'row' }, h('span', {}, words(p)), ui.walk || waiting ? null : button(verb, 'bringIn', { arg: p.uid, small: true }))));
    })) : h('p', { class: 'empty' }, 'Nothing on its way. We miss you.'),
    !ui.walk && state.cardboard ? h('div', { class: 'row' }, button(`Take ${state.cardboard} flattened ${state.cardboard === 1 ? 'box' : 'boxes'} to the recycling bag`, 'recycleAll', { small: true, why }), reason(why)) : null,
  ];
}

export function trentPage(state, d, ui) {
  const all = [...byStage(hardware, state), ...byStage(upgrades, state)];
  const mine = all.filter((x) => state.upgrades.includes(x.id));
  const sale = all.filter((x) => !state.upgrades.includes(x.id));
  const words = (ui.search.trent ?? '').trim().toLowerCase();
  const found = words ? sale.filter((x) => `${x.name} ${x.desc} ${KINDS[kindOf(x)]} ${factsOf(x, state).join(' ')}`.toLowerCase().includes(words)) : null;
  const kinds = Object.keys(KINDS).filter((k) => k === 'drivers' || sale.some((x) => kindOf(x) === k));
  const kind = kinds.includes(ui.kind) || ui.kind === 'orders' || ui.kind === 'broadband' ? ui.kind : null;
  const parcels = state.parcels.filter((p) => p.kind !== 'cardboard').length;
  const affordable = sale.filter((x) => !(hardware.has(x.id) ? act.whyNotOrder(state, x.id) : act.whyNotUpgrade(state, x.id)));
  const deal = (affordable.length ? affordable : sale)[hashSeed(`deal${Math.floor(state.hour / 72)}`) % (affordable.length || sale.length || 1)];
  const tab = (id, label) => h('button', { type: 'button', 'data-act': 'trentKind', 'data-arg': id, 'data-key': `k${id}`, 'aria-pressed': String((kind ?? '') === id && !found && !ui.product) }, label);
  const shownKinds = kind && kind !== 'orders' ? [kind] : kinds;
  const body = ui.product && all.some((x) => x.id === ui.product) && !found ? productPage(defOf(ui.product), state, sale)
    : found ? [h('h2', {}, `${found.length} ${found.length === 1 ? 'result' : 'results'} for "${words}"`), 'screwdrivers segue mini'.includes(words) ? button('See the screwdrivers', 'trentKind', { arg: 'drivers' }) : null, found.length ? grid(found, state, 'Results') : h('p', { class: 'empty' }, 'Nothing. Did you mean: toaster?')]
      : kind === 'orders' ? orders(state, ui)
        : kind === 'broadband' ? [h('h2', {}, 'Broadband'), linkCards(state)]
          : [
            !kind && deal ? h('div', { class: 'deal', 'data-key': 'deal' }, h('div', { class: 'pic-box' }, picture(deal, !hardware.has(deal.id))),
              h('div', {}, h('p', { class: 'deal-tag' }, 'Deal of the moment'), h('h2', {}, deal.name), h('p', {}, deal.desc), h('p', { class: 'dim' }, `Was ${priceOf(deal)}. Is ${priceOf(deal)}. ${TRENT_JOKES[hashSeed(deal.id) % TRENT_JOKES.length]}`), buy(deal, state))) : null,
            shownKinds.map((k) => {
              if (k === 'drivers') return h('section', { class: 'aisle', 'data-key': 'a-drivers' }, h('h2', {}, KINDS[k]), h('p', { class: 'dim' }, HINT[k]), driverShelf(state));
              const list = sale.filter((x) => kindOf(x) === k);
              return h('section', { class: 'aisle', 'data-key': `a-${k}` }, h('div', { class: 'row between' }, h('h2', {}, KINDS[k]), !kind && list.length > 5 ? button(`See all ${list.length}`, 'trentKind', { arg: k, small: true }) : null),
                HINT[k] ? h('p', { class: 'dim' }, HINT[k]) : null, k === 'fit' && state.stage > 1 && kind ? windowPicker(state) : null, grid(kind ? list : list.slice(0, 5), state, KINDS[k]));
            }),
            laterNote(hardware, state, 'products'),
            mine.length ? h('details', { 'data-key': 'mine' }, h('summary', {}, `Things you have already bought (${mine.length})`), h('ul', { class: 'owned' }, mine.map((x) => h('li', { 'data-key': x.id }, h('span', { 'aria-hidden': 'true' }, '✓ '), h('button', { type: 'button', class: 'linky', 'data-act': 'product', 'data-arg': x.id }, x.name))))) : null,
          ];
  return [
    h('div', { class: 'trent-head', 'data-key': 'head' },
      h('button', { type: 'button', class: 'trent-logo', 'data-act': 'trentKind', 'data-arg': '', 'aria-label': 'Trent, front page' }, h('span', {}, 'trent'), h('i', { 'aria-hidden': 'true' })),
      h('label', { class: 'trent-search' }, h('span', { class: 'sr' }, 'Search Trent'), h('input', { type: 'search', 'data-search': 'trent', placeholder: 'Search everything from A to Trent', autocomplete: 'off', spellcheck: 'false' }), icon('search')),
      h('div', { class: 'trent-me' }, h('span', {}, 'Your money'), h('b', { class: 'num' }, money(Math.floor(state.money)))),
      h('div', { class: 'trent-me' }, h('span', {}, 'Reputation'), h('b', { class: 'num' }, Math.floor(state.rep).toLocaleString('en-GB'))),
      h('button', { type: 'button', class: 'trent-orders', 'data-act': 'trentKind', 'data-arg': 'orders', 'aria-pressed': String(kind === 'orders') }, h('span', {}, 'Parcels'), h('b', { class: 'num' }, String(parcels)))),
    h('div', { class: 'trent-nav', role: 'group', 'aria-label': 'Departments', 'data-key': 'nav' }, tab('', 'Front page'), kinds.map((k) => tab(k, KINDS[k])), ui.walk ? null : tab('broadband', 'Broadband')),
    h('div', { class: 'trent-strip', 'data-key': 'strip' }, h('b', {}, 'Trent Eventually'), ' Free delivery on everything, whenever we get round to it.'),
    printerStrip(state),
    h('div', { class: 'trent-body', 'data-key': `body-${ui.product ?? ''}-${kind ?? ''}-${found ? 's' : ''}` }, body, h('p', { class: 'trent-foot dim' }, `Trent, ${dateText(state.hour)}. A shop, not the river. We have had letters.`)),
  ];
}
