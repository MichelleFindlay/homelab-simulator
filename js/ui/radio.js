// On the Air: the map of what is overhead, the pictures from the satellites, and the four people on the mesh.
import { h, s, button, bar } from './dom.js';
import { facts, reason, status } from './panels.js';
import { BALANCE } from '../data/balance.js';
import { CHANNELS, VILLAGE } from '../data/air.js';
import { durationText } from '../engine/calendar.js';
import { hashSeed } from '../engine/rng.js';
import { WEATHER, weatherAt } from '../engine/weather.js';
import { meshNode, villagerOf, whyNotAsk, whyNotSay } from '../engine/mesh.js';

const R = BALANCE.radio;
const good = (text) => status({ glyph: '●', level: 'ok' }, text);
const warn = (text) => status({ glyph: '▲', level: 'warn' }, text);
const bad = (text) => status({ glyph: '✕', level: 'bad' }, text);
const idle = (text) => status({ glyph: '○', level: 'off' }, text);
const ago = (state, hour) => (state.hour - hour < 1 ? 'just now' : `${durationText(state.hour - hour)} ago`);

/** The garage is in the middle, and north is up. */
function skyMap(radio) {
  const far = radio.feeding ? R.shared : R.range;
  const at = (km) => (km / far) * 112;
  return s('svg', { viewBox: '-120 -120 240 240', class: 'plane-map', role: 'img', 'aria-label': `${radio.planes.length} aeroplanes on the map` },
    s('clipPath', { id: 'map-edge' }, s('circle', { r: 114 })), s('circle', { r: 114, class: 'sea' }), s('g', { 'clip-path': 'url(#map-edge)' }, s('path', { d: 'M-44 -120Q-20 -76 -40 -40T-14 10Q26 18 20 48T-40 84Q-86 96 -76 62T-62 4T-84 -50T-70 -120z', class: 'land' }), s('path', { d: 'M120 -30Q74 -34 70 4T44 74Q34 104 74 120H120z', class: 'land' })),
    [100, 200, 300, 400, 500].filter((km) => km < far).map((km) => [s('circle', { r: at(km), class: 'ring' }), s('text', { x: 2, y: -at(km) - 2, class: 'ringname' }, `${km} km`)]),
    s('circle', { r: Math.min(114, at(radio.range)), class: 'reach' }), s('path', { d: 'M-5 3L0 -4L5 3V7H-5z', class: 'home' }),
    radio.planes.map((p) => s('g', { 'data-key': p.id, class: `plane${p.odd ? ' odd' : ''}${p.mine ? '' : ' theirs'}`, style: `transform:translate(${at(p.x).toFixed(1)}px,${(-at(p.y)).toFixed(1)}px)` },
      s('path', { transform: `rotate(${((p.way * 180) / Math.PI).toFixed(0)})`, d: 'M0 -6L1.300 -1.500L7 2V3.500L1.300 2L1 5L3 6.500V7.500L0 6.800L-3 7.500V6.500L-1 5L-1.300 2L-7 3.500V2L-1.300 -1.500z' }), p.km < far * 0.75 ? s('text', { x: 8, y: 3 }, p.call) : null)));
}
function planeCard(state, radio) {
  const near = radio.planes.slice(0, 8);
  return h('div', { class: 'card', 'data-key': 'planes' }, h('div', { class: 'row between' }, h('h3', {}, 'Overhead'), h('span', { class: 'num' }, `${state.radio.spotted.toLocaleString('en-GB')} heard so far`)),
    h('div', { class: 'sky-face' }, skyMap(radio), h('table', { class: 'planes' }, h('tbody', {}, near.length ? near.map((p) => h('tr', { 'data-key': p.id, class: p.odd ? 'odd' : '' }, h('td', { class: 'num' }, p.call), h('td', {}, p.airline ? `${p.airline}, ${p.from} to ${p.to}` : p.kind, h('small', { class: 'dim' }, p.airline ? p.kind : 'Nobody has filed anything')), h('td', { class: 'num' }, `${p.feet.toLocaleString('en-GB')} ft`), h('td', { class: 'num' }, `${Math.round(p.km)} km`)))
      : h('tr', { 'data-key': 'none' }, h('td', {}, 'Nothing near enough. They are up there. They are just not up here.'))))),
    h('div', { class: 'row', 'data-key': 'feed' }, button(state.radio.feed ? 'Stop swapping' : 'Swap with strangers', state.radio.feed ? 'feedOff' : 'feedOn', { kind: state.radio.feed ? '' : 'primary' }),
      radio.feeding ? good(`Swapping. Reputation +${radio.rep} a day, and you can see theirs, in blue`) : state.radio.feed ? bad('Nothing is getting out: the internet is off') : h('span', { class: 'dim' }, `Send them what you hear, and see what they do. Reputation +${radio.antenna ? R.feed : R.feedIndoors} a day.`)));
}

/** A picture from a satellite: drawn a line at a time, with some of the lines missing. */
function photo(state, p) {
  const roll = (n) => (hashSeed(`${state.seed}${p.hour}${n}`) % 1000) / 1000;
  const clouds = { fair: 3, rain: 9, storm: 13, frost: 6, heatwave: 1 }[p.weather];
  return h('figure', { class: 'sat-photo', 'data-key': p.hour }, s('svg', { viewBox: '0 0 120 90', role: 'img', 'aria-label': `The country from space. ${WEATHER[p.weather].name}` }, s('rect', { width: 120, height: 90, fill: '#2b2f31' }),
    s('path', { d: 'M52 8q14 6 8 18q12 8 6 20q12 10 4 24q-16 12-34 6q8-10 2-18q8-8 2-18q-6-14 12-32z', fill: '#75797b' }), Array.from({ length: clouds }, (_, i) => s('ellipse', { cx: roll(`x${i}`) * 120, cy: roll(`y${i}`) * 90, rx: 9 + roll(`r${i}`) * 20, ry: 4 + roll(`h${i}`) * 7, fill: '#eef1f1', opacity: 0.5 + roll(`o${i}`) * 0.4, transform: `rotate(-20 60 45)` })),
    p.weather === 'storm' ? s('path', { d: 'M60 45q8-10 18 0t-10 22q-22 6-30-14t18-34q28-8 42 14', fill: 'none', stroke: '#fff', 'stroke-width': 6, opacity: 0.75 }) : null,
    Array.from({ length: 5 }, (_, i) => s('rect', { x: 0, y: roll(`l${i}`) * 88, width: 120, height: 0.8 + roll(`w${i}`) * 1.6, fill: i % 2 ? '#fff' : '#000', opacity: 0.55 }))), h('figcaption', { class: 'dim' }, `${ago(state, p.hour)}. ${WEATHER[p.weather].name}`));
}
function weatherCard(state, radio) {
  const { photos } = state.radio;
  return h('div', { class: 'card', 'data-key': 'weather' }, h('h3', {}, 'From the weather satellites'),
    h('p', { 'data-key': 'say' }, radio.pass !== null ? good(`Listening. The next one goes over in ${durationText(radio.pass - state.hour)}`) : radio.tuned.includes('weather') ? bad('They are too faint without the antenna outside') : idle('No radio is tuned to them')),
    photos.length ? h('div', { class: 'photos', 'data-key': 'photos' }, photos.map((p) => photo(state, p))) : null,
    radio.forecast ? h('ol', { class: 'forecast', 'data-key': 'days' }, [1, 2, 3].map((n) => { const w = WEATHER[weatherAt(state, state.hour + n * 24)]; return h('li', { 'data-key': n }, h('b', {}, n === 1 ? 'Tomorrow' : `In ${n} days`), h('span', {}, w.name)); })) : h('p', { class: 'dim', 'data-key': 'nodays' }, 'Each picture is good for three days of forecast.'));
}
function tuner(state, radio) {
  return h('div', { class: 'card', 'data-key': 'tuner' }, h('h3', {}, radio.sticks > 1 ? 'The radios' : 'The radio'),
    h('p', { 'data-key': 'say' }, !radio.on ? idle('No power') : radio.deaf ? bad('Nothing but a loud electrical buzz') : radio.antenna ? good(`On the antenna outside. It hears ${R.range} km`) : warn(`On the little aerial that came with it. It hears ${R.indoors} km, and the kettle`)),
    Array.from({ length: radio.sticks }, (_, slot) => h('fieldset', { class: 'picker', 'data-key': `s${slot}` }, h('legend', {}, radio.sticks > 1 ? `Radio ${slot + 1} is listening to` : 'Listening to'), Object.entries(CHANNELS).map(([id, c]) => h('button', { type: 'button', class: 'pick-card', 'data-key': id, 'data-act': 'tune', 'data-arg': `${slot}:${id}`, 'aria-pressed': String(state.radio.tune[slot] === id) },
      h('b', {}, c.name), h('span', { class: 'num' }, c.mhz), h('span', {}, c.hint))))),
    radio.sticks === 1 ? h('p', { class: 'dim', 'data-key': 'more' }, 'One stick listens to one thing. Trent will sell you another.') : null);
}
function meshCard(state, d) {
  const node = meshNode(state);
  const { mesh } = state;
  const dark = !d.network.up || !d.power.on;
  return h('div', { class: 'card', 'data-key': 'mesh' }, h('h3', {}, 'The village'),
    h('p', { 'data-key': 'say' }, !node ? bad('The mesh radio is not working') : dark ? good('Everything else is off. This is not') : good('Four people in range, and a hill')),
    h('div', { class: 'mesh-face', 'data-key': 'face' }, h('ol', { class: 'mesh-log', 'aria-label': 'Messages', 'data-key': 'log' }, mesh.msgs.length ? mesh.msgs.slice(-9).map((m, i) => h('li', { 'data-key': `${m.hour}-${m.from}-${i}`, class: m.from ? 'them' : 'me' }, h('b', {}, m.from ? villagerOf(m.from).name : 'You'), h('span', {}, m.text), h('small', { class: 'dim' }, ago(state, m.hour)))) : h('li', { class: 'dim', 'data-key': 'none' }, 'Nobody has said anything yet. They are waiting to see if you do.')),
      h('ul', { class: 'cards', 'data-key': 'who' }, VILLAGE.map((v) => { const who = mesh.who[v.id]; const [hi, ask] = [whyNotSay(state, v.id), whyNotAsk(state, v.id)];
        return h('li', { class: 'card', 'data-key': v.id }, h('div', { class: 'row between' }, h('h4', {}, v.name), h('span', { class: 'dim' }, v.where)), bar('How well you know each other', who.warm, BALANCE.mesh.mostWarm, `${who.warm} of ${BALANCE.mesh.mostWarm}`, { warnAt: 9, badAt: 9 }),
          h('p', { class: 'dim' }, `${v.help}.`), h('div', { class: 'row' }, button('Say hello', 'meshSay', { arg: v.id, why: hi, small: true, attrs: { 'aria-label': `Say hello to ${v.name}` } }), button(v.ask, 'meshAsk', { arg: v.id, why: ask, small: true, kind: ask ? '' : 'primary' })), hi || ask ? reason(hi === ask ? hi : [...new Set([hi, ask].filter(Boolean))].join('. ')) : null); }))),
    h('p', { class: 'dim', 'data-key': 'foot' }, `Say hello once a day. After ${BALANCE.mesh.warm} times they will do you a favour, once a week each. Passing messages on is worth Reputation +${BALANCE.mesh.relay} a day, and the household feels better in a power cut.`));
}

export function radioPage(state, d) {
  const { radio } = d;
  return [
    h('div', { class: 'site-head', 'data-key': 'head' }, h('div', {}, h('h2', {}, 'On the Air'), h('p', { class: 'dim' }, 'Everything that is being shouted past the house, and four people being civil.'))),
    radio.listening ? planeCard(state, radio) : null, radio.sticks && (radio.tuned.includes('weather') || state.radio.photos.length) ? weatherCard(state, radio) : null,
    radio.tuned.includes('house') ? h('div', { class: 'card', 'data-key': 'house' }, h('h3', {}, 'The neighbourhood'), h('p', {}, good('Listening to doorbells, tyres, fridges and one garden sprinkler')), h('p', { class: 'dim' }, `If next door take in a parcel you will hear their bell, and have it back in ${R.heard} hours instead of ${BALANCE.delivery.neighbourHours}. The rest goes in the log. Some of it you may wish you had not heard.`)) : null,
    state.hw.some((x) => x.id === 'loranode') ? meshCard(state, d) : null,
    radio.sticks ? tuner(state, radio) : null,
    !radio.sticks ? h('p', { class: 'dim', 'data-key': 'sdr' }, 'A USB radio stick would hear aeroplanes, weather satellites and next door\'s doorbell. Trent sells them, from The Cupboard onwards.') : null,
  ];
}
/** For the thing itself: a few words, and where to see the rest. */
export function radioSection(state, d, tag) {
  const { radio } = d;
  if (tag === 'lora') return h('div', { class: 'card', 'data-key': 'air' }, h('h3', {}, 'The village mesh'), h('p', {}, meshNode(state) ? good('In touch, on its own sunshine') : bad('Not working')), state.mesh.msgs.length ? h('blockquote', {}, state.mesh.msgs.at(-1).text) : null, h('p', { class: 'dim' }, 'Messages are on the laptop, under Radio.'));
  return h('div', { class: 'card', 'data-key': 'air' }, h('h3', {}, 'The listening post'), !radio.sticks ? warn('An antenna with nobody on the other end. It needs a USB radio stick') : !radio.on ? idle('No power') : radio.deaf ? bad('Nothing but buzz') : good(`Listening to ${radio.tuned.map((id) => CHANNELS[id].name.toLowerCase()).join(' and ')}`),
    facts([radio.listening && `${radio.planes.length} on the map`, `${state.radio.spotted.toLocaleString('en-GB')} aeroplanes heard`, radio.antenna ? `${R.range} km` : `${R.indoors} km, without the antenna`]), h('p', { class: 'dim' }, 'The map is on the laptop, under Radio.'));
}
