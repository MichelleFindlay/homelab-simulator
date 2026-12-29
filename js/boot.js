// The loading screen: a garage door, which goes up when everything behind it has really loaded.
import { music } from './music.js';

const $ = (id) => document.getElementById(id);
const door = $('door');
const started = performance.now();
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

/** Checks every script with the server, so the browser can't mix old ones it kept with new ones. Unchanged scripts aren't sent again. */
async function freshen(roots) {
  const seen = new Set();
  const visit = async (url) => {
    if (seen.has(url)) return;
    seen.add(url);
    const response = await fetch(url, { cache: 'no-cache' });
    if (!response.ok) return;
    const source = await response.text();
    if (url.includes('/vendor/three.')) return; // big, and imports nothing of ours
    const wanted = [...source.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*['"](\.{1,2}\/[^'"]+\.js)['"]/g)].map((m) => new URL(m[1], url).href);
    await Promise.all(wanted.map(visit));
  };
  await Promise.all(roots.map((path) => visit(new URL(path, import.meta.url).href)));
}
const SCRIPTS = ['./boot.js', './engine/sim.js', './main.js'];
const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);

async function boot() {
  const hint = $('load-music');
  music.onBlocked((blocked) => { hint.hidden = !blocked; });
  music.at('title');
  $('load-retry').hidden = true;
  progress(5, 'Finding the light switch');
  try {
    await loadPicture('assets/garage.webp', (part) => progress(5 + part * 25));
    progress(30, 'Asking the freezer to share the socket');
    if (local) await freshen(SCRIPTS).catch(() => {}); // files change under you while the game is being made
    await import('./engine/sim.js');
    const { begin, game, prepare, recall } = await import('./main.js');
    const { motionNow } = await import('./world/motion.js');
    progress(38, 'Remembering where you left off');
    await recall();
    progress(45, 'Moving the bicycle, again');
    await prepare((part) => progress(45 + part * 50));
    progress(100, 'Works in this garage');
    // Long enough to read, short enough not to notice.
    await wait(Math.max(0, 900 - (performance.now() - started)));
    document.body.classList.remove('loading');
    if (motionNow(game.settings).drift) { door.classList.add('up'); await wait(1100); }
    door.remove();
    begin();
  } catch (error) {
    console.error(error);
    const reason = error instanceof Error ? error.message : String(error);
    progress(0, `Load failed: ${reason || 'the browser provided no error details'}`);
    $('load-retry').hidden = false;
  }
}
// A failed module stays failed until the page is fetched afresh.
$('load-retry').addEventListener('click', async () => {
  $('load-retry').disabled = true;
  await freshen(SCRIPTS).catch(() => {});
  location.reload();
});
boot();
