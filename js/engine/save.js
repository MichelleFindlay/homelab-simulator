// Turning a run into text and back. Imported files are checked field by field.
import { LOST_IN, SPONSORS } from '../data/drivers.js';
import { driverOf } from './driver.js';
import { FITTINGS, MATERIALS, PRINTS } from '../data/printer.js';
import { materialOf, printOf } from './printer.js';
import { HOLDERS, POWERLESS, READERS, newAccess } from './access.js';
import { MODES as AIR } from './climate.js';
import { incidents, jobs, hardware, services, upgrades, links, lastStage, activities } from './content.js';
import { CHOICES, ENDINGS } from '../data/endings.js';
import { BALANCE } from '../data/balance.js';
import { tidyShelf } from './parcels.js';
import { MINIMUMS, READY } from './car.js';
import { CIRCUITS, LINKS, PARTS, RULES } from '../data/car.js';
import { HOUSEHOLD } from '../data/household.js';
import { WINDOWS } from './changes.js';
import { FRONTS } from './security.js';
import { AUTOMATIONS } from '../data/automation.js';
import { ACHIEVEMENTS } from '../data/achievements.js';
import { JOBS } from '../data/acts.js';
import { smartThings } from './smart.js';
import { CHANNELS, ODD, VILLAGE } from '../data/air.js';
import { standbyOf } from './standby.js';
import { takesFibre } from './fibre.js';
import { WEATHER } from './weather.js';
import { friendOf } from './friends.js';
import { cleanName, slugOf } from './names.js';
import { LEVELS } from './alerts.js';
import { makerOf } from './cloud.js';
import { feudOf } from './feuds.js';
import { STORIES } from './receipts.js';
import { FOBS, DESKTOP, TEMPTATIONS, TOOLS } from '../data/fiddler.js';
import { PLACES_TO_BE } from '../data/cat.js';
import { TONES } from '../data/narrator.js';
import { STREET } from './finales.js';
import { ISP_MAX_HOMES } from '../data/isp.js';
import { STUDY_QUEUE } from '../data/learning.js';
import { TEMPER } from '../data/neighbours.js';
import { MILESTONES } from '../data/milestones.js';
import { neighbourOf } from './neighbours.js';
import { STORY } from '../data/stories.js';
import { favourOf, storyOf } from './stories.js';
import { knowsSoon, lessonHours } from './study.js';
import { STRETCHES } from '../data/ring.js';
import { ATTIC_ACTIONS_PER_VISIT, ATTIC_CABLE_STEPS, ATTIC_UPGRADES } from '../data/attic.js';
import { GAME_ID, SAVE_VERSION, newGame } from './state.js';

export const exportSave = (state) => JSON.stringify(state);

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const num = (v, fallback) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
const numOrNull = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const list = (v) => (Array.isArray(v) ? v : []);
const numberMap = (v) => Object.fromEntries(Object.entries(isObject(v) ? v : {}).filter(([, n]) => Number.isFinite(n)));
const numbersLike = (v, shape) => Object.fromEntries(Object.entries(shape).map(([k, d]) => [k, num(v?.[k], d)]));

const named = (v) => { const name = typeof v?.name === 'string' ? cleanName(v.name) : ''; return name && slugOf(name) ? { name } : {}; };
const whole = (v, max = 1e9) => Math.min(max, Math.max(0, Math.floor(num(v, 0))));
const range = (v, lo, hi, d) => Math.min(hi, Math.max(lo, num(v, d)));

/** Returns a clean state, or throws an Error with a message fit to show the player. */
export function importSave(text) {
  let raw;
  try { raw = JSON.parse(text); } catch { throw new Error('That is not a save file. It is not even JSON.'); }
  if (!isObject(raw) || raw.game !== GAME_ID) throw new Error('That file is not a Home Lab Simulator save.');
  if (raw.version !== SAVE_VERSION) throw new Error(`That save is version ${raw.version}. This game reads version ${SAVE_VERSION}.`);

  const s = newGame(raw.seed, { character: raw.character, player: typeof raw.player === 'string' ? raw.player : '', run: typeof raw.run === 'string' ? raw.run.slice(0, 60) : '', mode: raw.mode });
  const meter = (key) => Math.min(100, Math.max(0, num(raw[key], s[key])));
  for (const key of ['rng', 'hour', 'money', 'rep', 'nextUid', 'nextIncidentAt', 'powerOutUntil', 'nextJobAt']) s[key] = num(raw[key], s[key]);
  for (const key of ['sanity', 'approval', 'chaos']) s[key] = meter(key);
  s.rng >>>= 0;
  s.hour = Math.max(0, Math.floor(s.hour));
  s.stage = Math.min(lastStage, Math.max(1, Math.floor(num(raw.stage, 1))));
  s.stageHours = list(raw.stageHours).filter(Number.isFinite);
  s.negativeSince = numOrNull(raw.negativeSince);

  const seenUids = new Set();
  s.hw = list(raw.hw)
    .filter((h) => isObject(h) && hardware.has(h.id) && Number.isInteger(h.uid) && !seenUids.has(h.uid) && seenUids.add(h.uid))
    .map((h) => ({ uid: h.uid, id: h.id, status: ['ok', 'degraded', 'failed'].includes(h.status) ? h.status : 'ok', wear: num(h.wear, 0), ...named(h), ...(h.inside === true && hardware.get(h.id).spot === 'house' ? { inside: true } : {}), ...(numOrNull(h.hitAt) !== null ? { hitAt: h.hitAt } : {}), dust: Math.min(1, Math.max(0, num(h.dust, 0))),
      ...(hardware.get(h.id).ups ? { charge: Math.min(1, Math.max(0, num(h.charge, 1))), dud: h.dud === true } : {}) }));
  const isHost = (uid) => s.hw.some((h) => h.uid === uid && hardware.get(h.id).cpu);
  const isDisk = (uid) => s.hw.some((h) => h.uid === uid && hardware.get(h.id).gb);
  s.services = {};
  for (const [id, v] of Object.entries(isObject(raw.services) ? raw.services : {})) {
    if (!services.has(id) || !isObject(v) || !isHost(v.host) || !isDisk(v.vol)) continue;
    s.services[id] = {
      host: v.host, vol: v.vol, busyUntil: num(v.busyUntil, 0),
      busyWhy: ['install', 'move', 'rebuild', 'failover'].includes(v.busyWhy) ? v.busyWhy : null,
      downUntil: num(v.downUntil, 0), copy: v.copy !== v.vol && isDisk(v.copy) ? v.copy : null,
    };
    if (!s.services[id].busyWhy) s.services[id].busyUntil = Math.min(s.services[id].busyUntil, s.hour);
  }
  s.upgrades = [...new Set(list(raw.upgrades).filter((id) => upgrades.has(id)))];
  s.links = [...new Set(list(raw.links).filter((id) => links.has(id)))].slice(0, 2);
  if (!s.links.length) s.links = ['copper'];
  s.flags = numberMap(raw.flags);
  s.routesOut = numberMap(raw.routesOut);
  s.activityAt = Object.fromEntries(Object.entries(numberMap(raw.activityAt)).filter(([id]) => activities.has(id) || id === 'holiday' || id.startsWith('talk-')));
  s.backup = { good: raw.backup?.good === true, testedAt: numOrNull(raw.backup?.testedAt) };
  s.upsTestedAt = numOrNull(raw.upsTestedAt);
  s.seen = {};
  for (const [id, v] of Object.entries(isObject(raw.seen) ? raw.seen : {})) {
    if (incidents.has(id)) s.seen[id] = numbersLike(v, { count: 0, last: 0 });
  }
  s.active = list(raw.active).filter((i) => {
    const def = isObject(i) && incidents.get(i.id);
    if (!def || !Number.isInteger(i.uid)) return false;
    if (!def.target) return true;
    return def.target.service ? i.target in s.services : s.hw.some((h) => h.uid === i.target);
  }).map((i) => ({
    uid: i.uid, id: i.id, target: incidents.get(i.id).target ? i.target : null,
    targetName: typeof i.targetName === 'string' ? i.targetName : null,
    at: num(i.at, s.hour), deadline: num(i.deadline, s.hour + 72), fixUntil: numOrNull(i.fixUntil), unclear: i.unclear === true,
    ...(i.buried === true && i.fixUntil == null ? { buried: true } : {}), ...(['old', 'genius'].includes(i.tip) ? { tip: i.tip } : {}), ...(whole(i.asked) ? { asked: whole(i.asked, 9) } : {}), ...(driverOf.has(i.driver) ? { driver: i.driver } : {}), ...(i.helped === true ? { helped: true } : {}), ...(i.excused === true ? { excused: true } : {}),
  }));
  const shelves = { hw: hardware, upgrade: upgrades, job: jobs, cardboard: { has: (id) => id === 'flat' } };
  const hands = new Set();
  const free = (by) => !hands.has(by) && Boolean(hands.add(by));
  const holder = (p) => (typeof p.by === 'string' ? p.by.slice(0, 80) : '');
  s.parcels = list(raw.parcels).filter((p) => isObject(p) && Object.hasOwn(shelves, p.kind) && shelves[p.kind].has(p.id) && Number.isInteger(p.uid)
    && !seenUids.has(p.uid) && seenUids.add(p.uid) && !(p.kind === 'upgrade' && s.upgrades.includes(p.id)))
    .map((p) => ({
      uid: p.uid, kind: p.kind, id: p.id,
      where: ['transit', 'drive', 'garage', 'shelf', ...(p.kind === 'job' ? ['bench'] : [])].includes(p.where) || (p.where === 'carried' && free(holder(p))) ? p.where : 'drive',
      at: num(p.at, s.hour + 48), x: num(p.x, 0), z: num(p.z, 0), ready: p.kind === 'job' && p.ready === true,
      ...(p.kind === 'cardboard' ? { n: Math.min(BALANCE.cardboard.hands, Math.max(1, Math.floor(num(p.n, 1)))) } : {}),
      ...(p.where === 'carried' && holder(p) ? { by: holder(p) } : {}),
      ...(p.kind === 'hw' && isObject(p.used) ? { used: { wear: range(p.used.wear, 0, 1.5, 0), ...named(p.used) } } : {}),
      ...(p.where === 'shelf' && Number.isInteger(p.slot) ? { slot: p.slot } : {}),
    }));
  tidyShelf(s);
  s.cardboard = Math.max(0, Math.floor(num(raw.cardboard, 0)));
  s.recycling = numbersLike(raw.recycling, s.recycling);
  s.meterRead = numbersLike(raw.meterRead, s.meterRead);
  s.generator = { ...numbersLike(raw.generator, { fuel: 0, ranAt: 0 }), on: raw.generator?.on === true, auto: raw.generator?.auto === true };
  const hours = (v, max) => (Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : null);
  s.time = { fix: hours(raw.time?.fix, BALANCE.time.lock) ?? 0, held: hours(raw.time?.held, BALANCE.time.holdSurveyed), survey: hours(raw.time?.survey, BALANCE.time.survey), asked: whole(raw.time?.asked, 1e15) };
  const { standby, radio, fibre, poe, mesh } = raw;
  s.standby = { off: [...new Set(list(standby?.off))].filter(standbyOf), used: range(standby?.used, 0, 9999, 0), on: standbyOf(standby?.on) ? standby.on : null, hours: whole(standby?.hours) };
  s.radio = {
    tune: s.radio.tune.map((usual, i) => (Object.hasOwn(CHANNELS, list(radio?.tune)[i] ?? '') ? radio.tune[i] : usual)), feed: radio?.feed === true, spotted: whole(radio?.spotted),
    photos: list(radio?.photos).filter((p) => isObject(p) && Number.isFinite(p.hour) && Object.hasOwn(WEATHER, p.weather)).slice(0, BALANCE.radio.photos).map((p) => ({ hour: p.hour, weather: p.weather })), sky: num(radio?.sky, 0),
    odd: ODD.map((x) => x.id).filter((id) => list(radio?.odd).includes(id)),
  };
  s.fibre = { uids: [...new Set(list(fibre?.uids))].filter((uid) => s.hw.some((h) => h.uid === uid && takesFibre(h))).slice(0, BALANCE.fibre.ports), plugs: whole(fibre?.plugs, 999), wasted: whole(fibre?.wasted, 99999) };
  s.poe = { off: [...new Set(list(poe?.off))].filter((uid) => s.hw.some((h) => h.uid === uid && hardware.get(h.id).poeW)) };
  const villager = (id) => VILLAGE.some((x) => x.id === id);
  s.mesh = {
    who: Object.fromEntries(VILLAGE.map(({ id }) => { const w = numbersLike(mesh?.who?.[id], s.mesh.who[id]); return [id, { ...w, warm: range(w.warm, 0, BALANCE.mesh.mostWarm, 0), helped: whole(w.helped) }]; })),
    msgs: list(mesh?.msgs).filter((m) => isObject(m) && Number.isFinite(m.hour) && typeof m.text === 'string' && (m.from === '' || villager(m.from))).slice(-40).map((m) => ({ hour: m.hour, from: m.from, text: m.text.slice(0, 200) })),
    due: list(mesh?.due).filter((x) => isObject(x) && Number.isFinite(x.at) && villager(x.from) && ['hi', 'help'].includes(x.kind)).slice(0, 8).map((x) => ({ at: x.at, from: x.from, kind: x.kind })),
    nextAt: num(mesh?.nextAt, 0), dark: mesh?.dark === true,
  };
  s.nodes = [...new Set(list(raw.nodes))].filter(isHost);
  s.pool = { disks: [...new Set(list(raw.pool?.disks))].filter(isDisk), gather: raw.pool?.gather === true };
  s.drills = { power: numOrNull(raw.drills?.power), node: numOrNull(raw.drills?.node), line: numOrNull(raw.drills?.line) };
  const { drill } = raw;
  s.drill = isObject(drill) && (drill.kind === 'power' || drill.kind === 'line' || (drill.kind === 'node' && isHost(drill.uid))) ? { kind: drill.kind, uid: drill.kind === 'node' ? drill.uid : null, from: num(drill.from, s.hour), until: num(drill.until, s.hour), down: list(drill.down).filter((id) => services.has(id)) } : null;
  s.people = numbersLike(raw.people, s.people);
  for (const id of Object.keys(s.people)) s.people[id] = Math.min(100, Math.max(0, s.people[id]));
  for (const key of ['debt', 'patch', 'kettle']) s[key] = meter(key);
  s.window = Object.hasOwn(WINDOWS, raw.window) ? raw.window : 'day';
  s.changes = list(raw.changes).filter((c) => isObject(c) && upgrades.has(c.id) && !s.upgrades.includes(c.id) && Object.hasOwn(WINDOWS, c.window)).map((c) => ({ id: c.id, at: num(c.at, s.hour + 1), window: c.window }));
  s.drawer = { ...numbersLike(raw.drawer, { at: 0, draws: 0, found: 0 }), part: raw.drawer?.part === true };
  s.front = Object.hasOwn(FRONTS, raw.front) ? raw.front : 'open';
  const flags = (v, known) => Object.fromEntries(Object.entries(isObject(v) ? v : {}).filter(([id]) => known.has(id)).map(([id, on]) => [id, on === true]));
  s.auto = flags(raw.auto, new Set(AUTOMATIONS.map((a) => a.id)));
  s.smart = flags(raw.smart, smartThings);
  s.chores = Object.fromEntries(Object.entries(numberMap(raw.chores)).filter(([id]) => JOBS.has(id) && s.smart[id] === true));
  // Older saves left these running for ever.
  for (const id of JOBS.keys()) if (s.smart[id] && !(id in s.chores)) s.smart[id] = false;
  s.friends = Object.fromEntries(Object.entries(isObject(raw.friends) ? raw.friends : {}).filter(([id, f]) => friendOf(id) && isObject(f)).map(([id, f]) => [id, { on: f.on === true, callAt: num(f.callAt, s.hour + 240), calls: Math.max(0, Math.floor(num(f.calls, 0))) }]));
  s.calls = list(raw.calls).filter((c) => isObject(c) && friendOf(c.friend) && Number.isInteger(c.uid)).slice(0, 4).map((c) => ({ uid: c.uid, friend: c.friend, n: Math.max(0, Math.floor(num(c.n, 0))), until: num(c.until, s.hour + 48) }));
  s.medals = Object.fromEntries(Object.entries(numberMap(raw.medals)).filter(([id]) => ACHIEVEMENTS.some((a) => a.id === id)));
  s.lastJob = jobs.has(raw.lastJob) ? raw.lastJob : null;
  s.doorOpen = raw.doorOpen === true;
  s.gardenDoor = raw.gardenDoor === true;
  for (const id of Object.keys(s.doors)) if (typeof raw.doors?.[id] === 'boolean') s.doors[id] = raw.doors[id];
  later(s, raw, seenUids);
  s.nextUid = Math.max(s.nextUid, 1 + Math.max(0, ...s.hw.map((h) => h.uid), ...s.parcels.map((p) => p.uid), ...s.active.map((i) => i.uid), ...list(raw.calls).map((c) => num(c?.uid, 0)), ...[...s.pile, ...s.auction.lots, ...s.auction.won, ...s.temps, ...s.receipts, ...s.attic.stash].map((x) => x.uid)));

  const day = (v) => numbersLike(v, { up: 0, total: 0 });
  s.uptimeDays = list(raw.uptimeDays).slice(-29).map(day);
  s.today = day(raw.today);
  s.ledger = numbersLike(raw.ledger, s.ledger);
  s.stats = numbersLike(raw.stats, s.stats);
  const entries = (v, max) => list(v).filter((e) => isObject(e) && typeof e.text === 'string')
    .slice(-max).map((e) => ({ hour: num(e.hour, 0), kind: ['info', 'good', 'warn', 'bad'].includes(e.kind) ? e.kind : 'info', text: e.text.slice(0, 500), ...(e.tone > 0 && e.tone < TONES.length && Number.isInteger(e.tone) ? { tone: e.tone } : {}) }));
  s.log = entries(raw.log, 250);
  s.timeline = entries(raw.timeline, 80);
  // Before 1.5.3 the heated bed was paid for, and never seen again. Anybody with the receipt gets their bed.
  if ([...s.log, ...s.timeline].some((x) => x.text.includes('The cat has a heated bed now'))) s.flags['cat-bed'] ??= s.hour;
  s.pendingChoice = Object.hasOwn(CHOICES, raw.pendingChoice) ? raw.pendingChoice : null;
  s.ending = isObject(raw.ending) && Object.hasOwn(ENDINGS, raw.ending.id) ? { id: raw.ending.id, hour: num(raw.ending.hour, s.hour) } : null;
  return s;
}

/** The parts of a run that arrived in later versions. A save from before them has none, and gets the usual start. */
function later(s, raw, seenUids) {
  const mine = (v) => isObject(v) && hardware.has(v.id) && Number.isInteger(v.uid) && !seenUids.has(v.uid) && Boolean(seenUids.add(v.uid));
  const kit = (v) => ({ uid: v.uid, id: v.id, wear: range(v.wear, 0, 1.5, 0) });
  const a = raw.alerts;
  s.alerts = { level: Object.hasOwn(LEVELS, a?.level) ? a.level : 'all', rules: a?.rules === true, unread: range(a?.unread, 0, 999, 0), total: Math.max(0, num(a?.total, 0)), gone: list(a?.gone).filter(Number.isInteger).slice(-60) };
  s.pile = list(raw.pile).filter(mine).slice(0, 60).map((p) => ({ ...kit(p), at: num(p.at, s.hour), listed: numOrNull(p.listed), ...named(p) }));
  s.auction = {
    lots: list(raw.auction?.lots).filter(mine).slice(0, 6).map((l) => ({ ...kit(l), says: whole(l.says, 2), seller: whole(l.seller, 99), limit: num(l.limit, 50), bid: Math.max(1, num(l.bid, 5)), top: typeof l.top === 'string' ? l.top.slice(0, 30) : '', ends: num(l.ends, s.hour + 24) })),
    won: list(raw.auction?.won).filter(mine).slice(0, 30).map((w) => ({ ...kit(w), price: Math.max(0, num(w.price, 0)), by: num(w.by, s.hour + 240), park: whole(w.park, 3), ...(w.late === true ? { late: true } : {}) })),
    nextAt: num(raw.auction?.nextAt, 0),
  };
  s.cloud = Object.fromEntries(Object.entries(isObject(raw.cloud) ? raw.cloud : {}).filter(([id, m]) => s.smart[id] !== undefined && makerOf(m)));
  s.feuds = Object.fromEntries(Object.entries(isObject(raw.feuds) ? raw.feuds : {}).filter(([id, f]) => feudOf(id) && isObject(f)).map(([id, f]) => [id, { at: num(f.at, s.hour), settled: f.settled === true }]));
  s.temps = list(raw.temps).filter((t) => isObject(t) && incidents.has(t.id) && Number.isInteger(t.uid)).slice(-40).map((t) => ({ uid: t.uid, id: t.id, at: num(t.at, s.hour), ...(typeof t.on === 'string' ? { on: t.on.slice(0, 60) } : {}) }));
  s.receipts = list(raw.receipts).filter((r) => isObject(r) && hardware.has(r.id) && Number.isInteger(r.uid)).slice(-12)
    .map((r) => ({ uid: r.uid, id: r.id, price: Math.max(0, num(r.price, 0)), at: num(r.at, s.hour), story: Object.hasOwn(STORIES, r.story) ? r.story : null, ...(Object.hasOwn(STORIES, r.story) ? { told: num(r.told, s.hour) } : {}) }));
  const { access, climate } = raw;
  const usual = newAccess();
  s.access = {
    cards: isObject(access?.cards) ? Object.fromEntries(HOLDERS.filter((x) => access.cards[x.id] === true).map((x) => [x.id, true])) : usual.cards,
    autoShut: access?.autoShut !== false, fail: Object.hasOwn(POWERLESS, access?.fail) ? access.fail : 'open', opened: num(access?.opened, s.hour),
    log: list(access?.log).filter((x) => isObject(x) && Object.hasOwn(READERS, x.door) && typeof x.who === 'string' && typeof x.says === 'string').slice(-20).map((x) => ({ hour: num(x.hour, s.hour), who: x.who.slice(0, 30), door: x.door, ok: x.ok === true, says: x.says.slice(0, 90) })),
  };
  s.climate = { mode: Object.hasOwn(AIR, climate?.mode) ? climate.mode : 'out', target: range(climate?.target, BALANCE.climate.lowest, BALANCE.climate.highest, 24) };
  s.joys = { day: num(raw.joys?.day, -1), n: whole(raw.joys?.n, 99) };
  s.cat = { on: s.hw.some((h) => h.uid === raw.cat?.on) ? raw.cat.on : null, spot: Object.hasOwn(PLACES_TO_BE, raw.cat?.spot) ? raw.cat.spot : 'sofa', until: num(raw.cat?.until, s.hour), rules: whole(raw.cat?.rules, 99) };
  const f = raw.fiddler;
  const known = (v) => isObject(v) && TEMPTATIONS.some((t) => t.id === v.id);
  s.fiddler = {
    xp: Math.max(0, num(f?.xp, 0)), mood: range(f?.mood, 0, 100, 70), petAt: num(f?.petAt, 0), used: Object.fromEntries(Object.entries(numberMap(f?.used)).filter(([id]) => TOOLS.some((t) => t.id === id))),
    fobs: whole(f?.fobs, FOBS.length), desk: whole(f?.desk, DESKTOP.length), tempt: known(f?.tempt) ? { id: f.tempt.id, until: num(f.tempt.until, s.hour + 72) } : null,
    nextTempt: num(f?.nextTempt, 0), awkward: list(f?.awkward).filter(known).slice(0, 6).map((x) => ({ id: x.id, at: num(x.at, s.hour + 24) })),
  };
  const dr = isObject(raw.driver) ? raw.driver : null;
  if (dr) {
    const count = numberMap(dr.have);
    s.driver = {
      hands: driverOf.has(dr.hands) ? dr.hands : null, have: Object.fromEntries([...driverOf.keys()].filter((id) => count[id] > 0).map((id) => [id, whole(count[id], 30)])),
      lost: list(dr.lost).filter((x) => isObject(x) && driverOf.has(x.id)).slice(-BALANCE.driver.mostLost).map((x) => ({ id: x.id, at: num(x.at, 0), where: x.where === 'in the attic' || LOST_IN.includes(x.where) ? x.where : LOST_IN[0] })),
      drops: whole(dr.drops), found: whole(dr.found), ceilings: whole(dr.ceilings), hoard: whole(dr.hoard, 2),
      segue: SPONSORS.some((x) => x.id === dr.segue?.id) ? { id: dr.segue.id, until: num(dr.segue.until, s.hour) } : null, segueAt: num(dr.segueAt, 0),
    };
  }
  const pr = isObject(raw.printer) ? raw.printer : null;
  if (pr) {
    const { job } = pr;
    const real = isObject(job) && (job.id === 'level' || (printOf.has(job.id) && materialOf.has(job.mat)));
    const from = (v) => (['dave', 'buy', 'self'].includes(v) ? v : null);
    s.printer = {
      job: real ? { id: job.id, mat: job.id === 'level' ? null : job.mat, at: Math.min(s.hour, num(job.at, s.hour)), until: range(job.until, s.hour, s.hour + 48, s.hour + 1), odds: range(job.odds, 0, 1, 0.5), watch: job.watch === true } : null,
      fil: Object.fromEntries(MATERIALS.map((m) => [m.id, range(pr.fil?.[m.id], 0, 9999, 0)])),
      parts: list(pr.parts).filter((x, i, all) => isObject(x) && PRINTS.some((p) => p.id === x.id && p.effects) && all.findIndex((y) => y?.id === x.id) === i && (x.bought === true || materialOf.has(x.mat)))
        .map((x) => ({ id: x.id, mat: x.bought === true ? null : x.mat, quality: range(x.quality, 0.1, 1, 0.5), heat: range(x.heat, 0, 200, 50), at: num(x.at, s.hour), bought: x.bought === true })),
      fitted: FITTINGS.map((x) => x.id).filter((id) => list(pr.fitted).includes(id)),
      cal: range(pr.cal, 0, 1, 0.5), wear: range(pr.wear, 0, 1, 0), scrap: range(pr.scrap, 0, 1e6, 0), done: whole(pr.done), failed: whole(pr.failed), art: pr.art === true,
      gear: whole(pr.gear, 2), from: from(pr.from), gearAt: numOrNull(pr.gearAt), giftAt: numOrNull(pr.giftAt),
    };
    if (!s.printer.from) s.printer.gearAt = null;
  }
  const v = isObject(raw.car) ? raw.car : null;
  if (v) {
    const ids = (order, had) => order.map((x) => x.id).filter((id) => list(had).includes(id));
    const fitted = ids(PARTS, v.fitted);
    const link = LINKS.some((x) => x.id === v.link) ? v.link : null;
    const gone = isObject(v.trip) && HOUSEHOLD.some((p) => p.id === v.trip.who) && typeof v.trip.why === 'string';
    s.car = {
      kwh: range(v.kwh, 0, BALANCE.car.kwh, BALANCE.car.start),
      trip: gone ? { who: v.trip.who, why: v.trip.why.slice(0, 200), until: range(v.trip.until, s.hour, s.hour + 48, s.hour + 1), kwh: range(v.trip.kwh, 0, BALANCE.car.kwh, 0) } : null,
      fitted, booked: Object.fromEntries(Object.entries(numberMap(v.booked)).filter(([id]) => PARTS.some((x) => x.id === id) && !fitted.includes(id))),
      permit: ['asked', 'yes'].includes(v.permit) ? v.permit : 'no', permitAt: v.permit === 'asked' ? num(v.permitAt, s.hour + 24) : null,
      link, linkAt: link ? numOrNull(v.linkAt) : null, cloudOut: num(v.cloudOut, 0),
      min: MINIMUMS.includes(v.min) ? v.min : 40, ready: READY.includes(v.ready) ? v.ready : 7, keep: ids(CIRCUITS, v.keep), rules: ids(RULES, v.rules),
      first: ['charge', 'give'].includes(v.first) ? v.first : null, hand: ['charge', 'give'].includes(v.hand) ? v.hand : null, handDark: v.handDark === true,
      updateUntil: Math.min(s.hour + 48, num(v.updateUntil, 0)), loops: whole(v.loops), loopedAt: numOrNull(v.loopedAt), carried: whole(v.carried),
      saved: Math.max(0, num(v.saved, 0)), spent: Math.max(0, num(v.spent, 0)), lost: Math.max(0, num(v.lost, 0)),
    };
  }
  s.street = { open: raw.street?.open === true, homes: whole(raw.street?.homes, STREET) };
  s.isp = {
    customers: whole(raw.isp?.customers, ISP_MAX_HOMES),
    request: raw.isp?.request === true,
    nextRequestAt: Math.max(0, num(raw.isp?.nextRequestAt, 0)),
  };
  const stretch = (n) => Number.isInteger(n) && n >= 1 && n <= STRETCHES;
  // Only a trench with no gaps in it counts, dug from one end or the other.
  const dug = [];
  for (const n of list(raw.ring?.dug)) if (stretch(n) && !dug.includes(n) && (n === 1 || n === STRETCHES || dug.includes(n - 1) || dug.includes(n + 1))) dug.push(n);
  s.ring = {
    dug,
    dig: stretch(raw.ring?.dig?.n) && !dug.includes(raw.ring.dig.n) ? { n: raw.ring.dig.n, until: Math.min(s.hour + 48, num(raw.ring.dig.until, s.hour)) } : null,
    cuts: Object.fromEntries(Object.entries(numberMap(raw.ring?.cuts)).filter(([n]) => dug.includes(Number(n)))),
  };
  const lesson = Object.hasOwn(raw.study ?? {}, 'id') ? upgrades.get(raw.study.id) : null;
  s.study = lesson?.subject && !s.upgrades.includes(lesson.id) ? { id: lesson.id, until: Math.min(s.hour + lessonHours(lesson), num(raw.study.until, s.hour)) } : null;
  s.studyNext = [];
  if (s.study) for (const id of list(raw.studyNext)) {
    const def = upgrades.get(id);
    if (def?.subject && s.studyNext.length < STUDY_QUEUE && !s.upgrades.includes(id) && !knowsSoon(s, id) && (!def.after || s.upgrades.includes(def.after) || knowsSoon(s, def.after))) s.studyNext.push(id);
  }
  const n = raw.neighbours;
  s.neighbours = {
    mood: Object.fromEntries(Object.entries(numberMap(n?.mood)).filter(([id]) => neighbourOf.has(id)).map(([id, m]) => [id, range(m, 0, 100, 50)])),
    dark: list(n?.dark).filter((id) => neighbourOf.has(id)).slice(0, neighbourOf.size),
    knock: neighbourOf.has(n?.knock?.id) ? { id: n.knock.id, until: Math.min(s.hour + TEMPER.patience, num(n.knock.until, s.hour)) } : null,
    nextAt: Math.min(s.hour + TEMPER.between * 2, Math.max(0, num(n?.nextAt, 0))), visitAt: Math.min(s.hour + TEMPER.visitEvery, Math.max(0, num(n?.visitAt, 0))),
    stories: Object.fromEntries(Object.entries(isObject(n?.stories) ? n.stories : {}).filter(([id, v]) => storyOf.has(id) && isObject(v)).map(([id, v]) => [id, { told: whole(v.told, storyOf.get(id).parts.length), next: Math.min(s.hour + STORY.again, Math.max(0, num(v.next, 0))) }])),
    offer: null, favour: null,
  };
  const { neighbours } = s;
  if (favourOf(n?.favour?.id) && neighbours.stories[n.favour.id]) neighbours.favour = { id: n.favour.id, until: Math.min(s.hour + favourOf(n.favour.id).hours, num(n.favour.until, s.hour)) };
  if (favourOf(n?.offer) && neighbours.stories[n.offer] && !neighbours.favour) neighbours.offer = n.offer;
  s.milestones = Object.fromEntries(Object.entries(numberMap(raw.milestones)).filter(([id]) => MILESTONES.some((m) => m.id === id)));
  // A run from before there were milestones starts collecting them at the stage it is in.
  s.milestoneFrom = isObject(raw.milestones) ? whole(raw.milestoneFrom, lastStage) || 1 : s.stage;
  const r = raw.record;
  const outage = (v) => (isObject(v) ? { hours: whole(v.hours), most: whole(v.most, services.size), why: incidents.has(v.why) ? v.why : null } : null);
  s.record = {
    up: whole(r?.up), total: whole(r?.total), out: outage(r?.out), worst: isObject(r?.worst) ? { ...outage(r.worst), at: num(r.worst.at, 0) } : null,
    blame: list(r?.blame).filter((x) => isObject(x) && typeof x.name === 'string' && x.n >= 1 && (Number.isInteger(x.who) || typeof x.who === 'string')).slice(0, 160).map((x) => ({ who: typeof x.who === 'string' ? x.who.slice(0, 60) : x.who, name: x.name.slice(0, 60), n: whole(x.n, 9999) })),
    cause: incidents.has(r?.cause) ? r.cause : null, trent: range(r?.trent, 0, 1e9, 0),
  };
  s.declined = Object.fromEntries(Object.entries(numberMap(raw.declined)).filter(([id]) => Object.hasOwn(CHOICES, id)));
  s.heir = whole(raw.heir, 999);
  const attic = raw.attic;
  s.attic = {
    active: attic?.active === true && s.stage >= 3 && whole(attic.actionsLeft, ATTIC_ACTIONS_PER_VISIT) > 0,
    actionsLeft: whole(attic?.actionsLeft, ATTIC_ACTIONS_PER_VISIT),
    visits: whole(attic?.visits),
    cableStage: whole(attic?.cableStage, ATTIC_CABLE_STEPS.length),
    clues: whole(attic?.clues),
    junk: whole(attic?.junk),
    wasps: attic?.wasps === true,
    radioSignal: whole(attic?.radioSignal, 2),
    upgrades: [...new Set(list(attic?.upgrades).filter((id) => ATTIC_UPGRADES.some((item) => item.id === id)))],
    stash: list(attic?.stash).filter((item) => isObject(item) && hardware.has(item.id) && Number.isInteger(item.uid)
      && !seenUids.has(item.uid) && seenUids.add(item.uid)).slice(0, 5)
      .map((item) => ({ uid: item.uid, id: item.id, wear: range(item.wear, 0, 1.5, 0.35), at: num(item.at, s.hour) })),
  };
  if (!s.attic.active) s.attic.actionsLeft = 0;
}
