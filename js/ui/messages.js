// The messages at the bottom of the screen take turns, so that one cannot wipe out another before it has been read.

const MOST = 5; // that will wait. Anything beyond that is still in the news
const RANK = { bad: 0, warn: 1 };
const rank = (m) => RANK[m.kind] ?? 2;
const SOON = 20000; // milliseconds in which the log saying what you were just told is only an echo
const same = (a, b) => a?.text === b?.text;

// Entries in the log that are worth interrupting somebody for.
const WORTH = /^(Achievement|Milestone|Learned|A feud|Sold to you|An email|Back from|Upgrade fitted|The kettle|Fixed|Ignored by default|Restored|The untested|There was no|Delivered|Somebody has left|Next door)| is mended| is at the door\.| has gone dark\.|^Gone home| was collected| on the phone| had enough/;
export const worthSaying = (entry) => WORTH.test(entry.text);
/** What goes in the news: anything that was said, and anything good or bad. */
export const isNews = (entry) => entry.kind !== 'info' || worthSaying(entry);
/** Everything in a log after the last entry that was seen. Entries are compared by what they say, because playing together replaces every object. */
export function since(log, last) {
  for (let i = log.length - 1; i >= 0; i--) if (same(log[i], last) && log[i].hour === last.hour) return log.slice(i + 1);
  return last ? log.slice(-1) : [...log];
}

/** show(text, kind) and hide() put one on the screen and take it off. later, cancel: a clock, so that tests need not wait. */
export function createMessages({ show, hide, later = (fn, ms) => setTimeout(fn, ms), cancel = (id) => clearTimeout(id), clock = () => performance.now() }) {
  let now = null;
  let said = null; // the last thing that was shown, so that the log does not repeat it
  let timer;
  let waiting = [];
  const queue = (m) => { waiting = [...waiting, m].sort((a, b) => rank(a) - rank(b)).slice(0, MOST); };
  function put(m) {
    now = m;
    said = { text: m.text, at: clock() };
    show(m.text, m.kind);
    cancel(timer);
    timer = later(next, (3500 + m.text.length * 45) * (waiting.length ? 0.65 : 1));
  }
  function next() {
    now = null;
    if (waiting.length) put(waiting.shift()); else hide();
  }
  return {
    /** An answer to something you just did, so it is said at once. Any news it interrupts is said again afterwards. */
    reply(text, kind = 'info') {
      const cut = now?.news && now.text !== text ? now : null;
      waiting = waiting.filter((m) => m.text !== text);
      if (cut) waiting = [cut, ...waiting].slice(0, MOST);
      put({ text, kind });
    },
    /** Something that happened by itself. It waits its turn, and the worst goes first. */
    news(text, kind = 'info') {
      const m = { text, kind, news: true };
      if ((same(said, m) && clock() - said.at < SOON) || waiting.some((x) => same(x, m))) return;
      if (now) queue(m); else put(m);
    },
    /** A window has opened: answers are finished with, and news is not. */
    dismiss() { if (now && !now.news) { cancel(timer); next(); } },
    clear() { cancel(timer); waiting = []; now = said = null; hide(); },
    waiting: () => waiting.length,
  };
}
