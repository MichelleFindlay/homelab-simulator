// Everything a player can do to the lab, by name. Playing together sends these names between computers,
// so anything that changes the state and is not the clock belongs in here.
import * as act from './actions.js';
import { automate } from './automation.js';
import { join, joinAll, leave } from './cluster.js';
import { gatherPool, joinPool, leavePool, poolAll } from './pool.js';
import { setWindow } from './changes.js';
import { buyDriver, holdDriver, skipSegue } from './driver.js';
import { askGear, buyPart, buySpool, fitPrinter, levelPrinter, makeArt, newNozzle, startPrint, stopPrint, watchPrint } from './printer.js';
import { askPermit, buyCarPart, handCar, linkCar, setCar, setCarRule, setCircuit } from './car.js';
import { derive } from './derive.js';
import { workOut } from './docs.js';
import { rummage } from './drawer.js';
import { answer, dropFriend, hostFriend } from './friends.js';
import { refuel, startGenerator, stopGenerator } from './generator.js';
import { migrate } from './migrate.js';
import { actAs, pickUp, putDown, putOnBench, recycle, recycleAll, store, takeCardboard } from './parcels.js';
import { talk } from './people.js';
import { patchAll, setFront } from './security.js';
import { convert, rescue, unsmart } from './smart.js';
import { autoDoor, flick, runScene, use } from './scenes.js';
import { giveCard, pass, setAccess } from './access.js';
import { setClimate } from './climate.js';
import { newSession, runLine } from './terminal.js';
import { rename } from './names.js';
import { chase, setLevel, triage } from './alerts.js';
import { listForSale, reuse, tip } from './pile.js';
import { bid, collect } from './auctions.js';
import { settle } from './feuds.js';
import { practise } from './incidents.js';
import { goAway } from './away.js';
import { undo } from './temporary.js';
import { giveExcuse, search, thump } from './desperate.js';
import { explain } from './receipts.js';
import { denyCat, shoo } from './cat.js';
import { fiddle, pet, tempt } from './fiddler.js';
import { shareWifi } from './finales.js';
import { acceptIspCustomer, declineIspCustomer } from './isp.js';
import { digStretch } from './ring.js';
import { offAndOn, visit } from './neighbours.js';
import { answerFavour } from './stories.js';
import { unqueue } from './study.js';
import { surveyAntenna } from './time.js';
import { setStandby } from './standby.js';
import { setFeed, tuneRadio } from './radio.js';
import { dropFibre, fitFibre } from './fibre.js';
import { setPoe } from './poe.js';
import { meshAsk, meshSay } from './mesh.js';
import { tick } from './sim.js';
import { clearWasps, enterAttic, improveAttic, leaveAttic, retrieveAttic, searchAttic, traceCable, visitHoard } from './attic.js';

const { bringIn, clean, deploy, remove, move, order, fit, sell, repair, upgrade, switchLink, doActivity, decideIncident, advanceStage, signOff } = act;
const spendAtticTime = (state, result, hours) => {
  if (result.ok) for (let i = 0; i < hours && !state.ending && !state.pendingChoice; i++) tick(state);
  return result;
};
const timedAtticAction = (action) => (state, ...args) => spendAtticTime(state, action(state, ...args), 1);
export const OPS = {
  bringIn, clean, deploy, remove, move, order, fit, sell, repair, upgrade, switchLink, doActivity, decideIncident, advanceStage, signOff,
  automate, join, joinAll, leave, joinPool, leavePool, poolAll, gatherPool, setWindow, workOut, rummage, answer, dropFriend, hostFriend, startGenerator, stopGenerator,
  rename, chase, triage, setLevel, listForSale, reuse, tip, retire: act.retire, bid, collect, rescue, unsmart, settle, goAway, undo,
  practise, surveyAntenna, setStandby, tuneRadio, setFeed, fitFibre, dropFibre, setPoe, meshSay, meshAsk, giveExcuse, search, thump, explain, shoo, denyCat, fiddle, pet, tempt, shareWifi,
  acceptIspCustomer: (state) => {
    const d = derive(state);
    return acceptIspCustomer(state, d.network, d.power.on);
  },
  declineIspCustomer, digStretch, visit, offAndOn, answerFavour: (state, yes) => answerFavour(state, yes === true), unqueue,
  pickUp, putDown, putOnBench, recycle, recycleAll, store, takeCardboard, talk, setFront, convert, migrate,
  patchAll: (state) => patchAll(state),
  flick: (state, id) => flick(state, id, derive(state)),
  autoDoor: (state, open) => autoDoor(state, open === true, derive(state)),
  use: (state, id) => use(state, id, derive(state)),
  scene: (state, id) => runScene(state, id, derive(state)),
  setClimate: (state, key, value) => setClimate(state, key, value, derive(state)),
  passDoor: (state, inwards) => pass(state, inwards === true),
  giveCard, setAccess,
  atticVisit: (state) => spendAtticTime(state, enterAttic(state), state.attic.upgrades.includes('ladder') ? 1 : 3),
  startPrint: (state, id, mat, watch) => startPrint(state, derive(state), id, mat, watch === true),
  watchPrint, stopPrint, levelPrinter, newNozzle, buySpool, buyPart, fitPrinter, askGear, makeArt,
  buyCarPart, askPermit, linkCar, setCar, setCarRule, setCircuit, handCar: (state, what) => handCar(state, what, derive(state).power.grid),
  buyDriver, holdDriver, skipSegue, atticHoard: timedAtticAction(visitHoard),
  atticSearch: timedAtticAction(searchAttic),
  atticTrace: timedAtticAction(traceCable),
  atticClear: timedAtticAction(clearWasps),
  atticRetrieve: timedAtticAction(retrieveAttic),
  atticLeave: leaveAttic,
  atticUpgrade: improveAttic,
  refuel: (state) => refuel(state, derive(state).mods),
  setDoor: (state, open) => { act.setDoor(state, open === true); return { ok: true, text: '' }; },
  setGardenDoor: (state, open) => { state.gardenDoor = open === true; return { ok: true, text: '' }; },
  setRoomDoor: (state, id, open) => { if (!Object.hasOwn(state.doors, id)) return { ok: false, text: 'That is a wall' }; state.doors[id] = open === true; return { ok: true, text: '' }; },
  readMeter: (state) => ({ ok: true, text: '', value: act.readMeter(state) }),
  chooseEnding: (state, id) => { act.chooseEnding(state, id); return { ok: true, text: '' }; },
  /** A line somebody else typed. They have seen what it said, so only what it did matters. */
  type: (state, line) => { const { changed } = runLine(state, derive(state), { ...newSession(), sudo: true }, line); return { ok: Boolean(changed), text: '' }; },
};

const small = (v, deep = 0) => v === null || typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v)) || (typeof v === 'string' && v.length <= 300)
  || (deep < 1 && typeof v === 'object' && Object.values(v).length <= 120 && Object.values(v).every((x) => small(x, deep + 1)));
/** Does one thing on somebody's behalf. who: '' for the owner of the lab. Anything odd is refused. */
export function perform(state, name, args = [], who = '') {
  if (!Object.hasOwn(OPS, name) || !Array.isArray(args) || args.length > 4 || !args.every((a) => small(a))) return { ok: false, text: 'That did not make sense.' };
  return actAs(who, () => OPS[name](state, ...args));
}
