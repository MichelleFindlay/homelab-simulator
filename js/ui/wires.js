// What a cable is doing: electricity down it, light through it, and what takes over when somebody digs one up.
import { h, button, bar } from './dom.js';
import { facts, reason, status } from './panels.js';
import { money, trimNumber } from './format.js';
import { BALANCE } from '../data/balance.js';
import { hardware, nameOf } from '../engine/content.js';
import { drawerOdds, fibreSwitch, fibreWorks, hasFibre, takesFibre, whyNotFibre } from '../engine/fibre.js';
import { cabinetSection } from './street.js';
import { skyShut, standbyLines } from '../engine/standby.js';

const good = (text) => status({ glyph: '●', level: 'ok' }, text);
const warn = (text) => status({ glyph: '▲', level: 'warn' }, text);
const bad = (text) => status({ glyph: '✕', level: 'bad' }, text);
const idle = (text) => status({ glyph: '○', level: 'off' }, text);

/** The internet that comes through the air. */
export function standbySection(state, d) {
  const lines = standbyLines(state);
  if (!lines.length) return null;
  const { network: n } = d;
  return h('div', { class: 'card', 'data-key': 'standby' }, h('h3', {}, 'When somebody digs up the cable'), lines.map(({ link, item, paid, up, why }) => {
    const cut = link.routes.some((r) => n.cut.has(r));
    const word = item.status === 'failed' ? bad('The box is dead') : !paid ? idle('Cancelled') : link.id === 'sat' && skyShut(state) ? bad('There is a storm between you and space')
      : cut ? bad('It cannot find anything to talk to') : n.active?.id === link.id ? warn('Carrying everything') : good('Ready, and will take over by itself');
    return h('div', { class: 'standby', 'data-key': link.id }, h('div', { class: 'row between' }, h('h4', {}, link.name), h('span', { class: 'num' }, `${money(link.monthly)}/mo`)), h('p', {}, word),
      facts([`${trimNumber(up)} Mbps up`, `${link.down} Mbps down`, `${link.latency} ms`, link.isp, why]),
      link.cap ? bar('Used this month', state.standby.used, BALANCE.standby.cap, `${Math.round(state.standby.used)} of ${BALANCE.standby.cap} GB`) : null,
      h('div', { class: 'row' }, paid ? button('Cancel it', 'standbyOff', { arg: link.id, small: true }) : button(`Sign up again, ${money(link.monthly)} a month`, 'standbyOn', { arg: link.id, small: true, kind: 'primary' }),
        h('span', { class: 'dim' }, link.cap ? `After ${BALANCE.standby.cap} GB it slows to ${BALANCE.standby.slow} Mbps. Half speed from 5 until 10, when the village is on its phones.` : 'No limit. No service in a storm.')));
  }), h('p', { class: 'dim', 'data-key': 'foot' }, 'Only the lab goes over the backup. Anybody who pays you for internet has to wait for the cable.'));
}

/** What runs off a PoE switch, and what does not. */
export function poeSection(state, d) {
  const { poe } = d;
  const off = (uid) => state.poe.off.includes(uid);
  return h('div', { class: 'card', 'data-key': 'poe' }, h('h3', {}, 'Electricity down the cable'),
    poe.switches.length ? bar('Power over Ethernet', poe.used, poe.budget, `${poe.used} of ${poe.budget} W`) : h('p', {}, bad('There is no PoE switch, so nothing here has any power')),
    poe.loads.length ? h('ul', { class: 'plain', 'data-key': 'loads' }, poe.loads.map(({ item, def, on, why }) => h('li', { 'data-key': item.uid, class: 'row between' }, on ? good(`${nameOf(item)}, ${def.poeW} W`) : bad(`${nameOf(item)}: ${why.toLowerCase()}`),
      button(off(item.uid) ? 'Port on' : 'Port off', off(item.uid) ? 'poeOn' : 'poeOff', { arg: item.uid, small: true, attrs: { 'aria-label': `${off(item.uid) ? 'Switch on' : 'Switch off'} the port for ${nameOf(item)}` } }))))
      : h('p', { class: 'empty', 'data-key': 'none' }, 'Nothing is asking for any. Trent has ceiling access points and cameras.'),
    poe.loads.length ? h('p', { class: 'dim', 'data-key': 'use' }, [poe.aps ? `Each access point is worth Household +${BALANCE.poe.ap}, and −${BALANCE.poe.apDark} in the dark.` : '', poe.cams ? ` Each camera makes a break-in ${Math.round((1 - BALANCE.poe.camRisk) * 100)}% less likely.` : '',
      ' While the lab is on battery, so are they.', poe.switches.length === 1 ? ' They all depend on one switch.' : '']) : null);
}

export function fibreSection(state) {
  const F = BALANCE.fibre;
  const able = state.hw.filter(takesFibre);
  const { plugs, uids } = state.fibre;
  return h('div', { class: 'card', 'data-key': 'fibre' }, h('h3', {}, 'What is on the fibre'),
    h('p', { 'data-key': 'say' }, !fibreSwitch(state) ? bad('No fibre switch') : !fibreWorks(state) ? bad('Every light is off. Everything has gone back to copper') : uids.length < 2 ? idle('It takes two. Connect a second thing, and moves between them are quick') : good(`${uids.length} of ${F.ports} places in use`)),
    h('ul', { class: 'plain', 'data-key': 'list' }, able.map((item) => { const on = hasFibre(state, item.uid); const why = on ? null : whyNotFibre(state, item.uid);
      return h('li', { 'data-key': item.uid, class: 'row between' }, on ? good(nameOf(item)) : idle(nameOf(item)), on ? h('span', { class: 'dim' }, 'On the fibre') : button(`Connect, ${money(F.cost)}`, 'fibreFit', { arg: item.uid, small: true, why, attrs: { 'aria-label': `Connect ${nameOf(item)} to the fibre` } })); })),
    able.length ? null : h('p', { class: 'empty', 'data-key': 'none' }, 'Nothing you own has anywhere to put the card.'),
    h('p', { 'data-key': 'drawer' }, plugs ? warn(`${plugs} ${plugs === 1 ? 'plug' : 'plugs'} in the drawer, for other people's switches. ${Math.round(drawerOdds(state) * 100)}% chance that one of them is right this time`) : idle('No spare plugs in the drawer. Give it time')),
    h('p', { class: 'dim', 'data-key': 'use' }, `Between two things on the fibre, moving a service takes ${F.hours.host} hour instead of 3, and its files ${F.hours.vol} instead of 6. Once every disk in the pool is on it, the pool moves ${F.poolPerHour} an hour instead of ${BALANCE.pool.perHour}, and a restore takes half as long. A wrong plug costs ${money(F.plug)}.`));
}
/** One line, for any computer or disk it could go in. */
export function fibreRow(state, item) {
  if (!takesFibre(item) || !fibreSwitch(state)) return null;
  const why = whyNotFibre(state, item.uid);
  return h('div', { class: 'row', 'data-key': 'fibrerow' }, hasFibre(state, item.uid) ? [good('On the fibre'), button('Take it off', 'fibreDrop', { arg: item.uid, small: true })] : [button(`Connect to the fibre, ${money(BALANCE.fibre.cost)}`, 'fibreFit', { arg: item.uid, why }), why ? reason(why) : h('span', { class: 'dim' }, 'If the plug fits.')]);
}
const has = (item, ...tags) => tags.some((tag) => hardware.get(item.id).tags.includes(tag));
/** Whatever of all that belongs with one device. */
export const wiresFor = (state, item, d) => [has(item, 'poe', 'poeload') ? poeSection(state, d) : null, has(item, 'tengig') ? fibreSection(state) : fibreRow(state, item), has(item, 'lte', 'dish') ? standbySection(state, d) : null, has(item, 'cabinet') ? cabinetSection(state, d) : null];
