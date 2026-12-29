// The Spaghettron's own window: what it is doing, what it could do next, how likely that is, and what it has done so far.
import { h, button, bar } from './dom.js';
import { money, trimNumber } from './format.js';
import { facts, reason, status } from './panels.js';
import { ART_AT, FITTINGS, GEAR, MATERIALS, NEVER, PRINTS } from '../data/printer.js';
import { BALANCE } from '../data/balance.js';
import { fitted, isVented, materialOf, oddsFor, partOf, printOf, whyNotArt, whyNotBuyPart, whyNotFit, whyNotGear, whyNotNozzle, whyNotPrint, whyNotSpool } from '../engine/printer.js';
import { durationText } from '../engine/calendar.js';

const percent = (n) => `${Math.round(n * 100)}%`;
const points = (n) => `${n < 0 ? '−' : '+'}${Math.abs(Math.round(n * 100))}`;
const oneIn = (p) => (p < 0.0002 ? 'next to none' : `about 1 in ${Math.max(1, Math.round(1 / p)).toLocaleString('en-GB')}`);
const card = (act, id, on, title, hint) => h('button', { type: 'button', class: 'pick-card', 'data-key': id, 'data-act': act, 'data-arg': id, 'aria-pressed': String(on) }, h('b', {}, title), h('span', {}, hint));

function doing(state) {
  const { job } = state.printer;
  if (!job) return h('p', { 'data-key': 'now' }, status({ glyph: '○', level: 'off' }, 'Idle. It is looking at you.'));
  const left = Math.max(1, job.until - state.hour);
  const gone = state.hour - job.at;
  const level = job.id === 'level';
  return h('div', { class: 'card', 'data-key': 'now' },
    h('h3', {}, level ? 'Levelling itself' : `Printing: ${printOf.get(job.id).name}, in ${materialOf.get(job.mat).name}`),
    h('div', { class: 'track', role: 'progressbar', 'aria-label': 'Progress', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round((gone / (job.until - job.at)) * 100) }, h('div', { class: 'fill', style: `width:${((gone / (job.until - job.at)) * 100).toFixed(0)}%` })),
    h('p', { class: 'dim' }, `${durationText(left)} left.${level ? '' : ` ${percent(job.odds)} likely to work. ${job.watch ? 'You are watching it, which costs a little Sanity.' : 'You have left it to it.'}`}`),
    h('div', { class: 'row' }, level ? null : button(job.watch ? 'Stop watching it' : 'Go and watch it', 'watchPrint', { arg: job.watch ? '' : 'yes', small: true }), button('Stop it', 'stopPrint', { small: true })));
}

function gearQuest(state) {
  const { gear, gearAt, from } = state.printer;
  if (gear !== 1) return null;
  return h('div', { class: 'card', 'data-key': 'gear' }, h('h3', {}, 'The Recursive Upgrade'),
    h('p', { class: 'dim' }, gearAt !== null ? `A gear is coming ${from === 'dave' ? 'with Dave' : 'in the post'}, in ${durationText(Math.max(1, gearAt - state.hour))}.` : `Its drive gear has cracked, so every print is ${Math.round(BALANCE.printer.cracked * 100)} points less likely to work. Mend it however you can live with.`),
    h('div', { class: 'row' },
      button('Borrow one from Dave, Sanity −3', 'askGear', { arg: 'dave', small: true, why: whyNotGear(state, 'dave') }),
      button(`Buy one, ${money(BALANCE.printer.gearPrice)}`, 'askGear', { arg: 'buy', small: true, why: whyNotGear(state, 'buy') }),
      button('Make it print its own', 'printPick', { arg: 'gear', small: true })));
}

function choose(state, d, ui) {
  const { printer } = state;
  const list = printer.gear === 1 ? [GEAR, ...PRINTS] : PRINTS;
  const def = list.find((x) => x.id === ui.printItem) ?? PRINTS[0];
  const mat = materialOf.get(ui.printMat) ?? MATERIALS[0];
  const { odds, causes, risk, sits, softens } = oddsFor(state, d, def.id, mat.id);
  const why = whyNotPrint(state, d, def.id, mat.id);
  const whyBuy = def.buy ? whyNotBuyPart(state, def.id) : null;
  const whySpool = whyNotSpool(state, mat.id);
  const have = partOf(state, def.id);
  return [
    h('fieldset', { class: 'picker', 'data-key': 'items' }, h('legend', {}, 'What to print'), list.map((x) => card('printPick', x.id, x === def, x.name, `${partOf(state, x.id) ? 'In place. ' : ''}${x.does}. ${x.grams} g, ${x.hours} hours`))),
    h('fieldset', { class: 'picker', 'data-key': 'mats' }, h('legend', {}, 'What to print it in'), MATERIALS.map((x) => card('printMat', x.id, x === mat, `${x.name}, ${Math.round(printer.fil[x.id])} g left`, `${x.hint}. Soft at ${x.heat}°C`))),
    h('div', { class: 'card', 'data-key': 'odds' },
      h('div', { class: 'row between' }, h('h3', {}, `${def.name}, in ${mat.name}`), h('b', { class: 'num' }, `${percent(odds)} likely to work`)),
      h('p', { class: 'dim' }, def.desc),
      h('table', {}, h('tbody', {}, causes.map(([label, n], i) => h('tr', { 'data-key': label }, h('td', {}, label), h('td', { class: 'num' }, i ? points(n) : percent(n)))))),
      facts(def.near !== undefined && def.effects && `It will live at about ${sits}°C`, def.effects && `${mat.name} goes soft at about ${softens}°C`, def.wants && def.wants !== mat.id && `Really wants to be ${materialOf.get(def.wants).name}`, `Left alone, the chance of it overheating is ${oneIn(risk)}`),
      def.effects && sits > softens - 4 ? h('p', {}, status({ glyph: '▲', level: 'warn' }, sits > softens ? 'It would go soft where it is going' : 'It would be close to going soft in there')) : null,
      h('div', { class: 'row' },
        button('Print it, and leave it', 'startPrint', { arg: `${def.id}:${mat.id}`, why, kind: why ? '' : 'primary' }),
        button('Print it, and watch it', 'startPrint', { arg: `${def.id}:${mat.id}:watch`, why }),
        button(`A kilo of ${mat.name}, ${money(mat.price)}`, 'buySpool', { arg: mat.id, why: whySpool }),
        def.buy ? button(`Buy a proper one, ${money(def.buy)}`, 'buyPart', { arg: def.id, why: whyBuy }) : null),
      reason(why), have ? h('p', { class: 'dim' }, have.bought ? 'You have a shop-bought one in place.' : `There is one in place already, at ${percent(have.quality)}. A new one takes over.`) : null),
  ];
}

export function printerWindow(state, d, ui) {
  const { printer } = state;
  const whyNozzle = whyNotNozzle(state);
  const whyArt = whyNotArt(state);
  const levelWhy = printer.job ? 'It is busy' : printer.cal > 0.97 ? 'It is as level as the garage allows' : null;
  return { title: 'The Spaghettron 3000', nodes: [
    doing(state), gearQuest(state), choose(state, d, ui),
    h('h3', { 'data-key': 'h-state' }, 'How it is'),
    h('div', { class: 'card', 'data-key': 'state' },
      bar('Calibration', printer.cal, 1, percent(printer.cal), { warnAt: 9, badAt: 9 }), bar('Nozzle wear', printer.wear, 1, percent(printer.wear)),
      facts(`Damp ${Math.round(d.climate.humidity)}%`, `Garage ${Math.round(d.temp)}°C`, fitted(state, 'enclosure') && (isVented(state, d) ? 'The enclosure has air' : 'The enclosure has nowhere for the air to go'), `${printer.done} worked, ${printer.failed} did not`),
      h('div', { class: 'row' }, button(`Level the bed, ${fitted(state, 'probe') ? '1 hour' : '2 hours'}`, 'levelPrinter', { small: true, why: levelWhy }), button(`New nozzle, ${money(BALANCE.printer.nozzle)}`, 'newNozzle', { small: true, why: whyNozzle }))),
    h('h3', { 'data-key': 'h-parts' }, 'Things it has made that are holding'),
    printer.parts.length ? h('ul', { class: 'plain made-of', 'data-key': 'parts' }, printer.parts.map((x) => h('li', { class: 'row between', 'data-key': x.id }, h('b', {}, printOf.get(x.id).name), h('span', { class: 'dim' }, x.bought ? 'Bought. It will outlive you' : `${materialOf.get(x.mat).name}, quality ${percent(x.quality)}, good to ${x.heat}°C`)))) : h('p', { class: 'empty', 'data-key': 'none' }, 'None yet. Quality decides how much each one helps, and how long it lasts.'),
    h('h3', { 'data-key': 'h-fit' }, 'Things to fit to it'),
    h('ul', { class: 'cards', 'data-key': 'fit' }, FITTINGS.map((x) => { const why = whyNotFit(state, x.id); return h('li', { class: 'card', 'data-key': x.id }, h('div', { class: 'row between' }, h('h4', {}, x.name), fitted(state, x.id) ? status({ glyph: '●', level: 'ok' }, 'Fitted') : button(`Fit, ${money(x.price)}`, 'fitPrinter', { arg: x.id, small: true, why })), h('p', { class: 'dim' }, `${x.kind === 'safety' ? 'Safety. ' : ''}${x.desc}`)); })),
    h('div', { class: 'card', 'data-key': 'scrap' }, h('h3', {}, printer.art ? 'Untitled (Bed Adhesion)' : 'The scrap'), printer.art ? null : bar('Scrap', printer.scrap, ART_AT, `${trimNumber(Math.round(printer.scrap))} of ${ART_AT} g`, { warnAt: 9, badAt: 9 }),
      h('p', { class: 'dim' }, printer.art ? 'Mixed failures on worktop. It is on the end of the bench. Visitors are quiet near it.' : 'Every failure goes in the box. There is enough feeling in it for a sculpture, once there is enough of it.'),
      printer.art ? null : button('Make some art', 'makeArt', { small: true, why: whyArt })),
    h('details', { 'data-key': 'never' }, h('summary', {}, 'Things it will not print, however nicely you ask'), h('ul', { class: 'plain' }, NEVER.map((x) => h('li', { 'data-key': x.id }, h('b', {}, `${x.name}. `), `${x.why}.`)))),
  ] };
}

/** One line for the shop, so that the printer can be reached from a laptop too. */
export function printerStrip(state) {
  if (!state.upgrades.includes('printer')) return null;
  const { job } = state.printer;
  return h('div', { class: 'row between printer-strip', 'data-key': 'spaghettron' }, h('span', {}, job ? `Your Spaghettron 3000 is ${job.id === 'level' ? 'levelling itself' : `printing: ${printOf.get(job.id).name}`}.` : 'Your Spaghettron 3000 is idle.'), button('Open it', 'spaghettron', { small: true }));
}
