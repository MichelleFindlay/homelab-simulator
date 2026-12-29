// Screwdrivers: the shelf in the shop, the window you get by picking one up, and the small card when one starts talking.
import { h, s, button } from './dom.js';
import { money } from './format.js';
import { facts, reason, status } from './panels.js';
import { DRIVERS, HOARD_AT } from '../data/drivers.js';
import { bare, driverNow, driverOf, dropChance, segueNow, whyNotBuyDriver } from '../engine/driver.js';

const percent = (n) => `${Math.round(n * 100)}%`;
const SHAPES = {
  butter: (c, t) => [s('path', { d: 'M14 45h38v8H18q-5 0-4-8z', fill: c }), s('path', { d: 'M52 44h42q12 1 12 6t-10 4H52z', fill: t })],
  freebie: (c) => [s('path', { d: 'M22 34v26h9V43h62v-9z', fill: c }), s('path', { d: 'M31 43h62', stroke: '#0003', 'stroke-width': 1.5 })],
  good: (c, t) => [s('rect', { x: 14, y: 39, width: 40, height: 20, rx: 8, fill: c }), s('path', { d: 'M20 45h28M20 53h28', stroke: '#0004', 'stroke-width': 2 }), s('path', { d: 'M54 46h42l8 -2v10l-8 -2H54z', fill: t })],
  // It bends in the middle, as a change of subject does.
  segue: (c, t) => [s('circle', { cx: 24, cy: 40, r: 12, fill: c }), s('path', { d: 'M24 40C44 40 40 58 60 56', stroke: c, 'stroke-width': 13, fill: 'none', 'stroke-linecap': 'round' }), s('path', { d: 'M64 56h34l7 -3v7l-7 -3H64z', fill: t, stroke: t, 'stroke-width': 2 })],
  limited: (c, t) => [s('path', { d: 'M12 49l10 -13h26l10 13l-10 13H22z', fill: c }), s('path', { d: 'M22 36l8 13l-8 13M48 36l-8 13l8 13M30 49h10', stroke: '#fff7', 'stroke-width': 1.5, fill: 'none' }), s('path', { d: 'M58 46h38l9 3l-9 3H58z', fill: t })],
  mini: (c, t) => [s('circle', { cx: 42, cy: 42, r: 8, fill: c }), s('path', { d: 'M42 42C54 42 52 54 64 53', stroke: c, 'stroke-width': 8, fill: 'none', 'stroke-linecap': 'round' }), s('path', { d: 'M66 53h16', stroke: t, 'stroke-width': 4 })],
};
const picture = (def) => s('svg', { viewBox: '0 0 120 90', class: 'pic', 'aria-hidden': 'true' }, s('ellipse', { cx: 60, cy: 72, rx: 42, ry: 4, fill: '#0002' }), SHAPES[def.id](def.handle, def.tip));

const tier = (def) => (def.tier ? `Tier ${def.tier} of 5` : 'Pocket spare');
const specs = (def) => [tier(def), def.speed ? `Fixes ${percent(def.speed)} quicker` : 'Fixes no quicker', def.sanity && `Sanity +${def.sanity} for each Fix that works`, `Dropped ${percent(dropChance(def))} of the time, ${percent(dropChance(def, 1e9))} over expensive kit`, def.sponsored && 'May mention somebody'].filter(Boolean);

/** The aisle in the shop. */
export function driverShelf(state) {
  const lost = (id) => state.driver.lost.some((x) => x.id === id);
  const now = driverNow(state);
  return h('ul', { class: 'products', 'aria-label': 'Screwdrivers', 'data-key': 'g-drivers' }, DRIVERS.filter((x) => x.stage <= state.stage).map((def) => {
    const why = whyNotBuyDriver(state, def.id);
    const n = state.driver.have[def.id] ?? 0;
    return h('li', { class: 'product', 'data-key': def.id },
      h('div', { class: 'pic-box' }, picture(def)), h('h4', {}, def.name), n ? h('p', {}, status({ glyph: '✓', level: 'ok' }, `Yours${n > 1 ? `, and ${n - 1} spare` : ''}. ${now === def ? 'In use, on the workbench' : 'In the pot on the workbench'}`)) : h('p', { class: 'dim' }, lost(def.id) ? 'You had one. It is lost' : 'You have not got one'), h('p', { class: 'price' }, money(def.price)), h('p', { class: 'blurb' }, def.desc),
      h('p', { class: 'spec' }, specs(def).join(' · ')),
      h('div', { class: 'buy' }, n && now !== def ? button('Use this one', 'holdDriver', { arg: def.id, kind: 'buy-btn', attrs: { 'aria-label': `Use the ${bare(def)}` } }) : null,
        button(lost(def.id) ? 'Buy a replacement' : n ? 'Buy a spare' : 'Buy now', 'buyDriver', { arg: def.id, why, kind: n ? '' : 'buy-btn', attrs: { 'aria-label': `Buy: ${def.name}, ${money(def.price)}` } }), reason(why)));
  }));
}

/** What you get by looking at the one on the bench. */
export function driverWindow(state) {
  const now = driverNow(state);
  const { have, lost, drops, found, hoard } = state.driver;
  return { title: now ? now.name : 'No Screwdriver', nodes: [
    h('p', { 'data-key': 'say' }, now ? now.desc : 'You had one a minute ago. Everything still gets fixed, with a coin and a certain amount of language.'),
    now ? facts(specs(now)) : null,
    h('h3', { 'data-key': 'h1' }, 'The ones you can find'),
    Object.keys(have).length ? h('ul', { class: 'plain made-of', 'data-key': 'have' }, Object.entries(have).map(([id, n]) => h('li', { class: 'row between', 'data-key': id }, h('b', {}, driverOf.get(id).name, n > 1 ? ` × ${n}` : ''),
      now?.id === id ? status({ glyph: '●', level: 'ok' }, 'In your hand') : button('Use this one', 'holdDriver', { arg: id, small: true, attrs: { 'aria-label': `Use the ${bare(driverOf.get(id))}` } })))) : h('p', { class: 'empty', 'data-key': 'none' }, 'None.'),
    lost.length ? [h('h3', { 'data-key': 'h2' }, `The ones you cannot (${lost.length})`), h('ul', { class: 'plain', 'data-key': 'lost' }, lost.map((x, i) => h('li', { 'data-key': `${x.at}-${i}` }, `${driverOf.get(x.id).name}. Last seen ${x.where}.`)))] : null,
    h('p', { class: 'dim', 'data-key': 'tip' }, `Dropped ${drops}, back again ${found}. Buying a replacement always makes the lost one turn up. The drawer and the attic sometimes do it for nothing.${hoard === 1 ? ' The ones that come back are suspiciously clean.' : hoard === 2 ? ' You know who has the rest.' : found && found < HOARD_AT ? ' They come back cleaner than they went.' : ''}`),
    h('div', { class: 'row', 'data-key': 'shop' }, DRIVERS.filter((x) => x.stage <= state.stage).map((def) => { const why = whyNotBuyDriver(state, def.id); return button(`${def.name}, ${money(def.price)}`, 'buyDriver', { arg: def.id, small: true, why, attrs: { 'data-key': def.id, 'aria-label': `Buy: ${def.name}, ${money(def.price)}` } }); })),
  ] };
}

/** A word from somebody who does not exist. Nothing waits for it. */
export function segueCard(state) {
  const sponsor = segueNow(state);
  if (!sponsor) return null;
  return [h('p', { 'data-key': 'who' }, h('b', {}, 'Your screwdriver has something to say'), h('span', { class: 'dim' }, ' It will stop by itself.')), h('p', { 'data-key': 'line' }, sponsor.line),
    h('div', { class: 'row between', 'data-key': 'foot' }, h('span', { class: 'dim' }, `${sponsor.name}. Not a real company.`), button('Skip', 'skipSegue', { small: true, attrs: { title: 'N', 'aria-label': `Skip the word from ${sponsor.name}` } }))];
}
