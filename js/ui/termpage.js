// The Terminal tab: a real text box at the bottom of a scrolling window, with lines that arrive the way they do.
import { h } from './dom.js';
import { newSession, promptOf, runLine, complete } from '../engine/terminal.js';
import { derive } from '../engine/derive.js';

const session = () => ({ ...newSession(), lines: [{ text: 'Last login: this morning, from the sofa.' }, { text: 'Type help if you have forgotten. Everybody has.' }], queue: [], at: null, draft: '' });
const KEEP = 400;
export function terminalPage(state, d, ui) {
  const term = ui.term ??= session();
  return [
    h('div', { class: 'term', 'data-key': 'term' },
      h('div', { class: 'term-out', id: 'term-out', role: 'log', 'aria-label': 'What the terminal has said', tabindex: '0' }, term.lines.map((l) => h('div', { class: l.kind ?? '' }, l.text || '\u00a0'))),
      h('div', { class: 'term-in' }, h('label', { for: 'term-line' }, term.vim ? ':' : promptOf(term), h('span', { class: 'sr' }, ' Command')),
        h('input', { id: 'term-line', type: 'text', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'send' }))),
    h('p', { class: 'dim', 'data-key': 'keys' }, 'Tab finishes a word. Up and Down go through what you typed. Esc leaves the box. The right command mends an incident in half the time.'),
  ];
}

/** Listens to the box, wherever it is drawn. still: whether to print at once. */
export function wireTerminal({ ui, game, draw, still }) {
  let timer = 0;
  const show = () => { draw(); const out = document.getElementById('term-out'); if (out) out.scrollTop = out.scrollHeight; };
  const say = (term, lines) => { term.lines = [...term.lines, ...lines].slice(-KEEP); };
  function print() {
    const { term } = ui;
    timer = 0;
    if (!term.queue.length) return;
    // Long answers come in handfuls, so nobody waits for a log.
    say(term, term.queue.splice(0, still() ? KEEP : Math.max(1, Math.ceil(term.queue.length / 14))));
    show();
    if (term.queue.length) timer = setTimeout(print, 28);
  }
  const flush = (term) => { clearTimeout(timer); timer = 0; if (term.queue.length) say(term, term.queue.splice(0)); };
  document.addEventListener('pointerup', (event) => { if (event.target.closest?.('.term') && !String(getSelection())) document.getElementById('term-line')?.focus(); });
  document.addEventListener('keydown', (event) => {
    const box = event.target;
    if (box.id !== 'term-line') return;
    const { term } = ui;
    const { key } = event;
    if (event.ctrlKey && key.toLowerCase() === 'l') { event.preventDefault(); flush(term); term.lines = []; show(); return; }
    if (event.ctrlKey && key.toLowerCase() === 'c' && box.selectionStart === box.selectionEnd) { event.preventDefault(); flush(term); say(term, [{ text: `${promptOf(term)} ${box.value}^C`, kind: 'typed' }]); box.value = ''; show(); return; }
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    if (key === 'Escape') { event.preventDefault(); event.stopPropagation(); box.blur(); document.getElementById('tab-terminal')?.focus(); return; }
    // An empty box lets Tab carry on to the next thing, so nobody is trapped in here.
    if (key === 'Tab' && !event.shiftKey && box.value.trim()) {
      event.preventDefault();
      const { line, hits } = complete(game.state, derive(game.state), term, box.value);
      if (line === box.value && hits.length > 1) { flush(term); say(term, [{ text: `${promptOf(term)} ${box.value}`, kind: 'typed' }, { text: hits.slice(0, 60).join('  ') }]); show(); }
      box.value = line;
      return;
    }
    if (key === 'ArrowUp' || key === 'ArrowDown') {
      event.preventDefault();
      if (!term.history.length) return;
      if (term.at === null) term.draft = box.value;
      const at = (term.at ?? term.history.length) + (key === 'ArrowUp' ? -1 : 1);
      term.at = at >= term.history.length ? null : Math.max(0, at);
      box.value = term.at === null ? term.draft : term.history[term.at];
      return;
    }
    if (key !== 'Enter' || event.isComposing) return;
    event.preventDefault();
    flush(term);
    const typed = box.value;
    say(term, [{ text: `${term.vim ? ':' : promptOf(term)} ${typed}`, kind: 'typed' }]);
    box.value = '';
    term.at = null;
    const result = game.together.asMe(() => runLine(game.state, derive(game.state), term, typed));
    if (result.clear) term.lines = [];
    term.queue.push(...result.out.flatMap((text) => String(text).split('\n')).map((text) => ({ text, kind: text.startsWith('# ') ? 'good' : '' })));
    if (result.changed) { game.together.tell('type', [term.history.at(-1)]); game.changed(); }
    show();
    print();
  });
}
