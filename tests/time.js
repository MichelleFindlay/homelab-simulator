// The time server: finding the satellites, losing them, and what knowing the time is good for.
import { BALANCE } from '../js/data/balance.js';
import * as act from '../js/engine/actions.js';
import { eligible, startIncident } from '../js/engine/incidents.js';
import { derive } from '../js/engine/derive.js';
import { OPS } from '../js/engine/ops.js';
import { exportSave, importSave } from '../js/engine/save.js';
import { addHardware, newGame } from '../js/engine/state.js';
import { newSession, runLine } from '../js/engine/terminal.js';
import { holdFor, runTime, satellites, skyNow } from '../js/engine/time.js';

const assert = (ok, message = 'expected true') => { if (!ok) throw new Error(message); };
const equal = (a, b, message = '') => { const [x, y] = [JSON.stringify(a), JSON.stringify(b)]; if (x !== y) throw new Error(`${message} expected ${y}, got ${x}`); };
const T = BALANCE.time;
function lab(...kit) {
  const s = newGame('tick-tock');
  Object.assign(s, { stage: 4, money: 9000, nextIncidentAt: 1e9, nextJobAt: 1e9 });
  s.upgrades.push('psu', 'lead', 'lead2', 'spur');
  for (const id of ['switch24', 'r1u', ...kit]) addHardware(s, id);
  return s;
}
const hours = (s, n) => { for (let i = 0; i < n; i++) { s.hour++; runTime(s, derive(s)); } return derive(s).time; };
const both = () => lab('timeserver', 'gpsantenna');

export const TIME = {
  'time: it takes both halves, and a few hours, to be sure': () => {
    equal(hours(lab('gpsantenna'), 20).kind, 'none');
    const deaf = hours(lab('timeserver'), 20);
    equal([deaf.kind, deaf.sats, deaf.stratum], ['searching', 0, 3]);
    const s = both();
    equal(hours(s, T.lock - 1).kind, 'searching');
    const now = hours(s, 1);
    equal([now.kind, now.stratum, now.good], ['locked', 1, true]);
    assert(now.ns < 1000, 'good to a fraction of a microsecond');
  },
  'time: there are always enough satellites, in every season and all weathers': () => {
    const s = both();
    for (s.hour = 0; s.hour < 24 * 720; s.hour += 5) {
      const n = satellites(s, false);
      assert(n >= T.need && n <= 12, `${n} satellites`);
      const sky = skyNow(s, n);
      assert(sky.every((x) => x.el > 0 && x.el < 90 && x.az >= 0 && x.az < 360) && new Set(sky.map((x) => x.n)).size === n, 'they are above the ground, and all different');
    }
    equal(satellites(s, true), 0);
  },
  'time: without the sky it counts in its head, and a survey makes it count for longer': () => {
    const s = both();
    assert(!OPS.surveyAntenna(s).ok, 'not before it has locked on');
    hours(s, T.lock);
    assert(OPS.surveyAntenna(s).ok && !OPS.surveyAntenna(s).ok, 'once');
    equal(holdFor(s), T.hold);
    hours(s, T.survey);
    equal(holdFor(s), T.holdSurveyed);
    startIncident(s, 'gps-pigeon', s.hw.find((h) => h.id === 'gpsantenna').uid);
    const held = hours(s, 10);
    equal([held.kind, held.good, held.stratum, held.sats], ['hold', true, 1, 0]);
    assert(hours(s, 20).ns > held.ns, 'less sure as it goes');
    equal(hours(s, T.holdSurveyed).good, false);
    s.active = [];
    equal(hours(s, T.lock).kind, 'locked');
  },
  'time: a power cut starts it again, and a new antenna needs a new survey': () => {
    const s = both();
    hours(s, T.lock); OPS.surveyAntenna(s); hours(s, 5);
    s.powerOutUntil = s.hour + 3;
    equal(hours(s, 1).good, false);
    equal(s.time.fix, 0);
    s.hw = s.hw.filter((h) => h.id !== 'gpsantenna');
    hours(s, 1);
    equal(s.time.survey, null);
  },
  'time: knowing the time is worth something': () => {
    const s = both();
    const before = derive(s);
    assert(eligible({ ...s, hour: 9000 }, derive({ ...s, hour: 9000 })) && act.whyNotDeploy(s, 'ntppool').includes('locked on'));
    hours(s, T.lock);
    const after = derive(s);
    assert(after.mods.fixTimeMul < before.mods.fixTimeMul && after.chaosPerDay <= before.chaosPerDay);
    equal(act.whyNotDeploy(s, 'ntppool'), null);
    assert(OPS.deploy(s, 'ntppool').ok);
    hours(s, 24);
    equal(derive(s).services.ntppool.status, 'up');
    hours(s, 2);
    assert(s.time.asked > 0, 'strangers are asking');
    s.hw = s.hw.filter((h) => h.id !== 'timeserver');
    hours(s, 1);
    equal(derive(s).services.ntppool.reason, 'Does not know what time it is');
  },
  'time: the clocks only argue in a lab without a good one': () => {
    const s = both();
    OPS.deploy(s, 'blog'); s.services.blog.busyUntil = 0; s.services.blog.busyWhy = null;
    const could = () => eligible(s, derive(s)).map((x) => x.id);
    assert(could().includes('clock-skew') && !could().includes('leap-second'));
    hours(s, T.lock);
    assert(!could().includes('clock-skew') && could().includes('leap-second') && could().includes('gps-pigeon'));
    assert(!eligible(lab(), derive(lab())).some((x) => x.id.startsWith('gps-')), 'no antenna, no pigeon');
  },
  'time: the terminal says the same thing as the window': () => {
    const s = both();
    const ask = (line) => runLine(s, derive(s), newSession(), line).out.map((x) => x.text ?? x).join('\n');
    assert(ask('chronyc tracking').includes('Stratum         : 3'));
    hours(s, T.lock);
    assert(ask('chronyc tracking').includes('Stratum         : 1') && ask('chronyc sources').includes('GPS'));
  },
  'time: saves keep it, older saves start without it, and nonsense does not get in': () => {
    const s = both();
    hours(s, T.lock); OPS.surveyAntenna(s); hours(s, 7);
    equal(importSave(exportSave(s)).time, s.time);
    const raw = JSON.parse(exportSave(s));
    delete raw.time;
    equal(importSave(JSON.stringify(raw)).time, { fix: 0, held: null, survey: null, asked: 0 });
    raw.time = { fix: 1e9, held: 'ages', survey: -4, asked: 'lots' };
    equal(importSave(JSON.stringify(raw)).time, { fix: T.lock, held: null, survey: 0, asked: 0 });
  },
};
