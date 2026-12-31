// The whole game is one plain object, so saving it is JSON.stringify and nothing more.
import { BALANCE } from '../data/balance.js';
import { hashSeed } from './rng.js';
import { newRing } from './ring.js';
import { newNeighbours } from './neighbours.js';
import { newRecord } from './record.js';
import { MODES, USUAL } from '../data/modes.js';
import { usualDoors } from '../data/doors.js';
import { toneFor } from '../data/narrator.js';
import { characters, hardware } from './content.js';
import { newMoods } from './people.js';
import { newCat } from './cat.js';
import { newTime } from './time.js';
import { newStandby } from './standby.js';
import { newRadio } from './radio.js';
import { newFibre } from './fibre.js';
import { newPoe } from './poe.js';
import { newMesh } from './mesh.js';
import { newAccess } from './access.js';
import { newPool } from './pool.js';
import { newClimate } from './climate.js';
import { newDriver } from './driver.js';
import { newPrinter } from './printer.js';
import { newCar } from './car.js';
import { newFiddler } from './fiddler.js';
import { canInherit, inherit } from './legacy.js';

export const SAVE_VERSION = 1;
export const GAME_ID = 'home-lab-simulator';

/** who: { character, player, run, from }. from: the lab to inherit, for a New Game+. A run with no character has no strengths and no weaknesses. */
export function newGame(seed = 'home-lab-simulator', { character = null, player = '', run = '', from = null, mode = USUAL } = {}) {
  const text = String(seed).slice(0, 40);
  const state = {
    game: GAME_ID, version: SAVE_VERSION, seed: text, rng: hashSeed(text),
    character: characters.has(character) ? character : null, player: String(player).trim().slice(0, 20).trim(), run: run || `seed-${text}`,
    mode: MODES.some((m) => m.id === mode) ? mode : USUAL,
    hour: 0, stage: 1, stageHours: [0],
    money: BALANCE.start.money, rep: BALANCE.start.rep, sanity: BALANCE.start.sanity,
    approval: BALANCE.start.approval, chaos: BALANCE.start.chaos,
    nextUid: 1,
    hw: [], // { uid, id, status: ok | degraded | failed, wear, dust }
    services: {}, // id -> { host, vol, copy, busyUntil, busyWhy, downUntil }
    upgrades: [], links: ['copper'], flags: {}, // flag -> hour it was set
    backup: { good: false, testedAt: null },
    upsTestedAt: null,
    parcels: [], nextJobAt: BALANCE.jobs.firstAfterDays * 24, lastJob: null, // see parcels.js
    people: newMoods(), // how each person in the house is feeling, 0 to 100
    debt: 0, // things changed and not written down, 0 to 100
    window: 'day', changes: [], // when upgrades go in, and the ones booked: { id, at, window }
    drawer: { at: 0, draws: 0, found: 0, part: false },
    front: 'open', patch: 100, kettle: 0, // see security.js
    auto: {}, // automation id -> whether it is on
    friends: {}, calls: [], // friend id -> { on, callAt, calls }, and who is on the phone
    chores: {}, // smart thing id -> the hour it finishes what it is doing
    smart: {}, // smart thing id -> whether it is switched on
    medals: {}, // achievement id -> hour
    generator: { fuel: 0, ranAt: 0, on: false, auto: false },
    pool: newPool(), // see pool.js
    time: newTime(), // see time.js
    standby: newStandby(), radio: newRadio(), fibre: newFibre(), poe: newPoe(), mesh: newMesh(), // each has a file of its own
    nodes: [], // uids of the computers in the cluster
    drill: null, drills: { power: null, node: null, line: null }, // a test under way, and when each kind was last passed
    doorOpen: false, gardenDoor: false, doors: usualDoors(), // doors: the ones between the rooms, true for open
    isp: { customers: 0, request: false, nextRequestAt: 0 }, ring: newRing(), study: null, studyNext: [], // study: { id, until }, while something is being learned. studyNext: what to learn after it, already paid for
    neighbours: newNeighbours(), milestones: {}, milestoneFrom: 1, // milestone id -> hour. milestoneFrom: the stage from which they count, for runs that began before there were any
    record: newRecord(),
    acted: { n: 0, id: '' }, joys: { day: -1, n: 0 }, // the last smart thing asked to do something, and today's small pleasures
    access: newAccess(), climate: newClimate(), // see access.js and climate.js
    alerts: { level: 'all', rules: false, unread: 0, total: 0, gone: [] }, // see alerts.js
    pile: [], // retired kit: { uid, id, wear, at, listed, name }
    auction: { lots: [], won: [], nextAt: 0 },
    cloud: {}, // smart things that depend on a manufacturer: id -> maker
    feuds: {}, // feud id -> { at, settled }
    temps: [], // bodges still in place: { uid, id, at, on }
    receipts: [], // things the household may ask about: { uid, id, price, at, story, told }
    cat: newCat(), fiddler: newFiddler(), driver: newDriver(), printer: newPrinter(), car: newCar(),
    attic: { active: false, actionsLeft: 0, visits: 0, cableStage: 0, clues: 0, junk: 0, wasps: false, radioSignal: 0, upgrades: [], stash: [] },
    street: { open: false, homes: 0 }, declined: {}, // choice -> hour you said no
    heir: 0, // how many labs this one is descended from
    cardboard: 0, recycling: { bag: 0, nextAt: BALANCE.cardboard.collectDays * 24, total: 0 },
    meterRead: { kwh: 0, hour: 0 }, // when you last looked at the electricity meter
    active: [], // { uid, id, target, targetName, at, deadline, fixUntil, unclear }
    seen: {}, // incident id -> { count, last }
    nextIncidentAt: BALANCE.incidents.firstAfterDays * 24,
    powerOutUntil: 0, routesOut: {}, // route -> hour it is back
    activityAt: {}, negativeSince: null,
    uptimeDays: [], today: { up: 0, total: 0 },
    ledger: { income: 0, power: 0, internet: 0, spent: 0 },
    stats: { fix: 0, bodge: 0, ignore: 0, incidents: 0, kwh: 0, earned: 0, peakServices: 0, bestUptimeDays: 0, streak: 0, jobs: 0, solarKwh: 0, fridays: 0, nights: 0, mysteries: 0, calls: 0, patches: 0, typed: 0,
      spotted: 0, reused: 0, won: 0, settled: 0, trips: 0, calm: 0, loadBearing: 0, undone: 0, geniuses: 0, thumps: 0, thumped: 0, aiTried: 0, aiRight: 0, fibs: 0, caught: 0,
      chewed: 0, shooed: 0, fiddles: 0, clues: 0, revived: 0, chatted: 0, naughty: 0, ferretDidIt: 0, excuses: 0 },
    log: [], timeline: [],
    pendingChoice: null, ending: null,
  };
  for (const [key, n] of Object.entries(characters.get(state.character)?.start ?? {})) state[key] += n;
  addHardware(state, 'pi');
  addHardware(state, 'sd32');
  log(state, 'info', 'You plugged a small computer into a phone charger. It has begun.', true);
  if (canInherit(from)) log(state, 'warn', inherit(state, from), true);
  return state;
}

export function addHardware(state, id) {
  const item = { uid: state.nextUid++, id, status: 'ok', wear: 0, dust: 0 };
  if (hardware.get(id).ups) Object.assign(item, { charge: 1, dud: false }); // dud: a dead battery nobody has noticed
  state.hw.push(item);
  return item;
}

/** kind: info | good | warn | bad. major entries also go in the post-mortem timeline. */
export function log(state, kind, text, major = false) {
  const tone = toneFor(state.chaos ?? 0);
  state.log.push({ hour: state.hour, kind, text, ...(tone ? { tone } : {}) });
  if (state.log.length > 250) state.log.splice(0, state.log.length - 250);
  if (major) {
    state.timeline.push({ hour: state.hour, kind, text });
    if (state.timeline.length > 80) state.timeline.splice(1, 1);
  }
}

export const clamp = (n, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, n));
