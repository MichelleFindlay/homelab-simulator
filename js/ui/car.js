// The Volt Face's own window: what is in it, where that is going, what it has been told to do, and what else can be fitted.
import { h, button, bar } from './dom.js';
import { money } from './format.js';
import { facts, reason, status } from './panels.js';
import { CIRCUITS, LINKS, PARTS, RULES } from '../data/car.js';
import { BALANCE } from '../data/balance.js';
import { HOUSEHOLD } from '../data/household.js';
import { carFitted, carRuntime, hasCar, houseLoads, isCheap, isDear, lossOf, MINIMUMS, partOfCar, percentOf, priceAt, rangeOf, READY, sellsAt, tripToday, whyNotHand, whyNotLinkCar, whyNotPart, whyNotPermit } from '../engine/car.js';
import { clockText, durationText } from '../engine/calendar.js';

const C = BALANCE.car;
const watts = (n) => (n >= 1000 ? `${(n / 1000).toFixed(1)} kW` : `${Math.round(n)} W`);
const pence = (n) => `${Math.round(n * 100)}p`;
const hours = (n) => (n === Infinity ? 'for ever, with nothing on' : n < 1 ? 'less than an hour' : `about ${durationText(Math.floor(n))}`);
const nameOf = (id) => HOUSEHOLD.find((p) => p.id === id).name;
const card = (act, arg, on, title, hint, why = null) => h('button', { type: 'button', class: 'pick-card', 'data-key': arg, 'data-act': act, 'data-arg': arg, 'aria-pressed': String(on), 'aria-disabled': why ? 'true' : null, title: why }, h('b', {}, title), h('span', {}, why ?? hint));
const MODES = {
  away: ['▲', 'warn', 'In use, so it cannot help the house'], busy: ['▲', 'warn', 'Updating itself'], dark: ['✕', 'bad', 'Off, with the street'], backup: ['●', 'ok', 'Running the house, with the mains off'],
  charge: ['●', 'ok', 'Charging'], give: ['●', 'ok', 'Powering the house'], loop: ['✕', 'bad', 'Charging and emptying, at the same time'], hold: ['○', 'off', 'Plugged in, and waiting'],
};
const modeLine = ({ mode, sun }) => { const [glyph, level, words] = MODES[mode]; return status({ glyph, level }, mode === 'hold' && sun > 1 ? 'Drinking spare sunshine' : words); };
/** What the lab would ask of it. */
const rackNeed = (d) => d.power.load;

function now(state, d) {
  const { car } = state;
  const flow = d.power.car;
  const percent = percentOf(state);
  const last = carRuntime(state, rackNeed(d));
  const using = Object.values(houseLoads(state, rackNeed(d))).reduce((n, w) => n + w, 0);
  const trip = tripToday(state.hour + (state.hour % 24 >= car.ready ? 24 : 0));
  const out = flow.rack + flow.house + flow.sold + flow.cold;
  return h('div', { class: 'card', 'data-key': 'now' },
    h('p', {}, modeLine(flow), ` ${flow.why}.`),
    bar('Charge', percent, 100, car.trip ? 'It will say when they have finished' : `${Math.round(percent)}%, ${car.kwh.toFixed(0)} of ${C.kwh} kWh`, { warnAt: 9, badAt: 9 }),
    percent < C.low && !car.trip ? h('p', {}, status({ glyph: '✕', level: 'bad' }, 'The household minds this more than anything in your rack')) : null,
    facts(car.trip ? `${nameOf(car.trip.who)} is using it. Finished in ${durationText(Math.max(1, car.trip.until - state.hour))}` : 'Plugged in', `Range ${rangeOf(state)} miles`,
      `The house and the rack are using ${watts(using)}`, flow.mains > 1 && `${watts(flow.mains)} going in from the mains`, flow.sun > 1 && `${watts(flow.sun)} of sunshine going in`,
      out > 1 && `${watts(out)} coming out`, flow.sold > 1 && `${watts(flow.sold)} of that is being sold`, lossOf(flow) > 0.01 && `${watts(lossOf(flow) * 1000)} lost as warmth`),
    h('p', {}, 'In a power cut it would run what you chose for ', h('strong', { class: 'num' }, hours(last.hours)), `, down to your ${car.min}%.`,
      carFitted(state, 'backup') ? null : ' If it had a Backup Switch. It has not, so it would not.'),
    last.tooMuch ? h('p', {}, status({ glyph: '▲', level: 'warn' }, `That is ${watts(last.watts)}, and it can manage ${watts(C.maxW)}. The hungriest will go off first`)) : null,
    flow.shed.length ? h('p', {}, status({ glyph: '▲', level: 'warn' }, `Turned off to make room: ${flow.shed.map((id) => CIRCUITS.find((x) => x.id === id).name.toLowerCase()).join(', ')}`)) : null,
    h('p', { class: 'dim' }, trip ? `Next: ${trip.name}, at ${car.ready}:00, ${trip.kwh} kWh there and back. ` : 'Nobody needs it tomorrow. That they have mentioned. ',
      `It is ${clockText(state.hour)}. Electricity is ${pence(priceAt(state.hour))} a unit${isCheap(state.hour) ? ', which is cheap' : isDear(state.hour) ? ', which is not' : ''}, and sells for ${pence(sellsAt(state.hour, d.power.sells))}.`));
}

function hands(state, d) {
  const { hand } = state.car;
  const { grid } = d.power;
  const [whyIn, whyOut] = [whyNotHand(state, 'charge', grid), whyNotHand(state, 'give', grid)];
  return h('div', { class: 'row', 'data-key': 'hands' },
    button('Charge it now', 'carHand', { arg: 'charge', why: hand === 'charge' ? 'It is' : whyIn }),
    button(grid ? 'Run the house from it' : 'Take over from the mains', 'carHand', { arg: 'give', kind: !grid && !whyOut ? 'primary' : '', why: hand === 'give' ? 'It is' : whyOut }),
    hand ? button('Leave it to itself', 'carHand') : null, reason(whyOut));
}

function settings(state, d) {
  const { car } = state;
  const loads = houseLoads(state, rackNeed(d));
  const pick = (key, list, words) => h('div', { class: 'row chips', role: 'group', 'aria-label': words, 'data-key': key }, h('span', {}, words), list.map(([value, label]) => button(label, 'carSet', { arg: `${key}:${value}`, small: true, attrs: { 'aria-pressed': String(car[key] === (value === 'none' ? null : value)) } })));
  return [
    h('h3', { 'data-key': 'h-set' }, 'What to keep back'),
    h('div', { class: 'card', 'data-key': 'set' }, pick('min', MINIMUMS.map((n) => [n, `${n}%`]), 'Never go below'), pick('ready', READY.map((n) => [n, `${n}:00`]), 'Somebody needs it at'),
      h('p', { class: 'dim' }, 'The house never takes it below the first number. Home Butler has it up to that number by the second, at any price. Driving ignores both.')),
    h('fieldset', { class: 'picker', 'data-key': 'keep' }, h('legend', {}, 'What stays on in a power cut'), CIRCUITS.map((x) => card('carKeep', x.id, car.keep.includes(x.id), `${x.name}, ${watts(loads[x.id])} now`, x.hint))),
  ];
}

function butler(state, d) {
  const { car } = state;
  const flow = d.power.car;
  const has = carFitted(state, 'butler');
  const quiet = has && car.link && car.linkAt === null && !flow.linked;
  return [
    h('h3', { 'data-key': 'h-hub' }, 'Home Butler'),
    has ? h('div', { class: 'card', 'data-key': 'hub' },
      h('p', {}, flow.linked ? status({ glyph: '●', level: 'ok' }, car.link === 'local' ? 'Connected, in the house' : 'Connected, by way of another country') : car.linkAt !== null ? status({ glyph: '○', level: 'off' }, `Being set up. ${durationText(Math.max(1, car.linkAt - state.hour))} to go`)
        : status({ glyph: '✕', level: car.link ? 'bad' : 'off' }, car.link ? 'It cannot reach the car. None of the rules are running' : 'Not connected to the car yet')),
      quiet ? h('p', { class: 'dim' }, !d.power.grid ? 'The street\'s internet went off with the street. The button above still works.' : 'The rules live in somebody else\'s building. Until it is back, the car charges whenever it is plugged in.') : null,
      h('ul', { class: 'cards' }, LINKS.map((x) => { const why = whyNotLinkCar(state, x.id); return h('li', { class: 'card', 'data-key': x.id }, h('div', { class: 'row between' }, h('h4', {}, x.name), car.link === x.id && car.linkAt === null ? status({ glyph: '●', level: 'ok' }, 'In use') : button(x.price ? `Set it up, ${money(x.price)}` : 'Connect it', 'carLink', { arg: x.id, small: true, why })), h('p', { class: 'dim' }, x.desc)); })))
      : h('p', { class: 'dim', 'data-key': 'nohub' }, 'Nothing is telling the car what to do, so it charges to 80% whenever it is plugged in, whatever that costs. Fit a Home Butler Hub below, and it can follow rules.'),
    has ? h('fieldset', { class: 'picker', 'data-key': 'rules' }, h('legend', {}, 'Rules'), RULES.map((x) => { const why = x.needs && !carFitted(state, x.needs) ? `Needs the ${partOfCar.get(x.needs).name}` : null; return card('carRule', x.id, car.rules.includes(x.id), x.name, `${x.hint}. Uses ${x.uses}`, why); })) : null,
    has ? h('div', { class: 'card', 'data-key': 'first' }, h('h4', {}, 'If one rule wants to fill it and another wants to empty it'),
      flow.mode === 'loop' ? h('p', {}, status({ glyph: '✕', level: 'bad' }, 'This is happening now, and it is losing some each time round')) : null,
      h('div', { class: 'row chips' }, [['none', 'Let them both'], ['charge', 'Charging wins'], ['give', 'The house wins']].map(([value, label]) => button(label, 'carSet', { arg: `first:${value}`, small: true, attrs: { 'aria-pressed': String((car.first ?? 'none') === value) } })))) : null,
  ];
}

function parts(state) {
  const { car } = state;
  const line = (x) => {
    const why = whyNotPart(state, x.id);
    const due = car.booked[x.id];
    return h('li', { class: 'card', 'data-key': x.id }, h('div', { class: 'row between' }, h('h4', {}, x.name), carFitted(state, x.id) ? status({ glyph: '●', level: 'ok' }, 'Fitted') : due !== undefined ? status({ glyph: '○', level: 'off' }, `Installer due in ${durationText(Math.max(1, due - state.hour))}`)
      : button(`${x.hours ? 'Book' : 'Fit'}, ${money(x.price)}`, 'carPart', { arg: x.id, small: true, why })), h('p', { class: 'dim' }, x.desc), carFitted(state, x.id) || due !== undefined ? null : reason(why));
  };
  const whyAsk = whyNotPermit(state);
  return [
    h('h3', { 'data-key': 'h-power' }, 'What it can do for the house'), h('ul', { class: 'cards', 'data-key': 'power' }, PARTS.filter((x) => x.kind === 'power').map(line)),
    h('h3', { 'data-key': 'h-needs' }, 'What it needs first'), h('ul', { class: 'cards', 'data-key': 'needs' }, PARTS.filter((x) => x.kind === 'needs').map(line),
      h('li', { class: 'card', 'data-key': 'permit' }, h('div', { class: 'row between' }, h('h4', {}, 'Network Operator Approval'), car.permit === 'yes' ? status({ glyph: '●', level: 'ok' }, 'Approved') : car.permit === 'asked' ? status({ glyph: '○', level: 'off' }, `Being considered. ${durationText(Math.max(1, car.permitAt - state.hour))}`) : button('Send the form, free', 'carPermit', { small: true, why: whyAsk })),
        h('p', { class: 'dim' }, 'The people who own the wire in the road would like to know before you push anything up it. Ten days, if they keep the form.'), car.permit === 'no' ? reason(whyAsk) : null)),
  ];
}

export function carWindow(state, d) {
  if (!hasCar(state) || !d.power.car) return { title: 'The drive', nodes: [h('p', {}, 'There is a space here, the shape of a car.')] };
  const { car } = state;
  return { title: 'The Volt Face XL', nodes: [
    now(state, d), hands(state, d), ...settings(state, d), ...butler(state, d), ...parts(state),
    h('h3', { 'data-key': 'h-sum' }, 'So far'),
    h('div', { class: 'card', 'data-key': 'sum' }, facts(`${money(Math.round(car.spent))} of electricity put in`, `${money(Math.round(car.saved))} saved or sold`, `${Math.round(car.lost)} kWh lost on the way in and out`, `${car.carried} hours of power cuts, carried`),
      h('p', { class: 'dim' }, 'Only what goes through the car is on its clever tariff. The lab\'s own bill gets smaller by whatever the car gives the rack.')),
  ] };
}

/** One line for the laptop, so that the car can be reached without going outside. */
export function carStrip(state, d) {
  if (!hasCar(state) || !d.power.car) return null;
  return h('div', { class: 'card row between', 'data-key': 'car' }, h('span', {}, h('b', {}, 'The Volt Face XL'), state.car.trip ? '. ' : `, ${Math.round(percentOf(state))}%. `, modeLine(d.power.car)), button('Open it', 'car', { small: true }));
}
