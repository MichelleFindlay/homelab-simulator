// Tests for the rules added later: names, alerts, the pile, auctions, the cloud, feuds, the garden, holidays, temporary fixes,
// desperate measures, the bank statement, inheriting, the cat, the Fiddler Nil and the endings nobody mentions.
import { readFileSync } from 'node:fs';
import { newGame, addHardware, log } from '../js/engine/state.js';
import { tick } from '../js/engine/sim.js';
import { derive } from '../js/engine/derive.js';
import * as act from '../js/engine/actions.js';
import { exportSave, importSave } from '../js/engine/save.js';
import { eligible, fixCost, maybeStartIncident, startIncident, visible } from '../js/engine/incidents.js';
import { hardware, incidents, nameOf } from '../js/engine/content.js';
import { OPS, perform } from '../js/engine/ops.js';
import { rename, slugOf } from '../js/engine/names.js';
import { alertLines, alertsPerDay, buryChance, chase, setLevel, triage } from '../js/engine/alerts.js';
import { FREE, askingPrice, listForSale, pilePoints, reuse, runPile } from '../js/engine/pile.js';
import { bid, collect, nextBid, runAuctions, whyNotBid } from '../js/engine/auctions.js';
import { cloudPrice, endOf, isDead, sellerFor } from '../js/engine/cloud.js';
import { convert, rescue, smartThings, unsmart, whyNotConvert, whySilent } from '../js/engine/smart.js';
import { flick } from '../js/engine/scenes.js';
import { feuding, paused, runFeuds, settle, whyNotSettle } from '../js/engine/feuds.js';
import { goAway, whyNotHoliday } from '../js/engine/away.js';
import { YEAR, isLoadBearing, undo } from '../js/engine/temporary.js';
import { climbOut, dig, holePot, runAssistant, search, thump, trueAccuracy } from '../js/engine/desperate.js';
import { explain, receipt, runReceipts, untold } from '../js/engine/receipts.js';
import { estate } from '../js/engine/legacy.js';
import { catHost, denyCat, runCat, shoo } from '../js/engine/cat.js';
import { fiddle, isSulking, levelOf, pet, runFiddler, tempt, whyNotFiddle } from '../js/engine/fiddler.js';
import { STREET, canLoop, runFinales, runStreet, shareWifi } from '../js/engine/finales.js';
import { addPack, removePack } from '../js/engine/packs.js';
import { scoreOf } from '../js/engine/score.js';
import { excuse } from '../js/excuses.js';
import { narrate } from '../js/ui/format.js';
import { MODES } from '../js/data/modes.js';
import { TONES } from '../js/data/narrator.js';
import { DESKTOP } from '../js/data/fiddler.js';
import { FEUDS } from '../js/data/feuds.js';
import { MAKERS } from '../js/data/makers.js';
import { CHOICES, ENDINGS } from '../js/data/endings.js';
import { newSession, runLine } from '../js/engine/terminal.js';

const assert = (ok, message = 'expected true') => { if (!ok) throw new Error(message); };
const equal = (a, b, message = '') => { const [x, y] = [JSON.stringify(a), JSON.stringify(b)]; if (x !== y) throw new Error(`${message} expected ${y?.slice(0, 200)}, got ${x?.slice(0, 200)}`); };
const must = (r) => { assert(r.ok, r.text); return r; };
const refused = (r) => { assert(!r.ok, `should be refused: ${r.text}`); return r; };
function lab(stage = 3, kit = [], seed = 'later') {
  const s = newGame(seed);
  Object.assign(s, { stage, money: 50000, rep: 5000, nextIncidentAt: 1e9, nextJobAt: 1e9 });
  for (const id of kit) addHardware(s, id);
  return s;
}
const run = (s, n) => { for (let i = 0; i < n; i++) tick(s); return s; };
const itemOf = (s, id) => s.hw.find((h) => h.id === id);
const again = (s) => importSave(exportSave(s));
/** Tries a thing under many seeds, and says how often it was true. */
const often = (n, test) => { let yes = 0; for (let i = 0; i < n; i++) if (test(`s${i}`)) yes++; return yes / n; };
const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v);

export const LATER = {
  'names: what you call a server is what everything calls it': () => {
    const s = lab(3, ['minipc', 'usbhdd']);
    const { uid } = itemOf(s, 'minipc');
    must(rename(s, uid, '  Keith <b>  '));
    equal(itemOf(s, 'minipc').name, 'Keith b');
    must(rename(s, uid, 'Keith'));
    refused(rename(s, itemOf(s, 'pi').uid, 'KEITH'));
    refused(rename(s, itemOf(s, 'pi').uid, '!!!'));
    refused(rename(s, itemOf(s, 'pi').uid, 'lab'));
    s.active = []; itemOf(s, 'minipc').status = 'failed';
    const inc = startIncident(s, 'dead-host', uid);
    equal(inc.targetName, 'Keith');
    itemOf(s, 'minipc').status = 'ok';
    const said = runLine(s, derive(s), newSession(), 'ssh keith');
    assert(/Welcome to Keith/.test(JSON.stringify(said)), JSON.stringify(said));
    equal(itemOf(again(s), 'minipc').name, 'Keith');
    must(rename(s, uid, ''));
    equal(nameOf(itemOf(s, 'minipc')), hardware.get('minipc').name);
    equal(slugOf('Do Not Touch!'), 'do-not-touch');
  },
  'alerts: they pile up, bury things, and can be read': () => {
    const s = lab(3, ['minipc', 'tower', 'usbhdd']);
    equal(buryChance(s), 0);
    assert(alertsPerDay(s) > 1);
    s.alerts.unread = 400; s.alerts.total = 400;
    assert(buryChance(s) > 0.7);
    let inc;
    while (!inc?.buried) { s.active = []; s.log = []; inc = startIncident(s, 'heatwave') ?? startIncident(s, 'telly'); }
    equal(visible(s).length, 0);
    equal(s.log.length, 0, 'nothing was said');
    const lines = alertLines(s);
    equal(lines.length, 25, 'a page of them, and the real one');
    equal(new Set(lines.map((l) => l.key)).size, lines.length);
    must(chase(s, lines.find((l) => l.key.startsWith('n')).key));
    equal(s.alerts.unread, 399);
    refused(chase(s, 'n999999'));
    must(chase(s, `i${inc.uid}`));
    equal(visible(s).length, 1);
    inc.buried = true;
    must(triage(s));
    assert(!inc.buried && s.alerts.unread === 0);
    refused(triage(s));
    s.alerts.rules = false; s.rep = 0;
    refused(setLevel(s, 'rules'));
    must(setLevel(s, 'none'));
    equal(buryChance(s), 1);
  },
  'alerts: a buried incident comes out in the end, by telephone': () => {
    const s = lab(3);
    const inc = startIncident(s, 'telly');
    inc.buried = true;
    run(s, 70);
    assert(!inc.buried);
    assert(s.log.some((l) => /Somebody rang/.test(l.text)));
  },
  'pile: retired kit is kept, sold, or used again as it was': () => {
    const s = lab(3, ['minipc', 'switch5']);
    const item = itemOf(s, 'minipc');
    item.wear = 0.4; item.name = 'Beryl';
    must(perform(s, 'retire', [item.uid]));
    equal(s.hw.some((h) => h.id === 'minipc'), false);
    const price = askingPrice(s, s.pile[0]);
    s.hour += 720 * 5;
    assert(askingPrice(s, s.pile[0]) < price, 'it loses value while you think about it');
    equal(pilePoints(s), -0);
    must(reuse(s, item.uid));
    must(act.bringIn(s, item.uid));
    equal([itemOf(s, 'minipc').wear, itemOf(s, 'minipc').name], [0.4, 'Beryl']);
    for (let i = 0; i < FREE + 4; i++) { const h = addHardware(s, 'pi'); must(perform(s, 'retire', [h.uid])); }
    assert(pilePoints(s) < -2);
    const { uid } = s.pile[0];
    must(listForSale(s, uid)); refused(listForSale(s, uid));
    const money = s.money;
    for (let i = 0; i < 1500 && s.pile.some((p) => p.uid === uid); i++) { s.hour++; runPile(s); }
    assert(s.money > money, 'it sold');
    const dead = addHardware(s, 'pi'); dead.status = 'failed';
    refused(perform(s, 'retire', [dead.uid]));
  },
  'auctions: lots come and go, and what you win has to be fetched': () => {
    const s = lab(3);
    for (let i = 0; i < 200; i++) { s.hour++; runAuctions(s); }
    assert(s.auction.lots.length > 0);
    let won = 0;
    for (let i = 0; i < 4000 && won < 3; i++) {
      s.hour++;
      for (const lot of s.auction.lots) if (!whyNotBid(s, lot.uid)) { const now = nextBid(lot); must(bid(s, lot.uid)); equal(lot.bid, now); refused(bid(s, lot.uid)); }
      runAuctions(s);
      won = s.auction.won.length;
    }
    assert(won >= 3, 'won some');
    equal(sorted(again(s).auction), sorted(s.auction));
    for (let i = 0; i < 9 && s.auction.won.length; i++) must(collect(s));
    equal(s.auction.won.length, 0);
    const p = s.parcels.find((x) => x.used);
    equal(p.where, 'drive');
    assert(p.used.wear > 0.05, 'it has had a life');
    s.money = 0;
    for (const lot of s.auction.lots) refused(bid(s, lot.uid));
  },
  'cloud: cheap and easy, until the manufacturer goes': () => {
    const s = lab(3);
    s.hw = s.hw.filter((h) => !hardware.get(h.id).hub);
    const id = 'light-bulb';
    refused(convert(s, id)); // no hub
    const def = smartThings.get(id);
    assert(cloudPrice(def) < def.price);
    must(convert(s, id, 'cloud'));
    refused(convert(s, 'nonsense', 'cloud')); assert(whyNotConvert(s, 'fun-tv', 'magic'));
    must(flick(s, id, derive(s)));
    s.smart[id] = true;
    equal(sorted(again(s).cloud), sorted(s.cloud));
    const end = endOf(s, s.cloud[id]);
    s.hour = end - 1;
    equal(isDead(s, id), false);
    const before = derive(s).smart.points;
    s.hour = end;
    assert(isDead(s, id));
    assert(derive(s).smart.points < before);
    assert(/closed/.test(whySilent(s, derive(s), id)));
    refused(flick(s, id, derive(s)));
    refused(rescue(s, id));
    addHardware(s, 'hagreen'); addHardware(s, 'zbt2');
    must(rescue(s, id));
    assert(!isDead(s, id));
    must(flick(s, id, derive(s)));
    must(unsmart(s, id));
    equal(s.smart[id], undefined);
    s.hour = 24 * 5000;
    equal(sellerFor(s, id), null);
    equal(new Set(MAKERS.map((m) => m.last)).size, MAKERS.length);
  },
  'cloud: the internet going takes it with it, and local things carry on': () => {
    const s = lab(3, ['hagreen']);
    must(convert(s, 'light-strip', 'cloud'));
    must(convert(s, 'light-bulb', 'cloud'));
    s.routesOut['street-duct'] = s.hour + 100;
    const d = derive(s);
    assert(!d.network.up);
    equal(d.smart.lost, 2);
    assert(/online/.test(whySilent(s, d, 'light-bulb')));
  },
  'feuds: two rules meet, and one more rule ends it': () => {
    const s = lab(4, ['hagreen', 'zbt2', 'zbt2']);
    const f = FEUDS[0];
    s.smart[f.a] = true; s.smart[f.b] = true;
    s.hour = 9;
    for (let i = 0; i < 400 && !s.feuds[f.id]; i++) { runFeuds(s); s.hour += 24; }
    equal(feuding(s).map((x) => x.id), [f.id]);
    assert(derive(s).approvalReasons.some(([w]) => w === f.name));
    s.smart[f.a] = false;
    equal([feuding(s).length, paused(s).length], [0, 1]);
    s.smart[f.a] = true;
    for (let i = 0; i < 30 && feuding(s).length; i++) { s.sanity = 80; must(settle(s, f.id)); }
    equal(feuding(s).length, 0);
    assert(whyNotSettle(s, f.id));
    equal(sorted(again(s).feuds), sorted(s.feuds));
  },
  'garden: the shed is only as good as what joins it to the house': () => {
    const s = lab(3, ['shednode']);
    const shed = itemOf(s, 'shednode');
    s.services.blog = { host: shed.uid, vol: shed.uid, busyUntil: 0, busyWhy: null, downUntil: 0, copy: null };
    equal(derive(s).services.blog.reason, 'The shed is not answering');
    const cable = addHardware(s, 'gardencable');
    equal(derive(s).services.blog.status, 'up');
    startIncident(s, 'spade', cable.uid);
    equal(derive(s).garden.link, null);
    equal(derive(s).services.blog.status, 'down');
    addHardware(s, 'gardenradio');
    equal(derive(s).garden.link, 'radio');
    equal(derive(s).services.blog.status, 'up');
    s.active = [];
    startIncident(s, 'shed-nest', shed.uid);
    equal(derive(s).services.blog.status, 'down');
    const hot = derive(s).temp;
    s.hw = s.hw.filter((h) => h !== shed); delete s.services.blog;
    assert(Math.abs(derive(s).temp - hot) < 1e-9, 'its heat stays in the shed');
  },
  'holiday: a week goes by without you, and you hear about it': () => {
    const s = lab(3, ['minipc', 'usbhdd']);
    must(act.deploy(s, 'adblock')); run(s, 40);
    s.sanity = 50;
    const { hour } = s;
    const r = must(goAway(s));
    equal(s.hour, hour + 168);
    assert(s.sanity >= 60);
    assert(r.value.title && r.value.lines.length >= 7);
    assert(whyNotHoliday(s).startsWith('Again'));
    assert(whyNotHoliday(again(s)).startsWith('Again'));
    s.activityAt = {}; s.stage = 1;
    refused(goAway(s));
  },
  'temporary fixes: they age, bear load, and can be undone until then': () => {
    const s = lab(3);
    const inc = startIncident(s, 'telly');
    must(act.decideIncident(s, inc.uid, 'bodge'));
    equal(s.temps.length, 1);
    assert('telly-lie' in s.flags);
    const chaos = s.chaos;
    must(undo(s, inc.uid));
    assert(s.chaos < chaos && !('telly-lie' in s.flags) && !s.temps.length);
    const two = startIncident(s, 'telly');
    must(act.decideIncident(s, two.uid, 'bodge'));
    s.hour = s.temps[0].at + YEAR - 1;
    tick(s);
    assert(isLoadBearing(s, s.temps[0]));
    refused(undo(s, two.uid));
    equal(s.stats.loadBearing, 1);
    equal(again(s).temps, s.temps);
  },
  'forum: a genius is free, 2009 is half price, and three tries is the lot': () => {
    const seen = new Set();
    for (let i = 0; i < 60; i++) {
      const s = lab(3, [], `forum${i}`);
      const inc = startIncident(s, 'telly');
      for (let n = 0; n < 3 && !inc.tip; n++) must(search(s, inc.uid));
      refused(search(s, inc.uid));
      seen.add(inc.tip ?? 'none');
      const def = incidents.get('telly');
      const full = fixCost(s, def);
      equal(fixCost(s, def, inc), inc.tip === 'genius' ? 0 : inc.tip === 'old' ? Math.round(def.fix.cost * 2.4 * 0.5) : full);
    }
    equal([...seen].sort(), ['genius', 'none', 'old']);
  },
  'thumping: works more often than it should, though not twice running': () => {
    const mended = often(300, (seed) => {
      const s = lab(3, ['minipc'], seed);
      const item = itemOf(s, 'minipc');
      item.status = 'failed';
      startIncident(s, 'dead-host', item.uid);
      must(thump(s, item.uid)); refused(thump(s, item.uid));
      if (item.status === 'ok') equal(s.active.length, 0);
      return item.status === 'ok';
    });
    assert(mended > 0.38 && mended < 0.58, `mended ${mended}`);
  },
  'rabbit hole: deeper pays more, and can fall in': () => {
    const s = lab(2, [], 'hole');
    refused(climbOut(s));
    must(dig(s)); equal(s.hole.depth, 1);
    const pot = holePot(s);
    const { rep } = s;
    equal(again(s).hole, s.hole);
    must(climbOut(s)); equal(s.rep, rep + pot);
    refused(dig(s));
    const fell = often(60, (seed) => { const t = lab(2, [], seed); for (let i = 0; i < 9; i++) { t.sanity = 100; dig(t); if (!t.hole.depth) return true; } equal(t.hole.depth, 9); refused(dig(t)); return false; });
    assert(fell > 0.7 && fell < 1, `fell ${fell}`);
  },
  'assistant: certain every time, right some of the time': () => {
    let [right, tried] = [0, 0];
    for (let i = 0; i < 200; i++) {
      const s = lab(3, ['minipc'], `ai${i}`);
      s.services.blog = { host: itemOf(s, 'minipc').uid, vol: itemOf(s, 'minipc').uid, busyUntil: 0, busyWhy: null, downUntil: 0, copy: null };
      s.auto.ai = true;
      const inc = startIncident(s, 'telly');
      s.hour += 5;
      assert(trueAccuracy(s) >= 0.4 && trueAccuracy(s) < 0.87);
      runAssistant(s); runAssistant(s);
      equal(s.stats.aiTried, 1, 'one go each');
      tried++; right += s.stats.aiRight;
      if (!s.stats.aiRight) assert(inc.helped);
    }
    assert(right / tried > 0.5 && right / tried < 0.76, `right ${right / tried}`);
  },
  'bank statement: a story costs less, until the parcel tells another': () => {
    const s = lab(3);
    must(act.order(s, 'tower'));
    equal(untold(s).length, 1);
    const { uid } = s.receipts[0];
    const { approval } = s;
    must(explain(s, uid, 'always'));
    equal(s.approval, approval);
    refused(explain(s, uid, 'sale'));
    Object.assign(s.parcels[0], { where: 'drive', at: 1e9 });
    s.hour = 18;
    for (let i = 0; i < 60 && s.receipts.length; i++) { runReceipts(s); s.hour += 24; }
    equal(s.stats.caught, 1);
    receipt(s, { uid: 900, id: 'tower' }, 5);
    equal(s.receipts.length, 0, 'nobody asks about small things');
    must(act.order(s, 'tower'));
    must(explain(s, s.receipts[0].uid, 'truth'));
    equal(s.receipts.length, 0);
  },
  'new game plus: you inherit the pile, the names and the arrangements': () => {
    const old = lab(4, ['tower', 'minipc', 'usbhdd']);
    must(rename(old, itemOf(old, 'tower').uid, 'Gerald'));
    old.hour = YEAR; old.flags['taped-plug'] = 5; old.flags['bought-cable'] = 7;
    old.temps = [{ uid: 50, id: 'telly', at: 100 }];
    equal(estate(old).flags, ['taped-plug']);
    const s = newGame('heir', { from: old });
    equal(s.heir, 1);
    assert(s.pile.some((p) => p.name === 'Gerald'));
    assert('inherited' in s.flags && 'taped-plug' in s.flags);
    equal(s.temps[0].at, 100 - YEAR);
    equal(newGame('heir', { from: newGame('young') }).heir, 0);
    equal(sorted(again(s)), sorted(s));
    equal(newGame('third', { from: Object.assign(s, { stage: 2 }) }).heir, 2);
  },
  'cat: finds the warm one, eats cables, and cannot be denied': () => {
    const on = often(200, (seed) => { const s = lab(3, ['tower'], seed); s.hour = 100; s.cat.until = 0; runCat(s, derive(s)); const item = catHost(s); if (item) assert(hardware.get(item.id).cpu); return Boolean(item); });
    assert(on > 0.25 && on < 0.75, `on a computer ${on}`);
    const s = lab(3, ['tower']);
    s.cat.on = itemOf(s, 'tower').uid; s.cat.until = 1e9;
    assert(derive(s).sanityReasons.some(([w]) => /cat/.test(w)));
    equal(again(s).cat, s.cat);
    must(shoo(s)); refused(shoo(s));
    for (let i = 0; i < 7; i++) must(denyCat(s));
    equal(s.cat.rules, 7);
    const eaten = (extra) => { const t = lab(3, ['minipc'], 'chew'); t.upgrades.push(...extra); const u = itemOf(t, 'minipc').uid; t.services.blog = { host: u, vol: u, busyUntil: 0, busyWhy: null, downUntil: 0, copy: null }; for (t.hour = 1000; t.hour < 60000; t.hour++) runCat(t, { power: { on: true, devices: [] }, hosts: [] }); return t.stats.chewed; };
    const [bare, bitter] = [eaten([]), eaten(['catsleeves'])];
    assert(bare > 20 && bitter < bare / 2, `${bare} and ${bitter}`);
  },
  'fiddler: a good scan ends what it finds, and explains the rest': () => {
    const s = lab(3);
    refused(fiddle(s, 'subghz', 1));
    s.upgrades.push('fiddler');
    startIncident(s, 'phantom-doorbell'); const other = startIncident(s, 'telly'); other.unclear = true;
    must(fiddle(s, 'subghz', 1));
    equal(s.active.map((i) => i.id), ['telly']);
    equal([other.unclear, s.stats.clues], [false, 1]);
    refused(fiddle(s, 'subghz', 1));
    must(fiddle(s, 'ir', 1));
    equal(s.active.length, 0);
    assert(whyNotFiddle(s, 'nfc'));
    s.drawer.draws = 1;
    must(fiddle(s, 'nfc', 1)); equal(s.fiddler.fobs, 1);
    const pi = itemOf(s, 'pi'); pi.status = 'failed'; startIncident(s, 'dead-host', pi.uid);
    must(fiddle(s, 'gpio', 1));
    equal([pi.status, s.active.length], ['ok', 0]);
    const { approval } = s;
    must(fiddle(s, 'badusb', 0)); assert(s.approval < approval); equal(s.stats.chatted, 1);
    for (let i = 0; i < DESKTOP.length + 1; i++) { s.hour += 20; s.fiddler.mood = 90; must(fiddle(s, 'ble', 1)); }
    equal(s.fiddler.desk, DESKTOP.length);
    refused(fiddle(s, 'laser', 1));
    must(fiddle(lab2(), 'ir', NaN));
    equal(sorted(again(s).fiddler), sorted(s.fiddler));
    function lab2() { const t = lab(3); t.upgrades.push('fiddler'); return t; }
  },
  'fiddler: Nibbles sulks, forgives, grows, and leads you astray': () => {
    const s = lab(3); s.upgrades.push('fiddler');
    for (let i = 0; i < 200; i++) { s.hour++; runFiddler(s); }
    assert(isSulking(s)); refused(fiddle(s, 'ir', 1));
    must(pet(s)); refused(pet(s)); must(fiddle(s, 'ir', 1));
    s.fiddler.xp = 1000; equal(levelOf(s), 10); s.fiddler.xp = 0; equal(levelOf(s), 1);
    for (let i = 0; i < 600 && !s.fiddler.tempt; i++) { s.hour++; runFiddler(s); }
    assert(s.fiddler.tempt);
    must(tempt(s, 'fiddle')); refused(tempt(s, 'fiddle'));
    const { rep } = s;
    for (let i = 0; i < 100; i++) { s.hour++; runFiddler(s); }
    assert(s.rep < rep, 'and then there was the conversation');
    equal(s.fiddler.awkward.length, 0);
  },
  'endings: the quiet ones ask first, take no for an answer, and only ask once': () => {
    for (const [id, c] of Object.entries(CHOICES)) for (const x of c.choices) assert(x.id === 'stay' || ENDINGS[x.id], `${id}: ${x.id}`);
    const s = lab(3);
    s.hour = 12;
    runFinales(s); equal(s.pendingChoice, null);
    s.stats.peakServices = 30;
    runFinales(s); equal(s.pendingChoice, 'enlightenment');
    equal(again(s).pendingChoice, 'enlightenment');
    refused(act.chooseEnding(s, 'sentientMerge'));
    must(act.chooseEnding(s, 'stay'));
    runFinales(s); equal([s.pendingChoice, s.ending], [null, null]);
    delete s.declined.enlightenment; runFinales(s);
    must(act.chooseEnding(s, 'enlightened')); equal(s.ending.id, 'enlightened');
    const t = lab(5);
    refused(shareWifi(lab(3), true)); must(shareWifi(t, true));
    for (t.hour = 19; t.street.homes < STREET && t.hour < 24 * 400; t.hour += 24) runStreet(t, { network: { up: true, congested: false } });
    equal(t.street.homes, STREET);
    t.hour = 12; runFinales(t); equal(t.pendingChoice, 'isp');
    must(act.chooseEnding(t, 'stay')); must(shareWifi(t, false)); equal(t.street.homes, 0);
    const u = lab(5); u.pendingChoice = 'sentience';
    equal(act.choicesFor(u).length, 3); refused(act.chooseEnding(u, 'loop'));
    Object.assign(u.auto, { ai: true, swap: true }); assert(canLoop(u));
    must(act.chooseEnding(u, 'loop')); equal(u.ending.id, 'loop');
  },
  'saves: a run from before all this still loads, and a new one comes back the same': () => {
    const s = lab(4, ['tower', 'usbhdd', 'hagreen']);
    must(act.deploy(s, 'adblock')); run(s, 400);
    equal(sorted(again(s)), sorted(s));
    const old = JSON.parse(exportSave(s));
    for (const k of ['alerts', 'pile', 'auction', 'cloud', 'feuds', 'temps', 'receipts', 'hole', 'cat', 'fiddler', 'street', 'declined', 'heir', 'gardenDoor']) delete old[k];
    const back = importSave(JSON.stringify(old));
    run(back, 200);
    const odd = importSave(JSON.stringify({ ...old, alerts: 7, pile: [{ id: 'tower', uid: 'x' }, null], auction: { lots: [{ id: 'nope', uid: 5 }] }, cloud: { 'fun-tv': 'nobody' }, fiddler: { mood: 'sad', tempt: { id: 'x' } }, cat: { on: 99999 }, heir: -4, street: { homes: 1e9 } }));
    equal([odd.pile, odd.auction.lots, odd.cloud, odd.fiddler.tempt, odd.cat.on, odd.heir, odd.street.homes], [[], [], {}, null, null, 0, STREET]);
    run(odd, 100);
  },
  'modes: the hobby is gentler, and DNS is DNS': () => {
    const { every } = Object.fromEntries(MODES.map((m) => [m.id, m])).dns; assert(every < 1);
    const cost = (mode) => fixCost(newGame('m', { mode }), incidents.get('telly'));
    assert(cost('hobby') < cost('users') && cost('users') < cost('dns'));
    equal(newGame('m', { mode: 'impossible' }).mode, 'users');
    const s = lab(3); s.stats.fix = 100;
    const usual = scoreOf(s); s.mode = 'dns'; assert(scoreOf(s) > usual); equal(again(s).mode, 'dns');
    const dns = (mode) => often(150, (seed) => { const t = newGame(seed, { mode }); t.stage = 2; t.hour = 1000; t.nextIncidentAt = 0; t.services.dns = t.services.adblock = { host: 1, vol: 2, busyUntil: 0, busyWhy: null, downUntil: 0, copy: null }; maybeStartIncident(t, derive(t)); return t.active[0]?.id === 'it-was-dns'; });
    assert(dns('dns') > dns('users') * 2);
  },
  'narrator: the log keeps its head until the Chaos does not': () => {
    const s = lab(2); s.log = [];
    s.chaos = 5; log(s, 'info', 'a'); s.chaos = 95; log(s, 'info', 'b');
    equal(s.log.map((e) => e.tone), [undefined, 4]);
    equal(narrate(s.log[0]).aside, '');
    assert(TONES[4].asides.includes(narrate(s.log[1]).aside));
    equal(narrate(s.log[1]), narrate(again(s).log[1]), 'and it does not change its story');
  },
  'packs: a good one works, survives a save and a journey, and comes out again': () => {
    const s = lab(3, ['minipc', 'usbhdd']);
    const u = itemOf(s, 'minipc').uid;
    s.services.blog = { host: u, vol: u, busyUntil: 0, busyWhy: null, downUntil: 0, copy: null };
    must(addPack(s, readFileSync(new URL('../packs/example.json', import.meta.url), 'utf8')));
    refused(addPack(s, readFileSync(new URL('../packs/example.json', import.meta.url), 'utf8')));
    const id = `${s.packs[0].key}/uncle-tidied`;
    s.hour = 1000;
    assert(eligible(s, derive(s)).some((d) => d.id === id));
    assert(!eligible(lab(3, ['minipc']), derive(lab(3, ['minipc']))).some((d) => d.pack), 'only in a lab that has it');
    const inc = startIncident(s, id, 'blog');
    equal(again(s).active.length, 1);
    equal(sorted(again(s).packs), sorted(s.packs));
    must(act.decideIncident(s, inc.uid, 'bodge'));
    assert(`${s.packs[0].key}:colours` in s.flags);
    s.hour += 200;
    assert(eligible(s, derive(s)).some((d) => d.id.endsWith('uncle-returns')), 'the bodge comes back');
    equal(alertLines(s).length >= 0, true);
    must(removePack(s, s.packs[0].key));
    assert(!eligible(s, derive(s)).some((d) => d.pack) && !s.temps.length);
  },
  'packs: a bad one is refused, and says where': () => {
    const good = () => JSON.parse(readFileSync(new URL('../packs/example.json', import.meta.url), 'utf8'));
    const bad = (change, words) => { const p = good(); change(p, p.incidents[0]); const s = lab(3); const before = JSON.stringify(s); const r = refused(addPack(s, JSON.stringify(p))); assert(words.test(r.text), `${words}: ${r.text}`); equal(JSON.stringify(s), before); };
    refused(addPack(lab(3), 'hello')); refused(addPack(lab(3), '[]')); refused(addPack(lab(3), 'x'.repeat(50000)));
    bad((p, i) => { i.fix.effects = { money: 1e9 }; }, /money.*from/);
    bad((p, i) => { i.bodge.effects = { __proto__: null, kettle: 5, chaos: 2 }; }, /kettle/);
    bad((p, i) => { i.bodge.effects.chaos = 0; }, /chaos/);
    bad((p, i) => { i.when = { constructor: 1 }; }, /condition/);
    bad((p, i) => { i.target = { service: 'nope' }; }, /target/);
    bad((p, i) => { i.ignore.outcomes[0].p = 0.1; }, /add up/);
    bad((p, i) => { i.title = 'x'.repeat(500); }, /title/);
    bad((p) => { p.incidents[1].id = p.incidents[0].id; }, /twice/);
    bad((p) => { p.incidents[1].when.flag = 'other'; }, /flag/);
    bad((p, i) => { i.desc = 7; }, /desc/);
  },
  'excuses: live ones when asked, built-in ones whenever that fails': async () => {
    const reply = (body, ok = true) => async () => ({ ok, json: async () => body });
    equal((await excuse(true, reply({ reason: 'A goose.' }))), { text: 'A goose.', live: true });
    for (const get of [reply({}, true), reply({ reason: 'x' }, false), reply({ reason: 7 }), async () => { throw new Error('offline'); }]) equal((await excuse(true, get)).live, false);
    let asked = 0; await excuse(false, async () => { asked++; }); equal(asked, 0, 'nothing is sent unless it is on');
    equal((await excuse(true, reply({ reason: 'x'.repeat(999) }))).text.length, 240);
    const s = lab(2); const inc = startIncident(s, 'telly');
    must(perform(s, 'giveExcuse', [inc.uid])); refused(perform(s, 'giveExcuse', [inc.uid]));
  },
  'smart home kit: over the workbench, or indoors, as you like': () => {
    const s = lab(3);
    for (const indoors of [false, true]) {
      s.parcels.push({ uid: s.nextUid++, kind: 'hw', id: indoors ? 'zbt2' : 'hagreen', where: 'garage', at: 0, x: 0, z: 0, ready: false });
      must(perform(s, 'pickUp', [s.parcels[0].uid])); must(perform(s, 'fit', [indoors]));
      equal(Boolean(s.hw.at(-1).inside), indoors);
    }
    equal(again(s).hw.map((h) => h.inside), s.hw.map((h) => h.inside));
  },
  'ops: everything new can be asked for from another computer, and nonsense is refused': () => {
    for (const name of ['rename', 'chase', 'triage', 'setLevel', 'listForSale', 'reuse', 'tip', 'retire', 'bid', 'collect', 'rescue', 'unsmart', 'settle', 'goAway', 'undo', 'search', 'thump', 'giveExcuse', 'dig', 'climbOut', 'explain', 'shoo', 'denyCat', 'fiddle', 'pet', 'tempt', 'shareWifi', 'setGardenDoor']) {
      assert(OPS[name], name);
      if (name === 'goAway') continue;
      for (const args of [[], ['nonsense'], [-1, 'x'], [null, null]]) { const r = perform(lab(3), name, args); assert(typeof r.ok === 'boolean' && typeof r.text === 'string', `${name} ${JSON.stringify(args)}`); }
    }
  },
};
