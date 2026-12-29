// Naming things, which is one of the two hard problems. What you call a server is what the logs, the alerts and the post-mortem call it.
import { hardware } from './content.js';
import { log } from './state.js';

export const MAX_NAME = 18;
export const slugOf = (text) => String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const TAKEN = ['lab', 'kettle', 'localhost'];
export const cleanName = (text) => String(text ?? '').replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME).trim();

/** An empty name goes back to what it says on the box. */
export function rename(state, uid, text) {
  const item = state.hw.find((h) => h.uid === uid);
  if (!item) return { ok: false, text: 'It has already gone' };
  const name = cleanName(text);
  const was = item.name || hardware.get(item.id).name;
  if (!name) { delete item.name; return { ok: true, text: `It is ${hardware.get(item.id).name} again. It seems relieved.` }; }
  const slug = slugOf(name);
  if (!slug) return { ok: false, text: 'It needs at least one letter or number, or nobody can type it' };
  if (TAKEN.includes(slug) || state.hw.some((h) => h !== item && h.name && slugOf(h.name) === slug)) return { ok: false, text: 'Something here is already called that' };
  item.name = name;
  const words = `${was} is now called ${name}.`;
  log(state, 'info', words);
  return { ok: true, text: words };
}
