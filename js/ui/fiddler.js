// The Fiddler Nil itself: the case, the little screen with the ferret on it, and the buttons.
import { h, button, bar } from './dom.js';
import { facts, reason, status } from './panels.js';
import { GLYPH, KEYS, SECONDS, rulesOf, says } from './games.js';
import { FERRET, TOOLS } from '../data/fiddler.js';
import { hasFiddler, isSulking, levelOf, nextLevelAt, rankOf, temptation, whyNotFiddle, whyNotPet } from '../engine/fiddler.js';
import { services } from '../engine/content.js';

const [W, H] = [128, 64];
const INK = '#1a1208';
const LIT = '#ff9d2e';
const art = (text) => text.trim().split('\n');
const STAND = art(`
.................##.##..
................######..
................##.####.
...##########...#######.
..#################.##..
.##################.....
###################.....
##...##.##....##.##.....
#....#...#....#...#.....`);
const TROT = [...STAND.slice(0, 7), '##....###......###......', '......#.#......#.#......'];
const CURLED = art(`
......########......
....############....
...####......####...
..###..######.####..
..##..###.#.##.###..
..##..########.###..
..###..######.####..
...##############...
.....##########.....`);
const HAT = art(`
...#...
..###..
.#####.
#######`);
const sprite = (x, rows, left, top, flip = false) => rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[flip ? row.length - 1 - i : i] === '#') x.fillRect(left + i, top + j, 1, 1); });

const PICTURE = {
  tune(x, g) { const off = Math.abs(g.dial - g.at); for (let i = 0; i < W; i++) { const clean = Math.sin(i / 5 + g.t * 6) * 13; const mess = (Math.sin(i * 12.9 + Math.floor(g.t * 12) * 7.7) * 43758 % 1) * 17; const part = Math.min(1, off * 5); x.fillRect(i, Math.round(26 + clean * (1 - part) + mess * part), 1, 2); } x.fillRect(6, 54, W - 12, 1); for (let i = 0; i <= 10; i++) x.fillRect(6 + i * 11.6, 51, 1, 3); x.fillRect(5 + g.dial * (W - 12), 47, 3, 12); },
  repeat(x, g) { const now = rulesOf('repeat').lit(g) ?? (g.pressed > g.t - 0.18 ? g.typed.at(-1) : null); for (const [k, i, j] of [['up', 55, 6], ['left', 34, 24], ['right', 76, 24], ['down', 55, 42]]) { x.strokeRect(i + 0.5, j + 0.5, 17, 14); if (k === now) x.fillRect(i + 2, j + 2, 14, 11); } g.order.forEach((_, i) => { if (i < g.typed.length) x.fillRect(4 + i * 6, 57, 4, 4); else x.strokeRect(4.5 + i * 6, 57.5, 3, 3); }); },
  stop(x, g) { const r = rulesOf('stop'); x.strokeRect(4.5, 22.5, W - 9, 16); for (let i = 0; i < 34; i += 2) x.fillRect(4 + (g.zone - 0.13) * (W - 9) + i, 24, 1, 13); x.fillRect(4 + r.at(g) * (W - 12), 16, 3, 28); g.tries.forEach((ok, i) => { x.fillText(ok ? 'HIT' : 'MISS', 6 + i * 40, 58); }); },
  hunt(x, g) { for (let i = 0; i < 9; i++) for (let j = 0; j < 5; j++) x.fillRect(12 + i * 9, 8 + j * 11, 1, 1); sprite(x, ['.###.', '#####', '#.#.#', '#####', '#...#'], 10 + g.me.x * 9, 6 + g.me.y * 11); const bars = Math.max(0, 5 - Math.ceil(rulesOf('hunt').far(g) / 2)); for (let i = 0; i < 5; i++) (i < bars ? x.fillRect : x.strokeRect).call(x, 98 + i * 5 + (i < bars ? 0 : 0.5), 50 - i * 8 + (i < bars ? 0 : 0.5), 3, 6 + i * 8); },
  volts(x, g) { const v = g.sent ?? rulesOf('volts').at(g); const a = (n) => Math.PI * (1 + n / 5); for (let n = 0; n <= 5; n += 0.5) { const long = n % 1 ? 3 : 6; for (let k = 0; k < long; k++) x.fillRect(64 + Math.cos(a(n)) * (42 - k), 56 + Math.sin(a(n)) * (42 - k), 1, 1); } for (let k = 0; k < 36; k++) x.fillRect(64 + Math.cos(a(v)) * k, 56 + Math.sin(a(v)) * k, 2, 2); for (let n = 3.05; n < 3.56; n += 0.03) x.fillRect(64 + Math.cos(a(n)) * 46, 56 + Math.sin(a(n)) * 46, 2, 2); x.fillText(`${v.toFixed(1)}V`, 4, 13); },
  type(x, g) { g.order.forEach((k, i) => { const left = 5 + i * 17; if (i < g.n) x.fillRect(left, 22, 14, 14); else x.strokeRect(left + 0.5, 22.5, 13, 13); x.fillStyle = i < g.n ? LIT : INK; const [cx, cy] = [left + 7, 29]; const [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[k]; for (let s = 0; s < 5; s++) for (let w = -s; w <= s; w++) x.fillRect(cx + dx * (3 - s) + (dx ? 0 : w), cy + dy * (3 - s) + (dy ? 0 : w), 1, 1); x.fillStyle = INK; }); if (Math.floor(g.t * 2) % 2) x.fillRect(5 + g.n * 17, 40, 12, 2); },
};
/** One frame of the little screen. */
export function drawFiddler(canvas, state, ui, time, still) {
  const x = canvas.getContext('2d');
  x.fillStyle = LIT;
  x.fillRect(0, 0, W, H);
  x.fillStyle = x.strokeStyle = INK;
  x.lineWidth = 1;
  x.font = '700 9px ui-monospace, monospace';
  const g = ui.game;
  if (g) { PICTURE[g.kind](x, g); x.fillRect(0, 0, Math.round(W * Math.max(0, 1 - g.t / SECONDS)), 2); return; }
  x.fillRect(0, 54, W, 1);
  const t = still ? 0 : time / 1000;
  if (isSulking(state)) { sprite(x, CURLED, 54, 45); x.fillText('...', 82, 44); return; }
  const lap = (t * 14) % 220;
  const back = lap > 110;
  const left = Math.round(still ? 50 : back ? 220 - lap - 6 : lap - 6);
  const rows = !still && Math.floor(t * 6) % 2 ? TROT : STAND;
  sprite(x, rows, left, 45, back);
  if (state.upgrades.includes('fidhat')) sprite(x, HAT, left + (back ? 1 : 16), 41);
  x.fillText(rankOf(state).slice(0, 20), 4, 12);
  x.fillText(`LV ${levelOf(state)}`, 100, 12);
  if (state.fiddler.tempt) x.fillText('!', left + (back ? 2 : 20), 38);
}

export function fiddlerWindow(state, d, ui) {
  if (!hasFiddler(state)) return { title: 'Fiddler Nil', nodes: [h('p', {}, 'You do not have one. Trent does.')] };
  const f = state.fiddler;
  const t = temptation(state);
  const tool = TOOLS.find((x) => x.id === ui.tool);
  const playing = Boolean(ui.game);
  const next = nextLevelAt(state);
  const strange = state.active.filter((i) => i.unclear || i.buried).length;
  return { title: 'Fiddler Nil', nodes: [
    h('div', { class: 'fiddler', 'data-key': 'case' },
      h('canvas', { id: 'fiddler-screen', width: W, height: H, role: 'img', 'aria-label': playing ? tool.how : isSulking(state) ? `${FERRET}, facing away from you` : `${FERRET} the ferret, going about` }),
      h('div', { class: 'pad' }, KEYS.map((k) => h('button', { type: 'button', class: `pad-${k}`, 'data-act': 'padKey', 'data-arg': k, 'data-key': k, 'aria-label': k === 'ok' ? 'OK' : k, 'aria-disabled': playing ? null : 'true', title: playing ? null : 'Pick a tool first' }, GLYPH[k])))),
    playing ? h('div', { 'data-key': 'now' }, h('h3', {}, tool.name), h('p', { class: 'dim' }, `${tool.how} Arrow keys and Space work too.`), h('p', { role: ['stop', 'volts'].includes(ui.game.kind) ? null : 'status', id: 'fiddler-says' }, says(ui.game)), h('div', { class: 'row' }, button('Give up', 'stopFiddling', { small: true }))) : null,
    !playing && ui.fiddled ? h('p', { class: 'bubble', role: 'status', 'data-key': 'last' }, ui.fiddled) : null,
    !playing && t ? h('div', { class: 'card', 'data-key': 'tempt' }, h('h3', {}, t.name), h('p', {}, t.ask), h('div', { class: 'row' }, button('Go on then', 'tempt', { arg: 'fiddle' }), button('It is not yours', 'tempt', { arg: 'leave' })), h('p', { class: 'dim' }, 'Funny now. Not funny later.')) : null,
    playing ? null : h('div', { class: 'row', 'data-key': 'mood' }, button(`Fuss ${FERRET}`, 'pet', { why: whyNotPet(state) }), isSulking(state) ? status({ glyph: '▲', level: 'warn' }, `${FERRET} is sulking, and will not do anything until fussed`) : h('span', { class: 'dim' }, `${FERRET} is a needy animal, and lives in your pocket.`)),
    playing ? null : bar('Mood', Math.round(f.mood), 100, `${Math.round(f.mood)}`, { warnAt: 9, badAt: 9 }),
    playing ? null : facts(`Level ${levelOf(state)}: ${rankOf(state)}`, next ? `${Math.ceil(next - f.xp)} more to the next` : 'Nothing left to learn, and still curious', strange && `${strange} ${strange === 1 ? 'thing' : 'things'} nobody can explain. A good scan would`),
    playing ? null : h('ul', { class: 'cards two', 'data-key': 'tools' }, TOOLS.map((x) => { const why = whyNotFiddle(state, x.id); return h('li', { class: 'card', 'data-key': x.id }, h('h4', {}, x.name), h('p', { class: 'dim' }, `${x.about}.`),
      h('div', { class: 'row' }, button('Do it yourself', 'fiddle', { arg: x.id, small: true, why, attrs: { 'aria-label': `${x.name}: do it yourself` } }), button(`Let ${FERRET}`, 'fiddleFor', { arg: x.id, small: true, why, attrs: { 'aria-label': `${x.name}: let ${FERRET} do it` } })), reason(why)); })),
    playing ? null : h('p', { class: 'dim', 'data-key': 'foot' }, `Ten seconds each. ${FERRET} is worse at it than you are, but does not mind.${state.services.ids ? ` ${services.get('ids').name} has asked you to stop.` : ''}`),
  ] };
}
