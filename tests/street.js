// The Exchange: digging the ring, cutting it, who signs up, and pulling out the main line. And the way home from a page on the laptop.
import { BALANCE } from '../js/data/balance.js';
import { LAST_STRETCH, STOPS, STRETCHES } from '../js/data/ring.js';
import * as act from '../js/engine/actions.js';
import { derive } from '../js/engine/derive.js';
import { applyEffects } from '../js/engine/effects.js';
import { decide, startIncident } from '../js/engine/incidents.js';
import { OPS, perform } from '../js/engine/ops.js';
import { nextStretches, ringStatus, stretchName, stretchPrice } from '../js/engine/ring.js';
import { exportSave, importSave } from '../js/engine/save.js';
import { tick } from '../js/engine/sim.js';
import { addHardware, newGame } from '../js/engine/state.js';
import { hardware, lessonsIn, mastered, upgrades } from '../js/engine/content.js';
import { lessonHours, studying, studyPlan } from '../js/engine/study.js';
import { NEIGHBOURS } from '../js/data/neighbours.js';
import { happyHomes, minding, withheld } from '../js/engine/neighbours.js';
import { milestones } from '../js/engine/milestones.js';
import { mostBlamed } from '../js/engine/record.js';
import { summary } from '../js/engine/postmortem.js';
import { createPoster } from '../js/board.js';
import { SUBJECTS } from '../js/data/learning.js';
import { CULPRITS } from '../js/data/culprits.js';
import { STORIES, STORY } from '../js/data/stories.js';
import { fondness, grit, temper } from '../js/engine/luck.js';
import { answerFavour, favourOf, staying, storySoFar } from '../js/engine/stories.js';
import { incidents } from '../js/engine/content.js';
import { groupNav, openSites, SITES, tabOf, tabsFor, trail } from '../js/ui/sites.js';

const assert = (ok, message = 'expected true') => { if (!ok) throw new Error(message); };
const equal = (a, b, message = '') => { const [x, y] = [JSON.stringify(a), JSON.stringify(b)]; if (x !== y) throw new Error(`${message} expected ${y}, got ${x}`); };
const must = (r) => { assert(r.ok, r.text); return r; };
const refuse = (r) => assert(!r.ok, `should have been refused: ${r.text}`);
/** An empty garage at the last stage, with everything a provider needs except a trench. */
function exchange() {
  const s = newGame('the-street');
  Object.assign(s, { stage: 6, money: 90000, rep: 40000, sanity: 100, approval: 90, nextIncidentAt: 1e9, nextJobAt: 1e9, patch: 100 });
  s.links = ['lease-a', 'lease-b'];
  s.upgrades.push('bgp', 'ipv6', 'ispLicence', 'psu', 'lead', 'lead2', 'spur', 'spur2');
  addHardware(s, 'streetcab');
  return s;
}
const hours = (s, n) => { for (let i = 0; i < n; i++) { Object.assign(s, { sanity: 100, approval: 90, chaos: 0, nextIncidentAt: 1e9, pendingChoice: null }); tick(s); } return derive(s); };
const digAll = (s, count = STRETCHES) => { s.ring.dug = Array.from({ length: count }, (_, i) => i + 1); return s; };
const homes = (s) => { const r = ringStatus(s); return [r.homes, r.dark]; };

export const STREET_TESTS = {
  'ring: it needs a cabinet, joins on at either end, and is dug one hole at a time': () => {
    const s = exchange();
    equal(nextStretches(s), [1, STRETCHES]);
    refuse(OPS.digStretch(s, 5));
    for (const odd of [0, -1, 99, 1.5, '1', null, '__proto__']) refuse(perform(s, 'digStretch', [odd]));
    equal([stretchName(s, 1), stretchName(s, STRETCHES)], [STOPS[0].name, STOPS.at(-1).name]);
    const was = s.money;
    must(OPS.digStretch(s, STRETCHES));
    equal(was - s.money, LAST_STRETCH.cost);
    refuse(OPS.digStretch(s, 1));
    hours(s, LAST_STRETCH.hours);
    equal([s.ring.dug, s.ring.dig, nextStretches(s)], [[STRETCHES], null, [1, STRETCHES - 1]]);
    refuse(OPS.digStretch({ ...exchange(), hw: [] }, 1));
    refuse(OPS.digStretch({ ...exchange(), stage: 5 }, 1));
  },
  'ring: it can be dug all the way round, and a mole makes it quicker': () => {
    const s = exchange();
    s.upgrades.push('mole');
    assert(stretchPrice(s, 1).hours < STOPS[0].hours);
    for (let i = 0; i < STRETCHES; i++) { const n = nextStretches(s)[i % 2] ?? nextStretches(s)[0]; must(OPS.digStretch(s, n)); s.hour = s.ring.dig.until - 1; hours(s, 1); }
    equal([ringStatus(s).closed, nextStretches(s).length, ringStatus(s).room], [true, 0, 24]);
    hours(s, 1);
    assert(s.medals.ring !== undefined && s.medals.lid !== undefined);
  },
  'ring: homes sign up where the fibre goes past, pay more, and need the licence': () => {
    const s = digAll(exchange(), 3);
    const before = derive(s).income;
    hours(s, 100);
    equal(homes(s), [6, 0]);
    equal(s.isp.customers, 6, 'no more than there is trench for');
    assert(derive(s).income - before > 6 * 60, 'they pay');
    const none = digAll(exchange(), 3); none.upgrades = none.upgrades.filter((id) => id !== 'ispLicence');
    hours(none, 60); equal(none.isp.customers, 0);
  },
  'ring: customers from before the ring keep their old price, and get fibre as it reaches them': () => {
    const s = exchange(); s.isp.customers = 9;
    equal(homes(s), [0, 0]);
    equal(homes(digAll(s, 2)), [4, 0]);
  },
  'ring: a cut puts the far end in the dark, unless the ring is closed': () => {
    const s = digAll(exchange(), 6); s.isp.customers = 12;
    const paid = derive(s).income;
    s.ring.cuts = { 3: s.hour + 50 };
    equal(homes(s), [12, 8]);
    assert(derive(s).income < paid);
    digAll(s); s.isp.customers = 24;
    equal(homes(s), [24, 0], 'round the other way');
    s.ring.cuts[9] = s.hour + 50;
    equal(homes(s), [24, 12], 'two cuts leave an island');
    s.hw[s.hw.length - 1].status = 'failed';
    equal(homes(s), [24, 24], 'no cabinet, no light');
  },
  'ring: the digger hits something real, says where, and every way out mends it': () => {
    for (const choice of ['fix', 'bodge']) {
      const s = digAll(exchange(), 5);
      startIncident(s, 'ring-digger');
      const inc = s.active.at(-1);
      equal(Object.keys(s.ring.cuts).length, 1);
      assert(STOPS.some((x) => x.name === inc.targetName), inc.targetName);
      decide(s, inc, choice, derive(s));
      hours(s, 30);
      equal(s.ring.cuts, {}, choice);
    }
    const s = exchange(); applyEffects(s, { ringCut: 9, ringMend: true, homesLeave: 4 }); equal([s.ring.cuts, s.isp.customers], [{}, 0]);
  },
  'ring: pulling out the main line needs a second one, and passes when nothing goes down': () => {
    const s = exchange();
    addHardware(s, 'node1u'); must(act.deploy(s, 'adblock')); must(act.deploy(s, 'blog'));
    hours(s, 12);
    const alone = structuredClone(s); alone.links = ['lease-a'];
    refuse(act.doActivity(alone, 'linedrill'));
    const slow = structuredClone(s); slow.upgrades = slow.upgrades.filter((id) => id !== 'bgp');
    refuse(act.doActivity(slow, 'linedrill'));
    must(act.doActivity(s, 'linedrill'));
    equal(derive(s).network.active.id, 'lease-b');
    equal(importSave(exportSave(s)).drill.kind, 'line');
    hours(s, BALANCE.drill.hours);
    assert(s.drill === null && s.drills.line === s.hour);
    equal(hours(s, 1).network.active.id, 'lease-a', 'and it goes back in');
  },
  'ring: the save remembers it, old saves have none, and rubbish is thrown away': () => {
    const s = exchange(); Object.assign(s.ring, { dug: [1, 13, 2], dig: { n: 3, until: s.hour + 9 }, cuts: { 2: s.hour + 40 } }); s.isp.customers = 5;
    equal(importSave(exportSave(s)).ring, s.ring);
    const twist = (ring) => { const t = structuredClone(s); t.ring = ring; return importSave(exportSave(t)).ring; };
    equal(twist(undefined), { dug: [], dig: null, cuts: {} });
    equal(twist({ dug: [1, 1, 5, 'x', 99, null, 2], dig: { n: 'constructor' }, cuts: { 7: 9, 2: 1e9, __proto__: 4 } }), { dug: [1, 2], dig: null, cuts: { 2: 1e9 } });
  },
  'stages: Resilience is a place to stop, and also to carry on from': () => {
    const s = exchange();
    assert(!act.canSignOff(s));
    refuse(act.signOff(s));
    const goal = act.goalProgress(s);
    assert(goal.last && goal.items.some((i) => i.label === 'Closed the ring'));
    equal(BALANCE.signOffStage, 5);
  },
  'learning: it takes time, one lesson at a time, and nothing goes off': () => {
    const s = exchange(); s.upgrades = [];
    addHardware(s, 'node1u'); must(act.deploy(s, 'adblock')); hours(s, 12);
    const rep = s.rep;
    must(act.upgrade(s, 'l-vim'));
    equal(rep - s.rep, upgrades.get('l-vim').rep);
    assert(!s.upgrades.includes('l-vim'), 'not yet');
    refuse(act.upgrade(s, 'l-vim'));
    equal(importSave(exportSave(s)).study, s.study);
    hours(s, lessonHours(upgrades.get('l-vim')) - 1);
    assert(s.study && studying(s).left === 1);
    hours(s, 1);
    equal([s.study, s.upgrades], [null, ['l-vim']]);
    equal(derive(s).services.adblock.status, 'up');
    refuse(act.upgrade(s, 'l-regex'));
    const odd = structuredClone(s); odd.study = { id: 'l-man', until: 1e9 };
    assert(importSave(exportSave(odd)).study.until <= s.hour + 200);
    for (const study of [{ id: 'psu', until: 5 }, { id: '__proto__' }, 7, { id: 'l-vim', until: 9 }]) { odd.study = study; equal(importSave(exportSave(odd)).study, null); }
  },
  'learning: harder things take longer, and a whole subject is worth something extra': () => {
    const s = exchange(); s.upgrades = [];
    for (const id of Object.keys(SUBJECTS)) {
      const all = lessonsIn(id);
      assert(all.length >= 5 && all[0].stage === 1, `${id} starts at the bench`);
      all.reduce((was, x) => { assert(lessonHours(x) >= was, x.id); return lessonHours(x); }, 1);
      s.upgrades.push(...all.slice(1).map((x) => x.id));
      assert(!mastered(s).includes(id));
      s.upgrades.push(all[0].id);
      assert(mastered(s).includes(id));
    }
    hours(s, 1);
    assert(s.medals.polymath !== undefined);
  },
  'storage: a NAS holds things, and a storage server only runs them if nothing else can': () => {
    for (const x of hardware.values()) if (x.tags.includes('nas')) equal(x.kind, 'storage', x.id);
    for (const id of ['nas2', 'nas4', 'shelf4u']) equal([hardware.get(id).cpu, hardware.get(id).ram], [undefined, undefined], id);
    const s = exchange(); addHardware(s, 'r2u'); addHardware(s, 'r1u'); addHardware(s, 'nas4');
    must(act.deploy(s, 'blog'));
    const on = (kind) => s.hw.find((x) => x.uid === s.services.blog[kind]).id;
    equal(on('host'), 'r1u');
    assert(['nas4', 'r2u'].includes(on('vol')), on('vol'));
    const only = exchange(); addHardware(only, 'r2u'); must(act.deploy(only, 'blog'));
  },
  'laptop: every page inside a site has a way home, and front pages do not': () => {
    const at = (ui) => trail({ search: {}, kind: null, product: null, category: null, place: null, layout: null, ...ui }).map(([name]) => name);
    for (const site of SITES) equal(at({ tab: site.id }), [], site.id);
    equal(at({ tab: 'trent', kind: 'compute' }), ['Computers']);
    equal(at({ tab: 'trent', kind: 'orders' }), ['Parcels']);
    equal(at({ tab: 'trent', kind: 'power', product: 'pi' }), ['Computers', 'Gooseberry Pi']);
    equal(at({ tab: 'trent', product: 'pi', search: { trent: 'fan' } }), ['Search results']);
    equal(at({ tab: 'learn', subject: 'net' }), ['Networks']);
    equal(at({ tab: 'services', layout: 'vol' }), ['Move services']);
    equal(at({ tab: 'services', category: 'dns' }), ['Adblock and DNS']);
    equal(at({ tab: 'smart', place: 'all' }), []);
    equal(at({ tab: 'smart', place: 'kitchen' }), ['Kitchen']);
  },
  'learning: a few lessons can wait their turn, and can be taken off again': () => {
    const s = exchange(); s.upgrades = [];
    must(act.upgrade(s, 'l-vim')); must(act.upgrade(s, 'l-man'));
    refuse(act.upgrade(s, 'l-man'));
    must(act.upgrade(s, 'l-regex')); // needs the one before it, which is lined up
    must(act.upgrade(s, 'l-note'));
    refuse(act.upgrade(s, 'l-solder'));
    equal(s.studyNext, ['l-man', 'l-regex', 'l-note']);
    equal(importSave(exportSave(s)).studyNext, s.studyNext);
    equal(studyPlan(s).map((x) => x.ready), [20, 56, 66]);
    const rep = s.rep;
    must(perform(s, 'unqueue', ['l-man']));
    equal([s.studyNext, s.rep - rep], [['l-note'], upgrades.get('l-man').rep + upgrades.get('l-regex').rep], 'and what needed it, with the Reputation back');
    refuse(perform(s, 'unqueue', ['l-vim'])); refuse(perform(s, 'unqueue', ['__proto__']));
    hours(s, 10); equal([s.upgrades, s.study.id, s.studyNext], [['l-vim'], 'l-note', []]);
    hours(s, 10); equal([s.upgrades, s.study], [['l-vim', 'l-note'], null]);
    const odd = JSON.parse(exportSave(s)); Object.assign(odd, { study: { id: 'l-man', until: 1e9 }, studyNext: ['l-regex', 'l-regex', 'psu', '__proto__', 'l-vim', 'l-six', 7] });
    equal(importSave(JSON.stringify(odd)).studyNext, ['l-regex']);
  },
  'neighbours: two to every stop, all different, and all with something to say': () => {
    equal(NEIGHBOURS.length, STOPS.length * 2);
    equal(new Set(NEIGHBOURS.map((n) => n.id)).size, NEIGHBOURS.length);
    STOPS.forEach((_, i) => equal(NEIGHBOURS.filter((n) => n.stop === i + 1).length, 2));
    for (const n of NEIGHBOURS) for (const key of ['name', 'what', 'off', 'asks', 'was', 'likes']) assert(n[key]?.length >= 3, `${n.id} ${key}`);
    assert(minding({ hours: [18, 2] }, 1) && !minding({ hours: [18, 2] }, 3) && minding({ hours: [9, 12] }, 9) && !minding({ hours: [9, 12] }, 12));
  },
  'neighbours: they mind the dark, most of all when they were using it, and say so once': () => {
    const s = digAll(exchange(), 3); s.isp.customers = 6;
    hours(s, 1);
    s.neighbours.nextAt = 1e9;
    const before = { ...s.neighbours.mood };
    s.ring.cuts = { 1: s.hour + 90 };
    const said = () => s.log.filter((e) => e.text.includes('has gone dark')).length;
    hours(s, 20);
    equal(said(), 1);
    const lost = (id) => before[id] - s.neighbours.mood[id];
    assert(lost('gwen') > 5 && lost('priya') > lost('gwen'), 'the one who was at work minds more');
    s.neighbours.mood.priya = 10; s.ring.cuts = {};
    equal(withheld(s), 1); const cross = derive(s).income;
    s.neighbours.mood.priya = 60; assert(derive(s).income > cross, 'and stops paying');
  },
  'neighbours: somebody comes to the door, and going round is better than off and on again': () => {
    const s = digAll(exchange(), 3); s.isp.customers = 6;
    refuse(perform(s, 'visit', ['brian'])); refuse(perform(s, 'visit', ['__proto__'])); refuse(perform(s, 'offAndOn'));
    for (let i = 0; i < 60 && !s.neighbours.knock; i++) hours(s, 1);
    const { id } = s.neighbours.knock;
    equal(importSave(exportSave(s)).neighbours, s.neighbours);
    const was = s.neighbours.mood[id];
    const other = structuredClone(s);
    must(perform(s, 'visit', [id]));
    assert(s.neighbours.mood[id] > was + 25 && !s.neighbours.knock);
    refuse(perform(s, 'visit', [id]));
    must(perform(structuredClone(other), 'offAndOn'));
    hours(other, 97); assert(!other.neighbours.knock || other.neighbours.knock.id !== id || other.neighbours.mood[id] < was, 'nobody waits for ever');
    s.neighbours.mood = Object.fromEntries(NEIGHBOURS.map((n) => [n.id, 90]));
    equal(happyHomes(s).length, 6, 'only the ones on the fibre count');
  },
  'milestones: reached by themselves, paid once, and kept': () => {
    const s = digAll(exchange(), 3); s.isp.customers = 6;
    const money = s.money;
    hours(s, 6);
    assert(s.milestones.firstlight !== undefined && s.milestones.halfstreet === undefined);
    assert(s.money - money > 600 && s.money - money < 1000);
    const again = importSave(exportSave(s)); equal(again.milestones, s.milestones);
    const after = again.money; hours(again, 6); assert(again.money - after < 100, 'once');
    // Somebody already past stage four is not paid for it now.
    const old = JSON.parse(exportSave(exchange())); delete old.milestones; delete old.milestoneFrom;
    const back = importSave(JSON.stringify(old)); equal(back.milestoneFrom, 6);
    hours(back, 6); equal(back.milestones, {});
    const four = newGame('four'); Object.assign(four, { stage: 4, rep: 9500, nextIncidentAt: 1e9 });
    equal(milestones(four, derive(four)).map((m) => m.id), ['openevening', 'quietweek', 'goodword']);
  },
  'the picture at the end: it counts outages, blame, money and lessons': () => {
    const s = exchange(); addHardware(s, 'node1u'); must(act.deploy(s, 'adblock')); hours(s, 12);
    equal(s.record.worst, null);
    for (const id of ['adblock']) s.services[id].downUntil = s.hour + 5;
    hours(s, 9);
    equal([s.record.worst.hours, s.record.worst.most], [4, 1]);
    assert(s.record.up < s.record.total);
    const spent = s.record.trent; must(act.order(s, 'usbhdd')); assert(s.record.trent - spent === hardware.get('usbhdd').price);
    startIncident(s, 'dead-host', s.hw.at(-1).uid); equal(mostBlamed(s).n, 1);
    s.upgrades.push('l-vim');
    const card = Object.fromEntries(summary(s).map(([k, v]) => [k, v]));
    equal([card['Worst outage'], card['Lessons learned'], card['Most blamed']], ['4 hours', '1', hardware.get('node1u').name]);
    equal(importSave(exportSave(s)).record, s.record);
    equal(summary(newGame('new'))[2][1], 'DNS');
    const old = JSON.parse(exportSave(s)); old.record = { blame: [{ name: 7 }, null], worst: 'x', trent: -4 };
    equal(importSave(JSON.stringify(old)).record, { up: 0, total: 0, out: null, worst: null, blame: [], cause: null, trent: 0 });
  },
  'blame: each machine answers for itself, and everything else for its kind': () => {
    const s = exchange();
    for (const id of Object.keys(CULPRITS)) assert(incidents.has(id), id);
    for (const def of incidents.values()) assert(def.target || CULPRITS[def.id], `${def.id} is nobody's fault`);
    const [a, b] = [addHardware(s, 'usbhdd'), addHardware(s, 'usbhdd')].map((x) => x?.uid ?? null);
    const [one, two] = a ? [a, b] : s.hw.slice(-2).map((x) => x.uid);
    startIncident(s, 'usb-fell', one); startIncident(s, 'dead-disk', two); equal(mostBlamed(s).n, 1, 'two drives are two drives');
    startIncident(s, 'cat'); startIncident(s, 'cat-card');
    equal([mostBlamed(s).name, mostBlamed(s).n], ['The Cat', 2]);
    equal(importSave(exportSave(s)).record, s.record);
  },
  'luck: every run has its own troubles, and the same seed has the same ones': () => {
    const runs = Array.from({ length: 40 }, (_, i) => newGame(`luck-${i}`));
    for (const [f, low, high] of [[(s) => fondness(s, 'hoover'), 0.3, 3], [(s) => temper(s, 7), 0.35, 2.6], [(s) => grit(s, { uid: 7 }), 0.65, 1.7]]) {
      const all = runs.map(f);
      assert(Math.min(...all) >= low && Math.max(...all) <= high && Math.max(...all) / Math.min(...all) > 2, 'spread about');
      equal(f(newGame('luck-3')), all[3]);
    }
    const lengths = new Set(runs.map((s) => { startIncident(s, 'powercut'); return s.powerOutUntil - s.hour; }));
    assert(lengths.size > 10 && Math.max(...lengths) <= 30 && Math.min(...lengths) >= 2, 'power cuts are as long as they like');
  },
  'outages: the picture says what did it': () => {
    const s = exchange(); addHardware(s, 'node1u'); must(act.deploy(s, 'adblock')); hours(s, 12);
    const inc = startIncident(s, 'loop', addHardware(s, 'switch16')?.uid ?? s.hw.at(-1).uid);
    hours(s, 3); equal(s.record.out.why, 'loop'); assert(summary(s)[1][2].includes(incidents.get('loop').title));
    inc.fixUntil = s.hour; hours(s, 2); equal([s.record.out, s.record.worst.why], [null, 'loop']);
  },
  'stories: a part at a time, and a favour stands in the garage until it goes home': () => {
    equal(new Set(STORIES.map((x) => x.id)).size, STORIES.length);
    for (const { id, parts, reward } of STORIES) {
      assert(NEIGHBOURS.some((n) => n.id === id) && parts.length >= 3 && Object.keys(reward).length, id);
      assert(typeof parts.at(-1) === 'string' && parts.filter((p) => p.favour).length <= 1, id);
    }
    const s = digAll(exchange()); s.isp.customers = 24; hours(s, 1); s.neighbours.nextAt = 1e9;
    const call = (id) => { s.neighbours.visitAt = 0; s.neighbours.nextAt = 1e9; s.neighbours.knock = null; return must(perform(s, 'visit', [id])).text; };
    assert(call('freya').includes(STORIES.find((x) => x.id === 'freya').parts[0]));
    assert(!storySoFar(s, 'freya').ready && call('freya').includes('There was tea'), 'not all at once');
    hours(s, STORY.again); call('freya'); equal(s.neighbours.offer, 'freya');
    s.neighbours.nextAt = s.hour;
    equal(importSave(exportSave(s)).neighbours, s.neighbours);
    const no = structuredClone(s); const was = no.neighbours.mood.freya; must(perform(no, 'answerFavour', [false])); assert(no.neighbours.mood.freya < was && !staying(no));
    const before = derive(s).mods.fixTimeMul; must(perform(s, 'answerFavour', [true])); refuse(answerFavour(s, true));
    assert(derive(s).mods.fixTimeMul < before && staying(s).thing === 'backpack');
    s.neighbours.nextAt = s.hour;
    equal(importSave(exportSave(s)).neighbours, s.neighbours);
    call('brian'); hours(s, STORY.again); assert(!storySoFar(s, 'brian').ready, 'one favour at a time');
    hours(s, favourOf('freya').hours); equal(staying(s), null); equal(derive(s).mods.fixTimeMul, before);
    assert(storySoFar(s, 'brian').ready); hours(s, STORY.again);
    const rep = s.rep; call('freya'); assert(s.rep - rep > 200 && storySoFar(s, 'freya').done);
    const odd = JSON.parse(exportSave(s)); Object.assign(odd.neighbours, { stories: { __proto__: null, nobody: { told: 1 }, walt: { told: 99, next: 1e9 }, gwen: 4 }, offer: 'gwen', favour: { id: 'brian', until: 1e9 } });
    const back = importSave(JSON.stringify(odd)).neighbours; equal([Object.keys(back.stories), back.stories.walt.told, back.offer, back.favour], [['walt'], 3, null, null]);
  },
  'laptop: the house, the garden and the rules share a tab': () => {
    const s = exchange(); const open = openSites(s, true); const tabs = tabsFor(open);
    assert(tabs.length <= 13 && tabs.filter((x) => x.label === 'Home').length === 1);
    equal(['smart', 'garden', 'automation', 'air', 'trent'].map(tabOf), ['house', 'house', 'house', 'house', 'trent']);
    equal([tabs.find((x) => x.id === 'house').to, tabsFor(open, { house: 'garden' }).find((x) => x.id === 'house').to, tabsFor(open, { house: 'air' }).find((x) => x.id === 'house').to], ['smart', 'garden', 'smart'], 'and it remembers which, if it is still there');
    equal(tabsFor(openSites(newGame('one'), true)).some((x) => x.id === 'house'), false);
    equal(groupNav(open.find((x) => x.id === 'trent'), open), null);
  },
  'leaderboard: the best score posts itself, for players and not for guests': async () => {
    const posts = []; let clock = 0; let who = null; let broken = false;
    const patch = { has: () => true, getPlayer: async (o) => { assert(!o?.signIn, 'nobody is asked'); return who; }, score: async (stat, n) => { if (broken) throw new Error('no'); posts.push(n); return Math.max(...posts); } };
    const make = () => createPoster({ patch: () => patch, now: () => clock });
    const guest = make(); await guest.offer(100); equal([posts, guest.info.state], [[], 'guest']);
    who = { id: 'p' };
    const mine = make();
    await mine.offer(0); equal(posts, []);
    await mine.offer(100); await mine.offer(110); equal(posts, [100], 'not on every tick');
    await mine.offer(120, true); equal(posts, [100, 120], 'but at once when it matters');
    clock += 200000; await mine.offer(90); equal(posts, [100, 120], 'never a worse one');
    broken = true; await mine.offer(130); equal(mine.info.state, 'failed');
    broken = false; clock += 200000; await mine.offer(130); equal([posts.at(-1), mine.info.state, mine.info.best], [130, 'posted', 130]);
    await createPoster({ patch: () => undefined }).offer(5);
  },
};
