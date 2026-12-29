// Smaller parts of pages: alerts, temporary fixes, feuds, the rabbit hole, the bank statement, the street, holidays, the garden and the cat.
import { h, button, bar } from './dom.js';
import { facts, reason, status } from './panels.js';
import { money } from './format.js';
import { picture } from './icons.js';
import { ASSISTANT } from '../data/words.js';
import { HOLE } from '../data/hole.js';
import { hardware, incidents, nameOf, services } from '../engine/content.js';
import { dateText, durationText } from '../engine/calendar.js';
import { LEVELS, alertLines, alertsPerDay, whyNotLevel, whyNotTriage } from '../engine/alerts.js';
import { ageOf, isLoadBearing, undoCost, whyNotUndo } from '../engine/temporary.js';
import { feuding, paused, whyNotSettle } from '../engine/feuds.js';
import { claims, holePot, whyNotDig } from '../engine/desperate.js';
import { STORIES, sting, untold } from '../engine/receipts.js';
import { holidayCost, whyNotHoliday } from '../engine/away.js';
import { STREET, streetIncome, streetUp } from '../engine/finales.js';
import { WEATHER, weatherAt } from '../engine/weather.js';
import { whereIsCat, whyNotShoo } from '../engine/cat.js';
import { claimOf, nextBid, PETROL, sellerOf, whyNotBid, whyNotCollect } from '../engine/auctions.js';
import { FREE, askingPrice } from '../engine/pile.js';
import { CAR_PARKS } from '../data/market.js';

const days = (hours) => { const n = Math.floor(hours / 24); return n < 1 ? 'today' : `${n.toLocaleString('en-GB')} ${n === 1 ? 'day' : 'days'}`; };
const head = (title, line, extra) => h('div', { class: 'site-head', 'data-key': 'head' }, h('div', {}, h('h2', {}, title), h('p', { class: 'dim' }, line)), extra);

// ---- Alerts: on the Incidents page ----
export function alertsSection(state) {
  if (state.stage < 2) return null;
  const unread = Math.floor(state.alerts.unread);
  const lines = alertLines(state);
  const why = whyNotTriage(state);
  const quiet = state.alerts.level === 'none';
  return h('section', { class: 'alerts', 'data-key': 'alerts' }, h('div', { class: 'row between' }, h('div', {}, h('h3', {}, 'Alerts'), h('p', { class: 'dim' }, `${unread} unread, and about ${Math.round(alertsPerDay(state))} more a day. The more there are, the more likely that a real one is in with them.`)),
    button(`Read all ${unread}`, 'triage', { why, kind: !why && unread > 80 ? 'primary' : '' })),
  h('fieldset', { class: 'picker' }, h('legend', {}, 'What should wake you?'), Object.entries(LEVELS).map(([id, l]) => {
    const on = state.alerts.level === id;
    const not = whyNotLevel(state, id);
    return h('button', { type: 'button', class: 'pick-card', 'data-key': id, 'data-act': 'setLevel', 'data-arg': id, 'aria-pressed': String(on), 'aria-disabled': not && !on ? 'true' : null, title: on ? null : not }, h('b', {}, l.name), h('span', {}, l.hint), not && !on ? h('span', { class: 'why' }, not) : null);
  })),
  lines.length ? h('ul', { class: 'alert-list', 'aria-label': 'Latest alerts' }, lines.map((l) => h('li', { 'data-key': l.key }, h('span', { class: 'glyph', 'aria-hidden': 'true' }, '▲'), h('span', {}, l.text), button('Look into it', 'chase', { arg: l.key, small: true, attrs: { 'aria-label': `Look into: ${l.text}` } }))))
    : h('p', { class: 'empty' }, quiet ? 'Silence. It is either very good or very bad.' : 'Nothing unread. Enjoy the next four minutes.'));
}
export function temporarySection(state) {
  if (!state.temps.length) return null;
  const holding = state.temps.filter((t) => isLoadBearing(state, t)).length;
  return h('section', { 'data-key': 'temps' }, h('h3', {}, `Temporary fixes (${state.temps.length})`), h('p', { class: 'dim' }, `Each one was only until the weekend. After a year it is load-bearing, and stays.${holding ? ` ${holding} already ${holding === 1 ? 'is' : 'are'}.` : ''}`),
    h('ul', { class: 'temps' }, [...state.temps].sort((a, b) => a.at - b.at).map((t) => { const def = incidents.get(t.id); const stuck = isLoadBearing(state, t); const why = whyNotUndo(state, t.uid);
      return h('li', { 'data-key': t.uid, class: stuck ? 'stuck' : '' }, h('div', {}, h('b', {}, def.bodge.label), h('span', { class: 'dim' }, `For "${def.title}"${t.on ? `, on ${t.on}` : ''}`)), h('span', { class: 'num age' }, days(ageOf(state, t))),
        stuck ? status({ glyph: '▲', level: 'warn' }, 'Load-bearing') : button(`Do it properly, ${money(undoCost(state, t))}`, 'undo', { arg: t.uid, small: true, why, attrs: { 'aria-label': `Do it properly: ${def.title}` } })); })));
}

// ---- On the Automation page ----
export function feudSection(state) {
  const now = feuding(state);
  const off = paused(state);
  if (!now.length && !off.length) return null;
  return h('section', { 'data-key': 'feuds' }, h('h3', {}, 'Rules that do not get on'), h('ul', { class: 'cards two' }, [...now, ...off].map((f) => { const why = whyNotSettle(state, f.id); const on = now.includes(f);
    return h('li', { class: 'card', 'data-key': f.id }, h('h4', {}, f.name), status(on ? { glyph: '▲', level: 'warn' } : { glyph: '○', level: 'off' }, on ? `Going on for ${days(state.hour - state.feuds[f.id].at)}` : 'A truce. One of them is switched off'), h('p', { class: 'dim' }, f.say), h('div', { class: 'row' }, button('Write a rule for both', 'settle', { arg: f.id, why }), why ? reason(why) : h('span', { class: 'dim' }, 'Sanity −2. It may need more than one go'))); })));
}
export function assistantCard(state) {
  if (state.auto.ai === undefined) return null;
  const { aiTried, aiRight } = state.stats;
  return h('div', { class: 'card', 'data-key': 'ai' }, h('h3', {}, `${ASSISTANT.name}, your AI operations assistant`), h('div', { class: 'figures' }, h('div', { class: 'figure ok' }, h('b', { class: 'num' }, `${claims}%`), h('span', {}, `accurate, according to ${ASSISTANT.name}`)), h('div', { class: `figure ${aiTried && aiRight / aiTried < 0.6 ? 'bad' : ''}` }, h('b', { class: 'num' }, aiTried ? `${Math.round((aiRight / aiTried) * 100)}%` : 'No idea'), h('span', {}, aiTried ? `accurate, according to the ${aiTried} ${aiTried === 1 ? 'time' : 'times'} so far` : 'accurate, so far. It has not tried anything yet'))),
    h('p', { class: 'dim' }, 'It retrains itself every fortnight, and comes back sure of different things.'));
}

// ---- On the Start page ----
export function holeCard(state) {
  const { depth } = state.hole;
  const why = whyNotDig(state);
  const next = HOLE[depth];
  return h('section', { class: 'card hole', 'data-key': 'hole', 'aria-label': 'The rabbit hole', style: `--deep:${depth / HOLE.length}` }, h('h3', {}, depth ? 'The Rabbit Hole' : 'That light bulb wants changing'),
    depth ? h('ol', { class: 'steps' }, HOLE.slice(0, depth).map((s, i) => h('li', { 'data-key': i }, s.name))) : h('p', { class: 'dim' }, 'It will take two minutes.'),
    depth ? h('p', {}, HOLE[depth - 1].say) : null,
    h('div', { class: 'row' }, button(depth ? `Deeper: ${next ? next.name.toLowerCase() : 'nothing'}` : 'Change it', 'dig', { why, kind: depth && !why ? '' : '' }), depth ? button(`Climb out, with ${holePot(state)} Reputation`, 'climbOut', { kind: 'primary' }) : null),
    why ? reason(why) : next ? h('p', { class: 'dim' }, `Sanity −${next.sanity}.${next.risk ? ` ${Math.round(next.risk * 100)}% chance it all falls in, and you come back with nothing.` : ''}`) : null);
}

// ---- On Natter ----
export function moneySection(state) {
  const asked = untold(state);
  if (!asked.length) return null;
  return h('section', { 'data-key': 'bank' }, h('h3', {}, 'About the bank statement'), h('p', { class: 'dim' }, 'Somebody will read it within a fortnight. A story costs less than the truth, unless the parcel tells its own.'),
    h('ul', { class: 'cards' }, asked.map((r) => h('li', { class: 'card', 'data-key': r.uid }, h('div', { class: 'row between' }, h('h4', {}, hardware.get(r.id).name), h('span', { class: 'num' }, money(r.price))), h('div', { class: 'row' }, Object.entries(STORIES).map(([id, s]) => { const cost = sting(state, r.price) * s.part; return button(s.name, 'explainMoney', { arg: `${r.uid}:${id}`, small: true, attrs: { 'data-key': id, title: `${cost ? `Household Approval −${cost.toFixed(1)}` : 'Costs nothing'}${s.risk ? `. ${Math.round(s.risk * 200)}% chance a day of being found out while it is on the drive` : ''}` } }); })),
      h('p', { class: 'dim' }, `The truth costs ${sting(state, r.price).toFixed(1)} Household Approval. "On sale" costs less than half of that. "Always had it" costs nothing, as long as nobody sees the box.`)))));
}
export function holidaySection(state) {
  const why = whyNotHoliday(state);
  return h('div', { class: 'card', 'data-key': 'holiday' }, h('h3', {}, 'Go on holiday'), h('p', { class: 'dim' }, 'A week by the sea. The lab stays here, by itself, with whatever you have not fixed. Sanity +16, Household +10.'), h('div', { class: 'row' }, button(`Go away for a week, ${money(holidayCost(state))}`, 'holiday', { why }), why ? reason(why) : h('span', { class: 'dim' }, 'Nobody will decide anything until you are back.')));
}
export function streetCard(state) {
  if (state.stage < 4) return null;
  const { open, homes } = state.street;
  return h('div', { class: 'card', 'data-key': 'street' }, h('h3', {}, 'Wi-Fi for the street'), h('p', { class: 'dim' }, open ? 'There is no password. Word is getting round, one front door at a time.' : homes ? 'There is a password again.' : 'Your Wi-Fi reaches most of the road. It has a password on it, for now.'),
    open ? bar('Front doors', homes, STREET, `${homes} of ${STREET}`, { warnAt: 9, badAt: 9 }) : null, facts(open && `${money(streetIncome(state))} a month, in an honesty box`, open && `${streetUp(state).toFixed(1)} Mbps of your upload`),
    h('div', { class: 'row' }, button(open ? 'Put the password back' : 'Take the password off', 'shareWifi', { arg: open ? '' : 'open' }), h('span', { class: 'dim' }, open && homes ? 'They will notice.' : 'They will tell their friends.')));
}

// ---- On the Security page ----
export function catAccess(state) {
  return h('div', { class: 'card', 'data-key': 'cat' }, h('h3', {}, 'Physical access: the cat'), facts(`Currently ${whereIsCat(state)}`, `${state.cat.rules} ${state.cat.rules === 1 ? 'rule' : 'rules'} against it`, 'Rules it has noticed: 0'),
    h('div', { class: 'row' }, button('Revoke its access', 'denyCat'), whyNotShoo(state) ? null : button('Move it', 'shoo'), h('span', { class: 'dim' }, 'You are welcome to try.')));
}

// ---- The garden office ----
const ENEMIES = [['A spade', 'Goes through the cable. It is always the week after you buried it', ['gardencable']], ['A squirrel', 'Sits between the two dishes. Has views', ['gardenradio']], ['Slugs', 'Love a warm box in a shed', ['shednode']], ['The weather', 'Takes the panel, the anemometer, or the afternoon', ['gardensolar', 'wxstation']]];
export function gardenPage(state, d) {
  const g = d.garden;
  const own = (id) => state.hw.find((x) => x.id === id);
  const shed = own('shednode');
  const running = shed ? Object.keys(state.services).filter((id) => state.services[id].host === shed.uid) : [];
  const word = !shed ? [{ glyph: '○', level: 'off' }, 'There is no computer in the shed. There is a shed'] : g.link ? [{ glyph: '●', level: 'ok' }, `Joined to the house by ${g.link === 'cable' ? 'the cable' : 'radio'}${g.cable && g.radio ? ', with the other one spare' : ', and by nothing else'}`] : [{ glyph: '✕', level: 'bad' }, 'Cut off. The shed is running by itself, and does not know'];
  return [
    head('The Garden Office', 'A shed, thirty metres from help.'),
    h('div', { class: 'card', 'data-key': 'link' }, h('h3', {}, 'The link'), h('p', {}, status(...word)), running.length ? facts(`Running ${running.map((id) => services.get(id).name).join(', ')}`) : null),
    h('div', { class: 'card', 'data-key': 'sky' }, h('h3', {}, 'The next ten days'), g.forecast ? h('ol', { class: 'forecast' }, Array.from({ length: 10 }, (_, i) => { const at = state.hour + i * 24; const w = WEATHER[weatherAt(state, at)]; return h('li', { 'data-key': i, class: weatherAt(state, at) }, h('b', {}, i ? dateText(at).split(',')[0] : 'Today'), h('span', {}, w.name)); })) : h('p', { class: 'dim' }, own('wxstation') ? 'The weather station is not answering. Look out of the window.' : 'With a weather station you would know. Without one, you have a knee.')),
    h('ul', { class: 'cards two', 'data-key': 'kit' }, ['shednode', 'gardencable', 'gardenradio', 'gardensolar', 'wxstation'].map((id) => { const def = hardware.get(id); const item = own(id); const coming = state.parcels.some((p) => p.id === id); return h('li', { class: 'card', 'data-key': id }, h('div', { class: 'kit-line' }, picture(def, false), h('div', {}, h('h4', {}, item ? nameOf(item) : def.name), item ? status(item.status === 'failed' ? { glyph: '✕', level: 'bad' } : g.out?.has?.(item.uid) ? { glyph: '▲', level: 'warn' } : { glyph: '●', level: 'ok' }, item.status === 'failed' ? 'Dead' : g.out?.has?.(item.uid) ? 'Something has got to it' : 'Working') : h('span', { class: 'dim' }, coming ? 'On its way' : `${money(def.price)} at Trent`))), item ? null : h('div', { class: 'row' }, button('See it at Trent', 'seeProduct', { arg: id, small: true }))); })),
    h('h3', { 'data-key': 'eh' }, 'Known enemies'), h('ul', { class: 'plain', 'data-key': 'en' }, ENEMIES.map(([name, what, after]) => h('li', { 'data-key': name }, h('b', {}, name), h('span', { class: 'dim' }, ` ${what}.${after.some(own) ? '' : ' Nothing here for it yet.'}`)))),
  ];
}

// ---- Going Once: the auctions, and the pile they lead to ----
export function pileList(state) {
  if (!state.pile.length) return h('p', { class: 'empty', 'data-key': 'nopile' }, 'There is no pile. There is a space where a pile could go.');
  return h('ul', { class: 'cards two', 'data-key': 'pile' }, state.pile.map((p) => h('li', { class: 'card', 'data-key': p.uid }, h('div', { class: 'kit-line' }, picture(hardware.get(p.id), false), h('div', {}, h('h4', {}, nameOf(p)), h('span', { class: 'dim' }, p.at ? `On the pile for ${days(state.hour - p.at)}` : 'Here before you were'))),
    p.listed !== null ? status({ glyph: '◌', level: 'info' }, `For sale, at about £${askingPrice(state, p)}`) : null,
    h('div', { class: 'row' }, button('You will never use it. Sell it', 'listForSale', { arg: p.uid, small: true, why: p.listed !== null ? 'It is listed already' : null, attrs: { 'aria-label': `Sell ${nameOf(p)}` } }), button('You were right. Use it', 'reuse', { arg: p.uid, small: true, attrs: { 'aria-label': `Use ${nameOf(p)}` } }), button('Tip', 'tip', { arg: p.uid, small: true, attrs: { 'aria-label': `Take ${nameOf(p)} to the tip` } })))));
}
export const pileLine = (state) => `${state.pile.length} ${state.pile.length === 1 ? 'thing' : 'things'} you might need one day. The household notices anything over ${FREE}.`;
export function auctionPage(state) {
  const { lots, won } = state.auction;
  const why = whyNotCollect(state);
  return [
    head('Going Once', 'Other people\'s servers, by the hour. Collection only.'),
    state.stage < 2 ? h('p', { class: 'empty' }, 'It wants to know where you live before it shows you anything.') : null,
    won.length ? h('div', { class: 'card', 'data-key': 'won' }, h('h3', {}, 'To collect'), h('ul', { class: 'plain' }, won.map((w) => h('li', { 'data-key': w.uid }, h('b', {}, hardware.get(w.id).name), h('span', { class: 'dim' }, ` £${w.price}. The car park ${CAR_PARKS[w.park]}. ${durationText(Math.max(1, w.by - state.hour))} left`)))), h('div', { class: 'row' }, button(`Drive to the car park, £${PETROL} for petrol`, 'collect', { why, kind: why ? '' : 'primary' }), why ? reason(why) : h('span', { class: 'dim' }, 'He will be the man standing next to a car.'))) : null,
    lots.length ? h('ul', { class: 'lots', 'data-key': 'lots' }, [...lots].sort((a, b) => a.ends - b.ends).map((lot) => {
      const def = hardware.get(lot.id);
      const not = whyNotBid(state, lot.uid);
      const mine = lot.top === 'you';
      const left = lot.ends - state.hour;
      return h('li', { class: `card lot ${mine ? 'mine' : ''}`, 'data-key': lot.uid }, picture(def, false), h('div', {}, h('h4', {}, def.name), h('p', {}, `"${claimOf(lot)}"`), h('p', { class: 'dim' }, `Sold by ${sellerOf(lot)}. New, ${money(def.price)}.`),
        h('div', { class: 'row between' }, h('b', { class: 'num price' }, `£${lot.bid}`), h('span', { class: `num ${left <= 3 ? 'soon' : 'dim'}` }, `${left <= 3 ? '▲ ' : ''}${durationText(Math.max(1, left))} left`)),
        mine ? status({ glyph: '●', level: 'ok' }, 'You are winning. This is the dangerous part') : h('span', { class: 'dim' }, lot.top ? `${lot.top} is winning` : 'No bids'),
        h('div', { class: 'row' }, button(`Bid £${nextBid(lot)}`, 'bid', { arg: lot.uid, why: not, kind: not ? '' : 'primary', attrs: { 'aria-label': `Bid £${nextBid(lot)} for ${def.name}` } }), mine ? null : reason(not))));
    })) : state.stage < 2 ? null : h('p', { class: 'empty', 'data-key': 'none' }, 'Nothing today. You have checked twice.'),
    h('h3', { 'data-key': 'ph' }, 'The Pile'), h('p', { class: 'dim', 'data-key': 'pp' }, pileLine(state)), pileList(state),
  ];
}
