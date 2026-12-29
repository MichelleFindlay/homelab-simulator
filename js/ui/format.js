import { TONES } from '../data/narrator.js';
import { hashSeed } from '../engine/rng.js';
import { visible } from '../engine/incidents.js';
const pounds = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 });

export const money = (n) => `${Math.round(n) < 0 ? '−' : ''}£${pounds.format(Math.abs(Math.round(n)))}`;
export const signed = (n, digits = 0) => `${n < 0 ? '−' : '+'}${Math.abs(n).toFixed(digits)}`;
export const signedMoney = (n) => `${Math.round(n) < 0 ? '−' : '+'}£${pounds.format(Math.abs(Math.round(n)))}`;
export const gigabytes = (gb) => (gb >= 1000 ? `${(gb / 1000).toFixed(gb % 1000 ? 1 : 0)} TB` : `${gb} GB`);
export const trimNumber = (n) => String(Math.round(n * 10) / 10);

// A shape and a word for every status, so none depends on colour.
export const STATUS = {
  up: { glyph: '●', word: 'Working', level: 'ok' },
  degraded: { glyph: '▲', word: 'Struggling', level: 'warn' },
  down: { glyph: '✕', word: 'Down', level: 'bad' },
  busy: { glyph: '◌', word: 'Installing', level: 'info' },
};
export const DEVICE_STATUS = {
  ok: { glyph: '●', word: 'Working', level: 'ok' },
  worn: { glyph: '▲', word: 'Worn', level: 'warn' },
  trouble: { glyph: '▲', word: 'Has a problem', level: 'warn' },
  degraded: { glyph: '▲', word: 'One disk dead', level: 'warn' },
  battery: { glyph: '▲', word: 'Battery is dead', level: 'warn' },
  failed: { glyph: '✕', word: 'Dead', level: 'bad' },
  off: { glyph: '○', word: 'No power', level: 'off' },
};

export function batteryText(hours) {
  if (!Number.isFinite(hours)) return 'for ever';
  const minutes = Math.max(1, Math.round(hours * 60));
  if (minutes < 60) return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
  return `${hours.toFixed(1)} hours`;
}

export function deviceStatus(state, d, item) {
  if (item.status === 'failed') return DEVICE_STATUS.failed;
  if (!d.power.on) return DEVICE_STATUS.off;
  if (item.status === 'degraded') return 'charge' in item ? DEVICE_STATUS.battery : DEVICE_STATUS.degraded;
  if (visible(state).some((i) => i.target === item.uid)) return DEVICE_STATUS.trouble;
  if (item.wear > 0.75) return DEVICE_STATUS.worn;
  return DEVICE_STATUS.ok;
}

export const LOG_GLYPH = { info: '·', good: '✓', warn: '▲', bad: '✕' };

/** What whoever writes the log had to add. The same entry always gets the same remark. */
export function narrate(entry) {
  const { asides, name } = TONES[entry.tone ?? 0];
  const n = hashSeed(`${entry.hour}${entry.text}`);
  // Not every time: it is worse when you are waiting for it.
  return { aside: asides.length && n % 10 < 3 + (entry.tone ?? 0) * 1.5 ? asides[Math.floor(n / 10) % asides.length] : '', tone: name };
}
