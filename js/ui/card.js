// The picture at the end of a run: one card, with everything anybody would ask about it, to show to somebody who will not ask.
import { ENDINGS } from '../data/endings.js';
import { characters, stageOf } from '../engine/content.js';
import { durationText } from '../engine/calendar.js';
import { summary } from '../engine/postmortem.js';
import { scoreOf } from '../engine/score.js';

const [W, H] = [1200, 675];
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
const SANS = 'system-ui, "Segoe UI", "Noto Sans", sans-serif';

/** Makes the text smaller until it fits, and then shorter. */
function fit(x, text, weight, size, family, width, least = 20) {
  let n = size;
  do { x.font = `${weight} ${n}px ${family}`; n -= 2; } while (n >= least && x.measureText(text).width > width);
  let words = text;
  while (words.length > 4 && x.measureText(words).width > width) words = `${words.slice(0, -2).trimEnd()}…`;
  return words;
}
export function drawCard(state) {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width: W, height: H });
  const x = canvas.getContext('2d');
  if (!x) return null;
  const { win, title } = ENDINGS[state.ending.id];
  const accent = win ? '#7ddc96' : '#ff8f7a';
  x.fillStyle = '#14211b'; x.fillRect(0, 0, W, H);
  // Rack rails down both sides, because it is a rack.
  x.fillStyle = '#0c1410'; x.fillRect(0, 0, 44, H); x.fillRect(W - 44, 0, 44, H);
  x.fillStyle = '#3a4a42';
  for (let y = 22; y < H; y += 42) for (const cx of [22, W - 22]) { x.beginPath(); x.arc(cx, y, 6, 0, 7); x.fill(); }
  x.textBaseline = 'alphabetic';
  // The label.
  x.fillStyle = '#a3281f'; x.font = `700 28px ${MONO}`; x.fillRect(84, 44, x.measureText('HOME LAB SIMULATOR').width + 40, 48);
  x.fillStyle = '#fff'; x.fillText('HOME LAB SIMULATOR', 104, 78);
  x.textAlign = 'right'; x.fillStyle = '#a9b8ae'; x.font = `600 24px ${SANS}`; x.fillText('Score', W - 84, 58);
  x.fillStyle = '#f1efe2'; x.font = `700 44px ${MONO}`; x.fillText(scoreOf(state).toLocaleString('en-GB'), W - 84, 102);
  x.textAlign = 'left';
  x.fillStyle = accent; x.fillText(fit(x, title, 700, 58, SANS, W - 168), 84, 172);
  x.fillStyle = '#d3dcd5';
  const who = `${state.player || characters.get(state.character)?.name || 'Somebody'}, ${durationText(state.ending.hour)}, as far as ${stageOf(state).name}`;
  x.fillText(fit(x, who, 400, 28, SANS, W - 168), 84, 214);
  // Six panels, like six blanking plates.
  const [cols, gap, top, tall] = [3, 20, 250, 164];
  const wide = (W - 168 - gap * (cols - 1)) / cols;
  summary(state).forEach(([label, value, note], i) => {
    const [px, py] = [84 + (i % cols) * (wide + gap), top + Math.floor(i / cols) * (tall + gap)];
    x.fillStyle = '#1f3028'; x.fillRect(px, py, wide, tall);
    x.fillStyle = accent; x.fillRect(px, py, 6, tall);
    x.fillStyle = '#a9b8ae'; x.fillText(fit(x, label, 600, 22, SANS, wide - 44, 16), px + 24, py + 36);
    x.fillStyle = '#f1efe2'; x.fillText(fit(x, value, 700, 44, MONO, wide - 44, 22), px + 24, py + 94);
    x.fillStyle = '#a9b8ae'; x.fillText(fit(x, note, 400, 21, SANS, wide - 44, 15), px + 24, py + 136);
  });
  x.fillStyle = '#a9b8ae'; x.fillText(fit(x, `Play it on patch.gg. Seed "${state.seed}".`, 400, 22, SANS, W - 168), 84, 640);
  return canvas;
}

let last = { key: '', url: null };
/** The card as a picture that can be shown or saved, or null if this browser cannot draw. */
export function cardPicture(state) {
  const key = `${state.run}:${state.ending.hour}:${state.ending.id}`;
  if (last.key !== key) { let url = null; try { url = drawCard(state)?.toDataURL('image/png') ?? null; } catch { /* Some browsers refuse, for privacy. */ } last = { key, url }; }
  return last.url;
}
export const cardWords = (state) => `${ENDINGS[state.ending.id].title}. Score ${scoreOf(state).toLocaleString('en-GB')}. ${summary(state).map(([label, value, note]) => `${label}: ${value}, ${note}`).join('. ')}.`;
export async function cardFile(state) {
  const blob = await new Promise((resolve) => { drawCard(state).toBlob(resolve, 'image/png'); });
  return new File([blob], 'home-lab.png', { type: 'image/png' });
}
/** Whether this browser has somewhere to send a picture. */
export function canShareCard() {
  try { return Boolean(navigator.canShare?.({ files: [new File([''], 'x.png', { type: 'image/png' })] })); } catch { return false; }
}
