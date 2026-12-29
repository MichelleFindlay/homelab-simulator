// The loading screen: a garage door, which goes up when everything behind it has really loaded.
import { music } from './music.js';

const $ = (id) => document.getElementById(id);
const door = $('door');
const started = performance.now();
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

function progress(percent, text) {
  $('load-bar').value = percent;
  if (text) $('load-text').textContent = text;
}

/** Downloads the garage picture, reporting how much has arrived. */
async function loadPicture(url, onPart) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  const size = Number(response.headers.get('Content-Length')) || 110000;
  const reader = response.body.getReader();
  for (let got = 0; ;) {
    const { done, value } = await reader.read();
    if (done) break;
    got += value.length;
    onPart(Math.min(1, got / size));
  }
  const image = new Image();
  image.src = url;
  await image.decode();
}

async function boot() {
  const hint = $('load-music');
  music.onBlocked((blocked) => { hint.hidden = !blocked; });
  music.at('title');
  $('load-retry').hidden = true;
  progress(5, 'Finding the light switch');
  try {
    await loadPicture('assets/garage.webp', (part) => progress(5 + part * 25));
    progress(30, 'Asking the freezer to share the socket');
    await import('./engine/sim.js');
    const { begin, prepare, recall } = await import('./main.js');
    progress(38, 'Remembering where you left off');
    await recall();
    progress(45, 'Moving the bicycle, again');
    await prepare((part) => progress(45 + part * 50));
    progress(100, 'Works in this garage');
    // Long enough to read, short enough not to notice.
    await wait(Math.max(0, 900 - (performance.now() - started)));
    document.body.classList.remove('loading');
    door.classList.add('up');
    await wait(reduced ? 0 : 1100);
    door.remove();
    begin();
  } catch (error) {
    console.error(error);
    progress(0, 'The door is stuck. Some of the game did not load. Check your connection and try again.');
    $('load-retry').hidden = false;
  }
}
// A failed module stays failed until the page is fetched afresh.
$('load-retry').addEventListener('click', () => location.reload());
boot();
