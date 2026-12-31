// Where runs are kept. On Patch, Patch keeps them: with the player's account when they are signed in, so a run follows
// them to any device, or in this browser for a guest. Anywhere else, this browser does it alone.
// Reading and writing here are instant. Patch is told a moment later, and nothing newer is ever written over without asking.

const NEVER_SENT = 'home-lab-simulator.unsent'; // what Patch has not confirmed yet, in case the page closes first
const asText = (value) => (value === null || value === undefined ? null : JSON.stringify(value));
const parse = (text) => { try { return JSON.parse(text); } catch { return null; } };

/** Which run a save is, and how far through it: enough to tell two saves apart. */
export function tagOf(text) {
  const state = text ? parse(text) : null;
  return state ? { run: String(state.run ?? state.seed), hour: Number(state.hour) || 0 } : null;
}
const same = (a, b) => Boolean(a && b) && a.run === b.run && a.hour === b.hour;

const giveUpAfter = (ms, promise) => {
  let timer;
  return Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Patch took too long')), ms); })]).finally(() => clearTimeout(timer));
};

/**
 * names: { save, aside, board, backup }, the keys. disk: { read, write } for this browser. patch: returns window.patch, if there is one.
 * mergeBoards(a, b): joins two leaderboards, as text. onChange: called when something here is worth showing.
 */
export function createSaves({ names, disk, patch = () => null, mergeBoards = (a, b) => a ?? b, onChange = () => {}, every = 4000, retry = 15000, patience = 7000 }) {
  const keys = [names.save, names.aside, names.board, names.backup].filter(Boolean);
  const kept = new Map(keys.map((key) => [key, null]));
  const dirty = new Set();
  // where: browser | guest | account. clash: { mine, theirs } when two saves both have a claim.
  // sentAt: when Patch last confirmed that it had everything, by this computer's clock.
  const info = { where: 'browser', player: null, trouble: null, clash: null, sentAt: null };
  let far = null; // patch.saves or patch.localSaves
  let read = false; // whether Patch has told us what it has
  let base = null; // the save on Patch that this one grew from
  let leftovers = null; // copies from before they were Patch's to look after
  let timer = null;
  let working = null;

  const who = () => info.player?.id ?? 'guest';
  const lastSentAt = { at: 0 };

  function remember() {
    disk.write(NEVER_SENT, dirty.size ? JSON.stringify({ who: who(), base, values: Object.fromEntries([...dirty].map((key) => [key, kept.get(key)])) }) : '');
  }
  function schedule(wait = Math.max(200, lastSentAt.at + every - Date.now())) {
    if (timer || !far || info.clash) return;
    timer = setTimeout(() => { timer = null; flush(); }, wait);
  }

  /** Decides between what is here and what Patch has. Never drops a run that might be wanted. */
  function settle(there) {
    const mine = kept.get(names.save);
    const theirs = there.get(names.save);
    const [a, b] = [tagOf(mine), tagOf(theirs)];
    const board = mergeBoards(kept.get(names.board), there.get(names.board));
    if (board !== there.get(names.board)) dirty.add(names.board);
    kept.set(names.board, board);
    if (there.get(names.aside) && !(dirty.has(names.aside) && same(b, base))) { kept.set(names.aside, there.get(names.aside)); dirty.delete(names.aside); } else if (kept.get(names.aside)) dirty.add(names.aside);
    if (names.backup && !dirty.has(names.backup)) { if (there.get(names.backup)) kept.set(names.backup, there.get(names.backup)); else if (kept.get(names.backup)) dirty.add(names.backup); }
    if (!a && b && dirty.has(names.save) && same(b, base)) return; // deleted, and Patch has not heard yet
    if (!a || same(a, b)) { kept.set(names.save, theirs); dirty.delete(names.save); base = b; return; }
    if (!b || same(b, base)) { dirty.add(names.save); base = b; return; }
    info.clash = { mine, theirs };
  }

  async function meet() {
    const there = new Map(await giveUpAfter(patience, Promise.all(keys.map(async (key) => [key, asText(await far.get(key))]))));
    settle(there);
    read = true;
  }

  /** Reads everything, once, before the game starts. */
  async function open() {
    for (const key of keys) kept.set(key, disk.read(key) || null);
    const p = patch();
    if (!p) return;
    try { info.player = p.has('data') ? await giveUpAfter(patience, p.getPlayer()) : null; } catch { info.player = null; }
    if (info.player) { far = p.saves; info.where = 'account'; } else if (p.has('local_saves')) { far = p.localSaves; info.where = 'guest'; } else return;

    const fromGuest = new Map();
    if (info.player && p.has('local_saves')) {
      try { for (const key of keys) fromGuest.set(key, asText(await giveUpAfter(patience, p.localSaves.get(key)))); } catch { fromGuest.clear(); }
    }
    leftovers = { guest: fromGuest.size ? p.localSaves : null, disk: keys.some((key) => kept.get(key)) };
    for (const key of keys) {
      const guest = fromGuest.get(key) ?? null;
      kept.set(key, key === names.board ? mergeBoards(guest, kept.get(key)) : guest ?? kept.get(key));
    }
    const unsent = parse(disk.read(NEVER_SENT));
    if (unsent?.who === who() && unsent.values) {
      base = unsent.base ?? null;
      for (const key of keys) if (typeof unsent.values[key] === 'string' || unsent.values[key] === null) { kept.set(key, unsent.values[key]); dirty.add(key); }
    }
    try { await meet(); } catch { info.trouble = 'unread'; for (const key of keys) if (kept.get(key)) dirty.add(key); }
    if (info.trouble) schedule(retry); else if (dirty.size) await flush(); else await tidy();
  }

  /** Once Patch has everything, the copies it came from are only a way to be confused later. */
  async function tidy() {
    if (!leftovers || info.clash || dirty.size || !read) return;
    const { guest, disk: onDisk } = leftovers;
    leftovers = null;
    if (onDisk) for (const key of keys) disk.write(key, '');
    if (guest) try { for (const key of keys) await guest.set(key, null); } catch { /* It will be offered again, and match. */ }
  }

  async function send(key) {
    const text = kept.get(key);
    dirty.delete(key);
    try {
      await giveUpAfter(patience * 2, far.set(key, text ? parse(text) : null));
      if (key === names.save) base = tagOf(text);
    } catch (error) {
      dirty.add(key);
      if (error?.code !== 'save_conflict') throw error;
      // Somebody wrote since we last read: probably you, in another tab or on another device.
      const theirs = asText(await giveUpAfter(patience, far.get(key)));
      if (!text) { dirty.delete(key); await giveUpAfter(patience, far.set(key, null)); if (key === names.save) base = null; return; } // deleting is deleting
      if (key === names.board) kept.set(key, mergeBoards(kept.get(key), theirs));
      else if (key === names.save && theirs && !same(tagOf(theirs), tagOf(kept.get(key)))) {
        const aside = asText(await giveUpAfter(patience, far.get(names.aside)));
        if (aside) kept.set(names.aside, aside);
        info.clash = { mine: kept.get(key), theirs };
      }
    }
  }

  /** Sends what has changed. Safe to call at any time. */
  function flush() {
    if (!far || info.clash) return Promise.resolve();
    if (working) return working;
    clearTimeout(timer);
    timer = null;
    const before = JSON.stringify([info.trouble, Boolean(info.clash)]);
    working = (async () => {
      let wait;
      try {
        if (!read) await meet();
        for (const key of keys) if (dirty.has(key) && !info.clash) await send(key);
        info.trouble = null;
        lastSentAt.at = Date.now();
        if (!dirty.size) info.sentAt = lastSentAt.at;
      } catch (error) {
        info.trouble = ['too_big', 'not_signed_in'].includes(error?.code) ? error.code : 'silent';
        wait = retry;
      }
      remember();
      await tidy();
      working = null;
      if (dirty.size) schedule(wait);
      if (JSON.stringify([info.trouble, Boolean(info.clash)]) !== before) onChange(info);
    })();
    return working;
  }

  return {
    info, open, flush,
    waiting: () => dirty.size > 0,
    read: (key) => kept.get(key) || null,
    /** Returns false only when nothing at all is keeping it. */
    write(key, text) {
      if (kept.get(key) === text) return true;
      kept.set(key, text || null);
      if (!far) return disk.write(key, text);
      dirty.add(key);
      remember();
      schedule();
      return true;
    },
    /** Settles a clash. choice: mine | theirs. The other one is put aside. Returns the save to play. */
    choose(choice) {
      const { clash } = info;
      if (!clash) return kept.get(names.save);
      const [keep, other] = choice === 'theirs' ? [clash.theirs, clash.mine] : [clash.mine, clash.theirs];
      info.clash = null;
      base = tagOf(clash.theirs);
      kept.set(names.save, keep);
      kept.set(names.aside, other);
      dirty.add(names.save);
      dirty.add(names.aside);
      remember();
      schedule(0);
      return keep;
    },
  };
}
