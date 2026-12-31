// Your own fibre: the map of the ring, where to dig next, and the test at the end.
import { h, s, button, bar } from './dom.js';
import { effectFacts, facts, reason, status } from './panels.js';
import { money } from './format.js';
import { BALANCE } from '../data/balance.js';
import { RING, STOPS, STRETCHES } from '../data/ring.js';
import { NEIGHBOURS, TEMPER } from '../data/neighbours.js';
import { favourOf, staying, storySoFar } from '../engine/stories.js';
import { connected, minding, whyNotVisit } from '../engine/neighbours.js';
import { ISP_MAX_HOMES, ISP_MONTHLY_PER_HOME } from '../data/isp.js';
import { links } from '../engine/content.js';
import * as act from '../engine/actions.js';
import { drillStatus } from '../engine/drills.js';
import { ispReady } from '../engine/isp.js';
import { stretchName, stretchPrice, whyNotDigStretch } from '../engine/ring.js';
import { durationText } from '../engine/calendar.js';

const good = (text) => status({ glyph: '●', level: 'ok' }, text);
const warn = (text) => status({ glyph: '▲', level: 'warn' }, text);
const bad = (text) => status({ glyph: '✕', level: 'bad' }, text);
const idle = (text) => status({ glyph: '○', level: 'off' }, text);
const capital = (text) => text[0].toUpperCase() + text.slice(1);

// The street from above. On a wide page it lies on its side, with the far pavement at the top, so that your garage is at the bottom, where you are.
// On a phone it stands up, with your side on the left, and there is room for the names.
const LYING = {
  view: '0 0 640 214', cabinet: [320 + 3 * 9.2, 176], words: false,
  at: ({ x, z }) => [320 + x * 9.2, z > 20 ? 46 : 134],
  path: ([ax, ay], [bx, by], first, last) => `M${ax + (first ? 5 : 0)} ${ay}${first ? ` L${ax + 5} 134` : last ? ` L${bx - 5} 134` : ''} L${bx - (last ? 5 : 0)} ${by}`,
  ground: () => [s('rect', { x: 0, y: 34, width: 640, height: 112, class: 'pavement' }), s('rect', { x: 0, y: 58, width: 640, height: 64, class: 'road' }), s('path', { d: 'M0 90H640', class: 'line' })],
  house: ([x, y], k) => [x - 15 + k * 17, y < 90 ? 22 : 170, 1], number: ([x, y]) => [x, y < 90 ? 33 : 155],
};
const STANDING = {
  view: '0 0 360 520', cabinet: [70, 260 - 3 * 7.4], words: true,
  at: ({ x, z }) => [z > 20 ? 236 : 124, 260 - x * 7.4],
  path: ([ax, ay], [bx, by], first, last) => `M${ax} ${ay + (first ? -5 : 0)}${first ? ` L124 ${ay - 5}` : last ? ` L124 ${by + 5}` : ''} L${bx} ${by + (last ? 5 : 0)}`,
  ground: () => [s('rect', { x: 112, y: 0, width: 136, height: 520, class: 'pavement' }), s('rect', { x: 138, y: 0, width: 84, height: 520, class: 'road' }), s('path', { d: 'M180 0V520', class: 'line' })],
  house: ([x, y], k) => [(x < 180 ? 22 : 262) + k * 40, y + 4, 2.1], number: ([x, y]) => [x < 180 ? 146 : 214, y + (y < 40 || y > 460 ? (y < 40 ? 17 : -9) : 4)],
};
/** Two short lines of a name, for the side of the map. */
function twoLines(name) {
  const words = capital(name.replace(/^the /, '')).split(' ');
  const out = [''];
  for (const w of words) { if (out.at(-1) && `${out.at(-1)} ${w}`.length > 15) out.push(w); else out[out.length - 1] = `${out.at(-1)} ${w}`.trim(); }
  return out;
}

function drawMap(state, ring, plan, people, picked, words) {
  const { dug, dig } = state.ring;
  const point = (n) => (n === 0 || n > STOPS.length ? plan.cabinet : plan.at(STOPS[n - 1]));
  const [cx, cy] = plan.cabinet;
  return s('svg', { viewBox: plan.view, role: 'img', class: plan.words ? 'standing' : 'lying', 'aria-label': words }, plan.ground(),
    Array.from({ length: STRETCHES }, (_, i) => i + 1).map((n) => s('path', { 'data-key': `s${n}`, d: plan.path(point(n - 1), point(n), n === 1, n === STRETCHES), class: `fibre ${dig?.n === n ? 'digging' : ring.cuts.includes(n) ? 'cut' : dug.includes(n) ? 'dug' : ''}` })),
    ring.stops.map((stop) => {
      const spot = point(stop.n);
      const [tx, ty] = plan.number(spot);
      const lines = plan.words ? twoLines(stop.name) : [];
      return s('g', { 'data-key': stop.id, class: `stop ${!stop.reached ? '' : stop.lit ? 'lit' : 'dark'}` },
        lines.map((line, i) => s('text', { class: 'name', x: spot[0] < 180 ? 56 : 304, y: spot[1] - 11 - (lines.length - 1 - i) * 12 }, line)),
        [0, 1].map((k) => {
          const [hx, hy, big] = plan.house(spot, k);
          const who = people.find((p) => p.stop === stop.n && p.slot === k);
          return s('g', { transform: `translate(${hx} ${hy}) scale(${big})`, ...(who ? { 'data-act': 'neighbour', 'data-arg': who.id, class: 'door' } : {}) },
            s('path', { d: plan.words ? 'M0 13v-7l6.500-6 6.500 6v7z' : 'M0 0v-9l6.500-6 6.500 6v9z', class: `home ${who ? (stop.lit ? 'on' : 'off') : ''} ${who && who.id === picked ? 'picked' : ''}` }),
            who && state.neighbours.knock?.id === who.id ? s('circle', { cx: 13, cy: plan.words ? 1 : -14, r: 3.2, class: 'wants' }) : null, who ? s('title', {}, who.name) : null);
        }),
        s('circle', { cx: spot[0], cy: spot[1], r: 5.5 }), s('text', { x: tx, y: ty, class: plan.words ? 'on-road' : null }, String(stop.n)));
    }),
    s('g', { class: `cabinet ${ring.works ? 'on' : ''}`, 'data-key': 'cab' }, s('rect', { x: cx - 13, y: cy - 4, width: 26, height: 18, rx: 2 }), s('text', { x: plan.words ? cx - 16 : cx, y: plan.words ? cy + 28 : cy + 27 }, ring.box ? 'Your cabinet' : plan.words ? 'Cabinet goes here' : 'Your cabinet goes here')));
}
function streetMap(state, ring, people, picked) {
  const words = `Map of the street. ${ring.dug} of ${ring.of} stretches dug. ${ring.cuts.length ? `${ring.cuts.length} cut. ` : ''}${ring.homes} homes connected${ring.dark ? `, ${ring.dark} of them off` : ''}.`;
  return h('div', { class: 'street-map', 'data-key': 'map' }, [LYING, STANDING].map((plan) => drawMap(state, ring, plan, people, picked, words)),
  h('ol', { class: 'street-key' }, ring.stops.map((stop) => h('li', { 'data-key': stop.id, class: stop.reached ? (stop.lit ? 'ok' : 'bad') : '' }, capital(stop.name),
    h('span', { class: 'sr' }, stop.reached ? `, ${stop.homes} homes${stop.lit ? '' : ', cut off'}` : ', not reached yet')))));
}

// ---- The people in the houses ----
const temper = (n) => (!n.lit ? ['✕', 'bad', 'In the dark'] : n.mood >= TEMPER.happy ? ['●', 'ok', 'Would recommend you'] : n.mood >= 45 ? ['○', 'off', 'Has no complaints'] : n.mood >= TEMPER.cross ? ['▲', 'warn', 'Is telling people'] : ['✕', 'bad', 'Has stopped paying']);
const clock = (hour) => `${String(hour % 24).padStart(2, '0')}:00`;
const mood = (n) => { const [glyph, level, words] = temper(n); return status({ glyph, level }, words); };
const asking = (state, id) => state.neighbours.offer === id;
/** Whatever they would like looked after, and what it does to the garage while it is there. */
function favourCard(state, n) {
  if (asking(state, n.id)) {
    const favour = favourOf(n.id);
    return h('div', { class: 'asks', 'data-key': 'asks' }, h('h4', {}, favour.name), h('p', {}, favour.ask), facts(`In your garage for ${durationText(favour.hours)}`, ...effectFacts(favour.effects)),
      h('div', { class: 'row' }, button('Say yes', 'favour', { arg: 'yes', kind: 'primary' }), button('Say sorry, no', 'favour', { arg: 'no' })));
  }
  const now = staying(state);
  return now?.id === n.id ? h('div', { class: 'asks', 'data-key': 'asks' }, h('p', {}, status({ glyph: '◌', level: 'info' }, `${now.name}, in your garage. Goes home in ${durationText(Math.max(1, now.left))}`)), facts(...effectFacts(now.effects))) : null;
}
function storyLine(state, n) {
  const now = storySoFar(state, n.id);
  if (!now) return null;
  const { story, told, done, ready } = now;
  return h('p', { class: ready ? '' : 'dim' }, ready ? status({ glyph: '✦', level: 'info' }, told ? `"${story.name}": there is more to hear` : 'Has something to tell you') : done ? `You know how "${story.name}" ends.` : told ? `"${story.name}", part ${told} of ${story.parts.length}.${now.busy ? '' : ' Give it time.'}` : null);
}
function neighbourCard(state, n) {
  const wants = state.neighbours.knock?.id === n.id;
  const why = whyNotVisit(state, n.id);
  return h('div', { class: 'card neighbour', id: 'neighbour', 'data-key': `who-${n.id}` }, h('div', { class: 'row between' }, h('h4', {}, n.name), mood(n)),
    h('p', {}, n.what), facts(`By ${n.where}`, `Minds most from ${clock(n.hours[0])} to ${clock(n.hours[1])}`, minding(n, state.hour) ? 'Using it now' : null),
    n.lit ? null : h('p', {}, bad(n.off)), bar('What they think of you', Math.round(n.mood), 100, `${Math.round(n.mood)} of 100`, { warnAt: 9, badAt: 9 }),
    wants ? h('p', {}, warn(n.asks)) : null, favourCard(state, n), storyLine(state, n),
    h('div', { class: 'row' }, button(wants ? 'Go round and look' : storySoFar(state, n.id)?.ready ? 'Go round and hear it' : 'Go round for tea', 'visit', { arg: n.id, why, kind: why ? '' : 'primary' }), wants ? button('Tell them to turn it off and on', 'offAndOn') : null, reason(why)));
}
function neighbours(state, people, picked) {
  const fine = people.filter((n) => n.lit && n.mood >= TEMPER.happy).length;
  const { knock } = state.neighbours;
  const who = people.find((n) => n.id === picked) ?? people.find((n) => n.id === knock?.id) ?? people.find((n) => asking(state, n.id));
  return h('section', { 'data-key': 'people' }, h('div', { class: 'row between' }, h('h3', {}, 'Who is on the other end'), people.length ? h('span', { class: 'num' }, `${fine} of ${people.length} would recommend you`) : null),
    people.length ? h('p', { class: 'dim' }, 'They settle down by themselves, a little below pleased. Going round helps, and mending what they came about helps more. Anybody cross enough stops paying. A ✦ means there is something to hear.') : h('p', { class: 'dim' }, 'Nobody yet. Two homes sign up for every stop the fibre reaches.'),
    who ? neighbourCard(state, who) : null,
    people.length ? h('ul', { class: 'folk' }, [...people].sort((a, b) => a.lit - b.lit || a.stop - b.stop).map((n) => h('li', { 'data-key': n.id }, h('button', { type: 'button', class: 'person-row', 'data-act': 'neighbour', 'data-arg': n.id, 'aria-pressed': String(n.id === who?.id) },
      h('b', {}, n.name), knock?.id === n.id ? warn('Is at the door') : asking(state, n.id) ? warn('Has asked you for something') : storySoFar(state, n.id)?.ready ? h('span', { class: 'row' }, h('span', { class: 'news', title: 'Has something to tell you' }, '✦', h('span', { class: 'sr' }, 'Has something to tell you')), mood(n)) : mood(n))))) : null);
}

/** Everything there has to be before anybody can sign up. */
function needs(state, ring, walk) {
  const has = (id) => state.upgrades.includes(id);
  const leased = state.links.filter((id) => links.get(id)?.leased).length;
  const list = [
    [ring.works, 'A street cabinet that works', () => button('See it at Trent', 'seeProduct', { arg: 'streetcab', small: true })],
    [leased >= 1, 'A leased line, for the internet to come in on', () => null],
    [has('ipv4') || has('ipv6'), 'Addresses of your own, old or new', () => button('See them at Trent', 'seeProduct', { arg: 'ipv6', small: true })],
    [has('ispLicence'), 'The licence to sell it', () => button('See it at Trent', 'seeProduct', { arg: 'ispLicence', small: true })],
    [leased >= 2, 'A second leased line, for when the first is pulled out', () => null],
    [has('bgp'), 'BGP, so that one takes over from the other', () => button('See it at Trent', 'seeProduct', { arg: 'bgp', small: true })],
  ];
  if (list.every(([ok]) => ok)) return null;
  return h('div', { class: 'card', 'data-key': 'needs' }, h('h3', {}, 'What you need first'), h('ul', { class: 'plain' }, list.map(([ok, text, go]) => h('li', { class: 'row between', 'data-key': text }, ok ? good(text) : idle(text), ok ? null : go()))),
    leased < 2 ? h('p', { class: 'dim' }, walk ? 'Leased lines are ordered at the router, on the garage wall.' : 'Leased lines are under Broadband, at Trent.') : null);
}

function digCard(state, ring) {
  const { dig } = state.ring;
  const stretch = (n) => {
    const { cost, hours } = stretchPrice(state, n);
    const to = stretchName(state, n);
    const why = whyNotDigStretch(state, n);
    const road = STOPS[n - 1]?.road;
    return h('li', { class: 'card', 'data-key': `d${n}` }, h('div', { class: 'row between' }, h('h4', {}, to ? `To ${to}` : 'The last gap'), h('span', { class: 'num' }, money(cost))),
      facts(`${hours} hours`, road ? 'Under the road, so there are temporary lights' : null, to ? 'Two homes would sign up' : 'Closes the ring'),
      h('div', { class: 'row' }, button(to ? 'Dig here' : 'Close the ring', 'digStretch', { arg: n, why, kind: why ? '' : 'primary', attrs: { 'aria-label': to ? `Dig to ${to}, ${money(cost)}` : `Close the ring, ${money(cost)}` } }), reason(why)));
  };
  return h('section', { 'data-key': 'dig' }, h('h3', {}, ring.closed ? 'The ring is closed' : 'Where to dig next'),
    ring.closed ? h('p', {}, good('Light can go round either way. Cut it anywhere, once, and nobody will know')) : h('p', { class: 'dim' }, 'You can dig from either end. Until the two ends meet, a cut puts everybody past it in the dark.'),
    dig ? h('p', {}, status({ glyph: '◌', level: 'info' }, `Digging ${stretchName(state, dig.n) ? `to ${stretchName(state, dig.n)}` : 'the last gap'}. ${durationText(Math.max(1, dig.until - state.hour))} left`)) : null,
    ring.closed || dig ? null : h('ul', { class: 'cards two' }, ring.next.map(stretch)));
}

export function streetPage(state, d, ui) {
  const { ring } = d;
  const slots = new Map(NEIGHBOURS.map((n) => [n.id, NEIGHBOURS.filter((x) => x.stop === n.stop).indexOf(n)]));
  const people = connected(state, ring).map((n) => ({ ...n, slot: slots.get(n.id) }));
  const pass = drillStatus(state, 'line');
  const why = act.whyNotActivity(state, 'linedrill');
  const { drill } = state;
  const figure = (n, label, level = '') => h('div', { class: `figure ${level}` }, h('b', { class: 'num' }, n), h('span', {}, label));
  return [
    h('div', { class: 'site-head', 'data-key': 'head' }, h('div', {}, h('h2', {}, 'The Street'), h('p', { class: 'dim' }, 'Fibre of your own, down one side of the street and back up the other. It starts and ends at your gate.')),
      h('div', { class: 'figures' }, figure(`${ring.homes} of ${ISP_MAX_HOMES}`, 'homes on your fibre', ring.homes ? 'ok' : ''), figure(String(ring.dark), 'in the dark', ring.dark ? 'bad' : ''), figure(money(ring.homes * (ISP_MONTHLY_PER_HOME + RING.extra)), 'a month, while it all works'))),
    ring.box && !ring.works ? h('p', { 'data-key': 'dead' }, bad('The cabinet is dead, so everybody is off')) : null,
    ring.cuts.length ? h('p', { 'data-key': 'cut' }, ring.dark ? bad(`Somebody has cut it. In the dark: ${people.filter((n) => !n.lit).map((n) => n.name).join(', ')}`) : warn('Somebody has cut it, and nobody has noticed. Mend it before they do it twice')) : null,
    streetMap(state, ring, people, ui.neighbour), bar('Dug', ring.dug, ring.of, `${ring.dug} of ${ring.of} stretches`, { warnAt: 9, badAt: 9 }),
    needs(state, ring, ui.walk), digCard(state, ring), neighbours(state, people, ui.neighbour),
    ring.room > state.isp.customers && ring.homes ? h('p', { class: 'dim', 'data-key': 'soon' }, !ispReady(state) ? 'People want to sign up, and you are not allowed to let them yet.' : ring.dark ? 'Nobody signs up while the neighbours are complaining.' : `Another home signs up every ${RING.joinEvery} hours or so, where the fibre goes past the door.`) : null,
    h('div', { class: 'card', 'data-key': 'line' }, h('h3', {}, 'Pull out the main line'), h('p', { class: 'dim' }, `Unplug the good one, on purpose, for ${BALANCE.drill.hours} hours. If nothing goes down, you really do have two.`),
      h('p', {}, drill?.kind === 'line' ? status({ glyph: '◌', level: 'info' }, `Under way, ${durationText(Math.max(1, drill.until - state.hour))} left. ${drill.down.length ? `${drill.down.length} down so far` : 'Nothing down so far'}`)
        : pass.passed ? status({ glyph: '✓', level: 'ok' }, `Passed ${pass.ageDays} days ago, good for ${BALANCE.drill.freshDays}`) : idle(pass.ageDays === null ? 'Never passed' : `Passed ${pass.ageDays} days ago, which is too long`)),
      h('div', { class: 'row' }, button('Pull it out', 'activity', { arg: 'linedrill', why }), reason(why))),
  ];
}
/** What the cabinet says about itself, if you walk down the drive and look at it. */
export function cabinetSection(state, d) {
  const { ring } = d;
  return h('div', { class: 'card', 'data-key': 'ring' }, h('h3', {}, 'What starts here'), bar('The ring', ring.dug, ring.of, `${ring.dug} of ${ring.of} stretches`, { warnAt: 9, badAt: 9 }),
    h('p', {}, ring.dark ? bad(`${ring.dark} homes in the dark`) : ring.homes ? good(`${ring.homes} homes, all of them lit`) : idle('Nobody is connected yet')),
    h('ul', { class: 'plain' }, ring.next.slice(0, state.ring.dig ? 0 : 2).map((n) => { const why = whyNotDigStretch(state, n); const to = stretchName(state, n); return h('li', { class: 'row between', 'data-key': n }, h('span', {}, to ? `Dig to ${to}` : 'Close the ring', why ? [' ', reason(why)] : null), button(`Dig, ${money(stretchPrice(state, n).cost)}`, 'digStretch', { arg: n, small: true, why })); })),
    state.ring.dig ? h('p', {}, status({ glyph: '◌', level: 'info' }, `Digging. ${durationText(Math.max(1, state.ring.dig.until - state.hour))} left`)) : null);
}
