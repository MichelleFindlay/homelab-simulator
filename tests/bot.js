// A scripted player, for balance checks. It acts twice a day and never reads the jokes.
import { newGame } from '../js/engine/state.js';
import { tick } from '../js/engine/sim.js';
import { derive } from '../js/engine/derive.js';
import * as act from '../js/engine/actions.js';
import { fixCost } from '../js/engine/incidents.js';
import { hardware, services, upgrades, links, incidents, lastStage } from '../js/engine/content.js';
import { BALANCE } from '../js/data/balance.js';
import { clusterStatus, join, whyNotJoin as join_ } from '../js/engine/cluster.js';
import { refuel } from '../js/engine/generator.js';
import { recycleAll } from '../js/engine/parcels.js';
import { backupStatus } from '../js/engine/storage.js';
import { patchAll } from '../js/engine/security.js';
import { answer, whyNotHost, hostFriend } from '../js/engine/friends.js';
import { rummage } from '../js/engine/drawer.js';
import { convert, whyNotConvert } from '../js/engine/smart.js';
import { talk } from '../js/engine/people.js';
import { FRIENDS } from '../js/data/friends.js';
import { triage } from '../js/engine/alerts.js';
import { explain, untold } from '../js/engine/receipts.js';
import { settle, whyNotSettle } from '../js/engine/feuds.js';
import { collect } from '../js/engine/auctions.js';
import { fiddle, pet, tempt, whyNotFiddle } from '../js/engine/fiddler.js';
import { digStretch, nextStretches } from '../js/engine/ring.js';
import { answerFavour, storySoFar } from '../js/engine/stories.js';
import { connected, visit, whyNotVisit } from '../js/engine/neighbours.js';
import { drillStatus } from '../js/engine/drills.js';
import { SMART } from '../js/data/smart.js';
import { HOUSEHOLD } from '../js/data/household.js';

/** style: careful (fixes when it can), bodger (always bodges), ignorer (never decides) */
export function autoplay(seed, hours, style = 'careful', { stopWhenDone = false, onTurn = null, character = null } = {}) {
  const state = newGame(seed, { character });
  let clicks = 0;
  const did = (r) => { if (r.ok) clicks++; return r.ok; };
  for (let h = 0; h < hours && !state.ending; h++) {
    tick(state);
    if (state.pendingChoice) act.chooseEnding(state, state.pendingChoice === 'sentience' ? 'sentientMerge' : 'stay');
    if (h % 12 !== 0 || state.ending) continue;
    turn(state, style, did);
    onTurn?.(state);
    if (stopWhenDone && state.stage === lastStage && act.goalProgress(state).met) break;
  }
  return { state, clicks };
}

function turn(state, style, did) {
  for (const inc of [...state.active]) {
    if (inc.fixUntil !== null || style === 'ignorer') continue;
    const affordable = state.money >= fixCost(state, incidents.get(inc.id));
    did(act.decideIncident(state, inc.uid, style === 'careful' && affordable ? 'fix' : 'bodge'));
  }
  if (style !== 'ignorer') chores(state, style, did);
  // Fetch what is on the drive, and see to the repairs.
  for (const p of [...state.parcels].sort((a, b) => Boolean(hardware.get(b.id)?.portsAdded) - Boolean(hardware.get(a.id)?.portsAdded))) {
    if (p.where === 'transit' || (p.where === 'bench' && !p.ready)) continue;
    if (p.kind === 'job' && p.where === 'bench') { did(act.bringIn(state, p.uid)); continue; }
    if (p.kind === 'job' && (style === 'ignorer' || state.parcels.some((q) => q.where === 'bench'))) continue;
    did(act.bringIn(state, p.uid));
  }
  if (style !== 'ignorer' && state.cardboard > 5) did(recycleAll(state));
  if (style !== 'ignorer' && state.hw.some((x) => x.dust > 0.5)) did(act.clean(state, state.hw.map((x) => x.uid)));
  if (act.goalProgress(state).met && !act.goalProgress(state).last) did(act.advanceStage(state));

  if (state.sanity < 75) did(act.doActivity(state, 'tea'));
  if (style === 'careful' && state.chaos > 10 && state.sanity > 45) did(act.doActivity(state, 'docs'));
  if (state.approval < 45) did(act.doActivity(state, 'dinner'));
  if (backupStatus(state, BALANCE).state === 'untested') did(act.doActivity(state, 'restore'));
  const { ups } = derive(state).power;
  if (ups && !ups.tested) did(act.doActivity(state, 'upstest'));

  if (style === 'careful') household(state, did);
  if (state.stage >= 5) resilience(state, did);
  if (state.stage >= 6) street(state, did);

  const wanted = [...services.values()].filter((s) => s.stage <= state.stage && !state.services[s.id]);
  for (const s of wanted) did(act.deploy(state, s.id));

  const goal = act.goalProgress(state).items;
  const saving = goal[2].have >= goal[2].need && goal[3].have >= goal[3].need; // enough services: save up for the move
  const d = derive(state);
  if (d.power.ratio > 0.9) for (const id of ['psu', 'lead', 'lead2', 'spur', 'spur2', 'threephase']) did(act.upgrade(state, id));
  if (d.temp > 33) { for (const id of ['door', 'insulation', 'aircon', 'coldaisle', 'greenhouse']) did(act.upgrade(state, id)); if (!saving) did(act.order(state, 'extractor')); }
  if (d.network.congested) { const next = [...links.values()].filter((l) => l.stage <= state.stage).at(-1); did(act.switchLink(state, next.id)); }
  for (const item of [...state.hw]) if (item.status !== 'ok' || item.wear > 0.75) did(act.repair(state, item.uid));
  // Spread work off computers that are flat out.
  for (const host of d.hosts.filter((x) => x.cpu > x.def.cpu)) {
    const id = Object.keys(state.services).filter((s) => state.services[s].host === host.uid).sort((a, b) => services.get(b).cpu - services.get(a).cpu)[0];
    const to = d.hosts.find((x) => x.item.status === 'ok' && x.cpu + services.get(id).cpu <= x.def.cpu && x.ram + services.get(id).ram <= x.def.ram);
    if (to) did(act.move(state, id, 'host', to.uid));
  }
  // Buy whatever is stopping the next service.
  const still = wanted.filter((s) => !state.services[s.id]);
  const why = still.map((s) => act.whyNotDeploy(state, s.id) ?? '');
  const reasons = why.join('|');
  if (reasons.includes('disk')) firstThatFits(state, state.stage >= 5 ? ['shelf4u', 'r2u'] : state.stage === 4 ? ['r2u'] : state.stage === 3 ? ['nas4', 'usbhdd'] : state.stage === 2 ? ['usbhdd'] : ['sd128'], did);
  if (/computer has/.test(reasons)) firstThatFits(state, state.stage >= 5 ? ['node1u', 'r1u'] : state.stage === 4 ? ['r1u'] : state.stage === 3 ? ['tower', 'fanless'] : state.stage === 2 ? ['minipc'] : ['pi'], did);
  if (reasons.includes('GPU')) firstThatFits(state, ['gpu4u'], did);
  if (state.stage >= 4 && !saving) for (const id of ['patch', 'ups2u', 'fantray']) if (!owned(state, id) && state.money > hardware.get(id).price * 1.5) firstThatFits(state, [id], did);
  // Things needed for a service come before upgrades, unless they cannot be had.
  const hwBlocked = /disk|memory|GPU/.test(reasons) && state.parcels.length === 0 && state.hw.length < 30;
  for (const u of upgrades.values()) {
    const spareRep = goal[1].need - state.rep < 40;
    if (u.stage <= state.stage && !saving && (!hwBlocked || u.money === 0) && state.money > u.money * 2 + 20 && (!u.rep || spareRep)) did(act.upgrade(state, u.id));
  }
}

/** Alerts, the bank statement, the car park, the ferret and the feuds. */
function chores(state, style, did) {
  if (state.alerts.unread > 90) did(triage(state));
  for (const r of untold(state)) did(explain(state, r.uid, style === 'careful' ? 'truth' : 'always'));
  for (const id of Object.keys(state.feuds)) if (!whyNotSettle(state, id) && state.sanity > 50) did(settle(state, id));
  if (state.auction.won.length) did(collect(state));
  if (state.upgrades.includes('fiddler')) {
    if (state.fiddler.mood < 40) did(pet(state));
    if (state.fiddler.tempt) did(tempt(state, style === 'careful' ? 'leave' : 'fiddle'));
    for (const t of ['subghz', 'badusb', 'ir']) if (!whyNotFiddle(state, t)) did(fiddle(state, t, 0.6));
  }
}

/** Patches, people, friends and the smart home, by somebody with a good memory and spare cash. */
function household(state, did) {
  if (state.patch < 45) did(patchAll(state));
  did(rummage(state));
  for (const call of [...state.calls]) did(answer(state, call.uid, state.sanity > 55 ? 'help' : 'wing'));
  for (const p of HOUSEHOLD) if (state.people[p.id] < 60) did(talk(state, p.id));
  const { network, power } = derive(state);
  if (state.stage >= 3 && state.sanity > 75 && power.ratio < 0.8) { const f = FRIENDS.find((x) => !whyNotHost(state, x.id) && network.demand + x.up < network.capacity * 0.8); if (f) did(hostFriend(state, f.id)); }
  if (state.stage < 3 || state.money < 700) return;
  if (state.services.homeauto && !owned(state, 'zbt2')) did(act.order(state, 'zbt2'));
  const next = SMART.filter((x) => x.price < state.money / 25 && !whyNotConvert(state, x.id)).sort((a, b) => a.price - b.price)[0];
  if (next && Object.keys(state.smart).length < 20) did(convert(state, next.id));
}

/** Stage 5: a cluster of everything that fits, power of its own, and then the two tests. */
function resilience(state, did) {
  const d = derive(state);
  const tidyUp = (from, kind) => Object.keys(state.services).filter((id) => state.services[id][kind] === from.uid);
  const ports = d.network.ports.total - d.network.ports.used;
  const next = state.hw.filter((x) => !join_(state, x.uid)).sort((a, b) => hardware.get(b.id).ram - hardware.get(a.id).ram)[0];
  if (next && ports > 0) did(join(state, next.uid));
  if (ports < 2) firstThatFits(state, ['switch24'], did);
  // Work belongs in the cluster, and never both halves of it on one machine.
  const c = clusterStatus(state);
  if (c.ok) for (const x of state.hw.filter((y) => hardware.get(y.id).cpu && !state.nodes.includes(y.uid))) {
    const id = tidyUp(x, 'host').find((s) => state.services[s].busyUntil <= state.hour);
    const to = id && act.moveTargets(state, id, 'host').find((y) => state.nodes.includes(y.uid));
    if (to) did(act.move(state, id, 'host', to.uid));
  }
  if (c.votes < 3 || c.spare < 0) firstThatFits(state, ['node1u', 'r1u'], did);
  if (state.services.hosting && c.safe.length < c.copies + 40 && d.storage.used > d.storage.cap * 0.7) firstThatFits(state, ['shelf4u'], did);
  if (hardware.get('gpu4u') && state.hw.filter((x) => x.id === 'gpu4u').length === 1) firstThatFits(state, ['gpu4u'], did);
  for (const [id, n] of [['generator', 1], ['wallbattery', 2], ['solar', 3]]) if (state.hw.filter((x) => x.id === id).length < n) firstThatFits(state, [id], did);
  if (state.generator.fuel < 20) did(refuel(state, d.mods));
  if (state.generator.fuel > 1) did(act.doActivity(state, 'gentest'));
  if (state.hw.some((x) => hardware.get(x.id).solarW && x.dust > 0.4)) did(act.doActivity(state, 'washpanels'));
  const goal = Object.fromEntries(act.goalProgress(state).items.map((i) => [i.label, i]));
  if (d.power.ups && state.upgrades.includes('ats') && state.generator.fuel > 25 && goal['Survived a power cut, in a test']?.have === 0) did(act.doActivity(state, 'powerdrill'));
  if (goal['Can lose a server and carry on']?.have >= 50 && c.spare > 0 && !goal['Survived losing a server, in a test'].have) did(act.doActivity(state, 'nodedrill'));
}

/** Stage 6: two lines, a cabinet, and round the street one stretch at a time. */
function street(state, did) {
  for (const id of ['lease-b', 'lease-a']) if (!state.links.includes(id) && state.money > 1500) did(act.switchLink(state, id));
  for (const id of ['ipv6', 'ispLicence', 'bgp', 'cabheater', 'mole']) if (state.money > upgrades.get(id).money + 300) did(act.upgrade(state, id));
  if (!owned(state, 'streetcab')) firstThatFits(state, ['streetcab'], did);
  const cool = state.neighbours.knock ?? connected(state).find((n) => storySoFar(state, n.id)?.ready) ?? connected(state).filter((n) => n.lit && n.mood < 78).sort((a, b) => b.mood - a.mood)[0];
  if (cool && state.sanity > 40 && !whyNotVisit(state, cool.id)) did(visit(state, cool.id));
  if (state.neighbours.offer) did(answerFavour(state, true));
  const [next] = nextStretches(state);
  if (next && state.money > 700) did(digStretch(state, next));
  if (!state.active.length && !drillStatus(state, 'line').passed) did(act.doActivity(state, 'linedrill'));
}

const owned = (state, id) => state.hw.some((x) => x.id === id) || state.parcels.some((p) => p.id === id);

function firstThatFits(state, ids, did) {
  // One order for more room at a time.
  if (state.parcels.some((p) => p.kind === 'hw' && ids.includes(p.id))) return;
  for (const id of ids) {
    const why = act.whyNotOrder(state, id);
    if (why?.includes('port')) { did(act.order(state, state.stage >= 4 ? 'switch24' : state.stage === 3 ? 'switch16' : 'switch5')); return; }
    if (why === null && state.money > hardware.get(id).price + 10) { did(act.order(state, id)); return; }
  }
}
