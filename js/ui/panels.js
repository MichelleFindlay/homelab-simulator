// The tabbed panels and the cards under the rack. Each returns nodes for the current state.
import { h, button, bar } from './dom.js';
import { standbySection } from './wires.js';
import { money, signedMoney, signed, gigabytes, narrate, trimNumber, batteryText, STATUS, deviceStatus, LOG_GLYPH } from './format.js';
import { BALANCE } from '../data/balance.js';
import { STAGES, NEXT_AFTER_LAST } from '../data/stages.js';
import { ROUTES } from '../data/links.js';
import { CATEGORIES } from '../data/services.js';
import { activities, hardware, incidents, links, nameOf, services } from '../engine/content.js';
import * as act from '../engine/actions.js';
import { derive } from '../engine/derive.js';
import { milestones } from '../engine/milestones.js';
import { historyOf } from '../engine/record.js';
import { backupStatus, usageByDevice } from '../engine/storage.js';
import { fixCost, fixHours, fillText, isBlocked, stubborn, titleOf, visible } from '../engine/incidents.js';
import { whyNotExcuse, whyNotSearch } from '../engine/desperate.js';
import { exportPrice, tripChance } from '../engine/power.js';
import { bare, driverNow } from '../engine/driver.js';
import { carStrip } from './car.js';
import { whyNotProtected } from '../engine/cluster.js';
import { inPool, whyNotPool } from '../engine/pool.js';
import { pastNote } from '../engine/docs.js';
import { burnRate, fuelCost, generatorOf, startOdds, tankSize, whyNotRefuel, whyNotStart } from '../engine/generator.js';
import { layoutSwitch, migratePage } from './migrate.js';
import { skyText } from '../engine/sun.js';
import { ISP_MAX_HOMES, ISP_MONTHLY_PER_HOME, ISP_UPLOAD_PER_HOME } from '../data/isp.js';
import { RING } from '../data/ring.js';
import { ispReady, whyNotAcceptIspCustomer } from '../engine/isp.js';

import { dateText, durationText } from '../engine/calendar.js';
import { alertsSection, temporarySection } from './later.js';

export const status = (s, text = s.word) => h('span', { class: `status ${s.level}` }, h('span', { 'aria-hidden': 'true', class: 'glyph' }, s.glyph), ` ${text}`);
export const reason = (why) => (why ? h('span', { class: 'why' }, why) : null);
export const facts = (...list) => h('p', { class: 'facts' }, list.flat().filter(Boolean).map((f) => h('span', {}, f)));
export const byStage = (map, state) => [...map.values()].filter((x) => x.stage <= state.stage).sort((a, b) => b.stage - a.stage);
export const deviceNameOf = (state, uid) => { const item = state.hw.find((x) => x.uid === uid); return item ? nameOf(item) : 'lab'; };

export function laterNote(map, state, noun) {
  const next = [...map.values()].filter((x) => x.stage === state.stage + 1).length;
  return next ? h('p', { class: 'dim note' }, `${next} more ${noun} at ${STAGES[state.stage].name}.`) : null;
}

// ---- Left column ----
/** What a milestone pays, in words. */
const prize = (m) => [m.reward.money && money(m.reward.money), m.reward.rep && `${m.reward.rep} Reputation`, m.reward.sanity && `Sanity +${m.reward.sanity}`, m.reward.approval && `Household +${m.reward.approval}`, ...effectFacts(m.effects).map((x) => `${x}, for good`)].filter(Boolean);
function milestoneList(state) {
  const list = milestones(state, derive(state));
  if (!list.length) return null;
  return h('div', { class: 'milestones' }, h('h4', {}, 'On the way'), h('ul', { class: 'plain' }, list.map((m) => h('li', { 'data-key': m.id, class: m.done ? 'done' : '' }, h('div', {}, m.done ? status({ glyph: '✓', level: 'ok' }, m.name) : h('b', {}, m.name)),
    m.done ? null : [h('p', { class: 'dim' }, `${m.line} ${m.items.map((i) => (i.need === 1 ? `${i.label}: ${i.have ? 'yes' : 'not yet'}` : `${i.label}: ${i.have} of ${i.need}`)).join('. ')}.`), facts(...prize(m))]))));
}
export function goalCard(state) {
  const { items, met, last } = act.goalProgress(state);
  const next = last ? NEXT_AFTER_LAST : STAGES[state.stage];
  const cost = items.slice(0, 2).map((i) => (i.money ? money(i.need) : `${i.need} Reputation`)).join(' and ');
  return [
    h('h3', {}, last && met ? 'You have outgrown this' : `Next: ${next.name}`),
    h('ul', { class: 'goals' }, items.map((i) => {
      const done = i.have >= i.need;
      return h('li', { class: done ? 'ok' : '' },
        h('span', { class: 'glyph', 'aria-hidden': 'true' }, done ? '✓' : '○'),
        h('span', {}, i.label, h('span', { class: 'sr' }, done ? ' (done)' : ' (not yet)')),
        h('span', { class: 'num' }, i.need === 1 ? (done ? 'Yes' : 'Not yet') : `${i.money ? money(i.have) : i.have} of ${i.money ? money(i.need) : i.need}`));
    })),
    last && met ? h('p', {}, NEXT_AFTER_LAST.text) : null,
    milestoneList(state),
    last ? null : h('div', { class: 'row' }, button(`Move to ${next.name}`, 'advance', { kind: met ? 'primary' : '', why: met ? null : 'Meet the goals above first' }), h('span', { class: 'dim' }, `Costs ${cost}`)),
    act.canSignOff(state) ? h('div', { class: 'row' }, button('Sign off this run', 'signoff', { kind: last ? 'primary' : '' }), last ? null : h('span', { class: 'dim' }, 'Or stop here, a winner. There is no shame in it')) : null,
  ];
}

export function capacityCard(state, d) {
  const cpu = d.hosts.reduce((n, x) => n + (x.item.status === 'failed' ? 0 : x.def.cpu), 0);
  const ram = d.hosts.reduce((n, x) => n + (x.item.status === 'failed' ? 0 : x.def.ram), 0);
  const cpuUsed = d.hosts.reduce((n, x) => n + x.cpu, 0);
  const ramUsed = d.hosts.reduce((n, x) => n + x.ram, 0);
  return [
    h('h3', {}, 'Capacity'),
    h('div', { class: 'bars' },
      bar('Processor', cpuUsed, cpu, `${trimNumber(cpuUsed)} of ${cpu}`),
      bar('Memory', ramUsed, ram, `${trimNumber(ramUsed)} of ${ram} GB`),
      bar('Storage', d.storage.used, d.storage.cap, `${gigabytes(d.storage.used)} of ${gigabytes(d.storage.cap)}`),
      bar('Upload', d.network.demand, d.network.capacity, `${trimNumber(d.network.demand)} of ${d.network.capacity} Mbps`),
      bar('Power', d.power.load, d.power.limit, `${trimNumber(d.power.load)} of ${d.power.limit} W`),
      bar('Shelf space', d.shelf.used, d.shelf.total, `${d.shelf.used} of ${d.shelf.total}`),
      d.shelf.rack.total ? bar('Rack space', d.shelf.rack.used, d.shelf.rack.total, `${d.shelf.rack.used} of ${d.shelf.rack.total}U`) : null,
      bar('Network ports', d.network.ports.used, d.network.ports.total, `${d.network.ports.used} of ${d.network.ports.total}`)),
  ];
}

export function activitiesCard(state, ui) {
  return [
    h('h3', {}, 'Things you can do'),
    h('div', { class: 'acts' }, [...activities.values()].filter((a) => a.stage <= state.stage).map((a) => {
      if (ui.walk && a.at) return h('div', { 'data-key': a.id }, h('span', {}, a.name), h('span', { class: 'dim' }, `At ${a.at}. ${a.hint}`));
      const why = act.whyNotActivity(state, a.id);
      const cost = act.activityCost(state, a);
      return h('div', { 'data-key': a.id },
        button(cost ? `${a.name}, ${money(cost)}` : a.name, 'activity', { arg: a.id, why }),
        h('span', { class: 'dim' }, why ?? a.hint));
    })),
  ];
}

export function inspector(state, d, uid) {
  const item = state.hw.find((x) => x.uid === uid);
  if (!item) return [];
  const def = hardware.get(item.id);
  const host = d.hosts.find((x) => x.uid === uid);
  const vol = d.storage.volumes.find((v) => v.uid === uid);
  const used = Object.entries(state.services).filter(([, v]) => v.host === uid || v.vol === uid).map(([id]) => services.get(id).name);
  const whyRepair = act.whyNotRepair(state, uid);
  const whySell = act.whyNotSell(state, uid);
  const whyPile = act.whyNotRetire(state, uid);
  const wear = Math.min(100, Math.round(item.wear * 100));
  return [
    h('div', { class: 'row between' }, h('h3', {}, nameOf(item)), button('Close', 'select', { arg: '', small: true })),
    h('p', {}, status(deviceStatus(state, d, item))),
    h('p', { class: 'dim' }, def.desc),
    h('div', { class: 'bars' },
      host ? bar('Processor', host.cpu, def.cpu, `${trimNumber(host.cpu)} of ${def.cpu}`) : null,
      host ? bar('Memory', host.ram, def.ram, `${trimNumber(host.ram)} of ${def.ram} GB`) : null,
      vol ? bar('Storage', vol.used, vol.cap, `${gigabytes(vol.used)} of ${gigabytes(vol.cap)}`) : null,
      bar('Wear', wear, 100, `${wear}%`, { warnAt: 0.6, badAt: 0.95 }),
      bar('Dust', Math.round(item.dust * 100), 100, `${Math.round(item.dust * 100)}%`, { warnAt: 0.5, badAt: 0.9 })),
    h('p', { class: 'facts' }, h('span', {}, used.length ? `Used by ${used.join(', ')}` : 'Nothing is using it'), historyOf(state, uid) ? h('span', {}, `Blamed for ${historyOf(state, uid)} incident${historyOf(state, uid) === 1 ? '' : 's'}`) : null),
    h('div', { class: 'row' }, button('Blow the dust out', 'clean', { arg: uid, why: item.dust > 0.02 ? null : 'It is as clean as it is going to get' })),
    h('div', { class: 'row' },
      button(`Replace like for like, ${money(act.repairPrice(item))}`, 'repair', { arg: uid, why: whyRepair }), reason(whyRepair)),
    h('div', { class: 'row' },
      button(item.status === 'failed' ? 'Take to the tip' : `Sell, ${money(act.resaleValue(item))}`, 'sell', { arg: uid, why: whySell }), whyPile && whyPile !== whySell ? null : button('Keep it, on the pile', 'retire', { arg: uid, why: whyPile }), reason(whySell)),
  ];
}

// ---- Services ----
const WHY_USED = (ids) => ids.map((id) => services.get(id).name).join(', ');

function runningService(state, d, id, open) {
  const def = services.get(id);
  const svc = state.services[id];
  const info = d.services[id];
  const wait = svc.busyUntil > state.hour ? `, ${durationText(svc.busyUntil - state.hour)} left` : '';
  const text = info.status === 'up' ? 'Working' : info.status === 'busy' ? `${{ install: 'Installing', move: 'Moving', failover: 'Starting somewhere else' }[svc.busyWhy] ?? 'Busy'}${wait}` : `${STATUS[info.status].word}: ${info.reason}${wait}`;
  const moves = (kind) => act.moveTargets(state, id, kind);
  const hostTargets = moves('host');
  const volumeTargets = moves('vol');
  const volumeUsage = usageByDevice(state);
  const clusterHost = hostTargets.find((item) => state.nodes.includes(item.uid));
  const pooled = inPool(state, svc.vol);
  const poolVolume = pooled ? null : volumeTargets.find((item) => inPool(state, item.uid));
  const clusterVolume = volumeTargets.filter((item) => state.nodes.includes(item.uid) && !inPool(state, item.uid))
    .sort((a, b) => volumeUsage.get(a.uid).gb / hardware.get(a.id).gb - volumeUsage.get(b.uid).gb / hardware.get(b.id).gb)[0];
  return h('li', { 'data-key': id, class: `card ${open ? 'open' : ''} is-${info.status}` },
    h('div', { class: 'app' }, badge(def),
      h('div', {}, h('h4', {}, def.name), status(STATUS[info.status], text)),
      h('div', { class: 'app-foot' }, h('span', { class: 'num' }, def.income ? `${money(def.income)}/mo` : 'No income'),
        button(open ? 'Close' : 'Manage', 'manage', { arg: id, small: true, attrs: { 'aria-expanded': String(open), 'aria-label': `${open ? 'Close' : 'Manage'} ${def.name}` } }))),
    open ? h('div', { class: 'manage' },
      h('p', { class: 'dim' }, def.desc),
      facts(state.nodes.includes(svc.host) ? 'Runs on cluster' : `Runs on ${deviceNameOf(state, svc.host)}`,
        pooled ? 'Stored in the pool' : state.nodes.includes(svc.vol) ? 'Stored on cluster' : `Stored on ${deviceNameOf(state, svc.vol)}`,
        svc.copy && (pooled && inPool(state, svc.copy) ? 'Kept twice' : state.nodes.includes(svc.copy) ? 'Second copy on cluster' : `Second copy on ${deviceNameOf(state, svc.copy)}`),
        state.services.hamgr && (whyNotProtected(state, id) ?? 'Would survive losing a server'),
        def.needs && `Needs ${WHY_USED(def.needs)}`,
        def.uses?.some((u) => state.services[u]) && `Relies on ${WHY_USED(def.uses.filter((u) => state.services[u]))}`),
      h('div', { class: 'row' },
        clusterHost && !state.nodes.includes(svc.host) ? button('Run on cluster', 'moveHost', { arg: `${id}:${clusterHost.uid}`, small: true, attrs: { 'data-key': 'hcluster' } }) : null,
        hostTargets.filter((item) => !state.nodes.includes(item.uid)).map((item) => button(`Run on ${nameOf(item)}`, 'moveHost', { arg: `${id}:${item.uid}`, small: true, attrs: { 'data-key': `h${item.uid}` } })),
        poolVolume ? button('Store in the pool', 'moveVol', { arg: `${id}:${poolVolume.uid}`, small: true, attrs: { 'data-key': 'vpool' } }) : null,
        clusterVolume && !state.nodes.includes(svc.vol) && !poolVolume ? button('Store on cluster', 'moveVol', { arg: `${id}:${clusterVolume.uid}`, small: true, attrs: { 'data-key': 'vcluster' } }) : null,
        volumeTargets.filter((item) => !state.nodes.includes(item.uid) && !inPool(state, item.uid)).map((item) => button(`Store on ${nameOf(item)}`, 'moveVol', { arg: `${id}:${item.uid}`, small: true, attrs: { 'data-key': `v${item.uid}` } })),
        button('Retire', 'remove', { arg: id, small: true, why: act.whyNotRemove(state, id) }), reason(act.whyNotRemove(state, id)))) : null);
}

function installCard(state, def) {
  const why = act.whyNotDeploy(state, def.id);
  const uses = def.uses?.filter((u) => state.services[u]);
  return h('li', { 'data-key': def.id, class: 'card' },
    h('div', { class: 'app' }, badge(def), h('h4', {}, def.name), h('span', { class: 'num' }, def.income ? `${money(def.income)}/mo` : 'No income')),
    h('p', { class: 'dim' }, def.desc),
    facts(def.gpu && 'Needs a GPU', `${def.ram} GB memory`, `${gigabytes(def.gb)} disk`, `${def.cpu} processor`, def.up && `${def.up} Mbps upload`, `+${def.rep} Reputation a day`,
      def.household && 'The household will use it', def.needs && `Needs ${WHY_USED(def.needs)}`, uses?.length && `Will rely on ${WHY_USED(uses)}`),
    h('div', { class: 'row' }, button(def.cost ? `Install, ${money(def.cost)}` : 'Install, free', 'deploy', { arg: def.id, why, kind: why ? '' : 'primary', attrs: { 'aria-label': `Install ${def.name}, ${def.cost ? money(def.cost) : 'free'}` } }), reason(why)));
}

/** A square with the first letters of a service in it, coloured by what sort of thing it is. */
export function badge(def) {
  const at = Object.keys(CATEGORIES).indexOf(def.cat);
  const [one, two] = def.name.replace(/[^\w ]/g, '').split(' ');
  return h('span', { class: 'app-badge', 'aria-hidden': 'true', style: `--hue:${(at * 137) % 360}` }, (one[0] + (two?.[0] ?? one[1])).toUpperCase());
}

export function servicesPanel(state, d, ui) {
  if (ui.layout) return migratePage(state, d, ui);
  const running = Object.keys(state.services);
  const words = (ui.search.services ?? '').trim().toLowerCase();
  const available = byStage(services, state).filter((x) => !state.services[x.id] && (!words || `${x.name} ${x.desc} ${CATEGORIES[x.cat]}`.toLowerCase().includes(words)));
  const groups = Object.keys(CATEGORIES).map((id) => [id, available.filter((x) => x.cat === id)]).filter(([, list]) => list.length);
  const filter = groups.some(([id]) => id === ui.category) ? ui.category : null;
  const count = (s) => running.filter((id) => d.services[id].status === s).length;
  const rank = { down: 0, degraded: 1, busy: 2, up: 3 };
  const sorted = [...running].sort((a, b) => rank[d.services[a].status] - rank[d.services[b].status]);
  const stat = (n, label, level = '') => h('div', { class: `figure ${level}` }, h('b', { class: 'num' }, n), h('span', {}, label));
  return [
    h('div', { class: 'site-head' }, h('div', {}, h('h2', {}, 'Services'), h('p', { class: 'dim' }, 'Everything you run, for everybody who asked, and several who did not.')), layoutSwitch(ui)),
    h('div', { class: 'figures' }, stat(count('up'), 'working', 'ok'), stat(count('degraded'), 'struggling', count('degraded') ? 'warn' : ''), stat(count('down'), 'down', count('down') ? 'bad' : ''), stat(count('busy'), 'installing'), stat(money(d.income), `a month, of ${money(d.potential)}`)),
    running.length ? h('ul', { class: 'tiles', 'aria-label': 'Running' }, sorted.map((id) => runningService(state, d, id, ui.manage === id)))
      : h('p', { class: 'empty' }, 'Nothing is running. Install something below and it will start earning within the day.'),
    h('div', { class: 'row between' }, h('div', {}, h('h3', {}, 'Ready to install'), h('p', { class: 'dim' }, `${available.length} scripts in ${groups.length} categories. One command each. Reading it first is up to you.`)),
      h('label', { class: 'find' }, h('span', { class: 'sr' }, 'Search the scripts'), h('input', { type: 'search', 'data-search': 'services', placeholder: 'Search the scripts', autocomplete: 'off', spellcheck: 'false' }))),
    h('div', { class: 'chips', role: 'group', 'aria-label': 'Show only' }, groups.map(([id, list]) => button(`${CATEGORIES[id]} ${list.length}`, 'category', { arg: id, small: true, attrs: { 'aria-pressed': String(ui.category === id), 'data-key': id } }))),
    groups.filter(([id]) => !filter || id === filter).map(([id, list]) => [
      h('h4', { class: 'group', 'data-key': `g${id}` }, CATEGORIES[id]),
      h('ul', { class: 'tiles wide', 'data-key': `l${id}`, 'aria-label': `Ready to install: ${CATEGORIES[id]}` }, list.map((def) => installCard(state, def)))]),
    laterNote(services, state, 'services'),
  ];
}

// ---- What things do, in words ----
const more = (n, up, down) => `${n > 1 ? up : down} ${percent(n)}`;
const percent = (n) => `${Math.round(Math.abs(1 - n) * 100)}%`;
const EFFECT_WORDS = {
  circuitAdd: (n) => `Adds ${n.toLocaleString('en-GB')} W`, circuitMul: (n) => `The wiring carries ${percent(n)} more`, heatMul: (n) => `${n < 1 ? 'Cuts' : 'Adds'} heat by ${percent(n)}`, noiseMul: (n) => `${n < 1 ? 'Cuts' : 'Adds'} noise by ${percent(n)}`,
  fixTimeMul: (n) => `Fixes ${percent(n)} ${n > 1 ? 'slower' : 'quicker'}`, incomeMul: (n) => more(n, 'Income up', 'Income down'), repMul: (n) => `Reputation up ${percent(n)}`, jobMul: (n) => `Repairs pay ${percent(n)} more`,
  dustMul: (n) => `${percent(n)} ${n < 1 ? 'less' : 'more'} dust`, deliveryMul: (n) => `Deliveries ${percent(n)} sooner`, carryMul: (n) => `Carries boxes ${n < 1 ? 'slowly' : 'faster'}`, tidy: () => 'Slows Chaos', extraW: (n) => `Uses ${n} W`,
  solarMul: (n) => `${percent(n)} more sunshine`, exportMul: (n) => `Sells electricity for ${percent(n)} more`, genNoiseMul: (n) => `A generator ${percent(n)} quieter`, tankAdd: (n) => `${n} more litres of fuel`, autoStart: () => 'The generator starts itself',
  cooling: (n) => `Adds ${n} cooling unit${n === 1 ? '' : 's'}`, recover: () => 'Recovers heat from the garage', atmos: () => 'Adds smart climate control', rackAdd: (n) => `Adds ${n}U of rack capacity`,
  sanity: (n) => `Sanity ${signed(n)}`, approval: (n) => `Household ${signed(n)}`,
};
export const effectFacts = (effects) => Object.entries(effects ?? {}).map(([key, n]) => EFFECT_WORDS[key](n));

const item = (key, title, price, desc, list, label, action, why, dullWhy = false) => h('li', { 'data-key': key, class: 'card' },
  h('div', { class: 'row between' }, h('h4', {}, title), h('span', { class: 'num' }, price)),
  h('p', { class: 'dim' }, desc), facts(list),
  h('div', { class: 'row' }, dullWhy ? status({ glyph: '✓', level: 'ok' }, why) : [button(label, action, { arg: key, why, kind: why ? '' : 'primary', attrs: { 'aria-label': `${label} ${title}, ${price}` } }), reason(why)]));

export const linkCards = (state) => h('ul', { class: 'cards' }, byStage(links, state).map((def) => item(def.id, def.name, def.monthly ? `${money(def.monthly)}/mo` : 'Included', def.desc,
  [`${def.up} Mbps up`, `${def.down} Mbps down`, `${def.latency} ms`, def.leased && 'Independent leased-line route'],
  def.leased && state.links.some((id) => links.get(id)?.leased) ? 'Add as backup' : 'Connect', 'link', act.whyNotLink(state, def.id), state.links.includes(def.id))));

// ---- Incidents ----
export function oddsText(def) {
  const p = def.ignore.outcomes.filter((o) => o.good).reduce((n, o) => n + o.p, 0);
  return `About ${Math.round(p * 100)}% chance it sorts itself out`;
}

export function incidentChoices(state, d, inc, inPerson = false) {
  const def = incidents.get(inc.id);
  const cost = fixCost(state, def, inc);
  const [whySearch, whyExcuse] = [whyNotSearch(state, inc.uid), whyNotExcuse(state, inc.uid)];
  const whyFix = state.money - cost < -BALANCE.overdraft ? 'You cannot afford it' : null;
  const dark = inc.unclear;
  const choice = (id, word, label, hint, why = null) => h('div', { class: `choice ${id}`, 'data-key': id },
    h('button', { type: 'button', class: 'choice-btn', 'data-act': 'decide', 'data-arg': `${inc.uid}:${id}`, 'aria-disabled': why ? 'true' : null },
      h('span', { class: 'tape-label' }, word), h('span', { class: 'choice-text' }, label), h('span', { class: 'dim' }, why ?? hint)));
  return h('div', { class: 'choices' },
    choice('fix', 'Fix', dark ? 'Work it out from first principles' : def.fix.label, `${inc.tip === 'genius' ? 'Free, thanks to a stranger' : state.drawer.part ? 'Free, with the part from the drawer' : money(cost)}, takes ${durationText(fixHours(d, def, inPerson, dark, inc.tip, stubborn(state, inc)))}${dark ? ', because nobody wrote it down' : ''}, with ${driverNow(state) ? `the ${bare(driverNow(state))}` : 'a coin'}`, whyFix),
    choice('bodge', 'Bodge', dark ? 'Try something' : def.bodge.label, `Instant, +${def.bodge.effects.chaos} Chaos`),
    choice('ignore', 'Ignore', dark ? 'Pretend you know what it is' : def.ignore.label, dark ? 'There is no telling' : oddsText(def)),
    h('div', { class: 'row meanwhile', 'data-key': 'meanwhile' }, button('Ask a forum', 'search', { arg: inc.uid, small: true, why: whySearch }), button('Give an excuse', 'excuse', { arg: inc.uid, small: true, why: whyExcuse }),
      h('span', { class: 'dim' }, inc.tip === 'old' ? 'The advice is from 2009. Half price, if you dare.' : inc.tip === 'genius' ? 'A stranger has told you exactly what to do.' : inc.asked ? 'Nothing useful yet. There is always another page of results.' : 'Before you decide.')));
}
/** What is known about it, which depends on how good past you was at writing things down. */
export function incidentAbout(inc) {
  if (!inc.unclear) return h('p', {}, fillText(incidents.get(inc.id).desc, inc));
  return h('div', { class: 'past-you' }, h('p', {}, 'Something is wrong. Past you left a note about this. It says, in full:'), h('blockquote', {}, pastNote(inc)),
    h('div', { class: 'row' }, button('Work out what past you did', 'workOut', { arg: inc.uid, small: true }), h('span', { class: 'dim' }, 'Sanity −4. Writing it down, before the next one, is cheaper.')));
}

const ticket = (n) => `LAB-${String(n).padStart(4, '0')}`;
export function incidentsPanel(state, d) {
  const history = Object.entries(state.seen).map(([id, v]) => ({ def: incidents.get(id), ...v })).sort((a, b) => b.last - a.last);
  const prevented = [...incidents.values()].filter((i) => isBlocked(state, i.id)).length;
  const down = Object.values(d.services).filter((s) => s.status === 'down').length;
  const active = visible(state);
  const open = active.filter((i) => i.fixUntil === null).length;
  const [level, glyph, say] = !d.power.on ? ['bad', '✕', 'Major outage. It is very quiet in the garage'] : down > 2 ? ['bad', '✕', `Major outage: ${down} services are down`]
    : open || down ? ['warn', '▲', open ? 'Some systems are having feelings' : 'Partial outage, nothing you did'] : active.length ? ['info', '◌', 'Being looked at, by you'] : ['ok', '✓', 'All systems are, as far as anybody knows, fine'];
  const days = [...state.uptimeDays, state.today].slice(-30);
  const bars = Array.from({ length: 30 - days.length }, () => null).concat(days);
  return [
    h('div', { class: 'site-head' }, h('div', {}, h('h2', {}, 'Incidents'), h('p', { class: 'dim' }, 'The status page. Subscribers: you, and Dave, by accident.'))),
    h('div', { class: `status-banner ${level}` }, h('span', { 'aria-hidden': 'true' }, glyph), h('b', {}, say)),
    h('div', { class: 'uptime' }, h('div', { class: 'row between' }, h('h3', {}, 'Uptime'), h('span', { class: 'dim' }, 'The last 30 days')),
      h('div', { class: 'day-bars', role: 'img', 'aria-label': `Daily uptime. ${days.filter((x) => x.total && x.up / x.total >= 0.999).length} perfect days in the last 30.` }, bars.map((x) => {
        const part = x?.total ? x.up / x.total : null;
        return h('i', { class: part === null ? 'none' : part >= 0.999 ? 'ok' : part >= 0.9 ? 'warn' : 'bad', style: `--part:${part === null ? 12 : Math.max(12, Math.round(part * 100))}%` });
      }))),
    h('h3', {}, active.length ? 'Open' : 'Nothing open'),
    active.length ? h('ul', { class: 'cards' }, active.map((inc) => {
      const fixing = inc.fixUntil !== null;
      return h('li', { 'data-key': `i${inc.uid}`, class: 'card incident' },
        h('div', { class: 'row between' }, h('h4', {}, titleOf(inc)), h('span', { class: 'num dim' }, ticket(inc.uid))),
        status(fixing ? { glyph: '◌', level: 'info' } : { glyph: '▲', level: 'warn' }, fixing
          ? `Being fixed, ${durationText(Math.max(1, inc.fixUntil - state.hour))} left`
          : `Undecided. Counts as ignored in ${durationText(Math.max(1, inc.deadline - state.hour))}`),
        incidentAbout(inc), fixing ? null : incidentChoices(state, d, inc));
    })) : h('p', { class: 'empty' }, 'All quiet. Do not say so out loud.'),
    alertsSection(state), temporarySection(state),
    prevented ? h('p', { class: 'dim' }, `Your upgrades prevent ${prevented} kinds of incident.`) : null,
    history.length ? h('h3', {}, 'Previously') : null,
    h('ul', { class: 'plain history' }, history.map(({ def, count, last }) => h('li', { 'data-key': def.id }, h('b', {}, def.title),
      h('span', { class: 'dim' }, `${count === 1 ? 'Once' : `${count} times`}, last ${dateText(last)}`)))),
  ];
}

// ---- Power and heat ----
export function upsSection(state, power) {
  const { ups } = power;
  if (!ups) return state.stage >= 4 ? h('p', { class: 'dim' }, 'There is no battery backup. When the mains goes, so does everything.') : null;
  const why = act.whyNotActivity(state, 'upstest');
  const word = ups.overloaded ? [{ glyph: '✕', level: 'bad' }, `Overloaded. It can carry ${ups.maxW} W, so in a power cut it will carry nothing.`]
    : ups.tested ? [{ glyph: '●', level: 'ok' }, `Tested ${ups.ageDays} days ago.`]
      : [{ glyph: '▲', level: 'warn' }, ups.ageDays === null ? 'Never tested. That is what it claims, not what it will do.' : `Last tested ${ups.ageDays} days ago. Batteries die quietly.`];
  return h('div', { class: 'card' },
    h('h3', {}, 'Battery backup'),
    bar('Load on the UPS', power.load, ups.maxW, `${trimNumber(power.load)} of ${ups.maxW} W`),
    ups.charge < 0.005 ? h('p', {}, 'The battery is flat. It will charge when the mains is back.') : h('p', {}, `Charged to ${Math.round(ups.charge * 100)}%. At this load it says it would last `, h('strong', { class: 'num' }, batteryText(ups.claimed)), '.'),
    h('p', {}, status(...word)),
    h('div', { class: 'row' }, button('Test the UPS', 'activity', { arg: 'upstest', why }), reason(why)));
}

/** Where the electricity is coming from, right now. */
export function flowSection(state, d) {
  const { flow, solar, load } = d.power;
  if (!solar.panels.length && !flow.gen && !flow.battery && !flow.car) return null;
  const parts = [['Sun', flow.solar, 'sun'], ['Batteries', flow.battery, 'cell'], ['The car', flow.car, 'seats'], ['Generator', flow.gen, 'diesel'], ['Mains', flow.grid, 'mains']].filter(([, w]) => w > 0.5);
  const all = Math.max(1, parts.reduce((n, [, w]) => n + w, 0));
  return h('div', { class: 'card', 'data-key': 'flow' }, h('h3', {}, 'Where it is coming from'),
    h('div', { class: 'flow-bar', 'aria-hidden': 'true' }, parts.map(([name, w, kind]) => h('span', { 'data-key': name, class: kind, style: `flex:${(w / all).toFixed(3)}` }))),
    h('ul', { class: 'facts' }, parts.map(([name, w, kind]) => h('li', { 'data-key': name }, h('i', { class: `key ${kind}`, 'aria-hidden': 'true' }), `${name}: ${Math.round(w)} W`))),
    facts(`The lab is using ${Math.round(load)} W`, flow.charge + flow.topUp > 1 && `${Math.round(flow.charge + flow.topUp)} W going into the batteries`, flow.sold > 1 && `${Math.round(flow.sold)} W being sold, at ${(exportPrice(d.mods) * 100).toFixed(0)}p a unit`));
}
export function solarSection(state, d) {
  const { solar } = d.power;
  if (!solar.panels.length) return null;
  const dirt = solar.panels.reduce((n, x) => n + x.dust, 0) / solar.panels.length;
  const store = state.hw.some((x) => hardware.get(x.id).store && x.status !== 'failed');
  return h('div', { class: 'card', 'data-key': 'solar' }, h('h3', {}, 'Solar panels'),
    bar('Making', Math.round(solar.now), Math.round(solar.peak), `${Math.round(solar.now)} of ${Math.round(solar.peak)} W`, { warnAt: 9, badAt: 9 }),
    bar('Dirt', Math.round(dirt * 100), 100, `${Math.round(dirt * 100)}%`, { warnAt: 0.4, badAt: 0.8 }),
    facts(`Sky: ${skyText(state)}`, `${(solar.average * 0.024).toFixed(1)} kWh on an average day at this time of year`, `${Math.round(state.stats.solarKwh).toLocaleString('en-GB')} kWh made so far`),
    store ? null : h('p', { class: 'dim' }, 'With no wall battery, the panels switch off in a power cut. Nobody mentions this at the time.'));
}
export function generatorSection(state, d) {
  if (!generatorOf(state)) return null;
  const g = state.generator;
  const tank = tankSize(d.mods);
  const odds = startOdds(state);
  const [whyStart, whyFuel, whyTest] = [whyNotStart(state), whyNotRefuel(state, d.mods), act.whyNotActivity(state, 'gentest')];
  return h('div', { class: 'card', 'data-key': 'gen' }, h('h3', {}, 'Generator'),
    h('p', {}, g.on ? status({ glyph: '●', level: 'ok' }, `Running, carrying ${Math.round(d.power.flow.gen)} W`) : status({ glyph: '○', level: 'off' }, d.mods.autoStart ? 'Off. It starts itself when the mains goes' : 'Off. You start it yourself, by hand, in the dark')),
    bar('Fuel', Math.round(g.fuel), tank, `${g.fuel.toFixed(0)} of ${tank} litres`, { warnAt: 9, badAt: 9 }),
    facts(g.fuel > 0 && `Would run for ${durationText(Math.floor(g.fuel / burnRate(d.power.load)))}`, `${Math.round(odds * 100)}% likely to start first time`, `Last ran ${durationText(state.hour - g.ranAt)} ago`),
    h('div', { class: 'row' }, g.on ? button('Turn it off', 'genStop') : button('Pull the cord', 'genStart', { why: whyStart }), button(whyFuel === 'The tank is full' ? 'Fill it up' : `Fill it up, ${money(fuelCost(state, d.mods))}`, 'refuel', { why: whyFuel }), button('Test-run it', 'activity', { arg: 'gentest', why: whyTest })),
    whyStart || whyFuel || whyTest ? h('p', { class: 'dim' }, [...new Set([!g.on && whyStart, whyFuel, whyTest].filter(Boolean))].join('. ')) : null);
}

export function powerPanel(state, d) {
  const { power } = d;
  const risk = tripChance(power.ratio);
  return [
    h('h2', {}, 'Power and heat'),
    h('p', {}, power.onBattery ? status({ glyph: '▲', level: 'warn' }, 'The mains is off. The UPS is carrying everything') : power.on ? status({ glyph: power.grid ? '●' : '▲', level: power.grid ? 'ok' : 'warn' }, power.grid ? 'Power is on' : 'The mains is off. You are making your own') : status({ glyph: '✕', level: 'bad' }, state.powerOutUntil > state.hour ? `Power is off for another ${durationText(state.powerOutUntil - state.hour)}` : 'Power is off until the incident is dealt with')),
    bar(`Load on the ${d.stage.circuitName}`, power.load, power.limit, `${trimNumber(power.load)} of ${power.limit} W`),
    risk ? h('p', { class: 'status bad' }, `✕ Overloaded. About a ${Math.round((1 - (1 - risk) ** 24) * 100)}% chance of tripping each day.`) : null,
    carStrip(state, d), flowSection(state, d), solarSection(state, d), generatorSection(state, d), upsSection(state, power),
    h('table', {},
      h('caption', {}, 'What is drawing it'),
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Device'), h('th', { scope: 'col', class: 'num' }, 'Watts'), h('th', { scope: 'col', class: 'num' }, 'A month'))),
      h('tbody', {}, [...power.devices].sort((a, b) => b.watts - a.watts).map((x) => h('tr', { 'data-key': `p${x.uid}` },
        h('td', {}, deviceNameOf(state, x.uid)), h('td', { class: 'num' }, trimNumber(x.watts)), h('td', { class: 'num' }, `£${(x.watts * 0.72 * BALANCE.pricePerKwh).toFixed(2)}`))))),
    h('h3', {}, 'Heat'),
    bar('Temperature in there', d.temp, BALANCE.throttleAt, `${Math.round(d.temp)}°C`, { warnAt: 0.8 }),
    h('p', { class: 'dim' }, d.throttled ? 'Too hot. Computers are slowing themselves down, and everything wears out faster.'
      : `Above ${BALANCE.throttleAt}°C computers slow down. Above 32°C things wear out faster, and the household notices.`),
    h('h3', {}, 'Noise'),
    bar('Noise', d.noise, d.stage.noiseTolerance, `${trimNumber(d.noise)} of ${d.stage.noiseTolerance} tolerated`),
    h('p', { class: 'dim' }, 'Anything over what is tolerated costs Household Approval, and a little of your Sanity.'),
  ];
}

// ---- Network ----
export function networkPanel(state, d) {
  const n = d.network;
  const link = n.active ?? n.list[0];
  const users = Object.keys(state.services).map((id) => services.get(id)).filter((x) => x.up).sort((a, b) => b.up - a.up);
  const accepting = whyNotAcceptIspCustomer(state, n, d.power.on);
  const ready = ispReady(state);
  return [
    h('h2', {}, 'Network'),
    h('p', {}, !n.up ? status({ glyph: '✕', level: 'bad' }, 'No internet') : n.congested ? status({ glyph: '▲', level: 'warn' }, 'Upload is full, so everything outside the house is slow') : status({ glyph: '●', level: 'ok' }, 'Connected')),
    link ? h('h3', {}, link.name, n.onStandby ? ' (the cable is out)' : n.onBackup ? ' (BGP failover)' : '') : null,
    link ? facts(link.isp, `${link.up} Mbps up`, `${link.down} Mbps down`, n.latency !== null && `${Math.round(n.latency)} ms right now`) : null,
    bar('Upload', n.demand, n.capacity, `${trimNumber(n.demand)} of ${n.capacity} Mbps`),
    h('h3', {}, 'Connections'),
    h('ul', { class: 'plain' }, n.list.map((line, i) => h('li', { 'data-key': line.id },
      status({ glyph: n.cut.size && !lineIsAvailable(line, n) ? '✕' : n.active?.id === line.id ? '●' : '○',
        level: n.cut.size && !lineIsAvailable(line, n) ? 'bad' : n.active?.id === line.id ? 'ok' : 'off' },
      `${i === 0 ? 'Primary' : 'Standby'}: ${line.name}${n.active?.id === line.id && i > 0 ? ' (active)' : ''}`)))),
    h('h3', {}, 'How it gets here'),
    h('ul', { class: 'plain' }, [...new Set([...n.list, ...(n.onStandby ? [n.active] : [])].flatMap((line) => line.routes))].map((r) => {
      const until = state.routesOut[r] ?? 0;
      return h('li', { 'data-key': r }, n.cut.has(r)
        ? status({ glyph: '✕', level: 'bad' }, `Cut: ${ROUTES[r]}${until > state.hour ? `, back in ${durationText(until - state.hour)}` : ''}`)
        : status({ glyph: '●', level: 'ok' }, `Intact: ${ROUTES[r]}`));
    })),
    h('p', { class: 'dim' }, n.list.length > 1
      ? n.failover ? 'BGP routes around a failed line. Your two leased lines use independent ducts, exchanges and garage handoffs.' : 'Two lines are connected, but the standby will not carry traffic until you set up BGP.'
      : n.spare.length ? `If the cable goes, ${n.spare[0].name} takes over by itself.` : `You have one connection, so losing ${n.singlePoints.map((r) => ROUTES[r]).join(' or ')} takes you offline. Services used only inside the house carry on.`),
    standbySection(state, d),
    h('h3', {}, 'Your ISP'),
    h('p', { class: 'dim' }, ready ? 'You are licensed to sell internet access to the neighbourhood.' : 'Become a licensed ISP with a leased line, public IPv4 or native IPv6, and the ISP licence from Trent.'),
    facts(`${state.isp.customers} of ${ISP_MAX_HOMES} homes`, `${money(state.isp.customers * ISP_MONTHLY_PER_HOME + d.ring.homes * RING.extra)}/mo at full service`, `${state.isp.customers * ISP_UPLOAD_PER_HOME} Mbps customer upload`),
    state.isp.request ? h('div', { class: 'card' }, h('p', {}, 'A house has asked to join your ISP. Connect them for a monthly fee?'),
      h('div', { class: 'row' }, button('Connect this home', 'acceptIspCustomer', { why: accepting, kind: accepting ? '' : 'primary' }),
        button('Decline', 'declineIspCustomer'))) : null,
    h('h3', {}, 'What is using the upload'),
    users.length || state.isp.customers ? h('table', {}, h('tbody', {},
      users.map((x) => h('tr', { 'data-key': x.id }, h('td', {}, x.name), h('td', { class: 'num' }, `${x.up} Mbps`))),
      state.isp.customers ? h('tr', { 'data-key': 'isp-customers' }, h('td', {}, `ISP customers (${state.isp.customers})`), h('td', { class: 'num' }, `${state.isp.customers * ISP_UPLOAD_PER_HOME} Mbps`)) : null)) : h('p', { class: 'empty' }, 'Nothing yet.'),
    h('h3', {}, 'Ports'),
    bar('Network ports', n.ports.used, n.ports.total, `${n.ports.used} of ${n.ports.total}`),
  ];
}

const lineIsAvailable = (line, network) => line.routes.every((route) => !network.cut.has(route));

// ---- Storage ----
/** The storage pool: what it is made of, and how safe that is. */
function poolCard(state, d, row) {
  const mine = d.storage.volumes.filter((v) => inPool(state, v.uid));
  const worn = mine.filter((v) => v.item.wear >= 0.6).length;
  const p = d.pool;
  const n = p.disks.length;
  const able = state.hw.filter((x) => !whyNotPool(state, x.uid)).length;
  const word = !n ? status({ glyph: '○', level: 'off' }, 'Not set up')
    : p.ok ? (p.alive < n ? status({ glyph: '▲', level: 'warn' }, `${p.alive} of ${n} disks working, and carrying on`) : p.used > p.usable ? status({ glyph: '▲', level: 'warn' }, `Too full to keep everything twice: ${p.twice} of ${p.inside} are`) : p.twice < p.inside ? status({ glyph: '◌', level: 'info' }, `Making second copies: ${p.twice} of ${p.inside} done`) : status({ glyph: '●', level: 'ok' }, `${n} disks. Any one of them can die`))
      : status({ glyph: '▲', level: n < p.need ? 'warn' : 'bad' }, n < p.need ? `${n} of the ${p.need} disks it needs` : 'Too many of its disks are missing');
  return h('div', { class: 'card storage-pool', 'data-key': 'pool' }, h('div', { class: 'row between' }, h('h3', {}, 'Storage pool'), word),
    h('p', { class: 'dim' }, 'Several disks that behave as one. Everything in it is kept twice, on different disks, so half the space is all you get. If a disk dies, nothing stops. It shares the load out by itself. Computers in the cluster bring their disks with them. Backups stay where you put them.'),
    n ? bar('Room for things kept twice', p.used, p.usable, `${gigabytes(Math.round(p.used))} of ${gigabytes(Math.round(p.usable))}`) : null,
    n ? facts(`Holds ${p.inside} ${p.inside === 1 ? 'service' : 'services'}`, p.outside ? `${p.outside} stored elsewhere` : 'Nothing stored elsewhere', worn && `${worn} ${worn === 1 ? 'disk is' : 'disks are'} wearing out`) : null,
    h('div', { class: 'row' },
      able ? button(n ? `Add the other ${able}` : `Pool all ${able} disks`, 'poolAll', { kind: n ? '' : 'primary' }) : null,
      n ? button(p.gather ? 'Bringing things in' : 'Bring everything in', 'gatherPool', { kind: p.ok && p.outside && !p.gather ? 'primary' : '', why: !p.ok ? 'The pool is not working yet' : !p.outside ? 'Everything is in it already' : p.gather ? 'It is already doing that' : null }) : null),
    n ? h('details', { 'data-key': 'made-of' }, h('summary', {}, `What it is made of (${n})`), h('ul', { class: 'disks' }, mine.map(row))) : null);
}

export function storagePanel(state, d) {
  const b = backupStatus(state, BALANCE);
  const svc = state.services.backup;
  const text = {
    none: [{ glyph: '✕', level: 'bad' }, 'No backups. If a disk dies, everything on it is rebuilt by hand.'],
    untested: [{ glyph: '▲', level: 'warn' }, b.ageDays === null || b.ageDays === undefined ? 'Backups run nightly, but nobody has tested one. They do not count yet.' : `Last tested ${b.ageDays} days ago. That is too long, so they no longer count.`],
    tested: [{ glyph: '●', level: 'ok' }, `Backups work: tested ${b.ageDays} days ago, good for ${BALANCE.backup.freshDays}.`],
  }[b.state];
  const whyTest = act.whyNotActivity(state, 'restore');
  const whyBackup = state.stage < services.get('backup').stage ? `Proper backups arrive with ${STAGES[services.get('backup').stage - 1].name}. Until then, replace worn disks before they go.` : 'Install Nightly Backups from Services, then test a restore.';
  const pool = d.storage.volumes;
  const loose = pool.filter((v) => !inPool(state, v.uid));
  const row = (v) => {
    const wear = Math.min(100, Math.round(v.item.wear * 100));
    const stored = Object.entries(state.services).filter(([, x]) => x.vol === v.uid).map(([id]) => services.get(id).name);
    const copies = Object.values(state.services).filter((x) => x.copy === v.uid).length;
    const full = Math.min(100, (v.used / v.cap) * 100);
    return h('li', { 'data-key': `v${v.uid}`, class: `card disk ${v.item.status}` },
      h('div', { class: 'platter', 'aria-hidden': 'true', style: `--full:${full.toFixed(1)}` }, h('span', { class: 'num' }, `${Math.round(full)}%`)),
      h('div', { class: 'disk-about' }, h('div', { class: 'row between' }, h('div', {}, h('h4', {}, nameOf(v.item)), status(deviceStatus(state, d, v.item))), button('Look at it', 'select', { arg: v.uid, small: true, attrs: { 'aria-label': `Look at ${nameOf(v.item)}` } })),
        bar('Full', v.used, v.cap, `${gigabytes(v.used)} of ${gigabytes(v.cap)}`),
        bar('Wear', wear, 100, `${wear}%`, { warnAt: 0.6, badAt: 0.95 }),
        facts(inPool(state, v.uid) ? 'In the storage pool' : null, inPool(state, v.uid) ? null : v.def.redundant ? 'Survives one dead disk' : 'No second copy', stored.length > 6 ? `Holds ${stored.slice(0, 5).join(', ')} and ${stored.length - 5} more` : stored.length ? `Holds ${stored.join(', ')}` : 'Empty', copies && `Second copies of ${copies} services`),
        state.stage < BALANCE.pool.stage ? null : h('div', { class: 'row' }, state.nodes.includes(v.uid) && inPool(state, v.uid) ? h('span', { class: 'dim' }, 'Comes with the cluster') : inPool(state, v.uid) ? button('Take it out of the pool', 'leavePool', { arg: v.uid, small: true }) : [button('Add to the pool', 'joinPool', { arg: v.uid, small: true, why: whyNotPool(state, v.uid) }), reason(whyNotPool(state, v.uid))])));
  };
  return [
    h('div', { class: 'site-head' }, h('div', {}, h('h2', {}, 'Storage'), h('p', { class: 'dim' }, `${pool.length} ${pool.length === 1 ? 'disk' : 'places to put things'}, holding ${gigabytes(Math.round(d.storage.used))}, most of it important, some of it known.`))),
    h('div', { class: 'card pool' }, bar('All of it', d.storage.used, d.storage.cap, `${gigabytes(Math.round(d.storage.used))} of ${gigabytes(d.storage.cap)}`)),
    h('div', { class: `card backup is-${b.state}` }, h('h3', {}, 'Backups'), h('p', {}, status(...text)),
      h('p', { class: 'dim' }, svc ? `The copies are on ${deviceNameOf(state, svc.vol)}. Anything else on that disk is not protected.` : whyBackup),
      svc ? h('div', { class: 'row' }, button('Test a restore', 'activity', { arg: 'restore', why: whyTest, kind: whyTest ? '' : 'primary' }), reason(whyTest)) : null),
    state.stage >= BALANCE.pool.stage ? poolCard(state, d, row) : null,
    h('div', { class: 'row between' }, h('h3', {}, loose.length < pool.length ? 'Disks on their own' : 'Disks'), button('Move things between disks', 'layout', { arg: 'vol' })),
    h('ul', { class: 'disks' }, loose.map(row)),
  ];
}

// ---- Log ----
export function logPanel(state, most = 120) {
  return [
    h('div', { class: 'row between' }, h('h2', {}, 'Event log'), h('span', { class: 'dim' }, `The writing is: ${narrate(state.log.at(-1)).tone.toLowerCase()}`)),
    h('ol', { class: 'log' }, state.log.map((e, i) => ({ e, i })).reverse().slice(0, most).map(({ e }) => h('li', { class: `${e.kind} tone-${e.tone ?? 0}` },
      h('span', { class: 'glyph', 'aria-hidden': 'true' }, LOG_GLYPH[e.kind]), h('span', { class: 'when' }, dateText(e.hour)), h('span', {}, e.text, narrate(e).aside ? h('em', { class: 'aside' }, ` ${narrate(e).aside}`) : null)))),
  ];
}

// ---- Meters ----
export function meterTiles(state, d, up) {
  const heading = (now, target) => (Math.abs(now - target) < 2 ? 'steady' : `${target > now ? '▲ rising' : '▼ falling'} to ${Math.round(target)}`);
  const level = (v) => (v < 20 ? 'bad' : v < 40 ? 'warn' : 'ok');
  const tile = (id, name, value, sub, fill, lvl = 'ok') => h('button', { type: 'button', class: `meter ${lvl}`, 'data-act': 'explain', 'data-arg': id, 'data-key': id },
    h('span', { class: 'meter-name' }, name),
    h('span', { class: 'meter-value num' }, value, lvl === 'bad' ? ' ✕' : lvl === 'warn' ? ' ▲' : ''),
    h('span', { class: 'track', 'aria-hidden': 'true' }, h('span', { class: 'fill', style: `width:${fill}%` })),
    h('span', { class: 'meter-sub' }, sub));
  const goal = d.stage.goal;
  return [
    tile('money', 'Money', money(Math.floor(state.money)), `${signedMoney(d.net)}/mo`, Math.min(100, Math.max(0, state.money / goal.money * 100)), state.money < 0 ? 'bad' : 'ok'),
    tile('uptime', 'Uptime', up === null ? 'None yet' : `${up.toFixed(1)}%`, 'last 30 days', up ?? 0, up === null ? 'ok' : up < 85 ? 'bad' : up < 95 ? 'warn' : 'ok'),
    tile('rep', 'Reputation', String(Math.floor(state.rep)), `${signed(d.repPerDay, 1)} a day`, Math.min(100, state.rep / goal.rep * 100)),
    tile('sanity', 'Sanity', String(Math.round(state.sanity)), heading(state.sanity, d.sanityTarget), state.sanity, level(state.sanity)),
    tile('approval', 'Household', String(Math.round(state.approval)), heading(state.approval, d.approvalTarget), state.approval, level(state.approval)),
    tile('chaos', 'Chaos', String(Math.round(state.chaos)), state.chaos >= 100 ? 'aware' : `${signed(d.chaosPerDay, 2)} a day`, state.chaos, state.chaos >= 80 ? 'bad' : state.chaos >= 50 ? 'warn' : 'ok'),
  ];
}
