// The rest of the sites on the laptop: the start page, and one for each thing that needs looking after.
import { actOf, howIs, upTo, verbOf } from '../engine/scenes.js';
import { h, button, bar } from './dom.js';
import { rackView } from './rack.js';
import { picture } from './icons.js';
import { gigabytes, money, signed, trimNumber } from './format.js';
import { activitiesCard, capacityCard, facts, goalCard, inspector, reason, status } from './panels.js';
import { booked, windowPicker } from './trent.js';
import { tasks } from './hud.js';
import { AUTOMATIONS } from '../data/automation.js';
import { BALANCE } from '../data/balance.js';
import { FRIENDS } from '../data/friends.js';
import { PLACES, SMART } from '../data/smart.js';
import { hardware, nameOf, services } from '../engine/content.js';
import * as act from '../engine/actions.js';
import { oopsChance, whyNotAutomate } from '../engine/automation.js';
import { durationText } from '../engine/calendar.js';
import { whyNotProtected } from '../engine/cluster.js';
import { deviceNames } from '../engine/migrate.js';
import { debtWord } from '../engine/docs.js';
import { drillStatus } from '../engine/drills.js';
import { whyNotRummage } from '../engine/drawer.js';
import { callText, friendOf, whyNotHost } from '../engine/friends.js';
import { whyNotTalk } from '../engine/people.js';
import { FRONTS, riskWord, whyNotFront, whyNotPatch } from '../engine/security.js';
import { groupDone, smartGroups, whyNotConvert, whyNotRescue, whySilent } from '../engine/smart.js';
import { cloudPrice, isDead, makerOf, rescuePrice, sellerFor } from '../engine/cloud.js';
import { hasFiddler, isSulking } from '../engine/fiddler.js';
import { FERRET } from '../data/fiddler.js';
import { assistantCard, catAccess, feudSection, holidaySection, moneySection, streetCard } from './later.js';
import { deviceExtras } from './windows.js';
import { PROTOCOLS, answers, hasHub, ownHub, protocolOf } from '../engine/hub.js';

const head = (title, line, extra) => h('div', { class: 'site-head', 'data-key': 'head' }, h('div', {}, h('h2', {}, title), h('p', { class: 'dim' }, line)), extra);
const hardwareOf = (kind) => [...hardware.values()].filter((x) => x.kind === kind);
const figure = (n, label, level = '') => h('div', { class: `figure ${level}` }, h('b', { class: 'num' }, n), h('span', {}, label));
const once = (list) => [...new Set(list.filter(Boolean))].join('. ');

// ---- The start page ----
export function homePage(state, d, ui) {
  const picked = state.hw.some((x) => x.uid === ui.selected);
  return [
    h('div', { class: 'home-main', 'data-key': 'main' },
      h('section', { id: 'rack', 'aria-label': 'Your lab' }, rackView(state, d, ui.selected, ui.view)),
      picked ? h('section', { id: 'inspector', class: 'card', 'aria-label': 'Selected device', 'data-key': 'inspector' }, inspector(state, d, ui.selected), deviceExtras(state, state.hw.find((x) => x.uid === ui.selected), ui, d)) : null,
      h('section', { id: 'capacity', class: 'card', 'aria-label': 'Capacity', 'data-key': 'capacity' }, capacityCard(state, d)),
      h('section', { class: 'card', 'aria-label': 'Written down', 'data-key': 'debt' }, h('h3', {}, 'How much of this is written down?'),
        bar('Not written down', Math.round(state.debt), 100, debtWord(state.debt), { warnAt: 0.4, badAt: 0.75 }), h('p', { class: 'dim' }, state.debt > 40 ? 'Some incidents will now arrive as "???", with a note from past you. The notes are not kind.' : 'Every change adds a little. Above 40, incidents start arriving without a name.')),
    h('div', { class: 'home-side', 'data-key': 'side' },
      h('section', { class: 'card', 'aria-label': 'To do', 'data-key': 'todo' }, h('h3', {}, 'To do'), h('ul', { class: 'todo' }, tasks(state, d).map(([glyph, text, level]) => h('li', { class: level ?? '' }, h('span', { 'aria-hidden': 'true' }, glyph), h('span', {}, text))))),
      h('section', { id: 'goal', class: 'card', 'aria-label': 'Next stage', 'data-key': 'goal' }, goalCard(state)),
      h('section', { id: 'activities', class: 'card', 'aria-label': 'Things you can do', 'data-key': 'activities' }, activitiesCard(state, ui), drawerRow(state, ui),
        hasFiddler(state) ? h('div', { class: 'row', 'data-key': 'fiddler' }, button('Get the Fiddler Nil out', 'openFiddler'), h('span', { class: 'dim' }, isSulking(state) ? `${FERRET} is sulking.` : state.fiddler.tempt ? `${FERRET} has had an idea.` : 'Or press F, anywhere.')) : null))),
  ];
}
export const drawerRow = (state, ui) => (ui.walk ? null : h('div', { class: 'row', 'data-key': 'drawer' }, button('Look in the Drawer of Cables', 'rummage', { why: whyNotRummage(state) }), h('span', { class: 'dim' }, whyNotRummage(state) ?? (state.drawer.part ? 'You have a mystery part. The next fix is free.' : 'It may save you. It will not have the cable you need.'))));

// ---- Security ----
export function securityPage(state, d) {
  const sec = d.security;
  const why = whyNotPatch(state);
  const month = 1 - (1 - sec.risk) ** 30;
  return [
    head('Doorman', 'Who is at the door, and which door, and why there are so many doors.'),
    h('div', { class: 'figures' }, figure(sec.bots.toLocaleString('en-GB'), 'bots knocking today'), figure(String(sec.open.length), 'services facing the internet'),
      figure(riskWord(sec.risk), `${Math.round(month * 100)}% chance of a break-in each month`, sec.risk >= 0.02 ? 'bad' : sec.risk >= 0.002 ? 'warn' : 'ok')),
    h('div', { class: 'card' }, h('h3', {}, 'Patches'), bar('Up to date', Math.round(state.patch), 100, `${Math.round(state.patch)}%`, { warnAt: 9, badAt: 9 }),
      h('div', { class: 'row' }, button('Patch everything', 'patch', { why, kind: why ? '' : 'primary' }), why ? reason(why) : h('span', { class: 'dim' }, state.window === 'night' ? 'At 3am, so nothing notices. Sanity −2' : 'By hand. Two services restart, Sanity −1'))),
    h('fieldset', { class: 'picker' }, h('legend', {}, 'How does the internet get in?'), Object.entries(FRONTS).map(([id, f]) => {
      const not = whyNotFront(state, id);
      const on = state.front === id;
      return h('button', { type: 'button', class: 'pick-card', 'data-key': id, 'data-act': 'front', 'data-arg': id, 'aria-pressed': String(on), 'aria-disabled': not && !on ? 'true' : null, title: on ? null : not }, h('b', {}, f.name), h('span', {}, f.hint), not && !on ? h('span', { class: 'why' }, not) : null);
    })),
    sec.front !== sec.chosen ? h('p', {}, status({ glyph: '▲', level: 'warn' }, `${services.get(FRONTS[sec.chosen].needs).name} is not working, so everything has gone back to a port each`)) : null,
    hasHub(state) ? h('div', { class: 'card' }, h('h3', {}, 'The kettle'), bar('Ambition', Math.round(state.kettle), 100, `${Math.round(state.kettle)}%`, { warnAt: 0.45, badAt: 0.85 }),
      h('p', { class: 'dim' }, state.upgrades.includes('vlans') ? 'It is on its own network, where it can only talk to itself. It is calming down.' : state.kettle > 45 ? 'It is on the same network as everything else, and has begun to introduce itself.' : 'It is on the same network as everything else. So far it has only looked.')) : null,
    catAccess(state),
  ];
}

// ---- Automation ----
export function automationPage(state, d) {
  const list = AUTOMATIONS.filter((a) => a.stage <= state.stage);
  const month = 1 - (1 - oopsChance(state)) ** 30;
  const change = booked(state);
  return [
    head('Do It For Me', 'Teach a computer to do it once, and it will do it for ever, whether or not it was right.', h('div', { class: 'figures' }, figure(`${Math.round(month * 100)}%`, 'chance this month of one mistake, everywhere', month > 0.25 ? 'warn' : ''))),
    assistantCard(state), feudSection(state),
    h('ul', { class: 'flows' }, list.map((a) => {
      const why = whyNotAutomate(state, a.id);
      const written = state.auto[a.id] !== undefined;
      const on = state.auto[a.id] === true;
      return h('li', { class: `card flow ${on ? 'on' : ''}`, 'data-key': a.id }, h('div', { class: 'flow-line', 'aria-hidden': 'true' }, h('i', {}), h('i', {}), h('i', {})),
        h('div', {}, h('h4', {}, a.name), h('p', { class: 'dim' }, a.desc)),
        written ? h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': String(on), 'aria-label': a.name, 'data-act': 'automate', 'data-arg': a.id }, h('span', {}, on ? 'On' : 'Off'))
          : h('div', { class: 'row' }, button(`Write it, ${a.rep} Reputation`, 'automate', { arg: a.id, why }), reason(why)));
    })),
    state.stage > 1 ? [h('h3', {}, 'The change calendar'), windowPicker(state), change ?? h('p', { class: 'dim' }, 'Nothing is booked in.')] : null,
  ];
}

// ---- Natter: the household, the friends, and the phone ----
const bubble = (text, key) => h('p', { class: 'bubble', 'data-key': key }, text);
export function natterPage(state, d, ui) {
  const friends = FRIENDS.filter((f) => f.stage <= state.stage);
  return [
    head('Natter', 'The household, the family, and everybody who has your number now.'),
    state.calls.length ? h('section', { class: 'calls', 'data-key': 'calls' }, h('h3', {}, `On the phone (${state.calls.length})`), state.calls.map((c) => h('div', { class: 'card call', 'data-key': `c${c.uid}` },
      h('div', { class: 'row between' }, h('h4', {}, friendOf(c.friend).name), h('span', { class: 'dim' }, `Gives up in ${durationText(Math.max(1, c.until - state.hour))}`)), bubble(callText(state, c)),
      h('div', { class: 'row' }, button('Help them', 'answer', { arg: `${c.uid}:help`, kind: 'primary' }), button('"Turn it off and on again"', 'answer', { arg: `${c.uid}:wing` }), h('span', { class: 'dim' }, 'Helping costs Sanity and earns Reputation. The other one is a gamble.'))))) : null,
    moneySection(state),
    h('h3', { 'data-key': 'hh' }, 'The household'),
    h('ul', { class: 'folk', 'data-key': 'household' }, d.people.map((p) => {
      const why = whyNotTalk(state, p.def.id);
      const way = Math.abs(p.mood - p.target) < 2 ? 'steady' : p.target > p.mood ? '▲ cheering up' : '▼ getting worse';
      return h('li', { class: 'card', 'data-key': p.def.id }, h('div', { class: 'who' }, h('img', { class: 'portrait', src: `assets/portraits/${p.def.model}.webp`, alt: '', width: 160, height: 160 }), h('div', {}, h('h4', {}, p.def.name), h('p', { class: 'dim' }, p.def.about))),
        bubble(p.def.says[p.level]), bar('Mood', Math.round(p.mood), 100, `${Math.round(p.mood)}, ${way}`, { warnAt: 9, badAt: 9 }),
        h('ul', { class: 'reasons' }, p.reasons.map(([words, n]) => h('li', { 'data-key': words }, h('span', {}, words), h('span', { class: 'num' }, signed(n))))),
        ui.walk ? h('p', { class: 'dim' }, `Find them by ${p.def.at}, indoors, to talk.`) : h('div', { class: 'row' }, button(`Sit down with ${p.def.name}`, 'talk', { arg: p.def.id, small: true, why }), why ? reason(why) : h('span', { class: 'dim' }, 'Mood +8')));
    })),
    friends.length ? [h('h3', { 'data-key': 'fh' }, 'Friends and family'), h('p', { class: 'dim', 'data-key': 'fp' }, 'Host a little something for them. They pay, or they tell people. Then they ring. The ringing does not stop when the hosting does.'),
      h('ul', { class: 'cards two', 'data-key': 'friends' }, friends.map((f) => {
        const on = state.friends[f.id]?.on;
        const why = whyNotHost(state, f.id);
        return h('li', { class: 'card', 'data-key': f.id }, h('div', { class: 'row between' }, h('h4', {}, f.name), h('span', { class: 'num' }, f.income ? `${money(f.income)}/mo` : 'Paid in kind')),
          h('p', {}, `Would like you to host ${f.what}.`), facts(`+${f.rep} Reputation a day`, `${f.up} Mbps upload`, f.approval && `Household ${signed(f.approval)}`, state.friends[f.id]?.calls && `Has rung ${state.friends[f.id].calls} ${state.friends[f.id].calls === 1 ? 'time' : 'times'}`),
          h('div', { class: 'row' }, on ? [status({ glyph: '●', level: 'ok' }, 'Hosting it'), button('Stop hosting it', 'dropFriend', { arg: f.id, small: true })] : [button('Go on, then', 'hostFriend', { arg: f.id, why }), reason(why)]));
      }))] : h('p', { class: 'dim', 'data-key': 'fp' }, 'Nobody outside the house knows about the garage yet. Enjoy it.'),
    streetCard(state), holidaySection(state),
  ];
}

// ---- Cluster ----
export function clusterPage(state, d) {
  const c = d.cluster;
  const small = d.hosts.filter((x) => !state.nodes.includes(x.uid) && !c.able.includes(x.uid)).length;
  const n = c.nodes.length;
  const names = deviceNames(state);
  const { total } = c;
  const disk = d.pool.ok ? { used: d.pool.used, cap: d.pool.usable, name: 'Storage, everything kept twice' } : { ...c.storage, name: 'Storage' };
  const doing = !c.ok ? null : total.cpu > total.cpuCap ? status({ glyph: '▲', level: 'warn' }, 'Shared out evenly, and still too much. It needs more computers')
    : c.evening ? status({ glyph: '◌', level: 'info' }, 'Sharing the work out. Nothing has to stop') : status({ glyph: '●', level: 'ok' }, 'The work is shared out evenly');
  const risky = Object.keys(state.services).map((id) => [id, whyNotProtected(state, id)]).filter(([, why]) => why);
  const drill = (kind, id, name) => {
    const s = drillStatus(state, kind);
    const why = act.whyNotActivity(state, id);
    return h('div', { class: 'card', 'data-key': id }, h('h4', {}, name), h('p', {}, state.drill?.kind === kind ? status({ glyph: '◌', level: 'info' }, `Under way, ${durationText(Math.max(1, state.drill.until - state.hour))} left. ${state.drill.down.length ? `${state.drill.down.length} down so far` : 'Nothing down so far'}`)
      : s.passed ? status({ glyph: '✓', level: 'ok' }, `Passed ${s.ageDays} days ago, good for ${BALANCE.drill.freshDays}`) : status({ glyph: '○', level: 'off' }, s.ageDays === null ? 'Never passed' : `Passed ${s.ageDays} days ago, which is too long`)),
    h('div', { class: 'row' }, button(name, 'activity', { arg: id, why }), reason(why)));
  };
  return [
    head('The Cluster', 'Several computers that have agreed to be one computer, by voting. It decides what runs where, so you need not.'),
    h('div', { class: `status-banner ${c.ok ? 'ok' : 'warn'}` }, h('span', { 'aria-hidden': 'true' }, c.ok ? '✓' : '▲'), h('b', {}, c.ok ? `${c.alive} of ${c.votes} present. That is a majority, and it is binding` : c.votes < BALANCE.cluster.minNodes ? `${c.votes} of the ${BALANCE.cluster.minNodes} computers needed for a vote` : 'Not enough of them turned up to vote')),
    h('div', { class: 'figures' }, figure(`${c.safe.length} of ${Object.keys(state.services).length}`, 'services would survive losing a server', c.safe.length ? 'ok' : ''), figure(String(c.copies), 'have a second copy'), figure(`${Math.round(c.spare)} GB`, c.spare < 0 ? 'short, if the busiest one dies' : 'memory spare if the busiest one dies', c.spare < 0 ? 'bad' : 'ok')),
    state.services.hamgr ? null : h('p', {}, status({ glyph: '▲', level: 'warn' }, 'If a computer dies, nothing starts again elsewhere until High Availability Manager is installed')),
    state.services.replica ? null : h('p', { class: 'dim' }, 'The cluster keeps its own storage twice. Replicated Storage does the same for anything kept elsewhere.'),
    n ? h('section', { class: 'card one-machine', 'data-key': 'whole' },
      h('div', { class: 'row between' }, h('h3', {}, 'All of it, as one machine'), doing),
      bar('Processor', total.cpu, total.cpuCap, `${trimNumber(total.cpu)} of ${total.cpuCap}`),
      bar('Memory', total.ram, total.ramCap, `${trimNumber(total.ram)} of ${total.ramCap} GB`),
      disk.cap ? bar(disk.name, disk.used, disk.cap, `${gigabytes(Math.round(disk.used))} of ${gigabytes(Math.round(disk.cap))}`) : null,
      facts(`Runs ${c.running} of ${Object.keys(state.services).length} services`, `Made of ${n} ${n === 1 ? 'computer' : 'computers'}`, c.alive < n && `${n - c.alive} not here`),
      d.network.ports.used > d.network.ports.total ? h('p', {}, status({ glyph: '▲', level: 'warn' }, `${d.network.ports.used - d.network.ports.total} network ports short. Nothing else that needs a port can be fitted until there is another switch`)) : null,
      h('details', { 'data-key': 'made-of' }, h('summary', {}, 'What it is made of'),
        h('ul', { class: 'plain made-of' }, c.nodes.map((x) => h('li', { class: 'row between', 'data-key': x.item.uid }, h('b', {}, names.get(x.item.uid)),
          status(x.out ? { glyph: '✕', level: 'bad' } : { glyph: '●', level: 'ok' }, x.out ? 'Not here' : 'Here'),
          button('Take it out', 'leaveCluster', { arg: x.item.uid, small: true, attrs: { 'aria-label': `Take ${names.get(x.item.uid)} out of the cluster` } })))))) : null,
    c.able.length ? h('section', { class: 'card', 'data-key': 'more' }, h('h3', {}, n ? `${c.able.length} more could join` : `${c.able.length} could join`),
      h('p', { class: 'dim' }, `${n ? 'They are not helping at the moment. ' : ''}Their processors, memory and disks all become part of the one machine. Each uses one more network port.${small ? ` ${small} ${small === 1 ? 'other is' : 'others are'} not up to it, mostly for want of 64 GB of memory.` : ''}`),
      h('div', { class: 'row' }, button(c.able.length === 1 ? 'Add it' : `Add all ${c.able.length}`, 'clusterAll', { kind: 'primary' })),
      c.able.length > 1 ? h('details', { 'data-key': 'choose' }, h('summary', {}, 'Choose which'), h('ul', { class: 'plain made-of' }, c.able.map((uid) => h('li', { class: 'row between', 'data-key': uid }, h('b', {}, names.get(uid)),
        button('Add it', 'joinCluster', { arg: uid, small: true, attrs: { 'aria-label': `Add ${names.get(uid)} to the cluster` } }))))) : null) : null,
    h('h3', {}, 'Break it on purpose'), h('div', { class: 'cards two' }, drill('node', 'nodedrill', 'Pull the plug on a server'), drill('power', 'powerdrill', 'Pull the main switch')),
    risky.length ? h('details', {}, h('summary', {}, `Not safe yet (${risky.length})`), h('ul', { class: 'plain' }, risky.map(([id, why]) => h('li', { 'data-key': id }, h('b', {}, services.get(id).name), h('span', { class: 'dim' }, ` ${why}`))))) : null,
  ];
}

// ---- Smart home ----
/** One thing in the house. Also what its own window shows, when you walk up to it. */
export function smartControl(state, d, def, small = true) {
  const on = state.smart[def.id];
  if (on === undefined) {
    const [local, cloud] = [whyNotConvert(state, def.id), whyNotConvert(state, def.id, 'cloud')];
    const maker = sellerFor(state, def.id);
    return h('div', { class: 'ways' }, h('div', { class: 'row' }, button(`Local, ${money(def.price)}`, 'convert', { arg: `${def.id}:local`, small, why: local, attrs: { 'aria-label': `Make ${def.name} smart, local, ${money(def.price)}` } }), button(`Cloud, ${money(cloudPrice(def))}`, 'convert', { arg: `${def.id}:cloud`, small, why: cloud, attrs: { 'aria-label': `Make ${def.name} smart, through the cloud, ${money(cloudPrice(def))}` } })),
      reason(local), small ? null : h('p', { class: 'dim' }, `Local goes through Home Assistant, and is yours. Cloud is cheaper, needs no hub, and goes through ${maker ? maker.name : 'nobody, as they have all closed'}. It works until they get bored.`));
  }
  const silent = whySilent(state, d, def.id);
  const maker = makerOf(state.cloud[def.id]);
  const whyRescue = maker && whyNotRescue(state, def.id);
  // Lights and heaters have a switch. Everything else has a button for what it is for.
  const { kind, press } = actOf(def.id);
  const flip = press || kind !== 'power' ? h('div', { class: 'does' }, button(verbOf(state, def.id), press ? 'doThing' : 'flick', { arg: def.id, small, why: silent, kind: press || !on ? 'primary' : '', attrs: { 'aria-label': `${verbOf(state, def.id)}: ${def.name}` } }),
    press ? null : h('span', { class: `now ${on && !silent ? 'on' : ''}` }, silent ? 'Unavailable' : howIs(state, def.id)))
    : h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': String(on), 'aria-label': def.name, 'aria-disabled': silent ? 'true' : null, title: silent, 'data-act': 'flick', 'data-arg': def.id }, h('span', {}, silent ? 'Unavailable' : on ? 'On' : 'Off'));
  if (!maker && small) return flip;
  return h('div', { class: 'ways' }, flip, maker ? h('p', { class: 'dim' }, isDead(state, def.id) ? `${maker.name} has closed. This is an ornament.` : `Goes through ${maker.name}.`) : null,
    h('div', { class: 'row' }, maker ? button(`Free it, ${money(rescuePrice(def))}`, 'rescue', { arg: def.id, small: true, why: whyRescue, attrs: { 'aria-label': `Free ${def.name} from ${maker.name}` } }) : null, !small || isDead(state, def.id) ? button('Put the switch back', 'unsmart', { arg: def.id, small: true, attrs: { 'aria-label': `Put the switch back on ${def.name}` } }) : null), reason(whyRescue));
}
const KIT = hardwareOf('smarthome');
/** What Home Assistant runs on and what it can hear. */
export function hubSection(state, d) {
  const s = d.smart;
  const own = ownHub(state);
  const service = state.services.homeauto;
  return h('div', { class: 'card', 'data-key': 'hub' }, h('h3', {}, 'Hub and radios'),
    h('p', {}, !hasHub(state) ? status({ glyph: '○', level: 'off' }, 'No Home Assistant yet. Install it from Services, or buy a box with it already inside') : s.works ? status({ glyph: '●', level: 'ok' }, own ? `Running on the ${own.name.replace(', Second-Hand', '')}, whatever the lab is doing` : 'Running in the lab. If the lab goes down, so do the lights') : status({ glyph: '✕', level: 'bad' }, `Not answering. ${s.total ? 'Nobody can turn anything on' : ''}`)),
    service && own ? h('p', { class: 'dim' }, 'The one in the lab is a spare. They have agreed not to discuss it.') : null,
    h('ul', { class: 'radios' }, Object.entries(PROTOCOLS).map(([id, p]) => {
      const have = s.radios.has(id);
      const count = Object.keys(state.smart).filter((x) => protocolOf(x) === id).length;
      return h('li', { 'data-key': id, class: have ? 'have' : '' }, h('b', {}, status(have ? { glyph: '●', level: 'ok' } : { glyph: '○', level: 'off' }, p.name)), h('span', { class: 'dim' }, have ? `${p.about}. ${count} connected` : `${p.about}. Needs ${p.needs}`));
    })),
    s.works && s.lost ? h('p', {}, status({ glyph: '▲', level: 'warn' }, `${s.lost} ${s.lost === 1 ? 'thing is' : 'things are'} unavailable, for want of a radio`)) : null);
}
const kitRow = (state, ui) => h('div', { class: 'kit', 'data-key': 'kit' }, KIT.filter((x) => x.stage <= state.stage).map((x) => {
  const own = state.hw.filter((o) => o.id === x.id).length;
  const coming = state.parcels.some((p) => p.kind === 'hw' && p.id === x.id);
  return h('button', { type: 'button', class: 'kit-card', 'data-key': x.id, 'data-act': 'seeProduct', 'data-arg': x.id }, picture(x, false), h('b', {}, x.name.replace('Home Assistant ', '')), h('span', { class: own ? 'ok' : 'dim' }, own ? `✓ ${own > 1 ? `${own} fitted` : 'Fitted'}` : coming ? 'On its way' : `${money(x.price)} at Trent`));
}));
export function smartPage(state, d, ui) {
  const place = PLACES[ui.place] ? ui.place : null;
  const s = d.smart;
  return [
    head('Home Assistant', `${s.total} of ${s.of} things converted. All of them used to work.`, h('div', { class: 'figures' }, s.cloudy ? figure(`${s.cloudy}`, s.dead ? `in the cloud, ${s.dead} of them now ornaments` : 'depend on somebody else\'s computer', s.dead ? 'bad' : '') : null, figure(`${signed(s.points, 1)}`, 'Household Approval', s.points < 0 ? 'bad' : 'ok'))),
    hubSection(state, d), kitRow(state, ui),
    h('details', {}, h('summary', {}, `Collections (${s.groups.length} of ${smartGroups.size} finished)`), h('p', { class: 'dim' }, 'Finish a collection and the whole of it is worth something.'), h('div', { class: 'collections' }, [...smartGroups.values()].map((g) => { const have = g.items.filter((x) => state.smart[x.id] !== undefined).length; return h('span', { class: groupDone(state, g.id) ? 'done' : '', 'data-key': g.id }, `${groupDone(state, g.id) ? '✓ ' : ''}${g.name} ${have}/${g.items.length}`); }))),
    h('div', { class: 'chips', role: 'group', 'aria-label': 'Rooms' }, button('Everywhere', 'place', { arg: 'all', small: true, attrs: { 'aria-pressed': String(!place), 'data-key': 'all' } }), Object.keys(PLACES).map((id) => button(`${PLACES[id].replace('the ', '')} ${SMART.filter((x) => x.place === id && state.smart[x.id] !== undefined).length}/${SMART.filter((x) => x.place === id).length}`, 'place', { arg: id, small: true, attrs: { 'aria-pressed': String(place === id), 'data-key': id } }))),
    Object.keys(PLACES).filter((id) => !place || id === place).map((id) => h('section', { class: 'room', 'data-key': `r${id}` }, h('h3', {}, PLACES[id].replace('the ', '')), h('ul', { class: 'things' }, SMART.filter((x) => x.place === id).map((x) => {
      const on = state.smart[x.id];
      return h('li', { class: `card thing ${on === undefined ? 'dumb' : on && answers(state, d, x.id) ? 'lit' : ''}`, 'data-key': x.id }, h('h4', {}, x.name), h('p', { class: 'dim' }, on === undefined ? 'Has a switch. Works.' : !answers(state, d, x.id) ? 'Unavailable.' : upTo(state, x)), h('p', { class: 'speaks' }, PROTOCOLS[protocolOf(x.id)].name), smartControl(state, d, x));
    })))),
  ];
}
