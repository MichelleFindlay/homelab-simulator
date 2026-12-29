// Holiday mode. A week away, at the speed of sound, to see what the lab does without you.
import { incidents, services, stageOf } from './content.js';
import { derive } from './derive.js';
import { tick } from './sim.js';
import { cheerAll } from './people.js';
import { clamp, log } from './state.js';
import { random } from './rng.js';

const HOURS = 168;
const EVERY = 60 * 24;
export const holidayCost = (state) => Math.round(85 * stageOf(state).costScale);
export function whyNotHoliday(state) {
  if (state.stage < 2) return 'From The Shelf onwards. There is nothing here yet to worry about from a beach';
  if (state.drill) return 'Finish the test first';
  const ready = (state.activityAt.holiday ?? -Infinity) + EVERY;
  if (state.hour < ready) return `Again in ${Math.ceil((ready - state.hour) / 24)} days`;
  return state.money < holidayCost(state) ? `Needs £${holidayCost(state)}` : null;
}
/** Nobody decides anything for a week. value: what to say about it on the way back in. */
export function goAway(state) {
  const why = whyNotHoliday(state);
  if (why) return { ok: false, text: why };
  const cost = holidayCost(state);
  state.money -= cost;
  state.ledger.spent += cost;
  state.activityAt.holiday = state.hour;
  const before = { money: state.money, approval: state.approval, sanity: state.sanity, active: new Set(state.active.map((i) => i.uid)), calls: state.calls.length };
  log(state, 'info', 'You went on holiday. You have told everybody you are not taking the laptop. The laptop is in the big case.', true);
  // Something always waits until you are at the airport.
  state.nextIncidentAt = Math.min(state.nextIncidentAt, state.hour + 20 + Math.round(random(state) * 90));
  let [up, asked, worst] = [0, 0, 0];
  for (let i = 0; i < HOURS && !state.ending && !state.pendingChoice; i++) {
    tick(state);
    if (i % 4) continue;
    const all = Object.values(derive(state).services).filter((s) => s.status !== 'busy');
    const down = all.filter((s) => s.status === 'down').length;
    asked += all.length; up += all.length - down; worst = Math.max(worst, down);
  }
  const uptime = asked ? (up / asked) * 100 : 100;
  const fresh = state.active.filter((i) => !before.active.has(i.uid));
  state.sanity = clamp(Math.max(state.sanity, before.sanity) + 16);
  state.approval = clamp(Math.max(state.approval, before.approval) + 10);
  cheerAll(state, 12);
  const calm = uptime >= 99 && !fresh.length;
  state.stats.trips++;
  if (calm) state.stats.calm++;
  const d = derive(state);
  const dead = state.hw.filter((h) => h.status === 'failed').length;
  const value = {
    title: calm ? 'Nothing Happened' : uptime > 90 ? 'It Mostly Coped' : uptime > 60 ? 'There Were Developments' : 'There Is a Smell',
    lines: [
      ['Uptime while you were gone', `${uptime.toFixed(1)}%`], ['Most services down at once', String(worst)],
      ['Waiting for you', fresh.length ? fresh.map((i) => (i.buried ? 'Something. Nobody has noticed' : i.unclear ? '???' : incidents.get(i.id).title)).join('. ') : 'Nothing at all'],
      ['Dead hardware', dead ? String(dead) : 'None'], ['Services down now', Object.entries(d.services).filter(([, s]) => s.status === 'down').slice(0, 4).map(([id]) => services.get(id).name).join(', ') || 'None'],
      ['Phone calls you missed', String(Math.max(0, state.calls.length - before.calls))], ['The bank', `${state.money >= before.money ? '+' : '−'}£${Math.abs(Math.round(state.money - before.money))}`],
      ['Sanity', '+16, before you opened the door'], ['Household Approval', '+10'],
    ],
    text: calm ? 'The lab ran for a week by itself. You are proud, and slightly hurt.' : uptime > 90 ? 'It limped, but it limped in the right direction. The household had a lovely time.' : 'You could hear it from the end of the road. Somebody has put a tea towel over the router.',
  };
  log(state, calm ? 'good' : 'warn', `Back from holiday. ${uptime.toFixed(1)}% uptime without you. ${value.text}`, true);
  return { ok: true, text: `${value.title}.`, value };
}
