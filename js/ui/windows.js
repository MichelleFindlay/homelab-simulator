// One window for each thing in the garage. They are live: the clock carries on while you look.
// Each entry returns { title, nodes }. The panels they borrow from are the laptop's.
import { neighbourOf } from '../engine/neighbours.js';
import { staying } from '../engine/stories.js';
import { h, s, button, bar } from './dom.js';
import { icon } from './icons.js';
import { LOG_GLYPH, money, signed, trimNumber } from './format.js';
import { effectFacts, facts, flowSection, generatorSection, inspector, linkCards, logPanel, reason, solarSection, status, upsSection } from './panels.js';
import { isNews, since } from './messages.js';
import { hubSection, smartControl } from './pages.js';
import { smartGroups, smartThings, whySilent } from '../engine/smart.js';
import { PROTOCOLS, answers, protocolOf } from '../engine/hub.js';
import { whyNotTalk } from '../engine/people.js';
import { cableWanted, whyNotRummage } from '../engine/drawer.js';
import { PLACES, SMART } from '../data/smart.js';
import { BALANCE } from '../data/balance.js';
import { ROUTES } from '../data/links.js';
import { activities, hardware, lessonsIn, nameOf, services } from '../engine/content.js';
import { SUBJECTS } from '../data/learning.js';
import { studying } from '../engine/study.js';
import { STATIONS } from '../data/radio.js';
import { whereIsCat, whyNotShoo } from '../engine/cat.js';
import { MAX_NAME } from '../engine/names.js';
import { actOf, upTo } from '../engine/scenes.js';
import { MODES, whyNotMode } from '../engine/climate.js';
import { whyNotThump } from '../engine/desperate.js';
import { fiddlerWindow } from './fiddler.js';
import { holidaySection, pileLine, pileList } from './later.js';
import * as act from '../engine/actions.js';
import { bagSpace, carried, jobFee, parcelDef, parcelName, spacesUsed, whyNotRecycleAll } from '../engine/parcels.js';
import { tripChance } from '../engine/power.js';
import { clockText, dateText, durationText } from '../engine/calendar.js';
import { driverWindow } from './driver.js';
import { printerWindow } from './printer.js';
import { timeSection } from './time.js';
import { radioSection } from './radio.js';
import { standbySection, wiresFor } from './wires.js';
import { carWindow } from './car.js';
import { ATTIC_UPGRADES } from '../data/attic.js';
import { atticCapacity, atticConditions, whyNotAtticUpgrade, whyNotClearWasps, whyNotRetrieveAttic, whyNotSearchAttic, whyNotTraceCable, whyNotVisitHoard } from '../engine/attic.js';

const pence = (n) => (n < 1 ? `${(n * 100).toFixed(1)}p` : `£${n.toFixed(2)}`);
const good = (text) => status({ glyph: '●', level: 'ok' }, text);
const warn = (text) => status({ glyph: '▲', level: 'warn' }, text);
const bad = (text) => status({ glyph: '✕', level: 'bad' }, text);
const rows = (list) => h('table', {}, h('tbody', {}, list.map(([label, value]) => h('tr', { 'data-key': label }, h('td', {}, label), h('td', { class: 'num' }, value)))));
const days = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;

function doing(state, id, label) {
  const def = activities.get(id);
  const why = act.whyNotActivity(state, id);
  const cost = act.activityCost(state, def);
  return h('div', { class: 'row', 'data-key': `do-${id}` }, button(cost ? `${label}, ${money(cost)}` : label, 'activity', { arg: id, why, kind: why ? '' : 'primary' }), why ? reason(why) : h('span', { class: 'dim' }, def.hint));
}
const settling = (reasons, target) => h('table', {}, h('tbody', {}, reasons.map(([label, n]) => h('tr', { 'data-key': label }, h('td', {}, label), h('td', { class: 'num' }, signed(n)))),
  h('tr', { class: 'total', 'data-key': 'total' }, h('th', { scope: 'row' }, 'Settles at'), h('td', { class: 'num' }, String(Math.round(target))))));

// ---- The electricity meter ----
/** What the numbers on the front should say, part of the way through an hour. */
export const meterNow = (state, d, part = 0) => state.stats.kwh + (d.power.on ? (d.power.load / 1000) * part : 0);
export const meterDigits = (kwh) => kwh.toFixed(2).padStart(8, '0');

function meter(state, d, ui) {
  const { power } = d;
  const kw = power.load / 1000;
  const price = BALANCE.pricePerKwh;
  const risk = tripChance(power.ratio);
  const last = ui.meterLast ?? state.meterRead;
  const since = state.stats.kwh - last.kwh;
  const hungry = [...power.devices].filter((x) => x.watts).sort((a, b) => b.watts - a.watts);
  return { title: 'Electricity Meter', nodes: [
    h('div', { class: 'meter-face', 'data-key': 'face' },
      h('div', { class: 'meter-row' }, h('span', { id: 'meter-digits', class: 'digits' }, meterDigits(meterNow(state, d, ui.part))), h('span', {}, 'kWh')),
      s('svg', { viewBox: '0 0 240 26', class: 'disc', 'aria-hidden': 'true' }, s('rect', { x: 0, y: 0, width: 240, height: 26, class: 'slot' }), s('rect', { x: 6, y: 9, width: 228, height: 8, rx: 2, class: 'rim' }), s('rect', { id: 'meter-mark', x: 0, y: 9, width: 16, height: 8, class: 'mark' })),
      h('div', { class: 'meter-row small' }, h('span', {}, 'SINGLE PHASE, MARRIED HOUSEHOLD'), h('span', { class: 'num' }, `${Math.round(power.load).toLocaleString('en-GB')} W now`))),
    h('p', { 'data-key': 'state' }, power.onBattery ? warn('The mains is off. The battery is carrying everything') : power.on ? good('The mains is on') : bad(state.powerOutUntil > state.hour ? `The mains is off for another ${durationText(state.powerOutUntil - state.hour)}` : 'The mains is off until the incident is dealt with')),
    h('h3', { 'data-key': 'h1' }, 'What it costs'),
    h('div', { class: 'costs', 'data-key': 'costs' }, [['An hour', kw * price], ['A day', kw * price * 24], ['A month', power.monthlyCost]].map(([label, n]) => h('div', {}, h('span', { class: 'dim' }, label), h('b', { class: 'num' }, pence(n))))),
    rows([
      ['Price for each unit', `${(price * 100).toFixed(0)}p`],
      ['This month so far', pence(state.ledger.power)],
      ['Since you moved the car out', pence(state.stats.kwh * price)],
      [state.hour - last.hour < 24 ? 'Since you last looked, earlier today' : `Since you last looked, ${days(Math.floor((state.hour - last.hour) / 24))} ago`, `${trimNumber(since)} kWh, ${pence(since * price)}`],
    ]),
    h('h3', { 'data-key': 'h2' }, `The ${d.stage.circuitName}`),
    bar('Load', power.load, power.limit, `${trimNumber(power.load)} of ${trimNumber(power.limit)} W`),
    risk ? h('p', { class: 'status bad', 'data-key': 'risk' }, `✕ Overloaded. About a ${Math.round((1 - (1 - risk) ** 24) * 100)}% chance of tripping each day.`) : null,
    h('h3', { 'data-key': 'h3' }, 'What is drawing it'),
    h('table', { 'data-key': 'draw' }, h('tbody', {}, hungry.slice(0, 8).map((x) => h('tr', { 'data-key': `p${x.uid}` }, h('td', {}, nameOf(state.hw.find((o) => o.uid === x.uid))), h('td', { class: 'num' }, `${trimNumber(x.watts)} W`), h('td', { class: 'num' }, `${pence((x.watts / 1000) * price * 24)} a day`))))),
    hungry.length > 8 ? h('p', { class: 'dim' }, `And ${hungry.length - 8} more, sipping quietly.`) : null,
  ] };
}

// ---- The router ----
function router(state, d) {
  const n = d.network;
  const link = n.active ?? n.list[0];
  const users = Object.keys(state.services).map((id) => services.get(id)).filter((x) => x.up).sort((a, b) => b.up - a.up);
  const light = (name, level, word) => h('div', { class: `lamp ${level}` }, h('span', { class: 'bulb', 'aria-hidden': 'true' }, { ok: '●', warn: '▲', bad: '✕', off: '○' }[level]), h('span', {}, name), h('b', {}, word));
  const powered = d.power.on;
  return { title: 'The Router', nodes: [
    h('div', { class: 'router-face', 'data-key': 'face' },
      light('Power', powered ? 'ok' : 'off', powered ? 'On' : 'Off'),
      light('Internet', !powered ? 'off' : n.up ? 'ok' : 'bad', !powered ? 'Off' : n.up ? 'Up' : 'Down'),
      light('Upload', !powered || !n.up ? 'off' : n.congested ? 'warn' : 'ok', !powered || !n.up ? 'Off' : n.congested ? 'Full' : 'Fine')),
    h('p', { 'data-key': 'say' }, !n.up ? bad('No internet. The light is red, and so are you') : n.congested ? warn('The upload is full, so everything outside the house is slow') : n.onStandby ? warn(`The cable is out. ${link.name} is carrying everything`) : good('Connected')),
    h('h3', { 'data-key': 'h1' }, link.name),
    facts(link.isp, `${link.up} Mbps up`, `${link.down} Mbps down`, n.latency !== null && `${Math.round(n.latency)} ms right now`, link.monthly ? `${money(link.monthly)} a month` : 'Included with the house'),
    bar('Upload', n.demand, n.capacity, `${trimNumber(n.demand)} of ${n.capacity} Mbps`),
    h('h3', { 'data-key': 'h2' }, 'How it gets here'),
    rows([['Wi-Fi signal', n.wifiName]]),
    h('ul', { class: 'plain', 'data-key': 'routes' }, [...new Set([...n.list[0].routes, ...link.routes])].map((r) => {
      const until = state.routesOut[r] ?? 0;
      return h('li', { 'data-key': r }, n.cut.has(r) ? bad(`Cut: ${ROUTES[r]}${until > state.hour ? `, back in ${durationText(until - state.hour)}` : ''}`) : good(`Intact: ${ROUTES[r]}`));
    })),
    standbySection(state, d),
    h('h3', { 'data-key': 'h3' }, 'What is using the upload'),
    users.length ? rows(users.map((x) => [x.name, `${x.up} Mbps`])) : h('p', { class: 'empty', 'data-key': 'none' }, 'Nothing yet.'),
    h('h3', { 'data-key': 'h4' }, 'Change your plan'),
    linkCards(state),
  ] };
}

// ---- A device ----
/** Its name, and what you do to it when nobody is looking. */
export function deviceExtras(state, item, ui, d) {
  const why = whyNotThump(state, item.uid);
  return h('div', { class: 'extras', 'data-key': `x${item.uid}` }, ['ntp', 'gps'].some((tag) => hardware.get(item.id).tags.includes(tag)) ? timeSection(state, d) : null,
    ['lora', 'sdr', 'aerial'].filter((tag) => hardware.get(item.id).tags.includes(tag)).map((tag) => radioSection(state, d, tag)), wiresFor(state, item, d),
    h('div', { class: 'naming' }, h('label', { class: 'field' }, 'What do you call it?', h('input', { type: 'text', 'data-name': item.uid, maxlength: MAX_NAME, value: item.name ?? '', placeholder: hardware.get(item.id).name, autocomplete: 'off', spellcheck: 'false' })), button('Name it', 'rename', { arg: item.uid }), button('Suggest one', 'suggestName', { arg: item.uid })),
    ui.selected === item.uid && ui.walk ? null : h('div', { class: 'row' }, button('Hit it', 'thump', { arg: item.uid, why }), why ? reason(why) : h('span', { class: 'dim' }, 'Flat-handed, on the left. It works more often than it should.')));
}
function device(state, d, ui) {
  const item = state.hw.find((x) => x.uid === ui.device);
  const def = hardware.get(item.id);
  const info = d.power.devices.find((x) => x.uid === item.uid);
  return { title: nameOf(item), nodes: [
    h('div', { class: 'device-plate', 'data-key': 'plate' }, h('span', { class: 'tape-label' }, def.tag), h('span', { class: 'num' }, `${trimNumber(info.watts)} W, ${pence((info.watts / 1000) * BALANCE.pricePerKwh * 24)} a day`)),
    item.name ? h('p', { class: 'dim', 'data-key': 'really' }, `${def.name}, really.`) : null, ...inspector(state, d, item.uid).slice(1), deviceExtras(state, item, ui, d), def.ups ? upsSection(state, d.power) : null,
    def.genW ? generatorSection(state, d) : null, def.spot === 'roof' ? solarSection(state, d) : null, def.kind === 'power' && def.spot ? flowSection(state, d) : null, def.kind === 'smarthome' ? hubSection(state, d) : null,
  ] };
}

// ---- The bench, the shelf and the recycling ----
function bench(state, d) {
  const job = state.parcels.find((p) => p.where === 'bench');
  const waiting = state.parcels.filter((p) => p.kind === 'job' && p !== job);
  const total = job && Math.max(1, Math.round(parcelDef(job).hours));
  return { title: 'The Workbench', nodes: [
    job ? h('div', { class: 'card', 'data-key': `j${job.uid}` }, h('div', { class: 'row between' }, h('h3', {}, parcelName(job)), h('span', { class: 'num' }, `Pays ${money(jobFee(state, parcelDef(job)))}`)),
      h('p', { class: 'dim' }, parcelDef(job).note),
      job.ready ? h('p', {}, status({ glyph: '✓', level: 'ok' }, `Mended. ${parcelDef(job).done}`)) : bar('Being mended', total - (job.at - state.hour), total, `${durationText(Math.max(1, job.at - state.hour))} left`, { warnAt: 2, badAt: 2 }),
      job.ready ? h('div', { class: 'row' }, button('Pick it up', 'lift', { arg: job.uid, kind: 'primary', why: carried(state) ? 'Your hands are full' : null }), h('span', { class: 'dim' }, 'Then take it to the repairs shelf to be paid.')) : null)
      : h('p', { class: 'empty', 'data-key': 'none' }, 'Nothing on the bench but the laptop, a mug ring and a screw from something.'),
    waiting.length ? [h('h3', { 'data-key': 'h1' }, 'Waiting to be mended'), h('ul', { class: 'plain', 'data-key': 'list' }, waiting.map((p) => h('li', { 'data-key': p.uid }, parcelName(p), h('span', { class: 'dim' }, ` ${{ drive: 'on the drive', garage: 'on the floor', shelf: 'on the storage shelf', carried: 'in your hands' }[p.where]}`))))] : null,
    h('p', { class: 'dim', 'data-key': 'foot' }, `${state.stats.jobs} ${state.stats.jobs === 1 ? 'repair' : 'repairs'} handed back so far. ${d.mods.jobMul > 1 ? 'Word has got round.' : 'Neighbours leave them on the drive. Bring one to the bench and press E.'}`),
  ] };
}

function storage(state) {
  const boxes = state.parcels.filter((p) => p.where === 'shelf').sort((a, b) => a.slot - b.slot);
  const why = carried(state) ? 'Your hands are full' : null;
  return { title: 'The Storage Shelf', nodes: [
    bar('Spaces', spacesUsed(state), BALANCE.storage.spaces, `${spacesUsed(state)} of ${BALANCE.storage.spaces}`, { warnAt: 2 }),
    boxes.length ? h('ul', { class: 'cards', 'data-key': 'boxes' }, boxes.map((p) => {
      const def = parcelDef(p);
      return h('li', { class: 'card', 'data-key': p.uid }, h('h3', {}, def.name), h('p', { class: 'dim' }, def.desc ?? def.note), p.kind === 'upgrade' ? facts(effectFacts(def.effects)) : null,
        h('div', { class: 'row' }, button('Take it down', 'lift', { arg: p.uid, why, attrs: { 'aria-label': `Take down ${def.name}` } })));
    })) : h('p', { class: 'empty', 'data-key': 'none' }, 'Empty. Enjoy it. Nobody has ever seen one of these empty twice.'),
    h('p', { class: 'dim', 'data-key': 'foot' }, 'Boxes keep here for as long as you like. Rack servers take two spaces. Left on the drive, they get "looked after" by next door.'),
  ] };
}

function recycling(state, d, ui) {
  const { bag } = BALANCE.cardboard;
  const left = Math.max(1, Math.ceil((state.recycling.nextAt - state.hour) / 24));
  return { title: 'The Recycling Bag', nodes: [
    bar('In the bag', state.recycling.bag, bag, `${state.recycling.bag} of ${bag} boxes`, { warnAt: 1, badAt: 1 }),
    rows([['Collected', left === 1 ? 'Tomorrow' : `In ${days(left)}`], ['Cardboard in the garage', String(state.cardboard)], ['Recycled so far', String(state.recycling.total)]]),
    ui.walk ? null : h('div', { class: 'row' }, button('Take the cardboard out', 'recycleAll', { why: whyNotRecycleAll(state) })),
    h('p', { class: 'dim', 'data-key': 'foot' }, bagSpace(state) ? 'Cardboard only. There is a leaflet about it. There is a second leaflet about the first leaflet.' : 'Full. The council will empty it when the calendar on the fridge says so, and not before.'),
  ] };
}

const cardboard = (state) => ({ title: 'A Pile of Cardboard', nodes: [
  h('p', { 'data-key': 'p' }, state.cardboard ? `${state.cardboard} flattened ${state.cardboard === 1 ? 'box' : 'boxes'}. You can carry ${BALANCE.cardboard.hands} at once.` : 'Gone. You can see the floor. It was better before.'),
  h('p', { class: 'dim', 'data-key': 'q' }, `The household starts to mention it above ${BALANCE.cardboard.ignoreUpTo}.`),
] });

// ---- People, and things that are not computers ----
const notebook = (state) => ({ title: 'The Notebook', nodes: [doing(state, 'docs', 'Write it down'), h('div', { class: 'paper', 'data-key': 'paper' }, ...logPanel(state, 40).slice(1))] });
const kettle = (state, d) => ({ title: state.upgrades.includes('kettle') ? 'The Kettle' : 'The Flask', nodes: [
  doing(state, 'tea', 'Have a cup of tea'), h('h3', { 'data-key': 'h' }, `Your Sanity is ${Math.round(state.sanity)}`), settling(d.sanityReasons, d.sanityTarget),
  h('p', { class: 'dim', 'data-key': 'foot' }, 'It drifts towards that number. At zero, there are goats.')] });
const frontdoor = (state, d) => ({ title: 'The Front Door', nodes: [
  h('p', { 'data-key': 'say' }, state.approval > 75 ? 'They have their coats on already. Somebody is humming.' : state.approval > 45 ? 'They would come, if you asked. They would like the phone to stay here.' : state.approval > 20 ? 'You could take them out. You could start by saying sorry, and let the pudding do the rest.' : 'There is a suitcase in the hall. You think it is yours.'),
  bar('Household Approval', Math.round(state.approval), 100, `${Math.round(state.approval)} of 100`, { warnAt: 2 }),
  doing(state, 'dinner', 'Take the family out'), holidaySection(state), h('h3', { 'data-key': 'h' }, 'What they are thinking'), settling(d.approvalReasons, d.approvalTarget),
  h('p', { class: 'dim', 'data-key': 'foot' }, 'It drifts towards that number. At zero, the lab goes out with the recycling.')] });
/** One thing in the house or garden, up close. */
function thing(state, d, ui) {
  const def = smartThings.get(ui.thing);
  const on = state.smart[def.id];
  const group = smartGroups.get(def.group);
  const have = group.items.filter((x) => state.smart[x.id] !== undefined).length;
  return { title: def.name, nodes: [
    h('p', { 'data-key': 'say' }, on === undefined ? 'It has a switch, or it does not need one. It has worked perfectly for years. You have had an idea.' : !answers(state, d, def.id) ? bad(whySilent(state, d, def.id)) : on || actOf(def.id).press ? good(upTo(state, def)) : status({ glyph: '○', level: 'off' }, `${upTo(state, def)} It is waiting to be asked by a computer`)),
    h('div', { class: 'row', 'data-key': 'do' }, smartControl(state, d, def, false)),
    rows([['Where', PLACES[def.place].replace('the ', '')], ['Speaks', PROTOCOLS[protocolOf(def.id)].name], ['Smart things in the house', `${d.smart.total} of ${d.smart.of}`], [`${group.name}, converted`, `${have} of ${group.items.length}`]]),
    h('p', { class: 'dim', 'data-key': 'foot' }, 'Finishing the set is worth: ', effectFacts(group.bonus).join(', '), '.'),
  ] };
}
function person(state, d, ui) {
  const p = d.people.find((x) => x.def.id === ui.person);
  const why = whyNotTalk(state, p.def.id);
  return { title: p.def.name, nodes: [
    h('div', { class: 'who', 'data-key': 'who' }, h('img', { class: 'portrait', src: `assets/portraits/${p.def.model}.webp`, alt: '', width: 160, height: 160 }), h('p', { class: 'dim' }, p.def.about)),
    h('p', { class: 'bubble', 'data-key': 'say' }, p.def.says[p.level]),
    bar('Mood', Math.round(p.mood), 100, `${Math.round(p.mood)}, heading for ${Math.round(p.target)}`, { warnAt: 9, badAt: 9 }),
    h('div', { class: 'row', 'data-key': 'do' }, button(`Sit down with ${p.def.name}`, 'talk', { arg: p.def.id, why, kind: why ? '' : 'primary' }), why ? reason(why) : h('span', { class: 'dim' }, 'Mood +8. Do not mention computers.')),
    h('h3', { 'data-key': 'h' }, 'On their mind'), p.reasons.length ? rows(p.reasons.map(([words, n]) => [words, signed(n)])) : h('p', { class: 'dim', 'data-key': 'none' }, 'Nothing. It is suspicious.'),
  ] };
}
function drawer(state) {
  const why = whyNotRummage(state);
  const wanted = cableWanted(state);
  return { title: 'The Drawer of Cables', nodes: [
    h('p', { 'data-key': 'say' }, wanted ? warn(`You are looking for ${wanted}. It is not in here. You know it is not in here`) : 'It opens as far as the thing that stops it opening. Everything in it might be useful, which is why it is still in it.'),
    h('div', { class: 'row', 'data-key': 'do' }, button('Have a rummage', 'rummage', { why, kind: why ? '' : 'primary' }), why ? reason(why) : h('span', { class: 'dim' }, 'It may save you. It will not have the cable you need.')),
    state.drawer.part ? h('p', { 'data-key': 'part' }, good('You have a mystery part. The next fix is free')) : null,
    rows([['Rummages', String(state.drawer.draws)], ['Cables found just after buying another', String(state.drawer.found)], ['Cables in total', 'Yes']]),
    logRow(state),
  ] };
}
const logRow = (state) => { const last = [...state.log].reverse().find((x) => x.text.startsWith('The Drawer of Cables')); return last ? h('p', { class: 'dim', 'data-key': 'last' }, last.text.replace('The Drawer of Cables', 'Last time')) : null; };
const cat = (state) => ({ title: 'The Cat', nodes: [
  h('p', { 'data-key': 'say' }, state.hour - (state.activityAt.cat ?? -1e9) < 24 ? 'It has been stroked, and is considering whether that was a mistake.' : 'It has a name. It does not answer to it. It would like you to know it could switch everything off.'),
  doing(state, 'cat', 'Stroke the cat'),
  h('div', { class: 'row', 'data-key': 'shoo' }, button('Move it', 'shoo', { why: whyNotShoo(state) }), whyNotShoo(state) ? reason(whyNotShoo(state)) : h('span', { class: 'dim' }, 'It will be back.')),
  rows([['Job title', 'Head of Physical Security'], ['Currently', whereIsCat(state)], ['Cables chewed', String(state.stats.chewed)], ['Incidents it will admit to', '0']])] });
const freezer = (state, d) => ({ title: 'The Freezer', nodes: [
  h('p', { 'data-key': 'say' }, 'Peas, more peas, and something in foil dated the year you moved in.'),
  rows([['In there', d.power.grid ? '−18°C' : '−18°C, for now'], ['Out here', `${Math.round(d.temp)}°C`], ['Shares a socket with', 'The lab, and knows it'], ['Bags of peas', '3']]),
  h('p', { class: 'dim', 'data-key': 'foot' }, d.power.grid ? 'It was here first. It has never once asked for a firmware update.' : 'The power is off. The peas have started a clock of their own.')] });
const bicycle = (state) => ({ title: 'The Bicycle', nodes: [
  h('p', { 'data-key': 'say' }, 'You will ride it when things calm down. It has a cobweb, and the cobweb has a cobweb.'),
  rows([['Miles this year', '0.0'], ['Days since you said you would', String(Math.floor(state.hour / 24))], ['Tyres', 'Philosophical'], ['Basket', 'Contains a network cable']])] });
const mower = (state) => ({ title: 'The Mower', nodes: [
  h('p', { 'data-key': 'say' }, 'The lawn is a documentation problem.'),
  rows([['Length of the grass', `${(6 + (state.hour / 24) * 0.12).toFixed(1)} cm`], ['Fuel', 'Some'], ['Last serviced', 'Is that a thing people do'], ['Next door\'s lawn', 'Immaculate. Pointedly']])] });
const bin = (state) => ({ title: 'The Wheelie Bin', nodes: [
  h('p', { 'data-key': 'say' }, 'Household waste only. There is a power supply at the bottom that says otherwise.'),
  rows([['Collected', 'Wednesday, or the other Wednesday'], ['Belongs to', 'Number 14, according to the paint'], ['Contents', `${Math.min(99, 20 + Math.floor(state.hour / 24) % 14 * 6)}% full`]]),
  h('p', { class: 'dim', 'data-key': 'foot' }, 'Cardboard goes in the bag next to it.')] });
/** What you know, as furniture. */
function books(state) {
  const ids = Object.keys(SUBJECTS);
  const have = ids.map((id) => [id, lessonsIn(id), lessonsIn(id).filter((x) => state.upgrades.includes(x.id))]);
  const n = have.reduce((sum, [, , got]) => sum + got.length, 0);
  const lesson = studying(state);
  return { title: 'Things You Have Read', nodes: [
    h('p', { 'data-key': 'n' }, `${n} ${n === 1 ? 'book' : 'books'}. The spines are cracked at the first chapter, and again at the index.`),
    lesson ? h('p', { 'data-key': 'now' }, status({ glyph: '◌', level: 'info' }, `On the go: ${lesson.def.name}. ${durationText(Math.max(1, lesson.left))} left`)) : null,
    have.filter(([, , got]) => got.length).map(([id, all, got]) => h('section', { 'data-key': id }, h('h3', {}, SUBJECTS[id].name, got.length === all.length ? ' ✓' : ''), h('p', { class: 'dim' }, got.length === all.length ? 'All of it. The certificate is on the wall. You signed it yourself.' : `${got.length} of ${all.length}`), h('p', {}, got.map((x) => x.name).join(', ')))),
    h('div', { class: 'row', 'data-key': 'go' }, button('See what else there is to learn', 'openLearning', { kind: 'primary' })),
  ] };
}
/** Something that belongs to somebody else. */
function guest(state) {
  const now = staying(state);
  if (!now) return { title: 'An Empty Corner', nodes: [h('p', { 'data-key': 'gone' }, 'It has gone home. There is a mark on the floor.')] };
  return { title: now.name, nodes: [
    h('p', { 'data-key': 'yes' }, now.yes), rows([['Belongs to', neighbourOf.get(now.id).name], ['Goes home in', durationText(Math.max(1, now.left))]]),
    h('div', { 'data-key': 'does' }, facts(...effectFacts(now.effects))),
    h('div', { class: 'row', 'data-key': 'go' }, button('See the street', 'openStreet', { arg: now.id })),
  ] };
}
const photo = (state, d, ui) => ({ title: 'Employee of the Month', nodes: [ui.portrait(state.character, state.player), h('p', { class: 'dim', 'data-key': 'foot' }, `Awarded ${dateText(state.hour)}, and every month before that. There is one employee.`)] });

// ---- The radio ----
function radio(state, d, ui) {
  const { radio: on, station, musicVolume } = ui.settings;
  const now = STATIONS.find((x) => x.id === station) ?? STATIONS[0];
  return { title: 'The Radio', nodes: [
    h('div', { class: 'radio-face', 'data-key': 'face' }, h('div', { class: 'dial', 'aria-hidden': 'true' }, STATIONS.map((x) => h('span', { class: x === now ? 'on' : '' }, x.freq)), h('i', { style: `--at:${STATIONS.indexOf(now) / (STATIONS.length - 1)}` })),
      h('p', { 'data-key': 'now' }, !on ? status({ glyph: '○', level: 'off' }, 'Off. You can hear the lab thinking') : !d.power.on ? bad('No electricity. It has gone very quiet') : good(`${now.freq}, ${now.name}`)), on ? h('p', { class: 'dim', 'data-key': 'track' }, now.track) : null),
    h('div', { class: 'row', 'data-key': 'do' }, button(on ? 'Turn it off' : 'Turn it on', 'radio', { kind: 'primary', attrs: { 'aria-pressed': String(on) } }), h('label', { class: 'field vol' }, 'Volume', h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: musicVolume, 'data-setting': 'musicVolume' }))),
    h('fieldset', { class: 'picker', 'data-key': 'stations' }, h('legend', {}, 'Stations'), STATIONS.map((x) => h('button', { type: 'button', class: 'pick-card', 'data-key': x.id, 'data-act': 'station', 'data-arg': x.id, 'aria-pressed': String(x === now) }, h('b', {}, `${x.freq} ${x.name}`), h('span', {}, x.about)))),
  ] };
}
// ---- The pile, and upstairs ----
const pile = (state) => ({ title: 'The Pile', nodes: [h('p', { 'data-key': 'say' }, pileLine(state)), pileList(state), h('p', { class: 'dim', 'data-key': 'foot' }, 'Listing something puts it on the internet with a photograph of your foot in it.')] });
const kitdesk = (state, d) => ({ title: 'Kit\'s Desk', nodes: [
  h('p', { 'data-key': 'say' }, 'Three energy drinks, a sock, and a screen showing your graphs. You did not give anybody your graphs.'),
  rows([['Ping', d.network.up && d.network.latency !== null ? `${Math.round(d.network.latency)} ms. Kit has opinions` : 'None. Kit has more opinions'], ['Block game', state.services.game ? 'Open' : 'Not installed. You have been told'], ['Password', 'The same as yours. You should change yours'], ['Homework', 'Rendering']])] });
const attic = (state, d, ui) => {
  const { active, actionsLeft, cableStage, clues, stash, upgrades } = state.attic;
  const conditions = atticConditions(state);
  const whySearch = whyNotSearchAttic(state);
  const whyTrace = whyNotTraceCable(state);
  const rowsUpgrades = ATTIC_UPGRADES.map((item) => {
    const fitted = upgrades.includes(item.id);
    const why = fitted ? 'Already fitted' : whyNotAtticUpgrade(state, item.id);
    return h('li', { class: 'card', 'data-key': item.id },
      h('div', { class: 'row between' }, h('h3', {}, item.name), fitted ? good('Fitted') : button(`Fit, ${money(item.cost)}`, 'atticUpgrade', { arg: item.id, why, kind: why ? '' : 'primary' })),
      h('p', { class: 'dim' }, item.desc));
  });
  return { title: state.stage >= 3 ? 'The Attic' : 'The Loft Hatch', nodes: [
    h('p', { 'data-key': 'say' }, state.stage < 3
      ? 'There is a hatch in the landing ceiling. It opens when the lab reaches Stage 3.'
      : 'Free space above the landing, a better radio signal and a temperature that has never been sensible. The cable in the rafters is not the one you ran.'),
    state.stage >= 3 ? h('p', { class: 'dim', 'data-key': 'cost' }, 'Each search, cable trace or trip downstairs takes an hour and one action. Gear left up here wears faster in heat, damp and pests.') : null,
    state.stage < 3 ? null : rows([
      ['Visit', active ? `${actionsLeft} of 3 actions left` : 'Not in the attic'],
      ['Seasonal temperature', `${conditions.temp}°C${upgrades.includes('sensors') ? ' (sensors fitted)' : ''}`],
      ['Heat risk', `${(conditions.heat * 100).toFixed(1)}% wear per day`],
      ['Damp risk', `${(conditions.damp * 100).toFixed(1)}% wear per day`],
      ['Pest risk', `${(conditions.pests * 100).toFixed(1)}% wear per day`],
      ['Wi-Fi signal', d.network.wifiName],
      ['Stash', `${stash.length} of ${atticCapacity(state)} spaces used`],
      ['Cable clues', String(clues)],
      ['Screwdrivers lost up here', String(state.driver.lost.filter((x) => x.where === 'in the attic').length)],
      ...(state.driver.ceilings ? [['Holes in the bedroom ceiling', String(state.driver.ceilings)]] : []),
    ]),
    // With a pair of legs, the attic is a place, and things are done where they are.
    state.stage >= 3 && ui.walk && (active || ui.inAttic) ? h('div', { class: 'row', 'data-key': 'legs' },
      ui.inAttic ? null : button('Climb up', 'atticUp', { kind: 'primary' }),
      ui.inAttic && !active ? button(upgrades.includes('ladder') ? 'Start another look round, 1 hour and Sanity −2' : 'Start another look round, 3 hours and Sanity −4', 'atticVisit') : null,
      button(ui.inAttic ? 'Climb back down' : 'Call it a day', 'atticDown'))
      : state.stage < 3 ? null : active
      ? h('div', { class: 'row', 'data-key': 'actions' },
        button('Search the eaves', 'atticSearch', { why: whySearch, kind: whySearch ? '' : 'primary' }),
        button('Trace the mystery cable', 'atticTrace', { why: whyTrace }),
        state.attic.wasps ? button('Clear the wasp nest', 'atticClear', { why: whyNotClearWasps(state) }) : null,
        state.driver.hoard === 1 ? button('Look behind the water tank', 'atticHoard', { why: whyNotVisitHoard(state) }) : null,
        button('Climb back down', 'atticLeave'))
      : h('div', { class: 'row', 'data-key': 'visit' },
        button(upgrades.includes('ladder') ? 'Climb up, 1 hour and Sanity −2' : 'Climb up, 3 hours and Sanity −4', 'atticVisit', { kind: 'primary' })),
    state.stage >= 3 && !upgrades.includes('boarding') ? h('p', { class: 'dim', 'data-key': 'joists' }, 'There is no floor yet. Anything you drop may go through the ceiling, and the household sleeps under it.') : null,
    state.driver.hoard ? h('div', { class: 'card', 'data-key': 'hoard' }, h('h3', {}, state.driver.hoard === 2 ? 'The Something Else' : 'Behind the water tank'), h('p', { class: 'dim' }, state.driver.hoard === 2 ? 'It has 212 screwdrivers, nine 10mm sockets and a system. It nodded at you. You have never been so understood.' : 'Something is glinting. Something else is keeping very still.')) : null,
    stash.length ? h('ul', { class: 'cards', 'data-key': 'stash' }, stash.map((item) => h('li', { class: 'card', 'data-key': item.uid },
      h('h3', {}, hardware.get(item.id).name), h('p', { class: 'dim' }, `Stored up here. Wear: ${Math.round(item.wear * 100)}%.`),
      button('Bring downstairs', 'atticRetrieve', { arg: item.uid, why: whyNotRetrieveAttic(state, item.uid) })))) : null,
    state.stage >= 3 ? [
      h('h3', { 'data-key': 'quest' }, `Mystery cable: ${Math.min(cableStage, 4)} of 4 sections traced`),
      h('h3', { 'data-key': 'upgrades' }, 'Attic improvements, fitted between visits'),
      h('ul', { class: 'cards', 'data-key': 'upgrade-list' }, rowsUpgrades),
    ] : null,
  ] };
};
const sparebed = (state) => ({ title: 'The Spare Room', nodes: [
  h('p', { 'data-key': 'say' }, 'For guests. There have been no guests since the garage started humming.'),
  rows([['Under the bed', 'The box for every router you have owned'], ['On the bed', 'Coats'], ['Would make', 'A lovely second site'], ['Household view of that', 'No']])] });
const boxdesk = (state, d) => ({ title: 'Sam\'s Desk', nodes: [
  h('p', { 'data-key': 'say' }, d.network.up ? 'There is a call going on. You are in the background of it now. Several people have waved.' : 'The call has frozen on Sam, mid-word, eyes shut. It has been like that for a while.'),
  rows([['Broadband', d.network.up ? (d.network.congested ? 'Struggling, and blamed on you' : 'Fine, and nobody has said so') : 'Gone'], ['Noise from the garage', `${trimNumber(d.noise)} of ${d.stage.noiseTolerance} tolerated`], ['Background', 'A photograph of a tidier room'], ['Notes', '"Ask about the shed"']])] });
const airing = (state, d) => ({ title: 'The Airing Cupboard', nodes: [
  h('p', { 'data-key': 'say' }, 'Warm, dry, dark, and near the middle of the house. You have measured it. Twice. The towels know.'),
  rows([['Temperature', '27°C'], ['Would fit', 'One small switch, and nobody would ever find it'], ['Temperature in the garage', `${Math.round(d.temp)}°C`], ['Towels', 'Folded, and against the idea']])] });
function phone(state, d) {
  const rooms = Object.entries(PLACES).map(([id, name]) => [id, name, SMART.filter((item) => item.place === id && state.smart[item.id] !== undefined)]).filter(([, , items]) => items.length);
  const count = rooms.reduce((total, [, , items]) => total + items.length, 0);
  const roomCards = rooms.map(([id, name, items]) => {
    const devices = items.map((item) => h('li', { class: 'phone-device', 'data-key': item.id },
      h('div', {}, h('b', {}, item.name), h('span', { class: 'dim' }, !answers(state, d, item.id) ? 'Unavailable' : upTo(state, item))),
      smartControl(state, d, item, true)));
    return h('section', { class: 'phone-room', 'data-key': `phone-${id}` },
      h('h3', {}, name.replace(/^the /, '')), h('ul', { class: 'phone-devices' }, devices));
  });
  return { title: 'Home Assistant on your phone', nodes: [
    h('div', { class: 'phone-frame' },
      h('div', { class: 'phone-screen' },
      h('div', { class: 'phone-statusbar' }, h('span', {}, clockText(state.hour)), h('span', {}, d.network.up ? '● Connected' : '○ Offline')),
      h('div', { class: 'phone-app-head' }, h('span', { class: 'phone-app-icon', 'aria-hidden': 'true' }, 'HA'), h('div', {}, h('b', {}, 'Home Assistant'), h('span', { class: 'dim' }, `${count} connected ${count === 1 ? 'device' : 'devices'}`))),
      !d.smart.works ? h('p', { class: 'phone-warning', role: 'status' }, 'Home Assistant is unavailable. Controls will work when it is back.') : null,
      count ? roomCards : h('p', { class: 'empty' }, state.stage < 2 ? 'The Home Assistant app is available from Stage 2.' : 'No devices are connected yet. Add them in the Home Assistant app.'),
      state.stage >= 2 ? button('Open Home Assistant app', 'phoneHomeAssistant', { small: true, attrs: { 'aria-label': 'Open the Home Assistant app' } }) : null,
      h('div', { class: 'phone-homebar', 'aria-hidden': 'true' }))),
  ] };
}

// ---- The controller on the wall ----
function climate(state, d) {
  const air = d.climate;
  const { target } = state.climate;
  const { lowest, highest } = BALANCE.climate;
  const cooling = air.units > 0;
  const deg = (n) => `${n.toFixed(1)}°`;
  const set = state.climate.mode;
  return { title: 'The Air in Here', nodes: [
    h('div', { class: 'air-face', 'data-key': 'face' }, h('b', { class: 'num' }, deg(air.temp)), h('span', {}, `${Math.round(air.humidity)}% damp`), h('span', {}, air.word)),
    h('p', { 'data-key': 'state' }, !(d.power.on && d.power.grid) ? bad('The mains is off, so the air is doing as it likes')
      : !cooling && !air.canRecover ? warn('Nothing is connected to this yet. It is a thermometer with ambitions')
        : air.mode === 'off' ? warn('Switched off')
          : air.flatOut ? warn(`Flat out, and still not at ${target}°. It needs less heat or more cooling`)
            : air.moved ? good(`Sending ${trimNumber(air.moved)} W of heat into the house`)
              : air.removed > 0.05 ? good('Cooling, and sending the heat outside') : good('Cool enough already. It is resting')),
    h('h3', { 'data-key': 'h1' }, 'Aim for'),
    h('div', { class: 'row', 'data-key': 'target' }, button('−', 'airTarget', { arg: target - 1, why: target <= lowest ? `It will not go below ${lowest}°` : null, attrs: { 'aria-label': 'One degree cooler' } }), h('b', { class: 'num air-target' }, `${target}°`),
      button('+', 'airTarget', { arg: target + 1, why: target >= highest ? `It will not go above ${highest}°` : null, attrs: { 'aria-label': 'One degree warmer' } }), cooling ? null : h('span', { class: 'dim' }, 'It needs Proper Air Conditioning, from Upgrades, before this does anything')),
    h('h3', { 'data-key': 'h2' }, 'Where the heat goes'),
    Object.entries(MODES).map(([id, { name, hint }]) => {
      const why = whyNotMode(id, d.mods);
      return h('div', { class: 'row', 'data-key': `mode-${id}` }, button(name, 'airMode', { arg: id, why, kind: set === id ? 'primary' : '', attrs: { 'aria-pressed': String(set === id) } }), why ? reason(why) : h('span', { class: 'dim' }, hint));
    }),
    h('h3', { 'data-key': 'h3' }, 'What it is up against'),
    rows([['Outside', deg(air.out)], ['In here, without it', deg(air.raw)], ['Taken away', `${deg(air.removed)} of ${trimNumber(air.most)}° at most`], ['Electricity', `${trimNumber(air.watts)} W`], ...(air.saving > 0 ? [['Saved on heating', `${money(air.saving)} a month`]] : [])]),
    air.wear > 1 ? h('p', { 'data-key': 'damp' }, warn('It is damp enough in here to wear the machines out faster')) : null,
  ] };
}

/** Everything worth knowing, newest first. What has happened since you last looked is marked. */
const MOST_NEWS = 40;
function missed(state, d, ui) {
  const fresh = new Set(since(state.log, ui.newsFrom));
  const list = state.log.filter(isNews).slice(-MOST_NEWS).reverse();
  const n = list.filter((e) => fresh.has(e)).length;
  const today = Math.floor(state.hour / 24);
  return { title: 'What Did I Miss?', nodes: [
    h('p', { 'data-key': 'lead' }, !list.length ? 'Nothing at all. Enjoy it.' : n ? `${n} ${n === 1 ? 'thing has' : 'things have'} happened since you last looked.` : 'Nothing new since you last looked.'),
    h('ol', { class: 'log news', 'data-key': 'news' }, list.map((e) => h('li', { class: `${e.kind} ${fresh.has(e) ? 'fresh' : ''}` }, h('span', { class: 'glyph', 'aria-hidden': 'true' }, LOG_GLYPH[e.kind]), h('span', { class: 'when' }, Math.floor(e.hour / 24) === today ? clockText(e.hour) : dateText(e.hour)), h('span', {}, fresh.has(e) ? h('b', { class: 'new-tag' }, 'New') : null, e.text)))),
  ] };
}

const WINDOWS = { missed, driver: driverWindow, spaghettron: printerWindow, car: carWindow, climate, radio, pile, kitdesk, attic, lofthatch: attic, sparebed, boxdesk, airing, phone, fiddler: fiddlerWindow, meter, router, device, bench, storage, recycling, cardboard, notebook, kettle, frontdoor, thing, person, drawer, cat, freezer, bicycle, mower, bin, photo, books, guest };

export function windowNodes(kind, state, d, ui) {
  const { title, nodes } = WINDOWS[kind](state, d, ui);
  // No two windows look alike, and none looks like the laptop.
  return [h('div', { class: 'win-head', 'data-key': 'head' }, h('h2', { id: 'dialog-title', tabindex: '-1' }, title), button([icon('stepback', 16), ui.walk ? 'Step back' : 'Close'], 'close', { small: true, kind: 'step-back', attrs: { title: 'E or Esc' } })),
    h('div', { class: 'win-body', 'data-key': 'body' }, nodes)];
}
