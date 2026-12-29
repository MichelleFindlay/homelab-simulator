// Tiny DOM helpers. All text goes in as text nodes, never as HTML.
const SVG = 'http://www.w3.org/2000/svg';

function build(node, attrs, children) {
  for (const [key, value] of Object.entries(attrs ?? {})) {
    if (value === null || value === undefined || value === false) continue;
    node.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

export const h = (tag, attrs, ...children) => build(document.createElement(tag), attrs, children);
export const s = (tag, attrs, ...children) => build(document.createElementNS(SVG, tag), attrs, children);

const keyOf = (node) => (node.nodeType === 1 ? node.getAttribute('data-key') : null);
const alike = (a, b) => a && a.nodeType === b.nodeType && a.nodeName === b.nodeName && keyOf(a) === keyOf(b);

/** Changes `from` to match `to`, keeping existing nodes so focus and animations survive. */
function morph(from, to) {
  if (from.nodeType === 3) {
    if (from.data !== to.data) from.data = to.data;
    return;
  }
  // Whether a section is open is up to whoever opened it.
  const theirs = (name) => name === 'open' && from.nodeName === 'DETAILS';
  for (const { name } of [...from.attributes]) if (!to.hasAttribute(name) && !theirs(name)) from.removeAttribute(name);
  for (const { name, value } of to.attributes) if (from.getAttribute(name) !== value) from.setAttribute(name, value);
  morphChildren(from, [...to.childNodes]);
}

function morphChildren(parent, wanted) {
  const keyed = new Map();
  for (const child of parent.childNodes) if (keyOf(child)) keyed.set(keyOf(child), child);
  wanted.forEach((next, i) => {
    const here = parent.childNodes[i];
    const match = keyOf(next) ? keyed.get(keyOf(next)) : here;
    if (match && alike(match, next)) {
      if (match !== here) parent.insertBefore(match, here ?? null);
      morph(match, next);
    } else {
      parent.insertBefore(next, here ?? null);
    }
  });
  while (parent.childNodes.length > wanted.length) parent.lastChild.remove();
}

export const render = (parent, ...children) => morphChildren(parent, children.flat(Infinity).filter((c) => c instanceof Node));

/** A button that explains itself when it cannot be used. why is null when it can. */
export function button(label, action, { arg = '', why = null, kind = '', small = false, attrs = {} } = {}) {
  return h('button', {
    type: 'button', class: `btn ${kind} ${small ? 'small' : ''}`.trim(),
    'data-act': action, 'data-arg': arg, 'aria-disabled': why ? 'true' : null, title: why, ...attrs,
  }, label);
}

/** Bar with its numbers written next to it, so colour is never the only signal. */
export function bar(label, used, total, text, { warnAt = 0.8, badAt = 1 } = {}) {
  const ratio = total > 0 ? used / total : used > 0 ? 2 : 0;
  const level = ratio > badAt ? 'bad' : ratio >= warnAt ? 'warn' : 'ok';
  const note = level === 'bad' ? ' ✕ over' : level === 'warn' ? ' ▲ tight' : '';
  return h('div', { class: `bar ${level}` },
    h('div', { class: 'bar-text' }, h('span', {}, label), h('span', { class: 'num' }, text, note)),
    h('div', { class: 'track' }, h('div', { class: 'fill', style: `width:${Math.min(100, ratio * 100).toFixed(1)}%` })));
}
