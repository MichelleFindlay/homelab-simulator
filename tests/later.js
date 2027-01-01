// Tests for the rules added later: names, alerts, the pile, auctions, the cloud, feuds, the garden, holidays, temporary fixes,
// desperate measures, the bank statement, inheriting, the cat, the Fiddler Nil and the endings nobody mentions.
import { createMessages, since } from '../js/ui/messages.js';
import { FEELINGS, createRumble } from '../js/ui/rumble.js';
import { showKeys } from '../js/ui/hud.js';
import { PLACES } from '../js/data/smart.js';
import { jobTarget } from '../js/ui/places.js';
import { newGame, addHardware, log } from '../js/engine/state.js';
import { tick } from '../js/engine/sim.js';
import { derive } from '../js/engine/derive.js';
import * as act from '../js/engine/actions.js';
import { exportSave, importSave } from '../js/engine/save.js';
import { decide, eligible, fixCost, maybeStartIncident, progressIncidents, startIncident, visible } from '../js/engine/incidents.js';
import { hardware, incidents, nameOf, services } from '../js/engine/content.js';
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
import { runAssistant, search, thump, trueAccuracy } from '../js/engine/desperate.js';
import { explain, receipt, runReceipts, untold } from '../js/engine/receipts.js';
import { estate } from '../js/engine/legacy.js';
import { catHost, denyCat, inBed, runCat, shoo } from '../js/engine/cat.js';
import { fiddle, isSulking, levelOf, pet, runFiddler, tempt, whyNotFiddle } from '../js/engine/fiddler.js';
import { STREET, canLoop, runFinales, runStreet, shareWifi } from '../js/engine/finales.js';
import { scoreOf } from '../js/engine/score.js';
import { excuse } from '../js/excuses.js';
import { EXCUSES } from '../js/data/excuses.js';
import { narrate } from '../js/ui/format.js';
import { MODES } from '../js/data/modes.js';
import { TONES } from '../js/data/narrator.js';
import { DESKTOP } from '../js/data/fiddler.js';
import { FEUDS } from '../js/data/feuds.js';
import { MAKERS } from '../js/data/makers.js';
import { CHOICES, ENDINGS } from '../js/data/endings.js';
import { DRIVERS, LOST_IN, SPONSORS } from '../js/data/drivers.js';
import { buyDriver, driverNow, dropChance, fixedWith, holdDriver, newDriver, runDriver, segueNow, skipSegue, useDriver } from '../js/engine/driver.js';
import { roomFor } from '../js/engine/migrate.js';
import { hostsFor } from '../js/engine/services.js';
import { FITTINGS, MATERIALS, NEVER, PRINTS } from '../js/data/printer.js';
import { askGear, buyPart, buySpool, fitPrinter, levelPrinter, makeArt, oddsFor, partOf, printerNoise, riskFor, runPrinter, startPrint, stopPrint, whyNotPrint } from '../js/engine/printer.js';
import { GADGETS, noiseOf, noisy } from '../js/noises.js';
import { ACTS } from '../js/data/acts.js';
import { enterAttic, visitHoard } from '../js/engine/attic.js';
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
/** A lab with a printer, plenty of string, and nothing else going on. */
const printing = () => { const s = lab(3, [], 'spaghetti'); s.upgrades.push('printer'); for (const id of Object.keys(s.printer.fil)) s.printer.fil[id] = 5000; s.printer.cal = 1; return s; };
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
    const id = 'light-strip';
    assert(!smartThings.has('light-bulb'), 'the ceiling light has been removed');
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
    must(convert(s, 'light-dimmer', 'cloud'));
    s.routesOut['street-duct'] = s.hour + 100;
    const d = derive(s);
    assert(!d.network.up);
    equal(d.smart.lost, 2);
    assert(/online/.test(whySilent(s, d, 'light-strip')));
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
  'cat: with a warm bed of its own it uses it, and leaves the computers alone': () => {
    const beds = { box: (s) => s.upgrades.push('catbox'), incident: (s) => { startIncident(s, 'cat'); decide(s, s.active[0], 'fix', derive(s)); s.hour += 4; progressIncidents(s, derive(s)); } };
    for (const [name, give] of Object.entries(beds)) {
      const s = lab(3, ['tower'], `bed-${name}`);
      s.money = 500; s.hour = 100; s.cat.on = itemOf(s, 'tower').uid; s.cat.until = 1e9;
      give(s);
      runCat(s, derive(s));
      assert(inBed(s), `${name}: straight in`);
      assert(derive(s).sanityReasons.some(([w]) => /asleep/.test(w)));
      let asleep = 0;
      const d = derive(s);
      for (let i = 0; i < 3000; i++) { s.hour++; runCat(s, d); equal(s.cat.on, null); asleep += inBed(s); }
      assert(asleep > 1900, `${name}: in bed ${asleep} hours of 3000`);
      assert(!eligible(s, derive(s)).some((x) => ['cat', 'cat-keyboard', 'ladder'].includes(x.id)));
      equal(again(s).cat, s.cat);
      equal(inBed(again(s)), inBed(s));
    }
  },
  'cat: a bed bought before beds were kept is in the garage when you load': () => {
    const s = lab(3, ['tower'], 'old-bed');
    s.hour = 100; s.cat.on = itemOf(s, 'tower').uid; s.cat.until = 1e9;
    assert(!('cat-bed' in again(s).flags));
    s.timeline.push({ hour: 90, kind: 'good', text: 'Fixed. The cat has a heated bed now. The cat is asleep in the box it came in.' });
    const t = again(s);
    runCat(t, derive(t));
    assert(inBed(t));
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
  'driver: five tiers, quicker each time, likelier to go over expensive kit': () => {
    const tiers = DRIVERS.filter((x) => x.tier).sort((a, b) => a.tier - b.tier);
    equal(tiers.map((x) => x.name), ['Butter Knife', 'Flat-Pack Freebie', 'The Good One', 'Segue Driver', 'Limited Edition']);
    tiers.slice(1).forEach((x, i) => assert(x.speed > tiers[i].speed && x.price > tiers[i].price, x.name));
    for (const x of DRIVERS) assert(dropChance(x, 0) > 0 && dropChance(x, 300) > dropChance(x, 0) && dropChance(x, 5000) > dropChance(x, 300), x.name);
    const s = lab(5);
    const slow = derive(s).mods.fixTimeMul;
    must(buyDriver(s, 'limited'));
    assert(derive(s).mods.fixTimeMul < slow, 'a better one is quicker'); equal(driverNow(s).id, 'limited');
    equal(DRIVERS.filter((x) => x.sanity).map((x) => [x.id, x.sanity]), [['segue', 1]]);
    refused(buyDriver(lab(1), 'segue')); refused(holdDriver(s, 'segue')); must(holdDriver(s, 'butter')); equal(driverNow(s).id, 'butter');
  },
  'driver: a Fix with the Segue Driver gives back one Sanity, once it has worked': () => {
    const gain = (id) => {
      const s = lab(4); must(buyDriver(s, id)); s.sanity = 50;
      startIncident(s, 'it-was-dns', null); const inc = s.active[0];
      must(act.decideIncident(s, inc.uid, 'fix')); equal([s.sanity, inc.driver], [50, id]); equal(again(s).active[0].driver, id);
      s.hour = inc.fixUntil; progressIncidents(s, derive(s)); equal(s.active.length, 0);
      return s.sanity;
    };
    equal(gain('segue') - gain('good'), 1);
  },
  'driver: losing one falls back to the Mini, and buying any replacement brings one back': () => {
    const s = lab(4); must(buyDriver(s, 'mini')); must(buyDriver(s, 'segue'));
    const lose = () => { const id = driverNow(s).id; for (let i = 0; i < 5000; i++) if (useDriver(s, { value: 9999 }).text) return id; throw new Error('never dropped'); };
    equal(lose(), 'segue'); equal(driverNow(s).id, 'mini'); equal(s.driver.lost.length, 1);
    must(buyDriver(s, 'segue')); equal([s.driver.lost.length, s.driver.have.segue, s.driver.found], [0, 2, 1]);
    lose(); must(buyDriver(s, 'freebie')); equal([s.driver.lost.length, s.driver.found], [0, 2]);
    for (let i = 0; i < 40 && driverNow(s); i++) lose();
    equal(driverNow(s), null); equal(useDriver(s), { id: null, text: '' }); equal(derive(s).mods.fixTimeMul, derive(lab(4)).mods.fixTimeMul);
    equal(sorted(again(s)), sorted(s));
  },
  'driver: the attic ceiling only suffers where there is no floor': () => {
    const drop = (boarded) => { let holes = 0; let lost = 0; for (let i = 0; i < 300; i++) { const s = lab(3); s.rng = i * 7919; if (boarded) s.attic.upgrades.push('boarding'); const was = s.approval; if (useDriver(s, { value: 9999, attic: true }).text) { lost++; holes += s.driver.ceilings; assert(s.driver.ceilings ? s.approval < was : s.approval === was); equal(s.driver.lost[0].where, 'in the attic'); } } assert(lost > 10); return holes; };
    assert(drop(false) > 0); equal(drop(true), 0);
  },
  'driver: a sponsor is rare, stops for anything urgent, and can always be skipped': () => {
    const s = lab(5); must(buyDriver(s, 'segue')); let said = 0;
    for (let i = 0; i < 2000; i++) { s.hour++; fixedWith(s, 'segue'); if (s.driver.segue) { said++; assert(segueNow(s)); must(skipSegue(s)); equal(s.driver.segue, null); } }
    assert(said > 0 && said <= 2000 / 240 + 1, `${said} in 2000 fixes`); refused(skipSegue(s));
    s.driver.segue = { id: SPONSORS[0].id, until: s.hour + 9 }; equal(again(s).driver.segue, s.driver.segue);
    startIncident(s, 'it-was-dns', null); equal(segueNow(s), null); runDriver(s); equal(s.driver.segue, null);
    s.driver.segueAt = 0; for (let i = 0; i < 500; i++) fixedWith(s, 'segue'); equal(s.driver.segue, null);
    must(act.decideIncident(s, s.active[0].uid, 'bodge'));
    fixedWith(s, 'good'); fixedWith(s, undefined); equal(s.driver.segue, null);
  },
  'driver: five back finds the Something Else, and an ending that asks first': () => {
    const s = lab(3); refused(visitHoard(s));
    for (let i = 0; i < 5; i++) { equal(s.driver.hoard, 0); s.driver.lost.push({ id: 'good', at: 0, where: 'in the attic' }); must(buyDriver(s, 'good')); s.driver.have = { good: 1 }; }
    equal([s.driver.found, s.driver.hoard], [5, 1]);
    s.hour = 12; runFinales(s); equal(s.pendingChoice, null);
    must(enterAttic(s)); s.driver.lost.push({ id: 'freebie', at: 0, where: 'in the attic' }); must(visitHoard(s));
    equal([s.driver.hoard, s.driver.lost.length, s.driver.have.freebie], [2, 0, 1]); refused(visitHoard(s));
    runFinales(s); equal(s.pendingChoice, 'hoard'); must(act.chooseEnding(s, 'stay')); runFinales(s); equal(s.pendingChoice, null);
    delete s.declined.hoard; runFinales(s); must(act.chooseEnding(s, 'hoard')); equal(s.ending.id, 'hoard'); assert(ENDINGS.hoard.secret);
  },
  'driver: an old save gets a butter knife, and nonsense gets nothing': () => {
    const old = JSON.parse(exportSave(lab(3))); delete old.driver;
    equal(importSave(JSON.stringify(old)).driver, newDriver());
    const odd = importSave(JSON.stringify({ ...old, driver: { hands: 'laser', have: { laser: 2, good: -1, mini: 1e9 }, lost: [{ id: 'x' }, 4, { id: 'good', where: '<b>' }], hoard: 9, segue: { id: 'real' } } })).driver;
    equal([odd.hands, odd.have, odd.lost.length, odd.hoard, odd.segue], [null, { mini: 30 }, 1, 2, null]); equal(odd.lost[0].where, LOST_IN[0]);
  },
  'saves: a run from before all this still loads, and a new one comes back the same': () => {
    const s = lab(4, ['tower', 'usbhdd', 'hagreen']);
    must(act.deploy(s, 'adblock')); run(s, 400);
    equal(sorted(again(s)), sorted(s));
    const old = JSON.parse(exportSave(s));
    for (const k of ['alerts', 'pile', 'auction', 'cloud', 'feuds', 'temps', 'receipts', 'cat', 'fiddler', 'street', 'declined', 'heir', 'gardenDoor']) delete old[k];
    const back = importSave(JSON.stringify(old));
    run(back, 200);
    const odd = importSave(JSON.stringify({ ...old, alerts: 7, pile: [{ id: 'tower', uid: 'x' }, null], auction: { lots: [{ id: 'nope', uid: 5 }] }, cloud: { 'fun-tv': 'nobody' }, fiddler: { mood: 'sad', tempt: { id: 'x' } }, cat: { on: 99999 }, heir: -4, street: { homes: 1e9 } }));
    equal([odd.pile, odd.auction.lots, odd.cloud, odd.fiddler.tempt, odd.cat.on, odd.heir, odd.street.homes], [[], [], {}, null, null, 0, STREET]);
    const legacy = importSave(JSON.stringify({ ...old, packs: [{ key: 'legacy', source: '{}' }], active: [{ uid: 90000, id: 'legacy/uncle-tidied', at: 1, deadline: 9 }] }));
    assert(!Object.hasOwn(legacy, 'packs'), 'old pack data is ignored');
    equal(legacy.active, [], 'incidents from removed packs are discarded');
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
  'excuses: a different one each time, and only one for each thing that breaks': () => {
    let before = excuse(() => 0);
    for (let i = 0; i < 50; i++) { const now = excuse(() => 0); assert(EXCUSES.includes(now) && now !== before); before = now; }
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
  'gpu: an install makes room for itself, and two GPU servers can hold everything that wants one': () => {
    const s = lab(4);
    s.hw = []; s.services = {}; s.nodes = [];
    const [gpu, big] = [addHardware(s, 'gpu4u'), addHardware(s, 'r1u')];
    addHardware(s, 'r2u');
    const put = (id, host) => { s.services[id] = { host: host.uid, vol: host.uid, busyUntil: 0, busyWhy: 'install', downUntil: 0, copy: null }; };
    s.services = {};
    let used = 0;
    for (const def of [...services.values()].filter((x) => !x.gpu && x.ram > 0 && x.id !== 'cluster').sort((a, b) => b.ram - a.ram)) if (used + def.ram <= 126) { put(def.id, gpu); used += def.ram; }
    const render = services.get('render');
    assert(used > hardware.get('gpu4u').ram - render.ram, `only ${used} GB in use`);
    equal(hostsFor(s, render).length, 0);
    const room = roomFor(s, render);
    equal([room.uid, Object.values(room.plan).some((x) => x === gpu.uid)], [gpu.uid, false]);
    put('cluster', big);
    s.money = 1e6;
    must(act.deploy(s, 'render'));
    equal(s.services.render.host, gpu.uid);
    for (const item of s.hw) assert(derive(s).hosts.find((h) => h.item.uid === item.uid).ram <= hardware.get(item.id).ram, item.id);
    const wants = [...services.values()].filter((x) => x.gpu);
    assert(wants.reduce((n, x) => n + x.ram, 0) <= hardware.get('gpu4u').ram * hardware.get('gpu4u').max * 0.8);
    assert(wants.reduce((n, x) => n + x.cpu, 0) <= hardware.get('gpu4u').cpu * hardware.get('gpu4u').max);
  },
  'printer: it is there from stage 2, with eight prints, and every upgrade does something': () => {
    const s = lab(2);
    assert(!act.whyNotUpgrade(s, 'printer'), act.whyNotUpgrade(s, 'printer'));
    refused(startPrint(s, derive(s), 'clip', 'basic', false));
    equal([PRINTS.length, FITTINGS.filter((x) => x.kind === 'upgrade').length, [...incidents.keys()].filter((id) => id.startsWith('printer-')).length], [8, 4, 3]);
    const p = printing();
    const odds = () => oddsFor(p, derive(p), 'duct', 'tough').odds;
    p.printer.cal = 0.5;
    for (const id of ['probe', 'bed', 'dryer', 'enclosure']) { p.doorOpen = true; const was = odds(); must(fitPrinter(p, id)); assert(odds() > was, id); refused(fitPrinter(p, id)); }
  },
  'printer: the odds are the sum of their causes, and get worse for the right reasons': () => {
    const s = printing(); const d = derive(s);
    const { odds, causes } = oddsFor(s, d, 'filter', 'tough');
    assert(Math.abs(odds - causes.reduce((n, [, x]) => n + x, 0)) < 0.02);
    const with_ = (climate, temp) => oddsFor(s, { ...d, temp, climate: { ...d.climate, ...climate } }, 'filter', 'tough').odds;
    assert(with_({ humidity: 90 }, 20) < with_({ humidity: 45 }, 20)); assert(with_({ humidity: 45 }, 4) < with_({ humidity: 45 }, 20));
    s.printer.wear = 0.8; assert(oddsFor(s, d, 'filter', 'tough').odds < odds); s.printer.wear = 0;
    s.printer.cal = 0.2; assert(oddsFor(s, d, 'filter', 'tough').odds < odds);
  },
  'printer: a job takes hours, power, filament and quiet, and the clock carries on': () => {
    const s = printing(); const before = derive(s);
    must(startPrint(s, before, 'clip', 'basic', true));
    equal(s.printer.fil.basic, 4980);
    const d = derive(s);
    assert(d.power.load > before.power.load && d.noise > before.noise && printerNoise(s) > 0);
    refused(startPrint(s, d, 'clip', 'basic', true));
    run(s, 1); equal(s.printer.job.id, 'clip'); equal(again(s).printer, s.printer);
    run(s, 1); equal([s.printer.job, s.printer.done + s.printer.failed], [null, 1]);
    must(startPrint(s, derive(s), 'duct', 'basic', false)); run(s, 2); must(stopPrint(s)); assert(s.printer.scrap > 0);
  },
  'printer: parts have a quality and a heat they can take, and basic goes soft in the hot air': () => {
    const s = printing(); const make = (id, mat) => { for (let i = 0; i < 40 && !partOf(s, id); i++) { s.active = []; s.printer.cal = 1; s.printer.wear = 0; s.printer.fil[mat] = 5000; must(startPrint(s, derive(s), id, mat, true)); run(s, 14); } return partOf(s, id); };
    const duct = make('duct', 'basic');
    assert(duct.quality > 0.1 && duct.quality <= 1 && duct.heat < 60); assert(derive(s).mods.heatMul < 1);
    const lasts = (part) => { const t = printing(); t.printer.parts = [part]; let n = 0; const d = { ...derive(t), temp: 34 }; for (let i = 0; i < 60 && t.printer.parts.length; i++, n++) { t.hour = 24 * (i + 1); t.active = []; perform(t, 'nothing'); runPrinter(t, d); } return n; };
    const part = (heat, bought = false) => ({ id: 'duct', mat: bought ? null : 'basic', quality: 0.9, heat, at: 0, bought });
    assert(lasts(part(52)) < 40); equal([lasts(part(140, true))], [60]);
    s.printer.parts = []; must(buyPart(s, 'duct')); equal(partOf(s, 'duct').quality, 1); refused(buyPart(s, 'duct')); refused(buyPart(s, 'dragon'));
  },
  'printer: heatproof needs an enclosure, an enclosure needs air, and some things are never printed': () => {
    const s = printing(); const why = (id, mat) => whyNotPrint(s, derive(s), id, mat);
    s.printer.fil.heatproof = 5000;
    assert(why('duct', 'heatproof').includes('Enclosure'));
    must(fitPrinter(s, 'enclosure')); s.doorOpen = false;
    assert(why('duct', 'heatproof').includes('fumes')); s.doorOpen = true; equal(why('duct', 'heatproof'), null);
    for (const x of NEVER) for (const m of MATERIALS) { assert(why(x.id, m.id).startsWith('No.')); refused(perform(s, 'startPrint', [x.id, m.id, true])); }
  },
  'printer: leaving it alone is a risk, which watching removes and safety kit cuts': () => {
    const risk = (fit) => { const s = printing(); s.printer.fitted = fit; return riskFor(s, 'tough', 10); };
    assert(risk([]) > risk(['alarm']) && risk(['alarm']) > risk(['cutoff']) && risk(['cutoff']) > risk(['alarm', 'cutoff']));
    const fires = (watch, fit) => { let n = 0; for (let i = 0; i < 1500; i++) { const s = printing(); s.rng = i * 7919; s.printer.fitted = fit; s.printer.job = { id: 'dragon', mat: 'tough', at: 0, until: 1e6, odds: 1, watch }; const d = still.d ??= derive(s); for (let h = 0; h < 12 && s.printer.job; h++) { s.hour++; runPrinter(s, d); } if (s.active.some((x) => x.id === 'printer-smoke')) n++; } return n; };
    const still = {};
    equal(fires(true, []), 0); assert(fires(false, []) > 5); equal(fires(false, ['cutoff']), 0);
  },
  'printer: scrap becomes art, once, and the gear can be mended three ways': () => {
    const s = printing(); refused(makeArt(s)); s.printer.scrap = 620; must(makeArt(s)); equal([s.printer.scrap, s.printer.art], [120, true]); s.printer.scrap = 900; refused(makeArt(s));
    const cracked = () => { const t = printing(); t.printer.done = 5; run(t, 1); equal(t.printer.gear, 1); return t; };
    refused(askGear(s, 'dave'));
    const [a, b, c] = [cracked(), cracked(), cracked()];
    must(askGear(a, 'dave')); refused(askGear(a, 'buy')); run(a, 24); equal([a.printer.gear, a.printer.from], [2, 'dave']);
    must(askGear(b, 'buy')); equal(again(b).printer, b.printer); run(b, 60); equal(b.printer.gear, 2);
    for (let i = 0; i < 60 && c.printer.gear === 1; i++) { c.active = []; c.printer.cal = 1; must(startPrint(c, derive(c), 'gear', 'tough', true)); run(c, 5); }
    equal([c.printer.gear, c.printer.from], [2, 'self']); assert(c.medals.recursive !== undefined);
  },
  'printer: a part that lets go names itself, and a proper one comes back': () => {
    const s = printing(); const inc = startIncident(s, 'printer-soft'); inc.targetName = 'Fan Duct';
    equal(again(s).active[0].targetName, 'Fan Duct');
    must(perform(s, 'decideIncident', [inc.uid, 'fix'])); run(s, 12);
    equal(partOf(s, 'duct')?.bought, true);
    for (const junk of [null, 7, { job: { id: 'x' }, fil: 'a', parts: [{ id: 'nope' }], gear: 99, cal: -4 }]) { const t = printing(); t.printer = junk; const { printer } = again(t); assert(printer.job === null && printer.cal >= 0 && printer.gear <= 2 && Array.isArray(printer.parts)); }
    for (const name of ['startPrint', 'watchPrint', 'stopPrint', 'levelPrinter', 'newNozzle', 'buySpool', 'buyPart', 'fitPrinter', 'askGear', 'makeArt']) for (const args of [[], ['nonsense'], [null, {}]]) assert(typeof perform(printing(), name, args).ok === 'boolean', name);
    s.printer.fil.tough = 0; must(buySpool(s, 'tough')); equal(s.printer.fil.tough, 1000); s.printer.cal = 0.5; must(levelPrinter(s)); run(s, 3); assert(s.printer.cal > 0.97);
  },
  'noises: every smart thing makes one, and it is really there': () => {
    for (const id of noisy()) assert(ACTS.has(id), id);
    const named = new Set(noisy().map(noiseOf));
    assert(named.size >= 35);
    for (const id of ACTS.keys()) {
      for (const on of [true, false]) { let made = 0; const check = (...a) => { made++; for (const n of a) assert(typeof n === 'string' || (Number.isFinite(n) && n > 0), `${id} ${a}`); }; if (id !== 'sec-garage' && id !== 'sec-doorbell') { GADGETS[noiseOf(id)](1, { tone: check, hiss: check }, on); assert(made > 0, id); } }
    }
    for (const [id, x] of ACTS) if (!x.press && id !== 'sec-garage') assert(noiseOf(id) !== 'ping', `${id} only goes ping`);
  },
  'ops: everything new can be asked for from another computer, and nonsense is refused': () => {
    for (const name of ['rename', 'chase', 'triage', 'setLevel', 'listForSale', 'reuse', 'tip', 'retire', 'bid', 'collect', 'rescue', 'unsmart', 'settle', 'goAway', 'undo', 'search', 'thump', 'giveExcuse', 'explain', 'shoo', 'denyCat', 'fiddle', 'pet', 'tempt', 'shareWifi', 'setGardenDoor']) {
      assert(OPS[name], name);
      if (name === 'goAway') continue;
      for (const args of [[], ['nonsense'], [-1, 'x'], [null, null]]) { const r = perform(lab(3), name, args); assert(typeof r.ok === 'boolean' && typeof r.text === 'string', `${name} ${JSON.stringify(args)}`); }
    }
  },
  'messages: they take turns, bad news goes first, and an answer comes at once': () => {
    let [shown, fire, time] = [[], null, 0];
    const m = createMessages({ show: (text) => shown.push(text), hide: () => shown.push('-'), later: (fn) => { fire = fn; return 1; }, cancel: () => { fire = null; }, clock: () => time });
    m.news('a parcel'); m.news('a repair', 'good'); m.news('a parcel'); m.news('a fire', 'bad'); m.news('a smell', 'warn');
    equal([shown.join(), m.waiting()], ['a parcel', 3]);
    m.reply('You opened the door'); equal(shown.at(-1), 'You opened the door');
    for (let i = 0; i < 5; i++) fire();
    equal(shown.join(), 'a parcel,You opened the door,a parcel,a fire,a smell,a repair,-');
    // The log repeating an answer is an echo. The same thing next week is not.
    m.reply('Fixed: the router'); m.news('Fixed: the router'); equal(m.waiting(), 0); fire(); shown = [];
    time += 60000; m.news('Fixed: the router'); equal(shown.length, 1);
    for (let i = 0; i < 20; i++) m.news(`thing ${i}`); assert(m.waiting() <= 5);
    m.news('the worst', 'bad'); fire(); equal(shown.at(-1), 'the worst');
    m.dismiss(); equal(shown.at(-1), 'the worst'); m.clear(); equal([shown.at(-1), m.waiting()], ['-', 0]);
  },
  'messages: everything in the log since the last look is found': () => {
    const log = [{ hour: 1, text: 'a' }, { hour: 2, text: 'b' }, { hour: 2, text: 'c' }, { hour: 3, text: 'b' }];
    equal(since(log, { hour: 2, text: 'b' }).length, 2); equal(since(log, log.at(-1)), []); equal(since(log, undefined).length, 4);
    equal(since(log, { hour: 0, text: 'trimmed' }), [log.at(-1)]);
  },
  'arrow: it points at the most pressing job, and at where things go': () => {
    const s = lab(3); s.active = []; s.parcels = []; s.services = {};
    equal(jobTarget(s), { kind: 'laptop' }); s.services = lab(3).services; if (!Object.keys(s.services).length) s.services = { adblock: { host: 1, vol: 1 } };
    equal(jobTarget(s), null);
    const box = { uid: 901, kind: 'job', id: 'router', where: 'drive', ready: false, at: 1e9, x: 0, z: 0 };
    s.parcels = [box]; s.doorOpen = false; equal(jobTarget(s), { kind: 'doorbutton' });
    s.doorOpen = true; equal(jobTarget(s), { kind: 'parcel', uid: 901 });
    box.where = 'carried'; equal(jobTarget(s), { kind: 'bench' });
    box.ready = true; equal(jobTarget(s), { kind: 'repairShelf' });
    box.where = 'bench'; equal(jobTarget(s), { kind: 'parcel', uid: 901 });
    Object.assign(box, { where: 'carried', kind: 'cardboard', id: 'flat' }); equal(jobTarget(s), { kind: 'recycling' });
    Object.assign(box, { kind: 'hw', id: 'zbt2', ready: false }); equal(jobTarget(s), { kind: 'homeshelf' });
    s.parcels = [box, { ...box, uid: 902, where: 'drive' }]; box.where = 'shelf'; startIncident(s, 'garage-door'); equal(jobTarget(s), { kind: 'doorbutton', words: 'the garage door button' });
  },
  'rumble: short pulses, scaled, and nothing small interrupts anything big': () => {
    for (const [name, pulses] of Object.entries(FEELINGS)) for (const [after, long, ...motors] of pulses) assert(after + long <= 1000 && motors.every((n) => n >= 0 && n <= 1), name);
    let [time, felt, due, level] = [0, [], [], 0.5];
    const pad = { vibrationActuator: { playEffect: (kind, x) => { felt.push(x); return Promise.reject(new Error('no')); } } };
    let held = pad;
    const rumble = createRumble({ pad: () => held, level: () => level, later: (fn) => due.push(fn), clock: () => time });
    assert(rumble('doorbell')); equal([felt.length, felt[0].strongMagnitude], [1, 0.25]); due.shift()(); equal(felt.length, 2);
    assert(!rumble('touch')); assert(rumble('doorbell')); assert(rumble('dark')); felt = []; due.shift()(); equal(felt.length, 0); // the second ding never comes
    time = 5000; assert(rumble('touch')); level = 0; time = 9000; assert(!rumble('dark'));
    level = 1; held = {}; assert(!rumble('dark')); held = null; assert(!rumble('dark')); assert(!rumble('nonsense'));
  },
  'smart: every room with something in it has a name, and the new sensors take nothing from a finished collection': () => {
    for (const x of smartThings.values()) assert(PLACES[x.place], x.id);
    for (const room of ['bathroom', 'upbath']) for (const kind of [/leak/, /flush/]) assert([...smartThings.values()].some((x) => x.place === room && kind.test(x.id)), `${room} ${kind}`);
    equal([...smartThings.values()].filter((x) => x.id.startsWith('pir-')).map((x) => x.group), ['sensors', 'sensors', 'sensors']);
  },
  'smart: the automatic garage door needs the opener, opens, shuts, and keeps out of the way of trouble': () => {
    const s = lab(3, ['hagreen', 'zwa2']);
    assert(/Opener first/.test(whyNotConvert(s, 'sec-autodoor'))); assert(/Opener first/.test(whyNotConvert(s, 'sec-autodoor', 'cloud')));
    must(convert(s, 'sec-garage')); must(convert(s, 'sec-autodoor')); equal([s.smart['sec-autodoor'], s.doorOpen], [true, false]);
    must(perform(s, 'autoDoor', [true])); equal(s.doorOpen, true); refused(perform(s, 'autoDoor', [true])); must(perform(s, 'autoDoor', [false])); equal(s.doorOpen, false);
    must(perform(s, 'flick', ['sec-autodoor'])); refused(perform(s, 'autoDoor', [true])); must(perform(s, 'flick', ['sec-autodoor']));
    startIncident(s, 'garage-door'); refused(perform(s, 'autoDoor', [true])); s.active = [];
    must(perform(s, 'unsmart', ['sec-garage'])); assert(/needs the Garage Door Opener/.test(whySilent(s, derive(s), 'sec-autodoor'))); refused(perform(s, 'autoDoor', [true]));
  },
  'key hints: they go once you have walked about for a while, unless you say otherwise': () => {
    equal([0, 19, 20, 500].map((walked) => showKeys({ keyHints: 'auto', walked })), [true, true, false, false]);
    equal([showKeys({ keyHints: 'on', walked: 500 }), showKeys({ keyHints: 'off', walked: 0 })], [true, false]);
  },
};
